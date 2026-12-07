import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MORE_BUILDING_PARTS } from '../../src/parts/more-buildings.js';
import { GIWA_HOUSE_PARTS, HOUSE } from '../../src/parts/giwa-house.js';
import { FENCE } from '../../src/parts/things.js';
import { JOSEON_PALETTE } from '../../src/core/palette.js';
import { createProject } from '../../src/core/project.js';
import { placePart } from '../../src/core/layers.js';
import { pxToHex } from '../../src/core/color.js';
import { paintedBounds, offPaletteColors } from './helpers.js';
import { createModel } from '../../src/core/turntable.js';
import { TURNTABLE_MODELS, turntableFor } from '../../src/parts/turntable-models.js';

const BAY_LEN = HOUSE.STEP.dx; // 1칸 = 24

// v0.8.0 건물 4묶음. 이 파일 앞부분 = 칸 수로 늘어나는 부품 5개.
const STRETCH = {
  'giwa-roof-paljak': ['팔작 기와지붕', 'roof', 'house'],
  'wall-dancheong': ['단청 기둥 정면', 'wall', 'house'],
  numaru: ['누마루', 'base', 'house'],
  'wall-giwa-dam': ['기와 담장', 'wall', 'fence'],
  'fortress-wall': ['성벽', 'wall', 'fence'],
};
const byId = new Map([...GIWA_HOUSE_PARTS, ...MORE_BUILDING_PARTS].map((p) => [p.id, p]));
const project = (size = 192) => createProject({ id: 'p', name: 'x', width: size, height: size, now: 'T', firstLayerId: 'L1' });
const place = (id, n, size = 192) => placePart(project(size), byId.get(id), id, n);
const bounds = (id, n, size) => paintedBounds(place(id, n, size));
const inside = (b, size = 192) => b.left >= 0 && b.top >= 0 && b.right < size && b.bottom < size && b.right >= b.left;
const hexes = (layer) => new Set(Array.from(layer.raster.data).filter(Boolean).map(pxToHex));
const hexOf = (name) => JOSEON_PALETTE.find((c) => c.name === name).hex;

test('five stretch parts: ids, names, tabs, and the house or fence step', () => {
  for (const [id, [name, category, kind]] of Object.entries(STRETCH)) {
    const p = byId.get(id);
    assert.ok(p, id);
    assert.deepEqual([p.name, p.category, p.kind], [name, category, 'stretch'], id);
    if (kind === 'house') {
      assert.deepEqual(p.step, HOUSE.STEP, id);
      assert.deepEqual([p.minSpans, p.maxSpans, p.defaultSpans], [1, 5, 3], id);
    } else {
      assert.deepEqual(p.step, FENCE.STEP, id);
      assert.deepEqual([p.minSpans, p.maxSpans, p.defaultSpans], [1, 6, 2], id);
    }
  }
});

test('new building parts use only palette colors', () => {
  const allowed = new Set(JOSEON_PALETTE.map((c) => c.hex));
  for (const part of MORE_BUILDING_PARTS) assert.deepEqual(offPaletteColors(part, allowed, pxToHex), []);
});

test('the hip-and-gable roof drops onto the house walls like the gable roof, 1~5 bays', () => {
  for (let n = 1; n <= 5; n++) {
    const wall = bounds('wall-front', n);
    const paljak = bounds('giwa-roof-paljak', n);
    const matbae = bounds('giwa-roof-matbae', n);
    assert.ok(inside(paljak), `${n}: ${JSON.stringify(paljak)}`);
    assert.ok(paljak.bottom > wall.top, `${n}: roof must cover the wall top`);
    assert.ok(Math.abs(paljak.bottom - matbae.bottom) <= 3, `${n}: eaves at the same height (${paljak.bottom} vs ${matbae.bottom})`);
    assert.ok(paljak.left <= wall.left - 4 && paljak.right >= wall.right + 4, `${n}: eaves stick out on both ends`);
  }
});

