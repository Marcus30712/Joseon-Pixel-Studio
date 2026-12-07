// 부품 세트를 한 장에 늘어놓아 out/<세트>-preview.png로 저장한다 (눈으로 확인용).
// 실행: node tools/preview-parts.mjs things|choga|food|cloth [back|swing|swing-back]
// 회색 사람(20×32)을 맨 앞에 두어 크기를 비교한다.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRaster, stampRaster } from '../src/core/raster.js';
import { renderPart } from '../src/core/stretch.js';
import { scaleToRgba } from '../src/core/exporter.js';
import { parseHex } from '../src/core/color.js';
import { encodePng } from './png.mjs';

const SETS = {
  things: async () => (await import('../src/parts/things.js')).THING_PARTS,
  choga: async () => (await import('../src/parts/choga-house.js')).CHOGA_PARTS,
  food: async () => (await import('../src/parts/food.js')).FOOD_PARTS,
  cloth: async () => (await import('../src/parts/clothing.js')).CLOTH_PARTS,
};

const name = process.argv[2] || 'things';
const parts = await SETS[name]();
// 의상 변형: (없음)=걷기 앞 · back · swing · swing-back
const VARIANT = process.argv[3] || '';
const SUFFIX = VARIANT ? `-${VARIANT}` : '';
const COMBOS = [
  ['body-base'],
  ['body-base', 'farmer-clothes', 'head-towel'],
  ['body-base', 'farmer-clothes', 'paeraengi'],
  ['body-base', 'seonbi-dopo', 'gat', 'hapjukseon'],
  ['body-base', 'chima-jeogori'],
  ['body-base', 'farmer-clothes', 'satgat'],
];
if (name === 'cloth') {
  // 걷기 시트: 몸 + 옷 조합을 한 줄에 하나씩
  const { ALL_PARTS } = await import('../src/parts/index.js');
  const byId = new Map(ALL_PARTS.filter((p) => p.category === 'cloth').map((p) => [p.id, p]));
  for (const ids of COMBOS) for (let i = 0; i < ids.length; i++) ids[i] = `${ids[i]}${SUFFIX}`;
  const pad = 4;
  const sheet = createRaster(96 + pad * 2, COMBOS.length * (32 + pad) + pad);
  sheet.data.fill(parseHex('#8C93A0'));
  COMBOS.forEach((ids, row) => { for (const id of ids) stampRaster(sheet, byId.get(id).pixels, pad, pad + row * (32 + pad)); });
  mkdirSync(new URL('../out/', import.meta.url), { recursive: true });
  writeFileSync(new URL(`../out/cloth${SUFFIX}-preview.png`, import.meta.url), encodePng(scaleToRgba(sheet, 4)));
  console.log(`out/cloth${SUFFIX}-preview.png`);
  process.exit(0);
}
const BG = parseHex('#3A3F4B');
const person = createRaster(20, 32);
for (let y = 0; y < 32; y++) for (let x = 0; x < 20; x++) {
  if ((y < 8 && x >= 6 && x < 14) || (y >= 8 && x >= 3 && x < 17)) person.data[y * 20 + x] = parseHex('#808080');
}
const tiles = [person, ...parts.map((p) => renderPart(p, p.kind === 'stretch' ? p.defaultSpans : undefined).raster)];
const pad = 6;
const cols = 5;
const cellW = Math.max(...tiles.map((t) => t.w)) + pad;
const cellH = Math.max(...tiles.map((t) => t.h)) + pad;
const rows = Math.ceil(tiles.length / cols);
const sheet = createRaster(cols * cellW + pad, rows * cellH + pad);
sheet.data.fill(BG);
tiles.forEach((t, i) => {
  const cx = pad + (i % cols) * cellW;
  const cy = pad + Math.floor(i / cols) * cellH;
  stampRaster(sheet, t, cx, cy + (cellH - pad - t.h)); // 바닥 맞춤
});
mkdirSync(new URL('../out/', import.meta.url), { recursive: true });
writeFileSync(new URL(`../out/${name}-preview.png`, import.meta.url), encodePng(scaleToRgba(sheet, name === 'food' ? 8 : 4)));
console.log(`out/${name}-preview.png`);
