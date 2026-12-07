// 물건 세트(쿼터뷰 13개)를 그려 src/parts/things-grids.js(글자 격자)로 저장한다.
// 실행: node tools/draw-thing-parts.mjs
// 크기 기준: 캐릭터 약 20×32. 큰 항아리 ≈ 허리, 우물 ≈ 지름 1칸, 평상 ≈ 1칸×0.75칸.
import { mod, newCanvas, put, range, front, side, top, box, lathe, disc, toGrid, writeGridsModule } from './iso-draw.mjs';

const BAY = 24;
const hash = (a, b = 0) => mod(Math.floor(a) * 73 + Math.floor(b) * 151 + 17, 97);

// 둥근 그릇 음영: 왼쪽이 밝고 오른쪽 끝이 어둡다
// ---- 항아리 ----
function jar({ r0, rMax, zMax, rNeck, h, lid }) {
  const cv = newCanvas();
  const c = rMax + 0.5;
  const profile = (z) => {
    if (z < zMax) return r0 + (rMax - r0) * Math.sin((z / zMax) * (Math.PI / 2));
    if (z < h - 1) return rNeck + (rMax - rNeck) * Math.cos(((z - zMax) / (h - 1 - zMax)) * (Math.PI / 2));
    return rNeck + 0.6; // 입술
  };
  lathe(cv, c, c, [0, h], profile, (a, z) => {
    if (z >= h - 1) return a > 1.2 ? '짙은 나무' : '나무';
    if (a > -0.5 && a < -0.2 && z > zMax - 2 && z < zMax + 2) return '밝은 나무'; // 윤 나는 어깨
    if (a < -1.2) return '나무';
    if (a > 1.35) return '흑';
    return '짙은 나무';
  });
  if (lid) {
    disc(cv, c, c, h, rNeck + 1.2, (d) => (d > rNeck + 0.4 ? '밝은 나무' : '나무'));
    disc(cv, c, c, h + 1, 1.2, () => '밝은 나무'); // 꼭지
  } else {
    disc(cv, c, c, h, rNeck + 0.6, (d) => (d > rNeck - 0.4 ? '나무' : '흑'));
  }
  return toGrid(cv);
}

// ---- 지게 ----
function jige() {
  const cv = newCanvas();
  const lean = 0.22; // 뒤로 기운 정도
  const pole = (u0) => {
    for (const z of range(0, 30)) for (const u of range(u0, u0 + 1.5)) {
      put(cv, u, z * lean, z, u < u0 + 0.5 ? '밝은 나무' : '나무');
    }
  };
  pole(0); pole(9);
  for (const zc of [7, 17, 25]) { // 세장(가로대)
    for (const u of range(1.5, 9)) for (const z of range(zc, zc + 1.25)) put(cv, u, z * lean, z, '짙은 나무');
  }
  for (const u0 of [0, 9]) { // 앞으로 뻗은 가지(짐 얹는 곳)
    for (const t of range(0, 7)) for (const u of range(u0, u0 + 1.25)) put(cv, u, 12 * lean - t, 12 + t * 0.55, '나무');
  }
  // 등태(짚 방석)와 멜빵
  for (const u of range(1.5, 9)) for (const z of range(12, 16)) put(cv, u, z * lean + 0.2, z, mod(u, 2) < 1 ? '볏짚' : '볏짚 그늘');
  for (const z of range(4, 16)) { put(cv, 3, z * lean - 0.5, z, '볏짚 그늘'); put(cv, 7, z * lean - 0.5, z, '볏짚 그늘'); }
  // 작대기
  for (const t of range(0, 24)) put(cv, 5 - t * 0.05, -6 + t * 0.32, t, '짙은 나무');
  return toGrid(cv);
}

