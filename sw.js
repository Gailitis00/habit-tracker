// Service worker: makes the app work offline.
// When you change any file, raise CACHE_VERSION (and APP_VERSION in js/version.js).
// If you add a new file, add it to APP_FILES too.

const CACHE_VERSION = 'v6.3.0';
const CACHE_NAME = `ieradumu-varonis-${CACHE_VERSION}`;

const APP_FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './fonts/ibm-plex-sans-latin-400-normal.woff2',
  './fonts/ibm-plex-sans-latin-500-normal.woff2',
  './fonts/ibm-plex-sans-latin-600-normal.woff2',
  './fonts/ibm-plex-sans-latin-ext-400-normal.woff2',
  './fonts/ibm-plex-sans-latin-ext-500-normal.woff2',
  './fonts/ibm-plex-sans-latin-ext-600-normal.woff2',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/icon.svg',
  './js/app.js',
  './js/firebase-config.js',
  './js/version.js',
  './js/core/config.js',
  './js/core/dates.js',
  './js/core/engine.js',
  './js/core/store.js',
  './js/services/cloud.js',
  './js/ui/celebrate.js',
  './js/ui/dom.js',
  './js/ui/portrait-svg.js',
  './js/ui/ui.js',
  './js/services/storage/index.js',
  './js/services/storage/indexeddb.js',
  './js/ui/views/admin.js',
  './js/ui/views/home.js',
  './js/ui/views/league.js',
  './js/ui/views/log.js',
  './js/ui/views/profile.js',
  './js/ui/views/skills.js',
  './js/ui/views/tasks.js',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('ieradumu-varonis-') && k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => { if (event.data === 'skipWaiting') self.skipWaiting(); });

// App files come from the cache first, so the app works offline.
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // the Firebase settings file is read from the network first, so filling it in takes effect at once
  if (req.url.includes('firebase-config.js')) {
    event.respondWith(fetch(req).then(res => { const copy = res.clone(); caches.open(CACHE_NAME).then(c => c.put(req, copy)); return res; }).catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(cached => cached || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE_NAME).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  );
});
