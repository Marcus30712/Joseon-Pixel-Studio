import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, PHONE, DESKTOP, openApp, dotToClient, touchDrag, pinch, throttleCpu } from './helpers.js';
import { linePoints } from '../../src/core/raster.js';

let server;
let browser;
before(async () => { server = await startServer(); browser = await launch(); });
after(async () => { await browser?.close(); await server?.close(); });

const painted = (page) => page.evaluate(() => window.__studio.paintedCount());
const sample = (page, x, y) => page.evaluate(([a, b]) => window.__studio.sample(a, b), [x, y]);

/** 편집 화면 열기 (Task 11부터는 목록에서 새 작품을 만든다) */
async function openNewProject(page) {
  await page.evaluate(() => window.__studio.openNew && window.__studio.openNew());
  await page.waitForFunction(() => window.__studio.editor);
}

test('phone: canvas takes at least half the screen height', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await openNewProject(page);
  const box = await page.locator('canvas.art').boundingBox();
  assert.ok(box.height >= 844 * 0.5, `canvas height ${box.height}`);
  for (const b of await page.locator('.tools button').all()) {
    const bb = await b.boundingBox();
    assert.ok(bb.width >= 40 && bb.height >= 40, `tool button ${bb.width}x${bb.height}`);
  }
  await ctx.close();
});

test('phone: one-finger drag draws a continuous line, pinch zooms without drawing', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await openNewProject(page);
  const from = [40, 60];
  const to = [100, 90];
  const pts = [];
  for (let i = 0; i <= 6; i++) {
    pts.push(await dotToClient(page, from[0] + ((to[0] - from[0]) * i) / 6, from[1] + ((to[1] - from[1]) * i) / 6));
  }
  await touchDrag(page, pts);
  for (const [x, y] of linePoints(...from, ...to)) assert.notEqual(await sample(page, x, y), 0, `gap at ${x},${y}`);
  const count = await painted(page);
  const zoom0 = await page.evaluate(() => window.__studio.view().zoom);
  const box = await page.locator('canvas.art').boundingBox();
  await pinch(page, { x: box.x + box.width / 2, y: box.y + box.height / 2 }, 60, 220);
  const zoom1 = await page.evaluate(() => window.__studio.view().zoom);
  assert.ok(zoom1 > zoom0, `zoom ${zoom0} → ${zoom1}`);
  assert.equal(await painted(page), count);
  await ctx.close();
});

test('phone: pinching with fill selected does not fill', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await openNewProject(page);
  await page.locator('.parts-tabs button', { hasText: '지붕' }).tap();
  await page.locator('.parts-thumbs button[title="맞배 기와지붕"]').tap();
  await page.locator('.tools button[data-tool="fill"]').tap();
  const checksum = () => page.evaluate(() => {
    const p = window.__studio.project();
    let sum = 0;
    for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) sum = (sum * 31 + window.__studio.sample(x, y)) >>> 0;
    return sum;
  });
  const before = await checksum();
  const anchor = await page.evaluate(() => window.__studio.project().anchor);
  const c = await dotToClient(page, anchor.x + 30, anchor.y - 70);
  await pinch(page, { x: c.x + 20, y: c.y }, 40, 160); // first finger lands on the roof
  assert.equal(await checksum(), before);
  await ctx.close();
});

test('phone: place the roof part and widen it in the layer sheet', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await openNewProject(page);
  const layers = () => page.evaluate(() => window.__studio.project().layers.length);
  const n0 = await layers();
  await page.locator('.parts-tabs button', { hasText: '지붕' }).tap();
  await page.locator('.parts-thumbs button[title="맞배 기와지붕"]').tap();
  assert.equal(await layers(), n0 + 1);
  await page.locator('.tools button[data-action="layers"]').tap();
  await page.locator('.sheet button[data-action="spans-plus"]').tap();
  const spans = await page.evaluate(() => window.__studio.activeLayer().part.spans);
  assert.equal(spans, 4);
  await ctx.close();
});

test('phone: widening a touched-up part asks first; cancel keeps it', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await openNewProject(page);
  await page.locator('.parts-tabs button', { hasText: '지붕' }).tap();
  await page.locator('.parts-thumbs button[title="맞배 기와지붕"]').tap();
  const anchor = await page.evaluate(() => window.__studio.project().anchor);
  const p = await dotToClient(page, anchor.x + 30, anchor.y - 70);
  await touchDrag(page, [p, { x: p.x + 1, y: p.y }]);
  assert.equal(await page.evaluate(() => window.__studio.activeLayer().edited), true);
  await page.locator('.tools button[data-action="layers"]').tap();
  await page.locator('.sheet button[data-action="spans-plus"]').tap();
  const dialog = page.locator('.dialog');
  await dialog.waitFor();
  assert.match(await dialog.textContent(), /다듬은 부분이 지워져요\. 바꿀까요\?/);
  await dialog.locator('button', { hasText: '취소' }).tap();
  assert.equal(await page.evaluate(() => window.__studio.activeLayer().part.spans), 3);
  await ctx.close();
});

test('phone: stroke handling stays fast on a big busy canvas', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await openNewProject(page);
  await page.evaluate(() => window.__studio.makeBusy(256, 256, 15));
  await throttleCpu(page, 4);
  const avg = await page.evaluate(() => window.__studio.timeStroke(60));
  await throttleCpu(page, 1);
  assert.ok(avg < 16, `average ${avg.toFixed(2)} ms per point`);
  await ctx.close();
});

test('desktop: wheel zooms, Ctrl+Z undoes, B/E switch tools', async () => {
  const ctx = await browser.newContext(DESKTOP);
  const page = await openApp(ctx, server.url);
  await openNewProject(page);
  const a = await dotToClient(page, 10, 10);
  const b = await dotToClient(page, 30, 10);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 4 });
  await page.mouse.up();
  assert.notEqual(await sample(page, 20, 10), 0);
  await page.keyboard.press('Control+z');
  assert.equal(await sample(page, 20, 10), 0);
  await page.keyboard.press('e');
  assert.equal(await page.evaluate(() => window.__studio.editor.state.tool), 'eraser');
  await page.keyboard.press('b');
  assert.equal(await page.evaluate(() => window.__studio.editor.state.tool), 'pencil');
  const z0 = await page.evaluate(() => window.__studio.view().zoom);
  await page.mouse.move(a.x, a.y);
  await page.mouse.wheel(0, -200);
  await page.waitForFunction((z) => window.__studio.view().zoom > z, z0);
  await ctx.close();
});
