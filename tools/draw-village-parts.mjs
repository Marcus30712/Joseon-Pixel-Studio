// 건물 3탄(주막·대장간·정자) 부품을 쿼터뷰로 그려 src/parts/village-grids.js(글자 격자)로 저장한다.
// 실행: node tools/draw-village-parts.mjs
// 기와집·초가집과 같은 칸(24)·깊이(24)·기준점(바닥 앞 모서리).
//  - 대장간: 흙 기단 + 흙벽 측면 + 뒷벽 안쪽 + 기둥만 + 초가지붕 (기둥·벽 높이는 초가집과 같다)
//  - 주막: 초가집 + 평상 + 항아리 + 주기 + 가마솥 부뚜막
//  - 정자: 정자 마루·난간 + 정자 기둥 + 사모 기와지붕 (1칸 정사각)
import { mod, newCanvas, put, range, front, side, top, box, lathe, disc, surface, toGrid, writeGridsModule } from './iso-draw.mjs';
import { DIMS } from '../src/parts/house-dims.js';
import { CHOGA } from '../src/parts/choga-dims.js';

const { BAY, DEPTH } = DIMS;
const Z0 = CHOGA.BASE_Z;
const ZT = CHOGA.WALL_TOP;
const COLW = 1.5;
const hash = (a, b = 0) => mod(Math.floor(a) * 73 + Math.floor(b) * 151 + 17, 97);

// ---- 기둥만 (벽 없음): 앞 기둥 + 창방·도리. 칸마다 왼쪽 기둥을 그리고 끝 조각이 마지막 기둥 ----
const beamColor = (u, z) => (z >= ZT - 1 ? '나무' : z >= ZT - 3 ? '짙은 나무' : '나무');
function frontPost(cv, u0) {
  front(cv, 0, [u0 - COLW, u0 + COLW], [Z0, ZT - 4], (u) => (u < u0 - COLW + 0.75 ? '밝은 나무' : u >= u0 + COLW - 0.75 ? '짙은 나무' : '나무'));
  front(cv, 0, [u0 - COLW - 0.5, u0 + COLW + 0.5], [Z0, Z0 + 1], () => '돌 그늘'); // 주춧돌
}
function postsStart() {
  const cv = newCanvas();
  side(cv, -COLW, [0, DEPTH], [ZT - 4, ZT], (v, z) => (z >= ZT - 1 ? '나무' : '짙은 나무')); // 옆 창방
  frontPost(cv, 0);
  return toGrid(cv);
}
function postsMiddle() {
  const cv = newCanvas();
  front(cv, 0, [0, BAY], [ZT - 4, ZT], beamColor); // 창방·도리
  frontPost(cv, 0);
  return toGrid(cv);
}
function postsEnd() {
  const cv = newCanvas();
  frontPost(cv, 0);
  front(cv, 0, [-COLW, COLW], [ZT - 4, ZT], beamColor);
  return toGrid(cv);
}

// ---- 뒷벽 안쪽: 뒤쪽 벽의 안쪽 면(v = DEPTH)과 오른쪽 벽 안쪽 면 ----
const innerMud = (a, z) => (hash(a * 1.3, z * 0.9) < 7 ? '나무' : '밝은 나무');
function innerMiddle() {
  const cv = newCanvas();
  front(cv, DEPTH, [0, BAY], [Z0, ZT], (u, z) => {
    if (mod(u, BAY) < COLW) return '짙은 나무';                 // 뒤 기둥
    if (z >= ZT - 3) return '짙은 나무';                        // 뒤 도리
    if (z < Z0 + 1.5) return '나무';                            // 하방
    return innerMud(u, z);
  });
  top(cv, [0, BAY], [0, DEPTH], () => Z0, (u, v) => (hash(u * 0.7, v * 0.7) < 6 ? '마루' : '흙벽')); // 흙바닥
  return toGrid(cv);
}
function innerStart() {
  const cv = newCanvas();
  top(cv, [-COLW, 0], [0, DEPTH], () => Z0, () => '흙벽');
  return toGrid(cv);
}
function innerEnd() {
  const cv = newCanvas();
  side(cv, 0, [0, DEPTH], [Z0, ZT], (v, z) => {
    if (v >= DEPTH - COLW || v < COLW) return '짙은 나무';
    if (z >= ZT - 3) return '짙은 나무';
    return mod(hash(v * 1.1, z), 9) === 0 ? '밝은 나무' : '나무';
  });
  return toGrid(cv);
}

