// 픽셀 버퍼 → 캔버스 (보간 없음)
export function rasterToImageData(raster, image) {
  const out = new Uint32Array(image.data.buffer);
  const src = raster.data;
  for (let i = 0; i < src.length; i++) {
    const v = src[i];
    out[i] = v ? (0xFF000000 | ((v & 0xFF) << 16) | (v & 0xFF00) | ((v >>> 16) & 0xFF)) >>> 0 : 0;
  }
  return image;
}

export function rasterToCanvas(raster) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, raster.w);
  c.height = Math.max(1, raster.h);
  if (raster.w && raster.h) {
    const g = c.getContext('2d');
    g.putImageData(rasterToImageData(raster, g.createImageData(raster.w, raster.h)), 0, 0);
  }
  return c;
}

/** size×size 안에 맞춰 그린 캔버스 (정수 배율 우선) */
export function fitRasterCanvas(raster, size, target = null) {
  const c = target || document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  g.clearRect(0, 0, size, size);
  if (!raster.w || !raster.h) return c;
  const s = Math.min(size / raster.w, size / raster.h);
  const scale = s >= 1 ? Math.floor(s) : s;
  const w = raster.w * scale;
  const hh = raster.h * scale;
  g.imageSmoothingEnabled = false;
  g.drawImage(rasterToCanvas(raster), Math.floor((size - w) / 2), Math.floor((size - hh) / 2), w, hh);
  return c;
}
