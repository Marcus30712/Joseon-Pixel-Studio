// PNG로 내보내기 전 계산: 배율 확대 RGBA, 파일 이름
import { pxToRgba } from './color.js';

export function scaleToRgba(raster, scale) {
  const width = raster.w * scale;
  const height = raster.h * scale;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < raster.h; y++) {
    for (let x = 0; x < raster.w; x++) {
      const px = raster.data[y * raster.w + x];
      if (!px) continue;
      const [r, g, b, a] = pxToRgba(px);
      for (let sy = 0; sy < scale; sy++) {
        let i = ((y * scale + sy) * width + x * scale) * 4;
        for (let sx = 0; sx < scale; sx++, i += 4) {
          data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = a;
        }
      }
    }
  }
  return { width, height, data };
}

export function exportFileName(name, w, h, scale) {
  const safe = String(name ?? '').replace(/[^\p{L}\p{N}_-]/gu, '_') || '작품';
  return `${safe}-${w}x${h}-${scale}x.png`;
}
