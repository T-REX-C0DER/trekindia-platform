// Only store public reader assets. Never cache account pages or API responses.
const CACHE_NAME = 'trekindia-shell-v4';
const reader = [
  '/', '/index.html', '/trek-detail.html', '/style.css', '/map.css', '/auth.css', '/fonts.css',
  '/trek-detail.css', '/ai-ecosystem.css', '/trek-detail.js', '/auth-client.js',
  '/offline-storage.js', '/ai-ecosystem.js', '/main.js', '/map.js', '/trek-api.js',
  '/vendor/leaflet/leaflet.js', '/vendor/leaflet/leaflet.css',
  '/vendor/leaflet.markercluster/leaflet.markercluster.js',
  '/vendor/leaflet.markercluster/MarkerCluster.css', '/vendor/leaflet.markercluster/MarkerCluster.Default.css',
  '/whitebg_logo_processed.png', '/darkbg_logo_processed.png', '/Nature.jpg',
  '/fonts/manrope/manrope-latin-wght-normal.woff2',
  '/fonts/instrument-serif/instrument-serif-latin-400-italic.woff2',
  '/fonts/instrument-serif/instrument-serif-latin-400-normal.woff2'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(reader)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('trekindia-shell-') && key !== CACHE_NAME)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !reader.includes(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(event.request);
      if (response.ok && !response.redirected) {
        await cache.put(url.pathname, response.clone()).catch(() => {});
      }
      return response;
    } catch {
      return await cache.match(url.pathname) || Response.error();
    }
  })());
});
