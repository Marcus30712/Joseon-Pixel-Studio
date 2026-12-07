// 작품(Project)과 층 목록
import { createRaster } from './raster.js';

export const MIN_SIZE = 8;
export const MAX_SIZE = 256;

function checkSize(w, h) {
  for (const v of [w, h]) {
    if (!Number.isInteger(v) || v < MIN_SIZE || v > MAX_SIZE) {
      throw new RangeError(`그림판 크기는 ${MIN_SIZE}~${MAX_SIZE} 사이 정수여야 해요: ${v}`);
    }
  }
}

export function createLayer({ id, name, raster = createRaster(0, 0), x = 0, y = 0, part = null }) {
  return { id, name, visible: true, x, y, raster, flipX: false, part, edited: false };
}

export const VIEWS = ['iso', 'flat'];

/** 시트: 가로로 frames칸, 칸 크기 frameW×frameH. 그림판 크기와 정확히 맞아야 한다. */
export function sheetFits(sheet, width, height) {
  if (sheet === null) return true;
  return !!sheet && [sheet.frameW, sheet.frameH, sheet.frames].every((v) => Number.isInteger(v) && v >= 1)
    && sheet.frameW * sheet.frames === width && sheet.frameH === height;
}

export function createProject({ id, name, width, height, now, firstLayerId, view = 'iso', sheet = null }) {
  checkSize(width, height);
  if (!VIEWS.includes(view)) throw new RangeError(`보기 방식이 잘못됐어요: ${view}`);
  if (!sheetFits(sheet, width, height)) throw new RangeError('시트 칸 크기가 그림판과 맞지 않아요');
  return {
    id,
    name,
    width,
    height,
    anchor: { x: Math.round(width * 0.3), y: Math.round(height * 0.85) },
    layers: [createLayer({ id: firstLayerId, name: '층 1' })],
    activeLayerId: firstLayerId,
    view,
    sheet: sheet ? { ...sheet } : null,
    createdAt: now,
    updatedAt: now,
  };
}

export function getLayer(p, id) {
  return p.layers.find((l) => l.id === id) || null;
}

export function getActiveLayer(p) {
  return getLayer(p, p.activeLayerId);
}

/** aboveId 층 바로 위에 넣고 그 층을 선택한다. */
export function insertLayer(p, layer, aboveId = p.activeLayerId) {
  const idx = p.layers.findIndex((l) => l.id === aboveId);
  if (idx < 0) p.layers.push(layer);
  else p.layers.splice(idx + 1, 0, layer);
  p.activeLayerId = layer.id;
  return layer;
}

/** 마지막 층은 지우지 않는다. 지운 층이 선택돼 있었으면 아래 층을 선택. */
export function removeLayer(p, id) {
  if (p.layers.length <= 1) return false;
  const idx = p.layers.findIndex((l) => l.id === id);
  if (idx < 0) return false;
  p.layers.splice(idx, 1);
  if (p.activeLayerId === id) p.activeLayerId = p.layers[Math.max(0, idx - 1)].id;
  return true;
}

/** delta 1 = 위로(앞으로), -1 = 아래로. */
export function reorderLayer(p, id, delta) {
  const idx = p.layers.findIndex((l) => l.id === id);
  const j = idx + delta;
  if (idx < 0 || j < 0 || j >= p.layers.length) return false;
  [p.layers[idx], p.layers[j]] = [p.layers[j], p.layers[idx]];
  return true;
}

export function setLayerVisible(p, id, visible) {
  const layer = getLayer(p, id);
  if (layer) layer.visible = visible;
}

/** 왼쪽 위 기준으로 크기만 바꾼다. 층 좌표는 그대로, 기준점은 안쪽으로 당긴다. 시트는 같은 칸 수로 다시 나눈다. */
export function resizeCanvas(p, w, h) {
  checkSize(w, h);
  p.width = w;
  p.height = h;
  p.anchor = {
    x: Math.min(w - 1, Math.max(0, p.anchor.x)),
    y: Math.min(h - 1, Math.max(0, p.anchor.y)),
  };
  if (p.sheet) {
    // 칸 수는 그대로 두고 새 크기로 다시 나눈다. 가로가 칸 수로 나눠떨어지지 않으면 시트를 푼다.
    const { frames } = p.sheet;
    p.sheet = w % frames === 0 ? { frameW: w / frames, frameH: h, frames } : null;
  }
}

/** i번째 칸(0부터)의 그림판 위 사각형. */
export function sheetFrameRect(p, i) {
  const { frameW, frameH } = p.sheet;
  return { x: i * frameW, y: 0, w: frameW, h: frameH };
}

function firstFree(prefix, names) {
  const used = new Set(names);
  for (let n = 1; ; n++) if (!used.has(`${prefix} ${n}`)) return `${prefix} ${n}`;
}

export function nextProjectName(names) {
  return firstFree('작품', names);
}

export function nextLayerName(p) {
  return firstFree('층', p.layers.map((l) => l.name));
}
