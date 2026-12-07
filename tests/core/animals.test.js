import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANIMAL_PARTS } from '../../src/parts/animals.js';
import { ALL_PARTS } from '../../src/parts/index.js';
import { TURNTABLE_MODELS, turntableFor, hasTurntable, MOTIONS, motionFor, hasMotion } from '../../src/parts/turntable-models.js';
import { createModel } from '../../src/core/turntable.js';
import { JOSEON_PALETTE } from '../../src/core/palette.js';
import { createProject } from '../../src/core/project.js';
import { placePart } from '../../src/core/layers.js';
import { pxToHex } from '../../src/core/color.js';
import { paintedBounds, offPaletteColors } from './helpers.js';

// v0.9.0 가축 3묶음 10마리, 새 '가축' 탭. 입체 모형이라 돌리기 GIF가 되고, 놓는 그림은 모형의 0번 장.
const EXPECTED = {
  // 외양간 짐승
  hwangso: '황소', songaji: '송아지', jorangmal: '조랑말',
  // 마당 짐승
  dak: '수탉·암탉', byeongari: '병아리 무리', nureongi: '누렁이', goyangi: '고양이',
  // 우리 짐승
  heukdwaeji: '흑돼지', heukyeomso: '흑염소', geowi: '거위',
};
const IDS = Object.keys(EXPECTED);
const byId = new Map(ANIMAL_PARTS.map((p) => [p.id, p]));
const project = () => createProject({ id: 'p', name: 'x', width: 192, height: 192, now: 'T', firstLayerId: 'L1' });
const turns = new Map();
const turn = (id) => { if (!turns.has(id)) turns.set(id, turntableFor(id)); return turns.get(id); };
/** 모형의 실제 크기: 키(z 최댓값), 몸길이(바닥에서 더 긴 쪽 폭), 가장 낮은 좌표 */
function size(id) {
  const m = createModel();
  TURNTABLE_MODELS[id].build(m);
  let height = 0, low = Infinity, zMin = Infinity;
  const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
  for (const [u, v, z] of m.pts) {
    height = Math.max(height, z);
    low = Math.min(low, u, v, z);
    zMin = Math.min(zMin, z);
    [u, v].forEach((a, i) => { lo[i] = Math.min(lo[i], a); hi[i] = Math.max(hi[i], a); });
  }
  return { height, length: Math.max(hi[0] - lo[0], hi[1] - lo[1]), low, zMin };
}

test('ten animals in three packs, fixed parts in the new 가축 tab', () => {
  assert.deepEqual(ANIMAL_PARTS.map((p) => p.id), IDS);
  for (const p of ANIMAL_PARTS) assert.deepEqual([p.name, p.category, p.kind], [EXPECTED[p.id], 'animal', 'fixed'], p.id);
  const ids = ALL_PARTS.map((p) => p.id);
  for (const id of IDS) assert.ok(ids.includes(id), id);
  assert.equal(new Set(ids).size, ids.length);
});

test('animals use palette colors, fit a 192 canvas at the anchor, and stand on the ground', () => {
  const allowed = new Set(JOSEON_PALETTE.map((c) => c.hex));
  for (const part of ANIMAL_PARTS) {
    assert.deepEqual(offPaletteColors(part, allowed, pxToHex), [], part.id);
    const b = paintedBounds(placePart(project(), part, 'a'));
    assert.ok(b.left >= 0 && b.top >= 0 && b.right < 192 && b.bottom < 192, `${part.id}: ${JSON.stringify(b)}`);
    assert.ok(size(part.id).low >= -0.05, `${part.id}: a point below u·v·z = 0`);
    assert.ok(size(part.id).zMin <= 0.3, `${part.id}: floats above the ground`);
  }
});

test('every animal spins: 8 frames, all drawn, palette only, at most 80 dots, and its outline changes', () => {
  const allowed = new Set(JOSEON_PALETTE.map((c) => c.hex));
  for (const id of IDS) {
    assert.ok(hasTurntable(id), id);
    const t = turn(id);
    assert.equal(t.frames.length, 8, id);
    assert.ok(t.frameW <= 80 && t.frameH <= 80, `${id} ${t.frameW}x${t.frameH}`);
    for (const f of t.frames) {
      assert.ok(f.data.filter(Boolean).length > 15, `${id} frame drawn`);
      for (const px of f.data) if (px) assert.ok(allowed.has(pxToHex(px)), `${id}: ${pxToHex(px)}`);
    }
    const shapes = new Set(t.frames.map((f) => Array.from(f.data, (v) => (v ? 1 : 0)).join('')));
    assert.ok(shapes.size >= 3, `${id}: only ${shapes.size} outlines`);
  }
});

