import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createRaster, cloneRaster, getPx, setPx, brushCells, linePoints, floodFill,
  flipRasterX, trimRaster, stampRaster, isEmptyRaster, rasterFromGrid,
} from '../../src/core/raster.js';
import { parseHex } from '../../src/core/color.js';

const RED = parseHex('#FF0000');
const GREEN = parseHex('#00FF00');
const BLUE = parseHex('#0000FF');

test('getPx/setPx with bounds', () => {
  const r = createRaster(3, 2);
  assert.equal(r.data.length, 6);
  assert.equal(setPx(r, 2, 1, RED), true);
  assert.equal(setPx(r, 2, 1, RED), false); // unchanged
  assert.equal(setPx(r, 3, 0, RED), false); // out of bounds
  assert.equal(getPx(r, 2, 1), RED);
  assert.equal(getPx(r, -1, 0), 0);
});

test('cloneRaster is independent', () => {
  const r = createRaster(2, 2);
  const c = cloneRaster(r);
  setPx(c, 0, 0, RED);
  assert.equal(getPx(r, 0, 0), 0);
});

test('brushCells sizes', () => {
  assert.deepEqual(brushCells(5, 5, 1), [[5, 5]]);
  assert.deepEqual(brushCells(5, 5, 2), [[5, 5], [6, 5], [5, 6], [6, 6]]);
  const three = brushCells(5, 5, 3);
  assert.equal(three.length, 9);
  assert.deepEqual(three[0], [4, 4]);
  assert.deepEqual(three[8], [6, 6]);
});

test('linePoints draws a 2:1 stair', () => {
  assert.deepEqual(linePoints(0, 0, 8, -4),
    [[0, 0], [1, 0], [2, -1], [3, -1], [4, -2], [5, -2], [6, -3], [7, -3], [8, -4]]);
});

test('linePoints single point', () => {
  assert.deepEqual(linePoints(3, 3, 3, 3), [[3, 3]]);
});

test('floodFill stays in the connected same-color region', () => {
  const r = createRaster(4, 4);
  for (let y = 0; y < 4; y++) setPx(r, 1, y, RED); // wall at x=1
  assert.equal(floodFill(r, 0, 0, BLUE), true);
  for (let y = 0; y < 4; y++) {
    assert.equal(getPx(r, 0, y), BLUE);
    assert.equal(getPx(r, 1, y), RED);
    assert.equal(getPx(r, 2, y), 0);
  }
});

test('floodFill does not leak diagonally', () => {
  const r = rasterFromGrid(['.A', 'A.'], { A: '#FF0000' });
  floodFill(r, 0, 0, BLUE);
  assert.equal(getPx(r, 0, 0), BLUE);
  assert.equal(getPx(r, 1, 1), 0);
});

test('floodFill same color returns false', () => {
  const r = createRaster(2, 2);
  assert.equal(floodFill(r, 0, 0, 0), false);
  assert.equal(floodFill(r, 5, 5, RED), false);
});

test('flipRasterX mirrors and twice restores', () => {
  const r = createRaster(3, 2);
  setPx(r, 0, 1, RED);
  const f = flipRasterX(r);
  assert.equal(getPx(f, 2, 1), RED);
  assert.equal(getPx(f, 0, 1), 0);
  assert.deepEqual([...flipRasterX(f).data], [...r.data]);
});

test('trimRaster crops to content', () => {
  const r = createRaster(8, 8);
  setPx(r, 2, 3, RED);
  setPx(r, 4, 3, GREEN);
  const t = trimRaster(r);
  assert.equal(t.raster.w, 3);
  assert.equal(t.raster.h, 1);
  assert.equal(t.ox, 2);
  assert.equal(t.oy, 3);
  assert.equal(getPx(t.raster, 2, 0), GREEN);
  assert.equal(trimRaster(createRaster(4, 4)), null);
});

test('stampRaster copies opaque pixels only and clips', () => {
  const dst = createRaster(3, 3);
  setPx(dst, 1, 1, RED);
  const src = rasterFromGrid(['B.', '.B'], { B: '#0000FF' });
  stampRaster(dst, src, 0, 0); // (1,1) gets B, transparent (1,0) leaves dst
  assert.equal(getPx(dst, 0, 0), BLUE);
  assert.equal(getPx(dst, 1, 1), BLUE);
  const dst2 = createRaster(2, 2);
  setPx(dst2, 0, 0, RED);
  stampRaster(dst2, src, -1, -1); // only src (1,1) lands at (0,0)
  assert.equal(getPx(dst2, 0, 0), BLUE);
  assert.equal(getPx(dst2, 1, 1), 0);
});

test('isEmptyRaster', () => {
  const r = createRaster(2, 2);
  assert.equal(isEmptyRaster(r), true);
  setPx(r, 1, 1, RED);
  assert.equal(isEmptyRaster(r), false);
});

test('rasterFromGrid reads rows with a color key', () => {
  const r = rasterFromGrid(['AB', '.A'], { A: '#FF0000', B: '#00FF00' });
  assert.equal(r.w, 2);
  assert.equal(r.h, 2);
  assert.equal(getPx(r, 0, 0), RED);
  assert.equal(getPx(r, 1, 0), GREEN);
  assert.equal(getPx(r, 0, 1), 0);
  assert.throws(() => rasterFromGrid(['AZ'], { A: '#FF0000' }), Error);
});
