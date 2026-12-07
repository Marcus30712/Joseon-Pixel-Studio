import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VILLAGE_PARTS } from '../../src/parts/village.js';
import { CHOGA_PARTS } from '../../src/parts/choga-house.js';
import { HOUSE } from '../../src/parts/house-dims.js';
import { JOSEON_PALETTE } from '../../src/core/palette.js';
import { createProject } from '../../src/core/project.js';
import { placePart } from '../../src/core/layers.js';
import { renderPart } from '../../src/core/stretch.js';
import { pxToHex } from '../../src/core/color.js';
import { paintedBounds, offPaletteColors } from './helpers.js';

const byId = new Map([...VILLAGE_PARTS, ...CHOGA_PARTS].map((p) => [p.id, p]));
const EXPECTED = {
  'posts-open': ['기둥만 (벽 없음)', 'wall', 'stretch'],
  'inner-back-wall': ['뒷벽 안쪽 (벽 없는 집)', 'wall', 'stretch'],
  'jeongja-floor': ['정자 마루·난간', 'base', 'fixed'],
  'jeongja-posts': ['정자 기둥', 'wall', 'fixed'],
  'samo-roof': ['사모 기와지붕', 'roof', 'fixed'],
  jugi: ['주기 (술 깃발)', 'thing', 'fixed'],
  gamasot: ['가마솥 부뚜막', 'thing', 'fixed'],
  hwadeok: ['화덕', 'thing', 'fixed'],
  moru: ['모루', 'thing', 'fixed'],
  pulmu: ['풀무', 'thing', 'fixed'],
};
const project = () => createProject({ id: 'p', name: 'x', width: 192, height: 192, now: 'T', firstLayerId: 'L1' });
const inside = (b) => b.left >= 0 && b.top >= 0 && b.right < 192 && b.bottom < 192 && b.right >= b.left;

test('ten village parts with the planned ids, names, categories and kinds', () => {
  assert.equal(VILLAGE_PARTS.length, 10);
  for (const [id, [name, category, kind]] of Object.entries(EXPECTED)) {
    const part = byId.get(id);
    assert.ok(part, id);
    assert.deepEqual([part.name, part.category, part.kind], [name, category, kind], id);
  }
});

test('village parts use only palette colors', () => {
  const allowed = new Set(JOSEON_PALETTE.map((c) => c.hex));
  for (const part of VILLAGE_PARTS) assert.deepEqual(offPaletteColors(part, allowed, pxToHex), []);
});

test('open posts and the inner back wall stretch like the house, 1~5 bays', () => {
  for (const id of ['posts-open', 'inner-back-wall']) {
    const part = byId.get(id);
    assert.deepEqual(part.step, HOUSE.STEP, id);
    assert.deepEqual([part.minSpans, part.maxSpans, part.defaultSpans], [HOUSE.MIN_SPANS, HOUSE.MAX_SPANS, HOUSE.DEFAULT_SPANS], id);
  }
});

test('open posts leave the bay open (mostly see-through between the posts)', () => {
  const r = byId.get('posts-open').middle;
  const empty = r.data.filter((v) => !v).length;
  assert.ok(empty / r.data.length > 0.5, `only ${empty}/${r.data.length} empty`);
});

test('smithy: back wall, open posts and straw roof assemble on the earth base for 1~5 bays', () => {
  for (let n = HOUSE.MIN_SPANS; n <= HOUSE.MAX_SPANS; n++) {
    const p = project();
    const base = paintedBounds(placePart(p, byId.get('mud-base'), 'b', n));
    const back = paintedBounds(placePart(p, byId.get('inner-back-wall'), 'k', n));
    const posts = paintedBounds(placePart(p, byId.get('posts-open'), 'o', n));
    const roof = paintedBounds(placePart(p, byId.get('choga-roof'), 'r', n));
    for (const b of [base, back, posts, roof]) assert.ok(inside(b), `spans ${n}: ${JSON.stringify(b)}`);
    assert.ok(roof.bottom > posts.top, `spans ${n}: roof covers the posts`);
    assert.ok(posts.bottom > base.top, `spans ${n}: posts stand on the base`);
    assert.ok(back.top < posts.bottom && back.bottom > base.top, `spans ${n}: back wall sits behind the posts`);
  }
});

test('pavilion: floor, posts and pyramid roof stack inside a 192 canvas', () => {
  const p = project();
  const floor = paintedBounds(placePart(p, byId.get('jeongja-floor'), 'f'));
  const posts = paintedBounds(placePart(p, byId.get('jeongja-posts'), 'p'));
  const roof = paintedBounds(placePart(p, byId.get('samo-roof'), 'r'));
  for (const b of [floor, posts, roof]) assert.ok(inside(b), JSON.stringify(b));
  assert.ok(roof.bottom > posts.top, 'roof covers the posts');
  assert.ok(posts.bottom > floor.top, 'posts stand on the floor');
  const h = roof.bottom - roof.top + 1;
  assert.ok(h >= 20, `roof is a real pyramid (${h} dots tall)`);
});

test('village props placed at the anchor stay inside a 192 canvas', () => {
  for (const id of ['jugi', 'gamasot', 'hwadeok', 'moru', 'pulmu']) {
    const b = paintedBounds(placePart(project(), byId.get(id), 'x'));
    assert.ok(inside(b), `${id}: ${JSON.stringify(b)}`);
    assert.ok(renderPart(byId.get(id)).raster.data.filter(Boolean).length > 40, `${id} is drawn`);
  }
});
