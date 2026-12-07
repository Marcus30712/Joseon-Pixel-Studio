// 화면 계산: View = { zoom, ox, oy } (장치 픽셀, zoom은 정수 = 1도트당 화면 픽셀 수)
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 64;

const clampZoom = (z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(z)));

export function fitZoom(viewW, viewH, artW, artH, margin = 16) {
  return clampZoom(Math.floor(Math.min((viewW - 2 * margin) / artW, (viewH - 2 * margin) / artH)) || 1);
}

export function centerView(viewW, viewH, artW, artH, zoom) {
  return { zoom, ox: Math.round((viewW - artW * zoom) / 2), oy: Math.round((viewH - artH * zoom) / 2) };
}

export function screenToCanvas(view, sx, sy) {
  return { x: Math.floor((sx - view.ox) / view.zoom), y: Math.floor((sy - view.oy) / view.zoom) };
}

/** (sx, sy) 아래 그림판 점이 그대로 있도록 확대한다. */
export function zoomAt(view, newZoom, sx, sy) {
  const zoom = clampZoom(newZoom);
  const cx = (sx - view.ox) / view.zoom;
  const cy = (sy - view.oy) / view.zoom;
  return { zoom, ox: Math.round(sx - cx * zoom), oy: Math.round(sy - cy * zoom) };
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** 두 손가락: 거리 비율로 확대, 가운데 점 아래 그림판 좌표 유지(+ 이동). */
export function pinchUpdate(start, a, b) {
  const d0 = dist(start.a, start.b) || 1;
  const zoom = clampZoom(start.view.zoom * (dist(a, b) / d0));
  const m0 = mid(start.a, start.b);
  const m1 = mid(a, b);
  const cx = (m0.x - start.view.ox) / start.view.zoom;
  const cy = (m0.y - start.view.oy) / start.view.zoom;
  return { zoom, ox: Math.round(m1.x - cx * zoom), oy: Math.round(m1.y - cy * zoom) };
}

export function panBy(view, dx, dy) {
  return { zoom: view.zoom, ox: Math.round(view.ox + dx), oy: Math.round(view.oy + dy) };
}
