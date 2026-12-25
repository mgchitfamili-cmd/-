const CACHE_NAME = 'ssm-pos-cache-v68';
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

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        const isCacheableCdn = req.url.includes('cdn.jsdelivr.net/npm/xlsx');
        if (res && res.status === 200 && (res.type === 'basic' || isCacheableCdn)) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }))
  );
});
