// Update-reliable caching (2026-12-20 audit, 2026-12-21 load/SW audit):
// - Page: network-first with cache:'no-cache' so GitHub Pages' max-age=600
//   HTTP cache cannot serve a stale index for up to 10 minutes; the fresh
//   page is stored under both its URL and plain index.html for offline.
//   A non-OK network response falls back to the cached page too.
// - Versioned assets (?v=...): cache-first across caches. Keeping the
//   previous generation's cache means a still-open old page lazy-loading
//   a stage module (?v=<old>) gets the old file, not new content served
//   under the old URL (mixed-version). Older generations are deleted.
//   An old-version asset that is NOT cached must never be fetched from
//   the network: the server now serves new-build content under the old
//   URL, and executing it in the old page is exactly the mixed-version
//   crash. Answer 503 instead: required layers surface the load-fail
//   retry (reload lands on the new build), optional layers degrade.
// - Unversioned JS (vendor/three.core.js, vendor/addons/**, which cannot
//   carry ?v= through the import map / relative imports): network-first
//   with revalidation, cache fallback offline / on non-OK. Cache-first
//   here was the mixed-version vector: new index + old cache served
//   stale addons.
// - Other unversioned files (icons, manifest, textures): stale-while-
//   revalidate for fast repeat loads without pinning stale copies.
// - Install precaches the whole first-load module graph (menu shell), not
//   just index+manifest: the first visit is not SW-controlled while its
//   modules download, so without this an offline reopen after a single
//   visit hung on the boot screen. Registration happens on window load,
//   so precache fetches revalidate against the HTTP cache (ETag) instead
//   of competing with the first load. Stage packs stay lazy and are
//   cached when first played (offline replay of a cached stage works).
// Cache name carries the build version. Only our own tyrant-mf-* caches
// are cleaned (CacheStorage is origin-wide; other projects share it).
const CACHE = 'tyrant-mf-20270101-1209';
const PREFIX = 'tyrant-mf-';
const VER = (CACHE.match(/\d{8}-\d{4}/) || [''])[0];
const SHELL = [
  './index.html', './manifest.webmanifest',
  `./src/main.js?v=${VER}`, `./src/game.js?v=${VER}`,
  `./src/models/helpers.js?v=${VER}`, `./src/weapon-system.js?v=${VER}`,
  `./src/audio-manager.js?v=${VER}`, `./src/coop.js?v=${VER}`,
  `./src/boss-audio.js?v=${VER}`, `./vendor/three.module.js?v=${VER}`,
  './vendor/three.core.js',
  './vendor/addons/environments/RoomEnvironment.js',
  './vendor/addons/geometries/RoundedBoxGeometry.js',
  './vendor/addons/postprocessing/EffectComposer.js',
  './vendor/addons/postprocessing/MaskPass.js',
  './vendor/addons/postprocessing/OutputPass.js',
  './vendor/addons/postprocessing/Pass.js',
  './vendor/addons/postprocessing/RenderPass.js',
  './vendor/addons/postprocessing/ShaderPass.js',
  './vendor/addons/postprocessing/UnrealBloomPass.js',
  './vendor/addons/shaders/CopyShader.js',
  './vendor/addons/shaders/LuminosityHighPassShader.js',
  './vendor/addons/shaders/OutputShader.js',
  './vendor/addons/utils/BufferGeometryUtils.js',
];
self.addEventListener('install', e => {
  self.skipWaiting();
  // Precache the shell so offline works even if the first visit was not
  // yet SW-controlled; failure of any file must not block install.
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u =>
    fetch(u, { cache:'no-cache' }).then(r => { if (r.ok) return c.put(u, r); })
      .catch(() => {})))));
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
  // 返回 promise 供 waitUntil 延长 SW 寿命: 此前 fire-and-forget, 浏览器
  // 可能在 cache.put 完成前杀掉 SW, 离线缓存静默缺文件。
  return caches.open(cacheName).then(c => c.put(req, copy)).catch(() => {});
}
async function cacheFallback(req, ignoreSearch) {
  const opts = ignoreSearch ? { ignoreSearch:true } : undefined;
  return (await caches.open(CACHE).then(c => c.match(req, opts))) ||
    (await caches.match(req, opts)) || Response.error();
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;
  const url = new URL(req.url);
  if (!url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  const isPage = req.mode === 'navigate' || url.pathname.endsWith('/') ||
    url.pathname.endsWith('/index.html');
  if (isPage) {
    e.respondWith(fetch(req.url, { cache:'no-cache', credentials:'same-origin' })
      .then(async res => {
        if (res.ok) {
          e.waitUntil(Promise.all([putCopy(CACHE, req, res),
            putCopy(CACHE, new URL('./index.html', self.registration.scope).href, res)]));
          return res;
        }
        const hit = await cacheFallback(req, true);
        return hit.type === 'error' ? res : hit;
      }).catch(() => cacheFallback(req, true)));
    return;
  }
  if (url.searchParams.has('v')) { // immutable versioned asset
    e.respondWith(caches.match(req).then(hit => {
      if (hit) return hit;
      if (url.searchParams.get('v') !== VER)
        return new Response('stale version asset', { status:503 });
      return fetch(req).then(res => {
        if (res.ok) e.waitUntil(putCopy(CACHE, req, res));
        return res;
      });
    }));
    return;
  }
  if (url.pathname.endsWith('.js')) { // unversioned JS: never pin stale code
    e.respondWith(fetch(req.url, { cache:'no-cache', credentials:'same-origin' })
      .then(async res => {
        if (res.ok) { e.waitUntil(putCopy(CACHE, req, res)); return res; }
        const hit = await cacheFallback(req, false);
        return hit.type === 'error' ? res : hit;
      }).catch(() => cacheFallback(req, false)));
    return;
  }
  // Everything else: stale-while-revalidate. Match the current cache
  // first: CacheStorage.match searches in creation order, so the kept
  // previous generation (created earlier) shadowed every revalidated
  // copy in the new cache and stale textures/manifest served forever.
  e.respondWith(caches.open(CACHE).then(c => c.match(req))
    .then(hit => hit || caches.match(req)).then(hit => {
    const net = fetch(req.url, { cache:'no-cache', credentials:'same-origin' })
      .then(res => { if (res.ok) e.waitUntil(putCopy(CACHE, req, res)); return res; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net.catch(() => Response.error());
  }));
});
