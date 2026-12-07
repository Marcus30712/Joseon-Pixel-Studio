// 물건·한 채 건물·가축 턴테이블 8장을 한 장에 늘어놓아 out/turntable-preview.png로 저장한다 (눈으로 확인용).
// 왼쪽 회색 막대 = 사람 키 32도트. 실행: node tools/preview-turntable.mjs [배율=3] [부품 id ...]
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRaster, stampRaster } from '../src/core/raster.js';
import { scaleToRgba } from '../src/core/exporter.js';
import { parseHex } from '../src/core/color.js';
import { TURNTABLE_MODELS, turntableFor } from '../src/parts/turntable-models.js';
import { encodePng } from './png.mjs';

const args = process.argv.slice(2);
const scale = Number(args.find((a) => /^\d+$/.test(a))) || 3;
const wanted = args.filter((a) => !/^\d+$/.test(a));
const ids = wanted.length ? wanted : Object.keys(TURNTABLE_MODELS);
const turns = ids.map((id) => turntableFor(id));
const pad = 4;
const ruler = 4;
const cellW = Math.max(...turns.map((t) => t.frameW)) + pad;
const cellH = Math.max(32, ...turns.map((t) => t.frameH)) + pad;
const sheet = createRaster(ruler + 8 * cellW + pad, turns.length * cellH + pad);
sheet.data.fill(parseHex('#3A3F4B'));
const person = parseHex('#7D8591');
turns.forEach((t, row) => {
  const base = pad + row * cellH + (cellH - pad);
  for (let y = base - 32; y < base; y++) sheet.data[y * sheet.w + 1] = person;
  t.frames.forEach((f, i) => stampRaster(sheet, f, ruler + pad + i * cellW, base - t.frameH));
});
mkdirSync(new URL('../out/', import.meta.url), { recursive: true });
writeFileSync(new URL('../out/turntable-preview.png', import.meta.url), encodePng(scaleToRgba(sheet, scale)));
console.log('out/turntable-preview.png', ids.join(' '));
