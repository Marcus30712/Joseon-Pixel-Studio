import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHOGA, CHOGA_PARTS } from '../../src/parts/choga-house.js';
import { HOUSE } from '../../src/parts/house-dims.js';
import { GIWA_HOUSE_PARTS } from '../../src/parts/giwa-house.js';
import { JOSEON_PALETTE } from '../../src/core/palette.js';
import { createProject } from '../../src/core/project.js';
import { placePart } from '../../src/core/layers.js';
import { pxToHex } from '../../src/core/color.js';
import { paintedBounds, offPaletteColors } from './helpers.js';

const byId = new Map(CHOGA_PARTS.map((p) => [p.id, p]));
const EXPECTED = {
  'choga-roof': ['초가지붕', 'roof', 'stretch'],
  'mud-wall-front': ['흙벽 정면', 'wall', 'stretch'],
  'mud-wall-side': ['흙벽 측면', 'wall', 'fixed'],
  'mud-base': ['흙 기단', 'base', 'stretch'],
};

test('four choga parts with the planned ids, names, categories and kinds', () => {
  assert.equal(CHOGA_PARTS.length, 4);
  for (const [id, [name, category, kind]] of Object.entries(EXPECTED)) {
    const part = byId.get(id);
    assert.ok(part, id);
    assert.deepEqual([part.name, part.category, part.kind], [name, category, kind], id);
  }
});

test('choga parts use only palette colors', () => {
  const allowed = new Set(JOSEON_PALETTE.map((c) => c.hex));
  for (const part of CHOGA_PARTS) assert.deepEqual(offPaletteColors(part, allowed, pxToHex), []);
});

test('choga uses the house bay and a low 3-dot earth base', () => {
  assert.equal(CHOGA.BASE_Z, 3);
  for (const part of CHOGA_PARTS.filter((p) => p.kind === 'stretch')) {
    assert.deepEqual(part.step, HOUSE.STEP, part.id);
    assert.deepEqual([part.minSpans, part.maxSpans, part.defaultSpans], [HOUSE.MIN_SPANS, HOUSE.MAX_SPANS, HOUSE.DEFAULT_SPANS]);
  }
  // 같은 바닥 넓이의 돌 기단(6도트)보다 화면에서 정확히 3도트 낮다
  const height = (part) => {
    const b = paintedBounds(placePart(createProject({ id: 'p', name: 'x', width: 192, height: 192, now: 'T', firstLayerId: 'L1' }), part, 'b', 1));
    return b.bottom - b.top + 1;
  };
  const stone = GIWA_HOUSE_PARTS.find((p) => p.id === 'base-stone');
  assert.equal(height(byId.get('mud-base')), height(stone) - 3);
});

test('roof covers the wall and the wall sits on the base for 1~5 spans inside 192', () => {
  for (let n = HOUSE.MIN_SPANS; n <= HOUSE.MAX_SPANS; n++) {
    const p = createProject({ id: 'p', name: 'x', width: 192, height: 192, now: 'T', firstLayerId: 'L1' });
    const base = paintedBounds(placePart(p, byId.get('mud-base'), 'b', n));
    const side = paintedBounds(placePart(p, byId.get('mud-wall-side'), 's'));
    const wall = paintedBounds(placePart(p, byId.get('mud-wall-front'), 'w', n));
    const roof = paintedBounds(placePart(p, byId.get('choga-roof'), 'r', n));
    for (const b of [base, side, wall, roof]) {
      assert.ok(b.left >= 0 && b.top >= 0 && b.right < 192 && b.bottom < 192, `spans ${n}: ${JSON.stringify(b)}`);
    }
    assert.ok(roof.bottom > wall.top, `spans ${n}: roof must cover the wall top`);
    assert.ok(wall.bottom > base.top, `spans ${n}: wall must sit on the base`);
    assert.ok(roof.left <= side.left, `spans ${n}: roof reaches over the side wall`);
  }
});
