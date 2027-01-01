/* Diamond Landscapes — session-ui
   Classic script, shared globals, no build step. Loaded from index.html. */
// ─── CREW LOGINS (2026-12-14, owner t2146u) ──────────────────────────────
// Each crew member has their own login: Name = first name (any case),
// password set by the owner. Name maps to <name>@crew.diamondlandscapes.app.
// The login identifies the person, so the name tap / PIN are skipped.
function _isCrewSession() {
  try {
    var u = window._fbAuth && window._fbAuth.currentUser;
    return !!(u && u.isAnonymous !== true && _isCrewEmail(u.email));
  } catch (e) { return false; }
}
function _hasDataSession() { return _isCrewSession() || !!window._managerSessionUnlocked; }
function _relistenBase() {
  if (!_db || !window._fbSDK) return;
  _BASE_COLLECTIONS.forEach(function(n) {
    try { _listenCollection(n); } catch (e) { console.warn('listen ' + n + ':', e && e.message); }
  });
}
function _crewUserFromName(name) {
  return String(name || '').trim().split(/\s+/)[0].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '');
}
function _crewSessionUser() {
  try { var u = window._fbAuth && window._fbAuth.currentUser; return u && _isCrewEmail(u.email) ? String(u.email).split('@')[0].toLowerCase() : ''; } catch (e) { return ''; }
}
// Crew doc for the signed-in login: crew.loginName if set, else first name.
function _crewIdForSession() {
  var user = _crewSessionUser(); if (!user || !state.crew) return '';
  var m = state.crew.filter(function(c) { return c && String(c.loginName || '').toLowerCase() === user; });
  if (!m.length) m = state.crew.filter(function(c) { return c && _crewUserFromName(c.name) === user; });
  if (!m.length) m = state.crew.filter(function(c) { var p = String(c && c.name || '').trim().split(/\s+/); return p.length > 1 && (_crewUserFromName(p[0]) + p[1][0].toLowerCase()) === user; });
  return m.length === 1 ? m[0].id : '';
}
// After a crew login: open that person's field view directly (no name tap).
function _crewEnterAfterLogin(fallback) {
  var tries = 0;
  (function go() {
    var id = _crewIdForSession();
    if (id) { ls_selectCrew(id); return; }
    if (++tries < 30) { setTimeout(go, 300); return; }
    if (typeof fallback === 'function') fallback();
  })();
}
async function crewPasswordSignIn(name, pass) {
  var user = _crewUserFromName(name);
  if (!user) { var ue = new Error('no name'); ue.code = 'auth/invalid-credential'; throw ue; }
  if (!window._fbAuth || !window._fbAuthMod) await gsLoad();
  if (window._authStartupPromise) { try { await window._authStartupPromise; } catch (e) {} }
  if (!window._fbAuth || !window._fbAuthMod) { var ne = new Error('not ready'); ne.code = 'auth/network-request-failed'; throw ne; }
  var am = window._fbAuthMod;
  try { await am.setPersistence(window._fbAuth, am.browserLocalPersistence); } catch (eP) { console.warn('crew persistence:', eP && eP.message); }
  await am.signInWithEmailAndPassword(window._fbAuth, user + CREW_EMAIL_DOMAIN, pass);
  window._authReady = true;
  try { localStorage.setItem('dl_crew_offline', '1'); sessionStorage.removeItem('dl_mgr_mode'); } catch (eF) {}
  if (typeof _clearManagerRememberOnCrewLogin === 'function') _clearManagerRememberOnCrewLogin();
  if (!window._fsPersistent && _offlineReloadOnce()) return;
  _relistenBase();
}
window._crewSignInDone = {};
function _crewSignInHtml(prefix, backJs) {
  return '<div style="text-align:center;padding:4px 0 6px;">'
    + '<div style="font-size:18px;font-weight:800;color:#e6edf3;">Inicio de sesión del equipo</div>'
    + '<div style="font-size:13px;color:#8b949e;margin-top:10px;line-height:1.45;">Escriba su primer nombre y su contraseña.</div>'
    + '</div>'
    + '<input id="' + prefix + '-name" type="text" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Nombre" class="inp" style="width:100%;box-sizing:border-box;font-size:17px;padding:14px;" onkeydown="if(event.key===\'Enter\'){var p=document.getElementById(\'' + prefix + '-pw\');if(p)p.focus();}"/>'
    + '<input id="' + prefix + '-pw" type="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Contraseña" class="inp" style="width:100%;box-sizing:border-box;font-size:17px;padding:14px;" onkeydown="if(event.key===\'Enter\')_crewSignInSubmit(\'' + prefix + '\')"/>'
    + '<label style="display:flex;align-items:center;gap:8px;font-size:13px;color:#8b949e;margin:2px 0 0;"><input type="checkbox" onchange="var p=document.getElementById(\'' + prefix + '-pw\');if(p)p.type=this.checked?\'text\':\'password\';"/> Mostrar contraseña</label>'
    + '<div id="' + prefix + '-err" style="font-size:13px;color:#f85149;text-align:center;min-height:18px;font-weight:700;"></div>'
    + '<button id="' + prefix + '-btn" onclick="_crewSignInSubmit(\'' + prefix + '\')" style="width:100%;padding:15px;background:rgba(88,166,255,.15);border:1px solid rgba(88,166,255,.35);border-radius:12px;font-size:16px;font-weight:800;color:#58a6ff;cursor:pointer;">Entrar</button>'
    + '<div style="font-size:12px;color:#6e7681;text-align:center;margin-top:2px;">Queda conectado hasta que cierre sesión.</div>'
    + '<button onclick="' + backJs + '" style="background:none;border:none;color:#545d68;font-size:13px;cursor:pointer;margin-top:4px;">← Atrás</button>';
}
async function _crewSignInSubmit(prefix) {
  var pw = document.getElementById(prefix + '-pw'), er = document.getElementById(prefix + '-err'), bt = document.getElementById(prefix + '-btn');
  var nm = document.getElementById(prefix + '-name');
  var name = nm ? nm.value : '';
  var pass = pw ? pw.value : '';
  if (!name.trim()) { if (er) er.textContent = 'Escriba su nombre'; return; }
  if (!pass) { if (er) er.textContent = 'Escriba la contraseña'; return; }
  if (bt) { bt.disabled = true; bt.textContent = 'Entrando…'; }
  if (er) er.textContent = '';
  var ok = false;
  try {
    await crewPasswordSignIn(name, pass.trim());
    ok = true;
  } catch (e) {
    var code = (e && e.code) || '';
    console.warn('Crew sign-in failed:', code || (e && e.message));
    var msg = /network|unavailable|timeout/.test(code) ? 'Sin conexión. Revise el internet e intente de nuevo.'
      : /too-many-requests/.test(code) ? 'Demasiados intentos. Espere un minuto.'
      : 'Nombre o contraseña incorrectos. Intente de nuevo.';
    if (er) er.textContent = msg;
  }
  if (bt) { bt.disabled = false; bt.textContent = 'Entrar'; }
  if (ok) {
    if (pw) pw.value = '';
    var cb = window._crewSignInDone[prefix]; if (typeof cb === 'function') cb();
  }
}
var _lsCrewNamesHtml = null;
function _lsSaveNamesHtml() {
  var area = document.getElementById('ls-crew-names');
  if (area && _lsCrewNamesHtml === null && document.getElementById('ls-crew-name-list')) _lsCrewNamesHtml = area.innerHTML;
}
function ls_showCrewSignIn() {
  _lsSaveNamesHtml();
  var who = document.getElementById('ls-who'), mgr = document.getElementById('ls-manager'), area = document.getElementById('ls-crew-names');
  if (who) who.style.display = 'none';
  if (mgr) mgr.style.display = 'none';
  if (!area) return;
  area.style.display = 'flex';
  area.innerHTML = _crewSignInHtml('lcs', 'ls_showWho()');
  window._crewSignInDone['lcs'] = function() { _crewEnterAfterLogin(function() { ls_showCrewNames(); }); };
  setTimeout(function() { var p = document.getElementById('lcs-name'); if (p) p.focus(); }, 50);
}
// Crew PIN check without exposing PINs: doc crewPins/{crewId}_{sha256} exists
// only for the right PIN. Crew can get a doc by id but cannot list.
async function _crewPinKey(crewId, pin) {
  var data = new TextEncoder().encode(String(crewId) + ':' + String(pin) + ':dl-crew-pin-v1');
  var h = await crypto.subtle.digest('SHA-256', data);
  return String(crewId) + '_' + Array.from(new Uint8Array(h)).map(function(b) { return b.toString(16).padStart(2, '0'); }).join('');
}
async function _checkCrewPin(c, pin) {
  if (!c) return false;
  if (c.pin) return String(c.pin) === String(pin); // legacy doc not migrated yet
  try {
    var key = await _crewPinKey(c.id, pin);
    var snap = await window._fbSDK.getDoc(window._fbSDK.doc(_db, 'crewPins', key));
    return snap.exists();
  } catch (e) {
    console.warn('PIN check failed:', e && (e.code || e.message));
    return (e && e.code === 'permission-denied') ? false : 'offline';
  }
}
async function _clearCrewPins(crewId) {
  var S = window._fbSDK;
  var snap = await S.getDocs(S.query(S.collection(_db, 'crewPins'), S.where('crewId', '==', String(crewId))));
  await Promise.all(snap.docs.map(function(d) { return S.deleteDoc(d.ref); }));
}
async function _setCrewPin(crewId, pin) {
  await _clearCrewPins(crewId);
  var key = await _crewPinKey(crewId, pin);
  await window._fbSDK.setDoc(window._fbSDK.doc(_db, 'crewPins', key), { crewId: String(crewId), createdAt: new Date().toISOString() });
}
// Crew phone numbers live in crewPrivate (manager-only), not crew/.
function crewPhone(c) {
  if (!c) return '';
  var p = (typeof _crewPrivateById !== 'undefined' && _crewPrivateById) ? _crewPrivateById[c.id] : null;
  return (p && p.phone) || c.phone || '';
}
function _setCrewPhone(crewId, phone) {
  if (!crewId || state.role !== 'manager' || !_db || !window._fbSDK) return;
  phone = String(phone || '').trim();
  var cur = Object.assign({}, _crewPrivateById[crewId] || {}, { id: crewId });
  if (phone) cur.phone = phone; else delete cur.phone;
  _crewPrivateById[crewId] = cur;
  var upd = { id: crewId, phone: phone ? phone : window._fbSDK.deleteField(), updatedAt: new Date().toISOString(), updatedBy: window._managerAuthEmail || '' };
  window._fbSDK.setDoc(window._fbSDK.doc(_db, 'crewPrivate', String(crewId)), upd, { merge: true })
    .catch(function(e) { console.warn('crew phone save failed:', e && e.message); toast('Phone not saved — try again'); });
}

