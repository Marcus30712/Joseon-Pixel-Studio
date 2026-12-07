import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEditor } from '../../src/core/editor.js';
import { createHistory } from '../../src/core/history.js';
import { createProject, getLayer, getActiveLayer } from '../../src/core/project.js';
import { compositeLayers, sampleAt, paintPoints } from '../../src/core/layers.js';
import { linePoints, getPx } from '../../src/core/raster.js';
import { A, B, C, D, makeStretchPart, makeFixedPart } from './helpers.js';

function setup({ size = 16, width = size, height = size, view, sheet } = {}) {
  const project = createProject({ id: 'p', name: '작품 1', width, height, now: 'T', firstLayerId: 'L1', view, sheet });
  const parts = new Map([
    ['test-stretch', makeStretchPart()],
    ['test-fixed', makeFixedPart({ step: { dx: 24, dy: -12 } })],
  ]);
  let n = 0;
  const notices = [];
  const changes = [];
  const editor = createEditor({
    project, parts, history: createHistory(), newId: () => `N${++n}`,
    onChange: (k) => changes.push(k), onNotice: (m) => notices.push(m),
  });
  editor.setColor(A);
  return { project, parts, editor, notices, changes };
}

const row = (p, y, x0, x1) => Array.from({ length: x1 - x0 + 1 }, (_, i) => sampleAt(p, x0 + i, y));

test('pencil stroke is one undo unit', () => {
  const { project, editor } = setup();
  editor.pointerDown(1, 1);
  editor.pointerMove(5, 1);
  editor.pointerUp();
  assert.deepEqual(row(project, 1, 1, 5), [A, A, A, A, A]);
  assert.equal(editor.canUndo(), true);
  editor.undo();
  assert.deepEqual(row(project, 1, 1, 5), [0, 0, 0, 0, 0]);
  editor.redo();
  assert.equal(sampleAt(project, 3, 1), A);
});

test('stroke leaving and re-entering canvas', () => {
  const { project, editor } = setup();
  editor.pointerDown(2, 2);
  editor.pointerMove(-5, 2);
  editor.pointerMove(4, 2);
  editor.pointerUp();
  assert.deepEqual(row(project, 2, 0, 4), [A, A, A, A, A]);
  const layer = getActiveLayer(project);
  assert.ok(layer.x >= 0);
  assert.equal(layer.raster.w, 5);
});

test('cancelPointer reverts the stroke without history', () => {
  const { project, editor } = setup();
  editor.pointerDown(1, 1);
  editor.pointerMove(6, 1);
  editor.cancelPointer();
  assert.equal(sampleAt(project, 3, 1), 0);
  assert.equal(editor.canUndo(), false);
  editor.pointerMove(9, 9);
  editor.pointerUp();
  assert.equal(sampleAt(project, 9, 9), 0);
});

test('undo during stroke', () => {
  const { project, editor } = setup();
  editor.pointerDown(1, 1);
  editor.pointerMove(4, 1);
  editor.undo();
  assert.equal(sampleAt(project, 2, 1), 0);
  assert.equal(editor.canRedo(), true);
  editor.pointerMove(9, 9);
  editor.pointerUp();
  assert.equal(sampleAt(project, 9, 9), 0);
  assert.equal(compositeLayers(project).data.some((v) => v !== 0), false);
});

test('drawing on a hidden layer is refused with a notice', () => {
  const { project, editor, notices } = setup();
  editor.toggleVisible('L1');
  editor.pointerDown(2, 2);
  editor.pointerUp();
  assert.deepEqual(notices, ['숨긴 층에는 그릴 수 없어요']);
  assert.equal(getLayer(project, 'L1').raster.w, 0);
});

