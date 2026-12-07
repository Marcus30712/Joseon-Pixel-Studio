// 의상 세트(걷기·휘두르기 시트, 앞·뒷모습)를 그려 src/parts/cloth-grids.js(글자 격자)로 저장한다.
// 실행: node tools/draw-cloth-parts.mjs
//
// 시트 = 24×32 칸 4개를 가로로 이은 96×32. 오른쪽(정면 방향)을 보고 걷는 모습.
// 옷·모자는 모두 몸과 같은 자세(pose) 함수로 그려 프레임마다 어긋나지 않는다.
// 프레임: 0 앞다리 앞으로 · 1 지나감(몸 1도트 위) · 2 뒷다리 앞으로 · 3 지나감(몸 1도트 위)
// 뒷모습(back = true)은 오른쪽 위로 걸어가는 등. 다리·팔·흔들림은 앞모습과 똑같고 머리·옷 앞쪽 장식만 다르다.
// 휘두르기(action 'swing'): 발은 버티고 서서, 0 부채를 반대쪽 허리께로 당김 · 1 앞으로 휘두르는 중 · 2 끝까지 휘둘러 부채가 펼쳐짐 · 3 접고 제자리.
//   1·2칸은 윗몸(22줄 위)이 1도트 앞으로 기운다 — 모든 층에 똑같이 적용해 옷이 어긋나지 않는다.
import { CHAR, writeGridsModule } from './iso-draw.mjs';

const FW = 24;
const FH = 32;
const FRAMES = 4;

// ---- 자세 ----
const BOB = [0, 1, 0, 1];
const ARM_SWING = { near: [-2, 0, 2, 0], far: [2, 0, -2, 0] };
const FEET = [
  { near: [16, 30], far: [8, 30] },
  { near: [12, 30], far: [10, 29] },
  { near: [8, 30], far: [15, 30] },
  { near: [13, 29], far: [11, 30] },
];

// 휘두르기: 앞손(부채 쥔 손) 위치, 뒷손 흔들림, 윗몸 기울기
const SWING_HAND = [[10, 17], [18, 14], [16, 18], [16, 20]]; // 0: 몸 앞을 가로질러 반대쪽 허리께로 당김
const SWING_FAR = [7, 8, 9, 8];
const LEAN = [0, 1, 1, 0];

function pose(f, action = 'walk') {
  if (action === 'swing') {
    const up = (y) => y;
    return {
      b: 0,
      up,
      headTop: 4,
      torso: { x0: 8, x1: 15, y0: 14, y1: 21 },
      arms: {
        far: { sx: 8, sy: 15, hx: SWING_FAR[f], hy: 20 },
        near: { sx: 15, sy: 15, hx: SWING_HAND[f][0], hy: SWING_HAND[f][1] },
      },
      legs: {
        far: { hx: 10, hy: 22, fx: 9, fy: 30 },
        near: { hx: 13, hy: 22, fx: 16, fy: 30 },
      },
    };
  }
  const b = BOB[f];
  const up = (y) => y - b;
  return {
    b,
    up,
    headTop: up(4),
    torso: { x0: 8, x1: 15, y0: up(14), y1: up(21) },
    arms: {
      far: { sx: 8, sy: up(15), hx: 8 + ARM_SWING.far[f], hy: up(20) },
      near: { sx: 15, sy: up(15), hx: 15 + ARM_SWING.near[f], hy: up(20) },
    },
    legs: {
      far: { hx: 10, hy: up(22), fx: FEET[f].far[0], fy: FEET[f].far[1] },
      near: { hx: 13, hy: up(22), fx: FEET[f].near[0], fy: FEET[f].near[1] },
    },
  };
}

// ---- 그리기 도구 (프레임 하나 = Map "x,y" → 색 이름) ----
const layer = () => new Map();
function px(m, x, y, c) {
  if (!c || x < 0 || y < 0 || x >= FW || y >= FH) return;
  m.set(`${x},${y}`, c);
}
function rect(m, x0, y0, x1, y1, c) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) px(m, x, y, typeof c === 'function' ? c(x, y) : c);
}
/** (x0,y0)→(x1,y1) 세로로 내려가는 굵은 선. 줄마다 가운데 ± 반폭 */
function limb(m, x0, y0, x1, y1, w, c) {
  const n = Math.max(1, y1 - y0);
  for (let y = y0; y <= y1; y++) {
    const cx = Math.round(x0 + ((x1 - x0) * (y - y0)) / n);
    const l = cx - Math.floor((w - 1) / 2);
    for (let x = l; x < l + w; x++) px(m, x, y, typeof c === 'function' ? c(x, y, x - l) : c);
  }
}
/** 아무 방향으로나 긋는 굵은 선 (w×w 붓). 위로 드는 팔에 쓴다 */
function seg(m, x0, y0, x1, y1, w, c) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / n);
    const y = Math.round(y0 + ((y1 - y0) * i) / n);
    for (let dy = 0; dy < w; dy++) for (let dx = 0; dx < w; dx++) px(m, x + dx - (w > 2 ? 1 : 0), y + dy, typeof c === 'function' ? c(x + dx, y + dy, dx) : c);
  }
}
/** 팔이 아래로 내려가면 limb(걷기와 같은 그림), 아니면 seg */
const isDown = (a) => a.hy >= a.sy + 3 && Math.abs(a.hx - a.sx) <= a.hy - a.sy;