// ─── OFFLINE MODE (2026-12-14 v93) ───────────────────────────────────────
// Crew phones: durable Firestore cache (IndexedDB), cached app shell (sw.js),
// photo queue in IndexedDB, bilingual offline banner, Saved-offline pill.
// Cache mode is chosen before Firestore starts:
//   persistent - a crew login has been used on this phone (dl_crew_offline)
//   memory     - everything else, and a manager session (dl_mgr_mode, per tab)
function _fsCacheMode() {
  try {
    if (sessionStorage.getItem('dl_mgr_mode') === '1') return 'memory';
    // Remembered manager: keep Firestore memory-only so private data is not
    // written to this phone, even if a crew login used the durable cache.
    if (typeof _managerRemembered === 'function' && _managerRemembered()) return 'memory';
    return localStorage.getItem('dl_crew_offline') === '1' ? 'persistent' : 'memory';
  } catch (e) { return 'memory'; }
}
// Reload once (online) so Firestore restarts with the durable cache. The
// crew member lands back on their own screen.
function _offlineReloadOnce() {
  try {
    if (sessionStorage.getItem('dl_offline_reloaded') === '1') return false; // never loop
    sessionStorage.setItem('dl_offline_reloaded', '1');
    sessionStorage.setItem('dl_auto_crew', '1');
  } catch (e) { return false; }
  location.reload();
  return true;
}
// Runs when auth startup finishes. Returns true if the page is reloading.
function _offlineAfterAuth() {
  try {
    if (_isCrewSession()) {
      if (sessionStorage.getItem('dl_mgr_mode') !== '1') localStorage.setItem('dl_crew_offline', '1');
      if (!window._fsPersistent && sessionStorage.getItem('dl_mgr_mode') !== '1' && _offlineReloadOnce()) return true;
      if (sessionStorage.getItem('dl_auto_crew') === '1') {
        sessionStorage.removeItem('dl_auto_crew');
        setTimeout(function() { try { var ls = document.getElementById('login-screen'); if (ls && ls.style.display !== 'none') ls_showCrew(); } catch (e2) {} }, 0);
      }
    }
    if (sessionStorage.getItem('dl_open_mgr') === '1') {
      sessionStorage.removeItem('dl_open_mgr');
      setTimeout(function() { try { ls_showWho(); ls_showManager(); } catch (e3) {} }, 0);
    }
  } catch (e) {}
  _fsResumeUnsynced();
  return false;
}
// Manager on a crew phone: restart this tab with the memory-only cache so no
// manager data is written to the phone. Crew changes stay queued on disk.
function _offlineToManagerMode() {
  try { sessionStorage.setItem('dl_mgr_mode', '1'); sessionStorage.setItem('dl_open_mgr', '1'); } catch (e) { return false; }
  location.reload();
  return true;
}
// Unsynced durable writes, journaled synchronously in localStorage so the
// pill and sign-out survive a reload, and so a save made a split second
// before the app is closed (before Firestore finished writing its own
// IndexedDB queue, ~100-300 ms) is re-sent on the next open.
var _FS_UNSYNCED = 'dl_fs_unsynced';
var _FS_JOURNAL_MAX_AGE = 7 * 86400000;
function _fsUnsyncedGet() { try { return JSON.parse(localStorage.getItem(_FS_UNSYNCED) || '{}') || {}; } catch (e) { return {}; } }
function _fsUnsyncedSet(m) { try { localStorage.setItem(_FS_UNSYNCED, JSON.stringify(m)); } catch (e) {} }
function _fsUnsyncedCount() { return Object.keys(_fsUnsyncedGet()).length; }
function _fsUnsyncedAdd(key, table, id, rec, merge) {
  if (!window._fsPersistent) return 0;
  var m = _fsUnsyncedGet(); var t = Date.now() + Math.random();
  m[key] = { t: t, table: table, id: String(id), rec: rec, merge: merge !== false };
  try { localStorage.setItem(_FS_UNSYNCED, JSON.stringify(m)); }
  catch (eQ) { m[key] = { t: t }; _fsUnsyncedSet(m); } // too big for localStorage: track only
  return t;
}
function _fsUnsyncedDone(key, tok) {
  if (!tok) return;
  var m = _fsUnsyncedGet(); if (m[key] && m[key].t === tok) { delete m[key]; _fsUnsyncedSet(m); }
}
// After a reload, writes saved offline in an earlier session are still in
// Firestore's IndexedDB queue. Show the pill until the server takes them.
function _fsResumeUnsynced() {
  if (!window._fsPersistent || !_fsUnsyncedCount() || !window._fbSDK || !_db) return;
  var m = _fsUnsyncedGet();
  Object.keys(m).forEach(function(key) {
    var e = m[key];
    if (!e || !e.table || !e.id || !e.rec || (Date.now() - Math.floor(e.t || 0)) > _FS_JOURNAL_MAX_AGE) {
      // Tracked only (or too old): Firestore's own queue still sends it.
      if (!e || !e.t || (Date.now() - Math.floor(e.t)) > _FS_JOURNAL_MAX_AGE) { delete m[key]; _fsUnsyncedSet(m); }
      return;
    }
    // Re-send the same content. If Firestore's queue already has it, the
    // second write is identical.
    _svBegin(key);
    window._fbSDK.setDoc(window._fbSDK.doc(_db, e.table, e.id), e.rec, { merge: e.merge })
      .then(function() { _fsUnsyncedDone(key, e.t); _svOk(key); })
      .catch(function(err) {
        console.warn('Re-send of offline save failed [' + key + ']:', err && err.message);
        _fsUnsyncedDone(key, e.t); _svFail(key, true, err && err.code === 'permission-denied');
        if (!(err && err.code === 'permission-denied')) queuePendingWrite(e.table, Object.assign({ id: e.id }, e.rec));
      });
  });
}
// Small bilingual offline banner.
function _offlineBannerRender() {
  var off = (typeof navigator !== 'undefined' && navigator.onLine === false);
  var el = document.getElementById('offline-banner');
  if (!off) { if (el) el.style.display = 'none'; return; }
  if (!el) {
    el = document.createElement('div');
    el.id = 'offline-banner';
    el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    el.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:9999;padding:calc(4px + env(safe-area-inset-top)) 10px 4px;background:#92400e;color:#fff;font:700 12px -apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;text-align:center;line-height:1.3;pointer-events:none;box-shadow:0 2px 8px rgba(0,0,0,.3);';
    document.body.appendChild(el);
  }
  var offlineMsg = window._fsPersistent
    ? ['📴 Offline – changes are saved on this phone and will sync', '📴 Sin conexión – los cambios se guardan y se enviarán']
    : ['📴 Offline – reconnect before closing the app', '📴 Sin conexión – reconéctese antes de cerrar la app'];
  el.textContent = (typeof LangDisplay !== 'undefined' && LangDisplay.uiMsg)
    ? LangDisplay.uiMsg(offlineMsg[0], offlineMsg[1])
    : offlineMsg[0];
  el.style.display = 'block';
}
window.addEventListener('online', function() { _offlineBannerRender(); _svRender(); setTimeout(retryPendingPhotos, 1500); });
window.addEventListener('offline', function() { _offlineBannerRender(); _svRender(); });
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _offlineBannerRender); else setTimeout(_offlineBannerRender, 0);

