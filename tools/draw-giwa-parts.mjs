// 기와집 시작 부품을 쿼터뷰로 그려 src/parts/giwa-house-grids.js(글자 격자)로 저장한다.
// 실행: node tools/draw-giwa-parts.mjs
//
// 좌표: u = 정면 방향(오른쪽 위), v = 측면 깊이(왼쪽 위), z = 높이.
// 화면: x = u − v, y = −(u + v)/2 − z  (2:1 쿼터뷰, 1칸 u=24 → x+24, y−12)
// 세계 원점(0,0,0) = 집 정면·측면이 만나는 바닥 앞 모서리 = 부품 기준점.
import { writeFileSync } from 'node:fs';
import { COLOR } from '../src/core/palette.js';
import { HOUSE, DIMS } from '../src/parts/house-dims.js';

const CHAR = {
  먹기와: 'K', 진회: 'k', 회: 'g', 연회: 'l', 뇌록: 'N', 석간주: 'S', 장단: 'J', 하엽: 'H',
  백: 'W', 흑: 'X', '짙은 나무': 'D', 나무: 'M', '밝은 나무': 'B', 마루: 'R',
  회벽: 'P', '회벽 그늘': 'p', 한지: 'h', 화강암: 'G', '돌 그늘': 'q', '짙은 돌': 'Q',
};

const S = 0.25;
const EPS = 1e-6;
const mod = (a, n) => ((a % n) + n) % n;

function newCanvas() { return new Map(); }
function put(cv, u, v, z, name) {
  if (!name) return;
  if (!(name in CHAR)) throw new Error(`no char for ${name}`);
  const x = Math.floor(u - v + EPS);
  const y = Math.floor(-(u + v) / 2 - z + EPS);
  cv.set(`${x},${y}`, name);
}
const range = (a, b) => { const out = []; for (let t = a; t < b - EPS; t += S) out.push(t); return out; };

/** 정면과 나란한 면 (v 고정): color(u, z) */
function front(cv, v, [u0, u1], zr, color) {
  for (const u of range(u0, u1)) {
    const [z0, z1] = typeof zr === 'function' ? zr(u) : zr;
    for (const z of range(z0, z1)) put(cv, u, v, z, color(u, z));
  }
}
/** 측면과 나란한 면 (u 고정): color(v, z) */
function side(cv, u, [v0, v1], zr, color) {
  for (const v of range(v0, v1)) {
    const [z0, z1] = typeof zr === 'function' ? zr(v) : zr;
    for (const z of range(z0, z1)) put(cv, u, v, z, color(v, z));
  }
}
/** 윗면 z = zf(u, v): color(u, v) */
function top(cv, [u0, u1], [v0, v1], zf, color) {
  for (const u of range(u0, u1)) for (const v of range(v0, v1)) put(cv, u, v, zf(u, v), color(u, v));
}

/** 캔버스 → { rows, origin: [x, y] } (origin = 세계 원점의 격자 좌표) */
function toGrid(cv) {
  if (cv.size === 0) return { rows: [], origin: [0, 0] };
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const k of cv.keys()) {
    const [x, y] = k.split(',').map(Number);
    minX = Math.min(minX, x); minY = Math.min(minY, y);
    maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
  }
  const rows = [];
  for (let y = minY; y <= maxY; y++) {
    let row = '';
    for (let x = minX; x <= maxX; x++) row += cv.has(`${x},${y}`) ? CHAR[cv.get(`${x},${y}`)] : '.';
    rows.push(row.replace(/\.+$/, ''));
  }
  return { rows, origin: [-minX, -minY] };
}

// ---- 치수 ----
const { BAY, DEPTH, BASE_Z, BASE_FRONT, BASE_MARGIN, EAVE_OUT, VERGE_OUT, RIDGE_H, MARU_OUT, MARU_TOP } = DIMS;
const Z0 = BASE_Z;
const ZT = BASE_Z + HOUSE.COLUMN_HEIGHT;   // 벽 위(도리 위)
const Z_EAVE = ZT - 2;                     // 처마 끝
const V_RIDGE = DEPTH / 2;
const Z_RIDGE = Z_EAVE + (V_RIDGE + EAVE_OUT); // 기울기 1
const roofZ = (v) => (v <= V_RIDGE ? Z_EAVE + (v + EAVE_OUT) : Z_RIDGE - (v - V_RIDGE));
const COLW = DIMS.COLUMN_W / 2;            // 기둥 반폭