/** 휘두르기 1·2칸: 윗몸(22줄 위)을 1도트 앞으로. all이면 층 전체(손에 든 부채) */
function applyLean(m, f, all = false) {
  const dx = LEAN[f];
  if (!dx) return m;
  const out = layer();
  for (const [k, c] of m) {
    const [x, y] = k.split(',').map(Number);
    px(out, all || y < 22 ? x + dx : x, y, c);
  }
  return out;
}

/** 비어 있는 이웃 칸(상하좌우)에 테두리를 두른다 */
function outerOutline(m, c) {
  const add = [];
  for (const k of m.keys()) {
    const [x, y] = k.split(',').map(Number);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!m.has(`${x + dx},${y + dy}`)) add.push([x + dx, y + dy]);
  }
  for (const [x, y] of add) px(m, x, y, c);
}
/** 줄 y에서 다리 두 개가 차지하는 가로 범위 */
function legSpan(p, y, extra) {
  let l = Infinity;
  let r = -Infinity;
  for (const g of [p.legs.far, p.legs.near]) {
    if (y < g.hy || y > g.fy) continue;
    const cx = Math.round(g.hx + ((g.fx - g.hx) * (y - g.hy)) / Math.max(1, g.fy - g.hy));
    l = Math.min(l, cx - 1 - extra);
    r = Math.max(r, cx + 1 + extra);
  }
  return [l, r];
}

// ---- 기본 몸 ----
function drawBody(f, back = false, action = 'walk') {
  const p = pose(f, action);
  const m = layer();
  const { up } = p;
  // 뒷다리·뒷팔(어둡게) → 몸통 → 앞다리 → 앞팔
  const leg = (g, skin) => {
    limb(m, g.hx, g.hy, g.fx, g.fy - 1, 3, skin);
    rect(m, g.fx - 1, g.fy - 1, g.fx + 2, g.fy, (x, y) => (y === g.fy ? '볏짚 그늘' : '볏짚')); // 짚신
  };
  const arm = (a, skin) => {
    if (isDown(a)) limb(m, a.sx, a.sy, a.hx, a.hy, 2, skin);
    else seg(m, a.sx, a.sy, a.hx, a.hy, 2, skin);
    rect(m, a.hx - 1, a.hy, a.hx, a.hy + 1, skin);
  };
  leg(p.legs.far, '살빛 그늘');
  arm(p.arms.far, '살빛 그늘');
  rect(m, p.torso.x0, p.torso.y0, p.torso.x1, p.torso.y1, (x) => (x <= p.torso.x0 ? '살빛 그늘' : '살빛'));
  rect(m, 9, up(20), 14, up(22), '짙은 나무'); // 속바지
  leg(p.legs.near, '살빛');
  arm(p.arms.near, '살빛');
  // 머리
  const t = p.headTop;
  const rows = [[9, 14], [8, 15], [7, 16], [7, 16], [7, 16], [7, 16], [7, 16], [7, 16], [8, 15], [9, 14]];
  if (back) {
    // 뒤통수: 온통 머리카락, 오른쪽 끝에 귀, 아래에 목덜미
    rows.forEach(([a, b], i) => rect(m, a, t + i, b, t + i, (x) => {
      if (i === 9) return '살빛 그늘';
      return (x + i) % 5 === 0 && i >= 2 && i <= 7 ? '먹기와' : '흑';
    }));
    px(m, 16, t + 4, '살빛 그늘'); px(m, 16, t + 5, '살빛 그늘'); // 귀
    rect(m, 11, t - 2, 12, t - 1, '흑'); // 상투
    rect(m, 11, t, 12, t, '먹기와'); // 상투 동곳 자리
  } else {
    rows.forEach(([a, b], i) => rect(m, a, t + i, b, t + i, (x) => {
      if (i <= 1) return '흑';
      if (i === 2 && x <= 12) return '흑';
      if (i <= 6 && x <= 9) return '흑';
      return x <= 10 ? '살빛 그늘' : '살빛';
    }));
    rect(m, 11, t - 2, 12, t - 1, '흑'); // 상투
    px(m, 10, t + 4, '살빛 그늘'); px(m, 10, t + 5, '살빛 그늘'); // 귀
    rect(m, 12, t + 4, 12, t + 5, '흑'); rect(m, 15, t + 4, 15, t + 5, '흑'); // 눈
    px(m, 14, t + 7, '살빛 그늘'); // 입
  }
  outerOutline(m, '흑');
  return m;
}

