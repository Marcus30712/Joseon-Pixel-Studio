import { test } from 'node:test';
import assert from 'node:assert/strict';
import { snapIsoEnd } from '../../src/core/iso.js';

test('snaps near 2:1 diagonals to an exact 2:1 end', () => {
  assert.deepEqual(snapIsoEnd(0, 0, 9, -4), [8, -4]);
  assert.deepEqual(snapIsoEnd(0, 0, -9, -4), [-8, -4]);
  assert.deepEqual(snapIsoEnd(3, 3, 12, 8), [13, 8]); // k = round(23/5) = 5
});

test('snaps near horizontal and vertical', () => {
  assert.deepEqual(snapIsoEnd(0, 0, 10, 1), [10, 0]);
  assert.deepEqual(snapIsoEnd(0, 0, 1, 9), [0, 9]);
});

test('leaves far-off angles alone', () => {
  assert.deepEqual(snapIsoEnd(0, 0, 5, -5), [5, -5]);
});

test('zero-length stays', () => {
  assert.deepEqual(snapIsoEnd(4, 4, 4, 4), [4, 4]);
});
