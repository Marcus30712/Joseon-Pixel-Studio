// 한 채 건물 모형 (v0.8.0): 양반집·절·성과 관아·농가 부속채.
// 좌표: u = 오른쪽 위, v = 왼쪽 위, z = 높이. 바닥 앞 모서리가 원점, 모든 점이 u·v·z ≥ 0.
// 크기: 1칸 24도트, 기와집 기둥 40도트, 사람 키 32도트. 한 채 건물은 그림판에 맞게 조금 작게 지었다.
import { TAU, mod, hash } from './kit.js';
import {
  roofField, eaveBand, cornerLift, gableHeight, paljakHeight, hapgak, pyramidHeight, thatchHeight, tileColor, thatchColor,
} from './roofs.js';

/** 기와 맞배지붕 한 벌: 처마 사각형, 처마·용마루 높이, 들림 */
function giwaGable(m, ur, vr, zEave, zRidge, lift = 2) {
  const g = gableHeight(vr, zEave, zRidge);
  const l = cornerLift(ur, vr, lift, 5);
  const H = (u, v) => g(u, v) + l(u, v);
  roofField(m, ur, vr, H, tileColor({ v0: vr[0], v1: vr[1], zRidge }));
  eaveBand(m, ur, vr, H, 2, (a) => (mod(a * 12, 1) < 0.35 ? '뇌록' : '짙은 나무'));
  const vc = (vr[0] + vr[1]) / 2;
  m.box(ur[0], ur[1], vc - 0.8, vc + 0.8, zRidge - 0.5, zRidge + 2, (face) => (face === 'top' ? '진회' : '먹기와')); // 용마루
  for (const u of [ur[0], ur[1] - 1.2]) m.box(u, u + 1.2, vc - 0.9, vc + 0.9, zRidge - 0.5, zRidge + 2.6, '백'); // 망와
}
/** 기와 팔작지붕 한 벌 */
function giwaPaljak(m, ur, vr, zEave, zRidge, hipIn, lift = 3) {
  const hipTop = zEave + (zRidge - zEave) * 0.45;
  const P = paljakHeight(ur, vr, zEave, zRidge, hipIn, hipTop);
  const l = cornerLift(ur, vr, lift, 6);
  const H = (u, v) => P(u, v) + l(u, v);
  const tiles = tileColor({ v0: vr[0], v1: vr[1], zRidge });
  roofField(m, ur, vr, H, (u, v, z) => {
    const d = Math.min(u - ur[0], ur[1] - u);
    const side = d < hipIn && z - l(u, v) < Math.min(hipTop, gableHeight(vr, zEave, zRidge)(u, v)) - 0.3 && Math.min(v - vr[0], vr[1] - v) > d;
    if (side) return d < 1.2 ? (mod(v, 3) < 1 ? '연회' : '진회') : mod(v, 3) < 1 ? '먹기와' : '진회';
    return tiles(u, v, z);
  });
  eaveBand(m, ur, vr, H, 2, (a) => (mod(a * 12, 1) < 0.35 ? '뇌록' : '짙은 나무'));
  hapgak(m, ur, vr, zEave, zRidge, hipIn, hipTop);
  const vc = (vr[0] + vr[1]) / 2;
  const [a, b] = [ur[0] + hipIn - 1, ur[1] - hipIn + 1];
  m.box(a, b, vc - 0.8, vc + 0.8, zRidge - 0.5, zRidge + 2, (face) => (face === 'top' ? '진회' : '먹기와'));
  for (const u of [a, b - 1.2]) m.box(u, u + 1.2, vc - 0.9, vc + 0.9, zRidge - 0.5, zRidge + 2.6, '백');
}
/** 초가지붕 한 벌 */
function chogaRoof(m, ur, vr, zEave, rise) {
  const H = thatchHeight(ur, vr, zEave, rise);
  roofField(m, ur, vr, H, thatchColor(zEave + rise));
  eaveBand(m, ur, vr, H, 1.5, () => '볏짚 그늘');
}
/** 둥근 기둥 (초석 위) */
function column(m, u, v, z0, z1, color = '나무', r = 1) {
  m.box(u - r - 0.6, u + r + 0.6, v - r - 0.6, v + r + 0.6, z0, z0 + 1, '화강암');
  m.rod([u, v, z0 + 1], [u, v, z1], r, color);
}
/** 돌 무늬 (면 위 a·z) */
const stone = (a, z, rowH = 3, w = 5) => {
  const row = Math.floor(z / rowH);
  if (mod(z, rowH) < 0.45) return '짙은 돌';
  const k = a + (row % 2) * (w / 2);
  if (mod(k, w) < 0.5) return '짙은 돌';
  return hash(k / w, row) % 4 === 0 ? '돌 그늘' : '화강암';
};
/** 흙벽 면: 아래 하방, 나무 기둥 띠 */
const mudWall = (a, z, len) => (a < 1 || a > len - 1 ? '나무' : z < 2 ? '짙은 나무' : '흙벽');

