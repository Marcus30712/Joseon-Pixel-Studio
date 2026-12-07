// 가축 모형 (v0.9.0): 외양간 짐승·마당 짐승·우리 짐승.
// 좌표: u = 오른쪽 위, v = 왼쪽 위, z = 높이. 바닥 앞 모서리가 원점, 모든 점이 u·v·z ≥ 0.
// 아래 그리는 식은 머리가 +u 쪽인 옆모습으로 적고, facingViewer로 90° 돌려 머리가 −v 쪽
// (0번 장에서 오른쪽 아래, 캐릭터 시트 앞모습과 같은 쪽)을 보게 한다. 사람 키 32도트 기준.
import { TAU, mod } from './kit.js';

/** 머리가 +u인 모형을 머리가 −v가 되게 돌린다: (u, v) → (v, L − u). L = 원래 u의 최댓값보다 조금 크게.
 *  감싼 m에는 ellipsoid·rod만 있다 (다른 도구가 필요하면 여기에 더한다) */
function facingViewer(L, [cu, cv], draw) {
  return {
    center: [cv, L - cu],
    build(m, pose) {
      const T = ([u, v, z]) => [v, L - u, z];
      draw({
        ellipsoid: (u, v, z, ru, rv, rz, c) => m.ellipsoid(v, L - u, z, rv, ru, rz, typeof c === 'function' ? (nu, nv, nz) => c(-nv, nu, nz) : c),
        rod: (p0, p1, r, c, o) => m.rod(T(p0), T(p1), r, c, o),
      }, motion(pose));
    },
  };
}

/**
 * 자세: pose = { action: 'walk' | 'tail', t: 0~3 } (없으면 서 있는 모습 — 놓는 그림과 돌리기 GIF).
 * ph = 한 바퀴(4장) 안의 위상. sway(a) = 꼬리 흔들림: 꼬리 동작이면 ±a, 걸을 때는 조금, 서 있으면 0.
 */
function motion(pose) {
  const ph = pose ? (pose.t / 4) * TAU : 0;
  const walk = pose?.action === 'walk';
  const tail = pose?.action === 'tail';
  return { ph, walk, tail, sway: (a) => (tail ? a * Math.sin(ph) : walk ? a * 0.35 * Math.sin(ph) : 0) };
}

/** 배 쪽은 한 단계 어둡게: top 색과 belly 색 */
const furry = (topC, bellyC) => (nu, nv, nz) => (nz < -0.55 ? bellyC : topC);

/**
 * 네 다리: u 앞뒤 두 줄, v 좌우 두 줄. 발굽/발 색이 따로.
 * 걸을 때는 대각선 다리끼리(왼뒤·오른앞 / 오른뒤·왼앞) 번갈아 앞뒤로 내딛고, 앞으로 나가는 짝이 살짝 든다.
 */
