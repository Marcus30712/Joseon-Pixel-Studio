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

/** GIF를 브라우저의 이미지 해독기(ImageDecoder)로 읽어 칸 수·크기·몇몇 도트를 얻는다 */
async function decodeGifInPage(page, path, frameIndex, points) {
  const b64 = (await readFile(path)).toString('base64');
  return page.evaluate(async ([data, index, pts]) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const dec = new ImageDecoder({ data: bytes, type: 'image/gif' });
    await dec.tracks.ready;
    const track = dec.tracks.selectedTrack;
    const { image } = await dec.decode({ frameIndex: index });
    const c = new OffscreenCanvas(image.displayWidth, image.displayHeight);
    const g = c.getContext('2d');
    g.drawImage(image, 0, 0);
    const out = { frames: track.frameCount, loop: track.repetitionCount, w: image.displayWidth, h: image.displayHeight,
      px: pts.map(([x, y]) => [...g.getImageData(x, y, 1, 1).data]) };
    image.close();
    return out;
  }, [b64, frameIndex, points]);
}

test('GIF export: only on character sheets, 4 looping frames that match the sheet', async () => {
  const ctx = await browser.newContext({ ...DESKTOP, acceptDownloads: true });
  const page = await openApp(ctx, server.url);
  // 쿼터뷰 작품 메뉴에는 없다
  await page.evaluate(() => window.__studio.openNew());
  await page.waitForFunction(() => window.__studio.editor);
  await page.locator('.topbar button[data-action="menu"]').click();
  assert.equal(await page.locator('.sheet .menu-item', { hasText: 'GIF 내보내기' }).count(), 0);
  await page.locator('.sheet .sheet-close').click();
  // 캐릭터 시트 작품에는 'GIF 내보내기' 하나
  await page.evaluate(() => window.__studio.openNew('sheet'));
  await page.waitForFunction(() => window.__studio.project().sheet);
  await page.locator('.topbar button[data-action="menu"]').click();
  assert.deepEqual(await page.locator('.sheet .menu-item', { hasText: 'GIF' }).allTextContents(), ['GIF 내보내기']);
  await page.locator('.sheet .sheet-close').click();
  await page.evaluate(() => { window.__studio.editor.placePart('body-base'); window.__studio.editor.placePart('farmer-clothes'); });
  // 1번 칸(가운데쯤)에서 칠해진 도트 하나를 고른다
  const probe = await page.evaluate(() => {
    for (let y = 31; y >= 0; y--) for (let x = 24; x < 48; x++) {
      const v = window.__studio.sample(x, y);
      if (v) return { x: x - 24, y, rgb: [(v >>> 16) & 255, (v >>> 8) & 255, v & 255] };
    }
    return null;
  });
  assert.ok(probe);
  await page.locator('.topbar button[data-action="menu"]').click();
  await page.locator('.sheet .menu-item', { hasText: 'GIF 내보내기' }).click();
  await page.locator('.sheet button[data-scale="2"]').click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('.sheet button[data-action="export-gif"]').click(),
  ]);
  assert.equal(download.suggestedFilename(), '작품_1-anim-24x32-2x.gif');
  const gif = await decodeGifInPage(page, await download.path(), 1, [[probe.x * 2, probe.y * 2], [0, 0]]);
  assert.deepEqual([gif.frames, gif.w, gif.h], [4, 48, 64]);
  assert.equal(gif.loop, Infinity);
  assert.deepEqual(gif.px[0], [...probe.rgb, 255]);
  assert.equal(gif.px[1][3], 0);
  await ctx.close();
});

test('turntable GIF: a placed thing spins in 8 frames; long walls have no button', async () => {
  const ctx = await browser.newContext({ ...DESKTOP, acceptDownloads: true });
  const page = await openApp(ctx, server.url);
  await page.evaluate(() => window.__studio.openNew());
  await page.waitForFunction(() => window.__studio.editor);
  // 돌담(늘어나는 부품)에는 버튼이 없다
  await page.evaluate(() => window.__studio.editor.placePart('stone-wall'));
  await page.locator('.tools button[data-action="layers"]').click();
  assert.equal(await page.locator('.sheet button[data-action="turn-gif"]').count(), 0);
  await page.locator('.sheet .sheet-close').click();
  // 우물
  await page.evaluate(() => window.__studio.editor.placePart('well'));
  await page.locator('.tools button[data-action="layers"]').click();
  await page.locator('.sheet button[data-action="turn-gif"]').click();
  await page.locator('.sheet button[data-scale="2"]').click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('.sheet button[data-action="export-turn-gif"]').click(),
  ]);
  const m = download.suggestedFilename().match(/^우물-turn-(\d+)x(\d+)-2x\.gif$/);
  assert.ok(m, download.suggestedFilename());
  const gif = await decodeGifInPage(page, await download.path(), 2, [[0, 0]]);
  assert.deepEqual([gif.frames, gif.w, gif.h], [8, Number(m[1]) * 2, Number(m[2]) * 2]);
  assert.equal(gif.loop, Infinity);
  await ctx.close();
});

