// 부품 그리기: 고정 부품은 그대로, 늘어나는 부품은 start + middle×spans + end.
import { createRaster, cloneRaster, stampRaster, trimRaster } from './raster.js';

export function clampSpans(part, n) {
  const fallback = part.defaultSpans ?? part.minSpans ?? 1;
  const v = Number.isFinite(n) ? Math.round(n) : fallback;
  return Math.min(part.maxSpans, Math.max(part.minSpans, v));
}

/**
 * @returns {{ raster, startX, startY, spans }}
 *   startX/startY: 결과 버퍼 안에서 start 조각 원점의 위치
 */
export function renderPart(part, spans) {
  if (part.kind !== 'stretch') {
    return { raster: cloneRaster(part.pixels), startX: 0, startY: 0, spans: null };
  }
  const n = clampSpans(part, spans ?? part.defaultSpans);
  const pieces = [{ r: part.start, x: 0, y: 0 }];
  for (let i = 0; i < n; i++) {
    pieces.push({ r: part.middle, x: part.middleAt.x + i * part.step.dx, y: part.middleAt.y + i * part.step.dy });
  }
  pieces.push({
    r: part.end,
    x: part.middleAt.x + n * part.step.dx + part.endAt.x,
    y: part.middleAt.y + n * part.step.dy + part.endAt.y,
  });

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pieces) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x + p.r.w);
    maxY = Math.max(maxY, p.y + p.r.h);
  }
  const raster = createRaster(maxX - minX, maxY - minY);
  for (const p of pieces) stampRaster(raster, p.r, p.x - minX, p.y - minY);
  return { raster, startX: 0 - minX, startY: 0 - minY, spans: n }; // 0 - x: -0 방지
}

/** 부품 줄 썸네일용 그림. 캐릭터 시트(frames > 1)는 첫 칸에서 그린 부분만 잘라 보여 준다. */
export function partThumbRaster(part) {
  const r = renderPart(part).raster;
  if (!(part.frames > 1)) return r;
  const w = Math.floor(r.w / part.frames);
  const out = createRaster(w, r.h);
  for (let y = 0; y < r.h; y++) out.data.set(r.data.subarray(y * r.w, y * r.w + w), y * w);
  return trimRaster(out)?.raster ?? out;
}
