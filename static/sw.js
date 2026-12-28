// NEXA Native App Service Worker v3.0
// Strategy:
//   - Core static CSS/JS/icons/portrait: Cache-First (instant 0ms repeat load)
//   - Project data JSON/API: Stale-While-Revalidate (works offline + stays fresh)
//   - HTML navigations: Network-First with cached fallback
const CACHE_NAME = 'nexa-app-shell-v5';
const DATA_CACHE = 'nexa-app-data-v5';

const CORE_ASSETS = [
  '/',
  '/manifest.json',
  '/static/css/nexa-design-system.css?v=5',
  '/static/css/nexa-nextgen.css?v=1',
  '/static/css/nexa-ecosystem.css?v=1',
  '/static/css/nexa-mobile.css?v=3',
  '/static/css/nexa-conversion.css?v=1',
  '/static/css/nexa-app-shell.css?v=1',
  '/static/js/nexa-nextgen.js?v=1',
  '/static/js/nexa-ecosystem.js?v=1',
  '/static/js/nexa-conversion.js?v=2',
  '/static/js/nexa-app-shell.js?v=1',
  '/static/js/nexa-office-scanner.js?v=1',
  '/static/icons/icon-192.png',
  '/static/yigit_narin_portrait.png',
  '/static/data/projects_map.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      // Use allSettled so a single optional resource never blocks SW installation
      Promise.allSettled(
        CORE_ASSETS.map((url) =>
          fetch(url, { cache: 'reload' }).then((res) => {
            if (res && res.ok) return cache.put(url, res);
          })
        )
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== DATA_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept CRM/admin/stream endpoints
  if (
    url.pathname.startsWith('/stream/') ||
    url.pathname.startsWith('/crm') ||
    url.pathname.startsWith('/dashboard') ||
    url.pathname.startsWith('/admin')
  ) {
    return;
  }

  // Stale-While-Revalidate for project catalog data
  if (url.pathname.startsWith('/api/projects') || url.pathname === '/static/data/projects_map.json') {
    event.respondWith(
      caches.open(DATA_CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          const networkFetch = fetch(req)
            .then((res) => {
              if (res && res.ok) cache.put(req, res.clone());
              return res;
            })
            .catch(() => cached);
          return cached || networkFetch;
        })
      )
    );
    return;
  }

  // Cache-First for versioned static assets
  if (url.pathname.startsWith('/static/')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // Network-First for HTML navigations with cached fallback
  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((m) => m || caches.match('/')))
    );
  }
});
