// 편집 화면: 위 막대, 그림판, 부품 줄, 도구 줄, 시트들
import { createEditor } from '../core/editor.js';
import { createHistory } from '../core/history.js';
import { createGestureTracker } from '../core/gestures.js';
import { zoomAt, pinchUpdate, panBy, screenToCanvas } from '../core/viewport.js';
import { partThumbRaster } from '../core/stretch.js';
import { parseHex, pxToHex } from '../core/color.js';
import { getActiveLayer } from '../core/project.js';
import { JOSEON_PALETTE, PALETTE_GROUPS } from '../core/palette.js';
import { inClothView } from '../parts/clothing.js';
import { h, onLongPress, newId } from './dom.js';
import { ICONS } from './icons.js';
import { createCanvasView } from './canvas-view.js';
import { createSheetPreview } from './sheet-preview.js';
import { fitRasterCanvas } from './raster-canvas.js';
import { openSheet, closeSheet, refreshOpenSheet } from './sheets.js';
import { showNotice, confirmDialog, formDialog } from './notice.js';
import { exportPng, exportMotionPng } from './export-png.js';
import { exportGif, exportTurnGif, exportMotionGif } from './export-gif.js';
import { turntableFor, hasTurntable, motionFor, hasMotion } from '../parts/turntable-models.js';
import { deliverFile } from './files.js';
import { exportFileName } from '../core/exporter.js';

export const APP_VERSION = '0.10.1';

const TOOLS = [
  ['pencil', '연필'], ['eraser', '지우개'], ['fill', '채우기'],
  ['picker', '스포이드'], ['line', '직선'], ['move', '이동'],
];
const TOOL_KEYS = { b: 'pencil', e: 'eraser', g: 'fill', i: 'picker', l: 'line', v: 'move' };
const TABS = [
  ['roof', '지붕'], ['wall', '벽·기둥'], ['opening', '문·창'],
  ['base', '기단·마루'], ['whole', '한 채'], ['thing', '물건'], ['animal', '가축'], ['food', '음식'], ['cloth', '의상'],
  ['etc', '기타'], ['mine', '내 부품'],
];
const NUDGES = [['left', '←'], ['up', '↑'], ['right', '→'], ['down', '↓'], ['ne', '↗'], ['sw', '↙']];

const icon = (name) => { const s = h('span', { class: 'icon' }); s.innerHTML = ICONS[name]; return s; };

function thumbCanvas(part) {
  const c = h('canvas', { class: 'thumb', width: 48, height: 48 });
  return fitRasterCanvas(partThumbRaster(part), 48, c);
}

/**
 * @param {HTMLElement} root
 * @param {object} project
 * @param {{ parts: Map, onBack?: Function, onChange?: Function, onMyPartSaved?: Function,
 *           onMyPartMenu?: Function, menuItems?: () => Array<[string, Function]>, initialColor?: number,
 *           recentColors?: number[] }} hooks
 */
