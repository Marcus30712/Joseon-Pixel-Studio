import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FOOD_PARTS } from '../../src/parts/food.js';
import { JOSEON_PALETTE } from '../../src/core/palette.js';
import { createProject } from '../../src/core/project.js';
import { placePart } from '../../src/core/layers.js';
import { pxToHex } from '../../src/core/color.js';
import { offPaletteColors } from './helpers.js';

const EXPECTED = {
  cabbage: '배추', radish: '무', chili: '고추', 'rice-sack': '쌀가마니', sirutteok: '시루떡',
  songpyeon: '송편', yakgwa: '약과', gukbap: '국밥', makgeolli: '막걸리 사발', soban: '소반 상차림',
};

test('ten 16×16 food icons placed at the center', () => {
  assert.deepEqual(Object.fromEntries(FOOD_PARTS.map((p) => [p.id, p.name])), EXPECTED);
  for (const part of FOOD_PARTS) {
    assert.deepEqual([part.category, part.kind, part.place], ['food', 'fixed', 'center'], part.id);
    assert.deepEqual([part.pixels.w, part.pixels.h], [16, 16], part.id);
  }
});

test('food icons use only palette colors', () => {
  const allowed = new Set(JOSEON_PALETTE.map((c) => c.hex));
  for (const part of FOOD_PARTS) assert.deepEqual(offPaletteColors(part, allowed, pxToHex), []);
});

test('food icons keep a 1-dot empty margin and are not trivial', () => {
  for (const part of FOOD_PARTS) {
    const { w, h, data } = part.pixels;
    for (let i = 0; i < w; i++) {
      for (const [x, y] of [[i, 0], [i, h - 1], [0, i], [w - 1, i]]) assert.equal(data[y * w + x], 0, `${part.id} edge ${x},${y}`);
    }
    const colors = new Set([...data].filter(Boolean));
    assert.ok(data.filter(Boolean).length >= 40, `${part.id} too empty`);
    assert.ok(colors.size >= 3, `${part.id} needs at least 3 colors`);
  }
});

test('a food icon fills a 16×16 icon project exactly and sits centered on bigger ones', () => {
  const icon = createProject({ id: 'p', name: 'x', width: 16, height: 16, now: 'T', firstLayerId: 'L1', view: 'flat' });
  const a = placePart(icon, FOOD_PARTS[0], 'a');
  assert.deepEqual([a.x, a.y], [0, 0]);
  const big = createProject({ id: 'q', name: 'y', width: 64, height: 40, now: 'T', firstLayerId: 'L1' });
  const b = placePart(big, FOOD_PARTS[0], 'b');
  assert.deepEqual([b.x, b.y], [24, 12]);
});