test('picker takes the visible color and returns to the previous tool', () => {
  const { editor, notices } = setup();
  editor.setColor(B);
  editor.pointerDown(3, 3); editor.pointerUp();
  editor.setColor(A);
  editor.setTool('line');
  editor.setTool('picker');
  editor.pointerDown(3, 3); editor.pointerUp();
  assert.equal(editor.state.color, B);
  assert.equal(editor.state.tool, 'line');
  editor.setTool('picker');
  editor.pointerDown(10, 10); editor.pointerUp();
  assert.deepEqual(notices, ['투명한 곳이에요']);
  assert.equal(editor.state.tool, 'line');
});

test('setColor switches eraser to pencil and keeps 8 recent colors', () => {
  const { editor } = setup();
  editor.setTool('eraser');
  editor.setColor(B);
  assert.equal(editor.state.tool, 'pencil');
  for (let i = 1; i <= 9; i++) editor.setColor((0xFF000000 | i) >>> 0);
  editor.setColor((0xFF000000 | 5) >>> 0);
  const rc = editor.state.recentColors;
  assert.equal(rc.length, 8);
  assert.equal(rc[0], (0xFF000000 | 5) >>> 0);
  assert.equal(new Set(rc).size, 8);
});

test('eraser removes pixels', () => {
  const { project, editor } = setup();
  editor.pointerDown(3, 3); editor.pointerMove(5, 3); editor.pointerUp();
  editor.setTool('eraser');
  editor.pointerDown(4, 3); editor.pointerUp();
  assert.deepEqual(row(project, 3, 3, 5), [A, 0, A]);
});

test('line with iso magnet', () => {
  const { project, editor } = setup();
  editor.setTool('line');
  editor.pointerDown(2, 10);
  editor.pointerMove(11, 6);
  const preview = editor.linePreview();
  assert.deepEqual(preview.cells, linePoints(2, 10, 10, 6));
  assert.equal(preview.color, A);
  assert.equal(sampleAt(project, 2, 10), 0); // nothing drawn yet
  editor.pointerUp();
  for (const [x, y] of linePoints(2, 10, 10, 6)) assert.equal(sampleAt(project, x, y), A);
  assert.equal(editor.linePreview(), null);
  editor.state.isoMagnet = false;
  editor.pointerDown(0, 0); editor.pointerMove(11, 6);
  assert.deepEqual(editor.linePreview().cells.at(-1), [11, 6]);
  editor.cancelPointer();
});

test('move tool drag is one undo unit', () => {
  const { project, editor } = setup();
  editor.pointerDown(5, 5); editor.pointerUp();
  editor.setTool('move');
  editor.pointerDown(5, 5);
  editor.pointerMove(6, 6);
  editor.pointerMove(8, 7);
  editor.pointerUp();
  assert.equal(sampleAt(project, 8, 7), A);
  assert.equal(sampleAt(project, 5, 5), 0);
  editor.undo();
  assert.equal(sampleAt(project, 5, 5), A);
});

test('fill and picker wait for the finger to lift; a cancel drops them', () => {
  const { project, editor } = setup();
  editor.pointerDown(1, 1); editor.pointerMove(4, 1); editor.pointerUp();
  editor.setColor(C);
  editor.setTool('fill');
  editor.pointerDown(2, 1);
  editor.cancelPointer();
  assert.deepEqual(row(project, 1, 1, 4), [A, A, A, A]);
  editor.pointerDown(2, 1);
  assert.deepEqual(row(project, 1, 1, 4), [A, A, A, A]);
  editor.pointerUp();
  assert.deepEqual(row(project, 1, 1, 4), [C, C, C, C]);
  editor.setColor(B);
  editor.setTool('picker');
  editor.pointerDown(2, 1);
  editor.cancelPointer();
  assert.equal(editor.state.color, B);
  assert.equal(editor.state.tool, 'picker');
  editor.pointerDown(2, 1);
  editor.pointerUp();
  assert.equal(editor.state.color, C);
  assert.equal(editor.state.tool, 'fill');
});