export function openEditor(root, project, hooks) {
  const parts = hooks.parts;
  let tab = 'roof';
  let hover = null;
  let pinchStart = null;
  let panLast = null;

  const status = h('span', { class: 'save-status', 'aria-live': 'polite' });
  const titleBtn = h('button', { type: 'button', class: 'title', title: '작품 이름 바꾸기' }, project.name);
  const undoBtn = h('button', { type: 'button', class: 'icon-btn', 'data-action': 'undo', 'aria-label': '실행 취소', title: '실행 취소 (Ctrl+Z)' }, icon('undo'));
  const redoBtn = h('button', { type: 'button', class: 'icon-btn', 'data-action': 'redo', 'aria-label': '다시 실행', title: '다시 실행 (Ctrl+Y)' }, icon('redo'));
  const canvas = h('canvas', { class: 'art', 'aria-label': '그림판' });
  const brushRow = h('div', { class: 'float-row brush-row' },
    [1, 2, 3].map((n) => h('button', { type: 'button', 'data-brush': n, onclick: () => editor.setBrush(n) }, `${n}px`)));
  const nudgeRow = h('div', { class: 'float-row nudge-row' },
    NUDGES.map(([dir, label]) => h('button', { type: 'button', 'data-nudge': dir, 'aria-label': `옮기기 ${label}`, onclick: () => editor.nudge(dir) }, label)));
  const tabsEl = h('div', { class: 'parts-tabs', role: 'tablist' });
  const thumbsEl = h('div', { class: 'parts-thumbs' });
  const filterHost = h('div', { class: 'parts-filter-host' });
  const clothView = { action: 'walk', facing: 'front' };
  const swatch = h('span', { class: 'swatch' });
  const toolButtons = TOOLS.map(([id, label]) =>
    h('button', { type: 'button', 'data-tool': id, title: label, onclick: () => editor.setTool(id) }, icon(id), h('span', { class: 'label' }, label)));
  const colorBtn = h('button', { type: 'button', 'data-action': 'palette', title: '색', onclick: () => openPalette() }, swatch, h('span', { class: 'label' }, '색'));
  const layersBtn = h('button', { type: 'button', 'data-action': 'layers', title: '층', onclick: () => openLayers() }, icon('layers'), h('span', { class: 'label' }, '층'));

  const el = h('div', { class: 'editor' },
    h('header', { class: 'topbar' },
      h('button', { type: 'button', class: 'icon-btn back', 'aria-label': '작품 목록', title: '작품 목록', onclick: () => hooks.onBack?.() }, icon('back')),
      titleBtn, status, undoBtn, redoBtn,
      h('button', { type: 'button', class: 'icon-btn', 'data-action': 'menu', 'aria-label': '메뉴', title: '메뉴', onclick: () => openMenu() }, icon('menu'))),
    h('div', { class: 'stage' }, canvas, brushRow, nudgeRow),
    h('nav', { class: 'parts', 'aria-label': '부품' }, tabsEl, filterHost, thumbsEl),
    h('nav', { class: 'tools', 'aria-label': '도구' }, toolButtons, colorBtn, layersBtn),
  );
  root.replaceChildren(el);

  const editor = createEditor({
    project, parts, history: createHistory(), newId,
    onChange: (kind) => handleChange(kind),
    onNotice: (m) => showNotice(m),
  });
  const view = createCanvasView(canvas, {
    getProject: () => project,
    getComposite: () => editor.composite(),
    getOverlay: () => ({ preview: editor.linePreview(), hover }),
  });
  view.options.guide = project.view !== 'flat';
  const sheetPreview = createSheetPreview({ getProject: () => project, getComposite: () => editor.composite() });
  canvas.after(sheetPreview.el);

  function handleChange(kind) {
    if (kind === 'pixels' || kind === 'structure') {
      view.markPixels();
      sheetPreview.draw();
      hooks.onChange?.(kind);
    } else {
      view.request();
    }
    if (kind === 'structure') refreshOpenSheet();
    syncUi();
  }

  function syncUi() {
    for (const b of toolButtons) b.classList.toggle('active', b.dataset.tool === editor.state.tool);
    swatch.style.background = pxToHex(editor.state.color) || 'transparent';
    for (const b of brushRow.children) b.classList.toggle('active', Number(b.dataset.brush) === editor.state.brush);
    brushRow.hidden = !['pencil', 'eraser', 'line'].includes(editor.state.tool);
    nudgeRow.hidden = editor.state.tool !== 'move';
    undoBtn.disabled = !editor.canUndo();
    redoBtn.disabled = !editor.canRedo();
    titleBtn.textContent = project.name;
  }

  // ---- 부품 줄 ----
  function renderTabs() {
    tabsEl.replaceChildren(...TABS.map(([id, label]) => h('button', {
      type: 'button', role: 'tab', class: id === tab ? 'active' : '', 'aria-selected': id === tab ? 'true' : 'false',
      onclick: () => { tab = id; renderTabs(); renderClothFilter(); renderThumbs(); },
    }, label)));
  }
  /** 의상 탭: 동작(걷기·휘두르기) × 방향(앞·뒤)으로 9개씩 */
  function renderClothFilter() {
    if (tab !== 'cloth') { filterHost.replaceChildren(); return; }
    const chip = (key, value, label) => h('button', {
      type: 'button', class: clothView[key] === value ? 'active' : '', 'aria-pressed': clothView[key] === value ? 'true' : 'false',
      onclick: () => { clothView[key] = value; renderClothFilter(); renderThumbs(); },
    }, label);
    filterHost.replaceChildren(h('div', { class: 'cloth-filter', role: 'group', 'aria-label': '의상 고르기' },
      chip('action', 'walk', '걷기'), chip('action', 'swing', '휘두르기'),
      h('span', { class: 'gap' }),
      chip('facing', 'front', '앞'), chip('facing', 'back', '뒤')));
  }

  function renderThumbs() {
    const list = [...parts.values()].filter((p) => p.category === tab && (tab !== 'cloth' || inClothView(p, clothView)));
    if (list.length === 0) {
      thumbsEl.replaceChildren(h('p', { class: 'empty' },
        tab === 'mine' ? '아직 없어요. 층 시트에서 \'내 부품으로 저장\'을 눌러 보세요.' : '부품이 없어요.'));
      return;
    }
    thumbsEl.replaceChildren(...list.map((part) => {
      const b = h('button', { type: 'button', class: 'part', title: part.name, onclick: () => editor.placePart(part.id) },
        thumbCanvas(part), h('span', { class: 'label' }, part.name));
      if (part.category === 'mine') onLongPress(b, () => hooks.onMyPartMenu?.(part));
      return b;
    }));
  }

  // ---- 시트: 팔레트 ----
  function openPalette() {
    openSheet('색', (body, api) => {
      const pick = (px) => { editor.setColor(px); api.close(); };
      const swatchBtn = (hex, name) => {
        const b = h('button', { type: 'button', class: 'color', title: `${name} ${hex}`, 'aria-label': name, style: { background: hex }, onclick: () => pick(parseHex(hex)) });
        onLongPress(b, () => showNotice(`${name} ${hex}`));
        return b;
      };
      if (editor.state.recentColors.length) {
        body.append(h('h3', {}, '최근 쓴 색'), h('div', { class: 'colors' },
          editor.state.recentColors.map((px) => {
            const hex = pxToHex(px);
            const named = JOSEON_PALETTE.find((c) => c.hex === hex);
            return swatchBtn(hex, named ? named.name : hex);
          })));
      }
      for (const g of PALETTE_GROUPS) {
        body.append(h('h3', {}, g), h('div', { class: 'colors' },
          JOSEON_PALETTE.filter((c) => c.group === g).map((c) => swatchBtn(c.hex, c.name))));
      }
      const native = h('input', { type: 'color', value: (pxToHex(editor.state.color) || '#000000').toLowerCase(), 'aria-label': '직접 고르기' });
      native.addEventListener('change', () => pick(parseHex(native.value)));
      body.append(h('label', { class: 'field inline' }, h('span', {}, '직접 고르기'), native));
    }, { className: 'palette-sheet' });
  }

  // ---- 시트: 층 ----
  async function changeSpans(delta) {
    const res = editor.changeSpans(delta);
    if (res === 'needsConfirm') {
      if (await confirmDialog('다듬은 부분이 지워져요. 바꿀까요?', '바꾸기')) editor.changeSpans(delta, { force: true });
    } else if (res === 'limit') {
      const layer = getActiveLayer(project);
      const part = parts.get(layer.part.partId);
      showNotice(`칸 수는 ${part.minSpans}~${part.maxSpans}칸이에요`);
    }
    refreshOpenSheet();
  }

  async function saveMyPart() {
    const v = await formDialog({ title: '내 부품으로 저장', fields: [{ name: 'name', label: '이름', value: getActiveLayer(project)?.name || '' }], okLabel: '저장' });
    if (!v) return;
    const part = editor.saveActiveAsMyPart(v.name);
    if (!part) { showNotice('빈 층은 저장할 수 없어요'); return; }
    await hooks.onMyPartSaved?.(part);
    tab = 'mine';
    renderTabs();
    renderClothFilter();
    renderThumbs();
    showNotice('내 부품에 저장했어요');
  }

  function openLayers() {
    openSheet('층', (body) => {
      const list = h('ol', { class: 'layer-list' });
      for (const layer of [...project.layers].reverse()) {
        const active = layer.id === project.activeLayerId;
        list.append(h('li', { class: active ? 'active' : '' },
          h('button', { type: 'button', class: 'vis', 'aria-label': layer.visible ? '숨기기' : '보이기', onclick: () => editor.toggleVisible(layer.id) }, layer.visible ? '보임' : '숨김'),
          h('button', { type: 'button', class: 'name', 'aria-current': active ? 'true' : null, onclick: () => { editor.setActive(layer.id); } }, layer.name),
          h('button', { type: 'button', 'aria-label': '이름 바꾸기', onclick: async () => {
            const v = await formDialog({ title: '층 이름', fields: [{ name: 'name', label: '이름', value: layer.name }] });
            if (v) editor.renameLayer(layer.id, v.name);
          } }, '✎'),
          h('button', { type: 'button', 'aria-label': '위로', onclick: () => editor.reorderLayer(layer.id, 1) }, '↑'),
          h('button', { type: 'button', 'aria-label': '아래로', onclick: () => editor.reorderLayer(layer.id, -1) }, '↓'),
          h('button', { type: 'button', 'aria-label': '삭제', class: 'danger', onclick: () => editor.removeLayer(layer.id) }, '삭제')));
      }
      body.append(list);
      const active = getActiveLayer(project);
      const part = active?.part ? parts.get(active.part.partId) : null;
      const controls = h('div', { class: 'layer-controls' });
      if (part && part.kind === 'stretch' && active.part.spans != null) {
        controls.append(h('div', { class: 'spans' },
          h('span', {}, '칸 수'),
          h('button', { type: 'button', 'data-action': 'spans-minus', 'aria-label': '칸 줄이기', onclick: () => changeSpans(-1) }, '−'),
          h('output', {}, String(active.part.spans)),
          h('button', { type: 'button', 'data-action': 'spans-plus', 'aria-label': '칸 늘리기', onclick: () => changeSpans(1) }, '+')));
      }
      if (active?.part && hasTurntable(active.part.partId)) {
        controls.append(h('button', { type: 'button', 'data-action': 'turn-gif', onclick: () => openTurnExport(active) }, '돌리기 GIF'));
      }
      if (active?.part && hasMotion(active.part.partId)) {
        controls.append(h('button', { type: 'button', 'data-action': 'motion-gif', onclick: () => openMotionExport(active) }, '움직임 GIF'));
      }
      controls.append(
        h('button', { type: 'button', 'data-action': 'flip', onclick: () => editor.flipActive() }, '좌우 뒤집기'),
        h('button', { type: 'button', 'data-action': 'save-part', onclick: () => saveMyPart() }, '내 부품으로 저장'),
        h('button', { type: 'button', 'data-action': 'add-layer', onclick: () => editor.addEmptyLayer() }, '빈 층 추가'));
      body.append(controls);
    }, { className: 'layer-sheet' });
  }

  // ---- 시트: 메뉴 ----
  async function resizeDialog() {
    const v = await formDialog({
      title: '그림판 크기 바꾸기',
      fields: [
        { name: 'w', label: '가로 (8~256)', type: 'number', value: project.width, min: 8, max: 256 },
        { name: 'h', label: '세로 (8~256)', type: 'number', value: project.height, min: 8, max: 256 },
      ],
      okLabel: '바꾸기',
      validate: (x) => ([x.w, x.h].every((n) => Number.isInteger(n) && n >= 8 && n <= 256)
        ? null : '가로와 세로는 8부터 256 사이 숫자여야 해요'),
    });
    if (!v) return;
    editor.resizeCanvas(v.w, v.h);
    view.fit();
  }
  function openMenu() {
    openSheet('메뉴', (body, api) => {
      const item = (label, fn) => h('button', { type: 'button', class: 'menu-item', onclick: () => { api.close(); fn(); } }, label);
      body.append(
        ...(hooks.menuItems ? hooks.menuItems().map(([label, fn]) => item(label, fn)) : []),
        item('그림판 크기 바꾸기', resizeDialog),
        item(view.options.guide ? '보조선 끄기' : '보조선 켜기', () => { view.options.guide = !view.options.guide; view.request(); }),
        item(view.options.grid ? '격자 끄기' : '격자 켜기', () => { view.options.grid = !view.options.grid; view.request(); }),
        item('화면에 맞추기', () => view.fit()),
        h('p', { class: 'version' }, `조선 픽셀 스튜디오 v${APP_VERSION}`));
    });
  }

  let exportScale = 1;
  function openExport() {
    openSheet('PNG 내보내기', (body, api) => {
      const name = h('p', { class: 'file-name' }, exportFileName(project.name, project.width, project.height, exportScale));
      const size = h('p', { class: 'muted' }, `${project.width * exportScale} × ${project.height * exportScale} 도트, 투명 배경`);
      const scales = h('div', { class: 'scales' }, [1, 2, 4, 8].map((s) => h('button', {
        type: 'button', 'data-scale': s, class: s === exportScale ? 'active' : '',
        onclick: () => { exportScale = s; api.refresh(); },
      }, `${s}배`)));
      body.append(
        h('h3', {}, '배율 (게임에는 보통 1배)'), scales, name, size,
        h('button', { type: 'button', class: 'primary wide', 'data-action': 'export-png', onclick: async () => {
          try {
            const { blob, fileName } = await exportPng(project, editor.composite(), exportScale);
            await deliverFile(blob, fileName);
            api.close();
            showNotice(`${fileName} 저장`);
          } catch {
            showNotice('PNG를 만들지 못했어요');
          }
        } }, 'PNG 저장'));
    });
  }

  function openGifExport() {
    if (!project.sheet) return;
    openSheet('GIF 내보내기', (body, api) => {
      const { frameW, frameH, frames } = project.sheet;
      const size = h('p', { class: 'muted' }, `${frameW * exportScale} × ${frameH * exportScale} 도트 · ${frames}칸 · 1초 8장 반복 · 투명 배경`);
      const scales = h('div', { class: 'scales' }, [1, 2, 4, 8].map((s) => h('button', {
        type: 'button', 'data-scale': s, class: s === exportScale ? 'active' : '',
        onclick: () => { exportScale = s; api.refresh(); },
      }, `${s}배`)));
      body.append(
        h('h3', {}, '배율'), scales, size,
        h('p', { class: 'muted' }, '움직이는 모습을 보여 줄 때 쓰세요. 게임 엔진에는 PNG 시트가 맞아요.'),
        h('button', { type: 'button', class: 'primary wide', 'data-action': 'export-gif', onclick: async () => {
          let out;
          try {
            out = exportGif(project, editor.composite(), exportScale);
          } catch (e) {
            showNotice(e && e.message ? e.message : 'GIF를 만들지 못했어요');
            return;
          }
          await deliverFile(out.blob, out.fileName);
          api.close();
          showNotice(`${out.fileName} 저장`);
        } }, 'GIF 저장'));
    });
  }

  let motionAction = 'walk';
  const MOTION_LABEL = { walk: '걷기', tail: '꼬리 흔들기' };
  /** 가축 움직임: 걷기·꼬리 흔들기 4장을 GIF 또는 PNG 가로 띠로 */
  function openMotionExport(layer) {
    if (!hasMotion(layer.part.partId)) return;
    openSheet('움직임 GIF', (body, api) => {
      const mo = motionFor(layer.part.partId, motionAction);
      const actions = h('div', { class: 'scales' }, Object.entries(MOTION_LABEL).map(([a, label]) => h('button', {
        type: 'button', 'data-motion': a, class: a === motionAction ? 'active' : '',
        onclick: () => { motionAction = a; api.refresh(); },
      }, label)));
      const scales = h('div', { class: 'scales' }, [1, 2, 4, 8].map((s) => h('button', {
        type: 'button', 'data-scale': s, class: s === exportScale ? 'active' : '',
        onclick: () => { exportScale = s; api.refresh(); },
      }, `${s}배`)));
      const save = async (make) => {
        const out = await make(layer.name, motionAction, mo, exportScale, Boolean(layer.flipX));
        await deliverFile(out.blob, out.fileName);
        api.close();
        showNotice(`${out.fileName} 저장`);
      };
      body.append(...[ // (DOM append는 null을 "null" 글자로 넣으므로 빈 칸은 걸러 낸다)
        h('h3', {}, '동작'), actions,
        h('h3', {}, '배율'), scales,
        h('p', { class: 'muted' }, `${mo.frameW * exportScale} × ${mo.frameH * exportScale} 도트 · 4장 · 제자리에서 반복 · 투명 배경. PNG 띠는 4장을 가로로 늘어놓아요.`),
        layer.edited ? h('p', { class: 'muted' }, '연필로 손본 부분은 들어가지 않아요. 원래 부품 모양으로 움직여요.') : null,
        h('button', { type: 'button', class: 'primary wide', 'data-action': 'export-motion-gif', onclick: () => save(exportMotionGif) }, 'GIF 저장'),
        h('button', { type: 'button', class: 'wide', 'data-action': 'export-motion-png', onclick: () => save(exportMotionPng) }, 'PNG 띠 저장'),
      ].filter(Boolean));
    });
  }

  /** 물건 층을 45°씩 8장 돌려 GIF로 */
  function openTurnExport(layer) {
    const turn = turntableFor(layer.part.partId);
    if (!turn) return;
    openSheet('돌리기 GIF', (body, api) => {
      const scales = h('div', { class: 'scales' }, [1, 2, 4, 8].map((s) => h('button', {
        type: 'button', 'data-scale': s, class: s === exportScale ? 'active' : '',
        onclick: () => { exportScale = s; api.refresh(); },
      }, `${s}배`)));
      body.append(...[ // (DOM append는 null을 "null" 글자로 넣으므로 빈 칸은 걸러 낸다)
        h('h3', {}, '배율'), scales,
        h('p', { class: 'muted' }, `${turn.frameW * exportScale} × ${turn.frameH * exportScale} 도트 · 45°씩 8장 · 1초에 한 바퀴 · 투명 배경`),
        layer.edited ? h('p', { class: 'muted' }, '연필로 손본 부분은 들어가지 않아요. 원래 부품 모양으로 돌아요.') : null,
        h('button', { type: 'button', class: 'primary wide', 'data-action': 'export-turn-gif', onclick: async () => {
          const out = exportTurnGif(layer.name, turn, exportScale, Boolean(layer.flipX));
          await deliverFile(out.blob, out.fileName);
          api.close();
          showNotice(`${out.fileName} 저장`);
        } }, 'GIF 저장'),
      ].filter(Boolean));
    });
  }

  titleBtn.addEventListener('click', async () => {
    const v = await formDialog({ title: '작품 이름', fields: [{ name: 'name', label: '이름', value: project.name }] });
    if (v && v.name.trim()) {
      project.name = v.name.trim();
      project.updatedAt = new Date().toISOString();
      syncUi();
      hooks.onChange?.('structure');
    }
  });
  undoBtn.addEventListener('click', () => editor.undo());
  redoBtn.addEventListener('click', () => editor.redo());

  // ---- 그림판 입력 ----
  const toDots = (x, y) => screenToCanvas(view.getView(), x, y);
  const tracker = createGestureTracker((ev) => {
    switch (ev.type) {
      case 'stroke-start': { const c = toDots(ev.x, ev.y); editor.pointerDown(c.x, c.y); break; }
      case 'stroke-move': { const c = toDots(ev.x, ev.y); editor.pointerMove(c.x, c.y); break; }
      case 'stroke-end': editor.pointerUp(); break;
      case 'stroke-cancel': editor.cancelPointer(); break;
      case 'pinch-start': pinchStart = { view: view.getView(), a: ev.a, b: ev.b }; break;
      case 'pinch-move': if (pinchStart) view.setView(pinchUpdate(pinchStart, ev.a, ev.b)); break;
      case 'pinch-end': pinchStart = null; break;
      case 'pan-start': panLast = { x: ev.x, y: ev.y }; canvas.classList.add('panning'); break;
      case 'pan-move': if (panLast) { view.setView(panBy(view.getView(), ev.x - panLast.x, ev.y - panLast.y)); panLast = { x: ev.x, y: ev.y }; } break;
      case 'pan-end': panLast = null; canvas.classList.remove('panning'); break;
      default: break;
    }
  });
  const dev = (e) => { const d = view.toDevice(e.clientX, e.clientY); return { pointerId: e.pointerId, x: d.x, y: d.y, pointerType: e.pointerType, button: e.button }; };
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch { /* 무시 */ }
    tracker.down(dev(e));
  });
  canvas.addEventListener('pointermove', (e) => {
    tracker.move(dev(e));
    if (e.pointerType === 'mouse') {
      const c = view.toCanvas(e.clientX, e.clientY);
      const inside = c.x >= 0 && c.y >= 0 && c.x < project.width && c.y < project.height;
      const t = editor.state.tool;
      hover = inside && t !== 'move' ? { x: c.x, y: c.y, size: ['pencil', 'eraser', 'line'].includes(t) ? editor.state.brush : 1, eraser: t === 'eraser' } : null;
      view.request();
    }
  });
  canvas.addEventListener('pointerleave', () => { hover = null; view.request(); });
  canvas.addEventListener('pointerup', (e) => tracker.up(dev(e)));
  canvas.addEventListener('pointercancel', (e) => tracker.cancel(dev(e)));
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const d = view.toDevice(e.clientX, e.clientY);
    const v = view.getView();
    const step = v.zoom >= 16 ? 4 : v.zoom >= 4 ? 2 : 1;
    view.setView(zoomAt(v, v.zoom + (e.deltaY < 0 ? step : -step), d.x, d.y));
  }, { passive: false });

  const isTyping = (t) => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  function onKeyDown(e) {
    if (isTyping(e.target) || document.querySelector('.dialog-backdrop')) return;
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (mod && key === 'z') { e.preventDefault(); if (e.shiftKey) editor.redo(); else editor.undo(); return; }
    if (mod && key === 'y') { e.preventDefault(); editor.redo(); return; }
    if (e.code === 'Space') { e.preventDefault(); tracker.setPanMode(true); canvas.classList.add('pan-ready'); return; }
    if (!mod && !e.altKey && TOOL_KEYS[key]) editor.setTool(TOOL_KEYS[key]);
  }
  function onKeyUp(e) {
    if (e.code === 'Space') { tracker.setPanMode(false); canvas.classList.remove('pan-ready'); }
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const ro = new ResizeObserver(() => view.resize());
  ro.observe(canvas);

  if (hooks.recentColors) editor.state.recentColors = [...hooks.recentColors].slice(0, 8);
  editor.state.color = hooks.initialColor ?? parseHex('#1A1A1D');
  renderTabs();
  renderThumbs();
  syncUi();
  view.resize();

  return {
    editor,
    view,
    project,
    setStatus(text) { status.textContent = text; status.dataset.state = text; },
    refreshParts() { renderThumbs(); },
    openExport,
    openGifExport,
    close() {
      closeSheet();
      sheetPreview.dispose();
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      el.remove();
    },
  };
}