test('new things (v0.7.0): 소달구지 picked from the 물건 tab spins in 8 frames too', async () => {
  const ctx = await browser.newContext({ ...DESKTOP, acceptDownloads: true });
  const page = await openApp(ctx, server.url);
  await page.evaluate(() => window.__studio.openNew());
  await page.waitForFunction(() => window.__studio.editor);
  await page.locator('.parts-tabs button', { hasText: '물건' }).click();
  await page.locator('.parts-thumbs button[title="소달구지"]').click();
  assert.ok(await page.evaluate(() => window.__studio.paintedCount()) > 300);
  await page.locator('.tools button[data-action="layers"]').click();
  await page.locator('.sheet button[data-action="turn-gif"]').click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('.sheet button[data-action="export-turn-gif"]').click(),
  ]);
  const m = download.suggestedFilename().match(/^소달구지-turn-(\d+)x(\d+)-(\d+)x\.gif$/);
  assert.ok(m, download.suggestedFilename());
  const s = Number(m[3]);
  const gif = await decodeGifInPage(page, await download.path(), s, [[0, 0]]);
  assert.deepEqual([gif.frames, gif.w, gif.h], [8, Number(m[1]) * s, Number(m[2]) * s]);
  await ctx.close();
});

test('whole buildings (v0.8.0): 성문 from the 한 채 tab spins in 8 frames', async () => {
  const ctx = await browser.newContext({ ...DESKTOP, acceptDownloads: true });
  const page = await openApp(ctx, server.url);
  await page.evaluate(() => window.__studio.openNew());
  await page.waitForFunction(() => window.__studio.editor);
  await page.locator('.parts-tabs button', { hasText: '한 채' }).click();
  await page.locator('.parts-thumbs button[title="성문"]').click();
  assert.ok(await page.evaluate(() => window.__studio.paintedCount()) > 1000);
  await page.locator('.tools button[data-action="layers"]').click();
  await page.locator('.sheet button[data-action="turn-gif"]').click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('.sheet button[data-action="export-turn-gif"]').click(),
  ]);
  const m = download.suggestedFilename().match(/^성문-turn-(\d+)x(\d+)-(\d+)x\.gif$/);
  assert.ok(m, download.suggestedFilename());
  const s = Number(m[3]);
  const gif = await decodeGifInPage(page, await download.path(), s, [[0, 0]]);
  assert.deepEqual([gif.frames, gif.w, gif.h], [8, Number(m[1]) * s, Number(m[2]) * s]);
  await ctx.close();
});

test('animals (v0.9.0): 황소 from the 가축 tab spins in 8 frames', async () => {
  const ctx = await browser.newContext({ ...DESKTOP, acceptDownloads: true });
  const page = await openApp(ctx, server.url);
  await page.evaluate(() => window.__studio.openNew());
  await page.waitForFunction(() => window.__studio.editor);
  await page.locator('.parts-tabs button', { hasText: '가축' }).click();
  await page.locator('.parts-thumbs button[title="황소"]').click();
  assert.ok(await page.evaluate(() => window.__studio.paintedCount()) > 200);
  await page.locator('.tools button[data-action="layers"]').click();
  await page.locator('.sheet button[data-action="turn-gif"]').click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('.sheet button[data-action="export-turn-gif"]').click(),
  ]);
  const m = download.suggestedFilename().match(/^황소-turn-(\d+)x(\d+)-(\d+)x\.gif$/);
  assert.ok(m, download.suggestedFilename());
  const s = Number(m[3]);
  const gif = await decodeGifInPage(page, await download.path(), s, [[0, 0]]);
  assert.deepEqual([gif.frames, gif.w, gif.h], [8, Number(m[1]) * s, Number(m[2]) * s]);
  await ctx.close();
});

