// 캐릭터 시트 GIF 내보내기: 칸별로 자르고 → 배율 확대(보간 없음) → 끝없이 반복하는 GIF Blob
import { sheetFrames, walkGifDelays, gifFileName, scaleRaster, turnGifFileName } from '../core/exporter.js';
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

/** 물건 턴테이블 GIF: 45°씩 8장, 1초에 한 바퀴 */
export function exportTurnGif(name, turn, scale) {
  const frames = turn.frames.map((f) => scaleRaster(f, scale));
  const bytes = encodeGif({
    width: frames[0].w,
    height: frames[0].h,
    frames: frames.map((f) => f.data),
    delays: walkGifDelays(frames.length),
  });
  return { blob: new Blob([bytes], { type: 'image/gif' }), fileName: turnGifFileName(name, turn.frameW, turn.frameH, scale) };
}