// ---- 지붕 ----
function lift(d, v) { // 처마 끝이 살짝 들리는 곡선 (d = 지붕 끝에서 떨어진 거리)
  const t = Math.max(0, 1 - d / VERGE_OUT);
  return 3 * t * t * Math.max(0, (V_RIDGE - v) / (V_RIDGE + EAVE_OUT));
}
function slopeColor(u, v) {
  if (v < -EAVE_OUT + 1.5) return mod(u, 4) < 1 ? '연회' : '진회';       // 막새 줄
  if (v > V_RIDGE - 2) return '진회';
  return mod(u, 4) < 1 ? '진회' : (v > V_RIDGE - 5 ? '연회' : '회');   // 수키와 골
}
function drawRoof(cv, u0, u1, liftAt) {
  top(cv, [u0, u1], [-EAVE_OUT, V_RIDGE], (u, v) => roofZ(v) + liftAt(u, v), slopeColor);
  // 처마 밑 (서까래 끝 단청)
  front(cv, -EAVE_OUT, [u0, u1], (u) => [Z_EAVE - 3 + liftAt(u, -EAVE_OUT), Z_EAVE + liftAt(u, -EAVE_OUT)],
    (u) => (mod(u, 3) < 1 ? '뇌록' : '짙은 나무'));
  // 용마루
  front(cv, V_RIDGE - 1, [u0, u1], [Z_RIDGE - 1, Z_RIDGE + RIDGE_H], (u, z) => (z >= Z_RIDGE + RIDGE_H - 1 ? '진회' : '먹기와'));
  top(cv, [u0, u1], [V_RIDGE - 1, V_RIDGE + 1], () => Z_RIDGE + RIDGE_H, () => '진회');
}
function roofStart() {
  const cv = newCanvas();
  // 박공 아래 방풍판 (u = 0 면)
  side(cv, 0, [0, DEPTH], (v) => [ZT, roofZ(v)], (v) => (mod(v, 3) < 0.75 ? '짙은 나무' : '나무'));
  drawRoof(cv, -VERGE_OUT, 0, (u, v) => lift(u + VERGE_OUT, v));
  // 박공 가장자리 (지붕 끝선)
  // 뒤쪽 지붕면은 이 각도에서 선으로만 보이므로, 박공 끝선은 뒷벽 조금 뒤(DEPTH + 2)에서 멈춘다.
  side(cv, -VERGE_OUT, [-EAVE_OUT, DEPTH + 2], (v) => {
    const z = roofZ(v) + lift(0, v);
    return [z - 2, z];
  }, () => '먹기와');
  // 용마루 끝 (백색 망와)
  front(cv, V_RIDGE - 1.25, [-VERGE_OUT, -VERGE_OUT + 2], [Z_RIDGE, Z_RIDGE + RIDGE_H - 1], () => '백');
  return toGrid(cv);
}
function roofMiddle() {
  const cv = newCanvas();
  drawRoof(cv, 0, BAY, () => 0);
  return toGrid(cv);
}
function roofEnd() {
  const cv = newCanvas();
  drawRoof(cv, 0, VERGE_OUT, (u, v) => lift(VERGE_OUT - u, v));
  front(cv, V_RIDGE - 1.25, [VERGE_OUT - 2, VERGE_OUT], [Z_RIDGE, Z_RIDGE + RIDGE_H - 1], () => '백');
  return toGrid(cv);
}

// ---- 정면 벽 ----
function frontWallColor(u, z) {
  const um = mod(u, BAY);
  if (um < COLW || um >= BAY - COLW) return um >= BAY - COLW && um < BAY - COLW + 1 ? '짙은 나무' : '나무';
  if (z < Z0 + 4) return '짙은 나무';                          // 하방
  if (z < ZT - 8) return z < Z0 + 5 || z >= ZT - 9 ? '밝은 나무' : '회벽'; // 회벽 + 테두리
  if (z < ZT - 4) return '석간주';                              // 창방
  return z < ZT - 3 ? '장단' : '뇌록';                           // 도리 단청
}
function wallStart() { const cv = newCanvas(); front(cv, 0, [-COLW, 0], [Z0, ZT], frontWallColor); return toGrid(cv); }
function wallMiddle() { const cv = newCanvas(); front(cv, 0, [0, BAY], [Z0, ZT], frontWallColor); return toGrid(cv); }
function wallEnd() { const cv = newCanvas(); front(cv, 0, [0, COLW], [Z0, ZT], frontWallColor); return toGrid(cv); }

