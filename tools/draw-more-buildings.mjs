// v0.8.0 건물 4묶음을 그려 src/parts/more-buildings-grids.js(글자 격자)로 저장한다.
// 실행: node tools/draw-more-buildings.mjs
//  - 칸 수로 늘어나는 부품 5개(팔작 기와지붕·단청 기둥 정면·누마루·기와 담장·성벽): 기와집처럼 쿼터뷰로 직접 찍는다.
//  - 한 채 건물: 턴테이블 모형(src/parts/models/whole.js)의 0번 장을 잘라 쓴다 (돌리기 GIF와 같은 그림).
//
// 좌표: u = 정면 방향(오른쪽 위), v = 측면 깊이(왼쪽 위), z = 높이. 세계 원점 = 바닥 앞 모서리 = 기준점.
// 늘어나는 부품은 start → middle×칸 → end 순서로 겹쳐 찍히고 나중 것이 위에 온다.
// 그래서 다음 칸에 가려야 할 앞 칸의 도트가 덮이지 않도록, 어차피 안 보이는 점은 처음부터 찍지 않고,
// 남은 화면 칸 겹침은 fixSeams가 손질한다 (tests/core/more-buildings-seams.test.js).
import { pathToFileURL } from 'node:url';
import { CHAR, mod, newCanvas, front, side, top, surface, put, toGrid, writeGridsModule } from './iso-draw.mjs';
import { GIWA, drawRoof } from './draw-giwa-parts.mjs';
import { renderTurntable } from '../src/core/turntable.js';
import { JOSEON_PALETTE } from '../src/core/palette.js';
import { pxToHex } from '../src/core/color.js';
import { WHOLE_MODELS } from '../src/parts/models/whole.js';

const { Z0, ZT, Z_EAVE, V_RIDGE, Z_RIDGE, COLW, BAY, DEPTH, EAVE_OUT, RIDGE_H, MARU_OUT } = GIWA;

