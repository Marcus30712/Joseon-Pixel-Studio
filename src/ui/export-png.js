// PNG 내보내기: 합성 결과 → 배율 확대(보간 없음) → PNG Blob
import { scaleToRgba, exportFileName, framesStrip, motionFileName, facingFrames } from '../core/exporter.js';

export async function exportPng(project, raster, scale) {
  const blob = await pngBlob(raster, scale);
  return { blob, fileName: exportFileName(project.name, project.width, project.height, scale) };
}

/** 가축 움직임 4장을 가로 띠 PNG로 (게임 엔진용). flipX면 장마다 좌우 뒤집어서 */
export async function exportMotionPng(name, action, motion, scale, flipX = false) {
  const blob = await pngBlob(framesStrip(facingFrames(motion, flipX)), scale);
  return { blob, fileName: motionFileName(name, action, motion.frameW, motion.frameH, scale, 'png') };
}

async function pngBlob(raster, scale) {
  const img = scaleToRgba(raster, scale);
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  canvas.getContext('2d').putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
  const blob = await new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG를 만들지 못했어요'))), 'image/png'));
  return blob;
}