function wallSide() {
  const cv = newCanvas();
  side(cv, 0, [0, DEPTH], [Z0, ZT], (v, z) => {
    if (v < COLW || v >= DEPTH - COLW) return '짙은 나무';
    if (z < Z0 + 4) return '짙은 나무';
    if (z < ZT - 8) return z < Z0 + 5 || z >= ZT - 9 ? '나무' : '회벽 그늘';
    if (z < ZT - 4) return '석간주';
    return z < ZT - 3 ? '장단' : '하엽';
  });
  return toGrid(cv);
}

// ---- 기단 ----
function stoneFront(u, z) {
  const row = z < Z0 / 2 ? 0 : 1;
  if (z >= Z0 / 2 - 0.25 && z < Z0 / 2 + 0.25) return '짙은 돌';
  return mod(u + row * 6, 12) < 0.75 ? '짙은 돌' : '돌 그늘';
}
function baseTop(cv, u0, u1) { top(cv, [u0, u1], [-BASE_FRONT, DEPTH + BASE_MARGIN], () => Z0, () => '화강암'); }
function baseStart() {
  const cv = newCanvas();
  side(cv, -BASE_MARGIN, [-BASE_FRONT, DEPTH + BASE_MARGIN], [0, Z0], (v, z) =>
    (z >= Z0 / 2 - 0.25 && z < Z0 / 2 + 0.25) || mod(v + (z < Z0 / 2 ? 0 : 5), 10) < 0.75 ? '흑' : '짙은 돌');
  front(cv, -BASE_FRONT, [-BASE_MARGIN, 0], [0, Z0], stoneFront);
  baseTop(cv, -BASE_MARGIN, 0);
  return toGrid(cv);
}
function baseMiddle() {
  const cv = newCanvas();
  front(cv, -BASE_FRONT, [0, BAY], [0, Z0], stoneFront);
  baseTop(cv, 0, BAY);
  return toGrid(cv);
}
function baseEnd() {
  const cv = newCanvas();
  front(cv, -BASE_FRONT, [0, BASE_MARGIN], [0, Z0], stoneFront);
  baseTop(cv, 0, BASE_MARGIN);
  return toGrid(cv);
}

// ---- 툇마루 (우물마루) ----
function maruStart() {
  const cv = newCanvas();
  side(cv, 0, [-MARU_OUT, 0], [Z0, MARU_TOP], () => '짙은 나무');
  return toGrid(cv);
}
function maruMiddle() {
  const cv = newCanvas();
  front(cv, -MARU_OUT, [0, BAY], [Z0, MARU_TOP], (u, z) => (z < Z0 + 1 || mod(u, 6) < 0.75 ? '짙은 나무' : '나무'));
  top(cv, [0, BAY], [-MARU_OUT, 0], () => MARU_TOP, (u, v) =>
    (v < -MARU_OUT + 0.75 || mod(u, 6) < 0.5 || Math.abs(v + MARU_OUT / 2) < 0.25 ? '밝은 나무' : '마루'));
  return toGrid(cv);
}

// ---- 문·창 (띠살) ----
function ttisal(u, z, [u0, u1], [z0, z1], bands, split) {
  if (u < u0 + 1 || u >= u1 - 1 || z < z0 + 1 || z >= z1 - 1) return '나무';
  if (split !== null && u >= split - 0.5 && u < split + 0.5) return '나무';
  if (bands.some(([a, b]) => z >= a && z < b)) return '밝은 나무';
  return mod(u - u0, 2) < 0.75 ? '밝은 나무' : '한지';
}
function door() {
  const cv = newCanvas();
  const ur = [3, BAY - 3];
  const zr = [Z0 + 4, ZT - 8];
  front(cv, 0, ur, zr, (u, z) => ttisal(u, z, ur, zr, [[zr[0] + 3, zr[0] + 5], [zr[0] + 13, zr[0] + 15], [zr[1] - 5, zr[1] - 3]], BAY / 2));
  return toGrid(cv);
}
function windowPart() {
  const cv = newCanvas();
  const ur = [6, BAY - 6];
  const zr = [Z0 + 14, ZT - 12];
  front(cv, 0, [ur[0] - 1, ur[1] + 1], [zr[0] - 1, zr[0]], () => '짙은 나무'); // 창턱
  front(cv, 0, ur, zr, (u, z) => ttisal(u, z, ur, zr, [[zr[0] + 3, zr[0] + 4], [zr[1] - 4, zr[1] - 3]], null));
  return toGrid(cv);
}