// ───────────────────────── 팔작 기와지붕 ─────────────────────────
// 가운데 칸은 맞배와 똑같다. 양 끝은 처마가 옆으로도 HIP_OUT(맞배 박공과 같은 6)만큼 나와 한 번 꺾여 내려가고(추녀),
// 그 위 u = 0 자리에 세모난 합각이 선다. 앞쪽 두 귀의 처마 끝이 살짝 들린다 (뒤 귀는 안 보인다).
const HIP_OUT = GIWA.VERGE_OUT;               // 옆 처마가 벽 밖으로 나온 폭 (맞배 박공과 같아 그림판에 맞는다)
const HIP_TOP = Z_EAVE + EAVE_OUT;            // 옆 경사가 합각에 닿는 높이
const front_ = (v) => Z_EAVE + (v + EAVE_OUT); // 앞 경사
const back_ = (v) => Z_EAVE + (DEPTH + EAVE_OUT - v);
const gable = (v) => Math.min(front_(v), back_(v));
/** 끝에서 d만큼 들어온 곳의 옆 경사 높이 (d = 0이 옆 처마 끝) */
const hipSide = (d) => Z_EAVE + (d * EAVE_OUT) / HIP_OUT; // 앞 경사보다 조금 가파르다
/** 귀 처마 들림: 귀(옆 처마 끝 d=0, 앞 처마 끝 v=−EAVE_OUT)에서 4도트, 안쪽으로 갈수록 0 */
const cornerLift = (d, v) => 4 * Math.max(0, 1 - d / HIP_OUT) * Math.max(0, 1 - (v + EAVE_OUT) / 10);
/** 끝 칸(d = 0~EAVE_OUT) 지붕 높이와 그 점이 어느 면인지 */
function hipAt(d, v) {
  const f = front_(v);
  const b = back_(v);
  const s = hipSide(d);
  const z = Math.min(f, b, s);
  const face = z === s && s < f - 1e-9 && s < b - 1e-9 ? 'side' : f <= b ? 'front' : 'back';
  return { z: z + cornerLift(d, v), face, f, s };
}
function hipColor(d, v) {
  const { face, f, s } = hipAt(d, v);
  if (Math.abs(f - s) < 0.75 && v < V_RIDGE) return '연회';                   // 추녀마루
  if (face === 'side') {
    if (d < 1.5) return mod(v, 4) < 1 ? '연회' : '진회';                       // 옆 처마 막새
    return mod(v, 4) < 1 ? '먹기와' : '진회';                                  // 옆 경사 골
  }
  if (v < -EAVE_OUT + 1.5) return mod(d, 4) < 1 ? '연회' : '진회';            // 앞 처마 막새
  if (v > V_RIDGE - 2) return '진회';
  return mod(d, 4) < 1 ? '진회' : (v > V_RIDGE - 5 ? '연회' : '회');
}
/** 합각(세모 벽): u = 0, 옆 경사 위부터 맞배 선까지. 위 가장자리는 기와 끝선 */
function hapgak(cv) {
  side(cv, 0, [-EAVE_OUT, DEPTH + EAVE_OUT], (v) => [HIP_TOP, gable(v)], (v, z) => {
    if (z > gable(v) - 1.5) return '먹기와';
    if (z < HIP_TOP + 1) return '짙은 나무';
    return mod(v, 3) < 0.75 ? '짙은 나무' : '석간주';
  });
}
function paljakStart() {
  const cv = newCanvas();
  hapgak(cv);
  // 끝 칸 지붕면: u = −HIP_OUT ~ 0 (d = u + HIP_OUT)
  surface(cv, [-HIP_OUT, 0], [-EAVE_OUT, DEPTH + EAVE_OUT], (u, v) => hipAt(u + HIP_OUT, v).z,
    (u, v) => hipColor(u + HIP_OUT, v), { step: 0.125 });
  // 처마 밑 서까래 끝(앞): 맞배와 같은 단청
  front(cv, -EAVE_OUT, [-HIP_OUT, 0], (u) => {
    const l = cornerLift(u + HIP_OUT, -EAVE_OUT);
    return [Z_EAVE - 3 + l, Z_EAVE + l];
  }, (u) => (mod(u, 3) < 1 ? '뇌록' : '짙은 나무'));
  // 처마 밑 서까래 끝(옆)
  side(cv, -HIP_OUT, [-EAVE_OUT, DEPTH + EAVE_OUT], (v) => {
    const l = cornerLift(0, v);
    return [Z_EAVE - 3 + l, Z_EAVE + l];
  }, (v) => (mod(v, 3) < 1 ? '뇌록' : '짙은 나무'));
  // 용마루 끝이 합각 위로 조금 나와 흰 망와로 끝난다
  front(cv, V_RIDGE - 1, [-2, 0], [Z_RIDGE - 1, Z_RIDGE + RIDGE_H], (u) => (u < -1 ? '백' : '먹기와'));
  top(cv, [-2, 0], [V_RIDGE - 1, V_RIDGE + 1], () => Z_RIDGE + RIDGE_H, () => '진회');
  return cv;
}
/** 끝 칸 점이 바로 앞(마지막 칸) 지붕에 가려지는지: 보는 쪽(−u, −v, +z)으로 광선을 쏘아 본다 */
function hiddenByLastBay(u, v, z) {
  for (let s = 0.25; s < 40; s += 0.25) {
    const uu = u - s;
    const vv = v - s;
    const zz = z + s;
    if (vv < -EAVE_OUT) return false;
    const ridge = Math.abs(vv - V_RIDGE) <= 1 ? Z_RIDGE + RIDGE_H : -Infinity; // 마지막 칸 용마루
    const roof = uu < 0 ? Math.max(gable(vv), ridge) : uu <= HIP_OUT ? hipAt(HIP_OUT - uu, vv).z : -Infinity;
    if (zz < roof - 0.2) return true;
  }
  return false;
}
function paljakEnd() {
  const cv = newCanvas();
  const pts = [];
  for (let u = 0; u < HIP_OUT; u += 0.125) for (let v = -EAVE_OUT; v < DEPTH + EAVE_OUT; v += 0.125) {
    const z = hipAt(HIP_OUT - u, v).z;
    if (!hiddenByLastBay(u, v, z)) pts.push([u, v, z]);
  }
  pts.sort((a, b) => (a[2] - a[0] - a[1]) - (b[2] - b[0] - b[1]));
  for (const [u, v, z] of pts) put(cv, u, v, z, hipColor(HIP_OUT - u, v));
  // 오른쪽 합각 윗선(맞배 경사가 끝나는 선)
  for (let v = -EAVE_OUT; v < V_RIDGE; v += 0.25) if (front_(v) >= HIP_TOP) put(cv, 0, v, front_(v), '먹기와');
  front(cv, -EAVE_OUT, [0, HIP_OUT], (u) => {
    const l = cornerLift(HIP_OUT - u, -EAVE_OUT);
    return [Z_EAVE - 3 + l, Z_EAVE + l];
  }, (u) => (mod(u, 3) < 1 ? '뇌록' : '짙은 나무'));
  front(cv, V_RIDGE - 1, [0, 2], [Z_RIDGE - 1, Z_RIDGE + RIDGE_H], (u) => (u >= 1 ? '백' : '먹기와'));
  top(cv, [0, 2], [V_RIDGE - 1, V_RIDGE + 1], () => Z_RIDGE + RIDGE_H, () => '진회');
  return cv;
}