// ─── SAVED / NOT SAVED INDICATOR (crew writes) ───────────────────────────
var _sv = { pending: {}, failed: {}, slow: false, hideT: null, slowT: null };
function _svEl() {
  var el = document.getElementById('save-status-pill');
  if (!el) {
    el = document.createElement('div');
    el.id = 'save-status-pill';
    el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    el.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom));z-index:9998;padding:8px 16px;border-radius:999px;font:700 13px -apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.35);display:none;pointer-events:none;white-space:nowrap;';
    document.body.appendChild(el);
  }
  return el;
}
function _svRender() {
  if (!(typeof state !== 'undefined' && state && state.role === 'field')) { var e0 = document.getElementById('save-status-pill'); if (e0) e0.style.display = 'none'; return; }
  var el = _svEl();
  var nP = Object.keys(_sv.pending).length, nF = Object.keys(_sv.failed).length, queued = 0;
  try { queued = JSON.parse(localStorage.getItem('dl_pending_writes') || '[]').length; } catch (e) {}
  clearTimeout(_sv.hideT);
  // OFFLINE MODE: on a crew phone with the durable cache, a pending
  // Firestore write is already kept on the phone. Say so; switch to Saved
  // when the server confirms. Photo uploads in flight are not durable yet.
  var nFs = Object.keys(_sv.pending).filter(function(k) { return k.indexOf('photo/') !== 0; }).length;
  var offline = (typeof navigator !== 'undefined' && navigator.onLine === false);
  var slowFs = _sv.slow && Object.keys(_sv.pending).some(function(k) { return k.indexOf('photo/') !== 0 && Date.now() - _sv.pending[k] >= 7000; });
  if (!nF && !queued && window._fsPersistent && nFs && (offline || slowFs)) {
    el.style.background = '#1e3a5f'; el.style.color = '#fff'; el.style.border = '1px solid #60a5fa';
    el.textContent = (typeof LangDisplay !== 'undefined' && LangDisplay.uiMsg) ? LangDisplay.uiMsg('☁ Saved offline, will sync', '☁ Guardado sin conexión') : '☁ Saved offline, will sync'; el.style.display = 'block'; return;
  }
  if (nF || queued || (_sv.slow && !(window._fsPersistent && !slowFs))) {
    el.style.background = '#7c2d12'; el.style.color = '#fff'; el.style.border = '1px solid #fb923c';
    el.textContent = (typeof LangDisplay !== 'undefined' && LangDisplay.uiMsg) ? LangDisplay.uiMsg('⚠ Not saved – retrying', '⚠ No guardado – reintentando') : '⚠ Not saved – retrying'; el.style.display = 'block'; return;
  }
  if (nP) {
    el.style.background = '#1f2937'; el.style.color = '#e5e7eb'; el.style.border = '1px solid #374151';
    el.textContent = (typeof LangDisplay !== 'undefined' && LangDisplay.uiMsg) ? LangDisplay.uiMsg('⟳ Saving…', '⟳ Guardando…') : '⟳ Saving…'; el.style.display = 'block'; return;
  }
  if (el.style.display === 'none') return; // nothing was showing; stay quiet
  el.style.background = '#14532d'; el.style.color = '#fff'; el.style.border = '1px solid #4ade80';
  el.textContent = (typeof LangDisplay !== 'undefined' && LangDisplay.uiMsg) ? LangDisplay.uiMsg('✓ Saved', '✓ Guardado') : '✓ Saved'; el.style.display = 'block';
  _sv.hideT = setTimeout(function() { el.style.display = 'none'; }, 2500);
}
function _svBegin(key) {
  _sv.pending[key] = Date.now();
  clearTimeout(_sv.slowT);
  _sv.slowT = setTimeout(function() {
    var now = Date.now();
    _sv.slow = Object.keys(_sv.pending).some(function(k) { return now - _sv.pending[k] >= 7000; });
    _svRender();
  }, 7100);
  _svRender();
}
function _svOk(key) {
  delete _sv.pending[key]; delete _sv.failed[key];
  if (!Object.keys(_sv.pending).length) _sv.slow = false;
  _svRender();
}
function _svFail(key, final, denied) {
  delete _sv.pending[key];
  if (!Object.keys(_sv.pending).length) _sv.slow = false;
  _sv.failed[key] = Date.now();
  _svRender();
  if (final && denied) setTimeout(function() { delete _sv.failed[key]; _svRender(); }, 10000);
}

