// 합성 캐시: 선택 층 아래·위를 따로 합성해 두고, 그리는 동안에는 선택 층만 다시 찍는다.
import { createRaster, stampRaster } from './raster.js';

function signature(p) {
  const parts = [p.width, p.height, p.activeLayerId];
  for (const l of p.layers) {
    parts.push(l.id, l.visible ? 1 : 0);
    if (l.id !== p.activeLayerId) parts.push(l.x, l.y);
  }
  return parts.join('|');
}

export function createCompositor() {
  let sig = null;
  let rasters = [];
  let below = null;
  let above = null;
  let dirtyAll = true;
  let activeId = null;
  const stats = { fullBuilds: 0 };

  function rebuild(p) {
    below = createRaster(p.width, p.height);
    above = createRaster(p.width, p.height);
    let seenActive = false;
    for (const l of p.layers) {
      if (l.id === p.activeLayerId) { seenActive = true; continue; }
      if (!l.visible) continue;
      stampRaster(seenActive ? above : below, l.raster, l.x, l.y);
    }
    sig = signature(p);
    activeId = p.activeLayerId;
    rasters = p.layers.map((l) => (l.id === p.activeLayerId ? null : l.raster));
    dirtyAll = false;
    stats.fullBuilds++;
  }

  function stale(p) {
    if (dirtyAll || sig !== signature(p) || rasters.length !== p.layers.length) return true;
    return p.layers.some((l, i) => l.id !== p.activeLayerId && rasters[i] !== l.raster);
  }

  return {
    stats,
    composite(p) {
      if (stale(p)) rebuild(p);
      const out = { w: below.w, h: below.h, data: below.data.slice() };
      const active = p.layers.find((l) => l.id === p.activeLayerId);
      if (active && active.visible) stampRaster(out, active.raster, active.x, active.y);
      stampRaster(out, above, 0, 0);
      return out;
    },
    invalidate(scope) {
      if (scope === 'all') { dirtyAll = true; return; }
      // 선택 층은 매번 다시 찍으므로, 다른 층이 바뀐 경우만 전체를 다시 만든다.
      if (scope && scope.layerId !== activeId) dirtyAll = true;
    },
  };
}
