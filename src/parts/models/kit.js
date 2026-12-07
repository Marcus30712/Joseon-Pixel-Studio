// 턴테이블 모형 공용 도구: 각도·나머지·흩뿌림·항아리 옆모습.
export const TAU = Math.PI * 2;
export const mod = (a, n) => ((a % n) + n) % n;
/** 좌표 두 개로 0~96 사이의 고정된 '흩뿌림' 값 (돌 무늬 등) */
export const hash = (a, b = 0) => mod(Math.floor(a) * 73 + Math.floor(b) * 151 + 17, 97);

/** 항아리 옆모습: 바닥 r0 → 배 rMax(zMax 높이) → 목 rNeck, 키 h */
export function jarProfile({ r0, rMax, zMax, rNeck, h }) {
  return (z) => {
    if (z < zMax) return r0 + (rMax - r0) * Math.sin((z / zMax) * (Math.PI / 2));
    if (z < h - 1) return rNeck + (rMax - rNeck) * Math.cos(((z - zMax) / (h - 1 - zMax)) * (Math.PI / 2));
    return rNeck + 0.6;
  };
}
