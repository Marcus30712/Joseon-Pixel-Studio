// 기와집 시작 부품 세트 (맞배지붕). 그림은 giwa-house-grids.js, 치수는 house-dims.js.
import { rasterFromGrid } from '../core/raster.js';
import { HOUSE } from './house-dims.js';
import { KEY, GRIDS } from './giwa-house-grids.js';

export { HOUSE };

const raster = (g) => rasterFromGrid(g.rows, KEY);
const pt = ([x, y]) => ({ x, y });

function stretchPart(id, name, category) {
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
    step: { ...HOUSE.STEP },
    minSpans: HOUSE.MIN_SPANS, maxSpans: HOUSE.MAX_SPANS, defaultSpans: HOUSE.DEFAULT_SPANS,
  };
}

function fixedPart(id, name, category, withStep = false) {
  const g = GRIDS[id].pixels;
  const part = { id, name, category, kind: 'fixed', anchor: pt(g.origin), pixels: raster(g) };
  if (withStep) part.step = { ...HOUSE.STEP };
  return part;
}

export const GIWA_HOUSE_PARTS = [
  stretchPart('giwa-roof-matbae', '맞배 기와지붕', 'roof'),
  stretchPart('wall-front', '정면 기둥·회벽', 'wall'),
  fixedPart('wall-side', '측면 벽', 'wall'),
  fixedPart('door-ttisal', '띠살 여닫이문', 'opening', true),
  fixedPart('window-ttisal', '띠살 창', 'opening', true),
  stretchPart('base-stone', '돌 기단', 'base'),
  stretchPart('toenmaru', '툇마루', 'base'),
  fixedPart('chimney', '굴뚝', 'etc'),
  fixedPart('daetdol', '댓돌', 'etc'),
];
