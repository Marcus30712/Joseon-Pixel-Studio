import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOUSE, GIWA_HOUSE_PARTS } from '../../src/parts/giwa-house.js';
import { JOSEON_PALETTE } from '../../src/core/palette.js';
import { renderPart } from '../../src/core/stretch.js';
import { createProject } from '../../src/core/project.js';
import { placePart } from '../../src/core/layers.js';
import { pxToHex } from '../../src/core/color.js';

const byId = new Map(GIWA_HOUSE_PARTS.map((p) => [p.id, p]));
const EXPECTED = {
  'giwa-roof-matbae': ['roof', 'stretch'],
  'wall-front': ['wall', 'stretch'],
  'wall-side': ['wall', 'fixed'],
  'door-ttisal': ['opening', 'fixed'],
  'window-ttisal': ['opening', 'fixed'],
  'base-stone': ['base', 'stretch'],
  toenmaru: ['base', 'stretch'],
  chimney: ['etc', 'fixed'],
  daetdol: ['etc', 'fixed'],
};

test('HOUSE dimensions', () => {
  assert.deepEqual(HOUSE.STEP, { dx: 24, dy: -12 });
  assert.ok(HOUSE.COLUMN_HEIGHT >= 40);
  assert.deepEqual([HOUSE.MIN_SPANS, HOUSE.MAX_SPANS, HOUSE.DEFAULT_SPANS], [1, 5, 3]);
});

test('nine parts with the planned ids, categories and kinds', () => {
  assert.equal(GIWA_HOUSE_PARTS.length, 9);
  assert.equal(byId.size, 9);
  for (const [id, [category, kind]] of Object.entries(EXPECTED)) {
    const part = byId.get(id);
    assert.ok(part, id);
    assert.equal(part.category, category, id);
    assert.equal(part.kind, kind, id);
    assert.equal(typeof part.name, 'string');
  }
});

test('every pixel uses a palette color', () => {
  const allowed = new Set(JOSEON_PALETTE.map((c) => c.hex));
  for (const part of GIWA_HOUSE_PARTS) {
    for (const key of ['pixels', 'start', 'middle', 'end']) {
      if (!part[key]) continue;
      for (const px of part[key].data) {
        if (px) assert.ok(allowed.has(pxToHex(px)), `${part.id}.${key}: ${pxToHex(px)}`);
      }
    }
  }
});

test('stretch parts follow the house step and span limits', () => {
  for (const part of GIWA_HOUSE_PARTS.filter((p) => p.kind === 'stretch')) {
    assert.deepEqual(part.step, HOUSE.STEP, part.id);
    assert.equal(part.minSpans, HOUSE.MIN_SPANS);
    assert.equal(part.maxSpans, HOUSE.MAX_SPANS);
    assert.equal(part.defaultSpans, HOUSE.DEFAULT_SPANS);
  }
  for (const id of ['door-ttisal', 'window-ttisal', 'toenmaru']) {
    assert.deepEqual(byId.get(id).step, HOUSE.STEP, id);
  }
});

test('front wall is at least a column tall', () => {
  assert.ok(renderPart(byId.get('wall-front'), 1).raster.h >= HOUSE.COLUMN_HEIGHT);
});

function bounds(layer) {
  let top = Infinity, bottom = -Infinity, left = Infinity, right = -Infinity;
  const { w, h, data } = layer.raster;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!data[y * w + x]) continue;
      top = Math.min(top, y + layer.y);
      bottom = Math.max(bottom, y + layer.y);
      left = Math.min(left, x + layer.x);
      right = Math.max(right, x + layer.x);
    }
  }
  return { top, bottom, left, right };
}

test('base, wall and roof assemble inside a 192 canvas for 1~5 spans', () => {
  for (let n = HOUSE.MIN_SPANS; n <= HOUSE.MAX_SPANS; n++) {
    const p = createProject({ id: 'p', name: 'x', width: 192, height: 192, now: 'T', firstLayerId: 'L1' });
    const base = bounds(placePart(p, byId.get('base-stone'), 'b', n));
    const wall = bounds(placePart(p, byId.get('wall-front'), 'w', n));
    const roof = bounds(placePart(p, byId.get('giwa-roof-matbae'), 'r', n));
    for (const b of [base, wall, roof]) {
      assert.ok(b.left >= 0 && b.top >= 0 && b.right < 192 && b.bottom < 192, `spans ${n}: ${JSON.stringify(b)}`);
    }
    assert.ok(roof.bottom > wall.top, `spans ${n}: roof must cover the wall top`);
    assert.ok(wall.bottom > base.top, `spans ${n}: wall must sit on the base`);
  }
});

test('fixed parts placed at the anchor stay inside a 192 canvas', () => {
  for (const id of ['wall-side', 'door-ttisal', 'window-ttisal', 'chimney', 'daetdol']) {
    const p = createProject({ id: 'p', name: 'x', width: 192, height: 192, now: 'T', firstLayerId: 'L1' });
    const b = bounds(placePart(p, byId.get(id), 'f'));
    assert.ok(b.left >= 0 && b.top >= 0 && b.right < 192 && b.bottom < 192, `${id}: ${JSON.stringify(b)}`);
  }
});
