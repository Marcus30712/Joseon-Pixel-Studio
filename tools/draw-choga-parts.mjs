// 초가집 부품(쿼터뷰 4개)을 그려 src/parts/choga-grids.js(글자 격자)로 저장한다.
// 실행: node tools/draw-choga-parts.mjs
// 기와집과 같은 칸(24)·깊이(24)·기준점. 문·창은 기와집 것을 같이 쓴다.
import { mod, newCanvas, front, side, top, surface, toGrid, writeGridsModule } from './iso-draw.mjs';
import { DIMS } from '../src/parts/house-dims.js';
import { CHOGA } from '../src/parts/choga-dims.js';

const { BAY, DEPTH, BASE_FRONT, BASE_MARGIN } = DIMS;
const { BASE_Z: Z0, WALL_TOP: ZT, EAVE_Z, EAVE_T, ROOF_H, EAVE_OUT, VERGE_OUT } = CHOGA;
const COLW = 1;                                  // 기둥 반폭 (흙벽집은 기둥이 가늘다)
const V0 = -EAVE_OUT;
const V1 = DEPTH + EAVE_OUT;
const V_RIDGE = (V0 + V1) / 2;
const hash = (a, b = 0) => mod(Math.floor(a) * 73 + Math.floor(b) * 151 + 17, 97);

// ---- 지붕: 둥근 볏짚 지붕, 양 끝은 둥글게 처마 높이까지 내려온다 ----
const dome = (v) => Math.sin((Math.PI * (v - V0)) / (V1 - V0));
const endRound = (d) => Math.sqrt(Math.sin((Math.PI / 2) * Math.min(1, Math.max(0, d) / VERGE_OUT)));
const roofZ = (v, d = VERGE_OUT) => EAVE_Z + ROOF_H * dome(v) * endRound(d);

function strawColor(u, v) {
  if (Math.abs(v - V_RIDGE) < 1.75) return mod(u + (v - V_RIDGE) * 2, 3) < 1.5 ? '볏짚 그늘' : '마른 짚'; // 용마름
  if (v > V_RIDGE) return mod(u, 6) < 0.75 ? '볏짚 그늘' : '볏짚';
  if (mod(u, 6) < 0.6 || mod(v - V0, 7) < 0.6) return '볏짚 그늘';          // 새끼줄 그물
  if (v > V_RIDGE - 6) return '마른 짚';                                       // 볕 받는 윗부분
  return '볏짚';
}
const eaveColor = (u, z) => (z > EAVE_Z - 1 ? '볏짚' : mod(u, 1.5) < 0.6 ? '볏짚' : '볏짚 그늘');

/** dist(u) = 지붕 끝에서 떨어진 거리 */
function drawRoof(cv, u0, u1, dist, step) {
  // 처마 두께 (앞면)
  front(cv, V0, [u0, u1], (u) => { const z = roofZ(V0, dist(u)); return [z - EAVE_T, z]; }, eaveColor);
  surface(cv, [u0, u1], [V0, V1], (u, v) => roofZ(v, dist(u)), (u, v) => (dist(u) < 1.5 ? '볏짚 그늘' : strawColor(u, v)), { step });
}
function roofStart() {
  const cv = newCanvas();
  // 둥근 끝의 두께 (옆면)
  side(cv, -VERGE_OUT, [V0, V1], (v) => { const z = roofZ(v, 0); return [z - EAVE_T, z]; }, (v, z) => (mod(v, 1.5) < 0.6 || z > EAVE_Z - 1 ? '볏짚' : '볏짚 그늘'));
  drawRoof(cv, -VERGE_OUT, 0, (u) => u + VERGE_OUT, 1 / 32);
  return toGrid(cv);
}
function roofMiddle() { const cv = newCanvas(); drawRoof(cv, 0, BAY, () => VERGE_OUT); return toGrid(cv); }
function roofEnd() { const cv = newCanvas(); drawRoof(cv, 0, VERGE_OUT, (u) => VERGE_OUT - u, 1 / 32); return toGrid(cv); }

