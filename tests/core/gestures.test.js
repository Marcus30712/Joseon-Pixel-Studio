import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGestureTracker } from '../../src/core/gestures.js';

function setup() {
  const events = [];
  const g = createGestureTracker((e) => events.push(e));
  return { g, events, types: () => events.map((e) => e.type) };
}
const t = (pointerId, x, y, extra = {}) => ({ pointerId, x, y, pointerType: 'touch', button: 0, ...extra });
const m = (x, y, button = 0) => ({ pointerId: 1, x, y, pointerType: 'mouse', button });

test('one finger draws a stroke', () => {
  const { g, events, types } = setup();
  g.down(t(1, 10, 10));
  g.move(t(1, 12, 10));
  g.up(t(1, 14, 10));
  assert.deepEqual(types(), ['stroke-start', 'stroke-move', 'stroke-end']);
  assert.deepEqual([events[1].x, events[1].y], [12, 10]);
});

test('second finger during a stroke cancels it and starts a pinch', () => {
  const { g, events, types } = setup();
  g.down(t(1, 10, 10));
  g.move(t(1, 12, 10));
  g.down(t(2, 50, 10));
  assert.deepEqual(types(), ['stroke-start', 'stroke-move', 'stroke-cancel', 'pinch-start']);
  assert.deepEqual(events.at(-1).a, { x: 12, y: 10 });
  assert.deepEqual(events.at(-1).b, { x: 50, y: 10 });
  g.move(t(2, 60, 10));
  assert.equal(events.at(-1).type, 'pinch-move');
  assert.deepEqual(events.at(-1).b, { x: 60, y: 10 });
});

test('remaining finger after pinch does not draw', () => {
  const { g, types } = setup();
  g.down(t(1, 10, 10));
  g.down(t(2, 50, 10));
  g.up(t(2, 50, 10));
  assert.equal(types().at(-1), 'pinch-end');
  const n = types().length;
  g.move(t(1, 30, 30));
  g.up(t(1, 30, 30));
  assert.equal(types().length, n);
  g.down(t(3, 5, 5));
  assert.equal(types().at(-1), 'stroke-start');
});

test('middle mouse button pans', () => {
  const { g, types } = setup();
  g.down(m(10, 10, 1));
  g.move(m(20, 10, 1));
  g.up(m(20, 10, 1));
  assert.deepEqual(types(), ['pan-start', 'pan-move', 'pan-end']);
});

test('pan mode turns the left button into a pan', () => {
  const { g, types } = setup();
  g.setPanMode(true);
  g.down(m(10, 10));
  g.up(m(10, 10));
  g.setPanMode(false);
  g.down(m(10, 10));
  assert.deepEqual(types(), ['pan-start', 'pan-end', 'stroke-start']);
});

test('right mouse button is ignored', () => {
  const { g, types } = setup();
  g.down(m(10, 10, 2));
  g.move(m(12, 10, 2));
  g.up(m(12, 10, 2));
  assert.deepEqual(types(), []);
});

test('pen draws like a finger', () => {
  const { g, types } = setup();
  g.down(t(7, 1, 1, { pointerType: 'pen' }));
  g.up(t(7, 1, 1, { pointerType: 'pen' }));
  assert.deepEqual(types(), ['stroke-start', 'stroke-end']);
});

test('cancel during a stroke emits stroke-cancel', () => {
  const { g, types } = setup();
  g.down(t(1, 10, 10));
  g.cancel(t(1, 10, 10));
  assert.deepEqual(types(), ['stroke-start', 'stroke-cancel']);
  g.down(t(1, 10, 10));
  assert.equal(types().at(-1), 'stroke-start');
});
