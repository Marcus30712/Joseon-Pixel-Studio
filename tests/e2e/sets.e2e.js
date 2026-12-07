import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, PHONE, openApp } from './helpers.js';

let server;
let browser;
before(async () => { server = await startServer(); browser = await launch(); });
after(async () => { await browser?.close(); await server?.close(); });

/** 목록에서 '새 작품' → 종류 버튼 → 만들기 */
async function newProjectOfKind(page, kindLabel) {
  await page.locator('button[data-action="new"]').tap();
  if (kindLabel) await page.locator('.dialog .kinds button', { hasText: kindLabel }).tap();
  await page.locator('.dialog button.primary').tap();
  await page.waitForFunction(() => window.__studio.editor);
}

const EXPECTED_COUNTS = { '한 채': 11, 물건: 36, 가축: 10, 음식: 10, 의상: 9 }; // 의상은 고르기 버튼으로 9개씩

const projectInfo = (page) => page.evaluate(() => {
  const p = window.__studio.project();
  return { w: p.width, h: p.height, view: p.view, sheet: p.sheet, guide: window.__studio.viewOptions().guide };
});

test('new project dialog offers three kinds', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await page.locator('button[data-action="new"]').tap();
  const labels = await page.locator('.dialog .kinds button').allTextContents();
  assert.deepEqual(labels, ['쿼터뷰', '아이콘 16×16', '캐릭터 시트 96×32']);
  await page.locator('.dialog button', { hasText: '취소' }).tap();
  await newProjectOfKind(page, null);
  assert.deepEqual(await projectInfo(page), { w: 192, h: 192, view: 'iso', sheet: null, guide: true });
  await ctx.close();
});

test('icon project is flat with the guide off', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await newProjectOfKind(page, '아이콘 16×16');
  assert.deepEqual(await projectInfo(page), { w: 16, h: 16, view: 'flat', sheet: null, guide: false });
  assert.equal(await page.locator('.sheet-preview').isVisible(), false);
  await ctx.close();
});

test('walk sheet project shows an animated frame preview', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await newProjectOfKind(page, '캐릭터 시트 96×32');
  assert.deepEqual(await projectInfo(page), { w: 96, h: 32, view: 'flat', sheet: { frameW: 24, frameH: 32, frames: 4 }, guide: false });
  const preview = page.locator('.sheet-preview');
  assert.equal(await preview.isVisible(), true);
  const f0 = await preview.getAttribute('data-frame');
  await page.waitForFunction((f) => document.querySelector('.sheet-preview').dataset.frame !== f, f0);
  await preview.tap();
  assert.equal(await preview.getAttribute('data-paused'), 'true');
  const held = await preview.getAttribute('data-frame');
  await page.waitForTimeout(400);
  assert.equal(await preview.getAttribute('data-frame'), held);
  await ctx.close();
});

test('preview follows edits', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await newProjectOfKind(page, '캐릭터 시트 96×32');
  await page.locator('.sheet-preview').tap(); // 멈춰 두고도 그리면 바로 따라와야 한다
  await page.evaluate(() => {
    const ed = window.__studio.editor;
    ed.setTool('pencil');
    for (const fx of [0, 24, 48, 72]) { ed.pointerDown(fx + 6, 10); ed.pointerUp(); }
  });
  await page.waitForFunction(() => {
    const c = document.querySelector('.sheet-preview');
    return c.getContext('2d').getImageData(6, 10, 1, 1).data[3] === 255;
  }, null, { timeout: 2000 });
  await ctx.close();
});

test('sheet preview disappears when the canvas no longer fits the sheet', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await newProjectOfKind(page, '캐릭터 시트 96×32');
  await page.evaluate(() => window.__studio.editor.resizeCanvas(98, 32));
  await page.waitForFunction(() => document.querySelector('.sheet-preview').hidden);
  assert.equal((await projectInfo(page)).sheet, null);
  await page.evaluate(() => window.__studio.editor.undo());
  await page.waitForFunction(() => !document.querySelector('.sheet-preview').hidden);
  await ctx.close();
});

test('parts tabs list all eleven groups in order', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await newProjectOfKind(page, null);
  const tabs = await page.locator('.parts-tabs button').allTextContents();
  assert.deepEqual(tabs, ['지붕', '벽·기둥', '문·창', '기단·마루', '한 채', '물건', '가축', '음식', '의상', '기타', '내 부품']);
  await ctx.close();
});

