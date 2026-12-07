// 건물 3탄: 주막·대장간·정자 부품. 그림은 village-grids.js (node tools/draw-village-parts.mjs).
// 대장간은 초가집 부품(흙 기단·흙벽 측면·초가지붕)과, 주막은 초가집·평상·항아리와 같이 쓴다.
import { HOUSE } from './house-dims.js';
import { KEY, GRIDS } from './village-grids.js';
import { partBuilder } from './build.js';

const { stretch, fixed } = partBuilder(GRIDS, KEY);
const SPANS = { step: HOUSE.STEP, minSpans: HOUSE.MIN_SPANS, maxSpans: HOUSE.MAX_SPANS, defaultSpans: HOUSE.DEFAULT_SPANS };

export const VILLAGE_PARTS = [
  stretch('posts-open', '기둥만 (벽 없음)', 'wall', SPANS),
  stretch('inner-back-wall', '뒷벽 안쪽 (벽 없는 집)', 'wall', SPANS),
  fixed('jeongja-floor', '정자 마루·난간', 'base'),
  fixed('jeongja-posts', '정자 기둥', 'wall'),
  fixed('samo-roof', '사모 기와지붕', 'roof'),
  fixed('jugi', '주기 (술 깃발)', 'thing'),
  fixed('gamasot', '가마솥 부뚜막', 'thing'),
  fixed('hwadeok', '화덕', 'thing'),
  fixed('moru', '모루', 'thing'),
  fixed('pulmu', '풀무', 'thing'),
];