test('the hip-and-gable end has eaves running along the side and a gable triangle; the gable roof end has neither', () => {
  const count = (part, name) => Array.from(part.start.data).filter((px) => px && pxToHex(px) === hexOf(name)).length;
  const pj = byId.get('giwa-roof-paljak');
  const mb = byId.get('giwa-roof-matbae');
  assert.ok(count(pj, '뇌록') >= 30, `paljak side rafter ends ${count(pj, '뇌록')}`); // 옆 처마 밑 서까래 끝 단청
  assert.ok(count(pj, '석간주') >= 20, `paljak gable triangle ${count(pj, '석간주')}`); // 합각
  assert.ok(count(mb, '뇌록') < 10 && count(mb, '석간주') === 0, 'matbae end is a plain gable board');
});

test('the painted temple front swaps in for the plaster front: same size, red columns, flower-lattice doors', () => {
  for (let n = 1; n <= 5; n++) assert.deepEqual(bounds('wall-dancheong', n), bounds('wall-front', n), `${n} bays`);
  const colors = hexes(place('wall-dancheong', 3));
  for (const name of ['석간주', '뇌록', '장단']) assert.ok(colors.has(hexOf(name)), name);
  assert.ok(!colors.has(hexOf('회벽')), 'no white plaster: doors fill the bays');
});

test('the raised floor stands on the stone base like the low veranda, but much higher', () => {
  for (let n = 1; n <= 5; n++) {
    const nu = bounds('numaru', n);
    const low = bounds('toenmaru', n);
    assert.ok(inside(nu), `${n}: ${JSON.stringify(nu)}`);
    assert.ok(Math.abs(nu.bottom - low.bottom) <= 1, `${n}: posts stand where the veranda stands (${nu.bottom} vs ${low.bottom})`);
    assert.ok(low.top - nu.top >= 8, `${n}: higher than the veranda (${nu.top} vs ${low.top})`);
  }
});

/** 1칸짜리를 놓았을 때 그 칸 가운데 세로 한 줄의 칠한 높이 (칸이 비스듬해서 생기는 높이는 빼고) */
function columnHeight(id) {
  const layer = place(id, 1);
  const x = project().anchor.x + 12;
  const { w, h, data } = layer.raster;
  const lx = x - layer.x;
  let top = Infinity, bottom = -Infinity;
  for (let y = 0; y < h; y++) if (data[y * w + lx]) { top = Math.min(top, y); bottom = Math.max(bottom, y); }
  return bottom - top + 1;
}

test('the tiled wall is chest high and the fortress wall towers over a person; both fit 1~6 bays', () => {
  const height = columnHeight;
  assert.ok(height('wall-giwa-dam') >= 18 && height('wall-giwa-dam') <= 30, `dam ${height('wall-giwa-dam')}`);
  assert.ok(height('fortress-wall') > 32 + 8, `fortress ${height('fortress-wall')}`);
  for (const id of ['wall-giwa-dam', 'fortress-wall']) {
    for (let n = 1; n <= 5; n++) assert.ok(inside(bounds(id, n)), `${id} ${n}`);
    assert.ok(inside(bounds(id, 6, 256), 256), `${id} 6`);
  }
});

// ── 한 채 건물 11개: 입체 모형이라 돌리기 GIF가 되고, 놓는 그림은 모형의 0번 장 ──
const WHOLE = {
  sosuldaemun: '솟을대문', // 양반집
  seoktap: '삼층 석탑', iljumun: '일주문', jonggak: '종각', // 절
  seongmun: '성문', hongsalmun: '홍살문', bongsudae: '봉수대', // 성과 관아
  oeyanggan: '외양간', dwitgan: '뒷간', wondumak: '원두막', mullebang: '물레방앗간', // 농가 부속채
};
const WHOLE_IDS = Object.keys(WHOLE);
const turns = new Map();
const turn = (id) => { if (!turns.has(id)) turns.set(id, turntableFor(id)); return turns.get(id); };
/** 모형의 실제 높이(z 최댓값)와 길이(u 범위) */
function modelSize(id) {
  const m = createModel();
  TURNTABLE_MODELS[id].build(m);
  let zMax = 0, uMin = Infinity, uMax = -Infinity, low = Infinity;
  for (const [u, v, z] of m.pts) { zMax = Math.max(zMax, z); uMin = Math.min(uMin, u); uMax = Math.max(uMax, u); low = Math.min(low, u, v, z); }
  return { height: zMax, length: uMax - uMin, low };
}

