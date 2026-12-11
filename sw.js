const cacheName = 'pausa-shell-v1';
const shellFiles = ['./', './styles.css', './app.js', './api.js', './pwa.js', './editorial.json', './assets/hero.jpg', './assets/pausa.svg'];
self.addEventListener('install', event => event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shellFiles))));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('pausa-shell-') && key !== cacheName).map(key => caches.delete(key))))));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate' || shellFiles.some(file => new URL(file, self.location).pathname === url.pathname)) {
    event.respondWith(fetch(event.request).catch(async () => (await caches.match(event.request)) || (event.request.mode === 'navigate' ? await caches.match('./') : Response.error())));
  }
});