// ---- 짚단, 볏가리 ----
function strawBundle() {
  const cv = newCanvas();
  const c = 4;
  const r = (z) => (z < 8 ? 3 - (z > 6 ? 0.6 : 0) : 3 + (z - 8) * 0.35);
  lathe(cv, c, c, [0, 13], r, (a, z, e) => {
    if (z >= 6 && z < 7.25) return '볏짚 그늘';                        // 묶은 끈
    if (e) return '볏짚 그늘';
    if (mod(a * 6, 1) < 0.25) return z > 8 ? '볏짚' : '볏짚 그늘';       // 짚 결
    return a < -0.4 || z > 9 ? '마른 짚' : '볏짚';
  });
  disc(cv, c, c, 13, 5.1, (d, ang) => (mod(ang * 5, 1) < 0.3 ? '볏짚' : '마른 짚'));
  return toGrid(cv);
}

function riceStack() {
  const cv = newCanvas();
  const c = 9.5;
  const H = 21;
  const r = (z) => (z < 3 ? 9 : 9 * (1 - (z - 3) / (H - 1)) + 1);
  lathe(cv, c, c, [0, H], r, (a, z, e) => {
    if (e) return '볏짚 그늘';
    const ring = Math.floor(z / 3);
    if (mod(z, 3) < 0.5) return '볏짚 그늘';                            // 단 사이 그늘
    if (a > 0.6) return '볏짚 그늘';
    return ring % 2 ? '볏짚' : '마른 짚';
  });
  // 꼭대기 짚 고깔
  lathe(cv, c, c, [H, H + 5], (z) => 1.6 - (z - H) * 0.3, (a) => (a > 0.3 ? '볏짚 그늘' : '마른 짚'));
  return toGrid(cv);
}

// ---- 장작더미 ----
function woodpile() {
  const cv = newCanvas();
  const [U, V, H] = [20, 9, 13];
  const logRow = (z) => Math.floor(z / 4.25);
  const end = (u, z) => { // 통나무 마구리
    const row = logRow(z);
    const cu = mod(u + (row % 2) * 2, 4) - 2;
    const cz = mod(z, 4.25) - 2.1;
    const d = Math.hypot(cu, cz);
    if (d > 2) return '짙은 나무';
    if (d > 1.4) return '나무';
    return d < 0.5 ? '나무' : '밝은 나무';
  };
  side(cv, 0, [0, V], [0, H], (v, z) => (mod(z, 4.25) < 0.6 ? '짙은 나무' : (mod(v + logRow(z) * 3, 9) < 0.6 ? '짙은 나무' : '나무')));
  front(cv, 0, [0, U], [0, H], end);
  top(cv, [0, U], [0, V], () => H, (u) => (mod(u + 1, 4) < 0.75 ? '짙은 나무' : '나무'));
  return toGrid(cv);
}

// ---- 우물 ----
function well() {
  const cv = newCanvas();
  const R = 11.5;
  const c = R + 0.5;
  const H = 8;
  const stone = (a, z, e) => {
    if (e) return '짙은 돌';
    const row = Math.floor(z / 2.7);
    if (mod(z, 2.7) < 0.45) return '짙은 돌';
    if (mod(a * 4 + row * 0.5, 1) < 0.12) return '짙은 돌';
    if (a > 0.7) return '돌 그늘';
    return hash(a * 4 + row * 0.5, row) % 3 === 0 ? '돌 그늘' : '화강암';
  };
  lathe(cv, c, c, [0, H], () => R, stone);
  disc(cv, c, c, H, R, (d) => (d > R - 2.4 ? (d > R - 0.6 ? '돌 그늘' : '화강암') : d > R - 3.2 ? '흑' : '삼청'));
  disc(cv, c, c, H, R - 6, () => '흑'); // 깊은 물
  // 두레박 틀
  const post = (u, v) => box(cv, [u - 0.75, u + 0.75], [v - 0.75, v + 0.75], [H, H + 16], { front: '나무', side: '짙은 나무', top: '밝은 나무' });
  post(c - R + 1, c);
  post(c + R - 1, c);
  for (const u of range(c - R + 0.25, c + R - 0.25)) for (const z of range(H + 14, H + 16)) put(cv, u, c - 0.8, z, z >= H + 15 ? '밝은 나무' : '나무');
  for (const z of range(H + 5, H + 14)) put(cv, c, c - 0.8, z, '마른 짚'); // 줄
  box(cv, [c - 1.5, c + 1.5], [c - 2.3, c + 0.7], [H + 2.5, H + 5], { front: '나무', side: '짙은 나무', top: '흑' }); // 두레박
  return toGrid(cv);
}