// ─── LOGIN SCREEN ─────────────────────────────────────────────────────────

function ls_showWho() {
  var who = document.getElementById('ls-who');
  var mgr = document.getElementById('ls-manager');
  var crew = document.getElementById('ls-crew');
  var names = document.getElementById('ls-crew-names');
  if (who)   who.style.display   = 'flex';
  if (mgr)   mgr.style.display   = 'none';
  if (crew)  crew.style.display  = 'none';
  if (names) names.style.display = 'none';
  var ce = document.getElementById('ls-crew-error');  if (ce) ce.textContent = '';
  var ew = document.getElementById('ls-mgr-email-wrap');   if (ew) ew.style.display = 'flex';
  var ee = document.getElementById('ls-mgr-auth-error');   if (ee) ee.textContent = '';
}

function ls_showManager() {
  if (window._fsPersistent && _offlineToManagerMode()) return;
  var b = document.getElementById('install-banner'); if (b) b.style.display = 'none';
  document.getElementById('ls-who').style.display     = 'none';
  document.getElementById('ls-manager').style.display = 'flex';
  if (typeof _restoreManagerRememberChoice === 'function') _restoreManagerRememberChoice();
}

function ls_showCrew() {
  var b = document.getElementById('install-banner'); if (b) b.style.display = 'none';
  if (!_isCrewSession()) { ls_showCrewSignIn(); return; }
  ls_showCrewNames();
  _crewEnterAfterLogin(); // signed-in crew member goes straight to their own screen
}


