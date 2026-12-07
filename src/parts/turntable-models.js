// 물건 턴테이블 모형. 처음 11개는 쿼터뷰 부품(things.js)과 같은 치수·색으로 겉면 전체를 다시 쌓았다.
// 돌담·싸리 울타리처럼 길게 늘어나는 부품은 돌리지 않는다.
import { renderTurntable, renderPoses } from '../core/turntable.js';
import { TAU, mod, hash, jarProfile } from './models/kit.js';
import { GUARD_MODELS } from './models/guard.js';
import { FARM_MODELS } from './models/farm.js';
import { KITCHEN_MODELS } from './models/kitchen.js';
import { STUDY_MODELS } from './models/study.js';
import { WHOLE_MODELS } from './models/whole.js';
import { ANIMAL_MODELS } from './models/animals.js';

/** id → { center, build(m) } */
export const TURNTABLE_MODELS = {
  'jar-large': {
    center: [6.5, 6.5],
    build(m) {
      const d = { r0: 3.5, rMax: 6, zMax: 7, rNeck: 3.8, h: 13 };
      // 몸통에 흘러내린 잿물 자국 한 줄이 있어 도는 게 보인다
      m.lathe(6.5, 6.5, 0, d.h, jarProfile(d), (phi, z) => (z >= d.h - 1 ? '밝은 나무' : phi < 0.35 ? '밝은 나무' : '나무'));
      m.disc(6.5, 6.5, d.h, d.rNeck + 1.2, (r) => (r > d.rNeck + 0.4 ? '밝은 나무' : '나무'));
      m.lathe(6.5, 6.5, d.h, d.h + 1, () => 1.2, '밝은 나무');
      m.disc(6.5, 6.5, d.h + 1, 1.2, '밝은 나무');
    },
  },
  'jar-small': {
    center: [4, 4],
    build(m) {
      const d = { r0: 2.2, rMax: 3.6, zMax: 4, rNeck: 2.2, h: 8 };
      m.lathe(4, 4, 0, d.h, jarProfile(d), (phi, z) => (z >= d.h - 1 ? '밝은 나무' : phi < 0.5 ? '밝은 나무' : '나무'));
      m.disc(4, 4, d.h, d.rNeck + 0.6, (r) => (r > d.rNeck - 0.4 ? '나무' : '흑'));
    },
  },
  'straw-bundle': {
    center: [4, 4],
    build(m) {
      const r = (z) => (z < 8 ? 3 - (z > 6 ? 0.6 : 0) : 3 + (z - 8) * 0.35);
      m.lathe(4, 4, 0, 13, r, (phi, z) => {
        if (z >= 6 && z < 7.25) return '볏짚 그늘';
        if (mod(phi * 6, 1) < 0.25) return z > 8 ? '볏짚' : '볏짚 그늘';
        return z > 9 ? '마른 짚' : '볏짚';
      });
      m.disc(4, 4, 13, 5.1, (d, phi) => (mod(phi * 5, 1) < 0.3 ? '볏짚' : '마른 짚'));
    },
  },
  'rice-stack': {
    center: [9.5, 9.5],
    build(m) {
      const H = 21;
      m.lathe(9.5, 9.5, 0, H, (z) => (z < 3 ? 9 : 9 * (1 - (z - 3) / (H - 1)) + 1), (phi, z) => {
        if (mod(z, 3) < 0.5) return '볏짚 그늘';
        if (mod(phi * 4, TAU) < 0.4) return '볏짚 그늘'; // 짚단 이음매
        return Math.floor(z / 3) % 2 ? '볏짚' : '마른 짚';
      });
      m.lathe(9.5, 9.5, H, H + 5, (z) => 1.6 - (z - H) * 0.3, '마른 짚');
    },
  },
  woodpile: {
    center: [10, 4.5],
    build(m) {
      const [U, V, H] = [20, 9, 13];
      const logEnd = (a, z) => {
        const row = Math.floor(z / 4.25);
        const cu = mod(a + (row % 2) * 2, 4) - 2;
        const cz = mod(z, 4.25) - 2.1;
        const d = Math.hypot(cu, cz);
        return d > 2 ? '짙은 나무' : d > 1.4 ? '나무' : d < 0.5 ? '나무' : '밝은 나무';
      };
      m.box(0, U, 0, V, 0, H, (face, a, b) => {
        if (face === 'top') return mod(a + 1, 4) < 0.75 ? '짙은 나무' : '나무';
        if (face === 'v0' || face === 'v1') return logEnd(a, b);
        return mod(b, 4.25) < 0.6 ? '짙은 나무' : mod(a + Math.floor(b / 4.25) * 3, 9) < 0.6 ? '짙은 나무' : '나무';
      });
    },
  },
  well: {
    center: [12, 12],
    build(m) {
      const R = 11.5;
      const c = 12;
      const H = 8;
      const stone = (phi, z) => {
        const row = Math.floor(z / 2.7);
        if (mod(z, 2.7) < 0.45) return '짙은 돌';
        const k = phi * 4 + row * 0.5;
        if (mod(k, 1) < 0.12) return '짙은 돌';
        return hash(k, row) % 3 === 0 ? '돌 그늘' : '화강암';
      };
      m.lathe(c, c, 0, H, () => R, stone);
      m.lathe(c, c, H - 3, H, () => R - 2.4, '짙은 돌', { inward: true });
      m.disc(c, c, H, R, (d) => (d > R - 0.6 ? '돌 그늘' : '화강암'), { r0: R - 2.4 });
      m.disc(c, c, H - 3, R - 2.4, (d) => (d < R - 6 ? '흑' : '삼청'));
      for (const u of [c - R + 1, c + R - 1]) m.box(u - 0.75, u + 0.75, c - 0.75, c + 0.75, H, H + 16, '나무');
      m.box(c - R + 0.25, c + R - 0.25, c - 0.8, c + 0.8, H + 14, H + 16, (face) => (face === 'top' ? '밝은 나무' : '나무'));
      m.rod([c, c - 0.8, H + 14], [c, c - 0.8, H + 5], 0.3, '마른 짚');
      m.box(c - 1.5, c + 1.5, c - 2.3, c + 0.7, H + 2.5, H + 5, (face) => (face === 'top' ? '흑' : '나무'));
    },
  },
  pyeongsang: {
    center: [12, 9],
    build(m) {
      const [U, V, Z] = [24, 18, 9];
      for (const [u, v] of [[1, 1], [U - 3, 1], [1, V - 3], [U - 3, V - 3]]) m.box(u, u + 2, v, v + 2, 0, Z - 2, '짙은 나무');
      m.box(0, U, 0, V, Z - 2, Z, (face, a, b) => {
        if (face === 'top') return a < 0.75 || b < 0.75 || a > U - 0.75 || b > V - 0.75 ? '밝은 나무' : mod(b, 3) < 0.5 ? '나무' : '마루';
        return '나무';
      });
    },
  },
  mortar: {
    center: [5.5, 5.5],
    build(m) {
      const c = 5.5;
      const H = 11;
      m.lathe(c, c, 0, H, (z) => 5 - 1.1 * Math.sin((z / H) * Math.PI), (phi, z) => (mod(z, 4) < 0.4 ? '짙은 나무' : phi < 0.4 ? '밝은 나무' : '나무'));
      m.disc(c, c, H, 5, (d) => (d > 3.6 ? '밝은 나무' : '짙은 나무'), { r0: 3 });
      m.lathe(c, c, H - 3, H, () => 3, '짙은 나무', { inward: true });
      m.disc(c, c, H - 3, 3, '흑');
      m.rod([c + 0.6, c - 0.6, H - 2], [c + 0.6, c - 0.6, H + 12], 0.8, '밝은 나무');
      m.rod([c + 0.6, c - 0.6, H + 10], [c + 0.6, c - 0.6, H + 13], 1.4, '밝은 나무');
    },
  },
  millstone: {
    center: [7, 7],
    build(m) {
      const c = 7;
      m.disc(c, c, 0, 7.5, '볏짚 그늘');
      m.lathe(c, c, 0, 3, () => 6.5, '화강암');
      m.lathe(c, c, 3, 3.5, () => 6.4, '흑');
      m.lathe(c, c, 3.5, 6.5, () => 6, (phi) => (mod(phi * 3, TAU) < 0.25 ? '돌 그늘' : '화강암'));
      m.disc(c, c, 6.5, 6, (d) => (d < 1.2 ? '짙은 돌' : '화강암'));
      m.rod([c + 5.2, c - 1.5, 4.5], [c + 5.2, c - 1.5, 12], 0.7, '나무'); // 어처구니
    },
  },
  lantern: {
    center: [3, 3],
    build(m) {
      m.box(1, 5, 1, 5, 0, 2, (face) => (face === 'top' ? '화강암' : '돌 그늘'));
      m.box(2.25, 3.75, 2.25, 3.75, 2, 32, '나무');
      m.rod([3, 3, 31.5], [3, -3, 31.5], 0.6, '짙은 나무');
      m.rod([3, -3, 31], [3, -3, 27], 0.3, '흑');
      m.lathe(3, -3, 17, 27, (z) => 2.6 - Math.abs(z - 22) * 0.12, (phi, z) => (z < 17.75 || z >= 26.25 ? '흑' : z >= 22 ? '청' : '적'));
      m.disc(3, -3, 27, 1.4, '흑');
      m.rod([3, -3, 17], [3, -3, 14], 0.4, '적');
    },
  },
  jige: {
    center: [5.5, 3],
    build(m) {
      const lean = 0.22;
      for (const u of [0.75, 9.75]) {
        m.rod([u, 0, 0], [u, 30 * lean, 30], 0.75, '나무');
        m.rod([u, 12 * lean, 12], [u, 12 * lean - 7, 12 + 3.9], 0.6, '나무'); // 가지
      }
      for (const z of [7, 17, 25]) m.rod([0.75, z * lean, z], [9.75, z * lean, z], 0.6, '짙은 나무'); // 세장
      m.box(1.5, 9, 12 * lean + 0.2, 12 * lean + 1.2, 12, 16, (face, a) => (mod(a, 2) < 1 ? '볏짚' : '볏짚 그늘')); // 등태
      m.rod([5, -6, 0], [3.8, 1.7, 24], 0.5, '짙은 나무'); // 작대기
    },
  },
};

