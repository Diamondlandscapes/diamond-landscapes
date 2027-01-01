// Manager "Remember this device" (opt-in). Classic script, shared globals.
// Default stays the old behavior: manager Auth is memory-only and a reload
// returns to the splash. Checking the box stores the Firebase session on
// this device until Sign out. Manager Firestore data stays memory-only.
// node scripts/manager-session.test.mjs
(function (root) {
  'use strict';

  var REMEMBER_KEY = 'dl_mgr_remember';
  var PENDING_KEY = 'dl_mgr_remember_pending';

  function _isCrewEmailSafe(email) {
    if (typeof root._isCrewEmail === 'function') return root._isCrewEmail(email);
    email = String(email || '').toLowerCase();
    return /^[a-z]+@crew\.diamondlandscapes\.app$/.test(email);
  }

  function _managerRemembered() {
    try { return localStorage.getItem(REMEMBER_KEY) === '1'; } catch (e) { return false; }
  }

  function _setManagerRemembered(on) {
    try {
      if (on) localStorage.setItem(REMEMBER_KEY, '1');
      else localStorage.removeItem(REMEMBER_KEY);
    } catch (e) {}
  }

  function _stashManagerRememberChoice(on) {
    try { sessionStorage.setItem(PENDING_KEY, on ? '1' : '0'); } catch (e) {}
  }

  function _restoreManagerRememberChoice() {
    var pending = null;
    try { pending = sessionStorage.getItem(PENDING_KEY); } catch (e) { pending = null; }
    if (pending !== '0' && pending !== '1') return;
    try { sessionStorage.removeItem(PENDING_KEY); } catch (e2) {}
    var ids = ['ls-mgr-remember', 'mgr-remember'];
    for (var i = 0; i < ids.length; i++) {
      var el = typeof document !== 'undefined' ? document.getElementById(ids[i]) : null;
      if (el) el.checked = pending === '1';
    }
  }

  function _isManagerUser(user) {
    return !!(user && user.isAnonymous !== true && user.email && !_isCrewEmailSafe(user.email));
  }

  // Startup plan for the first Auth user on this page load.
  // Crew stays signed in. A manager is kept only when this device opted in
  // and the restored email is verified. Any other persisted manager is dropped.
  function _managerAuthStartupPlan(user, remembered) {
    var isCrew = !!(user && user.isAnonymous !== true && _isCrewEmailSafe(user.email));
    var isManager = _isManagerUser(user);
    var keepManager = !!(remembered && isManager && user.emailVerified);
    return {
      anonSignIn: !user,
      dropPersistedUser: !!(isManager && !keepManager),
      keepCrew: isCrew,
      keepManager: keepManager,
      email: isManager ? (user.email || '') : ''
    };
  }

  function _managerRememberCheckboxHtml(id) {
    return '<label style="display:flex;align-items:center;gap:8px;font-size:13px;color:#8b949e;margin:2px 0 4px;cursor:pointer;text-align:left;">'
      + '<input type="checkbox" id="' + id + '" style="-webkit-appearance:checkbox;appearance:auto;width:18px;height:18px;accent-color:#3fb950;flex-shrink:0;"/> Remember this device</label>';
  }

  function _visibleField(el) {
    return !!(el && el.offsetParent !== null);
  }

  function _managerRememberChecked() {
    if (typeof document === 'undefined') return false;
    var boxes = [
      document.getElementById('mgr-remember'),
      document.getElementById('ls-mgr-remember')
    ].filter(Boolean);
    var visible = boxes.filter(_visibleField);
    var pick = visible[0] || boxes[0];
    return !!(pick && pick.checked);
  }

  function _useManagerAuthPersistence(auth, authMod, remember) {
    if (!auth || !authMod || !authMod.setPersistence) {
      console.warn('Auth persistence: setPersistence unavailable');
      return Promise.resolve();
    }
    var mode = remember ? authMod.browserLocalPersistence : authMod.inMemoryPersistence;
    if (!mode) {
      console.warn('Auth persistence: requested mode unavailable');
      return Promise.resolve();
    }
    return authMod.setPersistence(auth, mode).catch(function (ePers) {
      console.warn('Auth persistence:', ePers && ePers.message);
    });
  }

  function _unlockRememberedManager(user) {
    root._managerSessionUnlocked = true;
    root._managerAuthEmail = (user && user.email) || root._managerAuthEmail || '';
  }

  function _startManagerPrivateListeners() {
    if (typeof _ensureExternalEventsListener === 'function') _ensureExternalEventsListener();
    if (typeof _ensureReceptionistCallsListener === 'function') _ensureReceptionistCallsListener();
    if (typeof _ensurePropertyPrivateListener === 'function') _ensurePropertyPrivateListener();
    if (typeof _ensureCrewPrivateListener === 'function') _ensureCrewPrivateListener();
    if (typeof _ensureJobCostListener === 'function') _ensureJobCostListener();
    if (typeof _ensureBillsListener === 'function') _ensureBillsListener();
    if (typeof _ensureProjectPrivateListener === 'function') _ensureProjectPrivateListener();
    if (typeof _ensureResidentPortalListener === 'function') _ensureResidentPortalListener();
    if (typeof _relistenBase === 'function') _relistenBase();
  }

  function _enterRememberedManager() {
    var tries = 0;
    (function go() {
      if (!root._appStateLoaded) {
        if (++tries < 80) { setTimeout(go, 50); return; }
      }
      if (!root._managerSessionUnlocked) return;
      if (typeof dismissLoginScreen === 'function') dismissLoginScreen('manager');
      else if (typeof applyRole === 'function') applyRole('manager');
      _startManagerPrivateListeners();
    })();
  }

  function _clearManagerRememberOnCrewLogin() {
    _setManagerRemembered(false);
  }

  async function _endManagerFirebaseSession() {
    _setManagerRemembered(false);
    root._managerSessionUnlocked = false;
    root._managerAuthEmail = '';
    try {
      if (root._fbAuthMod && root._fbAuth && root._fbAuthMod.signOut) {
        await root._fbAuthMod.signOut(root._fbAuth);
      }
    } catch (eSO) {
      console.warn('Manager sign-out:', eSO && eSO.message);
    }
    try {
      if (root._fbAuthMod && root._fbAuth && root._fbAuthMod.signInAnonymously && !root._fbAuth.currentUser) {
        await root._fbAuthMod.signInAnonymously(root._fbAuth);
      }
    } catch (eAnon) {}
  }

  var api = {
    REMEMBER_KEY: REMEMBER_KEY,
    _managerRemembered: _managerRemembered,
    _setManagerRemembered: _setManagerRemembered,
    _stashManagerRememberChoice: _stashManagerRememberChoice,
    _restoreManagerRememberChoice: _restoreManagerRememberChoice,
    _isManagerUser: _isManagerUser,
    _managerAuthStartupPlan: _managerAuthStartupPlan,
    _managerRememberCheckboxHtml: _managerRememberCheckboxHtml,
    _managerRememberChecked: _managerRememberChecked,
    _useManagerAuthPersistence: _useManagerAuthPersistence,
    _unlockRememberedManager: _unlockRememberedManager,
    _enterRememberedManager: _enterRememberedManager,
    _clearManagerRememberOnCrewLogin: _clearManagerRememberOnCrewLogin,
    _endManagerFirebaseSession: _endManagerFirebaseSession
  };

  Object.keys(api).forEach(function (k) {
    if (k === 'REMEMBER_KEY') return;
    root[k] = api[k];
  });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