// ---- 옷 ----
function sleeve(m, a, w, c, cuffY) {
  if (isDown(a)) {
    limb(m, a.sx, a.sy, a.hx, Math.min(a.hy - 1, cuffY ?? a.hy - 1), w, c);
    return;
  }
  // 든 팔: 어깨에서 손목 바로 앞까지
  const n = Math.max(Math.abs(a.hx - a.sx), Math.abs(a.hy - a.sy), 1);
  const k = Math.max(0, n - 1) / n;
  seg(m, a.sx, a.sy, Math.round(a.sx + (a.hx - a.sx) * k), Math.round(a.sy + (a.hy - a.sy) * k), Math.min(w, 3), c);
}

function farmerClothes(f, back = false, action = 'walk') {
  const p = pose(f, action);
  const m = layer();
  const { up } = p;
  // 바지 (넉넉하게, 발목에 대님)
  for (const [g, c] of [[p.legs.far, '회벽 그늘'], [p.legs.near, '회벽']]) {
    limb(m, g.hx, g.hy - 1, g.fx, g.fy - 3, 4, (x, y, i) => (y === g.fy - 3 ? '짙은 나무' : i === 0 ? '회벽 그늘' : c));
  }
  // 저고리
  sleeve(m, p.arms.far, 3, '회벽 그늘');
  rect(m, p.torso.x0 - 1, p.torso.y0, p.torso.x1 + 1, up(21), (x, y) => {
    if (back) {
      if (y === p.torso.y0 && x >= 10 && x <= 13) return '회벽 그늘';         // 뒷깃
      if (x === 12 && y > p.torso.y0) return '회벽 그늘';                    // 등솔기
      return x <= p.torso.x0 ? '회벽 그늘' : '한지';
    }
    if (y === p.torso.y0 && x >= 11 && x <= 13) return '회벽 그늘';           // 깃
    if ((x === 12 && y === up(15)) || (x === 13 && y === up(16))) return '회벽 그늘';
    if (x === 13 && y >= up(17) && y <= up(19)) return '밝은 나무';          // 고름
    return x <= p.torso.x0 ? '회벽 그늘' : '한지';
  });
  sleeve(m, p.arms.near, 3, '한지');
  return m;
}

function headTowel(f, back = false, action = 'walk') {
  const p = pose(f, action);
  const m = layer();
  const t = p.headTop;
  rect(m, 7, t + 2, 16, t + 3, (x, y) => (y === t + 3 || x <= 8 ? '회벽 그늘' : '백'));
  if (back) {
    // 뒤에서 보면 매듭이 뒤통수 가운데에, 끝자락이 두 갈래로 늘어진다
    rect(m, 11, t + 1, 12, t + 4, (x, y) => (y === t + 4 || x === 11 ? '회벽 그늘' : '백'));
    px(m, 10, t + 5, '백'); px(m, 10, t + 6, '회벽 그늘');
    px(m, 13, t + 5, '백'); px(m, 13, t + 6, '회벽 그늘');
  } else {
    rect(m, 5, t + 2, 6, t + 4, (x) => (x === 5 ? '회벽 그늘' : '백')); // 뒤 매듭
    px(m, 5, t + 5, '회벽 그늘');
  }
  return m;
}