// v0.7.0 새 물건 4묶음: 처음부터 모형으로 만들고, 놓는 그림은 0번 장을 쓴다 (more-things.js)
Object.assign(TURNTABLE_MODELS, GUARD_MODELS, FARM_MODELS, KITCHEN_MODELS, STUDY_MODELS);
// v0.8.0 한 채 건물 11개 (more-buildings.js)
Object.assign(TURNTABLE_MODELS, WHOLE_MODELS);
// v0.9.0 가축 10마리 (animals.js)
Object.assign(TURNTABLE_MODELS, ANIMAL_MODELS);

/** 모형이 있는지만 (그리지 않는다) */
export const hasTurntable = (id) => Object.hasOwn(TURNTABLE_MODELS, id ?? '');

const cache = new Map();
/** 부품 id의 8장 턴테이블 (모형이 없으면 null). 한 번 그리면 기억해 둔다 */
export function turntableFor(id) {
  const model = TURNTABLE_MODELS[id];
  if (!model) return null;
  if (!cache.has(id)) cache.set(id, renderTurntable((m) => model.build(m), { center: model.center }));
  return cache.get(id);
}

// ── v0.10.0 가축 움직임: 0번 장 방향 그대로 걷기·꼬리 흔들기 4장씩 ──
export const MOTIONS = ['walk', 'tail'];
export const MOTION_FRAMES = 4;
/** 움직임이 있는지만 (가축) */
export const hasMotion = (id) => Object.hasOwn(ANIMAL_MODELS, id ?? '');
const motionCache = new Map();
/**
 * 가축 id의 동작 → { frameW, frameH, frames, origin } (없으면 null). 한 번 그리면 기억.
 * 걷기·꼬리 8장을 한 번에 그려 나누므로, 두 동작의 칸 크기·원점이 같다 (게임에서 바꿔 틀어도 튀지 않는다).
 */
export function motionFor(id, action) {
  if (!hasMotion(id) || !MOTIONS.includes(action)) return null;
  if (!motionCache.has(id)) {
    const model = ANIMAL_MODELS[id];
    const all = renderPoses((m, i) => model.build(m, { action: MOTIONS[Math.floor(i / MOTION_FRAMES)], t: i % MOTION_FRAMES }),
      { center: model.center, count: MOTIONS.length * MOTION_FRAMES });
    motionCache.set(id, Object.fromEntries(MOTIONS.map((a, k) => [a, {
      frameW: all.frameW, frameH: all.frameH, origin: all.origin,
      frames: all.frames.slice(k * MOTION_FRAMES, (k + 1) * MOTION_FRAMES),
    }])));
  }
  return motionCache.get(id)[action];
}