test('each new tab lists its set and a thing lands on the canvas', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await newProjectOfKind(page, null);
  const counts = {};
  for (const tab of ['한 채', '물건', '가축', '음식', '의상']) {
    await page.locator('.parts-tabs button', { hasText: tab }).tap();
    counts[tab] = await page.locator('.parts-thumbs button.part').count();
  }
  assert.deepEqual(counts, EXPECTED_COUNTS);
  await page.locator('.parts-tabs button', { hasText: '물건' }).tap();
  await page.locator('.parts-thumbs button[title="우물"]').tap();
  assert.ok(await page.evaluate(() => window.__studio.paintedCount()) > 100);
  await ctx.close();
});

test('a food part lands in the middle of an icon project', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await newProjectOfKind(page, '아이콘 16×16');
  await page.locator('.parts-tabs button', { hasText: '음식' }).tap();
  await page.locator('.parts-thumbs button[title="배추"]').tap();
  const layer = await page.evaluate(() => { const l = window.__studio.activeLayer(); return { x: l.x, y: l.y, name: l.name }; });
  assert.deepEqual(layer, { x: 0, y: 0, name: '배추' });
  assert.ok(await page.evaluate(() => window.__studio.paintedCount()) >= 40);
  await ctx.close();
});

test('body and clothes stack on a walk sheet from the top-left corner', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await newProjectOfKind(page, '캐릭터 시트 96×32');
  await page.locator('.parts-tabs button', { hasText: '의상' }).tap();
  for (const name of ['기본 몸', '농부 바지저고리', '삿갓']) await page.locator(`.parts-thumbs button[title="${name}"]`).tap();
  const layers = await page.evaluate(() => window.__studio.project().layers.slice(1).map((l) => [l.name, l.x, l.y]));
  assert.deepEqual(layers, [['기본 몸', 0, 0], ['농부 바지저고리', 0, 0], ['삿갓', 0, 0]]);
  await ctx.close();
});

test('a long parts row scrolls inside itself instead of widening the screen', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await newProjectOfKind(page, null);
  await page.locator('.parts-tabs button', { hasText: '물건' }).tap();
  await page.locator('.parts-thumbs button[title="싸리 울타리"]').tap();
  const r = await page.evaluate(() => ({
    editor: document.querySelector('.editor').getBoundingClientRect().width,
    topbarRight: document.querySelector('.topbar').getBoundingClientRect().right,
    backLeft: document.querySelector('.topbar .back').getBoundingClientRect().left,
    vw: innerWidth,
  }));
  assert.ok(r.editor <= r.vw && r.topbarRight <= r.vw && r.backLeft >= 0, JSON.stringify(r));
  await ctx.close();
});

test('the walk preview keeps the frame proportions for custom sheet sizes', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await page.locator('button[data-action="new"]').tap();
  await page.locator('.dialog .kinds button', { hasText: '캐릭터 시트' }).tap();
  await page.locator('.dialog input[name="w"]').fill('128');
  await page.locator('.dialog button.primary').tap();
  await page.waitForFunction(() => window.__studio.editor);
  assert.deepEqual((await projectInfo(page)).sheet, { frameW: 32, frameH: 32, frames: 4 });
  const box = await page.locator('.sheet-preview').boundingBox();
  assert.ok(Math.abs(box.width / box.height - 1) < 0.05, `preview ${box.width}×${box.height}`);
  await ctx.close();
});

test('the walk preview timer runs only while the project is a walk sheet', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  const running = () => page.evaluate(() => document.querySelector('.sheet-preview').dataset.running);
  await newProjectOfKind(page, null);
  assert.equal(await running(), 'false');
  await page.locator('.topbar .back').tap();
  await page.locator('.list-screen').waitFor();
  await newProjectOfKind(page, '캐릭터 시트 96×32');
  assert.equal(await running(), 'true');
  await page.evaluate(() => window.__studio.editor.resizeCanvas(98, 32));
  await page.waitForFunction(() => document.querySelector('.sheet-preview').dataset.running === 'false');
  await page.evaluate(() => window.__studio.editor.undo());
  await page.waitForFunction(() => document.querySelector('.sheet-preview').dataset.running === 'true');
  await ctx.close();
});

