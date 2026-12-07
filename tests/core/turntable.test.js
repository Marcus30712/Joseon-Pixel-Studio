import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderTurntable, TURN_FRAMES } from '../../src/core/turntable.js';
import { TURNTABLE_MODELS, turntableFor } from '../../src/parts/turntable-models.js';
import { THING_PARTS } from '../../src/parts/things.js';
import { JOSEON_PALETTE } from '../../src/core/palette.js';
import { pxToHex } from '../../src/core/color.js';

const IDS = ['jar-large', 'jar-small', 'jige', 'straw-bundle', 'rice-stack', 'woodpile', 'well', 'pyeongsang', 'mortar', 'millstone', 'lantern'];
const cache = new Map();
const turn = (id) => { if (!cache.has(id)) cache.set(id, turntableFor(id)); return cache.get(id); };
const mask = (r) => Array.from(r.data, (v) => (v ? 1 : 0));
const luminance = (px) => ((px >>> 16) & 255) * 0.3 + ((px >>> 8) & 255) * 0.59 + (px & 255) * 0.11;

test('eleven things can spin; long walls and fences cannot', () => {
  assert.deepEqual(Object.keys(TURNTABLE_MODELS).sort(), [...IDS].sort());
  for (const part of THING_PARTS) assert.equal(turntableFor(part.id) !== null, IDS.includes(part.id), part.id);
  assert.equal(TURN_FRAMES, 8);
});

test('every spin has eight same-size frames, all drawn, palette colors only', () => {
  const allowed = new Set(JOSEON_PALETTE.map((c) => c.hex));
  for (const id of IDS) {
    const t = turn(id);
    assert.equal(t.frames.length, 8, id);
    assert.ok(t.frameW <= 72 && t.frameH <= 72, `${id} ${t.frameW}x${t.frameH}`);
    for (const f of t.frames) {
      assert.deepEqual([f.w, f.h], [t.frameW, t.frameH], id);
      assert.ok(f.data.filter(Boolean).length > 40, `${id} frame drawn`);
      for (const px of f.data) if (px) assert.ok(allowed.has(pxToHex(px)), `${id}: ${pxToHex(px)}`);
    }
  }
});

test('odd-shaped things look different as they turn', () => {
  for (const id of ['jige', 'woodpile', 'well', 'pyeongsang', 'lantern', 'millstone']) {
    const t = turn(id);
    const shapes = new Set(t.frames.map((f) => mask(f).join('')));
    assert.ok(shapes.size >= 3, `${id}: only ${shapes.size} different outlines`);
  }
});

test('a round jar keeps its outline while turning (within a few dots)', () => {
  const t = turn('jar-large');
  const m0 = mask(t.frames[0]);
  for (const f of t.frames) {
    const diff = mask(f).reduce((n, v, i) => n + (v !== m0[i] ? 1 : 0), 0);
    assert.ok(diff <= 6, `outline changed by ${diff} dots`);
  }
});

test('the light stays put: the right half of a jar is brighter than the left in every frame', () => {
  const t = turn('jar-large');
  for (const f of t.frames) {
    let left = 0, right = 0, nl = 0, nr = 0;
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
      const v = f.data[y * f.w + x];
      if (!v) continue;
      if (x < f.w / 2) { left += luminance(v); nl++; } else { right += luminance(v); nr++; }
    }
    assert.ok(right / nr > left / nl, `right ${right / nr} vs left ${left / nl}`);
  }
});

test('renderTurntable works on a tiny hand-made model', () => {
  const t = renderTurntable((m) => { m.box(0, 4, 0, 2, 0, 3, () => '나무'); }, { center: [2, 1] });
  assert.equal(t.frames.length, 8);
  assert.ok(t.frames.every((f) => f.data.some(Boolean)));
});
