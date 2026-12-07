// 브라우저 테스트 공용 도구: 정적 서버, 폰·PC 브라우저, 터치(CDP)
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml',
};

export async function startServer() {
  const server = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      let file = normalize(join(ROOT, path));
      if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
      if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(body);
    } catch {
      res.writeHead(404).end('not found');
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  return { url: `http://127.0.0.1:${port}/`, close: () => new Promise((r) => server.close(r)) };
}

// UTF-8 로캘이 없으면 Chromium(리눅스)이 한글 다운로드 파일 이름을 'download'로 바꾼다.
export const launch = () => chromium.launch({ env: { ...process.env, LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' } });

export const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
export const DESKTOP = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 };

/** e2e 모드로 앱을 열고 __studio가 준비될 때까지 기다린다. */
export async function openApp(context, url, query = 'e2e') {
  const page = await context.newPage();
  page.on('pageerror', (e) => { throw e; });
  await page.goto(`${url}?${query}`);
  await page.waitForFunction(() => window.__studio && window.__studio.ready);
  return page;
}

/** 그림판 도트 중심의 화면(CSS) 좌표 */
export async function dotToClient(page, x, y) {
  return page.evaluate(([dx, dy]) => window.__studio.dotToClient(dx, dy), [x, y]);
}

async function cdp(page) {
  if (!page.__cdp) page.__cdp = await page.context().newCDPSession(page);
  return page.__cdp;
}

/** 한 손가락으로 점들을 따라 끈다 (CSS 좌표) */
export async function touchDrag(page, points) {
  const s = await cdp(page);
  const [first, ...rest] = points;
  await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: first.x, y: first.y, id: 1 }] });
  for (const p of rest) {
    await s.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p.x, y: p.y, id: 1 }] });
  }
  await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

/** 두 손가락 핀치: center에서 가로 거리 d0 → d1 */
export async function pinch(page, center, d0, d1, steps = 8) {
  const s = await cdp(page);
  const pts = (d) => [{ x: center.x - d / 2, y: center.y, id: 1 }, { x: center.x + d / 2, y: center.y, id: 2 }];
  await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pts(d0)[0]] });
  await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(d0) });
  for (let i = 1; i <= steps; i++) {
    await s.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(d0 + ((d1 - d0) * i) / steps) });
  }
  await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [pts(d1)[0]] });
  await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

export async function throttleCpu(page, rate) {
  const s = await cdp(page);
  await s.send('Emulation.setCPUThrottlingRate', { rate });
}
