// Faster app-update checks. Classic script, shared globals.
// Looks for a newer APP_VERSION on open, when the app returns to the
// foreground, and every 5 minutes. Idle screens use the existing cache-clear
// reload. A form in progress gets a prompt instead of a surprise reload.
// node scripts/app-update.test.mjs
(function (root) {
  'use strict';

  var UPDATE_CHECK_MS = 5 * 60 * 1000;
  var started = false;
  var checking = false;
  var promptVersion = '';
  var dismissedVersion = '';

  function parseAppVersionFromSource(src) {
    var m = /APP_VERSION\s*=\s*'(\d{4}-\d{2}-\d{2}-v\d+)'/.exec(String(src || ''));
    return m ? m[1] : '';
  }

  function isNewerVersion(remote, local) {
    if (typeof root.isVersionNewer === 'function') return root.isVersionNewer(remote, local);
    return !!(remote && local && remote !== local && remote > local);
  }

  function shouldOfferUpdate(remote, local) {
    return !!(remote && local && remote !== local && isNewerVersion(remote, local));
  }

  function appUpdateIsBusy(doc) {
    doc = doc || (typeof document !== 'undefined' ? document : null);
    if (!doc) return false;
    var ae = doc.activeElement;
    if (ae) {
      var tag = String(ae.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
      if (ae.isContentEditable) return true;
    }
    if (doc.querySelector && doc.querySelector('.overlay.open')) return true;
    var login = doc.getElementById ? doc.getElementById('login-screen') : null;
    if (login && login.style && login.style.display !== 'none') {
      var fields = login.querySelectorAll ? login.querySelectorAll('input') : [];
      for (var i = 0; i < fields.length; i++) {
        if (fields[i].type === 'checkbox') continue;
        if (String(fields[i].value || '').trim()) return true;
      }
    }
    return false;
  }

  function reloadForUpdate() {
    try {
      if (typeof caches !== 'undefined' && caches.keys) {
        caches.keys().then(function (keys) {
          return Promise.all(keys.map(function (k) { return caches.delete(k); }));
        }).finally(function () { location.reload(true); });
        return;
      }
    } catch (e) {}
    location.reload(true);
  }

  function hideUpdatePrompt() {
    var el = typeof document !== 'undefined' ? document.getElementById('app-update-prompt') : null;
    if (el) el.remove();
  }

  function showUpdatePrompt(remoteVersion) {
    if (typeof document === 'undefined') return;
    promptVersion = remoteVersion || promptVersion;
    var existing = document.getElementById('app-update-prompt');
    if (existing) return;
    var bar = document.createElement('div');
    bar.id = 'app-update-prompt';
    bar.setAttribute('role', 'dialog');
    bar.setAttribute('aria-label', 'App update available');
    bar.style.cssText = 'position:fixed;left:12px;right:12px;bottom:18px;z-index:10050;max-width:420px;margin:0 auto;background:#161b22;border:1px solid #30363d;border-radius:14px;padding:14px 14px 12px;box-shadow:0 10px 30px rgba(0,0,0,.35);font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;';
    bar.innerHTML = '<div style="font-size:15px;font-weight:800;color:#e6edf3;">Update available</div>'
      + '<div style="font-size:13px;color:#8b949e;margin-top:4px;line-height:1.4;">A newer version of Diamond Landscapes is ready. Reload when you are done with this screen.</div>'
      + '<div style="display:flex;gap:8px;margin-top:12px;">'
      + '<button type="button" id="app-update-reload" style="flex:1;padding:10px;background:rgba(63,185,80,.15);border:1px solid rgba(63,185,80,.35);border-radius:10px;color:#3fb950;font-weight:800;cursor:pointer;">Reload</button>'
      + '<button type="button" id="app-update-later" style="flex:1;padding:10px;background:transparent;border:1px solid #30363d;border-radius:10px;color:#8b949e;font-weight:700;cursor:pointer;">Later</button>'
      + '</div>';
    document.body.appendChild(bar);
    var reloadBtn = document.getElementById('app-update-reload');
    var laterBtn = document.getElementById('app-update-later');
    if (reloadBtn) reloadBtn.onclick = function () { reloadForUpdate(); };
    if (laterBtn) laterBtn.onclick = function () {
      dismissedVersion = promptVersion;
      hideUpdatePrompt();
    };
  }

  function applyFoundUpdate(remoteVersion) {
    if (!shouldOfferUpdate(remoteVersion, root.APP_VERSION)) return false;
    if (dismissedVersion && dismissedVersion === remoteVersion) {
      showUpdatePrompt(remoteVersion);
      return true;
    }
    if (appUpdateIsBusy()) {
      showUpdatePrompt(remoteVersion);
      return true;
    }
    console.log('Newer app version on server:', remoteVersion, '— reloading');
    reloadForUpdate();
    return true;
  }

  function writeLocalVersionIfNewer(remoteVersion) {
    if (root._dlFixture) return;
    if (typeof _isCrewSession === 'function' && _isCrewSession()) return;
    if (!root._db || !root._fbSDK || !root._fbSDK.setDoc || !root._fbSDK.doc) return;
    if (remoteVersion && !isNewerVersion(root.APP_VERSION, remoteVersion)) return;
    root._fbSDK.setDoc(root._fbSDK.doc(root._db, 'config', 'app'), { version: root.APP_VERSION }, { merge: true }).catch(function () {});
  }

  function checkServiceWorker() {
    try {
      if (!navigator.serviceWorker || !navigator.serviceWorker.getRegistration) return Promise.resolve();
      return navigator.serviceWorker.getRegistration().then(function (reg) {
        if (reg && reg.update) return reg.update();
      }).catch(function () {});
    } catch (e) { return Promise.resolve(); }
  }

  function fetchDeployedVersion() {
    if (typeof fetch !== 'function') return Promise.resolve('');
    return fetch('./scripts/app-core.js?_=' + Date.now(), { cache: 'no-store' }).then(function (res) {
      if (!res || res.status !== 200) return '';
      return res.text().then(parseAppVersionFromSource);
    }).catch(function () { return ''; });
  }

  function fetchFirestoreVersion() {
    if (!root._db || !root._fbSDK || !root._fbSDK.getDoc || !root._fbSDK.doc) return Promise.resolve('');
    return root._fbSDK.getDoc(root._fbSDK.doc(root._db, 'config', 'app')).then(function (snap) {
      return snap && snap.exists() ? (snap.data().version || '') : '';
    }).catch(function () { return ''; });
  }

  function _checkAppUpdate() {
    if (root._dlFixture) return Promise.resolve(false);
    if (checking) return Promise.resolve(false);
    checking = true;
    return Promise.all([fetchDeployedVersion(), fetchFirestoreVersion(), checkServiceWorker()]).then(function (parts) {
      var deployed = parts[0] || '';
      var remote = parts[1] || '';
      var newest = deployed;
      if (remote && (!newest || isNewerVersion(remote, newest))) newest = remote;
      writeLocalVersionIfNewer(remote);
      if (newest) return applyFoundUpdate(newest);
      return false;
    }).catch(function () { return false; }).then(function (found) {
      checking = false;
      return found;
    });
  }

  function startAppUpdateChecks() {
    if (started) return;
    started = true;
    _checkAppUpdate();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') _checkAppUpdate();
      });
    }
    setInterval(_checkAppUpdate, UPDATE_CHECK_MS);
    try {
      var host = location.hostname;
      var preview = (host === 'localhost' || host === '127.0.0.1') && /(?:\?|&)previewUpdate=1(?:&|$)/.test(location.search || '');
      if (preview) showUpdatePrompt('preview');
    } catch (ePrev) {}
  }

  var api = {
    UPDATE_CHECK_MS: UPDATE_CHECK_MS,
    parseAppVersionFromSource: parseAppVersionFromSource,
    shouldOfferUpdate: shouldOfferUpdate,
    appUpdateIsBusy: appUpdateIsBusy,
    applyFoundUpdate: applyFoundUpdate,
    showUpdatePrompt: showUpdatePrompt,
    _checkAppUpdate: _checkAppUpdate,
    startAppUpdateChecks: startAppUpdateChecks
  };

  root.parseAppVersionFromSource = parseAppVersionFromSource;
  root.shouldOfferUpdate = shouldOfferUpdate;
  root.appUpdateIsBusy = appUpdateIsBusy;
  root._checkAppUpdate = _checkAppUpdate;
  root.startAppUpdateChecks = startAppUpdateChecks;
  root.showUpdatePrompt = showUpdatePrompt;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
