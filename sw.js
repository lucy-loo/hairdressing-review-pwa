const cachePrefix = 'hairdressing-review:' + new URL(self.registration.scope).pathname + ':';
const cacheName = cachePrefix + 'v12';
const paths = [
  './', './index.html', './notes.html', './coverage.html', './review.html', './questions.json',
  './app.css', './bank.css', './study.css', './coverage.css',
  './app.js', './bank.js', './coverage.js', './study.js',
  './art/hair.webp', './art/study.webp', './icons/ui.svg', './icons/mark.svg',
  './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'
];
const assets = new Set(paths.map(path => new URL(path, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(Array.from(assets, url => new Request(url, {cache: 'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const versions = await caches.keys();
    await Promise.all(versions.filter(key => key.startsWith(cachePrefix) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = '';
  url.hash = '';
  if (!assets.has(url.href)) return;

  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return (await cache.match(url.href)) || fetch(event.request);
  })());
});