function ls_showCrewNames() {
  _lsSaveNamesHtml();
  if (!document.getElementById('ls-crew-name-list') && _lsCrewNamesHtml !== null) document.getElementById('ls-crew-names').innerHTML = _lsCrewNamesHtml;
  if (!_isCrewSession()) { ls_showCrewSignIn(); return; }
  document.getElementById('ls-who').style.display        = 'none';
  document.getElementById('ls-crew').style.display       = 'none';
  document.getElementById('ls-crew-names').style.display = 'flex';
  const list = document.getElementById('ls-crew-name-list');

  function renderCrewList() {
    if (!state.crew || !state.crew.length) {
      list.innerHTML = `<div style="text-align:center;padding:24px 16px;">
        <div style="font-size:36px;margin-bottom:10px;">👷</div>
        <div style="color:#6b8f6b;font-size:14px;">No crew members set up yet.</div>
        <div style="color:#3d5c3d;font-size:12px;margin-top:4px;">Ask your manager to add crew members first.</div>
      </div>`;
      return;
    }
    const _mine = (typeof _crewIdForSession === 'function') ? _crewIdForSession() : '';
    const sorted = [...state.crew].filter(c => !_mine || c.id === _mine).sort((a,b) => (a.sortOrder||0) - (b.sortOrder||0));
    list.innerHTML = sorted.map(c => `
      <button onclick="ls_crewSelected('${c.id}')" style="display:flex;align-items:center;gap:14px;width:100%;
        background:#1f281f;border:1px solid #2e3d2e;border-radius:14px;padding:14px 16px;
        cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;
        transition:background .15s;margin-bottom:4px;">
        <div style="width:42px;height:42px;border-radius:50%;
          background:linear-gradient(135deg,#16a34a,#2dd4bf);
          display:flex;align-items:center;justify-content:center;
          font-weight:800;font-size:18px;color:white;flex-shrink:0;">
          ${c.name.trim()[0].toUpperCase()}
        </div>
        <div style="text-align:left;flex:1;">
          <div style="font-size:15px;font-weight:800;color:white;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;">${c.name}</div>
          <div style="font-size:12px;color:#6b8f6b;margin-top:2px;">${c.role}</div>
        </div>
        ${(c.pinSet || c.pin) ? '<div style="font-size:18px;flex-shrink:0;">🔒</div>' : ''}
      </button>`).join('');
  }

  renderCrewList();
  gsLoad().then(() => { renderCrewList(); }).catch(() => {});
}


