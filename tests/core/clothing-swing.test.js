import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLOTH_PARTS, CLOTH_BACK_PARTS, CLOTH_SWING_PARTS, CLOTH_SWING_BACK_PARTS, SHEET, inClothView } from '../../src/parts/clothing.js';
import { JOSEON_PALETTE } from '../../src/core/palette.js';
import { pxToHex } from '../../src/core/color.js';
import { offPaletteColors } from './helpers.js';

const SWING = [...CLOTH_SWING_PARTS, ...CLOTH_SWING_BACK_PARTS];
const byId = new Map(SWING.map((p) => [p.id, p]));
const at = (raster, i, x, y) => (x < 0 || y < 0 || x >= SHEET.frameW || y >= SHEET.frameH ? 0 : raster.data[y * raster.w + i * SHEET.frameW + x]);
function frameBounds(raster, i) {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity, count = 0;
  for (let y = 0; y < SHEET.frameH; y++) for (let x = 0; x < SHEET.frameW; x++) {
    if (!at(raster, i, x, y)) continue;
    count++;
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  return { left, right, top, bottom, count };
}

test('every walk part has a swing partner, front and back', () => {
  assert.equal(CLOTH_SWING_PARTS.length, CLOTH_PARTS.length);
  assert.equal(CLOTH_SWING_BACK_PARTS.length, CLOTH_BACK_PARTS.length);
  for (const f of CLOTH_PARTS) {
    const s = byId.get(`${f.id}-swing`);
    const b = byId.get(`${f.id}-swing-back`);
    assert.ok(s && b, f.id);
    assert.equal(s.name, `${f.name} (휘두르기)`);
    assert.equal(b.name, `${f.name} (휘두르기·뒤)`);
    for (const p of [s, b]) assert.deepEqual([p.category, p.place, p.frames, p.pixels.w, p.pixels.h, p.action], ['cloth', 'origin', 4, 96, 32, 'swing'], p.id);
    assert.deepEqual([s.facing, b.facing], ['front', 'back']);
  }
});

test('cloth views: each walk/swing × front/back view shows exactly nine parts', () => {
  const all = [...CLOTH_PARTS, ...CLOTH_BACK_PARTS, ...SWING];
  for (const action of ['walk', 'swing']) {
    for (const facing of ['front', 'back']) {
      const shown = all.filter((p) => inClothView(p, { action, facing }));
      assert.equal(shown.length, 9, `${action}/${facing}`);
      assert.ok(shown.every((p) => p.action === action && p.facing === facing));
    }
  }
});

test('swing parts use only palette colors', () => {
  const allowed = new Set(JOSEON_PALETTE.map((c) => c.hex));
  for (const part of SWING) assert.deepEqual(offPaletteColors(part, allowed, pxToHex), []);
});

test('the swing body keeps its stance (legs still) while the frames differ', () => {
  for (const id of ['body-base-swing', 'body-base-swing-back']) {
    const body = byId.get(id).pixels;
    const shapes = new Set();
    for (let i = 0; i < SHEET.frames; i++) {
      const b = frameBounds(body, i);
      assert.ok(b.count > 150 && b.left >= 2 && b.right <= SHEET.frameW - 3, `${id} frame ${i}: ${JSON.stringify(b)}`);
      for (let y = 24; y < SHEET.frameH; y++) for (let x = 0; x < SHEET.frameW; x++) {
        assert.equal(at(body, i, x, y), at(body, 0, x, y), `${id} frame ${i} leg dot ${x},${y}`);
      }
      shapes.add(Array.from({ length: 24 * 32 }, (_, k) => at(body, i, k % 24, Math.floor(k / 24))).join(','));
    }
    assert.equal(shapes.size, 4, `${id}: every frame differs`);
  }
});

test('swing clothes stay inside their frame and near the body', () => {
  for (const facing of ['', '-back']) {
    const body = byId.get(`body-base-swing${facing}`).pixels;
    for (const part of SWING.filter((p) => p.id.endsWith(`-swing${facing}`) && !p.id.startsWith('body-base'))) {
      const margin = part.id.startsWith('hapjukseon') ? 4 : 2;
      for (let i = 0; i < SHEET.frames; i++) {
        const b = frameBounds(body, i);
        const c = frameBounds(part.pixels, i);
        assert.ok(c.count > 0, `${part.id} frame ${i} drawn`);
        assert.ok(c.left >= 2 && c.right <= SHEET.frameW - 3, `${part.id} frame ${i} gutter: ${c.left}..${c.right}`);
        assert.ok(c.left >= b.left - margin && c.right <= b.right + margin && c.top >= Math.max(0, b.top - margin) && c.bottom <= b.bottom + margin,
          `${part.id} frame ${i}: cloth ${JSON.stringify(c)} body ${JSON.stringify(b)}`);
      }
    }
  }
});

test('the fan stays in the hand every frame and opens wide in frame 2', () => {
  for (const facing of ['', '-back']) {
    const body = byId.get(`body-base-swing${facing}`).pixels;
    const fan = byId.get(`hapjukseon-swing${facing}`).pixels;
    const counts = [];
    for (let i = 0; i < SHEET.frames; i++) {
      let touching = false;
      let n = 0;
      for (let y = 0; y < SHEET.frameH; y++) for (let x = 0; x < SHEET.frameW; x++) {
        if (!at(fan, i, x, y)) continue;
        n++;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (at(body, i, x + dx, y + dy)) touching = true;
      }
      assert.ok(touching, `fan${facing} frame ${i} touches the body (hand)`);
      counts.push(n);
    }
    assert.ok(counts[2] >= 2 * Math.max(counts[0], counts[3]), `fan${facing} opens in frame 2: ${counts}`);
  }
});

test('swing hats keep their shape in every frame', () => {
  for (const id of ['head-towel', 'gat', 'paeraengi', 'satgat'].flatMap((h) => [`${h}-swing`, `${h}-swing-back`])) {
    const shapes = new Set();
    for (let i = 0; i < SHEET.frames; i++) {
      const b = frameBounds(byId.get(id).pixels, i);
      const rows = [];
      for (let y = b.top; y <= b.bottom; y++) {
        const row = [];
        for (let x = b.left; x <= b.right; x++) row.push(at(byId.get(id).pixels, i, x, y));
        rows.push(row.join(','));
      }
      shapes.add(rows.join('/'));
    }
    assert.equal(shapes.size, 1, `${id} changes shape between frames`);
  }
});
