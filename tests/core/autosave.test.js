import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createAutosaver } from '../../src/core/autosave.js';

beforeEach(() => mock.timers.enable({ apis: ['setTimeout'] }));
afterEach(() => mock.timers.reset());

const settle = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

function setup(saveImpl) {
  const calls = [];
  const statuses = [];
  const saver = createAutosaver({
    save: () => { calls.push(1); return saveImpl ? saveImpl(calls.length) : Promise.resolve(); },
    onStatus: (s) => statuses.push(s),
  });
  return { saver, calls, statuses };
}

test('debounces: saves once, 1000ms after the last change', async () => {
  const { saver, calls, statuses } = setup();
  saver.markDirty();
  mock.timers.tick(400);
  saver.markDirty();
  mock.timers.tick(400);
  saver.markDirty();
  mock.timers.tick(999);
  await settle();
  assert.equal(calls.length, 0);
  mock.timers.tick(1);
  await settle();
  assert.equal(calls.length, 1);
  assert.deepEqual(statuses, ['saving', 'saved']);
});

test('flush saves a pending change right away, and nothing when clean', async () => {
  const { saver, calls } = setup();
  await saver.flush();
  assert.equal(calls.length, 0);
  saver.markDirty();
  await saver.flush();
  assert.equal(calls.length, 1);
  mock.timers.tick(2000);
  await settle();
  assert.equal(calls.length, 1);
});

test('a failed save reports error and is retried on the next change', async () => {
  const { saver, calls, statuses } = setup((n) => (n === 1 ? Promise.reject(new Error('quota')) : Promise.resolve()));
  saver.markDirty();
  mock.timers.tick(1000);
  await settle();
  assert.equal(statuses.at(-1), 'error');
  saver.markDirty();
  mock.timers.tick(1000);
  await settle();
  assert.equal(calls.length, 2);
  assert.equal(statuses.at(-1), 'saved');
});

test('a change during a save triggers one more save afterwards', async () => {
  let release;
  const { saver, calls } = setup((n) => (n === 1 ? new Promise((r) => { release = r; }) : Promise.resolve()));
  saver.markDirty();
  mock.timers.tick(1000);
  await settle();
  assert.equal(calls.length, 1);
  saver.markDirty();
  mock.timers.tick(1000);
  await settle();
  assert.equal(calls.length, 1); // waits for the first save
  release();
  await settle();
  assert.equal(calls.length, 2);
});

test('dispose flushes pending save', async () => {
  const { saver, calls } = setup();
  saver.markDirty();
  mock.timers.tick(300);
  await saver.dispose();
  assert.equal(calls.length, 1);
  saver.markDirty();
  mock.timers.tick(5000);
  await settle();
  assert.equal(calls.length, 1); // disposed: no more autosaves
});