// ───────────────────────── 단청 기둥 정면 ─────────────────────────
// '정면 기둥·회벽'과 같은 자리·크기. 붉은 기둥, 칸마다 꽃살문, 위는 창방 단청과 공포.
function dancheongColor(u, z) {
  const um = mod(u, BAY);
  if (um < COLW || um >= BAY - COLW) return um >= BAY - COLW && um < BAY - COLW + 1 ? '적' : '석간주';
  if (z < Z0 + 3) return '짙은 나무';                                   // 하방
  if (z < ZT - 11) {                                                    // 꽃살문 두 짝
    const a = um - COLW;
    const w = BAY - 2 * COLW;
    const zz = z - (Z0 + 3);
    if (a < 1 || a >= w - 1 || zz < 1 || z >= ZT - 12 || Math.abs(a - w / 2) < 0.5) return '석간주'; // 문틀·가운데 선
    if (mod(a + zz, 3) < 0.6 || mod(a - zz, 3) < 0.6) {                 // 빗살 사이 꽃
      return mod(Math.floor((a + zz) / 3) + Math.floor((a - zz) / 3), 4) === 0 ? '적' : '밝은 나무';
    }
    return mod(Math.floor((a + zz) / 3) - Math.floor((a - zz) / 3), 5) === 0 ? '양록' : '마루';
  }
  if (z < ZT - 7) return mod(um, 8) < 1.5 ? '장단' : mod(um, 8) < 2 ? '백' : '뇌록'; // 창방 머리초
  if (z < ZT - 2) {                                                     // 공포: 받침 둘과 사이 벽
    const k = mod(um - BAY / 2, BAY / 2);
    if (Math.abs(k - BAY / 4) < 2.5) return z < ZT - 5 ? '뇌록' : '장단';
    return '석간주';
  }
  return z < ZT - 1 ? '장단' : '뇌록';                                  // 도리
}
function dancheong() {
  const piece = (u0, u1) => { const cv = newCanvas(); front(cv, 0, [u0, u1], [Z0, ZT], dancheongColor); return cv; };
  return { start: piece(-COLW, 0), middle: piece(0, BAY), end: piece(0, COLW) };
}

// ───────────────────────── 누마루 ─────────────────────────
// 툇마루 자리에 더 높이 깐 마루와 계자난간. 마루 윗면은 앞 난간에 가려 거의 안 보이므로
// 가운데 칸은 난간 위로 보이는 뒤쪽 띠만 찍는다 (다음 칸이 앞 칸 난간을 덮지 않게).
// 왼쪽 끝은 그 앞(u < 0)에 난간이 없어 마루가 더 보이므로, 그만큼은 start 조각이 찍는다.
const NU_TOP = Z0 + 12;    // 마룻바닥 높이
const RAIL = NU_TOP + 5.5; // 난간 위
const FLOOR_STRIP = 0.5;   // 가운데 칸에서 보이는 마루 띠 (반올림 여유를 두고 좁게)
/** 마루 점 (u, v)가 앞 난간에 가려지는지. railFrom: 난간이 시작되는 u */
function hiddenByRail(u, v, railFrom = -Infinity) {
  const s = v + MARU_OUT;            // 보는 쪽으로 난간 면(v = −MARU_OUT)까지
  return NU_TOP + s < RAIL + 1 && u - s >= railFrom;
}
const floorColor = (u) => (mod(u, 6) < 0.5 ? '밝은 나무' : '마루');
function numaruFront(cv, u0, u1) {
  front(cv, -MARU_OUT, [u0, u1], [Z0, RAIL], (u, z) => {
    const um = mod(u, BAY);
    if (z < NU_TOP - 2) return um < 1.5 ? '짙은 나무' : null;                 // 마루 밑 기둥, 사이는 비었다
    if (z < NU_TOP) return z < NU_TOP - 1.5 ? '짙은 나무' : '나무';            // 마루 귀틀
    if (z >= RAIL - 1) return '밝은 나무';                                     // 돌난대
    if (z >= NU_TOP + 3) return mod(u, 4) < 1 ? '나무' : '짙은 나무';          // 계자다리, 사이 그늘
    return mod(u, 8) < 0.75 ? '짙은 나무' : '나무';                            // 청판
  });
}
function numaruStart() {
  const cv = newCanvas();
  // 첫 칸 왼쪽 끝: 앞 난간이 없는 쪽으로 보이는 마루
  for (let u = 0; u < MARU_OUT + 1; u += 0.25) for (let v = -MARU_OUT; v < -FLOOR_STRIP; v += 0.25) {
    if (hiddenByRail(u, v) && !hiddenByRail(u, v, 0)) put(cv, u, v, NU_TOP, floorColor(u));
  }
  side(cv, 0, [-MARU_OUT, 0], [NU_TOP - 2, NU_TOP], () => '짙은 나무');
  // 난간 왼쪽 끝 마구리 (위를 조금 낮춰 뒤 마루 띠와 화면 칸이 겹치지 않게)
  side(cv, 0, [-MARU_OUT, -MARU_OUT + 1], [NU_TOP, RAIL - 0.75], (v, z) => (z >= RAIL - 1.75 ? '나무' : '짙은 나무'));
  return cv;
}
function numaruMiddle() {
  const cv = newCanvas();
  top(cv, [0, BAY], [-FLOOR_STRIP, 0], () => NU_TOP, floorColor);
  numaruFront(cv, 0, BAY);
  return cv;
}
function numaruEnd() {
  const cv = newCanvas();
  numaruFront(cv, -1.5, 0); // 마지막 기둥
  return cv;
}

