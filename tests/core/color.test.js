import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRANSPARENT, parseHex, pxToHex, pxToRgba } from '../../src/core/color.js';

test('parseHex reads 6-digit hex into an opaque pixel', () => {
  assert.equal(parseHex('#ff004d'), 0xFFFF004D >>> 0);
});

test('parseHex accepts 3-digit hex without #', () => {
  assert.equal(pxToHex(parseHex('F0A')), '#FF00AA');
});

test('parseHex rejects invalid input', () => {
  assert.equal(parseHex('zz'), null);
  assert.equal(parseHex(''), null);
});

test('pxToHex of transparent is empty string', () => {
  assert.equal(pxToHex(0), '');
});

test('black is not transparent', () => {
  assert.notEqual(parseHex('#000000'), TRANSPARENT);
  assert.equal(pxToHex(parseHex('#000000')), '#000000');
});

test('pxToRgba splits channels', () => {
  assert.deepEqual(pxToRgba(parseHex('#0A0B0C')), [10, 11, 12, 255]);
  assert.deepEqual(pxToRgba(0), [0, 0, 0, 0]);
});
