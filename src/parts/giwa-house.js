// 기와집 시작 부품 세트 (맞배지붕). 그림은 giwa-house-grids.js, 치수는 house-dims.js.
import { HOUSE } from './house-dims.js';
import { KEY, GRIDS } from './giwa-house-grids.js';
import { partBuilder } from './build.js';

export { HOUSE };

const { stretch, fixed } = partBuilder(GRIDS, KEY);
const SPANS = { step: HOUSE.STEP, minSpans: HOUSE.MIN_SPANS, maxSpans: HOUSE.MAX_SPANS, defaultSpans: HOUSE.DEFAULT_SPANS };
const stepped = () => ({ step: { ...HOUSE.STEP } });

export const GIWA_HOUSE_PARTS = [
  stretch('giwa-roof-matbae', '맞배 기와지붕', 'roof', SPANS),
  stretch('wall-front', '정면 기둥·회벽', 'wall', SPANS),
  fixed('wall-side', '측면 벽', 'wall'),
  fixed('door-ttisal', '띠살 여닫이문', 'opening', stepped()),
  fixed('window-ttisal', '띠살 창', 'opening', stepped()),
  stretch('base-stone', '돌 기단', 'base', SPANS),
  stretch('toenmaru', '툇마루', 'base', SPANS),
  fixed('chimney', '굴뚝', 'etc'),
  fixed('daetdol', '댓돌', 'etc'),
];