// ───────────────────────── 기와 담장 ─────────────────────────
const DAM_T = 4;      // 담 두께
const DAM_STONE = 7;  // 아래 돌
const DAM_H = 16;     // 담 몸 높이
const COPE_OUT = 1.5; // 기와 처마가 담 밖으로 나온 폭
const copeZ = (v) => DAM_H + Math.min(v + COPE_OUT, DAM_T + COPE_OUT - v) * 0.9;
function damColor(a, z, dark) {
  if (z < DAM_STONE) {
    const row = Math.floor(z / (DAM_STONE / 2));
    if (mod(z, DAM_STONE / 2) < 0.5 || mod(a + row * 3, 6) < 0.6) return dark ? '흑' : '짙은 돌';
    return dark ? '돌 그늘' : (Math.floor((a + row * 3) / 6) % 3 ? '화강암' : '돌 그늘');
  }
  if (z < DAM_STONE + 0.75) return dark ? '돌 그늘' : '회벽 그늘';
  // 회벽에 박은 꽃담 무늬: 칸 가운데 마름모
  const k = mod(a, BAY) - BAY / 2;
  const kz = z - (DAM_STONE + DAM_H) / 2;
  if (Math.abs(k) + Math.abs(kz) < 2.6) return Math.abs(k) + Math.abs(kz) < 1.2 ? '황' : '석간주';
  return dark ? '회벽 그늘' : '회벽';
}
function giwaDam() {
  const start = newCanvas();
  side(start, 0, [0, DAM_T], [0, DAM_H], (v, z) => damColor(v + 2, z, true));
  side(start, -COPE_OUT, [-COPE_OUT, DAM_T + COPE_OUT], (v) => [DAM_H - 1, copeZ(v)], () => '먹기와');
  // 왼쪽 끝 기와 처마가 담 밖으로 나온 만큼(u = −COPE_OUT ~ 0)의 윗면과 앞 처마
  top(start, [-COPE_OUT, 0], [-COPE_OUT, DAM_T / 2 + 0.25], (u, v) => copeZ(v), (u, v) => (v < -COPE_OUT + 1 ? '연회' : '회'));
  front(start, -COPE_OUT, [-COPE_OUT, 0], [DAM_H - 1, DAM_H], () => '먹기와');
  const middle = newCanvas();
  front(middle, 0, [0, BAY], [0, DAM_H], (u, z) => damColor(u, z, false));
  top(middle, [0, BAY], [-COPE_OUT, DAM_T / 2 + 0.25], (u, v) => copeZ(v), (u, v) => (v < -COPE_OUT + 1 ? (mod(u, 3) < 1 ? '연회' : '진회') : mod(u, 3) < 1 ? '진회' : '회'));
  front(middle, -COPE_OUT, [0, BAY], [DAM_H - 1, DAM_H], () => '먹기와');
  front(middle, DAM_T / 2, [0, BAY], [copeZ(DAM_T / 2), copeZ(DAM_T / 2) + 1.5], () => '먹기와'); // 용마루
  const end = newCanvas();
  return { start, middle, end };
}