// ---- 평상 ----
function pyeongsang() {
  const cv = newCanvas();
  const [U, V, Z] = [24, 18, 9];
  const leg = (u, v) => box(cv, [u, u + 2], [v, v + 2], [0, Z - 2], { front: '나무', side: '짙은 나무', top: '나무' });
  leg(U - 3, V - 3); leg(1, V - 3); leg(U - 3, 1); leg(1, 1);
  side(cv, 0, [0, V], [Z - 2, Z], () => '짙은 나무');
  front(cv, 0, [0, U], [Z - 2, Z], (u, z) => (z >= Z - 0.5 ? '밝은 나무' : '나무'));
  top(cv, [0, U], [0, V], () => Z, (u, v) => (v < 0.75 || u < 0.75 ? '밝은 나무' : mod(v, 3) < 0.5 ? '나무' : '마루'));
  return toGrid(cv);
}

// ---- 절구, 맷돌 ----
function mortar() {
  const cv = newCanvas();
  const c = 5.5;
  const H = 11;
  const r = (z) => 5 - 1.1 * Math.sin((z / H) * Math.PI);
  lathe(cv, c, c, [0, H], r, (a, z, e) => (e ? '짙은 나무' : a < -0.5 ? '밝은 나무' : a > 0.7 ? '짙은 나무' : mod(z, 4) < 0.4 ? '짙은 나무' : '나무'));
  disc(cv, c, c, H, 5, (d) => (d > 3.6 ? '밝은 나무' : d > 3 ? '짙은 나무' : '흑'));
  // 공이
  for (const z of range(H - 2, H + 13)) {
    const w = z > H + 10 || z < H + 1 ? 1.4 : 0.8;
    for (const du of range(-w, w)) put(cv, c + du + 0.6, c - 0.6, z, du < -w + 0.5 ? '마루' : '밝은 나무');
  }
  return toGrid(cv);
}

function millstone() {
  const cv = newCanvas();
  const c = 7;
  const stone = (a, z, e) => (e ? '짙은 돌' : a > 0.6 ? '돌 그늘' : '화강암');
  disc(cv, c, c, 0, 7.5, () => '볏짚 그늘'); // 멍석
  lathe(cv, c, c, [0, 3], () => 6.5, stone);
  disc(cv, c, c, 3, 6.5, () => '돌 그늘');
  lathe(cv, c, c, [3, 3.5], () => 6.5, () => '흑'); // 맞닿은 틈
  lathe(cv, c, c, [3.5, 6.5], () => 6, stone);
  disc(cv, c, c, 6.5, 6, (d) => (d < 1.2 ? '짙은 돌' : d > 5.3 ? '돌 그늘' : '화강암'));
  // 어처구니(손잡이): 위 짝 오른쪽 끝에서 세운 나무
  for (const z of range(4.5, 12)) for (const t of range(0, 1.25)) put(cv, c + 5.2 + t, c - 1.5, z, t < 0.5 ? '밝은 나무' : '나무');
  return toGrid(cv);
}

// ---- 등롱 (청사초롱) ----
function lantern() {
  const cv = newCanvas();
  const [pu, pv] = [3, 3];
  box(cv, [pu - 2, pu + 2], [pv - 2, pv + 2], [0, 2], { front: '돌 그늘', side: '짙은 돌', top: '화강암' });
  box(cv, [pu - 0.75, pu + 0.75], [pv - 0.75, pv + 0.75], [2, 32], { front: '나무', side: '짙은 나무', top: '밝은 나무' });
  for (const t of range(0, 7)) for (const z of range(31, 32.25)) put(cv, pu, pv - t, z, '짙은 나무'); // 팔
  const [lu, lv] = [pu, pv - 6];
  for (const z of range(27, 31)) put(cv, lu, lv, z, '흑'); // 고리
  lathe(cv, lu, lv, [17, 27], (z) => 2.6 - Math.abs(z - 22) * 0.12, (a, z, e) => {
    if (z < 17.75 || z >= 26.25) return '흑';
    if (z >= 22) return e ? '삼청' : (a < -0.3 ? '청' : '삼청');
    return e ? '적' : (a < -0.2 && a > -0.9 ? '황' : '적'); // 불빛이 비치는 붉은 비단
  });
  disc(cv, lu, lv, 27, 1.4, () => '흑');
  for (const z of range(14, 17)) put(cv, lu, lv, z, z < 15 ? '적' : '황'); // 술
  return toGrid(cv);
}