test('eleven whole buildings in the new 한 채 tab, in pack order', () => {
  const whole = MORE_BUILDING_PARTS.filter((p) => p.category === 'whole');
  assert.deepEqual(whole.map((p) => p.id), WHOLE_IDS);
  for (const p of whole) assert.deepEqual([p.name, p.kind], [WHOLE[p.id], 'fixed'], p.id);
});

test('whole buildings fit a 192 canvas at the anchor and every model point is on or above the ground corner', () => {
  for (const id of WHOLE_IDS) {
    const b = bounds(id);
    assert.ok(inside(b), `${id}: ${JSON.stringify(b)}`);
    assert.ok(modelSize(id).low >= -0.05, `${id}: a point below u·v·z = 0 (${modelSize(id).low})`);
  }
});

test('every whole building spins: 8 frames, all drawn, palette colors only, at most 128 dots', () => {
  const allowed = new Set(JOSEON_PALETTE.map((c) => c.hex));
  for (const id of WHOLE_IDS) {
    const t = turn(id);
    assert.equal(t.frames.length, 8, id);
    assert.ok(t.frameW <= 128 && t.frameH <= 128, `${id} ${t.frameW}x${t.frameH}`);
    for (const f of t.frames) {
      assert.ok(f.data.filter(Boolean).length > 100, `${id} frame drawn`);
      for (const px of f.data) if (px) assert.ok(allowed.has(pxToHex(px)), `${id}: ${pxToHex(px)}`);
    }
  }
});

test('the placed picture of a whole building is exactly the first frame of its spin', () => {
  for (const id of WHOLE_IDS) {
    const part = byId.get(id);
    const t = turn(id);
    const f = t.frames[0];
    let n = 0;
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
      const px = f.data[y * f.w + x];
      if (!px) continue;
      n++;
      const i = (y - t.origin.y + part.anchor.y) * part.pixels.w + (x - t.origin.x + part.anchor.x);
      assert.equal(part.pixels.data[i], px, `${id} at ${x},${y}`);
    }
    assert.equal(part.pixels.data.filter(Boolean).length, n, id);
  }
});

test('sizes next to a 32-dot person and a 40-dot house column', () => {
  const s = Object.fromEntries(WHOLE_IDS.map((id) => [id, modelSize(id)]));
  for (const id of ['seoktap', 'iljumun', 'jonggak', 'seongmun', 'hongsalmun', 'sosuldaemun']) assert.ok(s[id].height > 32, `${id} ${s[id].height}`);
  assert.ok(s.seongmun.height >= Math.max(...WHOLE_IDS.filter((id) => id !== 'seongmun').map((id) => s[id].height)), 'the city gate is the tallest');
  assert.ok(s.dwitgan.height < s.oeyanggan.height && s.dwitgan.length < s.oeyanggan.length, 'the privy is smaller than the cow shed');
  assert.ok(s.sosuldaemun.length >= 2 * BAY_LEN, `gate with its two wings ${s.sosuldaemun.length}`);
});

test('whole buildings look different as they turn', () => {
  for (const id of WHOLE_IDS) {
    const shapes = new Set(turn(id).frames.map((f) => Array.from(f.data, (v) => (v ? 1 : 0)).join('')));
    assert.ok(shapes.size >= 3, `${id}: only ${shapes.size} outlines`);
  }
});