// ───────────────────────── 성벽 ─────────────────────────
const SW_H = 32;   // 성벽 몸
const SW_T = 10;   // 두께 (위가 성곽길)
const YJ_T = 2;    // 여장 두께
const YJ_H = 7;    // 여장 높이
const GAP = (u) => mod(u, 8) >= 6;  // 타구(여장 사이 틈)
const notch = (u, z) => GAP(u) && z >= SW_H + 3;
function fortStone(a, z, dark) {
  const rowH = 4;
  const row = Math.floor(z / rowH);
  const off = (row % 2) * 3.5;
  if (mod(z, rowH) < 0.5 || mod(a + off, 7) < 0.6) return dark ? '흑' : '짙은 돌';
  const idx = Math.floor((a + off) / 7) + row * 3;
  if (dark) return idx % 4 === 0 ? '짙은 돌' : '돌 그늘';
  return idx % 5 === 0 ? '돌 그늘' : idx % 7 === 0 ? '회벽 그늘' : '화강암';
}
function yeojangColor(u, z, dark) {
  if (z >= SW_H + YJ_H - 1) return dark ? '진회' : '연회';                     // 지붕돌
  const k = mod(u, 8) - 3;
  if (Math.abs(k) < 0.75 && z >= SW_H + 3 && z < SW_H + 4.5) return '흑';      // 총안
  if (z < SW_H + 0.75 || mod(z - SW_H, 2) < 0.4) return dark ? '먹기와' : '진회';
  return dark ? '진회' : '회';
}
/** 성곽길 바닥 점이 여장(틈 빼고)에 가려지는지. 여장 윗돌 가장자리를 덮지 않게 0.75 여유. parapetFrom: 여장이 시작되는 u */
function hiddenByParapet(u, v, parapetFrom = -Infinity) {
  for (let vv = v; vv >= 0; vv -= 0.25) {
    const s = v - vv;
    if (vv > YJ_T) continue;
    const z = SW_H + s;
    const uu = u - s;
    if (uu >= parapetFrom && z < SW_H + YJ_H + 0.75 && !notch(uu, z)) return true;
  }
  return false;
}
const walkColor = (v) => (v > SW_T - 1 ? '돌 그늘' : '화강암');
function fortressWall() {
  const start = newCanvas();
  side(start, 0, [0, SW_T], [0, SW_H], (v, z) => fortStone(v + 3, z, true));
  side(start, 0, [0, YJ_T], [SW_H, SW_H + YJ_H], (v, z) => yeojangColor(v, z, true));
  // 첫 칸 왼쪽 끝: 앞에(u < 0) 여장이 없어서 보이는 성곽길
  for (let u = 0; u < SW_T + 1; u += 0.25) for (let v = YJ_T; v < SW_T; v += 0.25) {
    if (hiddenByParapet(u, v) && !hiddenByParapet(u, v, 0)) put(start, u, v, SW_H, walkColor(v));
  }
  const middle = newCanvas();
  // 성곽길: 여장 틈으로 보이는 곳과 뒤쪽 띠만
  for (let u = 0; u < BAY; u += 0.25) for (let v = YJ_T; v < SW_T; v += 0.25) {
    if (!hiddenByParapet(u, v)) put(middle, u, v, SW_H, walkColor(v));
  }
  front(middle, 0, [0, BAY], [0, SW_H], (u, z) => fortStone(u, z, false));
  // 여장: 뒷면은 안 보이고, 틈 옆면·윗면·앞면
  top(middle, [0, BAY], [0, YJ_T], (u) => (GAP(u) ? SW_H + 3 : SW_H + YJ_H), (u) => (GAP(u) ? '화강암' : '연회'));
  front(middle, 0, [0, BAY], [SW_H, SW_H + YJ_H], (u, z) => (notch(u, z) ? null : yeojangColor(u, z, false)));
  for (let k = 0; k < BAY; k += 8) side(middle, k + 8, [0, YJ_T], [SW_H + 3, SW_H + YJ_H], () => '진회'); // 틈 오른쪽 여장의 옆면
  const end = newCanvas();
  return { start, middle, end };
}