function ls_crewSelected(crewId) {
  const c = state.crew.find(x => x.id === crewId);
  if (!c) return;
  if (!(c.pinSet || c.pin)) { ls_selectCrew(crewId); return; }
  // Show per-crew PIN pad
  const nameArea = document.getElementById('ls-crew-names');
  window._crewPinBuffer = '';
  nameArea.innerHTML = `
    <div style="text-align:center;padding:8px 0 14px;">
      <div style="width:56px;height:56px;border-radius:50%;background:linear-gradient(135deg,#16a34a,#2dd4bf);
        display:flex;align-items:center;justify-content:center;font-weight:800;font-size:22px;color:white;margin:0 auto 10px;">
        ${c.name.trim()[0].toUpperCase()}</div>
      <div style="font-size:17px;font-weight:800;color:white;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;">${c.name}</div>
      <div style="font-size:12px;color:#6b8f6b;margin-top:2px;">Ingrese su PIN</div>
    </div>
    <div style="display:flex;justify-content:center;gap:16px;margin-bottom:6px;">
      <div class="pin-dot" id="cpd1"></div><div class="pin-dot" id="cpd2"></div>
      <div class="pin-dot" id="cpd3"></div><div class="pin-dot" id="cpd4"></div>
    </div>
    <div id="crew-pin-error" style="font-size:13px;color:#f87171;text-align:center;min-height:18px;font-weight:700;margin-bottom:8px;"></div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;width:100%;max-width:300px;margin:0 auto;">
      ${[1,2,3,4,5,6,7,8,9,'',0,'⌫'].map(k => k===''?'<div></div>':`<button onclick="ls_crewPinDigit('${c.id}','${k}')" class="ls-key">${k}</button>`).join('')}
    </div>
    <button onclick="ls_showCrewNames()" style="margin-top:14px;background:none;border:none;color:#6b8f6b;font-size:13px;cursor:pointer;text-decoration:underline;">← Back</button>
  `;
}

