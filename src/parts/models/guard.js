// 마을 지킴이 묶음 모형: 장승 한 쌍, 솟대, 서낭당 돌탑, 장독대.
// 좌표: u = 오른쪽 위, v = 왼쪽 위, z = 높이. 바닥 앞 모서리가 원점, 모든 점이 u·v·z ≥ 0.
import { TAU, mod, hash, jarProfile } from './kit.js';

/** phi와 보는 쪽(5π/4, 0번 장에서 정면) 사이 각도 (−π~π) */
const facing = (phi, to = (5 * Math.PI) / 4) => mod(phi - to + Math.PI, TAU) - Math.PI;

/** 장승 하나: 몸통에 새긴 세로 글씨, 부릅뜬 눈·주먹코·이빨. general = 천하대장군(관모·수염) */
function jangseung(m, cu, cv, general) {
  const top = general ? 34 : 33;
  const r = (z) => (z < 23 ? 2.3 : 2.8);
  m.lathe(cu, cv, 0, top, r, (phi, z) => {
    const d = facing(phi);
    const sx = Math.SQRT2 * r(z) * Math.sin(d); // 0번 장 화면에서 가운데로부터 가로 거리
    const front = Math.abs(d) < Math.PI / 2;
    const ax = Math.abs(sx);
    if (z < 23) {
      // 세로 글씨 다섯 자 (天下大將軍 / 地下女將軍): 한 자 = 가로획 두 줄과 세로획
      const k = z - 2.5;
      if (front && k > 0 && k < 19 && ax < 1.6) {
        const row = mod(k, 3.8);
        if (row < 0.9 || (row > 1.6 && row < 2.5) || (ax < 0.5 && row < 2.9)) return '흑';
      }
      return front && Math.abs(sx - 2.2) < 0.35 ? '나무' : '밝은 나무'; // 나뭇결 금 하나
    }
    const fz = z - 23; // 얼굴 (0~10, 위로)
    if (!front) return '밝은 나무';
    if (fz >= 8 && fz < 9 && ax > 0.6 && ax < 3.4) return '흑'; // 눈썹
    if (fz >= 6 && fz < 8 && ax > 0.8 && ax < 3.2) return ax > 1.5 && ax < 2.6 ? '흑' : '백'; // 부릅뜬 눈
    if (fz >= 4 && fz < 6 && ax < 1.1) return fz < 4.75 && ax > 0.4 ? '짙은 나무' : '마루'; // 주먹코·콧구멍
    if (fz >= 2.25 && fz < 3.25 && ax < 2.6) return '백'; // 이빨
    if (fz >= 1.5 && fz < 2.25 && ax < 2.6) return '적'; // 입
    if (!general && fz >= 3.25 && fz < 4.75 && ax > 2.2) return '적'; // 볼연지
    if (general && fz < 1.5 && ax < 2.8) return '흑'; // 수염
    return '밝은 나무';
  });
  if (general) {
    m.lathe(cu, cv, top, top + 4.5, () => 2.4, '흑'); // 관모
    m.disc(cu, cv, top + 4.5, 2.4, '흑');
    m.disc(cu, cv, top, 3.3, '흑', { r0: 2.4 }); // 관모 챙
  } else {
    m.ellipsoid(cu, cv, top, 2.8, 2.8, 2.2, (nu, nv, nz) => (nz > 0.1 ? '흑' : null)); // 쪽진 머리
  }
}

/** 솟대 새 한 마리 (머리가 u쪽) */
function bird(m, cu, cv, cz) {
  m.ellipsoid(cu, cv, cz, 3, 1.3, 1.3, '밝은 나무');
  m.rod([cu + 2.2, cv, cz + 0.4], [cu + 3.2, cv, cz + 2.6], 0.6, '밝은 나무'); // 목
  m.ellipsoid(cu + 3.5, cv, cz + 3, 1.1, 0.8, 0.9, '밝은 나무');
  m.rod([cu + 4.4, cv, cz + 3], [cu + 5.8, cv, cz + 2.7], 0.35, '짙은 나무'); // 부리
  m.rod([cu - 2.4, cv, cz + 0.2], [cu - 4, cv, cz + 1.2], 0.45, '나무'); // 꽁지
}

