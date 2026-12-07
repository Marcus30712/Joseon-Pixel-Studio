import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { startServer, launch, PHONE, DESKTOP, openApp, dotToClient } from './helpers.js';

let server;
let browser;
before(async () => { server = await startServer(); browser = await launch(); });
after(async () => { await browser?.close(); await server?.close(); });

/** PNG 파일을 페이지에서 디코딩해 크기와 몇몇 도트를 읽는다 */
async function decodePng(page, path, points) {
  const b64 = (await readFile(path)).toString('base64');
  return page.evaluate(async ([data, pts]) => {
    const blob = await (await fetch(`data:image/png;base64,${data}`)).blob();
    const bmp = await createImageBitmap(blob);
    const c = new OffscreenCanvas(bmp.width, bmp.height);
    const g = c.getContext('2d');
    g.drawImage(bmp, 0, 0);
    return { w: bmp.width, h: bmp.height, px: pts.map(([x, y]) => [...g.getImageData(x, y, 1, 1).data]) };
  }, [b64, points]);
}

async function exportAt(page, scale) {
  await page.locator('.topbar button[data-action="menu"]').click();
  await page.locator('.sheet .menu-item', { hasText: 'PNG 내보내기' }).click();
  await page.locator(`.sheet button[data-scale="${scale}"]`).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('.sheet button[data-action="export-png"]').click(),
  ]);
  return download;
}

test('PNG export: exact size and dots at 1× and 4×', async () => {
  const ctx = await browser.newContext({ ...DESKTOP, acceptDownloads: true });
  const page = await openApp(ctx, server.url);
  await page.evaluate(() => window.__studio.openNew());
  await page.waitForFunction(() => window.__studio.editor);
  const p = await dotToClient(page, 10, 20);
  await page.mouse.click(p.x, p.y);
  assert.notEqual(await page.evaluate(() => window.__studio.sample(10, 20)), 0);

  const d1 = await exportAt(page, 1);
  assert.equal(d1.suggestedFilename(), '작품_1-192x192-1x.png');
  const img1 = await decodePng(page, await d1.path(), [[10, 20], [0, 0], [11, 20]]);
  assert.deepEqual([img1.w, img1.h], [192, 192]);
  assert.deepEqual(img1.px[0], [26, 26, 29, 255]);
  assert.equal(img1.px[1][3], 0);
  assert.equal(img1.px[2][3], 0);

  const d4 = await exportAt(page, 4);
  assert.equal(d4.suggestedFilename(), '작품_1-192x192-4x.png');
  const img4 = await decodePng(page, await d4.path(), [[40, 80], [43, 83], [44, 80]]);
  assert.deepEqual([img4.w, img4.h], [768, 768]);
  assert.deepEqual(img4.px[0], [26, 26, 29, 255]);
  assert.deepEqual(img4.px[1], [26, 26, 29, 255]);
  assert.equal(img4.px[2][3], 0);
  await ctx.close();
});

test('the app opens offline after the first visit', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await page.waitForFunction(async () => {
    const reg = await navigator.serviceWorker.ready;
    return !!reg.active && !!navigator.serviceWorker.controller;
  });
  await ctx.setOffline(true);
  await page.reload();
  await page.locator('.list-screen').waitFor({ timeout: 10000 });
  assert.equal(await page.locator('.list-screen h1').textContent(), '조선 픽셀 스튜디오');
  await ctx.close();
});

test('the page links the manifest', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const res = await page.request.get(new URL(href, server.url).href);
  assert.equal((await res.json()).name, '조선 픽셀 스튜디오');
  await ctx.close();
});