// ---- 굴뚝, 댓돌 ----
function brick(a, z) {
  const row = Math.floor(z / 3);
  if (mod(z, 3) < 0.5) return true;
  return mod(a + (row % 2) * 2, 4) < 0.5;
}
function chimney() {
  const cv = newCanvas();
  const [u0, u1, v0, v1, h] = [-15, -9, 14, 20, 30];
  side(cv, u0, [v0, v1], [0, h], (v, z) => (brick(v, z) ? '흑' : '짙은 돌'));
  front(cv, v0, [u0, u1], [0, h], (u, z) => (brick(u, z) ? '짙은 돌' : '돌 그늘'));
  top(cv, [u0, u1], [v0, v1], () => h, (u, v) => (u > u0 + 1.5 && u < u1 - 1.5 && v > v0 + 1.5 && v < v1 - 1.5 ? '흑' : '화강암'));
  return toGrid(cv);
}
function daetdol() {
  const cv = newCanvas();
  const [u0, u1, v0, v1, h] = [8, 17, -16, -11, 3];
  side(cv, u0, [v0, v1], [0, h], () => '짙은 돌');
  front(cv, v0, [u0, u1], [0, h], () => '돌 그늘');
  top(cv, [u0, u1], [v0, v1], () => h, () => '화강암');
  return toGrid(cv);
}

const GRIDS = {
  'giwa-roof-matbae': { start: roofStart(), middle: roofMiddle(), end: roofEnd() },
  'wall-front': { start: wallStart(), middle: wallMiddle(), end: wallEnd() },
  'wall-side': { pixels: wallSide() },
  'door-ttisal': { pixels: door() },
  'window-ttisal': { pixels: windowPart() },
  'base-stone': { start: baseStart(), middle: baseMiddle(), end: baseEnd() },
  toenmaru: { start: maruStart(), middle: maruMiddle(), end: { rows: [], origin: [0, 0] } },
  chimney: { pixels: chimney() },
  daetdol: { pixels: daetdol() },
};

const KEY = Object.fromEntries(Object.entries(CHAR).map(([name, ch]) => [ch, COLOR[name]]));
const names = Object.fromEntries(Object.entries(CHAR).map(([name, ch]) => [ch, name]));

let out = '// 자동 생성 파일: node tools/draw-giwa-parts.mjs\n';
out += '// 글자 하나 = 도트 하나, "." = 투명. origin = 세계 원점(집 바닥 앞 모서리)의 격자 좌표.\n';
out += '// 직접 고쳐도 되지만, 생성기를 다시 돌리면 덮어써진다.\n\n';
out += 'export const KEY = {\n';
for (const [ch, hex] of Object.entries(KEY)) out += `  ${ch}: '${hex}', // ${names[ch]}\n`;
out += '};\n\nexport const GRIDS = {\n';
for (const [id, pieces] of Object.entries(GRIDS)) {
  out += `  '${id}': {\n`;
  for (const [piece, g] of Object.entries(pieces)) {
    out += `    ${piece}: {\n      origin: [${g.origin[0]}, ${g.origin[1]}],\n      rows: [\n`;
    for (const r of g.rows) out += `        '${r}',\n`;
    out += '      ],\n    },\n';
  }
  out += '  },\n';
}
out += '};\n';
writeFileSync(new URL('../src/parts/giwa-house-grids.js', import.meta.url), out);
console.log('wrote src/parts/giwa-house-grids.js');
for (const [id, pieces] of Object.entries(GRIDS)) {
  console.log(id, Object.entries(pieces).map(([k, g]) => `${k}:${g.rows.reduce((m, r) => Math.max(m, r.length), 0)}x${g.rows.length}`).join(' '));
}
