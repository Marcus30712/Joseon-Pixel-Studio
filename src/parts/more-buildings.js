// v0.8.0 건물 4묶음 (양반집·절·성과 관아·농가 부속채).
// 그림은 more-buildings-grids.js (node tools/draw-more-buildings.mjs).
// 늘어나는 부품 5개는 기와집(1~5칸)·돌담(1~6칸)과 같은 걸음으로 맞물리고,
// '한 채' 건물은 입체 모형(models/whole.js)의 0번 장이라 돌리기 GIF가 된다.
import { HOUSE } from './house-dims.js';
import { FENCE } from './things.js';
import { KEY, GRIDS } from './more-buildings-grids.js';
import { partBuilder } from './build.js';

const { stretch, fixed } = partBuilder(GRIDS, KEY);
const whole = (id, name) => fixed(id, name, 'whole');
const HOUSE_SPANS = { step: HOUSE.STEP, minSpans: HOUSE.MIN_SPANS, maxSpans: HOUSE.MAX_SPANS, defaultSpans: HOUSE.DEFAULT_SPANS };
const FENCE_SPANS = { step: FENCE.STEP, minSpans: FENCE.MIN_SPANS, maxSpans: FENCE.MAX_SPANS, defaultSpans: FENCE.DEFAULT_SPANS };

export const MORE_BUILDING_PARTS = [
  // 양반집
  stretch('giwa-roof-paljak', '팔작 기와지붕', 'roof', HOUSE_SPANS),
  stretch('numaru', '누마루', 'base', HOUSE_SPANS),
  stretch('wall-giwa-dam', '기와 담장', 'wall', FENCE_SPANS),
  whole('sosuldaemun', '솟을대문'),
  // 절
  stretch('wall-dancheong', '단청 기둥 정면', 'wall', HOUSE_SPANS),
  whole('seoktap', '삼층 석탑'),
  whole('iljumun', '일주문'),
  whole('jonggak', '종각'),
  // 성과 관아
  stretch('fortress-wall', '성벽', 'wall', FENCE_SPANS),
  whole('seongmun', '성문'),
  whole('hongsalmun', '홍살문'),
  whole('bongsudae', '봉수대'),
  // 농가 부속채
  whole('oeyanggan', '외양간'),
  whole('dwitgan', '뒷간'),
  whole('wondumak', '원두막'),
  whole('mullebang', '물레방앗간'),
];
