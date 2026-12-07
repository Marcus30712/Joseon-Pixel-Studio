import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderTurntable, TURN_FRAMES } from '../../src/core/turntable.js';
import { TURNTABLE_MODELS, turntableFor } from '../../src/parts/turntable-models.js';
import { THING_PARTS } from '../../src/parts/things.js';
import { MORE_THING_PARTS } from '../../src/parts/more-things.js';
import { JOSEON_PALETTE } from '../../src/core/palette.js';
import { pxToHex } from '../../src/core/color.js';

const IDS = ['jar-large', 'jar-small', 'jige', 'straw-bundle', 'rice-stack', 'woodpile', 'well', 'pyeongsang', 'mortar', 'millstone', 'lantern'];
// v0.7.0 새 물건 18개는 tests/core/more-things.test.js에서 따로 본다
const MORE_IDS = MORE_THING_PARTS.map((p) => p.id);
const cache = new Map();
const turn = (id) => { if (!cache.has(id)) cache.set(id, turntableFor(id)); return cache.get(id); };
const mask = (r) => Array.from(r.data, (v) => (v ? 1 : 0));
const luminance = (px) => ((px >>> 16) & 255) * 0.3 + ((px >>> 8) & 255) * 0.59 + (px & 255) * 0.11;

test('eleven old things and every new thing can spin; long walls and fences cannot', () => {
  assert.deepEqual(Object.keys(TURNTABLE_MODELS).sort(), [...IDS, ...MORE_IDS].sort());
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

// ── v0.7.0: 새 물건을 위한 도구 ──
const hexOf = (f) => new Set(Array.from(f.data).filter(Boolean).map(pxToHex));
const family = (...names) => new Set(names.map((n) => JOSEON_PALETTE.find((c) => c.name === n).hex));
const subset = (a, b) => [...a].every((x) => b.has(x));

test('the turntable tells where the world origin (front-bottom corner) lands in frame 0', () => {
  const t = renderTurntable((m) => { m.box(0, 6, 0, 4, 0, 5, () => '나무'); }, { center: [3, 2] });
  const { x, y } = t.origin;
  const f = t.frames[0];
  assert.ok(f.data[y * f.w + x], 'origin dot is painted');
  for (let yy = y + 1; yy < f.h; yy++) for (let xx = 0; xx < f.w; xx++) assert.equal(f.data[yy * f.w + xx], 0, `dot below origin at ${xx},${yy}`);
});

test('an ellipsoid (ball) keeps a round outline while turning and is lit from the right', () => {
  const t = renderTurntable((m) => { m.ellipsoid(6, 6, 6, 5, 5, 5, () => '나무'); }, { center: [6, 6] });
  const m0 = mask(t.frames[0]);
  for (const f of t.frames) {
    assert.ok(f.data.filter(Boolean).length > 40);
    const diff = mask(f).reduce((n, v, i) => n + (v !== m0[i] ? 1 : 0), 0);
    assert.ok(diff <= 6, `outline changed by ${diff}`);
  }
  assert.ok(hexOf(t.frames[0]).has(JOSEON_PALETTE.find((c) => c.name === '밝은 나무').hex), 'has a lit side');
});

test('a standing panel has two painted sides: front side in frame 0, back side half a turn later', () => {
  const t = renderTurntable((m) => {
    m.panel([0, 0], [8, 0], 0, 6, (side) => (side === 'a' ? '청' : '적'));
  }, { center: [4, 0] });
  for (const f of t.frames) assert.ok(f.data.some(Boolean), 'drawn in every frame (edge-on too)');
  assert.ok(subset(hexOf(t.frames[0]), family('청', '삼청')), 'frame 0 shows side a');
  assert.ok(subset(hexOf(t.frames[4]), family('장단', '적', '석간주')), 'frame 4 shows side b');
});

test('a rod can have flat painted ends (a wheel seen face-on)', () => {
  const wheel = (cap) => renderTurntable((m) => {
    m.rod([6, 0, 6], [6, 1, 6], 5, () => '나무', cap ? { cap: () => '적' } : undefined);
  }, { center: [6, 0.5] });
  const reds = family('장단', '적', '석간주');
  const count = (t) => Array.from(t.frames[0].data).filter((px) => px && reds.has(pxToHex(px))).length;
  assert.equal(count(wheel(false)), 0);
  assert.ok(count(wheel(true)) >= 40, `red face dots ${count(wheel(true))}`);
});

test('greens and white plaster also get light and shade (not one flat color)', () => {
  for (const name of ['양록', '하엽', '뇌록', '회벽', '회벽 그늘']) {
    const t = renderTurntable((m) => { m.ellipsoid(5, 5, 5, 4, 4, 4, () => name); }, { center: [5, 5] });
    assert.ok(hexOf(t.frames[0]).size >= 2, `${name}: ${[...hexOf(t.frames[0])]}`);
  }
});

test('hasTurntable answers without drawing (the layer sheet only needs yes/no)', async () => {
  const { hasTurntable } = await import('../../src/parts/turntable-models.js');
  assert.equal(hasTurntable('dalguji'), true);
  assert.equal(hasTurntable('stone-wall'), false);
  assert.equal(hasTurntable(undefined), false);
});
