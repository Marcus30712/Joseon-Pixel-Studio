import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THING_PARTS, FENCE } from '../../src/parts/things.js';
import { ALL_PARTS } from '../../src/parts/index.js';
import { JOSEON_PALETTE } from '../../src/core/palette.js';
import { createProject } from '../../src/core/project.js';
import { placePart } from '../../src/core/layers.js';
import { pxToHex } from '../../src/core/color.js';
import { paintedBounds, offPaletteColors } from './helpers.js';

const EXPECTED = {
  'jar-large': ['큰 항아리', 'fixed'],
  'jar-small': ['작은 항아리', 'fixed'],
  jige: ['지게', 'fixed'],
  'straw-bundle': ['짚단', 'fixed'],
  'rice-stack': ['볏가리', 'fixed'],
  woodpile: ['장작더미', 'fixed'],
  well: ['우물', 'fixed'],
  pyeongsang: ['평상', 'fixed'],
  mortar: ['절구', 'fixed'],
  millstone: ['맷돌', 'fixed'],
  lantern: ['등롱', 'fixed'],
  'stone-wall': ['돌담', 'stretch'],
  'brush-fence': ['싸리 울타리', 'stretch'],
};
const byId = new Map(THING_PARTS.map((p) => [p.id, p]));
const project = (size = 192) => createProject({ id: 'p', name: 'x', width: size, height: size, now: 'T', firstLayerId: 'L1' });
const inside = (b, size = 192) => b.left >= 0 && b.top >= 0 && b.right < size && b.bottom < size && b.right >= b.left;

test('thirteen thing parts with the planned ids, names and kinds', () => {
  assert.equal(THING_PARTS.length, 13);
  for (const [id, [name, kind]] of Object.entries(EXPECTED)) {
    const part = byId.get(id);
    assert.ok(part, id);
    assert.deepEqual([part.name, part.category, part.kind], [name, 'thing', kind], id);
  }
});

test('thing parts use only palette colors', () => {
  const allowed = new Set(JOSEON_PALETTE.map((c) => c.hex));
  for (const part of THING_PARTS) assert.deepEqual(offPaletteColors(part, allowed, pxToHex), []);
});

test('walls and fences stretch along the front, 1~6 spans, 2 by default', () => {
  assert.deepEqual(FENCE, { STEP: { dx: 24, dy: -12 }, MIN_SPANS: 1, MAX_SPANS: 6, DEFAULT_SPANS: 2 });
  for (const id of ['stone-wall', 'brush-fence']) {
    const part = byId.get(id);
    assert.deepEqual(part.step, FENCE.STEP, id);
    assert.deepEqual([part.minSpans, part.maxSpans, part.defaultSpans], [1, 6, 2], id);
  }
});

test('thing parts placed at the anchor stay inside a 192 canvas (6-span walls inside 256)', () => {
  for (const part of THING_PARTS) {
    const spansList = part.kind === 'stretch' ? [1, 2, 3, 4, 5] : [undefined];
    for (const n of spansList) {
      const b = paintedBounds(placePart(project(), part, 'f', n));
      assert.ok(inside(b), `${part.id} ${n ?? ''}: ${JSON.stringify(b)}`);
    }
    if (part.kind === 'stretch') {
      const b = paintedBounds(placePart(project(256), part, 'f', 6));
      assert.ok(inside(b, 256), `${part.id} 6: ${JSON.stringify(b)}`);
    }
  }
});

test('a large jar is about waist high next to a 32-dot person', () => {
  const b = paintedBounds(placePart(project(), byId.get('jar-large'), 'j'));
  const h = b.bottom - b.top + 1;
  assert.ok(h >= 14 && h <= 24, `jar height ${h}`);
});

test('ALL_PARTS holds every set with unique ids', () => {
  const ids = ALL_PARTS.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of Object.keys(EXPECTED)) assert.ok(ids.includes(id), id);
  assert.ok(ids.includes('giwa-roof-matbae'));
});
