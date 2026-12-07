// 한 채 건물 모형의 지붕 도구: 높이 지도 H(u, v)를 한 장의 면(sheet)으로 덮고,
// 처마 끝 서까래 띠와 합각을 붙인다. 기와지붕·초가지붕·모임지붕을 같은 방식으로 만든다.
import { mod } from './kit.js';

/** 높이 지도 지붕: 사각형 [u0,u1]×[v0,v1] 위 z = H(u, v). color(u, v, z) */
export function roofField(m, [u0, u1], [v0, v1], H, color) {
  m.sheet((s, t) => {
    const u = u0 + s * (u1 - u0);
    const v = v0 + t * (v1 - v0);
    return [u, v, H(u, v)];
  }, (s, t) => {
    const u = u0 + s * (u1 - u0);
    const v = v0 + t * (v1 - v0);
    return color(u, v, H(u, v));
  });
}

/** 처마 끝 띠(서까래 끝): 지붕 가장자리 네 변을 따라 높이 d만큼 아래로 내린 면. color(a) a = 변을 따라 0~1 */
export function eaveBand(m, [u0, u1], [v0, v1], H, d, color) {
  const band = (edge) => m.sheet(edge, (s) => color(s));
  const lu = u1 - u0;
  const lv = v1 - v0;
  band((s, t) => { const u = u0 + s * lu; return [u, v0, H(u, v0) - d + t * d]; });           // 앞 (−v)
  band((s, t) => { const u = u1 - s * lu; return [u, v1, H(u, v1) - d + t * d]; });           // 뒤 (+v)
  band((s, t) => { const v = v1 - s * lv; return [u0, v, H(u0, v) - d + t * d]; });           // 왼쪽 (−u)
  band((s, t) => { const v = v0 + s * lv; return [u1, v, H(u1, v) - d + t * d]; });           // 오른쪽 (+u)
}

/** 네 귀가 들린 처마: 귀에서 lift, 안쪽으로 reach만큼 가면 0 */
export function cornerLift([u0, u1], [v0, v1], lift, reach) {
  return (u, v) => {
    const a = Math.max(0, 1 - Math.min(u - u0, u1 - u) / reach);
    const b = Math.max(0, 1 - Math.min(v - v0, v1 - v) / reach);
    return lift * a * b;
  };
}

/** 맞배 높이: 앞뒤 처마 zEave에서 가운데 용마루 zRidge까지 곧게 */
export function gableHeight([v0, v1], zEave, zRidge) {
  const vc = (v0 + v1) / 2;
  const half = (v1 - v0) / 2;
  return (u, v) => zEave + (zRidge - zEave) * (1 - Math.abs(v - vc) / half);
}

/**
 * 팔작 높이: 맞배 위에, 양 끝 hipIn 안쪽은 옆으로도 처마가 내려온다(높이 hipTop까지).
 * 합각(세모 벽)은 u0 + hipIn, u1 − hipIn 자리에 따로 세운다(hapgak).
 */
export function paljakHeight([u0, u1], [v0, v1], zEave, zRidge, hipIn, hipTop) {
  const g = gableHeight([v0, v1], zEave, zRidge);
  const k = (hipTop - zEave) / hipIn;
  return (u, v) => {
    const d = Math.min(u - u0, u1 - u);
    return d < hipIn ? Math.min(g(u, v), zEave + d * k) : g(u, v);
  };
}

/** 합각 두 장: 팔작 지붕 양 끝 안쪽에 선 세모 벽 */
export function hapgak(m, [u0, u1], [v0, v1], zEave, zRidge, hipIn, hipTop) {
  const g = gableHeight([v0, v1], zEave, zRidge);
  const color = (v, z) => (z > g(0, v) - 1 ? '먹기와' : mod(v, 2.5) < 0.6 ? '짙은 나무' : '석간주');
  const tri = (u, sign) => m.sheet((s, t) => {
    const v = sign < 0 ? v1 - s * (v1 - v0) : v0 + s * (v1 - v0);
    const top = Math.max(hipTop, g(0, v));
    return [u, v, hipTop + t * (top - hipTop)];
  }, (s, t) => {
    const v = sign < 0 ? v1 - s * (v1 - v0) : v0 + s * (v1 - v0);
    const top = g(0, v);
    if (top <= hipTop) return null;
    return color(v, hipTop + t * (top - hipTop));
  });
  tri(u0 + hipIn, -1);
  tri(u1 - hipIn, 1);
}

/** 모임지붕(사모·원두막): 네 변에서 같은 기울기로 꼭대기까지 */
export function pyramidHeight([u0, u1], [v0, v1], zEave, zPeak) {
  const half = Math.min(u1 - u0, v1 - v0) / 2;
  return (u, v) => zEave + (zPeak - zEave) * Math.min(1, Math.min(u - u0, u1 - u, v - v0, v1 - v) / half);
}

/** 초가지붕: 둥글게 부푼 볏짚. 양 끝도 둥글게 내려온다 */
export function thatchHeight([u0, u1], [v0, v1], zEave, rise) {
  const uc = (u0 + u1) / 2;
  const vc = (v0 + v1) / 2;
  const hu = (u1 - u0) / 2;
  const hv = (v1 - v0) / 2;
  const r = Math.min(hu, hv);
  return (u, v) => {
    const a = Math.max(0, 1 - ((v - vc) / hv) ** 2);
    const e = Math.max(0, Math.abs(u - uc) - (hu - r)) / r;
    const b = Math.max(0, 1 - e * e);
    return zEave + rise * Math.sqrt(a * b);
  };
}

/** 기와 색: 수키와 골(u 방향 줄), 처마 끝 막새, 용마루 근처 진하게 */
export function tileColor({ v0, v1, zRidge, along = 'u' }) {
  return (u, v, z) => {
    const a = along === 'u' ? u : v;
    if (Math.min(v - v0, v1 - v) < 1.2) return mod(a, 3) < 1 ? '연회' : '진회';
    if (z > zRidge - 1.5) return '진회';
    return mod(a, 3) < 1 ? '진회' : '회';
  };
}

/** 볏짚 색: 결(줄)과 용마름 */
export function thatchColor(zTop) {
  return (u, v, z) => {
    if (z > zTop - 1.2) return '볏짚 그늘';
    if (mod(u * 0.8 + v * 0.3, 2) < 0.5) return '볏짚 그늘';
    return mod(z, 3) < 1.5 ? '마른 짚' : '볏짚';
  };
}