function legs(m, [uBack, uFront], [vL, vR], top, r, color, foot, footH = 1, mo = motion(), stride = 1) {
  for (const u of [uBack, uFront]) for (const v of [vL, vR]) {
    const pair = (u === uBack) === (v === vL) ? 0 : 1;
    const phi = mo.ph + pair * Math.PI;
    const du = mo.walk ? stride * Math.sin(phi) : 0;
    const lift = mo.walk ? 0.3 * stride * Math.max(0, Math.cos(phi)) : 0;
    m.rod([u, v, top], [u + du, v, footH + lift], r, color);
    m.rod([u + du, v, footH + lift], [u + du, v, 0.05 + lift], r * 1.05, foot);
  }
}
/** 두 눈 (머리 가운데 cu,cv,cz에서 앞으로 du, 옆으로 ±dv) */
function eyes(m, cu, cv, cz, du, dv, color = '흑', r = 0.32) {
  for (const s of [-1, 1]) m.ellipsoid(cu + du, cv + s * dv, cz, r, r, r, color);
}
/** 소 (황소·송아지 공용): k = 크기 비율, horns = 뿔 */
function cattle(m, { k, cv, color, belly, horns }, mo) {
  const S = (x) => x * k;
  const body = furry(color, belly);
  m.ellipsoid(S(14.5), cv, S(13), S(8.5), S(3.6), S(4.4), body);
  legs(m, [S(9.5), S(19.5)], [cv - S(1.8), cv + S(1.8)], S(11), S(1), color, '짙은 나무', S(1.2), mo, S(1.6));
  m.rod([S(21), cv, S(14.5)], [S(24), cv, S(15.5)], S(2.1), color); // 목
  m.ellipsoid(S(25.3), cv, S(15.3), S(2.5), S(2), S(2.1), body); // 머리
  m.ellipsoid(S(27.4), cv, S(14.5), S(1), S(1.5), S(1.2), (nu, nv, nz) => (nz > 0.5 ? color : '마루')); // 주둥이
  m.ellipsoid(S(28.2), cv, S(14.3), S(0.3), S(0.9), S(0.5), '흑'); // 코
  eyes(m, S(26.3), cv, S(16.1), 0, S(1.55));
  for (const s of [-1, 1]) {
    m.rod([S(24.4), cv + s * S(1.7), S(16)], [S(24), cv + s * S(3.3), S(15.8)], S(0.45), color); // 귀
    if (horns) m.rod([S(25), cv + s * S(1.3), S(17.1)], [S(25.4), cv + s * S(2.9), S(18.8)], S(0.38), '회벽'); // 뿔
  }
  const tw = mo.sway(S(4.3)); // 꼬리 끝이 옆으로 (몸 뒤에서 옆으로 삐져나오게 크게)
  m.rod([S(6.3), cv, S(15)], [S(5.6), cv + tw, S(7.5)], S(0.4), color); // 꼬리
  m.ellipsoid(S(5.5), cv + tw, S(7), S(0.55), S(0.55), S(0.9), '짙은 나무');
}
/** 닭 한 마리: 수탉이면 큰 볏·검은 꽁지. 걸으면 두 발을 번갈아 딛고 고개가 앞뒤로, 꼬리 동작이면 고개를 까딱 */
function chicken(m, cu, cv, rooster, mo = motion(), phase = 0) {
  const body = rooster ? '석간주' : '흙벽';
  const k = rooster ? 1.15 : 1;
  const ph = mo.ph + phase;
  for (const s of [-1, 1]) {
    const phi = ph + (s > 0 ? Math.PI : 0);
    const du = mo.walk ? 0.6 * Math.sin(phi) : 0;
    const lift = mo.walk ? 0.45 * Math.max(0, Math.cos(phi)) : 0;
    m.rod([cu, cv + s * 0.55, 2.6 * k], [cu + 0.2 + du, cv + s * 0.55, 0.05 + lift], 0.22, '황'); // 다리
  }
  m.ellipsoid(cu, cv, 3.7 * k, 2.1 * k, 1.35 * k, 1.6 * k, furry(body, rooster ? '흑' : '밝은 나무'));
  const nod = mo.tail ? Math.max(0, Math.sin(ph)) : 0;
  const hu = cu + (mo.walk ? 0.45 * Math.cos(ph) : 0) + 0.6 * nod; // 머리 자리 옮김
  const hz = -1.3 * nod;
  m.ellipsoid(hu + 1.8 * k, cv, 5.7 * k + hz, 0.9 * k, 0.8 * k, 1.1 * k, rooster ? '장단' : body); // 머리
  m.ellipsoid(hu + 1.8 * k, cv, 7 * k + hz, (rooster ? 0.9 : 0.5) * k, 0.3, (rooster ? 0.7 : 0.35) * k, '적'); // 볏
  m.ellipsoid(hu + 2.4 * k, cv, 5 * k + hz, 0.3, 0.3, 0.45 * k, '적'); // 육수
  m.rod([hu + 2.6 * k, cv, 5.9 * k + hz], [hu + 3.4 * k, cv, 5.6 * k + hz], 0.25, '황'); // 부리
  eyes(m, hu + 2.1 * k, cv, 6 * k + hz, 0, 0.6 * k, '흑', 0.2);
  if (rooster) {
    for (const [du, dz, dv] of [[-3.2, 7.6, 0], [-3.6, 6.6, 0.4], [-3.4, 5.6, -0.4]]) {
      m.rod([cu - 1.6 * k, cv, 4.6 * k], [cu + du * k, cv + dv, dz * k], 0.45, (t) => (t > 0.6 ? '청' : '흑')); // 꽁지깃
    }
  } else {
    m.rod([cu - 1.6, cv, 4.2], [cu - 2.6, cv, 5.6], 0.5, body);
  }
}

