import { test } from 'node:test';
import assert from 'node:assert/strict';
import { snapshot, restoreSnap, createHistory } from '../../src/core/history.js';
import {
  createProject, createLayer, insertLayer, removeLayer, getLayer, resizeCanvas,
} from '../../src/core/project.js';
import { paintPoints, sampleAt } from '../../src/core/layers.js';
import { A, B } from './helpers.js';

const newProject = () =>
  createProject({ id: 'p', name: '작품 1', width: 16, height: 16, now: 'T', firstLayerId: 'L1' });

test('undo/redo a paint on one layer', () => {
  const p = newProject();
  const h = createHistory();
  const before = snapshot(p, ['L1']);
  paintPoints(getLayer(p, 'L1'), [[3, 3]], A, 16, 16, 1);
  h.record(before, snapshot(p, ['L1']));
  assert.equal(h.canUndo(), true);
  assert.equal(h.undo(p), true);
  assert.equal(sampleAt(p, 3, 3), 0);
  assert.equal(h.canRedo(), true);
  assert.equal(h.redo(p), true);
  assert.equal(sampleAt(p, 3, 3), A);
});

test('undo/redo adding a layer', () => {
  const p = newProject();
  const h = createHistory();
  const before = snapshot(p, ['L2']);
  insertLayer(p, createLayer({ id: 'L2', name: '층 2' }));
  paintPoints(getLayer(p, 'L2'), [[1, 1]], B, 16, 16, 1);
  h.record(before, snapshot(p, ['L2']));
  h.undo(p);
  assert.deepEqual(p.layers.map((l) => l.id), ['L1']);
  assert.equal(p.activeLayerId, 'L1');
  h.redo(p);
  assert.deepEqual(p.layers.map((l) => l.id), ['L1', 'L2']);
  assert.equal(p.activeLayerId, 'L2');
  assert.equal(sampleAt(p, 1, 1), B);
});

test('undo removing a layer puts it back in place', () => {
  const p = newProject();
  insertLayer(p, createLayer({ id: 'L2', name: '층 2' }));
  insertLayer(p, createLayer({ id: 'L3', name: '층 3' }));
  paintPoints(getLayer(p, 'L2'), [[2, 2]], A, 16, 16, 1);
  const h = createHistory();
  const before = snapshot(p, ['L2']);
  removeLayer(p, 'L2');
  h.record(before, snapshot(p, ['L2']));
  h.undo(p);
  assert.deepEqual(p.layers.map((l) => l.id), ['L1', 'L2', 'L3']);
  assert.equal(sampleAt(p, 2, 2), A);
});

test('undo canvas resize restores size and anchor', () => {
  const p = newProject();
  const h = createHistory();
  const before = snapshot(p, []);
  resizeCanvas(p, 8, 8);
  h.record(before, snapshot(p, []));
  h.undo(p);
  assert.deepEqual([p.width, p.height, p.anchor.x, p.anchor.y], [16, 16, 5, 14]);
});

test('history keeps at most the limit', () => {
  const p = newProject();
  const h = createHistory(50);
  for (let i = 0; i < 51; i++) {
    const before = snapshot(p, ['L1']);
    paintPoints(getLayer(p, 'L1'), [[i % 16, Math.floor(i / 16)]], A, 16, 16, 1);
    h.record(before, snapshot(p, ['L1']));
  }
  let undos = 0;
  while (h.undo(p)) undos++;
  assert.equal(undos, 50);
  assert.equal(sampleAt(p, 0, 0), A); // the oldest change cannot be undone
});

test('recording clears redo', () => {
  const p = newProject();
  const h = createHistory();
  let before = snapshot(p, ['L1']);
  paintPoints(getLayer(p, 'L1'), [[1, 1]], A, 16, 16, 1);
  h.record(before, snapshot(p, ['L1']));
  h.undo(p);
  before = snapshot(p, ['L1']);
  paintPoints(getLayer(p, 'L1'), [[2, 2]], A, 16, 16, 1);
  h.record(before, snapshot(p, ['L1']));
  assert.equal(h.canRedo(), false);
  h.clear();
  assert.equal(h.canUndo(), false);
});

test('layers not in the snapshot keep their identity', () => {
  const p = newProject();
  insertLayer(p, createLayer({ id: 'L2', name: '층 2' }));
  const untouched = getLayer(p, 'L1');
  const h = createHistory();
  const before = snapshot(p, ['L2']);
  paintPoints(getLayer(p, 'L2'), [[1, 1]], A, 16, 16, 1);
  h.record(before, snapshot(p, ['L2']));
  h.undo(p);
  assert.equal(p.layers[0], untouched);
  h.redo(p);
  assert.equal(p.layers[0], untouched);
});

test('restoreSnap alone reverts without history', () => {
  const p = newProject();
  const before = snapshot(p, ['L1']);
  paintPoints(getLayer(p, 'L1'), [[4, 4]], A, 16, 16, 1);
  restoreSnap(p, before);
  assert.equal(sampleAt(p, 4, 4), 0);
});

test('undo canvas resize restores a dropped sheet', () => {
  const p = createProject({ id: 'p', name: 's', width: 96, height: 32, now: 'T', firstLayerId: 'L1', view: 'flat', sheet: { frameW: 24, frameH: 32, frames: 4 } });
  const h = createHistory();
  const before = snapshot(p, []);
  resizeCanvas(p, 100, 32);
  h.record(before, snapshot(p, []));
  assert.equal(p.sheet, null);
  h.undo(p);
  assert.deepEqual(p.sheet, { frameW: 24, frameH: 32, frames: 4 });
});
