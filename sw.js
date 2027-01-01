// Diamond Landscapes Service Worker
// OFFLINE MODE (2026-12-14 v93): caches the app shell so the app opens with
// no signal. Same-origin files are network-first (a deploy shows on the next
// online load) with the cached copy as the offline fallback. The versioned
// Firebase SDK files are cache-first. Firestore / Auth / Storage API traffic
// is never touched by this worker.

const CACHE_NAME = 'diamond-shell-v102';

// API hosts: never intercepted (live data, sign-in, uploads, maps).
const PASS_THROUGH_HOSTS = [
  'firestore.googleapis.com',
  'firebase.googleapis.com',
  'firebasestorage.googleapis.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'firebaseinstallations.googleapis.com',
  'maps.googleapis.com',
  'maps.gstatic.com',
  'firebaseio.com',
];

// Static third-party files the shell uses (fonts, icon font, SDK modules).
const STATIC_HOSTS = [
  'www.gstatic.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'cdn.jsdelivr.net',
  'cdnjs.cloudflare.com',
];

// Same-origin files that are never stored (network only), as in the Plant
// Health Checks branch: their deploys must show at once.
const NEVER_CACHE = ['healthchecks-model.js', 'healthchecks-ui.js', 'health-report-model.js', 'health-report-ui.js', 'sprays-model.js', 'sprays-ui.js', 'sprays-property-ui.js', 'sprays-route-ui.js', 'route-stop-notes.js'];

const SHELL_STATIC = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];
const FIREBASE_MODULES = ['firebase-app.js', 'firebase-firestore.js', 'firebase-storage.js', 'firebase-auth.js'];

function putSafe(cache, req, res) {
  if (!res || !(res.status === 200 || res.type === 'opaque')) return Promise.resolve();
  return cache.put(req, res).catch(function() {});
}

// Precache the shell. index.html is read to find the exact versioned
// scripts/styles and the Firebase SDK version it loads.
function precache() {
  return caches.open(CACHE_NAME).then(function(cache) {
    return fetch('./index.html', { cache: 'no-store' }).then(function(res) {
      if (!res || res.status !== 200) return;
      var copy = res.clone();
      return res.text().then(function(html) {
        return Promise.all([putSafe(cache, './index.html', copy.clone()), putSafe(cache, './', copy)]).then(function() {
          var urls = SHELL_STATIC.slice(2);
          var re = /(?:src|href)="((?:scripts|styles)\/[^"]+)"/g, m;
          while ((m = re.exec(html))) { if (!NEVER_CACHE.some(function(n) { return m[1].indexOf(n) !== -1; })) urls.push('./' + m[1]); }
          var v = html.match(/gstatic\.com\/firebasejs\/([0-9.]+)\//);
          if (v) FIREBASE_MODULES.forEach(function(f) { urls.push('https://www.gstatic.com/firebasejs/' + v[1] + '/' + f); });
          return Promise.all(urls.map(function(u) {
            return fetch(u, { cache: 'no-store' }).then(function(r) { return putSafe(cache, u, r); }).catch(function() {});
          }));
        });
      });
    }).catch(function() {});
  });
}

self.addEventListener('install', function(event) {
  self.skipWaiting();
  event.waitUntil(precache());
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

function networkFirst(req, cacheKeys) {
  return fetch(req, { cache: 'no-store' }).then(function(res) {
    if (res && res.status === 200) {
      var copy = res.clone();
      caches.open(CACHE_NAME).then(function(cache) {
        cache.put(req, copy.clone()).catch(function() {});
        (cacheKeys || []).forEach(function(k) { cache.put(k, copy.clone()).catch(function() {}); });
      });
    }
    return res;
  }).catch(function(err) {
    return caches.match(req, { ignoreVary: true }).then(function(hit) {
      if (hit) return hit;
      return caches.match(req, { ignoreSearch: true, ignoreVary: true }).then(function(hit2) {
        if (hit2) return hit2;
        if (!cacheKeys || !cacheKeys.length) throw err;
        return caches.match(cacheKeys[0], { ignoreVary: true }).then(function(hit3) {
          if (hit3) return hit3;
          throw err;
        });
      });
    });
  });
}

function cacheFirst(req) {
  // ignoreVary: the precached copy was fetched without the page's Origin header.
  return caches.match(req, { ignoreVary: true }).then(function(hit) {
    if (hit) return hit;
    return fetch(req).then(function(res) {
      if (res && (res.status === 200 || res.type === 'opaque')) {
        var copy = res.clone();
        caches.open(CACHE_NAME).then(function(cache) { cache.put(req, copy).catch(function() {}); });
      }
      return res;
    });
  });
}

self.addEventListener('fetch', function(event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  var host = url.hostname;
  if (PASS_THROUGH_HOSTS.some(function(h) { return host === h || host.endsWith('.' + h); })) return;

  if (url.origin === self.location.origin) {
    if (url.pathname.endsWith('/sw.js')) return; // browser handles worker updates
    if (NEVER_CACHE.some(function(n) { return url.pathname.indexOf(n) !== -1; })) return; // network only, never stored
    var isShell = req.mode === 'navigate' && (url.pathname.endsWith('/') || url.pathname.endsWith('/index.html'));
    if (isShell && url.pathname.indexOf('/aspen/') === -1 && url.pathname.indexOf('/portal/') === -1 && url.pathname.indexOf('/fitness/') === -1) {
      event.respondWith(networkFirst(req, ['./index.html']));
      return;
    }
    event.respondWith(networkFirst(req));
    return;
  }

  if (STATIC_HOSTS.indexOf(host) !== -1) {
    // Firebase SDK files are versioned in the URL, so cache-first is safe.
    if (host === 'www.gstatic.com' && url.pathname.indexOf('/firebasejs/') !== 0) return;
    event.respondWith(cacheFirst(req));
    return;
  }
  // Anything else: browser default.
});