function seonbiDopo(f, back = false, action = 'walk') {
  const p = pose(f, action);
  const m = layer();
  const { up } = p;
  sleeve(m, p.arms.far, 4, '회벽 그늘', p.arms.far.hy - 1);
  for (let y = p.torso.y0; y <= 28; y++) {
    let [l, r] = [p.torso.x0 - 1, p.torso.x1 + 1];
    if (y > up(21)) {
      const [a, b] = legSpan(p, y, 1);
      if (a !== Infinity) { l = Math.min(l, a); r = Math.max(r, b); }
    }
    for (let x = l; x <= r; x++) {
      let c = x <= l ? '회벽 그늘' : '백';
      if (y === p.torso.y0 && x >= (back ? 10 : 11) && x <= 13) c = '회벽 그늘';  // 깃 (뒤에서는 뒷깃)
      if (y > up(21) && (x - l) % 4 === 2) c = '회벽';                            // 주름
      if (y === up(19)) c = '청';                                                 // 세조대
      if (y === 28) c = '회벽 그늘';                                              // 밑단
      px(m, x, y, c);
    }
  }
  if (back) {
    // 세조대 매듭이 등 가운데, 술이 두 갈래로
    rect(m, 11, up(18), 13, up(20), (x, y) => (y === up(19) && x === 12 ? '삼청' : '청'));
    rect(m, 11, up(21), 11, up(24), '청'); px(m, 11, up(25), '삼청');
    rect(m, 13, up(21), 13, up(23), '청'); px(m, 13, up(24), '삼청');
  } else {
    rect(m, 14, up(20), 14, up(24), '청'); // 세조대 술
    px(m, 14, up(25), '삼청');
  }
  sleeve(m, p.arms.near, 4, '백', p.arms.near.hy - 1);
  return m;
}

function gat(f, back = false, action = 'walk') {
  const p = pose(f, action);
  const m = layer();
  const t = p.headTop;
  // 대우(모자): 검은 말총, 띠 한 줄. 몸이 1도트 뜨는 칸에서도 그림판 위(y=0)를 넘지 않는 높이
  rect(m, 9, t - 3, 14, t, (x, y) => {
    if (y === t - 1) return '진회';                 // 갓띠
    if (y === t - 3 && (x === 9 || x === 14)) return null;
    return x >= 13 ? '먹기와' : '흑';
  });
  // 양태(챙): 넓고 비쳐 보이는 말총 → 회색 결
  rect(m, 7, t + 1, 16, t + 1, (x) => (x % 2 ? '진회' : '회'));
  rect(m, 5, t + 2, 18, t + 2, (x) => (x <= 6 || x >= 17 ? '흑' : x % 2 ? '회' : '연회'));
  // 갓끈(구슬): 얼굴 옆을 지나 턱 아래로 늘어진다
  if (!back) [[17, 3], [17, 4], [17, 5], [17, 6], [16, 8], [15, 9], [15, 10], [14, 11]].forEach(([x, dy], i) => px(m, x, t + dy, i % 2 ? '흑' : '석간주'));
  return m;
}

function chimaJeogori(f, back = false, action = 'walk') {
  const p = pose(f, action);
  const m = layer();
  const { up } = p;
  // 치마: 가슴께부터 발목까지, 걸음에 따라 밑단이 흔들린다
  for (let y = up(18); y <= 29; y++) {
    let [l, r] = [p.torso.x0 - 1, p.torso.x1 + 1];
    const [a, b] = legSpan(p, y, y > 24 ? 1 : 0);
    if (a !== Infinity) { l = Math.min(l, a); r = Math.max(r, b); }
    for (let x = l; x <= r; x++) {
      let c = (x - l) % 3 === 1 ? '석간주' : '적';
      if (x <= l) c = '석간주';
      if (y === 29) c = '석간주';
      px(m, x, y, c);
    }
  }
  // 저고리(짧다)
  sleeve(m, p.arms.far, 3, '석황');
  rect(m, p.torso.x0 - 1, p.torso.y0, p.torso.x1 + 1, up(17), (x, y) => {
    if (y === p.torso.y0 && x >= (back ? 10 : 11) && x <= 13) return '백';      // 동정 (뒤에서는 목 뒤로 둘러진 부분)
    if (!back && x === 12 && y === up(15)) return '백';
    if (back && x === 12 && y > p.torso.y0) return '석황';                     // 등솔기
    return x <= p.torso.x0 ? '석황' : '황';
  });
  if (!back) {
    rect(m, 13, up(16), 13, up(20), '적'); // 고름
    px(m, 14, up(17), '적');
  }
  sleeve(m, p.arms.near, 3, (x, y) => (y >= p.arms.near.hy - 2 ? '삼청' : '황')); // 끝동
  return m;
}

function paeraengi(f, back = false, action = 'walk') {
  const p = pose(f, action);
  const m = layer();
  const t = p.headTop;
  rect(m, 6, t + 1, 17, t + 2, (x, y) => (y === t + 2 ? '볏짚 그늘' : x % 2 ? '마른 짚' : '볏짚'));
  rect(m, 9, t - 2, 14, t, (x, y) => (y === t ? '짙은 나무' : x <= 10 ? '볏짚 그늘' : (x + y - t) % 2 ? '마른 짚' : '볏짚')); // 결이 프레임마다 깜빡이지 않게 t 기준
  return m;
}

