// 앱 시작: 작품 목록 ↔ 편집 화면, 자동 저장, 파일 불러오기·내보내기
import { createProject, nextProjectName, getActiveLayer, createLayer, insertLayer } from '../core/project.js';
import { compositeLayers, sampleAt, paintPoints } from '../core/layers.js';
import { createAutosaver } from '../core/autosave.js';
import { projectToFile, partsToFile, readFile, FileFormatError } from '../core/fileformat.js';
import { ALL_PARTS } from '../parts/index.js';
import { openEditor } from './editor-screen.js';
import { showListScreen } from './list-screen.js';
import { openStudioDB } from './storage.js';
import { openSheet, closeSheet } from './sheets.js';
import { showNotice, confirmDialog, formDialog } from './notice.js';
import { fitRasterCanvas } from './raster-canvas.js';
import { deliverFile, jsonBlob, safeFileStem } from './files.js';
import { h, newId } from './dom.js';
import { registerServiceWorker } from './pwa.js';

const E2E = new URLSearchParams(location.search).has('e2e');
const STATUS = { saving: '저장 중…', saved: '저장됨', error: '저장 실패' };
const MSG_SIZE = '가로와 세로는 8부터 256 사이 숫자여야 해요';
const now = () => new Date().toISOString();
const SHEET_FRAMES = 4;
/** 새 작품 종류: [id, 이름, 가로, 세로] */
const KINDS = [['iso', '쿼터뷰', 192, 192], ['icon', '아이콘 16×16', 16, 16], ['sheet', '걷기 시트 96×32', 96, 32]];

const thumbOf = (raster) => fitRasterCanvas(raster, 64).toDataURL('image/png');

