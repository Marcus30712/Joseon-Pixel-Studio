// 물건 턴테이블: 작은 입체 모형을 45°씩 돌려 쿼터뷰 도트로 그린다 (앱과 테스트가 같이 쓴다).
// 모형 = 겉면 점들(위치·바깥쪽 방향·팔레트 색 이름). 그릴 때 빛을 늘 같은 쪽(화면 오른쪽 앞·위)에 두고
// 팔레트 안에서 밝게·그대로·어둡게 세 단계로만 바꾼다. 가까운 점이 남도록 깊이를 비교한다.
import { COLOR } from './palette.js';
import { parseHex } from './color.js';
import { createRaster } from './raster.js';

export const TURN_FRAMES = 8;
const STEP = 0.25;

/** 팔레트 색 이름 → [밝게, 그대로, 어둡게] */
const LADDER = {
  나무: ['밝은 나무', '나무', '짙은 나무'],
  '밝은 나무': ['마루', '밝은 나무', '나무'],
  '짙은 나무': ['나무', '짙은 나무', '흑'],
  마루: ['마른 짚', '마루', '밝은 나무'],
  화강암: ['회벽 그늘', '화강암', '돌 그늘'],
  '돌 그늘': ['화강암', '돌 그늘', '짙은 돌'],
  '짙은 돌': ['돌 그늘', '짙은 돌', '흑'],
  볏짚: ['마른 짚', '볏짚', '볏짚 그늘'],
  '마른 짚': ['마른 짚', '마른 짚', '볏짚'],
  '볏짚 그늘': ['볏짚', '볏짚 그늘', '짙은 나무'],
  흑: ['먹기와', '흑', '흑'],
  먹기와: ['진회', '먹기와', '흑'],
  진회: ['회', '진회', '먹기와'],
  회: ['연회', '회', '진회'],
  연회: ['연회', '연회', '회'],
  청: ['청', '청', '삼청'],
  삼청: ['청', '삼청', '흑'],
  적: ['장단', '적', '석간주'],
  장단: ['장단', '장단', '적'],
  석간주: ['적', '석간주', '짙은 나무'],
  황: ['황', '황', '석황'],
  석황: ['황', '석황', '밝은 나무'],
  백: ['백', '백', '회벽 그늘'],
  한지: ['백', '한지', '회벽 그늘'],
  흙벽: ['마루', '흙벽', '밝은 나무'],
  양록: ['양록', '양록', '뇌록'],
  하엽: ['양록', '하엽', '뇌록'],
  뇌록: ['양록', '뇌록', '먹기와'],
  회벽: ['백', '회벽', '회벽 그늘'],
  '회벽 그늘': ['회벽', '회벽 그늘', '돌 그늘'],
};
// 빛: 화면 오른쪽 앞·위 (건물 정면이 밝고 옆면이 그늘인 것과 같은 쪽)
const L = (() => { const v = [0.3, -1, 1.2]; const n = Math.hypot(...v); return v.map((x) => x / n); })();
const PX = new Map();
function shade(name, n) {
  const ladder = LADDER[name] || [name, name, name];
  const d = n[0] * L[0] + n[1] * L[1] + n[2] * L[2];
  const pick = d > 0.7 ? ladder[0] : d < 0.15 ? ladder[2] : ladder[1];
  if (!PX.has(pick)) PX.set(pick, parseHex(COLOR[pick]));
  return PX.get(pick);
}