/** 일어서 걷는 고양이 (고양이 걷기 동작 전용) */
function walkingCat(m, cv, stripe, mo) {
  m.ellipsoid(4.6, cv, 3.3, 2.6, 1.3, 1.4, stripe);
  legs(m, [3, 6.2], [cv - 0.7, cv + 0.7], 3, 0.4, '마루', '마른 짚', 0.4, mo, 0.7);
  m.ellipsoid(7, cv, 4.7, 1.2, 1.2, 1.1, stripe); // 머리
  m.ellipsoid(7.85, cv, 4.4, 0.35, 0.55, 0.35, '마른 짚'); // 주둥이
  eyes(m, 7.8, cv, 4.95, 0, 0.5, '양록', 0.22);
  for (const s of [-1, 1]) m.rod([6.8, cv + s * 0.6, 5.6], [6.7, cv + s * 0.8, 6.6], 0.3, '마루'); // 귀
  m.rod([2.2, cv, 3.8], [1.2, cv + mo.sway(1), 6.6], 0.4, '밝은 나무'); // 세운 꼬리
}

export const ANIMAL_MODELS = {
  // ── 외양간 짐승 ──
  hwangso: facingViewer(29, [16.5, 5], (m, mo) => { cattle(m, { k: 1, cv: 5, color: '밝은 나무', belly: '나무', horns: true }, mo); }),
  songaji: facingViewer(18.5, [11, 3.5], (m, mo) => { cattle(m, { k: 0.62, cv: 3.5, color: '마루', belly: '밝은 나무', horns: false }, mo); }),
  jorangmal: facingViewer(25.5, [14, 4], (m, mo) => {
      const cv = 4;
      const body = furry('짙은 나무', '나무');
      m.ellipsoid(13, cv, 12, 6.5, 2.7, 3.3, body);
      legs(m, [8.6, 17.4], [cv - 1.3, cv + 1.3], 10, 0.75, '짙은 나무', '흑', 1.2, mo, 1.5);
      m.rod([17.6, cv, 13.4], [21, cv, 17.6], 1.6, '짙은 나무'); // 목
      m.rod([21, cv, 18.2], [23.8, cv, 15.6], 1.15, '짙은 나무'); // 머리
      m.ellipsoid(23.9, cv, 15.4, 0.9, 1, 0.9, '나무'); // 주둥이
      eyes(m, 21.9, cv, 17.6, 0, 1.05);
      for (const s of [-1, 1]) m.rod([20.6, cv + s * 0.7, 18.8], [20.4, cv + s * 0.9, 20.2], 0.35, '짙은 나무'); // 귀
      m.rod([17.4, cv, 15.2], [20.6, cv, 19.3], 0.7, '흑'); // 갈기
      m.rod([6.7, cv, 13.4], [5.6, cv + mo.sway(3.2), 6.5], 0.75, (t) => (t > 0.3 ? '흑' : '짙은 나무')); // 꼬리
  }),

  // ── 마당 짐승 ──
  dak: facingViewer(14.5, [7, 5], (m, mo) => {
      chicken(m, 4.6, 3, true, mo);
      chicken(m, 10.5, 7.5, false, mo, Math.PI);
  }),
  // 걸으면 한 마리씩 콩콩 뛰고, 꼬리 동작이면 고개 숙여 모이를 쫀다 (병아리마다 박자가 다르다)
  byeongari: facingViewer(8, [4.5, 4], (m, mo) => {
      const chicks = [[1.5, 1.5, 0.4], [4.2, 1.2, 1.2], [3, 4.2, -0.6], [6.4, 3.6, 2.2], [5.4, 6.2, 0.9]];
      chicks.forEach(([u, v, a], i) => {
        const beat = Math.max(0, Math.sin(mo.ph + i * 1.3));
        const hop = mo.walk ? 0.6 * beat : 0;
        const peck = mo.tail ? beat : 0;
        m.ellipsoid(u, v, 1.05 + hop, 1, 0.75, 0.8, '황');
        const hu = u + Math.cos(a) * (0.9 + 0.3 * peck);
        const hv = v + Math.sin(a) * (0.9 + 0.3 * peck);
        const hz = 1.95 + hop - 0.8 * peck;
        m.ellipsoid(hu, hv, hz, 0.55, 0.55, 0.55, '황');
        m.rod([hu + Math.cos(a) * 0.45, hv + Math.sin(a) * 0.45, hz - 0.05], [hu + Math.cos(a) * 0.95, hv + Math.sin(a) * 0.95, hz - 0.1], 0.15, '장단');
        m.ellipsoid(hu + Math.cos(a) * 0.3 - Math.sin(a) * 0.3, hv + Math.sin(a) * 0.3 + Math.cos(a) * 0.3, hz + 0.15, 0.12, 0.12, 0.12, '흑');
      });
  }),
  nureongi: facingViewer(17.5, [10, 3.5], (m, mo) => {
      const cv = 3.5;
      const body = furry('마루', '밝은 나무');
      m.ellipsoid(9, cv, 7, 4.6, 1.9, 2.2, body);
      legs(m, [5.8, 12.2], [cv - 1.1, cv + 1.1], 6, 0.65, '마루', '밝은 나무', 0.8, mo, 0.9);
      m.rod([12.6, cv, 8], [13.8, cv, 9.6], 1.2, '마루'); // 목
      m.ellipsoid(14.2, cv, 9.9, 1.6, 1.4, 1.4, body); // 머리
      m.rod([15.4, cv, 9.4], [16.7, cv, 9.1], 0.7, '마루'); // 주둥이
      m.ellipsoid(16.9, cv, 9.15, 0.35, 0.4, 0.35, '흑'); // 코
      eyes(m, 15.1, cv, 10.4, 0, 0.75, '흑', 0.22);
      for (const s of [-1, 1]) m.rod([13.8, cv + s * 0.8, 11], [13.6, cv + s * 0.9, 12.4], 0.35, '마루'); // 쫑긋한 귀
      const tw = mo.sway(2.4); // 꼬리를 좌우로 흔든다
      m.rod([4.6, cv, 8], [3.8, cv + tw * 0.6, 10.2], 0.5, '마루'); // 말아 올린 꼬리
      m.rod([3.8, cv + tw * 0.6, 10.2], [4.9, cv + tw, 11], 0.45, '마루');
  }),
  goyangi: facingViewer(8.5, [5, 4], (m, mo) => {
      const cv = 4;
      const stripe = (nu, nv, nz) => (mod(nz * 3 + nu, 1) < 0.3 ? '밝은 나무' : '마루');
      if (mo.walk) { walkingCat(m, cv, stripe, mo); return; }
      // 앉은 치즈 고양이: 몸에 줄무늬, 꼬리로 앞발을 감쌌다 (꼬리 동작이면 꼬리 끝만 들썩)
      m.ellipsoid(5, cv, 2.8, 2.1, 1.8, 2.6, stripe);
      for (const s of [-1, 1]) m.rod([6.6, cv + s * 0.7, 3], [6.8, cv + s * 0.7, 0.3], 0.45, '마루'); // 앞발
      m.ellipsoid(6, cv, 6.2, 1.5, 1.5, 1.35, stripe); // 머리
      m.ellipsoid(7.3, cv, 5.9, 0.5, 0.7, 0.45, '마른 짚'); // 주둥이
      eyes(m, 7.2, cv, 6.5, 0, 0.6, '양록', 0.25);
      for (const s of [-1, 1]) m.rod([5.8, cv + s * 0.8, 7.2], [5.7, cv + s * 1, 8.4], 0.35, '마루'); // 귀
      m.rod([3.2, cv + 1.2, 0.5], [5.5, cv + 1.9, 0.5], 0.45, '밝은 나무'); // 꼬리
      const flick = mo.tail ? Math.sin(mo.ph) : 0;
      m.rod([5.5, cv + 1.9, 0.5], [7.3, cv + 1.2 + 0.5 * flick, 0.6 + 1.2 * Math.max(0, flick)], 0.42, '마루');
  }),

  // ── 우리 짐승 ──
  heukdwaeji: facingViewer(18, [9.5, 4], (m, mo) => {
      const cv = 4;
      const body = furry('먹기와', '흑');
      m.ellipsoid(9, cv, 5.8, 5.6, 2.8, 3, body);
      legs(m, [5.5, 12.5], [cv - 1.4, cv + 1.4], 4, 0.85, '흑', '먹기와', 0.7, mo, 0.8);
      m.ellipsoid(14.6, cv, 6.2, 1.9, 1.9, 1.9, body); // 머리
      m.rod([16, cv, 5.8], [17.2, cv, 5.6], 1, '먹기와', { cap: (d) => (d < 0.6 ? '살빛 그늘' : '먹기와') }); // 코
      eyes(m, 15.6, cv, 6.9, 0, 1, '연회', 0.2);
      for (const s of [-1, 1]) m.ellipsoid(14.3, cv + s * 1.3, 7.9, 0.8, 0.5, 0.6, '흑'); // 처진 귀
      m.rod([3.4, cv, 6.6], [2.8, cv + mo.sway(2.8), 7.6], 0.3, '흑'); // 꼬리
  }),
  heukyeomso: facingViewer(15.5, [8.5, 3.5], (m, mo) => {
      const cv = 3.5;
      const body = furry('먹기와', '흑');
      m.ellipsoid(8, cv, 8, 4.3, 1.8, 2.3, body);
      legs(m, [5, 11], [cv - 1, cv + 1], 6.5, 0.55, '흑', '먹기와', 0.7, mo, 0.9);
      m.rod([11.4, cv, 9], [12.6, cv, 11.4], 1, '먹기와'); // 목
      m.rod([12.6, cv, 12], [14.4, cv, 10.6], 0.85, '먹기와'); // 머리
      eyes(m, 13.2, cv, 12, 0, 0.7, '석황', 0.22);
      m.rod([13.6, cv, 10.4], [13.4, cv, 8.9], 0.35, '흑'); // 수염
      for (const s of [-1, 1]) {
        m.rod([12.6, cv + s * 0.5, 12.8], [11.4, cv + s * 0.8, 14.2], 0.3, '회'); // 뒤로 휜 뿔
        m.rod([11.4, cv + s * 0.8, 14.2], [10.6, cv + s * 1, 13.8], 0.25, '회');
        m.rod([12.4, cv + s * 0.8, 12], [12.2, cv + s * 1.9, 11.6], 0.3, '흑'); // 귀
      }
      m.rod([3.9, cv, 9], [3.4, cv + mo.sway(2.8), 10.4], 0.35, '흑'); // 꼬리
  }),
  // 걸으면 뒤뚱뒤뚱(몸이 좌우로) 두 발을 번갈아 딛고, 꼬리 동작이면 꽁지를 흔든다
  geowi: facingViewer(12.5, [6.5, 3.5], (m, mo) => {
      const cv = 3.5;
      for (const s of [-1, 1]) {
        const phi = mo.ph + (s > 0 ? Math.PI : 0);
        const du = mo.walk ? 0.7 * Math.sin(phi) : 0;
        const lift = mo.walk ? 0.5 * Math.max(0, Math.cos(phi)) : 0;
        m.rod([6, cv + s * 0.6, 2.3], [6.2 + du, cv + s * 0.6, 0.3 + lift], 0.25, '장단'); // 다리
        m.ellipsoid(6.5 + du, cv + s * 0.6, 0.2 + lift, 0.6, 0.4, 0.2, '장단'); // 물갈퀴
      }
      const roll = mo.walk ? 0.4 * Math.sin(mo.ph) : 0;
      m.ellipsoid(6, cv + roll, 4, 3, 2, 2.1, furry('회벽', '회벽 그늘'));
      m.rod([3.2, cv + roll, 4.4], [2.2, cv + roll + mo.sway(1.2), 5.4], 0.6, '회벽'); // 꽁지
      m.rod([8.3, cv + roll, 5], [9.2, cv, 9.1], 0.6, '회벽'); // 긴 목
      m.ellipsoid(9.7, cv, 9.4, 1, 0.7, 0.75, '회벽'); // 머리
      m.ellipsoid(10.4, cv, 10, 0.4, 0.3, 0.4, '장단'); // 혹
      m.rod([10.6, cv, 9.4], [11.7, cv, 9.1], 0.3, '장단'); // 부리
      eyes(m, 10, cv, 9.7, 0, 0.55, '흑', 0.18);
  }),
};