export async function startApp(root) {
  const db = await openStudioDB();
  const parts = new Map(ALL_PARTS.map((p) => [p.id, p]));
  if (db) for (const part of await db.listParts().catch(() => [])) parts.set(part.id, part);
  let recent = (db && (await db.getMeta('recentColors').catch(() => null))) || [];
  const memory = new Map(); // 저장공간을 못 쓸 때 이번 세션에서만 유지
  let current = null;
  let saver = null;
  let warned = false;

  // ---- 저장소 ----
  // memory: 저장공간이 없거나 저장에 실패한 작품의 최신본. 저장소보다 먼저 쓴다.
  const keepInMemory = (p, thumb) =>
    memory.set(p.id, { id: p.id, name: p.name, updatedAt: p.updatedAt, thumb, project: structuredClone(p) });
  async function listSummaries() {
    const byId = new Map();
    if (db) for (const s of await db.listProjects()) byId.set(s.id, s);
    for (const { id, name, updatedAt, thumb } of memory.values()) byId.set(id, { id, name, updatedAt, thumb });
    return [...byId.values()].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  }
  async function getProject(id) {
    const rec = memory.get(id);
    if (rec) return structuredClone(rec.project);
    return db ? db.getProject(id) : null;
  }
  async function storeProject(p, thumb) {
    if (!db) { keepInMemory(p, thumb); return; }
    try {
      await db.putProject(p, thumb);
      memory.delete(p.id);
    } catch (e) {
      keepInMemory(p, thumb); // 저장 실패: 이번 세션에서는 그리던 내용을 잃지 않게
      throw e;
    }
  }
  async function removeProject(id) {
    memory.delete(id);
    if (db) await db.deleteProject(id);
  }

  // ---- 편집 화면 ----
  async function closeEditor() {
    if (!current) return;
    const ctl = current;
    const s = saver;
    current = null;
    saver = null;
    closeSheet();
    await s.dispose();
    recent = ctl.editor.state.recentColors;
    await db?.setMeta('recentColors', recent).catch(() => {});
    ctl.close();
  }

  function openProject(project, { fresh = false } = {}) {
    const ctl = openEditor(root, project, {
      parts,
      recentColors: recent,
      onBack: () => showList(),
      onChange: () => saver?.markDirty(),
      onMyPartSaved: (part) => db?.putPart(part).catch(() => showNotice('내 부품을 저장하지 못했어요')),
      onMyPartMenu: (part) => myPartMenu(part),
      menuItems: () => [
        ['PNG 내보내기', () => ctl.openExport?.()],
        ...(project.sheet ? [['GIF 내보내기 (걷기)', () => ctl.openGifExport?.()]] : []),
        ['작품 파일 내보내기', () => deliverFile(jsonBlob(projectToFile(project)), `${safeFileStem(project.name)}.json`)],
        ['내 부품 파일 내보내기', exportMyParts],
      ],
    });
    current = ctl;
    saver = createAutosaver({
      save: async () => {
        await storeProject(project, thumbOf(ctl.editor.composite()));
        if (!db) throw new Error('저장공간 없음');
      },
      onStatus: (s) => {
        ctl.setStatus(STATUS[s]);
        if (s === 'error' && !warned) { warned = true; showNotice('작품 파일로 내보내 두세요'); }
        if (s === 'saved') warned = false;
      },
    });
    db?.setMeta('lastProjectId', project.id).catch(() => {});
    if (fresh) saver.markDirty();
    return ctl;
  }

  async function createAndOpen({ name, width, height, view = 'iso', sheet = null }) {
    await closeEditor();
    const project = createProject({ id: newId(), name, width, height, now: now(), firstLayerId: newId(), view, sheet });
    return openProject(project, { fresh: true });
  }

  // ---- 목록 ----
  async function showList() {
    await closeEditor();
    const projects = await listSummaries();
    showListScreen(root, {
      projects,
      storageOk: !!db,
      onNew: () => newProjectDialog(projects),
      onOpen: (id) => openById(id),
      onMore: (p) => cardMenu(p),
      onImport: (f) => importFile(f),
    });
  }

  async function newProjectDialog(projects) {
    let kind = 'iso';
    const v = await formDialog({
      title: '새 작품',
      okLabel: '만들기',
      fields: [
        { name: 'name', label: '이름', value: nextProjectName(projects.map((p) => p.name)) },
        { name: 'w', label: '가로 (8~256)', type: 'number', value: 192, min: 8, max: 256 },
        { name: 'h', label: '세로 (8~256)', type: 'number', value: 192, min: 8, max: 256 },
      ],
      extra: (inputs) => {
        const set = (k, w, hh) => {
          kind = k;
          inputs.w.value = w;
          inputs.h.value = hh;
          for (const b of kinds.children) b.classList.toggle('active', b.dataset.kind === k);
        };
        const kinds = h('div', { class: 'presets kinds' }, KINDS.map(([k, label, w, hh]) => h('button', {
          type: 'button', 'data-kind': k, class: k === kind ? 'active' : '', onclick: () => set(k, w, hh),
        }, label)));
        const sizes = h('div', { class: 'presets' }, [128, 192, 256].map((n) => h('button', {
          type: 'button', onclick: () => set('iso', n, n),
        }, `${n}×${n}`)));
        return h('div', {}, kinds, sizes);
      },
      validate: (x) => {
        if (![x.w, x.h].every((n) => Number.isInteger(n) && n >= 8 && n <= 256)) return MSG_SIZE;
        if (kind === 'sheet' && x.w % SHEET_FRAMES !== 0) return `걷기 시트는 가로가 ${SHEET_FRAMES}의 배수여야 해요`;
        return null;
      },
    });
    if (!v) return;
    await createAndOpen({
      name: v.name.trim() || nextProjectName(projects.map((p) => p.name)),
      width: v.w,
      height: v.h,
      view: kind === 'iso' ? 'iso' : 'flat',
      sheet: kind === 'sheet' ? { frameW: v.w / SHEET_FRAMES, frameH: v.h, frames: SHEET_FRAMES } : null,
    });
  }

  async function openById(id) {
    const p = await getProject(id);
    if (!p) { showNotice('작품을 찾을 수 없어요'); await showList(); return; }
    await closeEditor();
    openProject(p);
  }

  function cardMenu(summary) {
    openSheet(summary.name, (body, api) => {
      const item = (label, fn, cls = '') => h('button', { type: 'button', class: `menu-item ${cls}`, onclick: () => { api.close(); fn(); } }, label);
      body.append(
        item('열기', () => openById(summary.id)),
        item('복제', async () => {
          const p = await getProject(summary.id);
          if (!p) return;
          const copy = structuredClone(p);
          copy.id = newId();
          copy.name = `${p.name} 복사본`;
          copy.updatedAt = now();
          await storeProject(copy, summary.thumb);
          await showList();
        }),
        item('이름 바꾸기', async () => {
          const v = await formDialog({ title: '작품 이름', fields: [{ name: 'name', label: '이름', value: summary.name }] });
          if (!v || !v.name.trim()) return;
          const p = await getProject(summary.id);
          if (!p) return;
          p.name = v.name.trim();
          p.updatedAt = now();
          await storeProject(p, summary.thumb);
          await showList();
        }),
        item('삭제', async () => {
          if (!(await confirmDialog('정말 지울까요?', '지우기'))) return;
          await removeProject(summary.id);
          await showList();
        }, 'danger'));
    });
  }

  async function importFile(file) {
    let result;
    try {
      result = readFile(await file.text());
    } catch (e) {
      showNotice(`파일을 읽을 수 없어요: ${e instanceof FileFormatError ? e.message : '알 수 없는 오류'}`);
      return;
    }
    if (result.type === 'project') {
      const p = result.project;
      const ids = new Set((await listSummaries()).map((s) => s.id));
      if (!p.id || ids.has(p.id)) p.id = newId();
      p.updatedAt = now();
      if (!p.createdAt) p.createdAt = p.updatedAt;
      await storeProject(p, thumbOf(compositeLayers(p)));
      showNotice('작품을 불러왔어요');
      await showList();
    } else {
      for (const part of result.parts) {
        part.category = 'mine';
        if (parts.has(part.id)) part.id = newId();
        parts.set(part.id, part);
        await db?.putPart(part).catch(() => {});
      }
      showNotice(`내 부품 ${result.parts.length}개를 불러왔어요`);
    }
  }

  // ---- 내 부품 ----
  function exportMyParts() {
    const mine = [...parts.values()].filter((p) => p.category === 'mine');
    if (!mine.length) { showNotice('내 부품이 없어요'); return; }
    deliverFile(jsonBlob(partsToFile(mine)), '내-부품.json');
  }

  function myPartMenu(part) {
    openSheet(part.name, (body, api) => {
      body.append(
        h('button', { type: 'button', class: 'menu-item', onclick: async () => {
          api.close();
          const v = await formDialog({ title: '부품 이름', fields: [{ name: 'name', label: '이름', value: part.name }] });
          if (!v || !v.name.trim()) return;
          part.name = v.name.trim();
          await db?.putPart(part).catch(() => {});
          current?.refreshParts();
        } }, '이름 바꾸기'),
        h('button', { type: 'button', class: 'menu-item danger', onclick: async () => {
          api.close();
          if (!(await confirmDialog('정말 지울까요?', '지우기'))) return;
          parts.delete(part.id);
          await db?.deletePart(part.id).catch(() => {});
          current?.refreshParts();
          showNotice('내 부품을 지웠어요');
        } }, '삭제'));
    });
  }

  // 화면이 가려지면(앱 전환, 탭 정리) 바로 저장
  const flushNow = () => {
    saver?.flush();
    if (current) db?.setMeta('recentColors', current.editor.state.recentColors).catch(() => {});
  };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushNow(); });
  window.addEventListener('pagehide', flushNow);

  await showList();
  registerServiceWorker();

  if (E2E) {
    exposeForTests(() => current, {
      openNew: (kind = 'iso') => {
        const [, , width, height] = KINDS.find(([k]) => k === kind) || KINDS[0];
        return createAndOpen({
          name: nextProjectName([]), width, height, view: kind === 'iso' ? 'iso' : 'flat',
          sheet: kind === 'sheet' ? { frameW: width / SHEET_FRAMES, frameH: height, frames: SHEET_FRAMES } : null,
        });
      },
      exportProjectJson: () => JSON.stringify(projectToFile(current.project)),
    });
  }
}

