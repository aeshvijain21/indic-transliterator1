// Service Worker for offline support
const CACHE_NAME = 'bharat-transliterator-v9';
const STATIC_ASSETS = [
  './',
  './index.html',
  './assets/css/styles.css',
  './assets/js/transliterator.js',
  './assets/js/app.js',
  './assets/js/ocr.js',
  './assets/js/map.js',
  './manifest.webmanifest',
  './assets/icons/icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(STATIC_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.map(k => (k !== CACHE_NAME ? caches.delete(k) : null)))).then(() => self.clients.claim())
  );
});

// Stale-while-revalidate for runtime resources (CDNs, tiles)
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // Only handle GET
  if (req.method !== 'GET') return;

  // Always try cache first for same-origin static
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then(cached => cached || fetch(req))
    );
    return;
  }

  // For CDN libs and map tiles, use SWR and cache
  if (/unpkg\.com|tile\.openstreetmap\.org|overpass-api\.de/.test(url.hostname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then(cache => fetch(req).then(resp => { cache.put(req, resp.clone()); return resp; }).catch(() => cache.match(req)))
    );
  }
});