// ---- 돌담 (늘어남) ----
const WALL_H = 14;
const WALL_T = 5;
const ROW = 14 / 3;
function wallStone(u, z, dark) {
  const row = Math.floor(z / ROW);
  const off = (row % 2) * 4;
  if (mod(z, ROW) < 0.5) return dark ? '흑' : '짙은 돌';
  if (mod(u + off, 8) < 0.75) return dark ? '흑' : '짙은 돌';
  const idx = Math.floor(mod(u + off, BAY) / 8) + row * 2;
  if (dark) return idx % 3 === 0 ? '짙은 돌' : '돌 그늘';
  return idx % 3 === 1 ? '돌 그늘' : '화강암';
}
const capColor = (u, v) => (mod(u + (v > WALL_T / 2 ? 4 : 0), 8) < 0.75 ? '돌 그늘' : '화강암');
function stoneWall() {
  const start = newCanvas();
  side(start, 0, [0, WALL_T], [0, WALL_H], (v, z) => wallStone(v + 2, z, true));
  const middle = newCanvas();
  front(middle, 0, [0, BAY], [0, WALL_H], (u, z) => wallStone(u, z, false));
  top(middle, [0, BAY], [0, WALL_T], () => WALL_H, capColor);
  return { start: toGrid(start), middle: toGrid(middle), end: toGrid(newCanvas()) };
}

// ---- 싸리 울타리 (늘어남) ----
const FENCE_H = 17;
function fencePost(cv, u0) {
  front(cv, 0, [u0, u0 + 1.5], [0, FENCE_H + 2], (u) => (u < u0 + 0.5 ? '나무' : '짙은 나무'));
  top(cv, [u0, u0 + 1.5], [0, 1], () => FENCE_H + 2, () => '나무');
}
function brushFence() {
  const start = newCanvas();
  fencePost(start, -1.5);
  const middle = newCanvas();
  for (const u of range(0, BAY - 1.5)) {
    const k = Math.floor(u / 1.5);
    if (mod(u, 1.5) >= 1) continue; // 싸리 사이 틈
    const h = FENCE_H - 2 + (hash(k) % 4);
    for (const z of range(0, h)) put(middle, u, 0, z, k % 3 === 0 ? '나무' : z > h - 2 ? '마른 짚' : '밝은 나무');
  }
  for (const zc of [5, 12]) front(middle, -0.5, [0, BAY], [zc, zc + 1.25], () => '짙은 나무'); // 띠
  fencePost(middle, BAY - 1.5);
  return { start: toGrid(start), middle: toGrid(middle), end: toGrid(newCanvas()) };
}

const GRIDS = {
  'jar-large': { pixels: jar({ r0: 3.5, rMax: 6, zMax: 7, rNeck: 3.8, h: 13, lid: true }) },
  'jar-small': { pixels: jar({ r0: 2.2, rMax: 3.6, zMax: 4, rNeck: 2.2, h: 8, lid: false }) },
  jige: { pixels: jige() },
  'straw-bundle': { pixels: strawBundle() },
  'rice-stack': { pixels: riceStack() },
  woodpile: { pixels: woodpile() },
  well: { pixels: well() },
  pyeongsang: { pixels: pyeongsang() },
  mortar: { pixels: mortar() },
  millstone: { pixels: millstone() },
  lantern: { pixels: lantern() },
  'stone-wall': stoneWall(),
  'brush-fence': brushFence(),
};

writeGridsModule('src/parts/things-grids.js',
  '// 자동 생성 파일: node tools/draw-thing-parts.mjs\n'
  + '// 글자 하나 = 도트 하나, "." = 투명. origin = 세계 원점(물건 바닥 앞 모서리)의 격자 좌표.\n\n',
  GRIDS);
