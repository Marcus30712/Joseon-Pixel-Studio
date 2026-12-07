// 글자 격자(GRIDS) → 부품 객체. 세트 파일들이 같이 쓴다.
import { rasterFromGrid } from '../core/raster.js';

const pt = ([x, y]) => ({ x, y });

export function partBuilder(GRIDS, KEY) {
  const raster = (g) => rasterFromGrid(g.rows, KEY);
  return {
    /** 늘어나는 부품: start + middle×칸 + end */
    stretch(id, name, category, { step, minSpans, maxSpans, defaultSpans }) {
      const g = GRIDS[id];
      const [sx, sy] = g.start.origin;
      const [mx, my] = g.middle.origin;
      const [ex, ey] = g.end.origin;
      return {
        id, name, category, kind: 'stretch',
        anchor: pt(g.start.origin),
        start: raster(g.start), middle: raster(g.middle), end: raster(g.end),
        middleAt: { x: sx - mx, y: sy - my },
        endAt: { x: mx - ex, y: my - ey },
        step: { ...step },
        minSpans, maxSpans, defaultSpans,
      };
    },
    /** 고정 부품. extra: step, place 등 */
    fixed(id, name, category, extra = {}) {
      const g = GRIDS[id].pixels;
      return { id, name, category, kind: 'fixed', anchor: pt(g.origin), pixels: raster(g), ...extra };
    },
  };
}
