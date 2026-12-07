import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JOSEON_PALETTE } from '../../src/core/palette.js';

test('palette has 30~34 valid, unique colors', () => {
  assert.ok(JOSEON_PALETTE.length >= 30 && JOSEON_PALETTE.length <= 34, `length ${JOSEON_PALETTE.length}`);
  for (const c of JOSEON_PALETTE) assert.match(c.hex, /^#[0-9A-F]{6}$/);
  assert.equal(new Set(JOSEON_PALETTE.map((c) => c.hex)).size, JOSEON_PALETTE.length);
  assert.equal(new Set(JOSEON_PALETTE.map((c) => c.name)).size, JOSEON_PALETTE.length);
});

test('palette groups are the seven Joseon groups plus 사람', () => {
  assert.deepEqual(
    [...new Set(JOSEON_PALETTE.map((c) => c.group))].sort(),
    ['기와', '단청', '돌', '목재', '벽·한지', '오방색', '초가', '사람'].sort(),
  );
  assert.equal(JOSEON_PALETTE.length, 32);
  const names = new Set(JOSEON_PALETTE.map((c) => c.name));
  assert.ok(names.has('살빛') && names.has('살빛 그늘'));
});

test('palette includes the named dancheong and obangsaek colors', () => {
  const names = new Set(JOSEON_PALETTE.map((c) => c.name));
  for (const n of ['뇌록', '석간주', '장단', '양록', '삼청', '하엽', '청', '적', '황', '백', '흑']) {
    assert.ok(names.has(n), n);
  }
});
