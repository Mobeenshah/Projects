// Lets the installed app open without a connection. Network first, so updates always win.
const CACHE = 'marketbadger-4';
const FILES = ['/', '/app.js', '/style.css', '/icon.svg', '/manifest.webmanifest',
  '/core/index.js', '/core/markets.js', '/core/fees.js', '/core/demand.js', '/core/launch.js', '/core/score.js', '/core/verdict.js', '/core/supplier.js'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
