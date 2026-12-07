import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, PHONE, openApp, dotToClient, touchDrag } from './helpers.js';

let server;
let browser;
before(async () => { server = await startServer(); browser = await launch(); });
after(async () => { await browser?.close(); await server?.close(); });

const sample = (page, x, y) => page.evaluate(([a, b]) => window.__studio.sample(a, b), [x, y]);
const cards = (page) => page.locator('.cards .card');

async function newProjectFromList(page) {
  await page.locator('button[data-action="new"]').tap();
  await page.locator('.dialog button.primary').tap();
  await page.waitForFunction(() => window.__studio.editor);
}

async function drawDot(page, x, y) {
  const p = await dotToClient(page, x, y);
  await touchDrag(page, [p, { x: p.x + 0.5, y: p.y }]);
  assert.notEqual(await sample(page, x, y), 0);
}

async function back(page) {
  await page.locator('.topbar .back').tap();
  await page.locator('.list-screen').waitFor();
}

test('a drawing survives a reload', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await newProjectFromList(page);
  await drawDot(page, 50, 50);
  await page.locator('.save-status', { hasText: '저장됨' }).waitFor();
  await page.reload();
  await page.waitForFunction(() => window.__studio && window.__studio.ready);
  assert.equal(await cards(page).count(), 1);
  assert.match(await cards(page).first().textContent(), /작품 1/);
  await cards(page).first().locator('button.open').tap();
  await page.waitForFunction(() => window.__studio.editor);
  assert.notEqual(await sample(page, 50, 50), 0);
  await ctx.close();
});

test('back right after drawing keeps the stroke', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await newProjectFromList(page);
  await drawDot(page, 70, 40);
  await back(page);
  await cards(page).first().locator('button.open').tap();
  await page.waitForFunction(() => window.__studio.editor);
  assert.notEqual(await sample(page, 70, 40), 0);
  await ctx.close();
});

test('a broken file is refused and nothing changes', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await newProjectFromList(page);
  await back(page);
  const n = await cards(page).count();
  await page.locator('input[type="file"]').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{bad') });
  await page.locator('.notice', { hasText: '파일을 읽을 수 없어요' }).waitFor();
  assert.equal(await cards(page).count(), n);
  await ctx.close();
});

test('importing a project whose id already exists adds a second card', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await newProjectFromList(page);
  await drawDot(page, 20, 20);
  const json = await page.evaluate(() => window.__studio.exportProjectJson());
  await back(page);
  await page.locator('input[type="file"]').setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(json) });
  await page.locator('.notice', { hasText: '작품을 불러왔어요' }).waitFor();
  assert.equal(await cards(page).count(), 2);
  await ctx.close();
});

test('my part is kept across reloads and can be deleted with a long press', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await newProjectFromList(page);
  await drawDot(page, 30, 30);
  await page.locator('.tools button[data-action="layers"]').tap();
  await page.locator('.sheet button[data-action="save-part"]').tap();
  await page.locator('.dialog input[name="name"]').fill('내 굴뚝');
  await page.locator('.dialog button.primary').tap();
  await page.locator('.notice', { hasText: '내 부품에 저장했어요' }).waitFor();
  await page.locator('.save-status', { hasText: '저장됨' }).waitFor();
  await page.reload();
  await page.waitForFunction(() => window.__studio && window.__studio.ready);
  await cards(page).first().locator('button.open').tap();
  await page.waitForFunction(() => window.__studio.editor);
  await page.locator('.parts-tabs button', { hasText: '내 부품' }).tap();
  const thumb = page.locator('.parts-thumbs button[title="내 굴뚝"]');
  await thumb.waitFor();
  const box = await thumb.boundingBox();
  const s = await page.context().newCDPSession(page);
  await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + 20, y: box.y + 20, id: 1 }] });
  await page.waitForTimeout(800);
  await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.locator('.sheet button', { hasText: '삭제' }).tap();
  await page.locator('.dialog button.primary').tap();
  await thumb.waitFor({ state: 'detached' });
  await ctx.close();
});

test('hiding the page saves right away', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await newProjectFromList(page);
  await page.locator('.save-status', { hasText: '저장됨' }).waitFor();
  await drawDot(page, 60, 60);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.locator('.save-status', { hasText: '저장됨' }).waitFor({ timeout: 600 });
  const saved = await page.evaluate(async () => {
    const r = indexedDB.open('joseon-pixel-studio');
    const db = await new Promise((res) => { r.onsuccess = () => res(r.result); });
    const rec = await new Promise((res) => {
      const q = db.transaction('projects').objectStore('projects').get(window.__studio.project().id);
      q.onsuccess = () => res(q.result);
    });
    return rec.project.layers.some((l) => l.raster.data.some((v) => v !== 0));
  });
  assert.equal(saved, true);
  await ctx.close();
});

test('leaving while saves fail keeps the work for this session', async () => {
  const ctx = await browser.newContext(PHONE);
  await ctx.addInitScript(() => {
    const orig = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function put(...args) {
      if (this.name === 'projects') throw new DOMException('full', 'QuotaExceededError');
      return orig.apply(this, args);
    };
  });
  const page = await openApp(ctx, server.url);
  await newProjectFromList(page);
  await drawDot(page, 33, 44);
  await page.locator('.save-status', { hasText: '저장 실패' }).waitFor();
  await back(page);
  assert.equal(await cards(page).count(), 1);
  await cards(page).first().locator('button.open').tap();
  await page.waitForFunction(() => window.__studio.editor);
  assert.notEqual(await sample(page, 33, 44), 0);
  await ctx.close();
});

test('works without indexedDB', async () => {
  const ctx = await browser.newContext(PHONE);
  await ctx.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { get() { return undefined; }, configurable: true });
  });
  const page = await openApp(ctx, server.url);
  await page.locator('.storage-warning').waitFor();
  await newProjectFromList(page);
  await drawDot(page, 40, 40);
  await page.locator('.save-status', { hasText: '저장 실패' }).waitFor();
  await ctx.close();
});

test('only the joseon-pixel-studio database is created', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await newProjectFromList(page);
  await drawDot(page, 10, 10);
  await page.locator('.save-status', { hasText: '저장됨' }).waitFor();
  const names = await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name));
  assert.deepEqual(names, ['joseon-pixel-studio']);
  await ctx.close();
});