test('animal motion (v0.10.0): 황소 walks as a 4-frame GIF and wags as a 4-frame PNG strip', async () => {
  const ctx = await browser.newContext({ ...DESKTOP, acceptDownloads: true });
  const page = await openApp(ctx, server.url);
  await page.evaluate(() => window.__studio.openNew());
  await page.waitForFunction(() => window.__studio.editor);
  await page.locator('.parts-tabs button', { hasText: '가축' }).click();
  await page.locator('.parts-thumbs button[title="황소"]').click();
  await page.locator('.tools button[data-action="layers"]').click();
  await page.locator('.sheet button[data-action="motion-gif"]').click();
  assert.ok(!(await page.locator('.sheet').innerText()).includes('null'), 'no stray "null" text in the dialog');
  // 걷기 GIF
  const [gifDl] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('.sheet button[data-action="export-motion-gif"]').click(),
  ]);
  const g = gifDl.suggestedFilename().match(/^황소-walk-(\d+)x(\d+)-(\d+)x\.gif$/);
  assert.ok(g, gifDl.suggestedFilename());
  const gif = await decodeGifInPage(page, await gifDl.path(), Number(g[3]), [[0, 0]]);
  assert.deepEqual([gif.frames, gif.w, gif.h], [4, Number(g[1]) * Number(g[3]), Number(g[2]) * Number(g[3])]);
  // 꼬리 흔들기 PNG 띠
  await page.locator('.tools button[data-action="layers"]').click();
  await page.locator('.sheet button[data-action="motion-gif"]').click();
  await page.locator('.sheet button[data-motion="tail"]').click();
  const [pngDl] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('.sheet button[data-action="export-motion-png"]').click(),
  ]);
  const p = pngDl.suggestedFilename().match(/^황소-tail-(\d+)x(\d+)-(\d+)x\.png$/);
  assert.ok(p, pngDl.suggestedFilename());
  const png = await readFile(await pngDl.path());
  const [w, hgt] = [png.readUInt32BE(16), png.readUInt32BE(20)];
  assert.deepEqual([w, hgt], [4 * Number(p[1]) * Number(p[3]), Number(p[2]) * Number(p[3])]);
  // 좌우 뒤집은 가축은 뒤집힌 채로 저장된다 (같은 설정의 PNG 띠가 달라진다)
  await page.locator('.tools button[data-action="layers"]').click();
  await page.locator('.sheet button[data-action="flip"]').click(); // 층 시트는 열린 채로 남는다
  await page.locator('.sheet button[data-action="motion-gif"]').click();
  const [flipDl] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('.sheet button[data-action="export-motion-png"]').click(),
  ]);
  const flipped = await readFile(await flipDl.path());
  assert.deepEqual([flipped.readUInt32BE(16), flipped.readUInt32BE(20)], [w, hgt], 'same size');
  assert.ok(!flipped.equals(png), 'flipped strip differs');
  // 가축이 아닌 물건에는 움직임 버튼이 없다
  await page.locator('.parts-tabs button', { hasText: '물건' }).click();
  await page.locator('.parts-thumbs button[title="큰 항아리"]').click();
  await page.locator('.tools button[data-action="layers"]').click();
  assert.equal(await page.locator('.sheet button[data-action="motion-gif"]').count(), 0);
  assert.equal(await page.locator('.sheet button[data-action="turn-gif"]').count(), 1);
  await page.locator('.sheet button[data-action="turn-gif"]').click();
  assert.ok(!(await page.locator('.sheet').innerText()).includes('null'), 'no stray "null" in the turn dialog either');
  await ctx.close();
});

test('a flipped thing spins from its flipped pose: the turn GIF differs from the unflipped one (v0.10.1)', async () => {
  const ctx = await browser.newContext({ ...DESKTOP, acceptDownloads: true });
  const page = await openApp(ctx, server.url);
  await page.evaluate(() => window.__studio.openNew());
  await page.waitForFunction(() => window.__studio.editor);
  await page.locator('.parts-tabs button', { hasText: '물건' }).click();
  await page.locator('.parts-thumbs button[title="지게"]').click();
  const saveTurn = async () => {
    await page.locator('.sheet button[data-action="turn-gif"]').click();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('.sheet button[data-action="export-turn-gif"]').click()]);
    return readFile(await dl.path());
  };
  await page.locator('.tools button[data-action="layers"]').click();
  const plain = await saveTurn();
  await page.locator('.tools button[data-action="layers"]').click();
  await page.locator('.sheet button[data-action="flip"]').click(); // 층 시트는 열린 채로 남는다
  const flipped = await saveTurn();
  assert.equal(flipped.length > 0 && plain.length > 0, true);
  assert.ok(!flipped.equals(plain), 'flipped turn GIF differs');
  await ctx.close();
});
