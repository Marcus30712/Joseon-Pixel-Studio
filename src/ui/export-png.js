// PNG 내보내기: 합성 결과 → 배율 확대(보간 없음) → PNG Blob
import { scaleToRgba, exportFileName } from '../core/exporter.js';

export async function exportPng(project, raster, scale) {
  const img = scaleToRgba(raster, scale);
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  canvas.getContext('2d').putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
  const blob = await new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG를 만들지 못했어요'))), 'image/png'));
  return { blob, fileName: exportFileName(project.name, project.width, project.height, scale) };
}
