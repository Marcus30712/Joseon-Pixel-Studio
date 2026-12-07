import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProject, getLayer, setLayerVisible, insertLayer, createLayer, resizeCanvas } from '../../src/core/project.js';
import {
  placePart, setSpans, flipLayer, moveLayer, paintPoints, fillAt,
  compositeLayers, sampleAt, nudgeVector,
} from '../../src/core/layers.js';
import { getPx } from '../../src/core/raster.js';
import { A, B, C, D, makeStretchPart, makeFixedPart } from './helpers.js';

const newProject = (w = 32, h = 32) =>
  createProject({ id: 'p', name: '작품 1', width: w, height: h, now: 'T', firstLayerId: 'L1' });

test('placePart puts the part anchor on the project anchor', () => {
  const p = newProject(); // anchor (10, 27)
  const layer = placePart(p, makeStretchPart(), 'L2', 1);
  assert.equal(p.activeLayerId, 'L2');
  assert.equal(layer.name, '시험 늘이기');
  assert.equal(sampleAt(p, 10, 27), A);
  assert.deepEqual(layer.part, { partId: 'test-stretch', spans: 1, originX: 10, originY: 26, startW: 2 });
  const fixed = placePart(p, makeFixedPart(), 'L3');
  assert.deepEqual(fixed.part, { partId: 'test-fixed' });
  assert.equal(sampleAt(p, 10, 27), D);
});

test('setSpans keeps the start segment in place', () => {
  const p = newProject();
  const part = makeStretchPart();
  const layer = placePart(p, part, 'L2', 1);
  assert.equal(setSpans(layer, part, 3), 'ok');
  assert.equal(layer.part.spans, 3);
  assert.equal(sampleAt(p, 10, 26), A);
  assert.equal(sampleAt(p, 11, 27), A);
  assert.equal(sampleAt(p, 12, 26), B);
  assert.equal(layer.raster.w, 10);
});

test('setSpans keeps the start segment in place on a flipped layer', () => {
  const p = newProject();
  const part = makeStretchPart();
  const layer = placePart(p, part, 'L2', 3);
  flipLayer(layer);
  assert.equal(layer.flipX, true);
  const ox = layer.part.originX;
  const oy = layer.part.originY;
  assert.equal(sampleAt(p, ox, oy), A);
  assert.equal(sampleAt(p, ox + 1, oy + 1), A);
  assert.equal(setSpans(layer, part, 2), 'ok');
  assert.equal(layer.flipX, true);
  assert.equal(layer.part.originX, ox);
  assert.equal(sampleAt(p, ox, oy), A);
  assert.equal(sampleAt(p, ox + 1, oy + 1), A);
  assert.equal(sampleAt(p, ox - 1, oy), B); // flipped: middle grows to the left
});

test('setSpans on an edited layer asks first', () => {
  const p = newProject();
  const part = makeStretchPart();
  const layer = placePart(p, part, 'L2', 1);
  paintPoints(layer, [[20, 5]], D, p.width, p.height, 1);
  assert.equal(layer.edited, true);
  const before = [...layer.raster.data];
  assert.equal(setSpans(layer, part, 2), 'needsConfirm');
  assert.deepEqual([...layer.raster.data], before);
  assert.equal(setSpans(layer, part, 2, { force: true }), 'ok');
  assert.equal(layer.edited, false);
  assert.equal(sampleAt(p, 20, 5), 0);
  assert.equal(sampleAt(p, 10, 26), A);
});

test('setSpans limits and non-stretch parts', () => {
  const p = newProject();
  const part = makeStretchPart();
  const layer = placePart(p, part, 'L2', 1);
  assert.equal(setSpans(layer, part, 99), 'limit');
  assert.equal(setSpans(layer, part, 0), 'limit');
  const fixedPart = makeFixedPart();
  const fixed = placePart(p, fixedPart, 'L3');
  assert.equal(setSpans(fixed, fixedPart, 2), 'notStretch');
});

test('flipLayer twice restores', () => {
  const p = newProject();
  const layer = placePart(p, makeStretchPart(), 'L2', 2);
  const before = [...layer.raster.data];
  const ox = layer.part.originX;
  flipLayer(layer);
  flipLayer(layer);
  assert.deepEqual([...layer.raster.data], before);
  assert.equal(layer.flipX, false);
  assert.equal(layer.part.originX, ox);
});

test('paintPoints grows the buffer and keeps earlier pixels in place', () => {
  const p = newProject();
  const layer = getLayer(p, 'L1');
  assert.equal(paintPoints(layer, [[10, 12]], A, 32, 32, 1), true);
  assert.deepEqual([layer.x, layer.y, layer.raster.w, layer.raster.h], [10, 12, 1, 1]);
  paintPoints(layer, [[8, 15]], B, 32, 32, 1);
  assert.deepEqual([layer.x, layer.y, layer.raster.w, layer.raster.h], [8, 12, 3, 4]);
  assert.equal(sampleAt(p, 10, 12), A);
  assert.equal(sampleAt(p, 8, 15), B);
});

test('paintPoints ignores cells outside canvas', () => {
  const p = newProject();
  const layer = getLayer(p, 'L1');
  assert.equal(paintPoints(layer, [[-1, 5], [32, 5], [3, 40]], A, 32, 32, 1), false);
  assert.deepEqual([layer.raster.w, layer.raster.h], [0, 0]);
  paintPoints(layer, [[0, 0]], A, 32, 32, 3); // 3×3 brush at the corner: only 4 cells inside
  assert.deepEqual([layer.x, layer.y, layer.raster.w, layer.raster.h], [0, 0, 2, 2]);
});

