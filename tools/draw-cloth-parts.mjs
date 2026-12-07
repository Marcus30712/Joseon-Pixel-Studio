// 의상 세트(걷기 시트 9개)를 그려 src/parts/cloth-grids.js(글자 격자)로 저장한다.
// 실행: node tools/draw-cloth-parts.mjs
//
// 시트 = 24×32 칸 4개를 가로로 이은 96×32. 오른쪽(정면 방향)을 보고 걷는 모습.
// 옷·모자는 모두 몸과 같은 자세(pose) 함수로 그려 프레임마다 어긋나지 않는다.
// 프레임: 0 앞다리 앞으로 · 1 지나감(몸 1도트 위) · 2 뒷다리 앞으로 · 3 지나감(몸 1도트 위)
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

function pose(f) {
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
function drawBody(f) {
  const p = pose(f);
  const m = layer();
  const { up } = p;
  // 뒷다리·뒷팔(어둡게) → 몸통 → 앞다리 → 앞팔
  const leg = (g, skin) => {
    limb(m, g.hx, g.hy, g.fx, g.fy - 1, 3, skin);
    rect(m, g.fx - 1, g.fy - 1, g.fx + 2, g.fy, (x, y) => (y === g.fy ? '볏짚 그늘' : '볏짚')); // 짚신
  };
  const arm = (a, skin) => {
    limb(m, a.sx, a.sy, a.hx, a.hy, 2, skin);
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
  outerOutline(m, '흑');
  return m;
}

// ---- 옷 ----
function sleeve(m, a, w, c, cuffY) {
  limb(m, a.sx, a.sy, a.hx, Math.min(a.hy - 1, cuffY ?? a.hy - 1), w, c);
}

function farmerClothes(f) {
  const p = pose(f);
  const m = layer();
  const { up } = p;
  // 바지 (넉넉하게, 발목에 대님)
  for (const [g, c] of [[p.legs.far, '회벽 그늘'], [p.legs.near, '회벽']]) {
    limb(m, g.hx, g.hy - 1, g.fx, g.fy - 3, 4, (x, y, i) => (y === g.fy - 3 ? '짙은 나무' : i === 0 ? '회벽 그늘' : c));
  }
  // 저고리
  sleeve(m, p.arms.far, 3, '회벽 그늘');
  rect(m, p.torso.x0 - 1, p.torso.y0, p.torso.x1 + 1, up(21), (x, y) => {
    if (y === p.torso.y0 && x >= 11 && x <= 13) return '회벽 그늘';           // 깃
    if ((x === 12 && y === up(15)) || (x === 13 && y === up(16))) return '회벽 그늘';
    if (x === 13 && y >= up(17) && y <= up(19)) return '밝은 나무';          // 고름
    return x <= p.torso.x0 ? '회벽 그늘' : '한지';
  });
  sleeve(m, p.arms.near, 3, '한지');
  return m;
}

function headTowel(f) {
  const p = pose(f);
  const m = layer();
  const t = p.headTop;
  rect(m, 7, t + 2, 16, t + 3, (x, y) => (y === t + 3 || x <= 8 ? '회벽 그늘' : '백'));
  rect(m, 5, t + 2, 6, t + 4, (x) => (x === 5 ? '회벽 그늘' : '백')); // 뒤 매듭
  px(m, 5, t + 5, '회벽 그늘');
  return m;
}

function seonbiDopo(f) {
  const p = pose(f);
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
      if (y === p.torso.y0 && x >= 11 && x <= 13) c = '회벽 그늘';                 // 깃
      if (y > up(21) && (x - l) % 4 === 2) c = '회벽';                            // 주름
      if (y === up(19)) c = '청';                                                 // 세조대
      if (y === 28) c = '회벽 그늘';                                              // 밑단
      px(m, x, y, c);
    }
  }
  rect(m, 14, up(20), 14, up(24), '청'); // 세조대 술
  px(m, 14, up(25), '삼청');
  sleeve(m, p.arms.near, 4, '백', p.arms.near.hy - 1);
  return m;
}

function gat(f) {
  const p = pose(f);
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
  [[17, 3], [17, 4], [17, 5], [17, 6], [16, 8], [15, 9], [15, 10], [14, 11]].forEach(([x, dy], i) => px(m, x, t + dy, i % 2 ? '흑' : '석간주'));
  return m;
}

function chimaJeogori(f) {
  const p = pose(f);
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
    if (y === p.torso.y0 && x >= 11 && x <= 13) return '백';                     // 동정
    if (x === 12 && y === up(15)) return '백';
    return x <= p.torso.x0 ? '석황' : '황';
  });
  rect(m, 13, up(16), 13, up(20), '적'); // 고름
  px(m, 14, up(17), '적');
  sleeve(m, p.arms.near, 3, (x, y) => (y >= p.arms.near.hy - 2 ? '삼청' : '황')); // 끝동
  return m;
}

function paeraengi(f) {
  const p = pose(f);
  const m = layer();
  const t = p.headTop;
  rect(m, 6, t + 1, 17, t + 2, (x, y) => (y === t + 2 ? '볏짚 그늘' : x % 2 ? '마른 짚' : '볏짚'));
  rect(m, 9, t - 2, 14, t, (x, y) => (y === t ? '짙은 나무' : x <= 10 ? '볏짚 그늘' : (x + y - t) % 2 ? '마른 짚' : '볏짚')); // 결이 프레임마다 깜빡이지 않게 t 기준
  return m;
}

function satgat(f) {
  const p = pose(f);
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

function hapjukseon(f) {
  const p = pose(f);
  const m = layer();
  const { hx, hy } = p.arms.near;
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

const GRIDS = {
  'body-base': sheet(drawBody),
  'farmer-clothes': sheet(farmerClothes),
  'head-towel': sheet(headTowel),
  'seonbi-dopo': sheet(seonbiDopo),
  gat: sheet(gat),
  'chima-jeogori': sheet(chimaJeogori),
  paeraengi: sheet(paeraengi),
  satgat: sheet(satgat),
  hapjukseon: sheet(hapjukseon),
};

writeGridsModule('src/parts/cloth-grids.js',
  '// 자동 생성 파일: node tools/draw-cloth-parts.mjs\n'
  + '// 글자 하나 = 도트 하나, "." = 투명. 96×32 = 24×32 칸 4개(걷기).\n\n',
  GRIDS);
