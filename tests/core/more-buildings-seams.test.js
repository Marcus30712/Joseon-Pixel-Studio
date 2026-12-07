import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stretchPieces, SEAM_TOL } from '../../tools/draw-more-buildings.mjs';
import { MORE_BUILDING_PARTS } from '../../src/parts/more-buildings.js';
import { createProject } from '../../src/core/project.js';
import { placePart } from '../../src/core/layers.js';

// v0.8.0 늘어나는 건물 부품의 이음매와 양 끝. 조각은 start → middle×칸 → end 순서로 겹쳐 찍히고
// 나중 조각이 위에 오므로, (1) 뒤에 있는 점이 앞 조각의 더 가까운 점을 덮으면 안 되고
// (2) 이어 붙인 그림 안에 바깥과 닿지 않는 투명한 구멍이 있으면 안 된다.
const BAY = 24;
const stretch = MORE_BUILDING_PARTS.filter((p) => p.kind === 'stretch');

/** 조각 캔버스를 칸 수대로 이어 붙이며, 더 먼 점이 더 가까운 점을 덮은 칸을 센다 */
function wrongCovers(id, n) {
  const { start, middle, end } = stretchPieces(id);
  const pieces = [[start, 0], ...Array.from({ length: n }, (_, i) => [middle, i]), [end, n]];
  const near = new Map();
  const bad = [];
  for (const [cv, k] of pieces) {
    const dx = BAY * k;
    const dy = -12 * k;
    for (const key of cv.keys()) {
      const [x, y] = key.split(',').map(Number);
      const at = `${x + dx},${y + dy}`;
      const z = cv.near.get(key) - BAY * k; // 칸을 옮기면 가까움이 u만큼 줄어든다
      if (near.has(at) && near.get(at) > z + SEAM_TOL) bad.push(at); // 같은 가장자리의 반올림 차이는 넘어간다
      near.set(at, z);
    }
  }
  return bad;
}

/** 놓은 층에서 바깥과 이어지지 않은 투명 칸 수 */
function enclosedHoles(layer) {
  const { w, h, data } = layer.raster;
  const W = w + 2;
  const H = h + 2;
  const filled = (x, y) => x >= 1 && y >= 1 && x <= w && y <= h && data[(y - 1) * w + (x - 1)] !== 0;
  const seen = new Uint8Array(W * H);
  const stack = [[0, 0]];
  seen[0] = 1;
  while (stack.length) {
    const [x, y] = stack.pop();
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[ny * W + nx] || filled(nx, ny)) continue;
      seen[ny * W + nx] = 1;
      stack.push([nx, ny]);
    }
  }
  let holes = 0;
  for (let y = 1; y <= h; y++) for (let x = 1; x <= w; x++) if (!filled(x, y) && !seen[y * W + x]) holes++;
  return holes;
}

test('stretch building parts: no far dot covers a nearer dot of an earlier piece, 1~5 bays', () => {
  for (const part of stretch) {
    for (let n = 1; n <= 5; n++) {
      const bad = wrongCovers(part.id, n);
      assert.equal(bad.length, 0, `${part.id} ${n} bays: ${bad.slice(0, 6).join(' ')}`);
    }
  }
});

test('stretch building parts have no see-through holes, at every span count', () => {
  for (const part of stretch) {
    for (let n = part.minSpans; n <= part.maxSpans; n++) {
      const p = createProject({ id: 'p', name: 'x', width: 256, height: 256, now: 'T', firstLayerId: 'L1' });
      assert.equal(enclosedHoles(placePart(p, part, 'h', n)), 0, `${part.id} ${n} bays`);
    }
  }
});

test('the hip-and-gable middle bay is exactly the gable roof middle bay (true drop-in)', async () => {
  const { GIWA_HOUSE_PARTS } = await import('../../src/parts/giwa-house.js');
  const matbae = GIWA_HOUSE_PARTS.find((p) => p.id === 'giwa-roof-matbae');
  const paljak = stretch.find((p) => p.id === 'giwa-roof-paljak');
  assert.deepEqual([paljak.middle.w, paljak.middle.h], [matbae.middle.w, matbae.middle.h]);
  assert.deepEqual(Array.from(paljak.middle.data), Array.from(matbae.middle.data));
  // 가운데 칸의 원점(= anchor − middleAt)이 같으면 기준점에 대해 같은 자리에 찍힌다
  const middleOrigin = (p) => [p.anchor.x - p.middleAt.x, p.anchor.y - p.middleAt.y];
  assert.deepEqual(middleOrigin(paljak), middleOrigin(matbae));
});
