// Offline cache for the ESP32-S3 course (static site, 20 files). Network first, cache fallback.
const VERSION = 'esp32-course-v1.0.1';
const FILES = ['./', 'index.html', 'css/style.css', 'css/bench.css',
  'js/app.js', 'js/bench.js', 'js/scene3d.js', 'js/board.js', 'js/i18n.js', 'js/optimize.js',
  'vendor/three.module.min.js', 'vendor/RoundedBoxGeometry.js', 'vendor/BufferGeometryUtils.js',
  'fonts/fraunces.woff2', 'assets/pc17-logo.svg',
  'strings/en.json', 'strings/fr.json', 'strings/bench.en.json', 'strings/bench.fr.json'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