test('eraser does not grow the buffer', () => {
  const p = newProject();
  const layer = getLayer(p, 'L1');
  paintPoints(layer, [[5, 5]], A, 32, 32, 1);
  assert.equal(paintPoints(layer, [[9, 9]], 0, 32, 32, 1), false);
  assert.deepEqual([layer.raster.w, layer.raster.h], [1, 1]);
  assert.equal(paintPoints(layer, [[5, 5]], 0, 32, 32, 1), true);
  assert.equal(sampleAt(p, 5, 5), 0);
});

test('fillAt stays inside the buffer and marks part layers edited', () => {
  const p = newProject();
  const part = makeStretchPart();
  const layer = placePart(p, part, 'L2', 1);
  assert.equal(fillAt(layer, 0, 0, D), false); // outside buffer
  assert.equal(fillAt(layer, 10, 26, D), true); // start block → D
  assert.equal(sampleAt(p, 11, 27), D);
  assert.equal(sampleAt(p, 12, 26), B);
  assert.equal(layer.edited, true);
});

test('painting a part layer marks it edited', () => {
  const p = newProject();
  const layer = placePart(p, makeStretchPart(), 'L2', 1);
  assert.equal(layer.edited, false);
  paintPoints(layer, [[10, 26]], D, 32, 32, 1);
  assert.equal(layer.edited, true);
});

test('compositeLayers: hidden excluded, upper covers lower, outside clipped', () => {
  const p = newProject(8, 8);
  const l1 = getLayer(p, 'L1');
  paintPoints(l1, [[1, 1], [2, 2]], A, 8, 8, 1);
  insertLayer(p, createLayer({ id: 'L2', name: '층 2' }));
  const l2 = getLayer(p, 'L2');
  paintPoints(l2, [[1, 1], [0, 0]], B, 8, 8, 1);
  moveLayer(l2, -1, 0); // (0,0) pixel goes to x=-1
  let out = compositeLayers(p);
  assert.equal(getPx(out, 0, 1), B);
  assert.equal(getPx(out, 1, 1), A);
  assert.equal(getPx(out, 2, 2), A);
  assert.equal(out.w, 8);
  setLayerVisible(p, 'L1', false);
  out = compositeLayers(p);
  assert.equal(getPx(out, 1, 1), 0);
});

test('shrinking then growing the canvas brings hidden pixels back', () => {
  const p = newProject(16, 16);
  paintPoints(getLayer(p, 'L1'), [[14, 14]], C, 16, 16, 1);
  resizeCanvas(p, 8, 8);
  assert.equal(compositeLayers(p).w, 8);
  resizeCanvas(p, 16, 16);
  assert.equal(getPx(compositeLayers(p), 14, 14), C);
});

test('nudgeVector uses the part step and flips its x', () => {
  const p = newProject();
  const housePart = makeFixedPart({ step: { dx: 24, dy: -12 } });
  const layer = placePart(p, housePart, 'L2');
  assert.deepEqual(nudgeVector(layer, housePart, 'ne'), [24, -12]);
  flipLayer(layer);
  assert.deepEqual(nudgeVector(layer, housePart, 'ne'), [-24, -12]);
  assert.deepEqual(nudgeVector(layer, housePart, 'sw'), [24, 12]);
  assert.deepEqual(nudgeVector(getLayer(p, 'L1'), null, 'ne'), [2, -1]);
  assert.deepEqual(nudgeVector(getLayer(p, 'L1'), null, 'sw'), [-2, 1]);
  assert.deepEqual(nudgeVector(layer, housePart, 'left'), [-1, 0]);
  assert.deepEqual(nudgeVector(layer, housePart, 'down'), [0, 1]);
});

test('placePart honors place center and origin', () => {
  const p = newProject(16, 16);
  const center = placePart(p, makeFixedPart({ id: 'ic', place: 'center' }), 'C1');
  assert.deepEqual([center.x, center.y], [7, 7]);
  const origin = placePart(p, makeFixedPart({ id: 'or', place: 'origin' }), 'O1');
  assert.deepEqual([origin.x, origin.y], [0, 0]);
});

test('anchor part on tiny canvas does not throw', () => {
  const p = newProject(8, 8);
  const layer = placePart(p, makeStretchPart(), 'T1', 5);
  assert.equal(p.activeLayerId, 'T1');
  assert.ok(layer.raster.w > 0);
  assert.equal(compositeLayers(p).w, 8);
});

test('flipLayerInFrames mirrors each frame in its own cell and keeps frame order', async () => {
  const { flipLayerInFrames } = await import('../../src/core/layers.js');
  const { createLayer } = await import('../../src/core/project.js');
  const { createRaster, setPx, getPx } = await import('../../src/core/raster.js');
  const raster = createRaster(40, 2);
  setPx(raster, 2, 0, A);   // 캔버스 x 12 → 0번 칸
  setPx(raster, 20, 1, B);  // 캔버스 x 30 → 1번 칸
  const layer = createLayer({ id: 'S', name: '시트', raster, x: 10, y: 5 });
  flipLayerInFrames(layer, 24);
  const at = (cx, cy) => getPx(layer.raster, cx - layer.x, cy - layer.y);
  assert.equal(at(11, 5), A);   // 0번 칸 안에서 12 → 11
  assert.equal(at(41, 6), B);   // 1번 칸 안에서 30 → 41
  assert.equal(layer.flipX, true);
  flipLayerInFrames(layer, 24);
  assert.equal(at(12, 5), A);
  assert.equal(at(30, 6), B);
  assert.equal(layer.flipX, false);
});
