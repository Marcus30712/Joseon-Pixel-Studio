// 부엌·살림 묶음 모형: 물동이, 함지박, 다듬잇돌·방망이, 화로, 채반.
// 좌표: u = 오른쪽 위, v = 왼쪽 위, z = 높이. 바닥 앞 모서리가 원점, 모든 점이 u·v·z ≥ 0.
import { TAU, mod, hash } from './kit.js';

/** 같은 씨앗이면 늘 같은 순서로 나오는 0~1 수 */
function seeded(seed) {
  let s = seed;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

export const KITCHEN_MODELS = {
  muldongi: {
    center: [5.5, 5.5],
    build(m) {
      const c = 5.5;
      // 옹기 물동이: 배가 부르고 입이 넓다. 양쪽에 손잡이
      const r = (z) => (z < 4 ? 3 + 1.5 * Math.sin((z / 4) * (Math.PI / 2)) : z < 8 ? 3.6 + 0.9 * Math.cos(((z - 4) / 4) * (Math.PI / 2)) : 3.6 + (z - 8) * 0.6);
      m.lathe(c, c, 0, 9, r, (phi, z) => (z >= 8 ? '밝은 나무' : z > 5.5 && z < 6.1 && mod(phi * 6, 1) < 0.5 ? '밝은 나무' : '나무'));
      m.disc(c, c, 9, 4.2, (d) => (d > 3.6 ? '밝은 나무' : '청'), {});
      m.lathe(c, c, 7, 9, () => 3.6, '짙은 나무', { inward: true });
      for (const s of [-1, 1]) m.ellipsoid(c + s * 3.2, c - s * 3.2, 5.4, 0.9, 0.9, 0.6, '밝은 나무'); // 손잡이 (0번 장에서 좌우)
    },
  },
  hamjibak: {
    center: [7.5, 7.5],
    build(m) {
      const c = 7.5;
      const r = (z) => 5.6 + z * 0.45;
      m.lathe(c, c, 0, 3.5, r, (phi, z) => (z > 3 ? '밝은 나무' : mod(phi * 4, 1) < 0.08 ? '짙은 나무' : '나무'));
      m.disc(c, c, 3.5, r(3.5), '밝은 나무', { r0: r(3.5) - 0.7 });
      m.lathe(c, c, 1, 3.5, (z) => r(z) - 0.7, '나무', { inward: true });
      // 씻어 건진 쌀 한 무더기
      m.ellipsoid(c, c, 1.2, 4.6, 4.6, 3, (nu, nv, nz) => (nz <= 0 ? null : hash(nu * 9, nv * 9) % 4 === 0 ? '회벽' : '백'));
    },
  },
  dadeumi: {
    center: [8, 4],
    build(m) {
      m.box(1, 15, 1, 7, 0, 4, (face, a, b) => (b > 3.5 && face !== 'top' ? '화강암' : '돌 그늘'));
      // 개켜 올린 흰 무명
      m.box(2.5, 13.5, 1.7, 6.3, 4, 5.3, (face, a, b) => {
        if (face === 'top') return mod(a, 2.75) < 0.35 ? '회벽 그늘' : '백';
        return mod(b - 4, 0.65) < 0.25 ? '회벽 그늘' : '백';
      });
      // 방망이 둘: 손잡이는 가늘고 두드리는 쪽은 굵다
      const club = (p0, p1) => {
        const mid = [0, 1, 2].map((k) => p0[k] + (p1[k] - p0[k]) * 0.3);
        m.rod(p0, mid, 0.35, '짙은 나무');
        m.rod(mid, p1, 0.65, '나무');
      };
      club([5, 0.6, 6], [5.6, 7.4, 6]);
      club([10.4, 0.6, 6], [9.6, 7.4, 6]);
    },
  },
  hwaro: {
    center: [7.5, 7.5],
    build(m) {
      const c = 7.5;
      // 놋화로: 낮은 굽, 둥근 몸통, 넓은 전
      m.lathe(c, c, 0, 1, () => 3.6, '석황');
      m.lathe(c, c, 1, 5, (z) => 4.2 + Math.sin(((z - 1) / 4) * (Math.PI / 2)) * 1.4, (phi, z) => (z > 2 && z < 2.5 ? '밝은 나무' : '석황'));
      m.disc(c, c, 5.5, 6.1, '석황', { r0: 4.8 });
      m.lathe(c, c, 5, 5.5, () => 6.1, '석황');
      for (const s of [-1, 1]) m.rod([c + s * 4.6, c - s * 4.6, 3.6], [c + s * 5.2, c - s * 5.2, 4.8], 0.5, '석황'); // 귀 (0번 장에서 좌우)
      // 재 속의 숯불
      const rnd = seeded(5);
      const ember = [];
      for (let i = 0; i < 9; i++) ember.push([c - 3.4 + rnd() * 6.8, c - 3.4 + rnd() * 6.8]);
      m.disc(c, c, 4.4, 4.8, (d, phi) => {
        const u = c + Math.cos(phi) * d;
        const v = c + Math.sin(phi) * d;
        for (const [eu, ev] of ember) {
          const e = Math.hypot(u - eu, v - ev);
          if (e < 0.35) return '황';
          if (e < 0.8) return '장단';
          if (e < 1.1) return '석간주';
        }
        return hash(u * 2, v * 2) % 5 === 0 ? '연회' : '회';
      });
      // 부젓가락 한 벌
      for (const dv of [0, 0.9]) m.rod([c + 1, c - 1.5 + dv, 4.4], [c + 4.2, c - 3.2 + dv, 10], 0.22, '먹기와');
    },
  },
  chaeban: {
    center: [8.5, 8.5],
    build(m) {
      const c = 8.5;
      const r = (z) => 6.4 + z * 1;
      const weave = (phi, d) => (mod(phi * 12 + d, 1) < 0.5 ? '볏짚' : '볏짚 그늘');
      m.lathe(c, c, 0, 1.5, r, (phi, z) => weave(phi, z));
      m.lathe(c, c, 1.5, 2, () => r(1.5), '볏짚 그늘'); // 테
      m.disc(c, c, 2, r(1.5) + 0.3, '마른 짚', { r0: r(1.5) - 0.5 });
      m.lathe(c, c, 0.3, 1.5, (z) => r(z) - 0.5, (phi, z) => weave(phi, z * 2), { inward: true });
      m.disc(c, c, 0.3, 6.2, (d, phi) => (mod(d, 1.2) < 0.35 ? '볏짚 그늘' : '볏짚'));
      // 말리는 나물
      const rnd = seeded(3);
      for (let i = 0; i < 26; i++) {
        const a = rnd() * TAU;
        const d = rnd() * 5;
        const b = rnd() * TAU;
        const p = [c + Math.cos(a) * d, c + Math.sin(a) * d, 0.75];
        m.rod(p, [p[0] + Math.cos(b) * 1.4, p[1] + Math.sin(b) * 1.4, 0.75], 0.32, rnd() < 0.4 ? '뇌록' : '하엽');
      }
    },
  },
};
