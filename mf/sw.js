// Update-reliable caching (2026-12-20 audit):
// - Page: network-first with cache:'no-cache' so GitHub Pages' max-age=600
//   HTTP cache cannot serve a stale index for up to 10 minutes; the fresh
//   page is stored under both its URL and plain index.html for offline.
// - Versioned assets (?v=...): cache-first across caches. Keeping the
//   previous generation's cache means a still-open old page lazy-loading
//   a stage module (?v=<old>) gets the old file, not new content served
//   under the old URL (mixed-version). Older generations are deleted.
// - Unversioned JS (vendor/three.core.js, vendor/addons/**, which cannot
//   carry ?v= through the import map / relative imports): network-first
//   with revalidation, cache fallback offline. Cache-first here was the
//   mixed-version vector: new index + old cache served stale addons.
// - Other unversioned files (icons, manifest, textures): stale-while-
//   revalidate for fast repeat loads without pinning stale copies.
// Cache name carries the build version. Only our own tyrant-mf-* caches
// are cleaned (CacheStorage is origin-wide; other projects share it).
const CACHE = 'tyrant-mf-20261220-0820';
const PREFIX = 'tyrant-mf-';
self.addEventListener('install', e => {
  self.skipWaiting();
  // Precache the shell so offline works even if the first visit was not
  // yet SW-controlled; failure must not block install.
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(
    ['./index.html', './manifest.webmanifest'].map(u =>
      fetch(u, { cache: 'no-cache' }).then(r => { if (r.ok) return c.put(u, r); }).catch(() => {})))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => {
    const ours = keys.filter(k => k.startsWith(PREFIX)).sort();
    const keep = new Set([CACHE, ours.filter(k => k !== CACHE).pop()]);
    return Promise.all(ours.filter(k => !keep.has(k)).map(k => caches.delete(k)));
  }).then(() => self.clients.claim()));
});
function putCopy(cacheName, req, res) {
  const copy = res.clone();
  caches.open(cacheName).then(c => c.put(req, copy)).catch(() => {});
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;
  const url = new URL(req.url);
  if (!url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  const isPage = req.mode === 'navigate' || url.pathname.endsWith('/') ||
    url.pathname.endsWith('/index.html');
  if (isPage) {
    e.respondWith(fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
      .then(res => {
        if (res.ok) {
          putCopy(CACHE, req, res);
          putCopy(CACHE, new URL('./index.html', self.registration.scope).href, res);
        }
        return res;
      }).catch(async () =>
        (await caches.open(CACHE).then(c => c.match(req, { ignoreSearch: true }))) ||
        (await caches.match(req, { ignoreSearch: true })) ||
        Response.error()));
    return;
  }
  if (url.searchParams.has('v')) { // immutable versioned asset
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) putCopy(CACHE, req, res);
      return res;
    })));
    return;
  }
  if (url.pathname.endsWith('.js')) { // unversioned JS: never pin stale code
    e.respondWith(fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
      .then(res => { if (res.ok) putCopy(CACHE, req, res); return res; })
      .catch(async () =>
        (await caches.open(CACHE).then(c => c.match(req))) ||
        (await caches.match(req)) || Response.error()));
    return;
  }
  // Everything else: stale-while-revalidate.
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
      .then(res => { if (res.ok) putCopy(CACHE, req, res); return res; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  }));
});
