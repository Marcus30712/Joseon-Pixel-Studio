import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLOTH_PARTS, SHEET } from '../../src/parts/clothing.js';
import { JOSEON_PALETTE } from '../../src/core/palette.js';
import { createProject, sheetFrameRect } from '../../src/core/project.js';
import { placePart } from '../../src/core/layers.js';
import { pxToHex } from '../../src/core/color.js';
import { offPaletteColors } from './helpers.js';

const EXPECTED = {
  'body-base': '기본 몸', 'farmer-clothes': '농부 바지저고리', 'head-towel': '머릿수건', 'seonbi-dopo': '선비 도포',
  gat: '갓', 'chima-jeogori': '치마저고리', paeraengi: '패랭이', satgat: '삿갓', hapjukseon: '합죽선',
};
const byId = new Map(CLOTH_PARTS.map((p) => [p.id, p]));
const body = byId.get('body-base');

/** 프레임 i 안의 칠해진 도트 범위 (프레임 좌표) */
function frameBounds(raster, i) {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity, count = 0;
  for (let y = 0; y < SHEET.frameH; y++) {
    for (let x = 0; x < SHEET.frameW; x++) {
      if (!raster.data[y * raster.w + i * SHEET.frameW + x]) continue;
      count++;
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
  }
  return { left, right, top, bottom, count };
}
const framePixels = (raster, i) => {
  const out = [];
  for (let y = 0; y < SHEET.frameH; y++) for (let x = 0; x < SHEET.frameW; x++) out.push(raster.data[y * raster.w + i * SHEET.frameW + x]);
  return out.join(',');
};

test('nine cloth parts: 96×32 walk sheets placed at the origin', () => {
  assert.deepEqual(SHEET, { frameW: 24, frameH: 32, frames: 4 });
  assert.deepEqual(Object.fromEntries(CLOTH_PARTS.map((p) => [p.id, p.name])), EXPECTED);
  for (const part of CLOTH_PARTS) {
    assert.deepEqual([part.category, part.kind, part.place], ['cloth', 'fixed', 'origin'], part.id);
    assert.deepEqual([part.pixels.w, part.pixels.h], [96, 32], part.id);
  }
});

test('cloth parts use only palette colors', () => {
  const allowed = new Set(JOSEON_PALETTE.map((c) => c.hex));
  for (const part of CLOTH_PARTS) assert.deepEqual(offPaletteColors(part, allowed, pxToHex), []);
});

test('the base body walks: every frame drawn, away from the frame edges, frames differ', () => {
  const seen = new Set();
  for (let i = 0; i < SHEET.frames; i++) {
    const b = frameBounds(body.pixels, i);
    assert.ok(b.count > 150, `frame ${i} drawn`);
    assert.ok(b.left >= 2 && b.right <= SHEET.frameW - 3, `frame ${i} keeps off the side edges: ${JSON.stringify(b)}`);
    const w = b.right - b.left + 1;
    const h = b.bottom - b.top + 1;
    assert.ok(w <= 20 && h >= 26, `frame ${i} is about 20×32: ${w}×${h}`);
    seen.add(framePixels(body.pixels, i));
  }
  assert.ok(seen.size >= 3, 'walk frames must differ');
});

test('cloth pixels stay inside their frame, near the body', () => {
  for (const part of CLOTH_PARTS.filter((p) => p !== body)) {
    const margin = part.id === 'hapjukseon' ? 4 : 2;
    for (let i = 0; i < SHEET.frames; i++) {
      const b = frameBounds(body.pixels, i);
      const c = frameBounds(part.pixels, i);
      assert.ok(c.count > 0, `${part.id} frame ${i} drawn`);
      assert.ok(c.left >= b.left - margin && c.right <= b.right + margin && c.top >= Math.max(0, b.top - margin) && c.bottom <= b.bottom + margin,
        `${part.id} frame ${i}: cloth ${JSON.stringify(c)} body ${JSON.stringify(b)}`);
    }
  }
});

test('placed on a walk-sheet project every cloth part lines up with frame 0', () => {
  const p = createProject({ id: 'p', name: 's', width: 96, height: 32, now: 'T', firstLayerId: 'L1', view: 'flat', sheet: SHEET });
  for (const part of CLOTH_PARTS) {
    const layer = placePart(p, part, part.id);
    assert.deepEqual([layer.x, layer.y], [0, 0], part.id);
  }
  assert.deepEqual(sheetFrameRect(p, 3), { x: 72, y: 0, w: 24, h: 32 });
});

test('hats only bob with the body: same shape in every frame (nothing cut at the top)', () => {
  for (const id of ['head-towel', 'gat', 'paeraengi', 'satgat']) {
    const shapes = new Set();
    for (let i = 0; i < SHEET.frames; i++) {
      const b = frameBounds(byId.get(id).pixels, i);
      const rows = [];
      for (let y = b.top; y <= b.bottom; y++) {
        const row = [];
        for (let x = b.left; x <= b.right; x++) row.push(byId.get(id).pixels.data[y * 96 + i * SHEET.frameW + x]);
        rows.push(row.join(','));
      }
      shapes.add(rows.join('/'));
    }
    assert.equal(shapes.size, 1, `${id} changes shape between frames`);
  }
});

test('every walk-sheet part keeps a 2-dot gutter on both sides of each frame', () => {
  // 옆 칸으로 1~2도트 넘어간 그림은 다음 칸의 0~1열에 나타난다 → 그 열이 비어 있어야 한다
  for (const part of CLOTH_PARTS) {
    for (let i = 0; i < SHEET.frames; i++) {
      const c = frameBounds(part.pixels, i);
      assert.ok(c.left >= 2 && c.right <= SHEET.frameW - 3, `${part.id} frame ${i}: x ${c.left}..${c.right}`);
    }
  }
});
