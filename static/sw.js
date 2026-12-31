/* NEXA CB VIP — Lightweight Stale-While-Revalidate PWA Service Worker (Static Assets Only) */
const CACHE_NAME = 'nxa-cbvip-static-v1';
const PRECACHE = [
  '/static/css/nexa-craft-polish.css?v=2',
  '/static/js/nexa-craft-motion.js?v=2',
  '/static/manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)).catch(() => {})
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
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Never intercept API or HTML dynamic mutations; cache static assets only
  if (!url.pathname.startsWith('/static/')) return;

  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(req).then((cached) => {
        const netFetch = fetch(req)
          .then((res) => {
            if (res && res.status === 200) cache.put(req, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || netFetch;
      })
    )
  );
});