// ---- 정자 (1칸 정사각, 누마루) ----
const FLOOR = 10;        // 마루 윗면
const OUT = 2;           // 마루가 기둥 밖으로 나온 폭
const RAIL = 4;          // 난간 높이
const POST_TOP = 38;     // 기둥 위
const EAVE = 6;          // 처마가 기둥 밖으로 나온 폭
const ROOF_Z = POST_TOP + 2; // 처마 끝 윗면
const ROOF_H = 14;
function jeongjaFloor() {
  const cv = newCanvas();
  // 초석 위 짧은 동바리 (앞 두 개, 왼쪽 뒤 하나가 보인다)
  for (const [u, v] of [[0, DEPTH], [0, 0], [BAY, 0]]) {
    box(cv, [u - 1.5, u + 1.5], [v - 1.5, v + 1.5], [0, 1.5], { front: '돌 그늘', side: '짙은 돌', top: '화강암' });
    box(cv, [u - 1, u + 1], [v - 1, v + 1], [1.5, FLOOR - 2], { front: '석간주', side: '짙은 나무', top: '나무' });
  }
  // 마루 판
  box(cv, [-OUT, BAY + OUT], [-OUT, DEPTH + OUT], [FLOOR - 2, FLOOR], {
    front: (u, z) => (z >= FLOOR - 0.5 ? '밝은 나무' : '나무'),
    side: () => '짙은 나무',
    top: (u, v) => (mod(v + OUT, 3) < 0.5 ? '나무' : u < -OUT + 0.75 || v < -OUT + 0.75 ? '밝은 나무' : '마루'),
  });
  // 계단 (앞 가운데 돌 두 단)
  box(cv, [BAY / 2 - 4, BAY / 2 + 4], [-OUT - 4, -OUT], [0, 4], { front: '돌 그늘', side: '짙은 돌', top: '화강암' });
  box(cv, [BAY / 2 - 4, BAY / 2 + 4], [-OUT - 2, -OUT], [4, FLOOR - 2], { front: '돌 그늘', side: '짙은 돌', top: '화강암' });
  // 계자난간: 앞(계단 자리는 비움)과 왼쪽
  const rail = (s, onFront) => {
    const ok = (t) => !(onFront && t > BAY / 2 - 4 && t < BAY / 2 + 4);
    for (const t of range(-OUT, (onFront ? BAY : DEPTH) + OUT)) {
      if (!ok(t)) continue;
      for (const z of range(FLOOR, FLOOR + RAIL)) {
        const isRail = z >= FLOOR + RAIL - 1;
        const isBaluster = mod(t + OUT, 3) < 0.75;
        if (!isRail && !isBaluster) continue;
        if (onFront) put(cv, t, s, z, isRail ? '석간주' : '나무');
        else put(cv, s, t, z, isRail ? '석간주' : '짙은 나무');
      }
    }
  };
  rail(-OUT, false);
  rail(-OUT, true);
  return toGrid(cv);
}
function jeongjaPosts() {
  const cv = newCanvas();
  const post = (u, v) => box(cv, [u - 1, u + 1], [v - 1, v + 1], [FLOOR, POST_TOP], { front: '석간주', side: '짙은 나무', top: '장단' });
  post(BAY, DEPTH); post(0, DEPTH); post(BAY, 0);
  // 뒤·옆 창방 (단청)
  front(cv, DEPTH, [0, BAY], [POST_TOP - 3, POST_TOP], (u, z) => (z >= POST_TOP - 1 ? '뇌록' : mod(u, 4) < 1 ? '장단' : '뇌록'));
  side(cv, BAY, [0, DEPTH], [POST_TOP - 3, POST_TOP], () => '하엽');
  post(0, 0);
  side(cv, -1, [0, DEPTH], [POST_TOP - 3, POST_TOP], (v, z) => (z >= POST_TOP - 1 ? '뇌록' : mod(v, 4) < 1 ? '장단' : '하엽'));
  front(cv, -1, [0, BAY], [POST_TOP - 3, POST_TOP], (u, z) => (z >= POST_TOP - 1 ? '뇌록' : mod(u, 4) < 1 ? '장단' : '뇌록'));
  return toGrid(cv);
}
function samoRoof() {
  const cv = newCanvas();
  const c = BAY / 2;
  const R = BAY / 2 + EAVE;
  const zAt = (u, v) => {
    const d = Math.max(Math.abs(u - c), Math.abs(v - c));
    return ROOF_Z + ROOF_H * (1 - d / R) + 1.5 * (Math.min(Math.abs(u - c), Math.abs(v - c)) / R) * 0; // 곧은 사모지붕
  };
  // 처마 두께 (앞·왼쪽 끝)
  front(cv, c - R, [c - R, c + R], () => [ROOF_Z - 3, ROOF_Z], (u, z) => (z >= ROOF_Z - 1 ? '진회' : mod(u, 3) < 1 ? '뇌록' : '짙은 나무'));
  side(cv, c - R, [c - R, c + R], () => [ROOF_Z - 3, ROOF_Z], (v, z) => (z >= ROOF_Z - 1 ? '먹기와' : mod(v, 3) < 1 ? '하엽' : '짙은 나무'));
  surface(cv, [c - R, c + R], [c - R, c + R], zAt, (u, v) => {
    const du = Math.abs(u - c);
    const dv = Math.abs(v - c);
    if (Math.abs(du - dv) < 0.6) return '먹기와';                         // 내림마루
    const frontFace = dv > du && v < c;                                   // 앞면(밝음)
    const leftFace = du > dv && u < c;                                    // 왼쪽 면(그늘)
    const d = Math.max(du, dv);
    if (d > R - 1.5) return frontFace ? '연회' : '진회';                  // 막새
    const groove = mod(frontFace ? u : v, 3) < 0.75;
    if (frontFace) return groove ? '진회' : '회';
    if (leftFace) return groove ? '먹기와' : '진회';
    return '진회';
  }, { step: 0.125 });
  // 절병통 (꼭대기 장식)
  lathe(cv, c, c, [ROOF_Z + ROOF_H - 1, ROOF_Z + ROOF_H + 5], (z) => (z < ROOF_Z + ROOF_H + 2 ? 1.6 : 1), (a) => (a < 0 ? '진회' : '먹기와'));
  return toGrid(cv);
}

