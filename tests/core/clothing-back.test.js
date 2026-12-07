import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLOTH_PARTS, CLOTH_BACK_PARTS, SHEET } from '../../src/parts/clothing.js';
import { JOSEON_PALETTE, COLOR } from '../../src/core/palette.js';
import { parseHex, pxToHex } from '../../src/core/color.js';
import { offPaletteColors } from './helpers.js';

const front = new Map(CLOTH_PARTS.map((p) => [p.id, p]));
const back = new Map(CLOTH_BACK_PARTS.map((p) => [p.id, p]));
const body = back.get('body-base-back');

const at = (raster, i, x, y) => raster.data[y * raster.w + i * SHEET.frameW + x];
function frameBounds(raster, i) {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity, count = 0;
  for (let y = 0; y < SHEET.frameH; y++) for (let x = 0; x < SHEET.frameW; x++) {
    if (!at(raster, i, x, y)) continue;
    count++;
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  return { left, right, top, bottom, count };
}

test('every front cloth part has a back partner (same id + -back, name + (뒤))', () => {
  assert.equal(CLOTH_BACK_PARTS.length, CLOTH_PARTS.length);
  for (const f of CLOTH_PARTS) {
    const b = back.get(`${f.id}-back`);
    assert.ok(b, `${f.id}-back`);
    assert.equal(b.name, `${f.name} (뒤)`);
    assert.deepEqual([b.category, b.kind, b.place, b.frames, b.pixels.w, b.pixels.h], ['cloth', 'fixed', 'origin', 4, 96, 32], b.id);
  }
});

test('back parts use only palette colors', () => {
  const allowed = new Set(JOSEON_PALETTE.map((c) => c.hex));
  for (const part of CLOTH_BACK_PARTS) assert.deepEqual(offPaletteColors(part, allowed, pxToHex), []);
});

test('the back body walks with the same steps as the front body', () => {
  const frontBody = front.get('body-base');
  const shapes = new Set();
  for (let i = 0; i < SHEET.frames; i++) {
    const b = frameBounds(body.pixels, i);
    assert.ok(b.count > 150 && b.left >= 2 && b.right <= SHEET.frameW - 3, `frame ${i}: ${JSON.stringify(b)}`);
    // 다리(22줄 아래)는 앞모습과 같은 자리를 밟는다
    for (let y = 22; y < SHEET.frameH; y++) {
      for (let x = 0; x < SHEET.frameW; x++) {
        assert.equal(!!at(body.pixels, i, x, y), !!at(frontBody.pixels, i, x, y), `frame ${i} leg dot ${x},${y}`);
      }
    }
    shapes.add(Array.from({ length: SHEET.frameH * SHEET.frameW }, (_, k) => at(body.pixels, i, k % 24, Math.floor(k / 24))).join(','));
  }
  assert.ok(shapes.size >= 3, 'walk frames must differ');
});

test('from behind there is no face: the head is mostly hair', () => {
  const skin = new Set([parseHex(COLOR['살빛']), parseHex(COLOR['살빛 그늘'])]);
  const skinInHead = (raster, i) => {
    let n = 0;
    for (let y = 6; y <= 10; y++) for (let x = 7; x <= 16; x++) if (skin.has(at(raster, i, x, y))) n++;
    return n;
  };
  for (let i = 0; i < SHEET.frames; i++) {
    assert.ok(skinInHead(front.get('body-base').pixels, i) >= 20, `front frame ${i} shows a face`);
    assert.ok(skinInHead(body.pixels, i) <= 4, `back frame ${i}: ${skinInHead(body.pixels, i)} skin dots in the head`);
  }
});

test('back clothes stay inside their frame and near the body', () => {
  for (const part of CLOTH_BACK_PARTS.filter((p) => p !== body)) {
    const margin = part.id === 'hapjukseon-back' ? 4 : 2;
    for (let i = 0; i < SHEET.frames; i++) {
      const b = frameBounds(body.pixels, i);
      const c = frameBounds(part.pixels, i);
      assert.ok(c.count > 0, `${part.id} frame ${i} drawn`);
      assert.ok(c.left >= 2 && c.right <= SHEET.frameW - 3, `${part.id} frame ${i} gutter: ${c.left}..${c.right}`);
      assert.ok(c.left >= b.left - margin && c.right <= b.right + margin && c.top >= Math.max(0, b.top - margin) && c.bottom <= b.bottom + margin,
        `${part.id} frame ${i}: cloth ${JSON.stringify(c)} body ${JSON.stringify(b)}`);
    }
  }
});

test('back hats only bob with the body', () => {
  for (const id of ['head-towel-back', 'gat-back', 'paeraengi-back', 'satgat-back']) {
    const shapes = new Set();
    for (let i = 0; i < SHEET.frames; i++) {
      const b = frameBounds(back.get(id).pixels, i);
      const rows = [];
      for (let y = b.top; y <= b.bottom; y++) {
        const row = [];
        for (let x = b.left; x <= b.right; x++) row.push(at(back.get(id).pixels, i, x, y));
        rows.push(row.join(','));
      }
      shapes.add(rows.join('/'));
    }
    assert.equal(shapes.size, 1, `${id} changes shape between frames`);
  }
});
