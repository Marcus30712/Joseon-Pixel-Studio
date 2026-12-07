// README용 카드뉴스 5장(주제: 조선 도트 에셋)을 docs/cardnews/에 PNG로 만든다.
// 실행: node tools/make-cardnews.mjs   (npm install로 Playwright가 설치돼 있어야 함)
// 1) 앱을 폰 크기로 열어 3칸 기와집을 조립한 편집 화면을 찍고 (out/cardnews-editor.png)
// 2) tools/cardnews/cardnews.html 을 열어 카드마다 2배 크기 PNG로 찍는다.
import { mkdirSync } from 'node:fs';
import { startServer, launch, PHONE, openApp } from '../tests/e2e/helpers.js';

const NAMES = ['01-cover', '02-sets', '03-giwa-set', '04-edit', '05-export'];
mkdirSync(new URL('../out/', import.meta.url), { recursive: true });
mkdirSync(new URL('../docs/cardnews/', import.meta.url), { recursive: true });

const server = await startServer();
const browser = await launch();
try {
  // 1) 편집 화면 캡처
  const phone = await browser.newContext(PHONE);
  const app = await openApp(phone, server.url);
  await app.evaluate(() => window.__studio.openNew());
  await app.waitForFunction(() => window.__studio.editor);
  await app.evaluate(() => {
    const e = window.__studio.editor;
    for (const id of ['base-stone', 'wall-side', 'wall-front']) e.placePart(id);
    e.placePart('window-ttisal');
    e.placePart('door-ttisal'); e.nudge('ne');
    e.placePart('window-ttisal'); e.nudge('ne'); e.nudge('ne');
    e.placePart('toenmaru');
    e.placePart('giwa-roof-matbae');
    e.setTool('pencil');
  });
  await app.locator('.save-status', { hasText: '저장됨' }).waitFor();
  await app.waitForTimeout(300);
  await app.screenshot({ path: new URL('../out/cardnews-editor.png', import.meta.url).pathname });
  await phone.close();

  // 2) 카드 찍기
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { throw e; });
  await page.goto(`${server.url}tools/cardnews/cardnews.html`);
  await page.waitForFunction(() => window.__cardsReady === true);
  const cards = page.locator('.card');
  const count = await cards.count();
  if (count !== NAMES.length) throw new Error(`카드 수가 ${count}장이에요 (${NAMES.length}장이어야 함)`);
  for (let i = 0; i < count; i++) {
    const path = new URL(`../docs/cardnews/${NAMES[i]}.png`, import.meta.url).pathname;
    await cards.nth(i).screenshot({ path });
    console.log(`docs/cardnews/${NAMES[i]}.png`);
  }
  await ctx.close();
} finally {
  await browser.close();
  await server.close();
}
