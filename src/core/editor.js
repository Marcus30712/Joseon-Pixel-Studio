// 편집기: 모든 편집 동작이 여기를 거친다. 화면(DOM)과 무관하다.
import { linePoints, trimRaster, createRaster, stampRaster } from './raster.js';
import { snapIsoEnd } from './iso.js';
import {
  getActiveLayer, getLayer, createLayer, insertLayer, removeLayer, reorderLayer,
  setLayerVisible, resizeCanvas, nextLayerName,
} from './project.js';
import {
  placePart, setSpans, flipLayer, flipLayerInFrames, moveLayer, paintPoints, fillAt, sampleAt, nudgeVector,
} from './layers.js';
import { snapshot, restoreSnap } from './history.js';
import { createCompositor } from './compositor.js';

export const NOTICE_HIDDEN = '숨긴 층에는 그릴 수 없어요';
export const NOTICE_TRANSPARENT = '투명한 곳이에요';
export const NOTICE_LAST_LAYER = '층이 하나는 있어야 해요';
export const NOTICE_SHEET_LOST = '가로가 4의 배수가 아니라 캐릭터 시트 칸이 풀렸어요. ↩ 되돌리기로 돌아갈 수 있어요';

const DRAW_TOOLS = new Set(['pencil', 'eraser', 'fill', 'line', 'move']);