// ───────────────────────── 한 채 건물 (모형 0번 장) ─────────────────────────
const NAME = new Map(JOSEON_PALETTE.map((c) => [c.hex, c.name]));
function firstFrameGrid(model) {
  const t = renderTurntable((m) => model.build(m), { center: model.center });
  const f = t.frames[0];
  let left = Infinity, topY = Infinity, right = -Infinity, bottom = -Infinity;
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
    if (!f.data[y * f.w + x]) continue;
    left = Math.min(left, x); right = Math.max(right, x);
    topY = Math.min(topY, y); bottom = Math.max(bottom, y);
  }
  const rows = [];
  for (let y = topY; y <= bottom; y++) {
    let row = '';
    for (let x = left; x <= right; x++) {
      const px = f.data[y * f.w + x];
      if (!px) { row += '.'; continue; }
      const ch = CHAR[NAME.get(pxToHex(px))];
      if (!ch) throw new Error(`글자가 없는 색: ${pxToHex(px)}`);
      row += ch;
    }
    rows.push(row.replace(/\.+$/, ''));
  }
  return { origin: [t.origin.x - left, t.origin.y - topY], rows };
}

// ───────────────────────── 이음매 손질 ─────────────────────────
// 조각은 start → middle×칸 → end 순서로 찍혀 나중 것이 위에 온다. 화면 칸이 겹치는데
// 나중 조각의 점이 더 멀면(가까움 차이 SEAM_TOL 넘게) 그 점을 지운다.
//  - 다음 칸(middle)이 앞 칸(middle)을 덮는 점: middle에서 지우고, 첫 칸에서는 그 점이 보여야 하므로 start가 대신 찍는다.
//  - 끝(end)이 마지막 칸을 덮는 점: end에서 지운다.
export const SEAM_TOL = 3;
const shiftKey = (key, k) => { const [x, y] = key.split(',').map(Number); return `${x + BAY * k},${y - (BAY / 2) * k}`; };
function fixSeams({ start, middle, end }) {
  const drop = [];
  for (const key of middle.keys()) {
    const prev = shiftKey(key, 1); // 앞 칸 기준으로 본 이 점의 자리
    if (middle.has(prev) && middle.near.get(prev) > middle.near.get(key) - BAY + SEAM_TOL) drop.push(key);
  }
  for (const key of drop) {
    const name = middle.get(key);
    const near = middle.near.get(key);
    middle.delete(key);
    middle.near.delete(key);
    if (!start.has(key) || start.near.get(key) < near) { start.set(key, name); start.near.set(key, near); }
  }
  for (const key of [...end.keys()]) {
    const m = shiftKey(key, 1);
    if (middle.has(m) && middle.near.get(m) + BAY > end.near.get(key) + SEAM_TOL) { end.delete(key); end.near.delete(key); }
  }
  return { start, middle, end };
}

/** 맞배와 똑같은 가운데 칸 */
function roofMiddleCanvas() { const cv = newCanvas(); drawRoof(cv, 0, BAY, () => 0); return cv; }

/** 늘어나는 부품 → 조각 캔버스. 모두 한 칸 = u 24. 테스트가 조각을 이어 붙여 이음매를 검사한다 */
export const STRETCH_PIECES = {
  'giwa-roof-paljak': () => ({ start: paljakStart(), middle: roofMiddleCanvas(), end: paljakEnd() }),
  'wall-dancheong': dancheong,
  numaru: () => ({ start: numaruStart(), middle: numaruMiddle(), end: numaruEnd() }),
  'wall-giwa-dam': giwaDam,
  'fortress-wall': fortressWall,
};

/** 이음매를 손질한 조각 (그림 파일과 테스트가 같이 쓴다) */
export const stretchPieces = (id) => fixSeams(STRETCH_PIECES[id]());

function main() {
  const GRIDS = {};
  for (const id of Object.keys(STRETCH_PIECES)) {
    const { start, middle, end } = stretchPieces(id);
    GRIDS[id] = { start: toGrid(start), middle: toGrid(middle), end: toGrid(end) };
  }
  for (const [id, model] of Object.entries(WHOLE_MODELS)) GRIDS[id] = { pixels: firstFrameGrid(model) };
  writeGridsModule('src/parts/more-buildings-grids.js',
    '// 자동 생성 파일: node tools/draw-more-buildings.mjs\n'
    + '// 글자 하나 = 도트 하나, "." = 투명. origin = 세계 원점(바닥 앞 모서리)의 격자 좌표.\n'
    + '// 한 채 건물은 턴테이블 모형(src/parts/models/whole.js)의 0번 장.\n\n',
    GRIDS);
}
// 테스트가 조각만 가져다 쓸 때는 파일을 쓰지 않는다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
