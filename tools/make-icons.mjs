// 앱 아이콘(정면에서 본 기와집)을 icons/에 PNG로 만든다. 실행: node tools/make-icons.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRaster, setPx } from '../src/core/raster.js';
import { parseHex } from '../src/core/color.js';
import { scaleToRgba } from '../src/core/exporter.js';
import { COLOR } from '../src/core/palette.js';
import { encodePng } from './png.mjs';

const N = 32;
const r = createRaster(N, N);
const c = (name) => parseHex(COLOR[name]);
const BG = parseHex('#14161C');
const fill = (x0, y0, x1, y1, px) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) setPx(r, x, y, px); };

fill(0, 0, N - 1, N - 1, BG);
fill(5, 26, 26, 27, c('화강암'));               // 기단
fill(5, 28, 26, 28, c('돌 그늘'));
fill(8, 18, 23, 25, c('회벽'));                  // 벽
for (const x of [8, 15, 16, 23]) fill(x, 18, x, 25, c('나무')); // 기둥
fill(8, 18, 23, 18, c('석간주'));                // 창방
fill(9, 21, 13, 24, c('한지'));                  // 창
fill(18, 21, 22, 24, c('한지'));
for (const x of [10, 12, 19, 21]) fill(x, 21, x, 24, c('밝은 나무'));
fill(9, 21, 13, 21, c('나무')); fill(18, 21, 22, 21, c('나무'));
// 지붕: 아래로 갈수록 넓어지고 처마 끝이 들린다
for (let y = 9; y <= 16; y++) {
  const half = 6 + Math.round((y - 9) * 1.45);
  const x0 = 16 - half;
  const x1 = 15 + half;
  for (let x = x0; x <= x1; x++) setPx(r, x, y, (x % 2 === 0) ? c('진회') : c('회'));
}
fill(2, 15, 3, 15, c('회')); fill(28, 15, 29, 15, c('회'));   // 들린 처마 끝
setPx(r, 1, 14, c('진회')); setPx(r, 30, 14, c('진회'));
fill(4, 17, 27, 17, c('짙은 나무'));                         // 처마 밑
for (let x = 5; x <= 26; x += 3) setPx(r, x, 17, c('뇌록'));
fill(9, 7, 22, 8, c('먹기와'));                               // 용마루
setPx(r, 9, 7, c('백')); setPx(r, 22, 7, c('백'));

mkdirSync(new URL('../icons/', import.meta.url), { recursive: true });
for (const [size, scale] of [[192, 6], [512, 16]]) {
  writeFileSync(new URL(`../icons/icon-${size}.png`, import.meta.url), encodePng(scaleToRgba(r, scale)));
  console.log(`icons/icon-${size}.png`);
}
