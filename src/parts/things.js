// 물건 세트 (쿼터뷰). 그림은 things-grids.js (node tools/draw-thing-parts.mjs).
import { KEY, GRIDS } from './things-grids.js';
import { partBuilder } from './build.js';

/** 돌담·울타리: 정면 방향으로 1칸씩 늘어난다 */
export const FENCE = { STEP: { dx: 24, dy: -12 }, MIN_SPANS: 1, MAX_SPANS: 6, DEFAULT_SPANS: 2 };

const { stretch, fixed } = partBuilder(GRIDS, KEY);
const SPANS = { step: FENCE.STEP, minSpans: FENCE.MIN_SPANS, maxSpans: FENCE.MAX_SPANS, defaultSpans: FENCE.DEFAULT_SPANS };

export const THING_PARTS = [
  fixed('jar-large', '큰 항아리', 'thing'),
  fixed('jar-small', '작은 항아리', 'thing'),
  fixed('jige', '지게', 'thing'),
  fixed('straw-bundle', '짚단', 'thing'),
  fixed('rice-stack', '볏가리', 'thing'),
  fixed('woodpile', '장작더미', 'thing'),
  fixed('well', '우물', 'thing'),
  fixed('pyeongsang', '평상', 'thing'),
  fixed('mortar', '절구', 'thing'),
  fixed('millstone', '맷돌', 'thing'),
  fixed('lantern', '등롱', 'thing'),
  stretch('stone-wall', '돌담', 'thing', SPANS),
  stretch('brush-fence', '싸리 울타리', 'thing', SPANS),
];
