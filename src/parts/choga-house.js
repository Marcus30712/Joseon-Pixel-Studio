// 초가집 부품 세트. 그림은 choga-grids.js (node tools/draw-choga-parts.mjs), 치수는 choga-dims.js.
// 문·창·댓돌·굴뚝은 기와집 세트 것을 같이 쓴다.
import { HOUSE } from './house-dims.js';
import { CHOGA } from './choga-dims.js';
import { KEY, GRIDS } from './choga-grids.js';
import { partBuilder } from './build.js';

export { CHOGA };

const { stretch, fixed } = partBuilder(GRIDS, KEY);
const SPANS = { step: HOUSE.STEP, minSpans: HOUSE.MIN_SPANS, maxSpans: HOUSE.MAX_SPANS, defaultSpans: HOUSE.DEFAULT_SPANS };

export const CHOGA_PARTS = [
  stretch('choga-roof', '초가지붕', 'roof', SPANS),
  stretch('mud-wall-front', '흙벽 정면', 'wall', SPANS),
  fixed('mud-wall-side', '흙벽 측면', 'wall'),
  stretch('mud-base', '흙 기단', 'base', SPANS),
];
