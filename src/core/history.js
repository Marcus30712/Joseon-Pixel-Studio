// 실행 취소: 작품 전체가 아니라 바뀐 층 + 층 목록 구조만 기록한다.
import { cloneRaster } from './raster.js';

function cloneLayer(l) {
  return { ...l, raster: cloneRaster(l.raster), part: l.part ? { ...l.part } : null };
}

export function snapshot(p, layerIds) {
  const layers = new Map();
  for (const id of layerIds) {
    const l = p.layers.find((x) => x.id === id);
    if (l) layers.set(id, cloneLayer(l));
  }
  return {
    order: p.layers.map((l) => l.id),
    activeLayerId: p.activeLayerId,
    width: p.width,
    height: p.height,
    anchor: { ...p.anchor },
    sheet: p.sheet ? { ...p.sheet } : null,
    layers,
  };
}

export function restoreSnap(p, snap) {
  const current = new Map(p.layers.map((l) => [l.id, l]));
  const next = [];
  for (const id of snap.order) {
    if (snap.layers.has(id)) next.push(cloneLayer(snap.layers.get(id)));
    else if (current.has(id)) next.push(current.get(id));
  }
  p.layers = next;
  p.activeLayerId = snap.activeLayerId;
  p.width = snap.width;
  p.height = snap.height;
  p.anchor = { ...snap.anchor };
  p.sheet = snap.sheet ? { ...snap.sheet } : null;
}

export function createHistory(limit = 50) {
  let undoStack = [];
  let redoStack = [];
  return {
    record(before, after) {
      undoStack.push({ before, after });
      if (undoStack.length > limit) undoStack.shift();
      redoStack = [];
    },
    undo(p) {
      const entry = undoStack.pop();
      if (!entry) return false;
      restoreSnap(p, entry.before);
      redoStack.push(entry);
      return true;
    },
    redo(p) {
      const entry = redoStack.pop();
      if (!entry) return false;
      restoreSnap(p, entry.after);
      undoStack.push(entry);
      return true;
    },
    canUndo: () => undoStack.length > 0,
    canRedo: () => redoStack.length > 0,
    clear() { undoStack = []; redoStack = []; },
  };
}
