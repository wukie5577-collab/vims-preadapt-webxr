// 离线缓存 Offline cache (service worker). 版本号变了就会换新缓存。
const VERSION = '2.13.1';
const CACHE = 'preadapt-' + VERSION;
const ASSETS = ['./', './index.html', './app.js', './lib/three.module.js', './README.md', './xr-test.html'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('preadapt-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// 缓存优先：先用缓存，没有再上网（并存入缓存）。只处理同源 GET；数据上传（POST /save）不经过缓存。
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(c => c.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
      if (res.ok) c.put(req, res.clone());
      return res;
    }).catch(() => req.mode === 'navigate' ? c.match('./index.html') : Response.error())))
  );
});