/** 돌무늬: 줄마다 어긋난 돌 틈 */
const stones = (a, z, rowH = 2.2, w = 3.2) => {
  const row = Math.floor(z / rowH);
  if (mod(z, rowH) < 0.4) return '짙은 돌';
  const k = a / w + row * 0.5;
  if (mod(k, 1) < 0.12) return '짙은 돌';
  return hash(k, row) % 3 === 0 ? '돌 그늘' : '화강암';
};

export const GUARD_MODELS = {
  jangseung: {
    center: [9.2, 3.5],
    build(m) {
      jangseung(m, 3.2, 3.5, true);
      jangseung(m, 15.2, 3.5, false);
    },
  },
  sotdae: {
    center: [4, 4],
    build(m) {
      m.lathe(4, 4, 0, 2.5, (z) => 3.6 - z * 0.9, (phi, z) => stones(phi * 3.6, z, 1.25, 2.4)); // 받침 돌
      m.rod([4, 4, 0], [4, 4, 38], 0.6, '나무');
      bird(m, 4.4, 4, 39);
    },
  },
  doltap: {
    center: [9, 9],
    build(m) {
      const c = 9;
      const H = 14;
      const r = (z) => 8.5 * (1 - z / (H + 3)) + 0.4 * Math.sin(z * 2.3);
      m.lathe(c, c, 0, H, r, (phi, z) => stones(phi * r(z), z));
      m.ellipsoid(c, c, H + 0.6, 2.2, 1.8, 1.4, '화강암'); // 맨 위 돌
      // 금줄: 볏짚 새끼에 흰 한지 조각, 오색 천
      const ropeZ = 6;
      const rr = r(ropeZ) + 0.35;
      m.lathe(c, c, ropeZ, ropeZ + 0.75, () => rr, (phi) => (mod(phi * 8, 1) < 0.5 ? '볏짚' : '볏짚 그늘'));
      m.lathe(c, c, ropeZ - 2.25, ropeZ, (z) => r(z) + 0.3, (phi) => {
        const k = mod(phi / TAU * 14, 1);
        if (k > 0.22) return null;
        const i = Math.floor(phi / TAU * 14);
        return i % 4 === 1 ? '적' : i % 4 === 3 ? '청' : '백';
      });
    },
  },
  jangdokdae: {
    center: [13.5, 7],
    build(m) {
      const [U, V, Z] = [27, 14, 3];
      m.box(0, U, 0, V, 0, Z, (face, a, b) => {
        if (face === 'top') return mod(a, 4.5) < 0.3 || mod(b, 4.5) < 0.3 ? '돌 그늘' : '화강암';
        return stones(a, b, 1.5, 3);
      });
      const jar = (cu, cv, d) => {
        const prof = jarProfile(d);
        m.lathe(cu, cv, Z, Z + d.h, (z) => prof(z - Z), (phi, z) => {
          const g = Math.abs(facing(phi, 5.1)); // 빛을 받는 쪽 윤기
          if (z - Z >= d.h - 1.25) return '나무';
          if (g < 0.35 && z - Z > d.zMax - 1 && z - Z < d.zMax + 1) return '밝은 나무';
          return '나무';
        });
        m.lathe(cu, cv, Z + d.h - 0.25, Z + d.h + 0.5, () => d.rNeck + 0.5, '짙은 나무'); // 뚜껑 테
        m.ellipsoid(cu, cv, Z + d.h + 0.5, d.rNeck + 0.5, d.rNeck + 0.5, 1.1, (nu, nv, nz) => (nz > 0 ? '나무' : null)); // 뚜껑
        m.disc(cu, cv, Z + d.h + 1.6, 0.6, '짙은 나무'); // 꼭지
      };
      const big = { r0: 1.8, rMax: 4, zMax: 4.5, rNeck: 2.2, h: 9 };
      const small = { r0: 1.2, rMax: 2.7, zMax: 3, rNeck: 1.5, h: 6 };
      for (const u of [5, 13.5, 22]) jar(u, 9.5, { ...big, h: u === 13.5 ? 10 : 9, zMax: u === 13.5 ? 5 : 4.5 });
      for (const u of [9.2, 18]) jar(u, 3.8, small);
    },
  },
};