window._crewPinBuffer = '';
function ls_crewPinDigit(crewId, k) {
  if (k === '⌫') { window._crewPinBuffer = window._crewPinBuffer.slice(0,-1); }
  else if (window._crewPinBuffer.length < 4) { window._crewPinBuffer += String(k); }
  for (let i=1;i<=4;i++) { const d=document.getElementById('cpd'+i); if(d) d.className='pin-dot'+(i<=window._crewPinBuffer.length?' filled':''); }
  if (window._crewPinBuffer.length === 4) {
    setTimeout(() => {
      const c = state.crew.find(x => x.id === crewId);
      const tried = window._crewPinBuffer;
      const e0 = document.getElementById('crew-pin-error'); if (e0) { e0.style.color = '#8b949e'; e0.textContent = 'Verificando…'; }
      _checkCrewPin(c, tried).then(function(ok) {
        if (ok === true) { ls_selectCrew(crewId); return; }
        const e = document.getElementById('crew-pin-error');
        if(e) { e.style.color = '#f87171'; e.textContent = ok === 'offline' ? '✕ Sin conexión' : '✕ PIN incorrecto'; }
        window._crewPinBuffer = '';
        for(let i=1;i<=4;i++){const d=document.getElementById('cpd'+i);if(d)d.className='pin-dot';}
        setTimeout(()=>{const e=document.getElementById('crew-pin-error');if(e)e.textContent='';},1800);
      });
    },80);
  }
}

function ls_selectCrew(crewId) {
  state.loggedInCrewId = crewId;
  dismissLoginScreen('field');
}


function dismissLoginScreen(role) {
  window._loginGatePassed = true; // explicit crew or manager choice this page load
  const screen = document.getElementById('login-screen');
  if (screen) {
    screen.style.opacity = '0';
    screen.style.transition = 'opacity 0.3s ease';
    setTimeout(() => { screen.style.display = 'none'; }, 300);
  }
  applyRole(role);
  if (role === 'field') {
    const crew = state.crew.find(c => c.id === state.loggedInCrewId);
    
    setTimeout(() => {
      const sel = document.getElementById('field-crew-select');
      if (sel && state.loggedInCrewId) { sel.value = state.loggedInCrewId; loadFieldView(); }
    }, 200);
  } else {
    
  }
}

