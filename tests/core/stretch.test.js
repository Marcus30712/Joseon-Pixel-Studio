import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderPart, clampSpans } from '../../src/core/stretch.js';
import { rasterFromGrid, getPx, setPx } from '../../src/core/raster.js';
import { parseHex } from '../../src/core/color.js';
import { makeFixedPart } from './helpers.js';

const A = parseHex('#AA0000');
const B = parseHex('#00BB00');
const C = parseHex('#0000CC');
const block = (ch, hex) => rasterFromGrid([ch + ch, ch + ch], { [ch]: hex });

function makePart(overrides = {}) {
  return {
    id: 'test', name: '시험', category: 'roof', kind: 'stretch',
    anchor: { x: 0, y: 1 },
    start: block('A', '#AA0000'),
    middle: block('B', '#00BB00'),
    end: block('C', '#0000CC'),
    middleAt: { x: 2, y: 0 }, step: { dx: 2, dy: -1 }, endAt: { x: 0, y: 0 },
    minSpans: 1, maxSpans: 5, defaultSpans: 1,
    ...overrides,
  };
}

test('spans 1 layout and normalization', () => {
  const r1 = renderPart(makePart(), 1);
  assert.deepEqual([r1.raster.w, r1.raster.h, r1.startX, r1.startY], [6, 3, 0, 1]);
  assert.equal(getPx(r1.raster, 0, 1), A);
  assert.equal(getPx(r1.raster, 2, 1), B);
  assert.equal(getPx(r1.raster, 4, 0), C);
  assert.equal(getPx(r1.raster, 0, 0), 0);
  assert.equal(r1.spans, 1);
});

test('spans 3 repeats middle along step', () => {
  const r3 = renderPart(makePart(), 3);
  assert.deepEqual([r3.raster.w, r3.raster.h, r3.startY], [10, 5, 3]);
  assert.equal(getPx(r3.raster, 8, 0), C);
  assert.equal(getPx(r3.raster, 6, 1), B);
  assert.equal(getPx(r3.raster, 4, 2), B);
});

test('spans are clamped', () => {
  const part = makePart();
  assert.equal(renderPart(part, 99).spans, 5);
  assert.equal(renderPart(part, 0).spans, 1);
  assert.equal(clampSpans(part, 3), 3);
  assert.equal(renderPart(part).spans, 1); // defaultSpans
});

test('later segments cover earlier ones', () => {
  const r = renderPart(makePart({ middleAt: { x: 1, y: 0 } }), 1);
  assert.equal(getPx(r.raster, 1, r.startY), B);
  assert.equal(getPx(r.raster, 0, r.startY), A);
});

test('transparent middle pixels do not erase start', () => {
  const middle = rasterFromGrid(['.B', 'BB'], { B: '#00BB00' });
  const r = renderPart(makePart({ middle, middleAt: { x: 1, y: 0 } }), 1);
  assert.equal(getPx(r.raster, 1, r.startY), A); // middle (0,0) transparent over start (1,0)
});

test('fixed part returns an independent copy', () => {
  const pixels = block('A', '#AA0000');
  const part = { id: 'f', name: '고정', category: 'etc', kind: 'fixed', anchor: { x: 0, y: 1 }, pixels };
  const r = renderPart(part, 4);
  assert.deepEqual([r.startX, r.startY, r.spans], [0, 0, null]);
  setPx(r.raster, 0, 0, C);
  assert.equal(getPx(pixels, 0, 0), A);
});

test('part thumbnails show only the first frame of a walk sheet, trimmed', async () => {
  const { partThumbRaster } = await import('../../src/core/stretch.js');
  const { CLOTH_PARTS } = await import('../../src/parts/clothing.js');
  const r = partThumbRaster(CLOTH_PARTS[0]);
  assert.ok(r.w <= 24 && r.h <= 32 && r.w >= 10, `${r.w}x${r.h}`);
  const gat = partThumbRaster(CLOTH_PARTS.find((p) => p.id === 'gat'));
  assert.ok(gat.h < 20 && gat.w <= 24, `hat thumbnail is cropped to the hat: ${gat.w}x${gat.h}`);
  const fixed = makeFixedPart();
  assert.deepEqual(partThumbRaster(fixed), renderPart(fixed).raster);
});
