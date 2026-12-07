import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  sheetFrameRect,
  createProject, createLayer, getLayer, getActiveLayer, insertLayer, removeLayer,
  reorderLayer, setLayerVisible, resizeCanvas, nextProjectName, nextLayerName,
} from '../../src/core/project.js';

const args = { id: 'p', name: '작품 1', width: 192, height: 192, now: 'T', firstLayerId: 'L1' };

test('createProject starts with one empty layer and default anchor', () => {
  const p = createProject(args);
  assert.deepEqual(p.anchor, { x: 58, y: 163 });
  assert.equal(p.layers.length, 1);
  assert.equal(p.layers[0].name, '층 1');
  assert.equal(p.activeLayerId, 'L1');
  assert.equal(p.createdAt, 'T');
  assert.equal(p.updatedAt, 'T');
});

test('createProject rejects sizes outside 8..256', () => {
  assert.throws(() => createProject({ ...args, width: 7 }), RangeError);
  assert.throws(() => createProject({ ...args, height: 257 }), RangeError);
  assert.throws(() => createProject({ ...args, width: 10.5 }), RangeError);
});

test('insertLayer goes right above the active layer and selects it', () => {
  const p = createProject(args);
  insertLayer(p, createLayer({ id: 'L2', name: '층 2' }));
  setLayerVisible(p, 'L2', false);
  insertLayer(p, createLayer({ id: 'L3', name: '층 3' }), 'L1');
  assert.deepEqual(p.layers.map((l) => l.id), ['L1', 'L3', 'L2']);
  assert.equal(getActiveLayer(p).id, 'L3');
  assert.equal(getLayer(p, 'L2').visible, false);
});

test('removeLayer keeps at least one layer and selects the one below', () => {
  const p = createProject(args);
  assert.equal(removeLayer(p, 'L1'), false);
  insertLayer(p, createLayer({ id: 'L2', name: '층 2' }));
  assert.equal(removeLayer(p, 'L2'), true);
  assert.equal(p.activeLayerId, 'L1');
  assert.equal(p.layers.length, 1);
});

test('reorderLayer moves up and refuses past the edges', () => {
  const p = createProject(args);
  insertLayer(p, createLayer({ id: 'L2', name: '층 2' }));
  assert.equal(reorderLayer(p, 'L2', 1), false);
  assert.equal(reorderLayer(p, 'L2', -1), true);
  assert.deepEqual(p.layers.map((l) => l.id), ['L2', 'L1']);
});

test('resizeCanvas clamps the anchor and validates size', () => {
  const p = createProject(args);
  resizeCanvas(p, 64, 64);
  assert.equal(p.width, 64);
  assert.deepEqual(p.anchor, { x: 58, y: 63 });
  assert.throws(() => resizeCanvas(p, 300, 64), RangeError);
});

test('nextProjectName and nextLayerName fill the first gap', () => {
  assert.equal(nextProjectName(['작품 1', '작품 3']), '작품 2');
  assert.equal(nextProjectName([]), '작품 1');
  const p = createProject(args);
  assert.equal(nextLayerName(p), '층 2');
});

test('view and sheet: defaults, sheet projects and frame rects', () => {
  const p = createProject(args);
  assert.equal(p.view, 'iso');
  assert.equal(p.sheet, null);
  const s = createProject({ ...args, width: 96, height: 32, view: 'flat', sheet: { frameW: 24, frameH: 32, frames: 4 } });
  assert.equal(s.view, 'flat');
  assert.deepEqual(sheetFrameRect(s, 2), { x: 48, y: 0, w: 24, h: 32 });
  assert.throws(() => createProject({ ...args, width: 90, height: 32, sheet: { frameW: 24, frameH: 32, frames: 4 } }), RangeError);
});

test('resize re-divides a sheet into the same number of frames, or drops it', () => {
  const s = createProject({ ...args, width: 96, height: 32, view: 'flat', sheet: { frameW: 24, frameH: 32, frames: 4 } });
  resizeCanvas(s, 96, 40);
  assert.deepEqual(s.sheet, { frameW: 24, frameH: 40, frames: 4 });
  resizeCanvas(s, 128, 32);
  assert.deepEqual(s.sheet, { frameW: 32, frameH: 32, frames: 4 });
  resizeCanvas(s, 98, 32);
  assert.equal(s.sheet, null);
});