export const WHOLE_MODELS = {
  // ── 양반집: 솟을대문 (가운데 대문 칸이 높이 솟고, 양옆 행랑 칸) ──
  sosuldaemun: {
    center: [29, 12],
    build(m) {
      const [V0, V1] = [5, 19];
      m.box(2, 56, V0 - 1, V1 + 1, 0, 2, (face, a, b) => (face === 'top' ? '화강암' : stone(a, b, 1, 6)));
      // 행랑 두 칸: 회벽, 작은 창
      for (const [u0, u1] of [[3, 20], [38, 55]]) {
        m.box(u0, u1, V0, V1, 2, 24, (face, a, z) => {
          const len = face === 'v0' || face === 'v1' ? u1 - u0 : V1 - V0;
          const k = face === 'v0' || face === 'v1' ? a - u0 : a - V0;
          if (face === 'top') return '나무';
          if (k < 1.2 || k > len - 1.2 || z > 22) return '나무';
          if (z < 5) return '짙은 나무';
          if (face === 'v0' && Math.abs(k - len / 2) < 3 && z > 12 && z < 18) return mod(k, 1.5) < 0.4 || mod(z, 1.5) < 0.4 ? '나무' : '한지';
          return '회벽';
        });
        giwaGable(m, [u0 - 3, u1 + 3], [V0 - 4, V1 + 4], 24, 32);
      }
      // 대문 칸: 높은 기둥, 안쪽 두 짝 판문, 문 위 홍살
      for (const u of [21, 37]) for (const v of [V0 + 1, V1 - 1]) column(m, u, v, 2, 34, '나무', 1.1);
      m.box(20, 38, V0 + 0.5, V1 - 0.5, 31, 34, (face) => (face === 'top' ? '나무' : '석간주')); // 창방
      m.panel([22, 12], [36, 12], 2, 27, (side, a, z) => {
        if (a < 0.8 || a > 13.2 || z > 26 || Math.abs(a - 7) < 0.3) return '짙은 나무';
        if (mod(z, 6) < 0.6 && mod(a, 2) < 0.8) return '황'; // 문 장식 못
        return mod(a, 1.75) < 0.3 ? '짙은 나무' : '나무';
      });
      m.panel([22, 12], [36, 12], 27, 31, (side, a) => (mod(a, 1.5) < 0.5 ? '적' : null)); // 홍살
      giwaGable(m, [18, 40], [V0 - 5, V1 + 5], 34, 45, 3);
    },
  },

  // ── 절: 삼층 석탑 ──
  seoktap: {
    center: [10, 10],
    build(m) {
      const c = 10;
      const sq = (r, z0, z1, color) => m.box(c - r, c + r, c - r, c + r, z0, z1, color);
      const face = (r, lines) => (f, a, b) => {
        if (f === 'top') return '화강암';
        const k = a - (c - r);
        return lines.some((x) => Math.abs(k - x) < 0.4) ? '돌 그늘' : '화강암';
      };
      sq(9.5, 0, 3, (f) => (f === 'top' ? '화강암' : '돌 그늘'));            // 하층 기단
      sq(8, 3, 9, face(8, [0.4, 8, 15.6]));                                   // 상층 기단 (우주·탱주)
      m.box(c - 9, c + 9, c - 9, c + 9, 9, 10, (f) => (f === 'top' ? '화강암' : '돌 그늘')); // 갑석
      const stories = [[4.5, 10, 17, 8], [4, 19.5, 24, 7], [3.5, 26.5, 30, 6]];
      for (const [r, z0, z1, rr] of stories) {
        sq(r, z0, z1, face(r, [0.4, 2 * r - 0.4]));                           // 탑신 (모서리 기둥)
        m.box(c - rr + 1.5, c + rr - 1.5, c - rr + 1.5, c + rr - 1.5, z1, z1 + 1, (f) => (f === 'top' ? '화강암' : '짙은 돌')); // 층급받침
        const top = z1 + 1;
        const H = (u, v) => top + 1 + 1.6 * Math.min(1, Math.min(u - (c - rr), c + rr - u, v - (c - rr), c + rr - v) / rr)
          + 0.8 * Math.max(0, 1 - Math.min(u - (c - rr), c + rr - u) / 2) * Math.max(0, 1 - Math.min(v - (c - rr), c + rr - v) / 2);
        roofField(m, [c - rr, c + rr], [c - rr, c + rr], H, (u, v, z) => (z > top + 2.4 ? '화강암' : '돌 그늘')); // 옥개석
        eaveBand(m, [c - rr, c + rr], [c - rr, c + rr], H, 1, () => '돌 그늘');
      }
      m.box(c - 1.5, c + 1.5, c - 1.5, c + 1.5, 33, 34.5, '돌 그늘'); // 노반
      m.rod([c, c, 34.5], [c, c, 42], 0.45, '짙은 돌'); // 찰주
      for (const [z, r] of [[36, 1.4], [38, 1.2], [40, 1]]) m.ellipsoid(c, c, z, r, r, 0.5, '돌 그늘'); // 보륜
      m.ellipsoid(c, c, 42.5, 0.9, 0.9, 1.1, '화강암'); // 보주
    },
  },
  iljumun: {
    center: [19, 8],
    build(m) {
      for (const u of [8, 30]) {
        m.box(u - 2.2, u + 2.2, 5.8, 10.2, 0, 2, '화강암');
        m.rod([u, 8, 2], [u, 8, 31], 1.5, (t) => (t < 0.06 ? '짙은 나무' : '석간주'));
      }
      // 창방·평방과 다포 공포
      m.box(4, 34, 6.5, 9.5, 28, 30, (face, a) => (face === 'top' ? '뇌록' : mod(a, 6) < 1.5 ? '장단' : '뇌록'));
      m.box(3, 35, 5.5, 10.5, 30, 35, (face, a, b) => {
        if (face === 'top') return '석간주';
        const k = mod(a, 3.5);
        if (k < 1.6) return b > 33 ? '장단' : '뇌록';
        return b < 31 ? '석간주' : '흑';
      });
      // 현판
      m.box(15, 23, 5, 5.6, 25, 28, (face, a, b) => (face === 'v0' && a > 15.8 && a < 22.2 && b > 25.6 && b < 27.4 ? (mod(a, 1.6) < 0.8 ? '황' : '석간주') : '석간주'));
      giwaGable(m, [0, 38], [0, 16], 35, 46, 3.5);
    },
  },
  jonggak: {
    center: [12, 12],
    build(m) {
      m.box(2, 22, 2, 22, 0, 2.5, (face, a, b) => (face === 'top' ? '화강암' : stone(a, b, 1.25, 6)));
      for (const u of [4.5, 19.5]) for (const v of [4.5, 19.5]) column(m, u, v, 2.5, 26, '석간주', 1);
      m.box(3.5, 20.5, 3.5, 20.5, 25, 27.5, (face, a) => (face === 'top' ? '뇌록' : mod(a, 5) < 1.2 ? '장단' : '뇌록')); // 창방
      m.box(11, 13, 4, 20, 23, 24.5, '짙은 나무'); // 종 거는 들보
      // 범종: 청동 (하엽·뇌록), 아래 입이 넓다
      m.rod([12, 12, 23], [12, 12, 21.5], 0.4, '먹기와');
      m.lathe(12, 12, 9, 21.5, (z) => (z > 20.5 ? 2.2 : 2.6 + (21.5 - z) * 0.11), (phi, z) => (z < 9.8 || (z > 18 && z < 18.8) ? '뇌록' : mod(phi * 2, TAU) < 0.6 && z > 13 && z < 17 ? '양록' : '하엽'));
      m.disc(12, 12, 21.5, 2.2, '하엽');
      giwaPaljak(m, [0.5, 24.5], [0, 24], 27.5, 40, 5.5);
    },
  },

  // ── 성과 관아 ──
  seongmun: {
    center: [23, 11],
    build(m) {
      const [U, V, Z] = [46, 22, 22];
      const ac = U / 2;      // 홍예 가운데
      const ar = 6;          // 홍예 반지름
      const az = 10;         // 홍예 반원 중심 높이
      const inArch = (a, z) => Math.abs(a - ac) < ar && (z < az || Math.hypot(a - ac, z - az) < ar);
      const archRing = (a, z) => {
        const d = Math.hypot(a - ac, z - az);
        return z >= az && d >= ar && d < ar + 2;
      };
      // 육축: 홍예 자리는 비우고, 둘레에 홍예석
      m.box(0, U, 0, V, 0, Z, (face, a, z) => {
        if (face === 'top') return mod(a, 6) < 0.4 ? '돌 그늘' : '화강암';
        if ((face === 'v0' || face === 'v1') && inArch(a, z)) return null;
        if ((face === 'v0' || face === 'v1') && archRing(a, z)) {
          const ang = Math.atan2(z - az, a - ac);
          return mod(ang * 5, 1) < 0.12 ? '짙은 돌' : '화강암';
        }
        return stone(a, z, 3, 6);
      });
      // 홍예 안쪽: 둥근 천장과 양 옆벽, 가운데 두 짝 문
      // (s가 커질수록 오른쪽→왼쪽으로 돌아 안쪽(굴대 쪽)을 본다)
      m.sheet((s, t) => [ac + ar * Math.cos(Math.PI * s), V * t, az + ar * Math.sin(Math.PI * s)], (s, t) => (mod(t * V, 3) < 0.4 ? '짙은 돌' : '돌 그늘'));
      for (const u of [ac - ar, ac + ar]) m.panel([u, 0], [u, V], 0, az, () => '돌 그늘');
      m.panel([ac - ar, V / 2], [ac + ar, V / 2], 0, az + ar, (side, a, z) => (Math.hypot(a - ar, z - az) > ar && z > az ? null : mod(a, 2) < 0.3 || mod(z, 5) < 0.4 ? '짙은 나무' : '나무'));
      // 여장: 육축 위 둘레 낮은 담
      const yj = (u0, u1, v0, v1) => m.box(u0, u1, v0, v1, Z, Z + 3, (face, a) => (face === 'top' ? '연회' : mod(a, 4) < 0.5 ? '흑' : '진회'));
      yj(0, U, 0, 1.2); yj(0, U, V - 1.2, V); yj(0, 1.2, 0, V); yj(U - 1.2, U, 0, V);
      // 문루: 두 칸 누각 (기둥만, 난간), 팔작지붕
      for (const u of [12, 23, 34]) for (const v of [6, 16]) column(m, u, v, Z, Z + 16, '석간주', 0.9);
      m.box(11, 35, 5, 17, Z + 3, Z + 4, (face) => (face === 'top' ? '마루' : '짙은 나무')); // 마루
      m.box(11, 35, 5, 5.4, Z + 4, Z + 6.5, (face, a) => (mod(a, 2) < 0.5 ? '짙은 나무' : '나무')); // 난간
      m.box(11, 35, 5.5, 16.5, Z + 15, Z + 17.5, (face, a) => (face === 'top' ? '뇌록' : mod(a, 5.5) < 1.3 ? '장단' : '뇌록'));
      giwaPaljak(m, [7, 39], [1, 21], Z + 17.5, Z + 30, 6);
    },
  },
  hongsalmun: {
    center: [14, 2.5],
    build(m) {
      for (const u of [2, 26]) {
        m.box(u - 1.8, u + 1.8, 0.7, 4.3, 0, 1.5, '화강암');
        m.rod([u, 2.5, 1.5], [u, 2.5, 38], 0.95, (t) => (t < 0.05 ? '짙은 나무' : '적'));
        m.ellipsoid(u, 2.5, 38.5, 1.1, 1.1, 1, '적');
      }
      for (const z of [29, 35]) m.rod([1, 2.5, z], [27, 2.5, z], 0.55, '적'); // 인방 두 줄
      for (let u = 4; u <= 24.1; u += 1.6) {
        if (Math.abs(u - 14) < 3) continue;
        m.rod([u, 2.5, 29], [u, 2.5, 39], 0.3, '적'); // 홍살
        m.rod([u, 2.5, 39], [u, 2.5, 40.2], 0.18, '석간주');
      }
      // 태극 문양 (앞뒤 둥근 판)
      m.rod([14, 2, 37], [14, 3, 37], 2.6, '적', {
        cap: (d, phi) => {
          if (d > 2.2) return '흑';
          const x = Math.cos(phi) * d;
          const y = Math.sin(phi) * d;
          const upper = Math.hypot(x, y - 1.1) < 1.1;
          const lower = Math.hypot(x, y + 1.1) < 1.1;
          return upper ? '적' : lower ? '청' : x < 0 ? '적' : '청';
        },
      });
      m.rod([14, 2.5, 39.6], [14, 2.5, 43], 0.3, '흑'); // 삼지창 자루
      for (const du of [-1.2, 0, 1.2]) m.rod([14 + du, 2.5, 42.5], [14 + du, 2.5, 44.5], 0.2, '흑');
      m.rod([12.8, 2.5, 42.5], [15.2, 2.5, 42.5], 0.2, '흑');
    },
  },
  bongsudae: {
    center: [17.5, 7],
    build(m) {
      m.box(0, 35, 0, 14, 0, 5, (face, a, b) => (face === 'top' ? (mod(a, 5) < 0.3 ? '돌 그늘' : '화강암') : stone(a, b, 2.5, 5)));
      const xs = [4, 10.5, 17.5, 24.5, 31];
      for (const u of xs) {
        m.lathe(u, 7, 5, 17, (z) => 3 - (z - 5) * 0.06, (phi, z) => stone(phi * 3, z - 5, 2, 2.2));
        m.disc(u, 7, 17, 2.3, (d) => (d < 1.5 ? '흑' : '돌 그늘'));
      }
      // 평상시 연기 한 줄 (첫 연조)
      for (const [dz, r, du] of [[19, 1.4, 0], [21.5, 1.8, 0.8], [24.5, 2.1, 1.8], [27.8, 2.3, 3]]) {
        m.ellipsoid(xs[0] + du, 7, dz, r, r, r * 0.9, (nu, nv, nz) => (nz > 0.3 ? '백' : '회벽'));
      }
    },
  },

  // ── 농가 부속채 ──
  oeyanggan: {
    center: [14, 10],
    build(m) {
      const [U0, U1, V0, V1] = [2, 26, 4, 17];
      m.box(U0, U1, V1 - 1, V1, 0, 22, (face, a, z) => mudWall(a - U0, z, U1 - U0)); // 뒷벽
      m.box(U0, U0 + 1, V0, V1, 0, 22, (face, a, z) => mudWall(a - V0, z, V1 - V0)); // 왼벽
      for (const [u, v] of [[U0, V0], [U1 - 1, V0], [U1 - 1, V1 - 1]]) m.box(u, u + 1.2, v, v + 1.2, 0, 23, '나무');
      for (const z of [6, 11]) m.rod([U0 + 1, V0 + 0.4, z], [U1 - 1, V0 + 0.4, z], 0.5, '밝은 나무'); // 가로 막대
      m.box(U0 + 1, U1 - 1, V0, V1 - 1, 0, 0.4, (face, a, b) => (hash(a * 2, b * 2) % 3 ? '볏짚 그늘' : '볏짚')); // 짚 바닥
      m.box(5, 14, 13, 15.5, 0, 3.5, (face) => (face === 'top' ? '짙은 나무' : '나무')); // 구유
      // 소 (머리를 앞으로 내밀었다)
      const body = (nu, nv, nz) => (nz < -0.6 ? '나무' : '밝은 나무');
      m.ellipsoid(14, 9.5, 9.5, 6.5, 3, 3.6, body);
      for (const [u, v] of [[9.5, 8], [9.5, 11], [18.5, 8], [18.5, 11]]) m.rod([u, v, 7], [u, v, 0], 0.85, '밝은 나무');
      m.rod([19, 8.5, 11], [20.5, 6, 12], 1.6, body); // 목
      m.ellipsoid(21, 4.8, 12, 1.8, 1.9, 1.8, body); // 머리
      m.ellipsoid(21.3, 3.2, 11.3, 1.2, 0.8, 1, '마루'); // 주둥이
      for (const s of [-1, 1]) {
        m.rod([21 + s * 1.2, 5, 13.5], [21 + s * 2.4, 5.2, 14.9], 0.3, '회벽'); // 뿔
        m.ellipsoid(21 + s * 0.9, 3.6, 12.8, 0.3, 0.3, 0.3, '흑');
      }
      chogaRoof(m, [U0 - 2, U1 + 2], [V0 - 2, V1 + 3], 22, 9);
    },
  },
  dwitgan: {
    center: [8, 9],
    build(m) {
      const [U0, U1, V0, V1] = [2, 14, 5, 15];
      m.box(U0, U1, V0, V1, 0, 17, (face, a, z) => {
        if (face === 'top') return '나무';
        const along = face === 'v0' || face === 'v1' ? a - U0 : a - V0;
        if (face === 'v0' && along > 4 && along < 9 && z < 13) return z > 12 ? '짙은 나무' : '흑'; // 문 없는 들목
        if (along < 0.9 || along > (face === 'v0' || face === 'v1' ? U1 - U0 : V1 - V0) - 0.9) return '나무';
        return mod(along * 1.4, 1) < 0.3 ? '볏짚 그늘' : z < 3 ? '볏짚 그늘' : '볏짚'; // 짚 이엉 벽
      });
      m.box(U0 + 4, U0 + 9, V0 - 2.5, V0, 0, 1, '돌 그늘'); // 디딤돌
      chogaRoof(m, [U0 - 2, U1 + 2], [V0 - 3, V1 + 2], 17, 6.5);
    },
  },
  wondumak: {
    center: [12, 11],
    build(m) {
      const [U0, U1, V0, V1] = [4, 18, 4, 18];
      for (const u of [U0, U1]) for (const v of [V0, V1]) m.rod([u, v, 0], [u, v, 29], 0.75, '나무');
      m.box(U0 - 1, U1 + 1, V0 - 1, V1 + 1, 12, 13, (face, a, b) => (face === 'top' ? (mod(b, 2) < 0.4 ? '나무' : '밝은 나무') : '짙은 나무')); // 다락 마루
      for (const v of [V0 - 0.6, V1 + 0.6]) m.rod([U0, v, 16], [U1, v, 16], 0.35, '나무');
      m.rod([U0 - 0.6, V0, 16], [U0 - 0.6, V1, 16], 0.35, '나무');
      // 사다리
      for (const du of [-1.6, 1.6]) m.rod([11 + du, 0.6, 0.4], [11 + du, 3, 12], 0.35, '밝은 나무');
      for (let k = 1; k < 6; k++) { const t = k / 6; m.rod([9.4, 0.6 + 2.4 * t, 0.4 + 11.6 * t], [12.6, 0.6 + 2.4 * t, 0.4 + 11.6 * t], 0.25, '나무'); }
      // 모임 초가지붕
      const ur = [U0 - 4, U1 + 4];
      const vr = [V0 - 4, V1 + 4];
      const H = pyramidHeight(ur, vr, 26, 37);
      roofField(m, ur, vr, H, thatchColor(36.5));
      eaveBand(m, ur, vr, H, 1.5, () => '볏짚 그늘');
      m.ellipsoid(11, 11, 37, 1.4, 1.4, 1.2, '볏짚 그늘'); // 꼭지
      // 원두막 옆 수박 두 통
      for (const [u, v] of [[24, 4], [25.5, 9]]) m.ellipsoid(u, v, 1.6, 1.8, 1.8, 1.6, (nu, nv) => (mod(Math.atan2(nv, nu) * 3, 1) < 0.35 ? '뇌록' : '양록'));
    },
  },
  mullebang: {
    center: [17, 11],
    build(m) {
      const [U0, U1, V0, V1] = [2, 22, 6, 19];
      m.box(U0, U1, V0, V1, 0, 18, (face, a, z) => {
        if (face === 'top') return '나무';
        const len = face === 'v0' || face === 'v1' ? U1 - U0 : V1 - V0;
        const k = face === 'v0' || face === 'v1' ? a - U0 : a - V0;
        if (face === 'v0' && k > 3 && k < 8 && z < 13) return k < 3.8 || k > 7.2 || z > 12.2 ? '나무' : '짙은 나무'; // 문
        return mudWall(k, z, len);
      });
      chogaRoof(m, [U0 - 2, U1 + 2], [V0 - 4, V1 + 3], 18, 8);
      // 물레방아: 앞쪽 오른편, 바큇살·물받이 판
      const c = [26, 13];
      const R = 10.5;
      m.rod([c[0], 1.5, c[1]], [c[0], 4.5, c[1]], R, (t) => (mod(t * 6, 1) < 0.5 ? '나무' : '짙은 나무'), {
        cap: (d, phi) => (d > R - 1.2 ? '짙은 나무' : d < 1.6 ? '짙은 나무' : mod(phi, TAU / 8) < 0.2 ? '나무' : null),
      });
      m.rod([c[0], 1, c[1]], [c[0], V0 + 1, c[1]], 0.6, '짙은 나무'); // 굴대가 집 안으로
      // 홈통: 뒤쪽 높은 데서 물을 끌어와 바퀴 위에 붓는다
      m.box(c[0] - 1, 40, 2, 4, R + c[1] + 0.5, R + c[1] + 2, (face) => (face === 'top' ? '삼청' : '나무'));
      for (const u of [33, 39]) m.box(u - 0.5, u + 0.5, 2.5, 3.5, 0, R + c[1] + 0.5, '짙은 나무'); // 홈통 다리
      m.panel([c[0] - 0.6, 2.2], [c[0] - 0.6, 3.8], R + c[1] - 2, R + c[1] + 0.5, () => '청'); // 떨어지는 물
      m.box(c[0] - 9, c[0] + 9, 0, 7, 0, 0.5, (face, a) => (mod(a, 3) < 1 ? '청' : '삼청')); // 물길
    },
  },
};