// ---- 흙벽 ----
function mud(a, z, light) {
  const k = hash(a * 1.3, z * 0.9);
  if (k < 6) return light ? '마루' : '흙벽';      // 잔돌·짚 부스러기
  if (k > 93) return '밝은 나무';                 // 금
  return light ? '흙벽' : '밝은 나무';
}
function frontWallColor(u, z) {
  const um = mod(u, BAY);
  if (um < COLW || um >= BAY - COLW) return um >= BAY - COLW ? '짙은 나무' : '나무';  // 기둥
  if (z < Z0 + 2) return '짙은 나무';                                                  // 하방
  if (z >= ZT - 3) return z >= ZT - 1 ? '나무' : '짙은 나무';                          // 상방·도리
  return mud(um, z, true);
}
function wallStart() { const cv = newCanvas(); front(cv, 0, [-COLW, 0], [Z0, ZT], frontWallColor); return toGrid(cv); }
function wallMiddle() { const cv = newCanvas(); front(cv, 0, [0, BAY], [Z0, ZT], frontWallColor); return toGrid(cv); }
function wallEnd() { const cv = newCanvas(); front(cv, 0, [0, COLW], [Z0, ZT], frontWallColor); return toGrid(cv); }
function wallSide() {
  const cv = newCanvas();
  side(cv, 0, [0, DEPTH], [Z0, ZT], (v, z) => {
    if (v < COLW || v >= DEPTH - COLW) return '짙은 나무';
    if (z < Z0 + 2 || z >= ZT - 3) return '짙은 나무';
    if (z >= ZT - 18 && z < ZT - 8 && v >= 9 && v < 15) {                           // 봉창(작은 들창)
      if (v < 9.75 || v >= 14.25 || z < ZT - 17.25 || z >= ZT - 8.75) return '나무';
      return mod(v, 1.5) < 0.5 ? '나무' : '한지';
    }
    return mud(v, z, false);
  });
  return toGrid(cv);
}

// ---- 흙 기단 (3도트) ----
const baseFront = (u, z) => (z >= Z0 - 0.5 ? '흙벽' : hash(u * 0.5) % 9 === 0 ? '짙은 돌' : '밝은 나무');
const baseTopColor = (u, v) => (hash(u * 1.7, v * 1.3) < 5 ? '마루' : '흙벽');
function baseTop(cv, u0, u1) { top(cv, [u0, u1], [-BASE_FRONT, DEPTH + BASE_MARGIN], () => Z0, baseTopColor); }
function baseStart() {
  const cv = newCanvas();
  side(cv, -BASE_MARGIN, [-BASE_FRONT, DEPTH + BASE_MARGIN], [0, Z0], (v, z) => (z >= Z0 - 0.5 ? '흙벽' : '나무'));
  front(cv, -BASE_FRONT, [-BASE_MARGIN, 0], [0, Z0], baseFront);
  baseTop(cv, -BASE_MARGIN, 0);
  return toGrid(cv);
}
function baseMiddle() { const cv = newCanvas(); front(cv, -BASE_FRONT, [0, BAY], [0, Z0], baseFront); baseTop(cv, 0, BAY); return toGrid(cv); }
function baseEnd() { const cv = newCanvas(); front(cv, -BASE_FRONT, [0, BASE_MARGIN], [0, Z0], baseFront); baseTop(cv, 0, BASE_MARGIN); return toGrid(cv); }

const GRIDS = {
  'choga-roof': { start: roofStart(), middle: roofMiddle(), end: roofEnd() },
  'mud-wall-front': { start: wallStart(), middle: wallMiddle(), end: wallEnd() },
  'mud-wall-side': { pixels: wallSide() },
  'mud-base': { start: baseStart(), middle: baseMiddle(), end: baseEnd() },
};

writeGridsModule('src/parts/choga-grids.js',
  '// 자동 생성 파일: node tools/draw-choga-parts.mjs\n'
  + '// 글자 하나 = 도트 하나, "." = 투명. origin = 세계 원점(집 바닥 앞 모서리)의 격자 좌표.\n\n',
  GRIDS);
