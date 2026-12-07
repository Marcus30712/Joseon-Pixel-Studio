import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scaleToRgba, exportFileName } from '../../src/core/exporter.js';
import { createRaster, setPx } from '../../src/core/raster.js';
import { parseHex } from '../../src/core/color.js';

const RED = parseHex('#FF0000');
const px = (img, x, y) => img.data.slice((y * img.width + x) * 4, (y * img.width + x) * 4 + 4);

test('scaleToRgba scales each dot to an s×s block with no smoothing', () => {
  const r = createRaster(2, 1);
  setPx(r, 0, 0, RED);
  const out = scaleToRgba(r, 4);
  assert.deepEqual([out.width, out.height], [8, 4]);
  assert.ok(out.data instanceof Uint8ClampedArray);
  assert.deepEqual([...px(out, 0, 0)], [255, 0, 0, 255]);
  assert.deepEqual([...px(out, 3, 3)], [255, 0, 0, 255]);
  assert.equal(px(out, 4, 0)[3], 0);
  assert.equal(px(out, 7, 3)[3], 0);
});

test('scale 1 keeps the size', () => {
  const r = createRaster(3, 2);
  setPx(r, 2, 1, RED);
  const out = scaleToRgba(r, 1);
  assert.deepEqual([out.width, out.height], [3, 2]);
  assert.deepEqual([...px(out, 2, 1)], [255, 0, 0, 255]);
});

test('exportFileName replaces unsafe characters', () => {
  assert.equal(exportFileName('기와집 #1', 192, 192, 1), '기와집__1-192x192-1x.png');
  assert.equal(exportFileName('house_A-2', 64, 32, 8), 'house_A-2-64x32-8x.png');
  assert.equal(exportFileName('', 16, 16, 2), '작품-16x16-2x.png');
});
