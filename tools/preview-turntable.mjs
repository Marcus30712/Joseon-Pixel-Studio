// 물건 턴테이블 8장을 한 장에 늘어놓아 out/turntable-preview.png로 저장한다 (눈으로 확인용).
// 실행: node tools/preview-turntable.mjs [배율=3]
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRaster, stampRaster } from '../src/core/raster.js';
import { scaleToRgba } from '../src/core/exporter.js';
import { parseHex } from '../src/core/color.js';
import { TURNTABLE_MODELS, turntableFor } from '../src/parts/turntable-models.js';
import { encodePng } from './png.mjs';

const scale = Number(process.argv[2]) || 3;
const turns = Object.keys(TURNTABLE_MODELS).map((id) => turntableFor(id));
const pad = 4;
const cellW = Math.max(...turns.map((t) => t.frameW)) + pad;
const cellH = Math.max(...turns.map((t) => t.frameH)) + pad;
const sheet = createRaster(8 * cellW + pad, turns.length * cellH + pad);
sheet.data.fill(parseHex('#3A3F4B'));
turns.forEach((t, row) => t.frames.forEach((f, i) => stampRaster(sheet, f, pad + i * cellW, pad + row * cellH + (cellH - pad - t.frameH))));
mkdirSync(new URL('../out/', import.meta.url), { recursive: true });
writeFileSync(new URL('../out/turntable-preview.png', import.meta.url), encodePng(scaleToRgba(sheet, scale)));
console.log('out/turntable-preview.png');
