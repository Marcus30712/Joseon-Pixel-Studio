// 층 하나의 내용 다루기 + 합성
import {
  createRaster, brushCells, floodFill, flipRasterX, stampRaster, getPx,
} from './raster.js';
import { renderPart } from './stretch.js';
import { createLayer, insertLayer } from './project.js';

/**
 * 부품을 새 층으로 놓는다. 부품 anchor가 작품 anchor에 겹친다.
 * 늘어나는 부품은 part 참조에 originX/originY(그림판 위 start 조각의 왼쪽 위)를 기억한다.
 */
export function placePart(p, part, layerId, spans) {
  const r = renderPart(part, spans);
  let x = p.anchor.x - (r.startX + part.anchor.x);
  let y = p.anchor.y - (r.startY + part.anchor.y);
  if (part.place === 'center') {
    x = Math.floor((p.width - r.raster.w) / 2);
    y = Math.floor((p.height - r.raster.h) / 2);
  } else if (part.place === 'origin') {
    x = 0;
    y = 0;
  }
  const ref = part.kind === 'stretch'
    ? { partId: part.id, spans: r.spans, originX: x + r.startX, originY: y + r.startY, startW: part.start.w }
    : { partId: part.id };
  const layer = createLayer({ id: layerId, name: part.name, raster: r.raster, x, y, part: ref });
  insertLayer(p, layer);
  return layer;
}

/** 칸 수 바꾸기. start 조각은 그림판 위 제자리. */
export function setSpans(layer, part, spans, { force = false } = {}) {
  if (part.kind !== 'stretch' || !layer.part || layer.part.spans == null) return 'notStretch';
  if (!Number.isInteger(spans) || spans < part.minSpans || spans > part.maxSpans) return 'limit';
  if (layer.edited && !force) return 'needsConfirm';
  const r = renderPart(part, spans);
  const { originX, originY } = layer.part;
  const startW = part.start.w;
  if (layer.flipX) {
    layer.raster = flipRasterX(r.raster);
    layer.x = originX - (r.raster.w - r.startX - startW);
  } else {
    layer.raster = r.raster;
    layer.x = originX - r.startX;
  }
  layer.y = originY - r.startY;
  layer.part = { ...layer.part, spans: r.spans };
  layer.edited = false;
  return 'ok';
}

/** 좌우 뒤집기. 층 위치(x)는 그대로, 버퍼만 뒤집는다. */
export function flipLayer(layer) {
  const w = layer.raster.w;
  layer.raster = flipRasterX(layer.raster);
  layer.flipX = !layer.flipX;
  if (layer.part && layer.part.originX != null) {
    const rel = layer.part.originX - layer.x;
    layer.part = { ...layer.part, originX: layer.x + (w - rel - layer.part.startW) };
  }
}

/**
 * 캐릭터 시트용 뒤집기: 그림판 x를 frameW 칸으로 나눠 칸마다 제자리에서 좌우로 뒤집는다.
 * 통째로 뒤집으면 칸 순서까지 거꾸로 되어 걷는 순서가 뒤바뀐다.
 */
export function flipLayerInFrames(layer, frameW) {
  const { w, h, data } = layer.raster;
  const pts = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = data[y * w + x];
      if (!v) continue;
      const cx = layer.x + x;
      const cell = Math.floor(cx / frameW);
      pts.push([cell * frameW + (frameW - 1 - (cx - cell * frameW)), layer.y + y, v]);
    }
  }
  layer.flipX = !layer.flipX;
  if (pts.length === 0) return;
  let minX = Infinity;
  let maxX = -Infinity;
  for (const [x] of pts) { if (x < minX) minX = x; if (x > maxX) maxX = x; }
  const out = createRaster(maxX - minX + 1, h);
  for (const [x, y, v] of pts) out.data[(y - layer.y) * out.w + (x - minX)] = v;
  layer.raster = out;
  layer.x = minX;
}

export function moveLayer(layer, dx, dy) {
  layer.x += dx;
  layer.y += dy;
  if (layer.part && layer.part.originX != null) {
    layer.part = { ...layer.part, originX: layer.part.originX + dx, originY: layer.part.originY + dy };
  }
}

/** 버퍼가 그림판 좌표 cells를 모두 담도록 늘린다. */
function growToInclude(layer, cells) {
  const r = layer.raster;
  let minX, minY, maxX, maxY;
  if (r.w === 0 || r.h === 0) {
    minX = Infinity; minY = Infinity; maxX = -Infinity; maxY = -Infinity;
  } else {
    minX = layer.x; minY = layer.y; maxX = layer.x + r.w - 1; maxY = layer.y + r.h - 1;
  }
  for (const [x, y] of cells) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  if (r.w === w && r.h === h && minX === layer.x && minY === layer.y) return;
  const next = createRaster(w, h);
  stampRaster(next, r, layer.x - minX, layer.y - minY);
  layer.raster = next;
  layer.x = minX;
  layer.y = minY;
}

/** 그림판 좌표의 점들을 붓 크기로 칠한다. 그림판 밖 칸은 버린다. 지우개(0)는 버퍼를 늘리지 않는다. */
export function paintPoints(layer, points, px, canvasW, canvasH, brush) {
  const cells = [];
  const seen = new Set();
  for (const [x, y] of points) {
    for (const [cx, cy] of brushCells(x, y, brush)) {
      if (cx < 0 || cy < 0 || cx >= canvasW || cy >= canvasH) continue;
      const key = cy * 4096 + cx;
      if (seen.has(key)) continue;
      seen.add(key);
      cells.push([cx, cy]);
    }
  }
  if (cells.length === 0) return false;
  if (px !== 0) growToInclude(layer, cells);
  const r = layer.raster;
  let changed = false;
  for (const [cx, cy] of cells) {
    const lx = cx - layer.x;
    const ly = cy - layer.y;
    if (lx < 0 || ly < 0 || lx >= r.w || ly >= r.h) continue;
    const i = ly * r.w + lx;
    if (r.data[i] !== px) { r.data[i] = px; changed = true; }
  }
  if (changed && layer.part) layer.edited = true;
  return changed;
}

/** 층 버퍼 안에서만 채운다. */
export function fillAt(layer, cx, cy, px) {
  const changed = floodFill(layer.raster, cx - layer.x, cy - layer.y, px);
  if (changed && layer.part) layer.edited = true;
  return changed;
}

export function compositeLayers(p) {
  const out = createRaster(p.width, p.height);
  for (const layer of p.layers) {
    if (layer.visible) stampRaster(out, layer.raster, layer.x, layer.y);
  }
  return out;
}

/** 보이는 합성 결과의 한 점. */
export function sampleAt(p, x, y) {
  if (x < 0 || y < 0 || x >= p.width || y >= p.height) return 0;
  for (let i = p.layers.length - 1; i >= 0; i--) {
    const l = p.layers[i];
    if (!l.visible) continue;
    const px = getPx(l.raster, x - l.x, y - l.y);
    if (px) return px;
  }
  return 0;
}

export function nudgeVector(layer, part, dir) {
  switch (dir) {
    case 'left': return [-1, 0];
    case 'right': return [1, 0];
    case 'up': return [0, -1];
    case 'down': return [0, 1];
    case 'ne':
    case 'sw': {
      let v = part && part.step ? [part.step.dx, part.step.dy] : [2, -1];
      if (part && part.step && layer.flipX) v = [-v[0], v[1]];
      return dir === 'ne' ? v : [0 - v[0], 0 - v[1]];
    }
    default: return [0, 0];
  }
}
