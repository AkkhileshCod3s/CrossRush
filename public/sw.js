// Cross Rush service worker: makes the game installable and keeps the page shell handy.
// Network first, so a new deploy always shows up; the cache is only a fallback.
const CACHE = 'crossrush-v1';
const SHELL = ['/', '/style.css', '/game.js', '/favicon.svg', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url);
  // never touch the live game connection or other sites
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/socket.io/')) return;
  e.respondWith(
    fetch(request)
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(request, copy)); }
        return res;
      })
      .catch(() => caches.match(request, { ignoreSearch: true }).then(r => r || caches.match('/')))
  );
});