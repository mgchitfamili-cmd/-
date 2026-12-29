const CACHE_PREFIX = 'ssm-pos-cache:' + self.registration.scope + ':';
const CACHE_NAME = CACHE_PREFIX + 'v89';
const CORE_ASSETS = [
  './',
  './pos.html',
  './dashboard.html',
  './index.html',
  './suppliers.html',
  './purchases.html',
  './orders.html',
  './delivery.html',
  './customers.html',
  './expenses.html',
  './stock-adjust.html',
  './reports.html',
  './settings.html',
  './barcodes.html',
  './staff.html',
  './activity.html',
  './style.css',
  './sidebar.js',
  './store.js',
  './printer.js',
  './pos.js',
  './products.js',
  './suppliers.js',
  './purchases.js',
  './orders.js',
  './delivery.js',
  './dashboard.js',
  './customers.js',
  './expenses.js',
  './stock-adjust.js',
  './reports.js',
  './settings.js',
  './barcodes.js',
  './staff.js',
  './activity.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

const coreUrls = new Set(CORE_ASSETS.map(path => new URL(path, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(CORE_ASSETS.map(path => new Request(path, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const xlsx = url.href === 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
  url.search = '';
  if (!xlsx && !coreUrls.has(url.href)) return;

  event.respondWith((async () => {
    let response;
    try {
      response = await fetch(req);
    } catch (error) {
      const cache = await caches.open(CACHE_NAME);
      const saved = await cache.match(url.href);
      if (saved) return saved;
      throw error;
    }
    if (response.ok || (xlsx && response.type === 'opaque')) {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.put(url.href, copy)).catch(() => {}));
    }
    return response;
  })());
});