// ---- 주막 소품 ----
function jugi() {
  const cv = newCanvas();
  box(cv, [-1.5, 1.5], [-1.5, 1.5], [0, 2], { front: '돌 그늘', side: '짙은 돌', top: '화강암' });
  box(cv, [-0.75, 0.75], [-0.75, 0.75], [2, 32], { front: '나무', side: '짙은 나무', top: '밝은 나무' });
  front(cv, -1, [0, 11], [30, 31.5], () => '짙은 나무'); // 가로대
  // 깃발: 흰 천에 붉은 테두리, 가운데 酒 자를 닮은 검은 획
  front(cv, -1.25, [2, 10], [17, 30], (u, z) => {
    if (u < 2.75 || u >= 9.25 || z < 17.75 || z >= 29.25) return '적';
    const lu = u - 2.75;
    const lz = 29.25 - z;
    const stroke = (lu < 1 && lz > 2 && lz < 9 && mod(lz, 3) < 1)          // 氵
      || (lz > 1.5 && lz < 2.5 && lu > 1.5)                                // 一
      || (lu > 2 && lu < 2.75 && lz > 1.5 && lz < 9.5)                    // 丨
      || (lu > 4.25 && lu < 5 && lz > 1.5 && lz < 9.5)                    // 丨
      || (lz > 4.5 && lz < 5.25 && lu > 2) || (lz > 8.5 && lz < 9.5 && lu > 2); // 口
    return stroke ? '흑' : '백';
  });
  return toGrid(cv);
}
function gamasot() {
  const cv = newCanvas();
  const [U, V, H] = [14, 12, 8];
  box(cv, [0, U], [0, V], [0, H], {
    front: (u, z) => {
      const du = u - U / 2;
      if (z < 5 && Math.abs(du) < 2.5 && z < 5 - (Math.abs(du) > 1.5 ? 1 : 0)) return z < 1.5 ? (mod(u, 2) < 1 ? '장단' : '석황') : '흑'; // 아궁이 불
      return hash(u, z) < 8 ? '밝은 나무' : '흙벽';
    },
    side: (v, z) => (hash(v, z) < 8 ? '나무' : '밝은 나무'),
    top: () => '흙벽',
  });
  // 가마솥
  const c = [U / 2, V / 2];
  lathe(cv, c[0], c[1], [H - 1, H + 3], (z) => 5 - (z - H + 1) * 0.3, (a, z, e) => (e ? '흑' : a < -0.6 ? '진회' : '먹기와'));
  disc(cv, c[0], c[1], H + 3, 5.2, (d) => (d > 4.6 ? '흑' : '먹기와')); // 솥전
  disc(cv, c[0], c[1], H + 3.5, 4.2, (d) => (d < 1 ? '짙은 나무' : '나무')); // 나무 뚜껑
  box(cv, [c[0] - 0.75, c[0] + 0.75], [c[1] - 2, c[1] + 2], [H + 3.5, H + 5], { front: '짙은 나무', side: '짙은 나무', top: '밝은 나무' }); // 손잡이
  return toGrid(cv);
}