test('fill is one undo unit', () => {
  const { project, editor } = setup();
  editor.pointerDown(1, 1); editor.pointerMove(4, 1); editor.pointerUp();
  editor.setColor(C);
  editor.setTool('fill');
  editor.pointerDown(2, 1); editor.pointerUp();
  assert.deepEqual(row(project, 1, 1, 4), [C, C, C, C]);
  editor.undo();
  assert.deepEqual(row(project, 1, 1, 4), [A, A, A, A]);
});

test('changing spans of an edited part asks first; force applies; undo restores', () => {
  const { project, editor } = setup({ size: 32 });
  const layer = editor.placePart('test-stretch', 1);
  assert.equal(project.activeLayerId, layer.id);
  editor.setColor(D);
  editor.pointerDown(10, 26); editor.pointerUp();
  assert.equal(editor.changeSpans(1), 'needsConfirm');
  assert.equal(getActiveLayer(project).part.spans, 1);
  assert.equal(editor.changeSpans(1, { force: true }), 'ok');
  assert.equal(getActiveLayer(project).part.spans, 2);
  assert.equal(sampleAt(project, 10, 26), A);
  editor.undo();
  assert.equal(getActiveLayer(project).part.spans, 1);
  assert.equal(sampleAt(project, 10, 26), D);
  assert.equal(editor.changeSpans(-1), 'limit');
});

test('the last layer cannot be removed', () => {
  const { editor, notices } = setup();
  assert.equal(editor.removeLayer('L1'), false);
  assert.deepEqual(notices, ['층이 하나는 있어야 해요']);
  editor.addEmptyLayer();
  assert.equal(editor.removeLayer('L1'), true);
  editor.undo();
  assert.equal(editor.project.layers.length, 2);
});

test('nudge ne moves by the part step', () => {
  const { project, editor } = setup({ size: 64 });
  const layer = editor.placePart('test-fixed');
  const [x, y] = [layer.x, layer.y];
  editor.nudge('ne');
  assert.deepEqual([getActiveLayer(project).x, getActiveLayer(project).y], [x + 24, y - 12]);
  editor.nudge('left');
  assert.equal(getActiveLayer(project).x, x + 23);
  editor.undo(); editor.undo();
  assert.deepEqual([getActiveLayer(project).x, getActiveLayer(project).y], [x, y]);
});

test('flipActive is undoable', () => {
  const { editor, project } = setup({ size: 32 });
  editor.placePart('test-stretch', 2);
  const before = [...getActiveLayer(project).raster.data];
  editor.flipActive();
  assert.equal(getActiveLayer(project).flipX, true);
  editor.undo();
  assert.deepEqual([...getActiveLayer(project).raster.data], before);
});

test('saveActiveAsMyPart trims and registers a fixed part', () => {
  const { editor, parts } = setup();
  assert.equal(editor.saveActiveAsMyPart('빈 것'), null);
  editor.pointerDown(3, 4); editor.pointerMove(5, 4); editor.pointerUp();
  editor.pointerDown(3, 6); editor.pointerUp();
  const part = editor.saveActiveAsMyPart('내 굴뚝');
  assert.equal(part.kind, 'fixed');
  assert.equal(part.category, 'mine');
  assert.equal(part.name, '내 굴뚝');
  assert.deepEqual([part.pixels.w, part.pixels.h], [3, 3]);
  assert.deepEqual(part.anchor, { x: 0, y: 2 });
  assert.equal(getPx(part.pixels, 0, 0), A);
  assert.equal(parts.get(part.id), part);
});

test('saveActiveAsMyPart on an icon project puts the part back on the same spot', () => {
  const { editor, project } = setup({ view: 'flat' });
  editor.pointerDown(3, 4); editor.pointerMove(5, 4); editor.pointerUp();
  const part = editor.saveActiveAsMyPart('점');
  assert.equal(part.place, 'origin');
  editor.placePart(part.id);
  const layer = getActiveLayer(project);
  assert.equal(layer.name, '점');
  assert.deepEqual([layer.x, layer.y], [0, 0]);
  assert.equal(getPx(layer.raster, 3 - layer.x, 4 - layer.y), A);
  assert.equal(getPx(layer.raster, 5 - layer.x, 4 - layer.y), A);
});