/** 모형 만들기 도구. 색은 팔레트 이름 또는 그 이름을 돌려주는 함수 */
export function createModel() {
  const pts = [];
  const add = (u, v, z, nu, nv, nz, c) => { if (c) pts.push([u, v, z, nu, nv, nz, c]); };
  const col = (c, ...a) => (typeof c === 'function' ? c(...a) : c);
  const m = {
    pts,
    add,
    /** 세로로 도는 겉면: r(z), color(phi, z) */
    lathe(cu, cv, z0, z1, r, color, { inward = false } = {}) {
      for (let z = z0; z < z1 - 1e-6; z += STEP) {
        const rz = r(z);
        if (rz <= 0) continue;
        const n = Math.max(12, Math.ceil((2 * Math.PI * rz) / (STEP * 0.8)));
        for (let i = 0; i < n; i++) {
          const phi = (2 * Math.PI * i) / n;
          const c = Math.cos(phi);
          const s = Math.sin(phi);
          add(cu + c * rz, cv + s * rz, z, inward ? -c : c, inward ? -s : s, 0, col(color, phi, z));
        }
      }
    },
    /** 둥근 판(위를 봄, down이면 아래를 봄): color(d, phi). r0 안쪽은 비운다 */
    disc(cu, cv, z, r, color, { r0 = 0, down = false } = {}) {
      for (let du = -r; du <= r; du += STEP / 2) {
        for (let dv = -r; dv <= r; dv += STEP / 2) {
          const d = Math.hypot(du, dv);
          if (d > r || d < r0) continue;
          add(cu + du, cv + dv, z, 0, 0, down ? -1 : 1, col(color, d, Math.atan2(dv, du)));
        }
      }
    },
    /** 상자: color(face, a, b) — face는 'top' | 'u0' | 'u1' | 'v0' | 'v1' */
    box(u0, u1, v0, v1, z0, z1, color) {
      const r = (a, b) => { const o = []; for (let t = a; t < b - 1e-6; t += STEP) o.push(t); o.push(b - 1e-3); return o; };
      for (const u of r(u0, u1)) for (const v of r(v0, v1)) add(u, v, z1, 0, 0, 1, col(color, 'top', u, v));
      for (const a of r(u0, u1)) for (const z of r(z0, z1)) {
        add(a, v0, z, 0, -1, 0, col(color, 'v0', a, z));
        add(a, v1, z, 0, 1, 0, col(color, 'v1', a, z));
      }
      for (const a of r(v0, v1)) for (const z of r(z0, z1)) {
        add(u0, a, z, -1, 0, 0, col(color, 'u0', a, z));
        add(u1, a, z, 1, 0, 0, col(color, 'u1', a, z));
      }
    },
    /** 타원체(공·몸통): 가운데 (cu, cv, cz), 반지름 ru·rv·rz. color(nu, nv, nz) — 바깥쪽 방향 */
    ellipsoid(cu, cv, cz, ru, rv, rz, color) {
      const big = Math.max(ru, rv, rz);
      const rows = Math.max(6, Math.ceil((Math.PI * big) / (STEP * 0.8)));
      for (let i = 0; i <= rows; i++) {
        const lat = -Math.PI / 2 + (Math.PI * i) / rows;
        const cl = Math.cos(lat);
        const sl = Math.sin(lat);
        const ring = Math.max(8, Math.ceil((2 * Math.PI * Math.max(ru, rv) * cl) / (STEP * 0.8)));
        for (let j = 0; j < ring; j++) {
          const phi = (2 * Math.PI * j) / ring;
          const x = cl * Math.cos(phi);
          const y = cl * Math.sin(phi);
          let n = [x / ru, y / rv, sl / rz];
          const nl = Math.hypot(...n);
          n = n.map((k) => k / nl);
          add(cu + x * ru, cv + y * rv, cz + sl * rz, n[0], n[1], n[2], col(color, n[0], n[1], n[2]));
        }
      }
    },
    /** 세운 얇은 판(병풍 한 폭): 바닥 위 p0 → p1, 높이 z0~z1. 앞뒤 두 면을 칠한다.
     *  color(side, a, z) — side 'a'는 p0→p1의 오른쪽 면, 'b'는 반대쪽 면, a는 p0에서 잰 거리 */
    panel(p0, p1, z0, z1, color) {
      const du = p1[0] - p0[0];
      const dv = p1[1] - p0[1];
      const len = Math.hypot(du, dv) || 1;
      const [nu, nv] = [dv / len, -du / len];
      for (let a = 0; a <= len + 1e-6; a += STEP) {
        const u = p0[0] + (du * a) / len;
        const v = p0[1] + (dv * a) / len;
        for (let z = z0; z < z1 - 1e-6; z += STEP) {
          add(u, v, z, nu, nv, 0, col(color, 'a', a, z));
          add(u, v, z, -nu, -nv, 0, col(color, 'b', a, z));
        }
      }
    },
    /**
     * 휘거나 비스듬한 면(지붕 경사면·합각 삼각형): p(s, t) → [u, v, z], s·t는 0~1.
     * 바깥쪽은 s가 커지는 쪽에서 t가 커지는 쪽으로 감은 오른손 방향. twoSided면 뒷면도 칠한다.
     * color(s, t)
     */
    sheet(p, color, { twoSided = false } = {}) {
      const len = (f) => { let l = 0; let a = f(0); for (let i = 1; i <= 8; i++) { const b = f(i / 8); l += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); a = b; } return l; };
      const ls = Math.max(...[0, 0.5, 1].map((t) => len((s) => p(s, t))));
      const lt = Math.max(...[0, 0.5, 1].map((s) => len((t) => p(s, t))));
      const ns = Math.max(1, Math.ceil(ls / (STEP * 0.8)));
      const nt = Math.max(1, Math.ceil(lt / (STEP * 0.8)));
      const h = 1e-3;
      for (let i = 0; i <= ns; i++) {
        for (let j = 0; j <= nt; j++) {
          const s = i / ns;
          const t = j / nt;
          const q = p(s, t);
          const a0 = p(Math.max(0, s - h), t), a1 = p(Math.min(1, s + h), t);
          const b0 = p(s, Math.max(0, t - h)), b1 = p(s, Math.min(1, t + h));
          const du = [0, 1, 2].map((k) => a1[k] - a0[k]);
          const dt = [0, 1, 2].map((k) => b1[k] - b0[k]);
          let n = [du[1] * dt[2] - du[2] * dt[1], du[2] * dt[0] - du[0] * dt[2], du[0] * dt[1] - du[1] * dt[0]];
          const nl = Math.hypot(...n);
          if (nl < 1e-12) continue; // 삼각형 꼭짓점처럼 접힌 곳
          n = n.map((k) => k / nl);
          const c = col(color, s, t);
          add(q[0], q[1], q[2], n[0], n[1], n[2], c);
          if (twoSided) add(q[0], q[1], q[2], -n[0], -n[1], -n[2], c);
        }
      }
    },
    /** 막대: p0→p1, 반지름 r. cap이 있으면 두 끝을 둥근 판으로 막는다: cap(d, phi) */
    rod(p0, p1, r, color, { cap } = {}) {
      const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
      const len = Math.hypot(...d) || 1;
      const a = d.map((x) => x / len);
      const ref = Math.abs(a[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
      let b = [a[1] * ref[2] - a[2] * ref[1], a[2] * ref[0] - a[0] * ref[2], a[0] * ref[1] - a[1] * ref[0]];
      const bl = Math.hypot(...b);
      b = b.map((x) => x / bl);
      const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const ring = Math.max(8, Math.ceil((2 * Math.PI * r) / (STEP * 0.8)));
      for (let t = 0; t <= len; t += STEP) {
        for (let i = 0; i < ring; i++) {
          const phi = (2 * Math.PI * i) / ring;
          const n = [0, 1, 2].map((k) => b[k] * Math.cos(phi) + c[k] * Math.sin(phi));
          add(p0[0] + a[0] * t + n[0] * r, p0[1] + a[1] * t + n[1] * r, p0[2] + a[2] * t + n[2] * r, n[0], n[1], n[2], col(color, t / len));
        }
      }
      if (!cap) return;
      for (const [p, sign] of [[p0, -1], [p1, 1]]) {
        for (let d = 0; d <= r + 1e-6; d += STEP / 2) {
          const n = Math.max(1, Math.ceil((2 * Math.PI * d) / (STEP * 0.6)));
          for (let i = 0; i < n; i++) {
            const phi = (2 * Math.PI * i) / n;
            const o = [0, 1, 2].map((k) => b[k] * Math.cos(phi) * d + c[k] * Math.sin(phi) * d);
            add(p[0] + o[0], p[1] + o[1], p[2] + o[2], a[0] * sign, a[1] * sign, a[2] * sign, col(cap, d, phi));
          }
        }
      }
    },
  };
  return m;
}

/**
 * @param {(m) => void} build 모형 만드는 함수
 * @param {{ center: [number, number], frames?: number }} opts center = 도는 축(바닥 위 u, v)
 * @returns {{ frameW, frameH, frames: Array<{w,h,data}>, origin: {x, y} }} origin = 세계 원점(바닥 앞 모서리)이 0번 장에서 놓인 자리
 */
export function renderTurntable(build, { center, frames = TURN_FRAMES }) {
  const m = createModel();
  build(m);
  return renderViews(Array.from({ length: frames }, (_, k) => ({ pts: m.pts, th: (2 * Math.PI * k) / frames })), center);
}

/**
 * 0번 장 방향 그대로, 자세만 바꿔 count장을 그린다 (가축 걷기·꼬리 흔들기).
 * build(m, i) — i번 장의 자세로 모형을 쌓는다. 모든 장이 같은 크기이고 origin은 renderTurntable과 같은 뜻.
 */
export function renderPoses(build, { center, count }) {
  const views = Array.from({ length: count }, (_, i) => {
    const m = createModel();
    build(m, i);
    return { pts: m.pts, th: 0 };
  });
  return renderViews(views, center);
}

/** 점 묶음들을 각자 각도로 돌려 그리고, 모든 장을 한 크기로 맞춘다 */
function renderViews(list, [cu, cv]) {
  const views = [];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const { pts, th } of list) {
    const cos = Math.cos(th);
    const sin = Math.sin(th);
    const depth = new Map();
    const color = new Map();
    for (const [u, v, z, nu, nv, nz, name] of pts) {
      const ru = nu * cos - nv * sin;
      const rv = nu * sin + nv * cos;
      if (-ru - rv + nz < -0.05) continue; // 보는 쪽에서 등을 돌린 면
      const du = u - cu;
      const dv = v - cv;
      const pu = cu + du * cos - dv * sin;
      const pv = cv + du * sin + dv * cos;
      const x = Math.floor(pu - pv + 1e-6);
      const y = Math.floor(-(pu + pv) / 2 - z + 1e-6);
      const key = `${x},${y}`;
      const near = z - pu - pv;
      if (depth.has(key) && depth.get(key) >= near) continue;
      depth.set(key, near);
      color.set(key, shade(name, [ru, rv, nz]));
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    views.push(color);
  }
  if (minX === Infinity) { minX = 0; minY = 0; maxX = 0; maxY = 0; } // 보이는 점이 하나도 없으면 빈 1×1
  const frameW = maxX - minX + 1;
  const frameH = maxY - minY + 1;
  const out = views.map((color) => {
    const r = createRaster(frameW, frameH);
    for (const [key, px] of color) {
      const [x, y] = key.split(',').map(Number);
      r.data[(y - minY) * frameW + (x - minX)] = px;
    }
    return r;
  });
  return { frameW, frameH, frames: out, origin: { x: -minX, y: -minY } };
}
