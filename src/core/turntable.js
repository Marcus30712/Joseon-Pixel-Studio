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
    /** 막대: p0→p1, 반지름 r */
    rod(p0, p1, r, color) {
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
    },
  };
  return m;
}

/**
 * @param {(m) => void} build 모형 만드는 함수
 * @param {{ center: [number, number], frames?: number }} opts center = 도는 축(바닥 위 u, v)
 * @returns {{ frameW, frameH, frames: Array<{w,h,data}> }}
 */
export function renderTurntable(build, { center, frames = TURN_FRAMES }) {
  const m = createModel();
  build(m);
  const [cu, cv] = center;
  const views = [];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let k = 0; k < frames; k++) {
    const th = (2 * Math.PI * k) / frames;
    const cos = Math.cos(th);
    const sin = Math.sin(th);
    const depth = new Map();
    const color = new Map();
    for (const [u, v, z, nu, nv, nz, name] of m.pts) {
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
  return { frameW, frameH, frames: out };
}
