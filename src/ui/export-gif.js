// 캐릭터 시트 GIF 내보내기: 칸별로 자르고 → 배율 확대(보간 없음) → 끝없이 반복하는 GIF Blob
import { sheetFrames, walkGifDelays, gifFileName } from '../core/exporter.js';
import { encodeGif } from '../core/gif.js';

export function exportGif(project, raster, scale) {
  const frames = sheetFrames(project, raster, scale);
  const bytes = encodeGif({
    width: frames[0].w,
    height: frames[0].h,
    frames: frames.map((f) => f.data),
    delays: walkGifDelays(frames.length),
  });
  const { frameW, frameH } = project.sheet;
  return { blob: new Blob([bytes], { type: 'image/gif' }), fileName: gifFileName(project.name, frameW, frameH, scale) };
}
