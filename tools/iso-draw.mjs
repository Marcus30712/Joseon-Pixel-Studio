// 쿼터뷰 부품 생성기 공용 도구: 투영해서 점 찍기, 면 칠하기, 글자 격자로 저장하기.
//
// 좌표: u = 정면 방향(오른쪽 위), v = 측면 깊이(왼쪽 위), z = 높이.
// 화면: x = u − v, y = −(u + v)/2 − z  (2:1 쿼터뷰, 1칸 u=24 → x+24, y−12)
// 세계 원점(0,0,0) = 부품 기준점(바닥 앞 모서리).
import { writeFileSync } from 'node:fs';
import { COLOR } from '../src/core/palette.js';

/** 팔레트 색 이름 → 격자 글자 (기와집 v0.1.0 글자는 그대로 둔다) */
export const CHAR = {
  먹기와: 'K', 진회: 'k', 회: 'g', 연회: 'l', 뇌록: 'N', 석간주: 'S', 장단: 'J', 하엽: 'H',
  백: 'W', 흑: 'X', '짙은 나무': 'D', 나무: 'M', '밝은 나무': 'B', 마루: 'R',
  회벽: 'P', '회벽 그늘': 'p', 한지: 'h', 화강암: 'G', '돌 그늘': 'q', '짙은 돌': 'Q',
  양록: 'L', 삼청: 'C', 석황: 'Y', 청: 'c', 적: 'r', 황: 'y',
  흙벽: 'E', 볏짚: 'T', '볏짚 그늘': 't', '마른 짚': 'u', 살빛: 'F', '살빛 그늘': 'f',
};

export const S = 0.25;
const EPS = 1e-6;
export const mod = (a, n) => ((a % n) + n) % n;

/** 캔버스 = 화면 칸 "x,y" → 색 이름. near에는 그 칸에 마지막으로 찍힌 점의 가까움(z − u − v, 클수록 앞)을 적는다 */
export function newCanvas() { const cv = new Map(); cv.near = new Map(); return cv; }

export function put(cv, u, v, z, name) {
  if (!name) return;
  if (!(name in CHAR)) throw new Error(`no char for ${name}`);
  const x = Math.floor(u - v + EPS);
  const y = Math.floor(-(u + v) / 2 - z + EPS);
  cv.set(`${x},${y}`, name);
  cv.near?.set(`${x},${y}`, z - u - v);
}

export const range = (a, b) => { const out = []; for (let t = a; t < b - EPS; t += S) out.push(t); return out; };

/** 정면과 나란한 면 (v 고정): color(u, z) */
export function front(cv, v, [u0, u1], zr, color) {
  for (const u of range(u0, u1)) {
    const [z0, z1] = typeof zr === 'function' ? zr(u) : zr;
    for (const z of range(z0, z1)) put(cv, u, v, z, color(u, z));
  }
}
/** 측면과 나란한 면 (u 고정): color(v, z) */
export function side(cv, u, [v0, v1], zr, color) {
  for (const v of range(v0, v1)) {
    const [z0, z1] = typeof zr === 'function' ? zr(v) : zr;
    for (const z of range(z0, z1)) put(cv, u, v, z, color(v, z));
  }
}
/** 윗면 z = zf(u, v): color(u, v) */
export function top(cv, [u0, u1], [v0, v1], zf, color) {
  for (const u of range(u0, u1)) for (const v of range(v0, v1)) put(cv, u, v, zf(u, v), color(u, v));
}

/**
 * 굽은 윗면 z = zf(u, v). 보는 사람(앞·왼쪽·위)에게서 먼 점부터 찍어 가까운 점이 남게 한다.
 * 가파른 곳은 step을 줄여 촘촘히 찍어야 구멍이 나지 않는다.
 */
export function surface(cv, [u0, u1], [v0, v1], zf, color, { step = S } = {}) {
  const pts = [];
  for (let u = u0; u < u1 - EPS; u += step) for (let v = v0; v < v1 - EPS; v += step) pts.push([u, v, zf(u, v)]);
  pts.sort((a, b) => (a[2] - a[0] - a[1]) - (b[2] - b[0] - b[1]));
  for (const [u, v, z] of pts) put(cv, u, v, z, color(u, v, z));
}

/** 상자: 보이는 세 면(정면 v0, 측면 u0, 윗면) */
export function box(cv, [u0, u1], [v0, v1], [z0, z1], { front: cf, side: cs, top: ct }) {
  side(cv, u0, [v0, v1], [z0, z1], typeof cs === 'function' ? cs : () => cs);
  front(cv, v0, [u0, u1], [z0, z1], typeof cf === 'function' ? cf : () => cf);
  top(cv, [u0, u1], [v0, v1], () => z1, typeof ct === 'function' ? ct : () => ct);
}

/**
 * 세로 원통(통·항아리 등): 중심 (cu, cv), 높이마다 반지름 r(z).
 * 바라보는 쪽(u−v 방향 아래) 반만 칠한다. color(angle, z, edge): angle 0 = 정면 가운데.
 */
export function lathe(cv, cu, cvv, [z0, z1], r, color) {
  for (const z of range(z0, z1)) {
    const rz = r(z);
    if (rz <= 0) continue;
    const steps = Math.max(12, Math.ceil(rz * 8));
    for (let i = 0; i <= steps; i++) {
      // 화면 쪽을 보는 반원: 바깥 방향 (−1, −1)/√2 을 가운데로 ±90°
      const a = -Math.PI / 2 + (Math.PI * i) / steps;
      const base = (5 * Math.PI) / 4;
      const du = Math.cos(base + a) * rz;
      const dv = Math.sin(base + a) * rz;
      put(cv, cu + du, cvv + dv, z, color(a, z, Math.abs(a) > Math.PI / 2 - 0.35));
    }
  }
}
/** 원판(뚜껑·윗면): z 높이, 반지름 r, color(d, angle) d = 중심에서 거리 */
export function disc(cv, cu, cvv, z, r, color) {
  for (let du = -r; du <= r; du += S / 2) {
    for (let dv = -r; dv <= r; dv += S / 2) {
      const d = Math.hypot(du, dv);
      if (d <= r) put(cv, cu + du, cvv + dv, z, color(d, Math.atan2(dv, du)));
    }
  }
}

/** 캔버스 → { rows, origin: [x, y] } (origin = 세계 원점의 격자 좌표) */
export function toGrid(cv) {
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

/** GRIDS를 글자 격자 모듈로 저장한다. 쓰인 글자만 KEY에 넣는다. */
export function writeGridsModule(relPath, header, GRIDS) {
  const used = new Set();
  for (const pieces of Object.values(GRIDS)) for (const g of Object.values(pieces)) for (const r of g.rows) for (const ch of r) used.add(ch);
  const entries = Object.entries(CHAR).filter(([, ch]) => used.has(ch));
  let out = header;
  out += 'export const KEY = {\n';
  for (const [name, ch] of entries) out += `  ${ch}: '${COLOR[name]}', // ${name}\n`;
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
  writeFileSync(new URL(`../${relPath}`, import.meta.url), out);
  console.log(`wrote ${relPath}`);
  for (const [id, pieces] of Object.entries(GRIDS)) {
    console.log(id, Object.entries(pieces).map(([k, g]) => `${k}:${g.rows.reduce((m, r) => Math.max(m, r.length), 0)}x${g.rows.length}`).join(' '));
  }
}
