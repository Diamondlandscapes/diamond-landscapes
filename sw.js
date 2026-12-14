// Diamond Landscapes Service Worker
// Firebase-aware: never caches HTML, the Aspen portal, or Firebase SDK URLs.
// New version activates immediately and drops the previous cache.

const CACHE_NAME = 'diamond-static-v7';

// URLs that should never be cached. Aspen pages and scripts are included so a
// deploy is visible on the next load instead of a stale cache-first copy.
const NEVER_CACHE = [
  'firebase',
  'gstatic.com/firebasejs',
  'firestore.googleapis.com',
  'firebase.googleapis.com',
  'firebasestorage.googleapis.com',
  'googleapis.com',
  'index.html',
  'sw.js',
  'bills-model.js',
  'projects-model.js',
  'projects-ui.js',
  'healthchecks-model.js',
  'healthchecks-ui.js',
  'theme.js',
  'theme.css',
  'sales-model.js',
  'sales-ui.js',
  'sales.css',
  '/aspen/',
  'resident-portal-ui.js',
  'resident-portal-model.mjs',
];

self.addEventListener('install', function(event) {
  self.skipWaiting();
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys.filter(function(k) { return k !== CACHE_NAME; })
            .map(function(k) { return caches.delete(k); })
      );
    }).then(function() {
      return self.clients.claim();
    })
  );
});

self.addEventListener('message', function(event) {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', function(event) {
  var req = event.request;
  var url = new URL(req.url);

  // Network-first, and do not store: HTML navigations, the Aspen portal,
  // the owner portal scripts, Firebase, and the worker itself.
  var shouldSkipCache = (
    req.mode === 'navigate' ||
    url.pathname === '/' ||
    url.pathname.endsWith('/index.html') ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('/sw.js') ||
    url.pathname.indexOf('/aspen/') !== -1 ||
    NEVER_CACHE.some(function(pattern) {
      return req.url.indexOf(pattern) !== -1;
    })
  );

  if (shouldSkipCache) {
    event.respondWith(
      fetch(req, { cache: 'no-store' }).catch(function() {
        // Only serve cached index.html if completely offline and nothing else works
        return caches.match(req);
      })
    );
    return;
  }

  // Static assets (fonts, icons, images): cache-first
  event.respondWith(
    caches.match(req).then(function(cached) {
      if (cached) return cached;
      return fetch(req).then(function(networkRes) {
        if (networkRes && networkRes.status === 200) {
          var clone = networkRes.clone();
          caches.open(CACHE_NAME).then(function(cache) {
            cache.put(req, clone);
          });
        }
        return networkRes;
      });
    }).catch(function() {
      return caches.match(req);
    })
  );
});
