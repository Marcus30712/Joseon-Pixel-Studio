import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MORE_THING_PARTS } from '../../src/parts/more-things.js';
import { THING_PARTS } from '../../src/parts/things.js';
import { ALL_PARTS } from '../../src/parts/index.js';
import { TURNTABLE_MODELS, turntableFor } from '../../src/parts/turntable-models.js';
import { JOSEON_PALETTE } from '../../src/core/palette.js';
import { createProject } from '../../src/core/project.js';
import { placePart } from '../../src/core/layers.js';
import { pxToHex } from '../../src/core/color.js';
import { paintedBounds, offPaletteColors } from './helpers.js';

// v0.7.0 새 물건 4묶음 18개. 모두 입체 모형이라 돌리기 GIF가 되고, 놓는 그림은 모형의 0번 장이다.
const EXPECTED = {
  // 마을 지킴이
  jangseung: '장승 한 쌍',
  sotdae: '솟대',
  doltap: '서낭당 돌탑',
  jangdokdae: '장독대',
  // 농사·일
  didilbanga: '디딜방아',
  jaenggi: '쟁기',
  dalguji: '소달구지',
  meongseok: '멍석 (고추 말리기)',
  mulle: '물레',
  // 부엌·살림
  muldongi: '물동이',
  hamjibak: '함지박',
  dadeumi: '다듬잇돌·방망이',
  hwaro: '화로',
  chaeban: '채반',
  // 선비 방
  seoan: '서안과 책',
  mungap: '문갑',
  byeongpung: '병풍',
  deungjan: '등잔',
};
const IDS = Object.keys(EXPECTED);
const byId = new Map(MORE_THING_PARTS.map((p) => [p.id, p]));
const project = (size = 192) => createProject({ id: 'p', name: 'x', width: size, height: size, now: 'T', firstLayerId: 'L1' });
const turns = new Map();
const turn = (id) => { if (!turns.has(id)) turns.set(id, turntableFor(id)); return turns.get(id); };
const mask = (r) => Array.from(r.data, (v) => (v ? 1 : 0)).join('');
const height = (part) => { const b = paintedBounds(placePart(project(), part, 'h')); return b.bottom - b.top + 1; };
const width = (part) => { const b = paintedBounds(placePart(project(), part, 'w')); return b.right - b.left + 1; };

test('eighteen new things in four packs, all fixed parts in the thing tab', () => {
  assert.equal(MORE_THING_PARTS.length, 18);
  assert.deepEqual(MORE_THING_PARTS.map((p) => p.id), IDS);
  for (const [id, name] of Object.entries(EXPECTED)) {
    const p = byId.get(id);
    assert.deepEqual([p.name, p.category, p.kind], [name, 'thing', 'fixed'], id);
  }
});

test('new things use only palette colors', () => {
  const allowed = new Set(JOSEON_PALETTE.map((c) => c.hex));
  for (const part of MORE_THING_PARTS) assert.deepEqual(offPaletteColors(part, allowed, pxToHex), []);
});

test('new things placed at the anchor stay inside a 192 canvas and sit on the ground', () => {
  for (const part of MORE_THING_PARTS) {
    const b = paintedBounds(placePart(project(), part, 'f'));
    assert.ok(b.left >= 0 && b.top >= 0 && b.right < 192 && b.bottom < 192, `${part.id}: ${JSON.stringify(b)}`);
    // 바닥 앞 모서리(기준점)보다 아래로 내려가는 도트가 없다 = 땅 위에 서 있다
    const { pixels, anchor } = part;
    for (let y = anchor.y + 1; y < pixels.h; y++) for (let x = 0; x < pixels.w; x++) {
      assert.equal(pixels.data[y * pixels.w + x], 0, `${part.id}: dot below the ground at ${x},${y}`);
    }
  }
});

test('every new thing can spin: 8 frames, all drawn, palette colors only, at most 80 dots', () => {
  const allowed = new Set(JOSEON_PALETTE.map((c) => c.hex));
  for (const id of IDS) {
    assert.ok(TURNTABLE_MODELS[id], id);
    const t = turn(id);
    assert.equal(t.frames.length, 8, id);
    assert.ok(t.frameW <= 80 && t.frameH <= 80, `${id} ${t.frameW}x${t.frameH}`);
    for (const f of t.frames) {
      assert.ok(f.data.filter(Boolean).length > 40, `${id} frame drawn`);
      for (const px of f.data) if (px) assert.ok(allowed.has(pxToHex(px)), `${id}: ${pxToHex(px)}`);
    }
  }
});

test('the placed picture is exactly the first frame of the spin (same dots, same ground point)', () => {
  for (const part of MORE_THING_PARTS) {
    const t = turn(part.id);
    const f = t.frames[0];
    const { pixels, anchor } = part;
    let n = 0;
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
      const px = f.data[y * f.w + x];
      if (!px) continue;
      n++;
      const px2 = x - t.origin.x + anchor.x;
      const py2 = y - t.origin.y + anchor.y;
      assert.equal(pixels.data[py2 * pixels.w + px2], px, `${part.id} at ${x},${y}`);
    }
    assert.equal(pixels.data.filter(Boolean).length, n, part.id);
  }
});

test('sizes next to a 32-dot person: guardians tower, kitchen things stay low', () => {
  for (const id of ['jangseung', 'sotdae']) assert.ok(height(byId.get(id)) > 32, `${id} ${height(byId.get(id))}`);
  for (const id of ['muldongi', 'hamjibak', 'dadeumi', 'hwaro', 'chaeban']) assert.ok(height(byId.get(id)) <= 16, `${id} ${height(byId.get(id))}`);
  const screen = height(byId.get('byeongpung'));
  assert.ok(screen >= 20 && screen <= 32, `byeongpung ${screen}`);
  const lamp = height(byId.get('deungjan'));
  assert.ok(lamp >= 14 && lamp <= 26, `deungjan ${lamp}`);
  assert.ok(width(byId.get('dalguji')) >= 40, `dalguji ${width(byId.get('dalguji'))}`);
});

test('odd-shaped new things look different as they turn', () => {
  for (const id of ['jangseung', 'didilbanga', 'jaenggi', 'dalguji', 'mulle', 'seoan', 'mungap', 'byeongpung']) {
    const shapes = new Set(turn(id).frames.map(mask));
    assert.ok(shapes.size >= 3, `${id}: only ${shapes.size} different outlines`);
  }
});

test('ALL_PARTS lists the new things right after the old ones, with unique ids', () => {
  const ids = ALL_PARTS.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  const last = ids.indexOf(THING_PARTS.at(-1).id);
  assert.deepEqual(ids.slice(last + 1, last + 1 + IDS.length), IDS);
});

test('the back of the folding screen is not much darker than the front when it turns around (no black holes)', () => {
  const black = JOSEON_PALETTE.find((c) => c.name === '흑').hex;
  const share = (i) => {
    const dots = Array.from(turn('byeongpung').frames[i].data).filter(Boolean);
    return dots.filter((px) => pxToHex(px) === black).length / dots.length;
  };
  const front = share(0); // 앞면도 그늘진 폭의 나무 틀은 검게 보인다
  for (const i of [3, 4, 5]) { // 뒷면이 보이는 장 (2·6번은 옆에서 본 얇은 선)
    assert.ok(share(i) <= front + 0.08, `frame ${i}: ${share(i).toFixed(2)} black vs front ${front.toFixed(2)}`);
  }
});
