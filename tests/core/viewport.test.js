import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitZoom, centerView, screenToCanvas, zoomAt, pinchUpdate, panBy } from '../../src/core/viewport.js';

const v = { zoom: 5, ox: 105, oy: 270 };

test('fitZoom picks the largest integer zoom that fits', () => {
  assert.equal(fitZoom(1170, 1500, 192, 192), 5);
  assert.equal(fitZoom(100, 100, 256, 256), 1);
  assert.equal(fitZoom(5000, 5000, 8, 8), 64);
});

test('centerView centers the art', () => {
  assert.deepEqual(centerView(1170, 1500, 192, 192, 5), { zoom: 5, ox: 105, oy: 270 });
});

test('screenToCanvas floors into dots', () => {
  assert.deepEqual(screenToCanvas(v, 105, 270), { x: 0, y: 0 });
  assert.deepEqual(screenToCanvas(v, 109.9, 274), { x: 0, y: 0 });
  assert.deepEqual(screenToCanvas(v, 110, 275), { x: 1, y: 1 });
  assert.deepEqual(screenToCanvas(v, 104, 270), { x: -1, y: 0 });
});

test('zoomAt keeps the dot under the pivot and clamps', () => {
  const after = zoomAt(v, 10, 600, 700);
  assert.equal(after.zoom, 10);
  assert.deepEqual(screenToCanvas(after, 600, 700), screenToCanvas(v, 600, 700));
  assert.deepEqual([after.ox, after.oy], [-390, -160]);
  assert.equal(zoomAt(v, 0, 0, 0).zoom, 1);
  assert.equal(zoomAt(v, 100, 0, 0).zoom, 64);
});

test('pinchUpdate scales by finger distance around the midpoint', () => {
  const start = { view: v, a: { x: 500, y: 700 }, b: { x: 700, y: 700 } };
  const after = pinchUpdate(start, { x: 400, y: 700 }, { x: 800, y: 700 });
  assert.equal(after.zoom, 10);
  assert.deepEqual(screenToCanvas(after, 600, 700), screenToCanvas(v, 600, 700));
  const moved = pinchUpdate(start, { x: 550, y: 700 }, { x: 750, y: 700 });
  assert.equal(moved.zoom, 5);
  assert.equal(moved.ox, 155); // same distance, midpoint moved 50 → pan
});

test('panBy shifts the view', () => {
  assert.deepEqual(panBy(v, 10, -4), { zoom: 5, ox: 115, oy: 266 });
});
