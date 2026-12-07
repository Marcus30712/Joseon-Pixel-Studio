// 테스트 공용 도구 (테스트 파일이 아님)
import { rasterFromGrid } from '../../src/core/raster.js';
import { parseHex } from '../../src/core/color.js';

export const A = parseHex('#AA0000');
export const B = parseHex('#00BB00');
export const C = parseHex('#0000CC');
export const D = parseHex('#DDDD00');

const block = (ch, hex) => rasterFromGrid([ch + ch, ch + ch], { [ch]: hex });

/** 시험용 늘어나는 부품: start A, middle B, end C (각 2×2), step (2,-1). */
export function makeStretchPart(overrides = {}) {
  return {
    id: 'test-stretch', name: '시험 늘이기', category: 'roof', kind: 'stretch',
    anchor: { x: 0, y: 1 },
    start: block('A', '#AA0000'),
    middle: block('B', '#00BB00'),
    end: block('C', '#0000CC'),
    middleAt: { x: 2, y: 0 }, step: { dx: 2, dy: -1 }, endAt: { x: 0, y: 0 },
    minSpans: 1, maxSpans: 5, defaultSpans: 1,
    ...overrides,
  };
}

/** 시험용 고정 부품 (2×2 D). */
export function makeFixedPart(overrides = {}) {
  return {
    id: 'test-fixed', name: '시험 고정', category: 'etc', kind: 'fixed',
    anchor: { x: 0, y: 1 }, pixels: block('D', '#DDDD00'),
    ...overrides,
  };
}

/** 층에서 칠해진 도트의 그림판 위 범위 */
export function paintedBounds(layer) {
  let top = Infinity, bottom = -Infinity, left = Infinity, right = -Infinity;
  const { w, h, data } = layer.raster;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!data[y * w + x]) continue;
      top = Math.min(top, y + layer.y);
      bottom = Math.max(bottom, y + layer.y);
      left = Math.min(left, x + layer.x);
      right = Math.max(right, x + layer.x);
    }
  }
  return { top, bottom, left, right };
}

/** 부품의 모든 조각에서 팔레트 밖 색을 찾는다. */
export function offPaletteColors(part, allowedHex, toHex) {
  const bad = [];
  for (const key of ['pixels', 'start', 'middle', 'end']) {
    if (!part[key]) continue;
    for (const px of part[key].data) if (px && !allowedHex.has(toHex(px))) bad.push(`${part.id}.${key}: ${toHex(px)}`);
  }
  return bad;
}
