// Cache-first for versioned game assets (repeat loads near-instant),
// network-first for the page itself so new versions are picked up.
// Cache name carries the build version; old caches are deleted on activate.
const CACHE = 'tyrant-mf-20261218-0005';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;
  const url = new URL(req.url);
  const isPage = req.mode === 'navigate' || url.pathname.endsWith('/') ||
    url.pathname.endsWith('/index.html');
  if (isPage) { // network-first, cache fallback for offline
    e.respondWith(fetch(req).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy));
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }
  // Versioned assets (?v=...) and vendor files: cache-first, fill on miss.
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  })));
});