export function createEditor({
  project, parts, history, newId,
  onChange = () => {}, onNotice = () => {}, now = () => new Date().toISOString(),
}) {
  const p = project;
  const compositor = createCompositor();
  const state = {
    tool: 'pencil', brush: 1, color: 0xFF000000, isoMagnet: true, recentColors: [],
  };
  let prevTool = 'pencil';
  let op = null;

  const inCanvas = (x, y) => x >= 0 && y >= 0 && x < p.width && y < p.height;

  function commit(before, ids, kind = 'pixels') {
    history.record(before, snapshot(p, ids));
    p.updatedAt = now();
    compositor.invalidate('all');
    onChange(kind);
  }

  function setColor(px) {
    state.color = px;
    if (state.tool === 'eraser') state.tool = 'pencil';
    state.recentColors = [px, ...state.recentColors.filter((c) => c !== px)].slice(0, 8);
    onChange('state');
  }

  function finishOp() {
    if (!op) return;
    const cur = op;
    op = null;
    if (cur.kind === 'picker') {
      const px = sampleAt(p, cur.start[0], cur.start[1]);
      if (px) setColor(px);
      else onNotice(NOTICE_TRANSPARENT);
      state.tool = prevTool;
      onChange('state');
      return;
    }
    const layer = getLayer(p, cur.layerId);
    if (!layer) return;
    if (cur.kind === 'fill') cur.changed = fillAt(layer, cur.start[0], cur.start[1], state.color);
    if (cur.kind === 'line') {
      const pts = linePoints(cur.start[0], cur.start[1], cur.end[0], cur.end[1]);
      cur.changed = paintPoints(layer, pts, state.color, p.width, p.height, state.brush);
    }
    if (cur.changed) commit(cur.before, [cur.layerId]);
    else onChange('state');
  }

  const editor = {
    state,
    get project() { return p; },
    setTool(t) {
      if (t === 'picker' && state.tool !== 'picker') prevTool = state.tool;
      state.tool = t;
      onChange('state');
    },
    setBrush(n) { state.brush = n; onChange('state'); },
    setColor,

    pointerDown(x, y) {
      if (op) return;
      // 스포이드·채우기는 손가락을 뗄 때 실행한다 (두 번째 손가락이 닿으면 취소되도록)
      if (state.tool === 'picker') {
        if (!inCanvas(x, y)) return;
        op = { kind: 'picker', layerId: null, before: null, start: [x, y] };
        return;
      }
      if (!DRAW_TOOLS.has(state.tool) || !inCanvas(x, y)) return;
      const layer = getActiveLayer(p);
      if (!layer) return;
      if (!layer.visible) { onNotice(NOTICE_HIDDEN); return; }
      const before = snapshot(p, [layer.id]);
      if (state.tool === 'fill') {
        op = { kind: 'fill', layerId: layer.id, before, start: [x, y] };
        return;
      }
      op = { kind: state.tool === 'line' ? 'line' : state.tool === 'move' ? 'move' : 'stroke',
        layerId: layer.id, before, last: [x, y], start: [x, y], end: [x, y], changed: false };
      if (op.kind === 'stroke') {
        const px = state.tool === 'eraser' ? 0 : state.color;
        if (paintPoints(layer, [[x, y]], px, p.width, p.height, state.brush)) {
          op.changed = true;
          compositor.invalidate({ layerId: layer.id });
          onChange('pixels');
        }
      } else {
        onChange('state');
      }
    },

    pointerMove(x, y) {
      if (!op) return;
      const layer = getLayer(p, op.layerId);
      if (!layer) return;
      if (op.kind === 'stroke') {
        const px = state.tool === 'eraser' ? 0 : state.color;
        const pts = linePoints(op.last[0], op.last[1], x, y);
        op.last = [x, y];
        if (paintPoints(layer, pts, px, p.width, p.height, state.brush)) {
          op.changed = true;
          compositor.invalidate({ layerId: layer.id });
          onChange('pixels');
        }
      } else if (op.kind === 'line') {
        op.end = state.isoMagnet ? snapIsoEnd(op.start[0], op.start[1], x, y) : [x, y];
        onChange('state');
      } else if (op.kind === 'move') {
        const dx = x - op.last[0];
        const dy = y - op.last[1];
        op.last = [x, y];
        if (dx || dy) {
          moveLayer(layer, dx, dy);
          op.changed = true;
          onChange('pixels');
        }
      }
    },

    pointerUp() { finishOp(); },

    /** 두 번째 손가락 등: 획 시작 전으로 되돌리고 기록하지 않는다. */
    cancelPointer() {
      if (!op) return;
      if (op.before) restoreSnap(p, op.before);
      op = null;
      compositor.invalidate('all');
      onChange('pixels');
    },

    linePreview() {
      if (!op || op.kind !== 'line') return null;
      return { cells: linePoints(op.start[0], op.start[1], op.end[0], op.end[1]), color: state.color, brush: state.brush };
    },

    placePart(partId, spans) {
      const part = parts.get(partId);
      if (!part) return null;
      finishOp();
      const id = newId();
      const before = snapshot(p, [id]);
      const layer = placePart(p, part, id, spans);
      commit(before, [id], 'structure');
      return layer;
    },

    changeSpans(delta, { force = false } = {}) {
      const layer = getActiveLayer(p);
      const part = layer && layer.part ? parts.get(layer.part.partId) : null;
      if (!part || layer.part.spans == null) return 'notStretch';
      const before = snapshot(p, [layer.id]);
      const res = setSpans(layer, part, layer.part.spans + delta, { force });
      if (res === 'ok') commit(before, [layer.id]);
      return res;
    },

    flipActive() {
      const layer = getActiveLayer(p);
      if (!layer) return;
      const before = snapshot(p, [layer.id]);
      // 캐릭터 시트는 칸마다 뒤집는다 (늘어나는 부품 층은 칸 수 조절을 위해 통째로)
      const stretchy = layer.part && layer.part.spans != null;
      if (p.sheet && !stretchy) flipLayerInFrames(layer, p.sheet.frameW);
      else flipLayer(layer);
      commit(before, [layer.id]);
    },

    nudge(dir) {
      const layer = getActiveLayer(p);
      if (!layer) return;
      const part = layer.part ? parts.get(layer.part.partId) || null : null;
      const [dx, dy] = nudgeVector(layer, part, dir);
      const before = snapshot(p, [layer.id]);
      moveLayer(layer, dx, dy);
      commit(before, [layer.id]);
    },

    addEmptyLayer() {
      finishOp();
      const id = newId();
      const before = snapshot(p, [id]);
      insertLayer(p, createLayer({ id, name: nextLayerName(p) }));
      commit(before, [id], 'structure');
      return id;
    },

    removeLayer(id) {
      if (p.layers.length <= 1) { onNotice(NOTICE_LAST_LAYER); return false; }
      finishOp();
      const before = snapshot(p, [id]);
      if (!removeLayer(p, id)) return false;
      commit(before, [id], 'structure');
      return true;
    },

    reorderLayer(id, delta) {
      const before = snapshot(p, []);
      if (reorderLayer(p, id, delta)) commit(before, [], 'structure');
    },

    toggleVisible(id) {
      const layer = getLayer(p, id);
      if (!layer) return;
      const before = snapshot(p, [id]);
      setLayerVisible(p, id, !layer.visible);
      commit(before, [id], 'structure');
    },

    setActive(id) {
      if (!getLayer(p, id)) return;
      finishOp();
      p.activeLayerId = id;
      onChange('structure');
    },

    renameLayer(id, name) {
      const layer = getLayer(p, id);
      const clean = String(name ?? '').trim();
      if (!layer || !clean) return;
      layer.name = clean;
      p.updatedAt = now();
      onChange('structure');
    },

    resizeCanvas(w, h) {
      finishOp();
      const before = snapshot(p, []);
      const hadSheet = !!p.sheet;
      resizeCanvas(p, w, h);
      commit(before, [], 'structure');
      if (hadSheet && !p.sheet) onNotice(NOTICE_SHEET_LOST);
    },

    undo() {
      finishOp();
      if (!history.undo(p)) return false;
      p.updatedAt = now();
      compositor.invalidate('all');
      onChange('structure');
      return true;
    },

    redo() {
      finishOp();
      if (!history.redo(p)) return false;
      p.updatedAt = now();
      compositor.invalidate('all');
      onChange('structure');
      return true;
    },

    canUndo: () => history.canUndo(),
    canRedo: () => history.canRedo(),
    isBusy: () => op !== null,

    composite() { return compositor.composite(p); },

    saveActiveAsMyPart(name) {
      const layer = getActiveLayer(p);
      const t = layer ? trimRaster(layer.raster) : null;
      if (!t) return null;
      const base = { id: newId(), name: String(name ?? '').trim() || '내 부품', category: 'mine', kind: 'fixed' };
      let part;
      if (p.view === 'flat') {
        // 아이콘·시트 작품: 그림판 크기 그대로 저장해 왼쪽 위(0,0)에 놓으면 같은 자리로 돌아온다
        const pixels = createRaster(p.width, p.height);
        stampRaster(pixels, layer.raster, layer.x, layer.y);
        part = { ...base, place: 'origin', anchor: { x: 0, y: 0 }, pixels };
        if (p.sheet) part.frames = p.sheet.frames;
      } else {
        part = { ...base, anchor: { x: 0, y: t.raster.h - 1 }, pixels: t.raster };
      }
      parts.set(part.id, part);
      return part;
    },
  };
  return editor;
}
