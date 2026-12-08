// 서비스 워커: 앱 파일을 버전별로 캐시해 인터넷 없이도 열리게 한다.
// 캐시 이름은 joseon-pixel-studio-로 시작하며, 같은 주소의 다른 앱 캐시는 건드리지 않는다.
const VERSION = '0.10.1';
const CACHE = `joseon-pixel-studio-v${VERSION}`;
const PRECACHE = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './src/core/autosave.js',
  './src/core/color.js',
  './src/core/compositor.js',
  './src/core/editor.js',
  './src/core/exporter.js',
  './src/core/fileformat.js',
  './src/core/gestures.js',
  './src/core/gif.js',
  './src/core/history.js',
  './src/core/iso.js',
  './src/core/layers.js',
  './src/core/palette.js',
  './src/core/project.js',
  './src/core/raster.js',
  './src/core/stretch.js',
  './src/core/turntable.js',
  './src/core/viewport.js',
  './src/parts/animals-grids.js',
  './src/parts/animals.js',
  './src/parts/build.js',
  './src/parts/choga-dims.js',
  './src/parts/choga-grids.js',
  './src/parts/choga-house.js',
  './src/parts/cloth-grids.js',
  './src/parts/clothing.js',
  './src/parts/food.js',
  './src/parts/giwa-house-grids.js',
  './src/parts/giwa-house.js',
  './src/parts/house-dims.js',
  './src/parts/index.js',
  './src/parts/models/animals.js',
  './src/parts/models/farm.js',
  './src/parts/models/guard.js',
  './src/parts/models/kit.js',
  './src/parts/models/kitchen.js',
  './src/parts/models/roofs.js',
  './src/parts/models/study.js',
  './src/parts/models/whole.js',
  './src/parts/more-buildings-grids.js',
  './src/parts/more-buildings.js',
  './src/parts/more-things-grids.js',
  './src/parts/more-things.js',
  './src/parts/things-grids.js',
  './src/parts/things.js',
  './src/parts/turntable-models.js',
  './src/parts/village-grids.js',
  './src/parts/village.js',
  './src/ui/app.js',
  './src/ui/canvas-view.js',
  './src/ui/sheet-preview.js',
  './src/ui/dom.js',
  './src/ui/editor-screen.js',
  './src/ui/export-gif.js',
  './src/ui/export-png.js',
  './src/ui/files.js',
  './src/ui/icons.js',
  './src/ui/list-screen.js',
  './src/ui/notice.js',
  './src/ui/pwa.js',
  './src/ui/raster-canvas.js',
  './src/ui/sheets.js',
  './src/ui/storage.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('joseon-pixel-studio-') && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      return await fetch(req);
    } catch {
      return (await cache.match('./index.html')) || Response.error();
    }
  })());
});
