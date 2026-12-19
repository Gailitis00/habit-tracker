// Service worker: makes the app work offline.
// IMPORTANT: when you change any file, raise CACHE_VERSION (and APP_VERSION in
// js/version.js). Otherwise phones keep showing the old cached version.
// If you add a new file, add it to APP_FILES too.

const CACHE_VERSION = 'v5.2.0';
const CACHE_NAME = `ieradumu-varonis-${CACHE_VERSION}`;

const APP_FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './js/app.js',
  './js/version.js',
  './js/core/config.js',
  './js/core/dates.js',
  './js/core/game.js',
  './js/core/store.js',
  './js/core/catalog.js',
  './js/core/random.js',
  './js/core/loot.js',
  './js/core/quests.js',
  './js/core/badges.js',
  './js/core/borders.js',
  './js/core/badhabits.js',
  './js/i18n/index.js',
  './js/i18n/plural.js',
  './js/i18n/lv.js',
  './js/services/storage/index.js',
  './js/services/storage/indexeddb.js',
  './js/services/notifications/index.js',
  './js/services/notifications/web.js',
  './js/services/sync/index.js',
  './js/services/sync/sheets.js',
  './js/ui/dom.js',
  './js/ui/effects.js',
  './js/ui/hud.js',
  './js/ui/habit-form.js',
  './js/ui/avatar.js',
  './js/ui/temptation.js',
  './js/ui/format.js',
  './js/ui/views/stats.js',
  './js/ui/views/league.js',
  './js/ui/views/shop.js',
  './js/ui/views/today.js',
  './js/ui/views/habits.js',
  './js/ui/views/hero.js',
  './js/ui/views/settings.js',
  './js/ui/views/progress.js',
];

// Download all app files when the service worker is installed.
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_FILES)));
});

// Remove caches from older versions.
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('ieradumu-varonis-') && k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// The page sends 'skipWaiting' when the user taps "Atjaunot" (update).
self.addEventListener('message', event => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

// Serve app files from the cache first (works offline). Other requests
// (e.g. the leaderboard API in Phase 2) go straight to the network.
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(cached => {
      if (cached) return cached;
      return fetch(req).then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, copy));
        }
        return res;
      }).catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()));
    })
  );
});

// Tapping a reminder notification opens (or focuses) the app.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      const open = list.find(c => 'focus' in c);
      return open ? open.focus() : self.clients.openWindow('./#/today');
    })
  );
});