// ---- 대장간 소품 ----
function hwadeok() {
  const cv = newCanvas();
  const [U, V, H] = [12, 12, 9];
  box(cv, [0, U], [0, V], [0, H], {
    front: (u, z) => (mod(z, 3) < 0.5 || mod(u + Math.floor(z / 3) * 2, 4) < 0.5 ? '짙은 돌' : '돌 그늘'),
    side: (v, z) => (mod(z, 3) < 0.5 || mod(v + Math.floor(z / 3) * 2, 4) < 0.5 ? '흑' : '짙은 돌'),
    top: (u, v) => (u < 1.5 || v < 1.5 || u > U - 1.5 || v > V - 1.5 ? '화강암' : hash(u * 2, v * 2) % 5 === 0 ? '석황' : hash(u * 2, v * 2) % 3 === 0 ? '장단' : '흑'),
  });
  // 불꽃
  for (const [du, dv, h] of [[4, 5, 4], [6, 6, 6], [8, 5, 3], [6, 8, 4]]) {
    for (const z of range(H, H + h)) put(cv, du, dv, z, z > H + h - 1.5 ? '황' : z > H + h - 3 ? '석황' : '장단');
  }
  return toGrid(cv);
}
function moru() {
  const cv = newCanvas();
  lathe(cv, 4, 4, [0, 6], () => 3.2, (a, z, e) => (e ? '짙은 나무' : a < -0.5 ? '밝은 나무' : mod(z, 3) < 0.5 ? '짙은 나무' : '나무')); // 나무 받침
  disc(cv, 4, 4, 6, 3.2, (d) => (d > 2.4 ? '나무' : mod(d, 1) < 0.4 ? '짙은 나무' : '밝은 나무'));
  box(cv, [1, 8], [2.5, 5.5], [6, 8], { front: '먹기와', side: '흑', top: '진회' });             // 몸
  box(cv, [0, 9], [2, 6], [8, 10], { front: '진회', side: '먹기와', top: '연회' });              // 윗면
  box(cv, [9, 12], [3, 5], [8.5, 10], { front: '진회', side: '먹기와', top: '연회' });           // 뿔
  return toGrid(cv);
}
function pulmu() {
  const cv = newCanvas();
  box(cv, [0, 12], [0, 7], [0, 6], {
    front: (u, z) => (u < 1 || u > 11 || z > 5 ? '짙은 나무' : mod(u, 3) < 0.6 ? '나무' : '밝은 나무'),
    side: () => '짙은 나무',
    top: (u) => (mod(u, 4) < 0.75 ? '나무' : '마루'),
  });
  box(cv, [12, 16], [2.5, 4.5], [1.5, 3], { front: '진회', side: '먹기와', top: '연회' }); // 바람 구멍(쇠통)
  box(cv, [3, 4.5], [3, 4.5], [6, 14], { front: '나무', side: '짙은 나무', top: '밝은 나무' }); // 손잡이
  box(cv, [1.5, 6], [3, 4.5], [13, 14.5], { front: '밝은 나무', side: '나무', top: '마루' });
  return toGrid(cv);
}

const GRIDS = {
  'posts-open': { start: postsStart(), middle: postsMiddle(), end: postsEnd() },
  'inner-back-wall': { start: innerStart(), middle: innerMiddle(), end: innerEnd() },
  'jeongja-floor': { pixels: jeongjaFloor() },
  'jeongja-posts': { pixels: jeongjaPosts() },
  'samo-roof': { pixels: samoRoof() },
  jugi: { pixels: jugi() },
  gamasot: { pixels: gamasot() },
  hwadeok: { pixels: hwadeok() },
  moru: { pixels: moru() },
  pulmu: { pixels: pulmu() },
};

writeGridsModule('src/parts/village-grids.js',
  '// 자동 생성 파일: node tools/draw-village-parts.mjs\n'
  + '// 글자 하나 = 도트 하나, "." = 투명. origin = 세계 원점(바닥 앞 모서리)의 격자 좌표.\n\n',
  GRIDS);
