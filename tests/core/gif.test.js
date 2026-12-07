import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeGif, MSG_GIF_COLORS } from '../../src/core/gif.js';
import { sheetFrames, gifFileName, walkGifDelays, turnGifFileName, motionFileName, framesStrip, motionFrames } from '../../src/core/exporter.js';
import { createProject } from '../../src/core/project.js';
import { createRaster, setPx } from '../../src/core/raster.js';
import { parseHex } from '../../src/core/color.js';
import { CLOTH_PARTS } from '../../src/parts/clothing.js';
import { decodeGif, framePixels } from './gif-decode.js';

const RED = parseHex('#B8312F');
const BLUE = parseHex('#2F5DA8');

test('encodeGif writes a looping GIF89a whose transparent frames decode back exactly', () => {
  const f0 = new Uint32Array(6); f0[0] = RED; f0[5] = BLUE;
  const f1 = new Uint32Array(6); f1[2] = BLUE; f1[3] = RED;
  const bytes = encodeGif({ width: 3, height: 2, frames: [f0, f1], delays: [12, 13] });
  assert.ok(bytes instanceof Uint8Array);
  const gif = decodeGif(bytes);
  assert.equal(gif.header, 'GIF89a');
  assert.deepEqual([gif.width, gif.height, gif.loop, gif.frames.length], [3, 2, 0, 2]);
  assert.deepEqual(gif.frames.map((f) => [f.delay, f.disposal, f.transparentIndex !== null, f.w, f.h]),
    [[12, 2, true, 3, 2], [13, 2, true, 3, 2]]);
  assert.deepEqual(framePixels(gif, gif.frames[0]), [...f0]);
  assert.deepEqual(framePixels(gif, gif.frames[1]), [...f1]);
});

test('big frames with many colors survive compression (code growth and table reset)', () => {
  const w = 64;
  const h = 64;
  const colors = Array.from({ length: 200 }, (_, i) => (0xFF000000 | (i * 1237 % 0xFFFFFF)) >>> 0);
  let seed = 7;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7FFFFFFF; return seed; };
  const noisy = Uint32Array.from({ length: w * h }, () => (rnd() % 9 === 0 ? 0 : colors[rnd() % colors.length]));
  const body = CLOTH_PARTS[0].pixels;
  const scaled = sheetFrames(
    createProject({ id: 'p', name: 's', width: 96, height: 32, now: 'T', firstLayerId: 'L', view: 'flat', sheet: { frameW: 24, frameH: 32, frames: 4 } }),
    body, 8);
  const cases = [{ w, h, frames: [noisy, noisy.slice().reverse()] }, { w: 192, h: 256, frames: scaled.map((r) => r.data) }];
  for (const c of cases) {
    const gif = decodeGif(encodeGif({ width: c.w, height: c.h, frames: c.frames, delays: c.frames.map(() => 12) }));
    c.frames.forEach((f, i) => assert.deepEqual(framePixels(gif, gif.frames[i]), [...f], `${c.w}x${c.h} frame ${i}`));
  }
});

test('more than 255 colors is refused with a plain message', () => {
  const f = Uint32Array.from({ length: 256 }, (_, i) => (0xFF000000 | (i + 1)) >>> 0);
  assert.throws(() => encodeGif({ width: 16, height: 16, frames: [f], delays: [10] }), { message: MSG_GIF_COLORS });
});

test('sheetFrames cuts a walk sheet into scaled frames; names and delays for 8 fps', () => {
  const p = createProject({ id: 'p', name: '걷기 #1', width: 96, height: 32, now: 'T', firstLayerId: 'L', view: 'flat', sheet: { frameW: 24, frameH: 32, frames: 4 } });
  const r = createRaster(96, 32);
  setPx(r, 30, 5, RED); // 1번 칸 (6, 5)
  const frames = sheetFrames(p, r, 2);
  assert.equal(frames.length, 4);
  assert.deepEqual([frames[1].w, frames[1].h], [48, 64]);
  assert.equal(frames[1].data[10 * 48 + 12], RED);
  assert.equal(frames[1].data[11 * 48 + 13], RED);
  assert.equal(frames[0].data.filter(Boolean).length, 0);
  assert.equal(gifFileName(p.name, 24, 32, 2), '걷기__1-anim-24x32-2x.gif');
  const d = walkGifDelays(4);
  assert.equal(d.length, 4);
  assert.equal(d.reduce((a, b) => a + b, 0), 50); // 4장 0.5초 = 1초 8장
});

test('turntable GIF file name', () => {
  assert.equal(turnGifFileName('큰 항아리', 20, 22, 4), '큰_항아리-turn-20x22-4x.gif');
});

// ── v0.10.0 가축 움직임 ──
test('motion file names say the action, frame size and scale (GIF and PNG strip)', () => {
  assert.equal(motionFileName('황소', 'walk', 35, 32, 3, 'gif'), '황소-walk-35x32-3x.gif');
  assert.equal(motionFileName('수탉·암탉', 'tail', 21, 18, 2, 'png'), '수탉_암탉-tail-21x18-2x.png');
});

test('a motion strip puts the frames side by side, left to right', () => {
  const a = createRaster(2, 1); a.data[0] = 7;
  const b = createRaster(2, 1); b.data[1] = 9;
  const s = framesStrip([a, b]);
  assert.deepEqual([s.w, s.h, Array.from(s.data)], [4, 1, [7, 0, 0, 9]]);
});

test('a flipped animal exports flipped: every motion frame is mirrored left-right', () => {
  const a = createRaster(3, 1); a.data[0] = 5;
  const motion = { frameW: 3, frameH: 1, frames: [a] };
  assert.deepEqual(Array.from(motionFrames(motion, false)[0].data), [5, 0, 0]);
  assert.deepEqual(Array.from(motionFrames(motion, true)[0].data), [0, 0, 5]);
});