function satgat(f, back = false, action = 'walk') {
  const p = pose(f, action);
  const m = layer();
  const t = p.headTop;
  // 꼭지에서 아래로 넓어지는 원뿔 (얼굴 위쪽을 가린다)
  for (let i = 0; i <= 6; i++) {
    const y = t - 3 + i;
    const half = 1 + i;
    for (let x = 12 - half; x <= 12 + half; x++) {
      if (x < 5 || x > 18) continue;
      const c = i === 6 ? '볏짚 그늘' : (x - 12 + i) % 3 === 0 ? '볏짚 그늘' : x < 12 ? '볏짚' : '마른 짚';
      px(m, x, y, c);
    }
  }
  return m;
}

function hapjukseon(f, back = false, action = 'walk') {
  const p = pose(f, action);
  const m = layer();
  const { hx, hy } = p.arms.near;
  if (action === 'swing') return swingFan(m, f, hx, hy);
  // 앞손에 쥔 접은 부채: 손에서 앞·위로 비스듬히
  for (let i = 0; i < 6; i++) {
    const x = hx + 1 + Math.floor(i / 2);
    const y = hy + 1 - i;
    px(m, x, y, i === 0 ? '짙은 나무' : i >= 4 ? '한지' : '밝은 나무');
    px(m, x + 1, y, i >= 4 ? '회벽 그늘' : '나무');
  }
  px(m, hx, hy + 2, '적'); // 선추(술)
  return m;
}

/** 휘두르기 부채: 0·1·3칸은 접은 부채, 2칸은 앞·아래로 촥 펼친 부채 */
function swingFan(m, f, hx, hy) {
  if (f === 2) {
    const at = (r, deg) => {
      const a = (deg * Math.PI) / 180;
      return [Math.round(hx + Math.cos(a) * r), Math.round(hy + 1 + Math.sin(a) * r)];
    };
    for (let r = 1; r <= 4; r += 0.25) for (let deg = 10; deg <= 115; deg += 3) px(m, ...at(r, deg), r >= 3.75 ? '회벽 그늘' : '한지');
    for (let deg = 10; deg <= 115; deg += 35) for (let r = 0; r <= 3.5; r += 0.5) px(m, ...at(r, deg), '밝은 나무'); // 살
    px(m, hx, hy + 1, '짙은 나무'); // 사북(고정 못)
    return m;
  }
  const tip = f === 0 ? [hx - 3, hy - 3] : f === 1 ? [hx + 2, hy - 4] : [hx + 1, hy + 4];
  seg(m, hx, hy, tip[0], tip[1], 1, (x, y) => {
    const d = Math.max(Math.abs(x - hx), Math.abs(y - hy));
    return d === 0 ? '짙은 나무' : d >= 4 ? '한지' : '밝은 나무';
  });
  return m;
}

// ---- 시트로 모으기 ----
function sheet(draw) {
  const rows = Array.from({ length: FH }, () => Array(FW * FRAMES).fill('.'));
  for (let f = 0; f < FRAMES; f++) {
    for (const [k, c] of draw(f)) {
      const [x, y] = k.split(',').map(Number);
      rows[y][f * FW + x] = CHAR[c];
    }
  }
  return { pixels: { origin: [0, 0], rows: rows.map((r) => r.join('')) } };
}

const DRAW = {
  'body-base': drawBody,
  'farmer-clothes': farmerClothes,
  'head-towel': headTowel,
  'seonbi-dopo': seonbiDopo,
  gat,
  'chima-jeogori': chimaJeogori,
  paeraengi,
  satgat,
  hapjukseon,
};
// 걷기: 앞모습 9개, 그 짝인 뒷모습 9개 (id 뒤에 -back)
const GRIDS = {};
for (const [id, draw] of Object.entries(DRAW)) GRIDS[id] = sheet((f) => draw(f, false));
for (const [id, draw] of Object.entries(DRAW)) GRIDS[`${id}-back`] = sheet((f) => draw(f, true));
// 휘두르기 앞·뒷모습 (id 뒤에 -swing, -swing-back)
for (const back of [false, true]) {
  for (const [id, draw] of Object.entries(DRAW)) {
    GRIDS[`${id}-swing${back ? '-back' : ''}`] = sheet((f) => applyLean(draw(f, back, 'swing'), f, id === 'hapjukseon'));
  }
}

writeGridsModule('src/parts/cloth-grids.js',
  '// 자동 생성 파일: node tools/draw-cloth-parts.mjs\n'
  + '// 글자 하나 = 도트 하나, "." = 투명. 96×32 = 24×32 칸 4개(걷기).\n\n',
  GRIDS);
