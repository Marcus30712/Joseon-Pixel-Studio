import { test } from 'node:test';
import assert from 'node:assert/strict';
import { projectToFile, partsToFile, readFile, FileFormatError } from '../../src/core/fileformat.js';
import { createProject, getLayer } from '../../src/core/project.js';
import { placePart, paintPoints, flipLayer } from '../../src/core/layers.js';
import { A, B, makeStretchPart, makeFixedPart } from './helpers.js';

function sampleProject() {
  const p = createProject({ id: 'p1', name: '기와집 1', width: 32, height: 24, now: '2026-12-07T00:00:00Z', firstLayerId: 'L1' });
  paintPoints(getLayer(p, 'L1'), [[1, 1], [3, 2]], A, 32, 24, 1);
  const l2 = placePart(p, makeStretchPart(), 'L2', 3);
  flipLayer(l2);
  paintPoints(l2, [[12, 20]], B, 32, 24, 1);
  getLayer(p, 'L1').visible = false;
  return p;
}

const plain = (p) => ({
  ...p,
  layers: p.layers.map((l) => ({ ...l, raster: { w: l.raster.w, h: l.raster.h, data: [...l.raster.data] } })),
});
const plainPart = (part) => {
  const out = { ...part };
  for (const k of ['pixels', 'start', 'middle', 'end']) {
    if (part[k]) out[k] = { w: part[k].w, h: part[k].h, data: [...part[k].data] };
  }
  return out;
};

const expectError = (json, message) => {
  assert.throws(() => readFile(json), (e) => e instanceof FileFormatError && e.message === message);
};

test('project round trip', () => {
  const p = sampleProject();
  const file = JSON.parse(JSON.stringify(projectToFile(p)));
  assert.equal(file.app, 'JoseonPixelStudio');
  assert.equal(file.type, 'project');
  assert.equal(file.version, 1);
  assert.equal(file.project.layers[0].pixels.data.length, file.project.layers[0].pixels.w * file.project.layers[0].pixels.h);
  const back = readFile(file);
  assert.equal(back.type, 'project');
  assert.deepEqual(plain(back.project), plain(p));
});

test('readFile accepts a JSON string', () => {
  const p = sampleProject();
  const back = readFile(JSON.stringify(projectToFile(p)));
  assert.equal(back.project.name, '기와집 1');
});

test('parts round trip', () => {
  const parts = [makeStretchPart(), makeFixedPart({ step: { dx: 24, dy: -12 }, category: 'mine' })];
  const back = readFile(JSON.parse(JSON.stringify(partsToFile(parts))));
  assert.equal(back.type, 'parts');
  assert.deepEqual(back.parts.map(plainPart), parts.map(plainPart));
});

test('lowercase hex is normalized', () => {
  const file = projectToFile(sampleProject());
  const data = file.project.layers[0].pixels.data;
  const i = data.findIndex((c) => c !== '');
  data[i] = data[i].toLowerCase();
  const back = readFile(file);
  assert.equal(projectToFile(back.project).project.layers[0].pixels.data[i], data[i].toUpperCase());
});

test('unknown activeLayerId falls back to the first layer', () => {
  const file = projectToFile(sampleProject());
  file.project.activeLayerId = 'nope';
  assert.equal(readFile(file).project.activeLayerId, 'L1');
});

test('invalid files are rejected with a reason', () => {
  const good = () => JSON.parse(JSON.stringify(projectToFile(sampleProject())));
  expectError('{not json', '이 앱의 파일이 아니에요');
  expectError({ ...good(), app: 'Other' }, '이 앱의 파일이 아니에요');
  expectError({ ...good(), type: 'image' }, '이 앱의 파일이 아니에요');
  expectError({ ...good(), version: 2 }, '지원하지 않는 파일 버전이에요');
  let f = good(); f.project.width = 300; expectError(f, '그림판 크기가 8~256 범위를 벗어났어요');
  f = good(); f.project.layers[0].pixels.data.pop(); expectError(f, '층 데이터가 손상됐어요');
  f = good(); f.project.layers[0].x = 1.5; expectError(f, '층 데이터가 손상됐어요');
  f = good(); f.project.layers[0].pixels.data[0] = '#GGGGGG'; expectError(f, '색 형식이 잘못됐어요');
  f = good(); f.project.layers = []; expectError(f, '층 데이터가 손상됐어요');
  f = good(); f.project.layers[1].part = { partId: 3 }; expectError(f, '층 데이터가 손상됐어요');
  const parts = JSON.parse(JSON.stringify(partsToFile([makeFixedPart()])));
  parts.parts[0].pixels.data.push('');
  expectError(parts, '부품 데이터가 손상됐어요');
});

test('view, sheet and place round trip; v0.1 files read as iso', async () => {
  const { createProject: cp } = await import('../../src/core/project.js');
  const s = cp({ id: 's', name: '시트', width: 96, height: 32, now: 'T', firstLayerId: 'L1', view: 'flat', sheet: { frameW: 24, frameH: 32, frames: 4 } });
  const back = readFile(JSON.parse(JSON.stringify(projectToFile(s)))).project;
  assert.equal(back.view, 'flat');
  assert.deepEqual(back.sheet, { frameW: 24, frameH: 32, frames: 4 });
  const old = JSON.parse(JSON.stringify(projectToFile(sampleProject())));
  delete old.project.view;
  delete old.project.sheet;
  const v1 = readFile(old).project;
  assert.equal(v1.view, 'iso');
  assert.equal(v1.sheet, null);
  const parts = [makeFixedPart({ place: 'center', category: 'food' }), makeFixedPart({ id: 'b', place: 'origin', category: 'cloth' }), makeFixedPart({ id: 'c', category: 'thing' })];
  const pb = readFile(JSON.parse(JSON.stringify(partsToFile(parts)))).parts;
  assert.deepEqual(pb.map((x) => [x.category, x.place]), [['food', 'center'], ['cloth', 'origin'], ['thing', undefined]]);
});

test('broken sheet or place is refused', async () => {
  const { createProject: cp } = await import('../../src/core/project.js');
  const s = cp({ id: 's', name: '시트', width: 96, height: 32, now: 'T', firstLayerId: 'L1', view: 'flat', sheet: { frameW: 24, frameH: 32, frames: 4 } });
  const f = JSON.parse(JSON.stringify(projectToFile(s)));
  f.project.sheet.frames = 3;
  expectError(f, '층 데이터가 손상됐어요');
  const g = JSON.parse(JSON.stringify(projectToFile(s)));
  g.project.view = 'top';
  expectError(g, '층 데이터가 손상됐어요');
  const parts = JSON.parse(JSON.stringify(partsToFile([makeFixedPart({ place: 'middle' })])));
  expectError(parts, '부품 데이터가 손상됐어요');
});

test('a part file can carry the v0.8.0 한 채 (whole building) category', () => {
  const parts = [makeFixedPart({ id: 'w', category: 'whole' })];
  const back = readFile(JSON.parse(JSON.stringify(partsToFile(parts)))).parts;
  assert.equal(back[0].category, 'whole');
});

test('a part file can carry the v0.9.0 가축 (animal) category', () => {
  const parts = [makeFixedPart({ id: 'a', category: 'animal' })];
  const back = readFile(JSON.parse(JSON.stringify(partsToFile(parts)))).parts;
  assert.equal(back[0].category, 'animal');
});
