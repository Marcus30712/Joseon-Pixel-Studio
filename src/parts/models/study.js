// 선비 방 묶음 모형: 서안과 책, 문갑, 병풍, 등잔.
// 좌표: u = 오른쪽 위, v = 왼쪽 위, z = 높이. 바닥 앞 모서리가 원점, 모든 점이 u·v·z ≥ 0.
import { mod } from './kit.js';

export const STUDY_MODELS = {
  seoan: {
    center: [9.5, 4.5],
    build(m) {
      const [U, V, Z] = [19, 9, 9];
      // 다리판 둘과 위판, 위판 양 끝이 두루마리처럼 말려 올라간다
      for (const u of [1.5, 16.5]) m.box(u, u + 1, 1, V - 1, 0, Z, (face, a, b) => (b < 1 ? '짙은 나무' : '나무'));
      m.box(0, U, 0, V, Z, Z + 1, (face, a, b) => (face === 'top' ? (mod(b, 3) < 0.35 ? '나무' : '밝은 나무') : '나무'));
      for (const u of [0.6, U - 0.6]) m.rod([u, 0.2, Z + 1.3], [u, V - 0.2, Z + 1.3], 0.65, '나무');
      // 책 세 권 (누런 표지, 붉은 실 매기)
      const books = [[10.5, 16, 1.6, 6.6], [10.8, 16.2, 1.9, 6.9], [10.3, 15.8, 1.5, 6.5]];
      books.forEach(([u0, u1, v0, v1], i) => {
        const z0 = Z + 1 + i * 0.9;
        m.box(u0, u1, v0, v1, z0, z0 + 0.9, (face, a, b) => {
          if (face === 'u0') return mod(a, 1.6) < 0.4 ? '적' : '흙벽';
          if (face === 'top') return '흙벽';
          return b - z0 < 0.25 ? '흙벽' : '한지';
        });
      });
      // 벼루와 붓
      m.box(3, 7, 2.2, 5.8, Z + 1, Z + 1.8, (face, a, b) => (face === 'top' ? (a > 5.6 ? '삼청' : '먹기와') : '흑'));
      m.rod([7.8, 6.8, Z + 1.4], [10.2, 3.4, Z + 1.4], 0.3, '밝은 나무');
      m.rod([7.5, 7.2, Z + 1.4], [7.8, 6.8, Z + 1.4], 0.35, '흑');
    },
  },
  mungap: {
    center: [14, 4.5],
    build(m) {
      const [U, V] = [28, 8];
      for (const [u, v] of [[0.5, 0.5], [U - 2, 0.5], [0.5, V - 2], [U - 2, V - 2]]) m.box(u, u + 1.5, v, v + 1.5, 0, 1.5, '짙은 나무');
      m.box(0, U, 0, V, 1.5, 13, (face, a, b) => {
        if (face === 'top') return mod(b + Math.sin(a * 0.7) * 0.5, 2) < 0.3 ? '나무' : '밝은 나무';
        const z = b - 1.5;
        const edge = z < 0.75 || z > 10.75;
        if (face !== 'v0') return edge || mod(a, 3.75) < 0.5 ? '짙은 나무' : '나무';
        // 앞면: 네 칸, 칸마다 문짝과 놋쇠 고리
        const k = mod(a, 7);
        if (edge || k < 0.6) return '짙은 나무';
        if (z > 5.25 && z < 6.25) return '짙은 나무'; // 가운데 띠
        if (Math.abs(k - 3.8) < 0.6 && ((z > 2.5 && z < 3.5) || (z > 8 && z < 9))) return '황'; // 고리
        if (Math.abs(k - 0.9) < 0.45 && (Math.abs(z - 1.6) < 0.5 || Math.abs(z - 4.2) < 0.5 || Math.abs(z - 7.3) < 0.5 || Math.abs(z - 9.9) < 0.5)) return '석황'; // 경첩
        return mod(a * 1.3 + z * 0.2, 2.2) < 0.25 ? '나무' : '밝은 나무';
      });
      // 위에 올린 백자 항아리 (청화 무늬)
      const c = [22.5, 4];
      m.lathe(c[0], c[1], 13, 18, (z) => 1.4 + 1.4 * Math.sin(((z - 13) / 5) * Math.PI), (phi, z) => (z > 15 && z < 15.8 && mod(phi * 3, 1) < 0.5 ? '청' : '백'));
      m.disc(c[0], c[1], 18, 1.4, '백');
    },
  },
  byeongpung: {
    center: [9.7, 10.6],
    build(m) {
      // 여섯 폭이 0번 장 화면 가로로 늘어서 지그재그로 접혀 선다. 앞면은 모란 그림, 뒷면은 쪽빛 비단
      const k = Math.SQRT1_2;
      const pts = [0, 1, 2, 3, 4, 5, 6].map((i) => {
        const s = i * 4.33;
        const d = (i % 2) * 2.5;
        return [0.5 + (s + d) * k, 18.9 + (-s + d) * k];
      });
      const H = 24;
      for (let i = 0; i < 6; i++) {
        const seed = i * 1.7;
        m.panel(pts[i], pts[i + 1], 1, H, (side, a, z) => {
          if (z < 2.2 || z > H - 1 || a < 0.45 || a > 4.6) return '짙은 나무'; // 틀
          if (side === 'b') return z < 3.5 || z > H - 2.5 ? '석간주' : '청';
          if (z < 3.5 || z > H - 2.5) return '석간주'; // 위아래 띠
          const fx = a - 2.5;
          const fz = z - (11 + mod(seed * 3, 5));
          if (fx * fx + fz * fz < 1.6) return i % 2 ? '적' : '장단'; // 꽃
          if (Math.abs(fx + 0.6) < 0.35 && fz < -1 && fz > -7) return '하엽'; // 줄기
          if ((fx + 1.2) ** 2 + (fz + 2.6) ** 2 < 0.7 || (fx - 0.6) ** 2 + (fz + 4.2) ** 2 < 0.7) return '양록'; // 잎
          if (z < 5.5 && mod(a * 2 + i, 3) < 1) return '회벽 그늘'; // 바위
          return '한지';
        });
      }
      for (const [u, v] of [pts[0], pts[6]]) m.box(u - 0.5, u + 0.5, v - 0.4, v + 0.6, 0, 1, '짙은 나무'); // 발
    },
  },
  deungjan: {
    center: [3.5, 3.5],
    build(m) {
      const c = 3.5;
      m.lathe(c, c, 0, 1.2, (z) => 3.2 - z * 0.6, '나무'); // 받침
      m.disc(c, c, 1.2, 2.5, '밝은 나무');
      m.rod([c, c, 1.2], [c, c, 17], 0.5, '짙은 나무'); // 기둥
      m.disc(c, c, 8, 1.8, '나무'); // 재떨이 판
      m.lathe(c, c, 7.5, 8, () => 1.8, '나무');
      // 등잔: 기름 접시와 심지 불꽃
      m.lathe(c, c, 17, 18, (z) => 1.1 + (z - 17) * 0.8, '백');
      m.disc(c, c, 18, 1.9, (d) => (d > 1.3 ? '백' : '석황'));
      m.rod([c + 0.4, c, 18], [c + 0.6, c, 18.6], 0.2, '흑');
      m.ellipsoid(c + 0.6, c, 19.6, 0.7, 0.7, 1.3, (nu, nv, nz) => (nz > 0.4 ? '황' : '장단'));
    },
  },
};