test('the placed picture of an animal is exactly the first frame of its spin', () => {
  for (const part of ANIMAL_PARTS) {
    const t = turn(part.id);
    const f = t.frames[0];
    let n = 0;
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
      const px = f.data[y * f.w + x];
      if (!px) continue;
      n++;
      const i = (y - t.origin.y + part.anchor.y) * part.pixels.w + (x - t.origin.x + part.anchor.x);
      assert.equal(part.pixels.data[i], px, `${part.id} at ${x},${y}`);
    }
    assert.equal(part.pixels.data.filter(Boolean).length, n, part.id);
  }
});

test('sizes next to a 32-dot person: the ox is the biggest, chicks the smallest', () => {
  const s = Object.fromEntries(IDS.map((id) => [id, size(id)]));
  for (const id of IDS) assert.ok(s[id].height < 32, `${id} ${s[id].height} shorter than a person`);
  assert.ok(s.hwangso.height >= 18 && s.hwangso.length >= 22, `ox ${JSON.stringify(s.hwangso)}`);
  for (const id of IDS) if (id !== 'hwangso') assert.ok(s[id].length <= s.hwangso.length, `${id} longer than the ox`);
  assert.ok(s.songaji.height < s.hwangso.height && s.songaji.length < s.hwangso.length, 'the calf is smaller');
  assert.ok(s.jorangmal.height >= 16, `pony ${s.jorangmal.height}`);
  assert.ok(s.byeongari.height <= 4, `chicks ${s.byeongari.height}`);
  for (const id of IDS) if (id !== 'byeongari') assert.ok(s.byeongari.height < s[id].height, `chicks shorter than ${id}`);
  for (const id of ['dak', 'goyangi', 'geowi']) assert.ok(s[id].height <= 12, `${id} ${s[id].height}`);
  for (const id of ['nureongi', 'heukdwaeji', 'heukyeomso']) assert.ok(s[id].height >= 8 && s[id].height <= 16, `${id} ${s[id].height}`);
});

// ── v0.10.0 움직임: 걷기 4장, 꼬리 흔들기 4장 (0번 장 방향 그대로 제자리에서) ──
test('every animal has a 4-frame walk and a 4-frame tail motion; nothing else moves', () => {
  assert.deepEqual(MOTIONS, ['walk', 'tail']);
  const allowed = new Set(JOSEON_PALETTE.map((c) => c.hex));
  for (const id of IDS) {
    assert.ok(hasMotion(id), id);
    for (const action of MOTIONS) {
      const mo = motionFor(id, action);
      assert.equal(mo.frames.length, 4, `${id} ${action}`);
      assert.ok(mo.frameW <= 80 && mo.frameH <= 80, `${id} ${action} ${mo.frameW}x${mo.frameH}`);
      for (const f of mo.frames) {
        assert.ok(f.data.filter(Boolean).length > 15, `${id} ${action} drawn`);
        for (const px of f.data) if (px) assert.ok(allowed.has(pxToHex(px)), `${id} ${action}: ${pxToHex(px)}`);
      }
      const shapes = new Set(mo.frames.map((f) => Array.from(f.data).join(',')));
      assert.ok(shapes.size >= 3, `${id} ${action}: only ${shapes.size} different frames`);
    }
    assert.equal(motionFor(id, 'dance'), null);
  }
  for (const id of ['jar-large', 'seongmun', 'stone-wall']) {
    assert.equal(hasMotion(id), false, id);
    assert.equal(motionFor(id, 'walk'), null, id);
  }
});

test('while walking or wagging, an animal stays on the ground: a foot touches it and nothing sinks below', () => {
  for (const id of IDS) for (const action of MOTIONS) for (let t = 0; t < 4; t++) {
    const m = createModel();
    TURNTABLE_MODELS[id].build(m, { action, t });
    let zMin = Infinity, low = Infinity;
    for (const [u, v, z] of m.pts) { zMin = Math.min(zMin, z); low = Math.min(low, u, v, z); }
    assert.ok(zMin <= 0.3, `${id} ${action} ${t}: floats (${zMin.toFixed(2)})`);
    assert.ok(low >= -0.05, `${id} ${action} ${t}: below u·v·z = 0 (${low.toFixed(2)})`);
  }
});

test('walk and tail of the same animal share one frame size, so a game can switch between them without a jump', () => {
  for (const id of IDS) {
    const w = motionFor(id, 'walk');
    const t = motionFor(id, 'tail');
    assert.deepEqual([w.frameW, w.frameH, w.origin], [t.frameW, t.frameH, t.origin], id);
  }
});
