// 픽셀 버퍼: { w, h, data: Uint32Array } (0 = 투명)
import { parseHex } from './color.js';

export function createRaster(w, h) {
  return { w, h, data: new Uint32Array(w * h) };
}

export function cloneRaster(r) {
  return { w: r.w, h: r.h, data: r.data.slice() };
}

export function getPx(r, x, y) {
  if (x < 0 || y < 0 || x >= r.w || y >= r.h) return 0;
  return r.data[y * r.w + x];
}

export function setPx(r, x, y, px) {
  if (x < 0 || y < 0 || x >= r.w || y >= r.h) return false;
  const i = y * r.w + x;
  if (r.data[i] === px) return false;
  r.data[i] = px;
  return true;
}

/** 붓 크기별 칸: 1 = 한 칸, 2 = 왼쪽 위 기준 2×2, 3 = 가운데 기준 3×3. */
export function brushCells(x, y, size) {
  if (size === 2) return [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
  if (size === 3) {
    const cells = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) cells.push([x + dx, y + dy]);
    return cells;
  }
  return [[x, y]];
}

/** 브레젠험 직선 (원본 스튜디오의 getLinePoints와 같은 방식). */
export function linePoints(x0, y0, x1, y1) {
  const points = [];
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let x = x0;
  let y = y0;
  for (;;) {
    points.push([x, y]);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
  return points;
}

/** 반복형 BFS 4방향 채우기. 바뀐 게 있으면 true. */
export function floodFill(r, x, y, px) {
  if (x < 0 || y < 0 || x >= r.w || y >= r.h) return false;
  const { w, h, data } = r;
  const start = y * w + x;
  const target = data[start];
  if (target === px) return false;
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  queue[tail++] = start;
  data[start] = px;
  while (head < tail) {
    const i = queue[head++];
    const cx = i % w;
    const cy = (i - cx) / w;
    if (cx > 0 && data[i - 1] === target) { data[i - 1] = px; queue[tail++] = i - 1; }
    if (cx < w - 1 && data[i + 1] === target) { data[i + 1] = px; queue[tail++] = i + 1; }
    if (cy > 0 && data[i - w] === target) { data[i - w] = px; queue[tail++] = i - w; }
    if (cy < h - 1 && data[i + w] === target) { data[i + w] = px; queue[tail++] = i + w; }
  }
  return true;
}

export function flipRasterX(r) {
  const out = createRaster(r.w, r.h);
  for (let y = 0; y < r.h; y++) {
    const row = y * r.w;
    for (let x = 0; x < r.w; x++) out.data[row + (r.w - 1 - x)] = r.data[row + x];
  }
  return out;
}

/** 내용 있는 부분만 잘라 낸다. 비어 있으면 null. */
export function trimRaster(r) {
  let minX = r.w, minY = r.h, maxX = -1, maxY = -1;
  for (let y = 0; y < r.h; y++) {
    for (let x = 0; x < r.w; x++) {
      if (r.data[y * r.w + x]) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  const out = createRaster(maxX - minX + 1, maxY - minY + 1);
  for (let y = 0; y < out.h; y++) {
    for (let x = 0; x < out.w; x++) out.data[y * out.w + x] = r.data[(y + minY) * r.w + (x + minX)];
  }
  return { raster: out, ox: minX, oy: minY };
}

/** src의 불투명 픽셀을 dst의 (ox, oy)에 찍는다. dst 밖은 잘린다. */
export function stampRaster(dst, src, ox, oy) {
  for (let y = 0; y < src.h; y++) {
    const dy = y + oy;
    if (dy < 0 || dy >= dst.h) continue;
    for (let x = 0; x < src.w; x++) {
      const dx = x + ox;
      if (dx < 0 || dx >= dst.w) continue;
      const px = src.data[y * src.w + x];
      if (px) dst.data[dy * dst.w + dx] = px;
    }
  }
}

export function isEmptyRaster(r) {
  for (let i = 0; i < r.data.length; i++) if (r.data[i]) return false;
  return true;
}

/** 글자 격자 → 버퍼. '.'과 공백은 투명, key에 없는 글자는 오류. */
export function rasterFromGrid(rows, key) {
  const h = rows.length;
  const w = rows.reduce((m, row) => Math.max(m, row.length), 0);
  const r = createRaster(w, h);
  const colors = {};
  for (const [ch, hex] of Object.entries(key)) {
    const px = parseHex(hex);
    if (px === null) throw new Error(`잘못된 색: ${ch} = ${hex}`);
    colors[ch] = px;
  }
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      if (!(ch in colors)) throw new Error(`색 열쇠에 없는 글자: '${ch}' (${x}, ${y})`);
      r.data[y * w + x] = colors[ch];
    }
  });
  return r;
}
