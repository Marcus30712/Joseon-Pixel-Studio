// 캐릭터 시트 GIF 내보내기: 칸별로 자르고 → 배율 확대(보간 없음) → 끝없이 반복하는 GIF Blob
import { sheetFrames, walkGifDelays, gifFileName, scaleRaster, turnGifFileName, motionFileName, facingFrames } from '../core/exporter.js';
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

/** 물건 턴테이블 GIF: 45°씩 8장, 1초에 한 바퀴. flipX면 좌우 뒤집어서 (뒤집어 놓은 모습에서 시작) */
export function exportTurnGif(name, turn, scale, flipX = false) {
  const frames = facingFrames(turn, flipX).map((f) => scaleRaster(f, scale));
  const bytes = encodeGif({
    width: frames[0].w,
    height: frames[0].h,
    frames: frames.map((f) => f.data),
    delays: walkGifDelays(frames.length),
  });
  return { blob: new Blob([bytes], { type: 'image/gif' }), fileName: turnGifFileName(name, turn.frameW, turn.frameH, scale) };
}

/** 가축 움직임 GIF: 걷기·꼬리 흔들기 4장, 1초에 두 번 (장마다 12~13/100초). flipX면 좌우 뒤집어서 */
export function exportMotionGif(name, action, motion, scale, flipX = false) {
  const frames = facingFrames(motion, flipX).map((f) => scaleRaster(f, scale));
  const bytes = encodeGif({
    width: frames[0].w,
    height: frames[0].h,
    frames: frames.map((f) => f.data),
    delays: walkGifDelays(frames.length),
  });
  return { blob: new Blob([bytes], { type: 'image/gif' }), fileName: motionFileName(name, action, motion.frameW, motion.frameH, scale, 'gif') };
}