test('size dialogs stay open and explain a wrong number', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  const error = page.locator('.dialog .form-error');
  // 새 작품: 캐릭터 시트 가로가 4의 배수가 아니면
  await page.locator('button[data-action="new"]').tap();
  await page.locator('.dialog .kinds button', { hasText: '캐릭터 시트' }).tap();
  await page.locator('.dialog input[name="w"]').fill('90');
  await page.locator('.dialog button.primary').tap();
  assert.equal(await page.locator('.dialog').isVisible(), true);
  assert.match(await error.textContent(), /4의 배수/);
  await page.locator('.dialog input[name="w"]').fill('300');
  await page.locator('.dialog button.primary').tap();
  assert.match(await error.textContent(), /8부터 256/);
  await page.locator('.dialog input[name="w"]').fill('96');
  await page.locator('.dialog button.primary').tap();
  await page.waitForFunction(() => window.__studio.editor);
  assert.deepEqual((await projectInfo(page)).sheet, { frameW: 24, frameH: 32, frames: 4 });
  // 그림판 크기 바꾸기
  await page.locator('[data-action="menu"]').tap();
  await page.locator('.menu-item', { hasText: '그림판 크기 바꾸기' }).tap();
  await page.locator('.dialog input[name="h"]').fill('999');
  await page.locator('.dialog button.primary').tap();
  assert.equal(await page.locator('.dialog').isVisible(), true);
  assert.match(await error.textContent(), /8부터 256/);
  await page.locator('.dialog input[name="h"]').fill('40');
  await page.locator('.dialog button.primary').tap();
  await page.waitForFunction(() => !document.querySelector('.dialog'));
  assert.deepEqual((await projectInfo(page)).sheet, { frameW: 24, frameH: 40, frames: 4 });
  await ctx.close();
});

test('a project saved by v0.1 (no view, no sheet) opens as a quarter-view project', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await page.evaluate(() => new Promise((resolve, reject) => {
    const req = indexedDB.open('joseon-pixel-studio', 1);
    req.onsuccess = () => {
      const tx = req.result.transaction('projects', 'readwrite');
      const data = new Uint32Array(4);
      data[0] = 0xFF3D2B1F;
      tx.objectStore('projects').put({
        id: 'old-1', name: '옛 작품', updatedAt: '2026-12-01T00:00:00.000Z', thumb: '',
        project: {
          id: 'old-1', name: '옛 작품', width: 192, height: 192, anchor: { x: 58, y: 163 },
          layers: [{ id: 'L1', name: '층 1', visible: true, x: 10, y: 10, raster: { w: 2, h: 2, data }, flipX: false, part: null, edited: false }],
          activeLayerId: 'L1', createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z',
        },
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    };
    req.onerror = () => reject(req.error);
  }));
  await page.reload();
  await page.waitForFunction(() => window.__studio && window.__studio.ready);
  await page.locator('.cards .card', { hasText: '옛 작품' }).locator('button.open').tap();
  await page.waitForFunction(() => window.__studio.editor);
  const info = await page.evaluate(() => ({
    guide: window.__studio.viewOptions().guide,
    sheet: window.__studio.project().sheet ?? null,
    preview: document.querySelector('.sheet-preview').hidden,
    running: document.querySelector('.sheet-preview').dataset.running,
  }));
  assert.deepEqual(info, { guide: true, sheet: null, preview: true, running: 'false' });
  await page.locator('.parts-tabs button', { hasText: '물건' }).tap();
  await page.locator('.parts-thumbs button[title="큰 항아리"]').tap();
  const layer = await page.evaluate(() => ({ name: window.__studio.activeLayer().name, painted: window.__studio.paintedCount() > 100 }));
  assert.deepEqual(layer, { name: '큰 항아리', painted: true });
  await ctx.close();
});

test('the 의상 tab shows nine parts per motion and facing', async () => {
  const ctx = await browser.newContext(PHONE);
  const page = await openApp(ctx, server.url);
  await newProjectOfKind(page, null);
  await page.locator('.parts-tabs button', { hasText: '의상' }).tap();
  const filter = page.locator('.cloth-filter button');
  assert.deepEqual(await filter.allTextContents(), ['걷기', '휘두르기', '앞', '뒤']);
  const titles = () => page.locator('.parts-thumbs button.part').evaluateAll((bs) => bs.map((b) => b.title));
  const views = [
    [null, (t) => !t.includes('(')],
    ['휘두르기', (t) => t.endsWith('(휘두르기)')],
    ['뒤', (t) => t.endsWith('(휘두르기·뒤)')],
    ['걷기', (t) => t.endsWith('(뒤)')],
    ['앞', (t) => !t.includes('(')],
  ];
  for (const [tap, ok] of views) {
    if (tap) await filter.filter({ hasText: new RegExp(`^${tap}$`) }).tap();
    const list = await titles();
    assert.equal(list.length, 9, `${tap}: ${list}`);
    assert.ok(list.every(ok), `${tap}: ${list}`);
  }
  // 다른 탭에는 고르기 버튼이 없다
  await page.locator('.parts-tabs button', { hasText: '물건' }).tap();
  assert.equal(await page.locator('.cloth-filter').count(), 0);
  await ctx.close();
});