test('saveActiveAsMyPart on a walk sheet keeps every frame in place', () => {
  const sheet = { frameW: 24, frameH: 32, frames: 4 };
  const { editor, project } = setup({ width: 96, height: 32, view: 'flat', sheet });
  editor.pointerDown(30, 10); editor.pointerUp();
  editor.pointerDown(80, 20); editor.pointerUp();
  const part = editor.saveActiveAsMyPart('내 옷');
  assert.equal(part.frames, 4);
  editor.placePart(part.id);
  const layer = getActiveLayer(project);
  assert.equal(getPx(layer.raster, 30 - layer.x, 10 - layer.y), A);
  assert.equal(getPx(layer.raster, 80 - layer.x, 20 - layer.y), A);
});

test('resizing a walk sheet so the frames no longer fit tells the user', async () => {
  const { NOTICE_SHEET_LOST } = await import('../../src/core/editor.js');
  const sheet = { frameW: 24, frameH: 32, frames: 4 };
  const { editor, project, notices } = setup({ width: 96, height: 32, view: 'flat', sheet });
  editor.resizeCanvas(96, 40);
  assert.deepEqual(notices, []);
  assert.deepEqual(project.sheet, { frameW: 24, frameH: 40, frames: 4 });
  editor.resizeCanvas(98, 40);
  assert.equal(project.sheet, null);
  assert.deepEqual(notices, [NOTICE_SHEET_LOST]);
  assert.match(NOTICE_SHEET_LOST, /4의 배수/);
  editor.undo();
  assert.deepEqual(project.sheet, { frameW: 24, frameH: 40, frames: 4 });
});

test('flip on a walk sheet keeps the walk order', () => {
  const sheet = { frameW: 24, frameH: 32, frames: 4 };
  const { editor, project } = setup({ width: 96, height: 32, view: 'flat', sheet });
  editor.pointerDown(2, 3); editor.pointerUp();     // 0번 칸
  editor.pointerDown(50, 3); editor.pointerUp();    // 2번 칸
  editor.flipActive();
  assert.equal(sampleAt(project, 21, 3), A);
  assert.equal(sampleAt(project, 69, 3), A);
  assert.equal(sampleAt(project, 93, 3), 0);
  editor.undo();
  assert.equal(sampleAt(project, 2, 3), A);
  assert.equal(sampleAt(project, 50, 3), A);
});

test('drawing tools ignore presses outside the canvas', () => {
  const { project, editor } = setup();
  editor.pointerDown(-1, 3); editor.pointerMove(3, 3); editor.pointerUp();
  assert.equal(sampleAt(project, 3, 3), 0);
  assert.equal(editor.canUndo(), false);
});

test('resizeCanvas is undoable', () => {
  const { project, editor } = setup();
  editor.resizeCanvas(32, 24);
  assert.deepEqual([project.width, project.height], [32, 24]);
  editor.undo();
  assert.deepEqual([project.width, project.height], [16, 16]);
});

test('composite matches compositeLayers after a mixed sequence', () => {
  const { project, editor } = setup({ size: 32 });
  editor.pointerDown(1, 1); editor.pointerMove(8, 3); editor.pointerUp();
  editor.placePart('test-stretch', 3);
  editor.setColor(C);
  editor.pointerDown(12, 20); editor.pointerMove(14, 22); editor.pointerUp();
  editor.setActive('L1');
  editor.setTool('fill');
  editor.pointerDown(1, 1); editor.pointerUp();
  editor.undo();
  editor.toggleVisible('L1');
  editor.redo();
  assert.deepEqual([...editor.composite().data], [...compositeLayers(project).data]);
  paintPoints(getLayer(project, 'L1'), [[0, 0]], B, 32, 32, 1);
});
