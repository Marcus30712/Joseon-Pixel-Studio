import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCompositor } from '../../src/core/compositor.js';
import { createProject, insertLayer, createLayer, getLayer, setLayerVisible } from '../../src/core/project.js';
import { paintPoints, compositeLayers, moveLayer } from '../../src/core/layers.js';
import { A, B, C } from './helpers.js';

function setup() {
  const p = createProject({ id: 'p', name: '작품 1', width: 16, height: 16, now: 'T', firstLayerId: 'L1' });
  paintPoints(getLayer(p, 'L1'), [[1, 1], [2, 2]], A, 16, 16, 1);
  insertLayer(p, createLayer({ id: 'L2', name: '층 2' }));
  paintPoints(getLayer(p, 'L2'), [[2, 2]], B, 16, 16, 1);
  insertLayer(p, createLayer({ id: 'L3', name: '층 3' }));
  paintPoints(getLayer(p, 'L3'), [[3, 3]], C, 16, 16, 1);
  p.activeLayerId = 'L2';
  return p;
}

const same = (a, b) => assert.deepEqual([...a.data], [...b.data]);

test('painting the active layer reuses the caches', () => {
  const p = setup();
  const comp = createCompositor();
  same(comp.composite(p), compositeLayers(p));
  const builds = comp.stats.fullBuilds;
  paintPoints(getLayer(p, 'L2'), [[5, 5], [3, 3]], B, 16, 16, 1);
  comp.invalidate({ layerId: 'L2' });
  same(comp.composite(p), compositeLayers(p));
  assert.equal(comp.stats.fullBuilds, builds);
});

test('changing the active layer, visibility or position rebuilds', () => {
  const p = setup();
  const comp = createCompositor();
  comp.composite(p);
  let builds = comp.stats.fullBuilds;
  p.activeLayerId = 'L1';
  same(comp.composite(p), compositeLayers(p));
  assert.equal(comp.stats.fullBuilds, builds + 1);
  builds = comp.stats.fullBuilds;
  setLayerVisible(p, 'L3', false);
  same(comp.composite(p), compositeLayers(p));
  assert.equal(comp.stats.fullBuilds, builds + 1);
  moveLayer(getLayer(p, 'L2'), 1, 0);
  same(comp.composite(p), compositeLayers(p));
});

test('replacing a non-active raster or invalidate all rebuilds', () => {
  const p = setup();
  const comp = createCompositor();
  comp.composite(p);
  const l3 = getLayer(p, 'L3');
  l3.raster = { ...l3.raster, data: l3.raster.data.slice() };
  l3.raster.data[0] = A;
  same(comp.composite(p), compositeLayers(p));
  paintPoints(getLayer(p, 'L1'), [[9, 9]], C, 16, 16, 1); // in-place edit on a non-active layer
  comp.invalidate('all');
  same(comp.composite(p), compositeLayers(p));
  paintPoints(getLayer(p, 'L1'), [[10, 10]], C, 16, 16, 1);
  comp.invalidate({ layerId: 'L1' });
  same(comp.composite(p), compositeLayers(p));
});