/** 브라우저 테스트용 (?e2e 주소에서만) */
function exposeForTests(getCurrent, extra) {
  const cur = () => getCurrent();
  window.__studio = {
    ready: true,
    ...extra,
    get editor() { return cur()?.editor; },
    project: () => cur().project,
    view: () => cur().view.getView(),
    viewOptions: () => ({ ...cur().view.options }),
    activeLayer: () => getActiveLayer(cur().project),
    sample: (x, y) => sampleAt(cur().project, x, y),
    paintedCount: () => compositeLayers(cur().project).data.reduce((n, v) => n + (v ? 1 : 0), 0),
    dotToClient: (x, y) => cur().view.dotToClient(x, y),
    renderNow: () => cur().view.renderNow(),
    /** 큰 그림판 + 층 여러 개를 빽빽하게 채운다 (속도 확인용) */
    makeBusy(w, h, layers) {
      const { editor, project, view } = cur();
      editor.resizeCanvas(w, h);
      for (let i = 1; i < layers; i++) {
        const layer = createLayer({ id: `busy-${i}`, name: `busy ${i}` });
        insertLayer(project, layer);
        const pts = [];
        for (let y = 0; y < h; y += 2) for (let x = (i + y) % 3; x < w; x += 3) pts.push([x, y]);
        paintPoints(layer, pts, (0xFF000000 | (i * 0x0F0F0F)) >>> 0, w, h, 1);
      }
      project.activeLayerId = project.layers[Math.floor(project.layers.length / 2)].id;
      view.fit();
      view.markPixels();
      view.renderNow();
    },
    /** n개 점으로 획을 그으며 점마다 화면까지 그린다. 점당 평균 ms */
    timeStroke(n) {
      const { editor, project, view } = cur();
      editor.setTool('pencil');
      const t0 = performance.now();
      editor.pointerDown(10, 10);
      for (let i = 1; i <= n; i++) {
        editor.pointerMove(10 + Math.round((i * (project.width - 20)) / n), 10 + Math.round((i * (project.height - 20)) / n));
        view.markPixels();
        view.renderNow();
      }
      editor.pointerUp();
      return (performance.now() - t0) / n;
    },
  };
}

startApp(document.getElementById('app'));