// Splash again, crew selection cleared. Crew and remembered manager
// Firebase sessions end here. An unchecked manager session was already
// memory-only; Sign out still clears the unlock flag.
function signOut() {
  if (_isCrewSession() && window._fsPersistent && _fsUnsyncedCount() > 0) {
    if (!confirm('Some changes have not reached the office yet. They will sync when you have signal. Sign out anyway?\n\nAlgunos cambios aún no llegan a la oficina. Se enviarán cuando haya señal. ¿Cerrar sesión de todos modos?')) return;
  }
  // Per-crew logins (2026-12-14): signing out a crew member also ends their
  // Firebase login on this phone so the next person signs in as themselves.
  if (_isCrewSession()) { try { window._fbAuthMod.signOut(window._fbAuth).catch(function(){}); } catch (eSO) {} }
  else if (typeof _endManagerFirebaseSession === 'function') { _endManagerFirebaseSession(); }
  else {
    window._managerSessionUnlocked = false;
    try { if (window._fbAuthMod && window._fbAuth) window._fbAuthMod.signOut(window._fbAuth).catch(function(){}); } catch (eMgr) {}
  }
  state.loggedInCrewId = null;
  if (typeof _clearReceptionistCalls === 'function') _clearReceptionistCalls();
  if (typeof _clearPropertyPrivate === 'function') _clearPropertyPrivate(); // RATE SPLIT: strip merged rates before the save() below caches state
  state.role = 'guest';
  if (typeof _clearCrewPrivate === 'function') _clearCrewPrivate(); // PAY SPLIT: drop crew pay before the save() below caches state
  if (typeof _clearJobCost === 'function') _clearJobCost();
  if (typeof _clearBills === 'function') _clearBills();
  if (typeof _clearProjectPrivate === 'function') _clearProjectPrivate();
  window._crewWOSelectedCommunity = ''; // don't carry over to the next crew member on this device
  window._crewWOVillage = '';
  window._crewWOType = '';
  if (typeof _syncPropertyDirectoryAccess === 'function') _syncPropertyDirectoryAccess();
  try {
    if (_listeners['residentRequests']) { _listeners['residentRequests'](); delete _listeners['residentRequests']; }
    if (_listeners['residentPortalAddresses']) { _listeners['residentPortalAddresses'](); delete _listeners['residentPortalAddresses']; }
  } catch (eAspen) {}
  state.residentRequests = [];
  state.residentPortalAddresses = [];
  save();
  // show login screen again
  const screen = document.getElementById('login-screen');
  if (screen) {
    screen.style.display = 'flex';
    screen.style.opacity = '1';
  }
  ls_showWho();
  // reset nav to manager default so it's ready
  document.getElementById('nav').innerHTML = `<div id="nav-tabs-wrap">
    <button class="nb active" onclick="switchTab('dashboard')" data-tab="dashboard"><span class="ni">⚡</span><span class="nl">Dashboard</span></button>
    <button class="nb" onclick="switchTab('finance')" data-tab="finance"><span class="ni"><i class="ti ti-cash"></i></span><span class="nl">Finance</span><i class="ti ti-lock bills-lock" aria-hidden="true"></i></button>
    <button class="nb" onclick="switchTab('bills')" data-tab="bills"><span class="ni"><i class="ti ti-receipt"></i></span><span class="nl">Bills & Expenses</span><i class="ti ti-lock bills-lock" aria-hidden="true"></i></button>
    <button class="nb" onclick="switchTab('routes')" data-tab="routes"><span class="ni">🗺️</span><span class="nl">Routes</span></button>
    <button class="nb" onclick="switchTab('schedule')" data-tab="schedule"><span class="ni">📅</span><span class="nl">Schedule</span></button>
    <button class="nb" onclick="switchTab('properties')" data-tab="properties"><span class="ni">🏡</span><span class="nl">Properties</span></button>
    <button class="nb" onclick="switchTab('propmap')" data-tab="propmap"><span class="ni">📍</span><span class="nl">Property Map</span></button>
    <button class="nb" onclick="switchTab('crew')" data-tab="crew"><span class="ni">👷</span><span class="nl">Crew</span></button>
    <button class="nb" onclick="switchTab('inventory')" data-tab="inventory"><span class="ni">📦</span><span class="nl">Inventory</span></button>
    <button class="nb" onclick="switchTab('sprays')" data-tab="sprays"><span class="ni">🌿</span><span class="nl">Fertilizing & Spraying</span></button>
    <button class="nb" onclick="switchTab('equipment')" data-tab="equipment"><span class="ni">🔧</span><span class="nl">Equipment</span></button>
    <button class="nb" onclick="switchTab('reports')" data-tab="reports"><span class="ni">📊</span><span class="nl">Reports</span></button>
    <button class="nb" onclick="switchTab('jobcost')" data-tab="jobcost"><span class="ni">🧮</span><span class="nl">Job costing</span></button>
    <button class="nb" onclick="switchTab('workorders')" data-tab="workorders"><span class="ni">📋</span><span class="nl">Work Orders</span></button>
    <button class="nb" onclick="switchTab('projects')" data-tab="projects"><span class="ni"><i class="ti ti-camera"></i></span><span class="nl">Projects</span></button>
    <button class="nb" onclick="switchTab('sales')" data-tab="sales"><span class="ni"><i class="ti ti-chart-funnel"></i></span><span class="nl">Sales</span><i class="ti ti-lock bills-lock" aria-hidden="true"></i></button>
    <button class="nb" onclick="switchTab('customerrequests')" data-tab="customerrequests"><span class="ni">💬</span><span class="nl">Customer Requests</span></button>
    <button class="nb" onclick="switchTab('calls')" data-tab="calls"><span class="ni"><i class="ti ti-phone-incoming"></i></span><span class="nl">Calls</span><span class="n-badge" id="nav-calls-count" style="display:none;"></span></button>
    <button class="nb" onclick="switchTab('calendar')" data-tab="calendar"><span class="ni">🗓️</span><span class="nl">Calendar</span></button>
    <button class="nb" onclick="switchTab('attendance')" data-tab="attendance"><span class="ni">📅</span><span class="nl">Attendance</span></button>
    </div>
    <div id="nav-utils-inner">
      <button class="nb" onclick="openLoginSheet()"><span class="ni">🔒</span><span class="nl">Switch / Sign Out</span></button>
    </div>`;
}

