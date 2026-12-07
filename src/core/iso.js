// 직선 도구의 쿼터뷰 자석: 가로, 세로, ±2:1 방향에 가까우면 그 방향에 붙인다.

const DIRS = [
  { ux: 1, uy: 0 }, // 가로
  { ux: 0, uy: 1 }, // 세로
  { ux: 2, uy: 1 }, // 2:1 (부호는 끌기 방향에 맞춤)
];

export function snapIsoEnd(x0, y0, x1, y1, tolDeg = 8) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  if (dx === 0 && dy === 0) return [x1, y1];
  const sx = dx < 0 ? -1 : 1;
  const sy = dy < 0 ? -1 : 1;
  const angle = Math.atan2(Math.abs(dy), Math.abs(dx)); // 0 ~ 90°
  let best = null;
  let bestDiff = Infinity;
  for (const d of DIRS) {
    const diff = Math.abs(angle - Math.atan2(d.uy, d.ux));
    if (diff < bestDiff) { bestDiff = diff; best = d; }
  }
  if (bestDiff * 180 / Math.PI > tolDeg) return [x1, y1];
  if (best.uy === 0) return [x1, y0];
  if (best.ux === 0) return [x0, y1];
  const k = Math.round((dx * 2 * sx + dy * sy) / 5);
  return [x0 + 2 * k * sx, y0 + k * sy];
}
