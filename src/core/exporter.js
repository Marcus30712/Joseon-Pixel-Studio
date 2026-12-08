// PNG로 내보내기 전 계산: 배율 확대 RGBA, 파일 이름
import { pxToRgba } from './color.js';
import { createRaster, flipRasterX } from './raster.js';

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

/** 정수 배 확대 (보간 없음). 도트 값 그대로 */
export function scaleRaster(raster, scale) {
  const w = raster.w * scale;
  const h = raster.h * scale;
  const data = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) {
    const sy = Math.floor(y / scale) * raster.w;
    for (let x = 0; x < w; x++) data[y * w + x] = raster.data[sy + Math.floor(x / scale)];
  }
  return { w, h, data };
}

/** 캐릭터 시트 그림을 칸별로 잘라 배율만큼 키운다 */
export function sheetFrames(project, raster, scale) {
  const { frameW, frameH, frames } = project.sheet;
  const out = [];
  for (let i = 0; i < frames; i++) {
    const cell = { w: frameW, h: frameH, data: new Uint32Array(frameW * frameH) };
    for (let y = 0; y < frameH && y < raster.h; y++) {
      for (let x = 0; x < frameW; x++) {
        const sx = i * frameW + x;
        if (sx < raster.w) cell.data[y * frameW + x] = raster.data[y * raster.w + sx];
      }
    }
    out.push(scaleRaster(cell, scale));
  }
  return out;
}

/** 1초 8장 = 칸마다 12.5/100초 → 12와 13을 번갈아 */
export function walkGifDelays(n) {
  return Array.from({ length: n }, (_, i) => (i % 2 ? 13 : 12));
}

export function gifFileName(name, frameW, frameH, scale) {
  const safe = String(name ?? '').replace(/[^\p{L}\p{N}_-]/gu, '_') || '작품';
  return `${safe}-anim-${frameW}x${frameH}-${scale}x.gif`;
}

export function turnGifFileName(name, frameW, frameH, scale) {
  const safe = String(name ?? '').replace(/[^\p{L}\p{N}_-]/gu, '_') || '물건';
  return `${safe}-turn-${frameW}x${frameH}-${scale}x.gif`;
}

/** 가축 움직임 파일 이름: 이름-동작-칸크기-배율.gif / .png (PNG는 가로 띠) */
export function motionFileName(name, action, frameW, frameH, scale, ext) {
  const safe = String(name ?? '').replace(/[^\p{L}\p{N}_-]/gu, '_') || '가축';
  return `${safe}-${action}-${frameW}x${frameH}-${scale}x.${ext}`;
}

/** 같은 크기의 장들을 왼쪽부터 가로로 한 줄 (게임 엔진용 PNG 띠) */
export function framesStrip(frames) {
  const { w, h } = frames[0];
  const out = createRaster(w * frames.length, h);
  frames.forEach((f, i) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.data[y * out.w + i * w + x] = f.data[y * w + x];
  });
  return out;
}

/** 내보낼 장들(돌리기·움직임): 층을 좌우 뒤집었으면 장마다 뒤집는다 (놓은 그림과 같은 방향) */
export function facingFrames(motion, flipX) {
  return flipX ? motion.frames.map(flipRasterX) : motion.frames;
}
