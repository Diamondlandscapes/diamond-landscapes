/* Diamond Landscapes — firebase-sync
   Classic script, shared globals, no build step. Loaded from index.html. */
// ─── FIREBASE REAL-TIME DATA LAYER ──────────────────────────────────────────
// Firestore live listeners. Every write goes to Firestore and is pushed to open screens.

// APP_VERSION defined above at top of script
let _db        = null;   // Firestore instance (assigned after SDK init)
let _storage   = null;   // Firebase Storage instance
let _fbReady   = false;  // true once Firebase is initialized
let _listeners = {};     // active onSnapshot unsubscribe handles
let syncOnline = true;   // kept for compatibility with existing code refs
let lastSync   = null;

// ── show/hide sync status (no-op kept for compat) ────────────────────────
function setSyncStatus(status, msg) { /* handled by Firebase SDK */ }

// ── Normalize a Firestore document snapshot into a plain object ──────────
function _docToObj(docSnap) {
  return Object.assign({ id: docSnap.id }, docSnap.data());
}

// ── Re-render whichever tab is currently visible ─────────────────────────
function _renderActiveTab() {
  // Update nav count badges
  var propCount = document.getElementById('nav-prop-count');
  if (propCount) propCount.textContent = (state.properties||[]).length || '';
  var crewCount = document.getElementById('nav-crew-count');
  if (crewCount) crewCount.textContent = (state.crew||[]).length || '';
  // Update open WO badge
  var woCount = (state.workOrders||[]).filter(function(w){return w.status==='open' && !woIsOffActiveList(w);}).length;
  document.querySelectorAll('[data-tab="workorders"] .n-badge, [data-tab="wo-crew"] .n-badge').forEach(function(el){
    el.textContent = woCount || ''; el.style.display = woCount ? '' : 'none';
  });
  if (typeof updateCallsNavBadge === 'function') updateCallsNavBadge();
  var activeScreen = document.querySelector('.screen.active');
  if (!activeScreen) return;
  var tab = activeScreen.id.replace('screen-', '');
  var renders = {
    dashboard:  renderDashboard,
    routes:     renderRoutes,
    properties: renderProperties,
    crew:       renderCrew,
    inventory:  renderInventory,
    equipment:  renderEquipment,
    field:      renderFieldView,
    workorders: renderWorkOrders,
    'wo-crew':  renderCrewWorkOrders,
    attendance: renderAttendance,
    reports:    renderReports,
    schedule:   renderSchedule,
    calendar:   renderCalendar, // so externalEvents snapshots re-render the checklist from doc.done
    calls:      renderReceptionistCalls,
    jobcost:    renderJobCost,
    bills:      renderBills,
    projects:   window.renderProjects,
    sprays:     window.renderSprays,
  };
  try { if (renders[tab]) renders[tab](); } catch(e) { console.warn('render error:', e); }
  if (tab !== 'dashboard') try { renderDashboard(); } catch(e) {}
  // The Aspen community drawer keeps its own request list. Refresh it when
  // homeowner requests arrive, without rebuilding the work-order filters.
  try {
    if (window.renderAspenRequests && document.querySelector('#wo-community-panel [data-aspen-root]')) renderAspenRequests();
  } catch (eAspenPanel) {}
}

// ── iCloud externalEvents (manager-only) ─────────────────────────────────
// Deliberately NOT in the CRITICAL/SECONDARY gsLoad lists: crew devices
// never subscribe to (or download) the owner's personal iPhone events.
// The manager calendar can mark a card done (extToggleDone: done/doneAt only)
// or move which day it shows on (movedTo/movedAt only). The synced date is
// never rewritten from here — iCloud replaces that field on each sync.
// Subscribed lazily when the manager opens Calendar; cleared+unsubscribed
// on any switch to crew/guest. Firestore rules must still enforce this —
// hiding in the UI is not access control (see PATCH-SUMMARY).
function _ensureExternalEventsListener() {
  // Phase 2 rules allow this read only for the manager allowlist email
  // (or the sync identity); PIN-only sessions will soft-fail once those
  // rules deploy — manager email sign-in above is the supported path.
  // Unlocked only after email/password on this page load, not a restored session.
  if (!window._managerSessionUnlocked) return;
  if (state.role !== 'manager' || !_db || _listeners['externalEvents']) return;
  _listenCollection('externalEvents');
}
function _clearExternalEvents() {
  try { if (_listeners['externalEvents']) { _listeners['externalEvents'](); delete _listeners['externalEvents']; } } catch(e) {}
  state.externalEvents = [];
}
// Ara receptionist calls. Same gate as externalEvents: a verified manager
// session on this page load. Crew devices never subscribe. A permission
// error (rules not published yet) is swallowed so the rest of the app
// keeps working.
function _ensureReceptionistCallsListener() {
  if (window._dlFixture) return;
  if (!window._managerSessionUnlocked) return;
  if (state.role !== 'manager' || !_db || _listeners['receptionistCalls']) return;
  var u = window._fbAuth && window._fbAuth.currentUser;
  if (!u || u.isAnonymous || !u.emailVerified) return;
  _listenCollection('receptionistCalls');
}
function _clearReceptionistCalls() {
  try { if (_listeners['receptionistCalls']) { _listeners['receptionistCalls'](); delete _listeners['receptionistCalls']; } } catch(e) {}
  state.receptionistCalls = [];
  window._callsUnreadable = false;
  window._openCallId = null;
  var sh = document.getElementById('call-sheet'); if (sh) sh.remove();
  // Drop any rendered rows so a later crew session cannot scroll a hidden screen back to caller numbers.
  var list = document.getElementById('calls-list'); if (list) list.innerHTML = '';
  var pills = document.getElementById('calls-filter-pills'); if (pills) pills.innerHTML = '';
  var dashList = document.getElementById('dash-calls-list'); if (dashList) dashList.innerHTML = '';
  var dashCard = document.getElementById('dash-calls-card'); if (dashCard) dashCard.style.display = 'none';
  var dashCount = document.getElementById('dash-calls-count'); if (dashCount) dashCount.textContent = '';
  try { updateCallsNavBadge(); } catch (e2) {}
}
// ── RATE SPLIT (Phase 3 step 2): monthlyRate lives in propertyPrivate ────
// properties/{id} must NEVER carry monthlyRate once migrated: crew devices
// download every properties doc, and Firestore rules cannot redact a field.
// propertyPrivate/{same id} = { monthlyRate, updatedAt, updatedBy } — rules
// v3: manager full, read-bot read, crewAnon/sync denied. Rates are kept ONLY
// in this in-memory map (never in state, so save()/IndexedDB never caches
// them); _mergePropertyRates() overlays them onto state.properties for
// manager screens, and _clearPropertyPrivate() strips them on role switch.
var RATE_FIELDS = ['monthlyRate'];
var _propPrivateById = {};
function _rateFor(prop) {
  if (!prop || state.role !== 'manager') return 0;
  var priv = _propPrivateById[prop.id];
  if (priv && priv.monthlyRate != null && priv.monthlyRate !== '') return parseFloat(priv.monthlyRate) || 0;
  return parseFloat(prop.monthlyRate) || 0; // dual-read fallback until migration deletes the field from properties
}
function _mergePropertyRates() {
  (state.properties || []).forEach(function(p) {
    if (state.role !== 'manager') { RATE_FIELDS.forEach(function(f) { delete p[f]; }); return; }
    var priv = _propPrivateById[p.id];
    if (priv && priv.monthlyRate != null) p.monthlyRate = priv.monthlyRate;
  });
}
function _stripRateFields(obj) { RATE_FIELDS.forEach(function(f) { delete obj[f]; }); return obj; }
function _savePropertyRate(prop) {
  if (!prop || state.role !== 'manager') return;
  var prev = _propPrivateById[prop.id] || {};
  var doc = {
    id: prop.id,
    monthlyRate: parseFloat(prop.monthlyRate) || 0,
    updatedAt: new Date().toISOString(),
    updatedBy: window._managerAuthEmail || ''
  };
  if (prev.budgetHoursPerVisit != null) doc.budgetHoursPerVisit = prev.budgetHoursPerVisit;
  if (prev.budgetCrewSize != null) doc.budgetCrewSize = prev.budgetCrewSize;
  var hEl = document.getElementById('pe-budget-hrs-' + prop.id);
  var cEl = document.getElementById('pe-budget-crew-' + prop.id);
  if (hEl) {
    var h = parseFloat(hEl.value);
    doc.budgetHoursPerVisit = h > 0 ? h : null;
  }
  if (cEl) {
    var c = parseInt(cEl.value, 10);
    doc.budgetCrewSize = c > 0 ? c : null;
  }
  _propPrivateById[prop.id] = Object.assign({}, prev, doc);
  if (window._dlFixture || !_fbReady || !_db) return;
  try {
    gsSave('propertyPrivate', doc);
  } catch(e) { console.warn('propertyPrivate save failed:', e); }
}
function _ensurePropertyPrivateListener() {
  // Manager-ONLY lazy subscription, mirroring externalEvents. Requires a
  // verified non-anonymous Firebase session (rules isManager), so the
  // startup applyRole('manager') UI default and crew/anon sessions never
  // subscribe — crew devices never download rates.
  // Also requires password sign-in on THIS page load. A user restored from
  // an older local session is signed out before unlock, and must not download rates.
  if (!window._managerSessionUnlocked) return;
  if (state.role !== 'manager' || !_db || _listeners['propertyPrivate']) return;
  var u = window._fbAuth && window._fbAuth.currentUser;
  if (!u || u.isAnonymous || !u.emailVerified) return;
  _listenCollection('propertyPrivate');
}
function _clearPropertyPrivate() {
  try { if (_listeners['propertyPrivate']) { _listeners['propertyPrivate'](); delete _listeners['propertyPrivate']; } } catch(e) {}
  _propPrivateById = {};
  state.propertyPrivate = [];
  (state.properties || []).forEach(function(p) { RATE_FIELDS.forEach(function(f) { delete p[f]; }); });
}
// ── PAY SPLIT: dailyRate lives in crewPrivate/{crewId} ───────────────────
// crew/{id} is crew-readable, so pay must never be written there (or onto
// routes / attendance). crewPrivate/{crewId} = { dailyRate, updatedAt,
// updatedBy }. Rules are not in this repo — owner must publish a v-next
// match (manager full, read-bot read, crew/anonymous/sync denied) before
// rates will persist. Until any positive rate is loaded, P&L keeps the
// old flat truck-day. Rates stay in _crewPrivateById only.
function _ensureCrewPrivateListener() {
  if (!window._managerSessionUnlocked) return; // same gate as property rates
  if (state.role !== 'manager' || !_db || _listeners['crewPrivate']) return;
  var u = window._fbAuth && window._fbAuth.currentUser;
  if (!u || u.isAnonymous || !u.emailVerified) return;
  _listenCollection('crewPrivate');
}
function _clearCrewPrivate() {
  try { if (_listeners['crewPrivate']) { _listeners['crewPrivate'](); delete _listeners['crewPrivate']; } } catch(e) {}
  _crewPrivateById = {};
  state.crewPrivate = [];
  try {
    document.querySelectorAll('[id^="ce-rate-"]').forEach(function(el) { el.value = ''; });
    var cp = document.getElementById('cp-body');
    if (cp) cp.innerHTML = '';
  } catch (e2) {}
}
function _saveCrewDailyRate(crewId, rate) {
  if (!crewId || state.role !== 'manager') return;
  var n = (typeof rate === 'number') ? rate : parseFloat(rate);
  var _prevPriv = _crewPrivateById[crewId] || {};
  if (!(n > 0)) {
    // Phone also lives on crewPrivate now: drop only the rate field.
    var _np = Object.assign({}, _prevPriv); delete _np.dailyRate;
    if (_np.phone) _crewPrivateById[crewId] = _np; else delete _crewPrivateById[crewId];
    try {
      window._fbSDK.setDoc(window._fbSDK.doc(_db, 'crewPrivate', String(crewId)), { id: crewId, dailyRate: window._fbSDK.deleteField(), updatedAt: new Date().toISOString(), updatedBy: window._managerAuthEmail || '' }, { merge: true })
        .catch(function(e) { console.warn('crewPrivate rate clear failed:', e && e.message); });
    } catch (e) {}
    return;
  }
  var doc = {
    id: crewId,
    dailyRate: n,
    updatedAt: new Date().toISOString(),
    updatedBy: window._managerAuthEmail || ''
  };
  if (_prevPriv.phone) doc.phone = _prevPriv.phone;
  _crewPrivateById[crewId] = doc;
  try { gsSave('crewPrivate', doc); }
  catch (e) { console.warn('crewPrivate save failed:', e); }
}
// One-time manager migration. No longer shown in the Properties header.
// Idempotent:
// copies monthlyRate properties→propertyPrivate, VERIFIES count+sum,
// only then deletes the field from properties. Fresh getDocs reads (not
// merged state) so source-of-truth counts are exact. Reports aggregates
// only. Safe to re-run: a second run finds 0 source fields and no-ops.
async function runRateMigration() {
  if (state.role !== 'manager') { toast('Manager access only'); return; }
  var u = window._fbAuth && window._fbAuth.currentUser;
  if (!u || u.isAnonymous || !u.emailVerified) { toast('Sign in as manager (verified email) first'); return; }
  if (!_fbReady || !_db || !window._fbSDK.getDocs) { toast('Firebase not ready — try again in a moment'); return; }
  var SDK = window._fbSDK;
  async function readAll(col) { var out = []; var snap = await SDK.getDocs(SDK.collection(_db, col)); snap.forEach(function(d) { out.push(Object.assign({ id: d.id }, d.data())); }); return out; }
  function rateStats(docs) { var n = 0, sum = 0; docs.forEach(function(d) { if (d.monthlyRate != null && d.monthlyRate !== '') { n++; sum += parseFloat(d.monthlyRate) || 0; } }); return { n: n, sum: Math.round(sum * 100) / 100 }; }
  try {
    toast('🔒 Checking rates…');
    var props = await readAll('properties');
    var src = rateStats(props);
    if (!src.n) { toast('✓ No rates left on properties — already migrated'); return; }
    if (!confirm('Move rates to private?\n\n' + src.n + ' properties have a monthly rate (total $' + src.sum.toFixed(2) + '/mo).\n\nStep 1 copies them to manager-only propertyPrivate, verifies the copy, then step 2 removes the rate from the crew-readable properties records. Crew screens do not change.')) return;
    var by = window._managerAuthEmail || u.email || '';
    for (var i = 0; i < props.length; i++) {
      var d = props[i];
      if (d.monthlyRate == null || d.monthlyRate === '') continue;
      await SDK.setDoc(SDK.doc(_db, 'propertyPrivate', String(d.id)),
        { monthlyRate: parseFloat(d.monthlyRate) || 0, updatedAt: new Date().toISOString(), updatedBy: by, migratedFrom: 'properties' }, { merge: true });
    }
    var copied = rateStats(await readAll('propertyPrivate'));
    if (copied.n < src.n || Math.abs(copied.sum - src.sum) > 0.01) {
      toast('✕ Copy verify FAILED (' + copied.n + '/' + src.n + ') — nothing deleted'); return;
    }
    if (!confirm('Copy verified: ' + copied.n + ' private rates, $' + copied.sum.toFixed(2) + '/mo.\n\nNow remove monthlyRate from all properties records? This is the step that stops crew phones downloading rates. Rollback: rates remain in propertyPrivate and can be copied back.')) return;
    for (var j = 0; j < props.length; j++) {
      var d2 = props[j];
      if (d2.monthlyRate == null || d2.monthlyRate === '') continue;
      var del = {}; del.monthlyRate = SDK.deleteField();
      await SDK.setDoc(SDK.doc(_db, 'properties', String(d2.id)), del, { merge: true });
    }
    var afterProps = rateStats(await readAll('properties'));
    var afterPriv = rateStats(await readAll('propertyPrivate'));
    if (afterProps.n !== 0 || Math.abs(afterPriv.sum - src.sum) > 0.01) { toast('✕ Post-check mismatch — STOP and check Firestore (private copy is intact)'); return; }
    _ensurePropertyPrivateListener(); _mergePropertyRates(); save();
    toast('✓ Rates private: ' + afterPriv.n + ' rates, $' + afterPriv.sum.toFixed(2) + '/mo — crew can no longer download them');
  } catch(e) { console.warn('runRateMigration failed:', e); toast('✕ Migration failed: ' + (e && e.message || e) + ' — copy step is idempotent, safe to retry'); }
}


// ── PROPERTY DIRECTORY (name + address only) ─────────────────────────────
// properties/{id} is one document, and Firestore rules cannot hide fields
// inside it. Crew phones already download that whole document for My Jobs
// (notes/gate codes, phone, email, frequency, services, checklist,
// service log, lat/lng, and community.villages unit addresses). monthlyRate
// already lives in propertyPrivate.
//
// The crew Property list does not read properties. It reads
// propertyDirectory/{same id} = { name, address } and nothing else.
// Archived properties and community-unit rows are left out. Managers
// publish the list (overwrite, not merge) when they are signed in.
// Rules are not in this repo — see firestore.propertyDirectory.rules.
// The owner publishes them. Until then the crew screen says the list
// is not available, and a denied write is not queued.
function crewPermOn(crew, key) {
  return !!(crew && (crew[key] === true || crew[key] === 'true'));
}
function loggedInCrewMember() {
  if (!state.loggedInCrewId) return null;
  return (state.crew || []).find(function(c) { return c && c.id === state.loggedInCrewId; }) || null;
}
function crewCanViewPropertyList() {
  return state.role === 'field' && crewPermOn(loggedInCrewMember(), 'canViewPropertyList');
}
function crewPropertyRows() {
  return (state.propertyDirectory || []).map(function(d) {
    if (!d || !d.id) return null;
    return { id: String(d.id), name: d.name == null ? '' : String(d.name), address: d.address == null ? '' : String(d.address) };
  }).filter(function(d) { return d && (d.name || d.address); });
}
function _directoryDocFor(p) {
  if (!p || !p.id) return null;
  if (p.archived === true || p.archived === 'true') return null;
  if (!isListedCustomer(p)) return null;
  if (!String(p.name || '').trim() && !String(p.address || '').trim()) return null;
  return {
    id: String(p.id),
    name: p.name == null ? '' : String(p.name),
    address: p.address == null ? '' : String(p.address)
  };
}
function _directoryDenied(err) {
  var code = err && err.code ? String(err.code) : '';
  var msg = err && err.message ? String(err.message) : '';
  return code === 'permission-denied' || code.indexOf('permission-denied') !== -1 || /permission/i.test(msg);
}
function _writePropertyDirectory(doc) {
  if (window._dlFixture || _directoryWriteBlocked) return Promise.resolve();
  if (!_fbReady || !_db || !window._fbSDK || !doc || !doc.id) return Promise.resolve();
  return window._fbSDK.setDoc(window._fbSDK.doc(_db, 'propertyDirectory', doc.id), {
    name: doc.name || '',
    address: doc.address || ''
  }).catch(function(err) {
    if (_directoryDenied(err)) {
      _directoryWriteBlocked = true;
      console.warn('propertyDirectory write denied — rules are not published yet');
    } else {
      console.warn('propertyDirectory write failed:', err && err.message);
    }
  });
}
function _deletePropertyDirectory(id) {
  if (window._dlFixture || _directoryWriteBlocked || !id) return Promise.resolve();
  if (!_fbReady || !_db || !window._fbSDK) return Promise.resolve();
  return window._fbSDK.deleteDoc(window._fbSDK.doc(_db, 'propertyDirectory', String(id))).catch(function(err) {
    // Already gone is fine. A missing-doc delete may still be permission-denied
    // when the rules are not published — stop, and do not queue it.
    if (_directoryDenied(err)) {
      _directoryWriteBlocked = true;
      console.warn('propertyDirectory delete denied — rules are not published yet');
    } else if (!/not.found|no entity/i.test(String(err && err.message || ''))) {
      console.warn('propertyDirectory delete failed:', err && err.message);
    }
  });
}
function _publishPropertyDirectory(prop) {
  if (state.role !== 'manager' || !window._managerSessionUnlocked) return;
  if (!prop || !prop.id) return;
  var doc = _directoryDocFor(prop);
  if (!doc) { _deletePropertyDirectory(prop.id); return; }
  _writePropertyDirectory(doc);
}
function _removePropertyDirectory(id) {
  if (state.role !== 'manager' || !window._managerSessionUnlocked) return;
  _deletePropertyDirectory(id);
}
var _directoryWriteBlocked = false;
var _directoryReconcileTimer = null;
var _directoryReconcileRunning = false;
function _scheduleDirectoryReconcile() {
  if (state.role !== 'manager' || !window._managerSessionUnlocked) return;
  if (!window._propertiesSnapReady || !window._propertyDirectoryReady) return;
  if (_directoryWriteBlocked) return;
  clearTimeout(_directoryReconcileTimer);
  _directoryReconcileTimer = setTimeout(function() { _reconcilePropertyDirectory(); }, 600);
}
async function _reconcilePropertyDirectory() {
  if (_directoryReconcileRunning || _directoryWriteBlocked) return;
  if (window._dlFixture) return;
  if (state.role !== 'manager' || !window._managerSessionUnlocked) return;
  if (!window._propertiesSnapReady || !window._propertyDirectoryReady) return;
  _directoryReconcileRunning = true;
  try {
    var want = {};
    (state.properties || []).forEach(function(p) {
      var d = _directoryDocFor(p);
      if (d) want[d.id] = d;
    });
    var have = {};
    (state.propertyDirectory || []).forEach(function(d) {
      if (d && d.id) have[String(d.id)] = d;
    });
    var ops = [];
    Object.keys(want).forEach(function(id) {
      var w = want[id];
      var h = have[id];
      var dirty = !h || h.name !== w.name || h.address !== w.address
        || (window._propertyDirectoryDirtyIds && window._propertyDirectoryDirtyIds[id]);
      if (dirty) ops.push(function() { return _writePropertyDirectory(w); });
    });
    Object.keys(have).forEach(function(id) {
      if (!want[id]) ops.push(function() { return _deletePropertyDirectory(id); });
    });
    if (!ops.length) return;
    console.log('propertyDirectory: publishing ' + ops.length + ' name/address change(s)');
    var BATCH = 20;
    for (var i = 0; i < ops.length; i += BATCH) {
      if (_directoryWriteBlocked) return;
      await Promise.all(ops.slice(i, i + BATCH).map(function(fn) { return fn(); }));
    }
  } catch (e) {
    console.warn('propertyDirectory reconcile failed:', e && e.message);
  } finally {
    _directoryReconcileRunning = false;
  }
}
function _ensurePropertyDirectoryListener() {
  if (window._dlFixture || !_db || _listeners['propertyDirectory']) return;
  var allowed = (state.role === 'manager' && window._managerSessionUnlocked)
    || crewCanViewPropertyList();
  if (!allowed) return;
  _listenCollection('propertyDirectory');
}
function _clearPropertyDirectoryListener() {
  try {
    if (_listeners['propertyDirectory']) { _listeners['propertyDirectory'](); delete _listeners['propertyDirectory']; }
  } catch (e) {}
}
function _syncPropertyDirectoryAccess() {
  var allowed = (state.role === 'manager' && window._managerSessionUnlocked)
    || crewCanViewPropertyList();
  if (allowed) {
    _ensurePropertyDirectoryListener();
    return;
  }
  _clearPropertyDirectoryListener();
  // Splash calls applyRole('manager') before email unlock. Leave the
  // name/address cache alone on that pass. A real sign-out or a crew
  // member without the permission should not keep the list on screen.
  if (!(state.role === 'manager' && !window._managerSessionUnlocked)) {
    state.propertyDirectory = [];
    window._propertyDirectoryReady = false;
    window._propertyDirectoryUnreadable = false;
  }
}

// ── Attach a real-time listener to a single Firestore collection ──────────
// When any document in the collection changes, state[name] is updated and
// the active tab re-renders automatically on every connected device.
function _listenCollection(name) {
  if (!_db) return;
  if (_listeners[name]) { _listeners[name](); delete _listeners[name]; }
  var colRef = window._fbSDK.collection(_db, name);
  // LIGHTER CREW LOAD (2026-12-14): crew phones only pull routes from the
  // last 14 days forward (today's route, this week, upcoming). Managers
  // still get every route.
  if (name === 'routes' && _isCrewSession() && !window._managerSessionUnlocked && window._fbSDK.query && window._fbSDK.where) {
    var _rs = new Date(Date.now() - 14 * 86400000);
    var _rsStr = _rs.getFullYear() + '-' + String(_rs.getMonth() + 1).padStart(2, '0') + '-' + String(_rs.getDate()).padStart(2, '0');
    colRef = window._fbSDK.query(colRef, window._fbSDK.where('date', '>=', _rsStr));
  }
  _listeners[name] = window._fbSDK.onSnapshot(colRef,
    function(snapshot) {
      var docs = [];
      snapshot.forEach(function(d) { docs.push(_docToObj(d)); });
      if (name === 'routeWeeks') {
        if (typeof _applyRouteWeekDocs === 'function') _applyRouteWeekDocs(docs);
        syncOnline = true;
        lastSync = new Date();
        save();
        _renderActiveTab();
        return;
      }
      // The crew routes query is date >= 14 days ago, which drops undated
      // templates. Keep the ones already on this phone.
      if (name === 'routes' && _isCrewSession() && !window._managerSessionUnlocked && typeof _mergeUndatedRoutes === 'function') {
        docs = _mergeUndatedRoutes(docs);
      }
      // propertyDirectory is reduced to name + address below, before save().
      // Never park the raw snapshot on state — a bad doc must not be cached.
      if (name !== 'propertyDirectory') state[name] = docs;
      syncOnline = true;
      lastSync = new Date();

      // Normalize array fields that Firestore may return as strings
      if (name === 'routes') {
        state.routes.forEach(function(r) {
          if (r) delete r.dailyRate; // PAY SPLIT: pay never lives on a route
          if (typeof r.stops === 'string') { try { r.stops = JSON.parse(r.stops); } catch(e) { r.stops = []; } }
          if (!Array.isArray(r.stops)) r.stops = [];
          r.stops.forEach(function(s) {
            if (typeof s.completedServices === 'string') { try { s.completedServices = JSON.parse(s.completedServices); } catch(e) { s.completedServices = []; } }
            if (!Array.isArray(s.completedServices)) s.completedServices = [];
          });
        });
      }
      if (name === 'propertyPrivate') {
        // RATE SPLIT: keep rates only in the manager-memory map; never in
        // state (so the save() below cannot cache them in IndexedDB).
        // Budget hours live on the same private doc and are not copied
        // onto properties, which crew phones download.
        _propPrivateById = {};
        docs.forEach(function(d) { _propPrivateById[d.id] = d; });
        state.propertyPrivate = [];
        _mergePropertyRates();
      }
      if (name === 'jobCosting') {
        _applyJobCostDocs(docs);
      }
      if (name === 'finance' || name === 'bills' || name === 'billPayments' || name === 'financeInvoices' || name === 'financeTransactions' || name === 'financeAccounts') {
        state[name] = [];
        if (typeof _applyBillsDocs === 'function') _applyBillsDocs(name, docs);
      }
      if (name === 'crewPrivate') {
        // PAY SPLIT: same rule as propertyPrivate — memory map only.
        _crewPrivateById = {};
        docs.forEach(function(d) { if (d && d.id) _crewPrivateById[d.id] = d; });
        state.crewPrivate = [];
      }
      if (name === 'properties') {
        _mergePropertyRates(); // RATE SPLIT: overlay private rates (manager) / strip field (crew) before save()+render
        state.properties.forEach(function(p) {
          if (typeof p.services === 'string')    { try { p.services    = JSON.parse(p.services);    } catch(e) { p.services    = []; } }
          if (typeof p.serviceDays === 'string') { try { p.serviceDays = JSON.parse(p.serviceDays); } catch(e) { p.serviceDays = []; } }
          if (!Array.isArray(p.services))    p.services    = [];
          if (!Array.isArray(p.serviceDays)) p.serviceDays = [];
        });
        window._propertiesSnapReady = true;
        _scheduleDirectoryReconcile();
      }
      if (name === 'propertyDirectory') {
        // Keep only name and address, even if a doc was written with more.
        // Extra keys are rewritten off the server by the manager reconcile.
        var dirtyIds = {};
        docs.forEach(function(d) {
          if (!d || !d.id) return;
          Object.keys(d).forEach(function(k) {
            if (k !== 'id' && k !== 'name' && k !== 'address') dirtyIds[String(d.id)] = true;
          });
        });
        window._propertyDirectoryDirtyIds = dirtyIds;
        state.propertyDirectory = docs.map(function(d) {
          if (!d || !d.id) return null;
          return { id: String(d.id), name: d.name == null ? '' : String(d.name), address: d.address == null ? '' : String(d.address) };
        }).filter(Boolean);
        window._propertyDirectoryReady = true;
        window._propertyDirectoryUnreadable = false;
        _scheduleDirectoryReconcile();
      }
      if (name === 'crew') {
        // PAY SPLIT: if a crew doc ever carried dailyRate, drop it locally so
        // it cannot be re-saved or cached. Server field is not rewritten here.
        state.crew.forEach(function(c) { if (c) delete c.dailyRate; });
        // Always rebuild crew nav when crew data arrives — catches initial load
        // and live changes (e.g. manager toggling canViewRoutes)
        if (state.role === 'field' && state.loggedInCrewId) {
          rebuildCrewNav(state.currentTab || 'field');
          _syncPropertyDirectoryAccess();
          if (state.currentTab === 'properties' && !crewCanViewPropertyList()) switchTab('field');
        }
      }
      if (name === 'projects') {
        state.projects = (state.projects || []).filter(Boolean).map(function(p) {
          ['contractAmount','materialsCost','otherCost','laborCost','laborCovered','notes','price','amount','rate','monthlyRate','invoice','estimate','invoiceNumber','privateNotes'].forEach(function(k){ delete p[k]; });
          return p;
        });
        window._projectsUnreadable = false;
      }
      if (name === 'projectSections') {
        (state.projectSections || []).forEach(function(s) {
          if (!s) return;
          if (!Array.isArray(s.beforePhotos)) s.beforePhotos = [];
          if (!Array.isArray(s.afterPhotos)) s.afterPhotos = [];
        });
        window._projectsUnreadable = false;
      }
      if (name === 'projectPrivate') {
        window._projectPrivateById = {};
        docs.forEach(function(d) { if (d && d.id) window._projectPrivateById[d.id] = d; });
        state.projectPrivate = [];
        window._projectPrivateUnreadable = false;
      }
      if (name === 'projectIssues') {
        window._projectIssues = docs || [];
        state.projectIssues = [];
        if (state.currentTab === 'dashboard' && typeof renderDashboard === 'function') renderDashboard();
        if (state.currentTab === 'projects' && typeof renderProjects === 'function') renderProjects();
      }
      if (name === 'workOrders') {
        // Manager-only, once per session. Reads completion dates before they
        // are rewritten into local display strings. Crew and locked sessions no-op.
        try {
          if (typeof autoArchiveCompletedWorkOrders === 'function') {
            autoArchiveCompletedWorkOrders({
              fromCache: !!(snapshot.metadata && snapshot.metadata.fromCache)
            });
          }
        } catch (eArch) { console.warn('work order auto-archive failed', eArch); }
        state.workOrders.forEach(function(w) {
          if (!w.status) w.status = 'open';
          // Normalize ISO timestamp date fields to clean display strings
          if (w.date        && /T|Z/.test(w.date))        w.date        = fmtWODate(w.date);
          if (w.createdAt   && /T|Z/.test(w.createdAt))   w.createdAt   = fmtWODate(w.createdAt);
          if (w.dateReceived&& /T|Z/.test(w.dateReceived))w.dateReceived= fmtWODate(w.dateReceived);
          if (w.dateCompleted&&/T|Z/.test(w.dateCompleted))w.dateCompleted=fmtWODate(w.dateCompleted);
          if (w.completedOn && /T|Z/.test(w.completedOn)) w.completedOn = fmtWODate(w.completedOn);
        });
      }
      if (name === 'attendance') {
        state.attendance = state.attendance.map(function(r) {
          if (r && r.date) r.date = normalizeAttDate(r.date);
          if (r) delete r.dailyRate; // PAY SPLIT: pay never lives on attendance
          return r;
        });
      }
      // Fix any flags with stuck [uploading] photo placeholders
      if (name === 'flags') {
        setTimeout(fixStuckFlagPhotos, 2000); // slight delay to ensure auth is ready
      }
      if (name === 'receptionistCalls') {
        // Ingest: mark ended no-message calls handled before any badge or queue render.
        try { autoHandleNoMessageCalls(); } catch (eAuto) { console.warn('auto-handle no-message calls failed', eAuto); }
        window._callsUnreadable = false;
        var openNote = document.getElementById('call-note');
        var editingNote = openNote && document.activeElement === openNote;
        if (!editingNote && window._openCallId && document.getElementById('call-sheet')) {
          try { openCallDetail(window._openCallId); } catch (eCall) {}
        }
      }

      // Persist to localStorage as offline cache
      save();

      // Live-update the UI
      _renderActiveTab();
    },
    function(err) {
      console.warn('Firestore listener error [' + name + ']:', err.message);
      // Rules for this collection may not be published yet. Don't take the
      // rest of the app offline, and don't surface a raw permission error.
      if (name === 'residentRequests' || name === 'residentPortalAddresses') {
        window._aspenPortalUnreadable = true;
        if (!Array.isArray(state[name])) state[name] = [];
        try { if (window.renderAspenRequests) renderAspenRequests(); } catch (eAspen) {}
        return;
      }
      if (name === 'receptionistCalls') {
        window._callsUnreadable = true;
        if (!Array.isArray(state.receptionistCalls)) state.receptionistCalls = [];
        try { updateCallsNavBadge(); } catch (e1) {}
        try { if (state.currentTab === 'calls') renderReceptionistCalls(); } catch (e2) {}
        return;
      }
      if (name === 'propertyDirectory') {
        window._propertyDirectoryUnreadable = true;
        window._propertyDirectoryReady = false;
        try { if (state.currentTab === 'properties' && state.role === 'field') renderCrewPropertyDirectory(); } catch (eDir) {}
        return;
      }
      if (name === 'jobCosting') {
        // Rules are not published until the owner approves them. Route
        // hours still calculate. Don't mark the rest of the app offline.
        window._jobCostUnreadable = true;
        try { if (state.currentTab === 'jobcost') renderJobCost(); } catch (eJc) {}
        return;
      }
      if (name === 'projects' || name === 'projectSections') {
        window._projectsUnreadable = true;
        if (!Array.isArray(state[name])) state[name] = [];
        try { if (window.renderProjects) renderProjects(); } catch (eProj) {}
        return;
      }
      if (name === 'projectPrivate') {
        window._projectPrivateUnreadable = true;
        window._projectPrivateById = {};
        state.projectPrivate = [];
        try { if (window.renderProjects && state.currentTab === 'projects') renderProjects(); } catch (ePriv) {}
        return;
      }
      if (name === 'financeTransactions' || name === 'financeAccounts') {
        window._financeImportUnreadable = true;
        try { if (state.currentTab === 'bills') renderBills(); } catch (eFin) {}
        return;
      }
      if (name === 'finance' || name === 'bills' || name === 'billPayments' || name === 'financeInvoices') {
        window._billsUnreadable = true;
        try { if (state.currentTab === 'bills') renderBills(); } catch (eBills) {}
        return;
      }
      if (name === 'routeWeeks') {
        window._routeWeeksUnreadable = true;
        if (!state.routeWeeks || Array.isArray(state.routeWeeks)) state.routeWeeks = {};
        return;
      }
      syncOnline = false;
    }
  );
}

// First Firebase auth emission on a page load, after any saved persistence
// has been read. Default: manager view is never entered from this —
// email/password on this load is the only way in (managerEmailLogin sets
// _managerSessionUnlocked). A remembered manager (opt-in) is the exception.
// Do not call anonymous sign-in on top of a user that has not been signed
// out yet (that used to replace a restored manager).
function _authStartupPlan(user) {
  var remembered = typeof _managerRemembered === 'function' && _managerRemembered();
  if (typeof _managerAuthStartupPlan === 'function') return _managerAuthStartupPlan(user, remembered);
  // 2026-12-14: a crew member's own login stays signed in on the phone (local
  // persistence) until they sign out. Any other persisted password user
  // (manager) is still dropped: manager sessions are memory-only.
  var isCrew = !!(user && user.isAnonymous !== true && _isCrewEmail(user.email));
  var nonAnon = !!(user && user.isAnonymous !== true && !isCrew);
  return {
    anonSignIn: !user,
    dropPersistedUser: nonAnon,
    keepCrew: isCrew,
    keepManager: false,
    email: nonAnon ? (user.email || '') : ''
  };
}

// Keep Firebase Auth in memory for this page only unless the manager checked
// "Remember this device". browserSessionPersistence survives reload
// (sessionStorage). browserLocalPersistence survives reload and a new PWA
// open. Memory persistence means a reload has nothing to restore.
function _useInMemoryAuth(auth, authMod) {
  if (!auth || !authMod || !authMod.setPersistence || !authMod.inMemoryPersistence) {
    console.warn('Auth persistence: in-memory persistence unavailable');
    return Promise.resolve();
  }
  return authMod.setPersistence(auth, authMod.inMemoryPersistence).catch(function(ePers) {
    console.warn('Auth persistence:', ePers && ePers.message);
  });
}

// ── Initialize Firebase and start all real-time listeners ─────────────────
function gsLoad() {
  if (window._dlFixture) {
    if (!window._gsLoadPromise) window._gsLoadPromise = Promise.resolve(false);
    return window._gsLoadPromise;
  }
  // One in-flight init. A second caller (fast manager sign-in, crew list)
  // must wait for the same auth startup instead of signing in anonymously
  // again or resolving before the persisted-manager sign-out finishes.
  if (window._gsLoadPromise) return window._gsLoadPromise;
  window._gsLoadPromise = new Promise(function(resolve) {
    if (_fbReady && _db) { syncOnline = true; resolve(true); return; }

    var BASE = 'https://www.gstatic.com/firebasejs/10.12.0/';
    Promise.all([
      import(BASE + 'firebase-app.js'),
      import(BASE + 'firebase-firestore.js'),
      import(BASE + 'firebase-storage.js'),
      import(BASE + 'firebase-auth.js'),
    ]).then(function(mods) {
      var appMod = mods[0], fsMod = mods[1], stMod = mods[2], authMod = mods[3];

      var firebaseConfig = {
        apiKey:            "AIzaSyBYcBBQ2IFVgL4Oq0Oob54ttzxuntwdY2Q",
        authDomain:        "diamond-landscapes-f676b.firebaseapp.com",
        projectId:         "diamond-landscapes-f676b",
        storageBucket:     "diamond-landscapes-f676b.firebasestorage.app",
        messagingSenderId: "795500111307",
        appId:             "1:795500111307:web:39379296ce4d91a509824e"
      };
      var useEmu = false;
      try {
        if (/[?&]emulator=1(?:&|$)/.test(location.search || '')) {
          sessionStorage.setItem('dl_emulator', '1');
          useEmu = true;
        } else if (sessionStorage.getItem('dl_emulator') === '1') useEmu = true;
      } catch (eEmu) {}
      if (useEmu) {
        firebaseConfig = {
          apiKey: 'demo-aspen',
          authDomain: 'localhost',
          projectId: 'demo-aspen',
          storageBucket: 'demo-aspen.appspot.com',
          appId: 'demo-aspen'
        };
      }

      var fbApp;
      try { fbApp = appMod.getApp(); }
      catch(e) { fbApp = appMod.initializeApp(firebaseConfig); }

      // OFFLINE MODE (2026-12-14 v94): crew phones keep a durable Firestore
      // cache in IndexedDB (multi-tab safe), so today's route opens with no
      // signal and stop marks/notes are kept on the phone until the server
      // confirms them. Manager sessions stay memory-only (nothing private is
      // written to disk): see _fsCacheMode().
      window._fsPersistent = false;
      if (_fsCacheMode() === 'persistent' && fsMod.initializeFirestore && fsMod.persistentLocalCache && fsMod.persistentMultipleTabManager) {
        try {
          _db = fsMod.initializeFirestore(fbApp, { localCache: fsMod.persistentLocalCache({ tabManager: fsMod.persistentMultipleTabManager() }) });
          window._fsPersistent = true;
        } catch (ePersist) {
          console.warn('Offline cache unavailable:', ePersist && ePersist.message);
          _db = fsMod.getFirestore(fbApp);
        }
      } else {
        _db = fsMod.getFirestore(fbApp);
      }
      _storage = stMod.getStorage(fbApp);
      // Bound Storage's own retries; the durable photo queue retries after.
      try { _storage.maxUploadRetryTime = 120000; _storage.maxOperationRetryTime = 60000; } catch (eSt) {}
      window._db = _db;
      window._storage = _storage;
      _fbReady = true;
      if (useEmu) {
        fsMod.connectFirestoreEmulator(_db, '127.0.0.1', 8080);
        stMod.connectStorageEmulator(_storage, '127.0.0.1', 9199);
      }

      // Expose SDK helpers globally so all functions below can reach them
      window._fbSDK = {
        collection:     fsMod.collection,
        doc:            fsMod.doc,
        setDoc:         fsMod.setDoc,
        getDoc:         fsMod.getDoc,
        deleteDoc:      fsMod.deleteDoc,
        getDocs:        fsMod.getDocs,
        deleteField:    fsMod.deleteField,
        onSnapshot:     fsMod.onSnapshot,
        writeBatch:     fsMod.writeBatch,
        ref:            stMod.ref,
        uploadString:   stMod.uploadString,
        getDownloadURL: stMod.getDownloadURL,
        deleteObject:   stMod.deleteObject,
        updateDoc:      fsMod.updateDoc,
        runTransaction: fsMod.runTransaction,
        uploadBytesResumable: stMod.uploadBytesResumable,
        serverTimestamp: fsMod.serverTimestamp,
        query:          fsMod.query,
        where:          fsMod.where,
        waitForPendingWrites: fsMod.waitForPendingWrites,
      };

      // Sign in anonymously — gives Firebase Auth a valid token so
      // security rules can check request.auth != null.
      // Collections start AFTER auth so all reads are authenticated.
      // currentUser is null until the first onAuthStateChanged emission.
      // Wait for that emission before anonymous sign-in: signing in
      // anonymously on a synchronous null used to replace a persisted
      // manager. A persisted manager is signed out unless this device
      // opted in to Remember this device. Otherwise persistence is
      // switched to memory so the password sign-in below is not written
      // to disk.
      var fbAuth = authMod.getAuth(fbApp);
      window._fbAuth = fbAuth; window._fbAuthMod = authMod;
      if (useEmu) {
        authMod.connectAuthEmulator(fbAuth, 'http://127.0.0.1:9099', { disableWarnings: true });
        console.log('Firebase: emulator mode (demo-aspen). Not the live project.');
      }
      window._managerSessionUnlocked = false;
      var _initialAuth = new Promise(function(resolve) {
        var _firstAuth = true;
        authMod.onAuthStateChanged(fbAuth, function(u) {
          if (_firstAuth) {
            _firstAuth = false;
            window._authStateKnown = true;
            resolve(u || null);
            return;
          }
          // Later emissions are this page (anonymous fallback, or the
          // password sign-in). Never treat them as a cold-load restore.
          if (window._managerSessionUnlocked && u && u.isAnonymous !== true && u.emailVerified) {
            window._managerAuthEmail = u.email || window._managerAuthEmail || '';
          }
        });
      });
      window._authStartupPromise = _initialAuth.then(function(restored) {
        var plan = _authStartupPlan(restored);
        var chain = Promise.resolve();
        if (plan.dropPersistedUser && authMod.signOut) {
          chain = authMod.signOut(fbAuth).catch(function(eSign) {
            console.warn('Sign-out of persisted session:', eSign && eSign.message);
          });
        }
        return chain.then(function() {
          // A password sign-in cannot have finished yet: managerEmailLogin
          // waits on this promise. Still skip if unlock raced ahead.
          if (window._managerSessionUnlocked) return;
          if (plan.keepCrew) return; // restored shared crew login: keep it (local persistence)
          if (plan.keepManager && fbAuth.currentUser) {
            if (typeof _unlockRememberedManager === 'function') _unlockRememberedManager(fbAuth.currentUser);
            else {
              window._managerSessionUnlocked = true;
              window._managerAuthEmail = fbAuth.currentUser.email || '';
            }
            if (typeof _enterRememberedManager === 'function') _enterRememberedManager();
            return;
          }
          return _useInMemoryAuth(fbAuth, authMod);
        }).then(function() {
          if (window._managerSessionUnlocked) return;
          if (plan.keepCrew && fbAuth.currentUser) return;
          if (plan.keepManager && fbAuth.currentUser) return;
          // Anonymous token is only for the version check before sign-in.
          // Crew data needs the crew login; manager data needs the manager login.
          if (!fbAuth.currentUser) return authMod.signInAnonymously(fbAuth);
        });
      });
      window._authStartupPromise
        .then(function() {
          console.log('Firebase: auth ready');
          window._authReady = true;
          if (_offlineAfterAuth()) return; // one-time reload into offline mode
          flushPendingWrites();

          // Version management: check on open, then app-update.js repeats
          // the check on foreground and every 5 minutes. A newer remote
          // version reloads when idle, or shows a prompt during a form.
          if (typeof startAppUpdateChecks === 'function') startAppUpdateChecks();
          else {
            fsMod.getDoc(fsMod.doc(_db, 'config', 'app')).then(function(snap) {
              var remoteVersion = snap.exists() ? (snap.data().version || '') : '';
              if (!_isCrewSession()) fsMod.setDoc(fsMod.doc(_db, 'config', 'app'), { version: APP_VERSION }, { merge: true }).catch(function(){});
              if (remoteVersion && remoteVersion !== APP_VERSION) {
                if (isVersionNewer(remoteVersion, APP_VERSION)) {
                  console.log('Newer app version on server:', remoteVersion, '— reloading');
                  if ('caches' in window) {
                    caches.keys().then(function(keys) {
                      return Promise.all(keys.map(function(k) { return caches.delete(k); }));
                    }).finally(function() { location.reload(true); });
                  } else {
                    location.reload(true);
                  }
                }
              }
            }).catch(function() {
              if (!_isCrewSession()) fsMod.setDoc(fsMod.doc(_db, 'config', 'app'), { version: APP_VERSION }, { merge: true }).catch(function(){});
            });
          }

          // Flush any writes that were queued before auth was ready
          if (window._authQueue && window._authQueue.length) {
            var q = window._authQueue.slice();
            window._authQueue = [];
            q.forEach(function(item) { gsSave(item.table, item.record, 0); });
          }

          // Start live listeners — critical first, then defer secondary
          var CRITICAL = ['crew','routes','flags'];
          var SECONDARY = ['properties','workOrders','inventory','equipment','attendance','customerRequests','propEvents','wetChecks','treatments','projects','projectSections','routeWeeks'];
          if (_hasDataSession()) CRITICAL.forEach(function(name) { _listenCollection(name); });
          // Private rate/pay listeners start from managerEmailLogin after
          // password sign-in, or from a remembered manager restore.
          if (window._managerSessionUnlocked && typeof _ensurePropertyPrivateListener === 'function') _ensurePropertyPrivateListener();
          if (window._managerSessionUnlocked && typeof _ensureCrewPrivateListener === 'function') _ensureCrewPrivateListener();
          if (window._managerSessionUnlocked && typeof _ensureJobCostListener === 'function') _ensureJobCostListener();
          if (window._managerSessionUnlocked && typeof _ensureBillsListener === 'function') _ensureBillsListener();
          if (window._managerSessionUnlocked && typeof _ensureProjectPrivateListener === 'function') _ensureProjectPrivateListener();
          // Defer secondary collections by 800ms so UI loads fast
          setTimeout(function() {
            if (_hasDataSession()) SECONDARY.forEach(function(name) { _listenCollection(name); });
          }, 800);
          syncOnline = true;
          lastSync   = new Date();
          resolve(true);
        })
        .catch(function(err) {
          console.warn('Firebase anon auth failed:', err.message);
          window._authReady = true;
          if (_offlineAfterAuth()) return;
          var CRITICAL = ['crew','routes','flags'];
          var SECONDARY = ['properties','workOrders','inventory','equipment','attendance','customerRequests','propEvents','wetChecks','treatments','projects','projectSections','routeWeeks'];
          if (_hasDataSession()) CRITICAL.forEach(function(name) { _listenCollection(name); });
          setTimeout(function() {
            if (_hasDataSession()) SECONDARY.forEach(function(name) { _listenCollection(name); });
          }, 800);
          syncOnline = true;
          lastSync   = new Date();
          resolve(true);
        });

    }).catch(function(err) {
      console.error('Firebase init failed:', err);
      syncOnline = false;
      window._gsLoadPromise = null; // allow a later retry if the SDK failed to load
      resolve(false);
    });
  });
  return window._gsLoadPromise;
}

// ── Write one record to Firestore ─────────────────────────────────────────
// ── Durable sync queue ──────────────────────────────────────────────────
// gsSave retries a failed write a few times, but if the device is offline
// (or the tab closes) longer than that, the write used to just be dropped —
// the local screen looked updated, but Firestore, and every other device,
// never actually got it. This queues anything that exhausts its retries and
// tries again once we're back online or the app reloads, so no write is
// ever silently lost. Handles both saves and deletes — a failed delete is
// just as invisible as a failed save: the local screen already removed the
// item, so there's no sign anything went wrong, but the record survives on
// the server and every other device keeps seeing it.
function queuePendingWrite(table, record) {
  if (table === 'crewPrivate' || table === 'jobCosting' || table === 'projectPrivate' || (typeof _billsPrivateTable === 'function' && _billsPrivateTable(table))) {
    // Pay, job costing, and bills stay in manager memory. Never land the
    // payload in localStorage, where a shared crew phone could keep it.
    console.warn(table + ' is kept in memory only — not queued to localStorage');
    return;
  }
  try {
    var queue = JSON.parse(localStorage.getItem('dl_pending_writes') || '[]');
    queue = queue.filter(function(q) { return !(q.table === table && q.id === record.id); }); // dedupe, keep latest
    var _qrec = record; if (table === 'properties') { _qrec = _stripRateFields(Object.assign({}, record)); } // RATE SPLIT: never queue a rate to localStorage
    if (table === 'crew' || table === 'routes' || table === 'attendance') {
      _qrec = Object.assign({}, _qrec);
      delete _qrec.dailyRate;
      if (table === 'crew') { delete _qrec.pin; delete _qrec.phone; }
    }
    queue.push({ op: 'set', table: table, id: record.id, record: _qrec, queuedAt: new Date().toISOString() });
    localStorage.setItem('dl_pending_writes', JSON.stringify(queue));
  } catch(e) { console.warn('Could not queue pending write:', e); }
}

function queuePendingDelete(table, id) {
  try {
    var queue = JSON.parse(localStorage.getItem('dl_pending_writes') || '[]');
    queue = queue.filter(function(q) { return !(q.table === table && q.id === id); }); // dedupe — a queued delete supersedes any queued save for the same doc
    queue.push({ op: 'delete', table: table, id: id, queuedAt: new Date().toISOString() });
    localStorage.setItem('dl_pending_writes', JSON.stringify(queue));
  } catch(e) { console.warn('Could not queue pending delete:', e); }
}

function flushPendingWrites() {
  var queue;
  try { queue = JSON.parse(localStorage.getItem('dl_pending_writes') || '[]'); } catch(e) { return; }
  if (!queue.length) return;
  if (!_fbReady || !_db || !window._authReady) return; // try again next trigger
  console.log('Flushing ' + queue.length + ' pending write(s)...');
  localStorage.setItem('dl_pending_writes', '[]'); // clear optimistically; re-queued below on failure
  queue.forEach(function(item) {
    if (item.op === 'delete') gsDelete(item.table, item.id);
    else gsSave(item.table, item.record);
  });
}

function gsSave(table, record, _attempt) {
  if (window._dlFixture) return;
  if (!_fbReady || !_db) {
    setTimeout(function() { gsSave(table, record, (_attempt||0)+1); }, 2000);
    return;
  }
  // If auth hasn't completed yet, queue the write — avoids permission denied
  if (!window._authReady) {
    if (!window._authQueue) window._authQueue = [];
    // Deduplicate by id — keep latest version only
    window._authQueue = window._authQueue.filter(function(i) {
      return !(i.table === table && i.record && i.record.id === record.id);
    });
    window._authQueue.push({ table: table, record: record });
    console.log('gsSave queued (auth pending):', table, record.id);
    return;
  }
  if (!record || !record.id) { console.warn('gsSave: missing id', table); return; }

  // Never store raw base64 in Firestore — photos go to Firebase Storage
  var toSave = Object.assign({}, record);
  if (table === 'properties') _stripRateFields(toSave); // RATE SPLIT: crew completion + every whole-record write-back must never (re)write monthlyRate to properties; manager rates go via _savePropertyRate()
  if (table === 'properties') { delete toSave.budgetHoursPerVisit; delete toSave.budgetCrewSize; delete toSave.managerNotes; } // private fields stay on propertyPrivate only
  if (table === 'properties') _publishPropertyDirectory(toSave); // name + address projection; no-op unless a manager is signed in
  if (table === 'receptionistCalls') delete toSave.id; // doc id is the CallSid; do not store a separate id field
  if (table === 'crew' || table === 'routes' || table === 'attendance') delete toSave.dailyRate; // PAY SPLIT: pay is crewPrivate-only
  if (table === 'crew') { delete toSave.pin; delete toSave.phone; } // PIN -> crewPins, phone -> crewPrivate (2026-12-14)
  if ((table === 'routeWeeks' || table === 'routes') && Array.isArray(toSave.stops)) {
    toSave.stops = toSave.stops.map(function(s) {
      if (!s) return s;
      var c = Object.assign({}, s);
      if (typeof StopYardPhotos !== 'undefined' && StopYardPhotos.sanitizeStopPhotos) StopYardPhotos.sanitizeStopPhotos(c);
      else {
        if (c.completedPhoto && String(c.completedPhoto).indexOf('data:') === 0) c.completedPhoto = '';
        if (c.completedPhotoFront && String(c.completedPhotoFront).indexOf('data:') === 0) c.completedPhotoFront = '';
        if (c.completedPhotoBack && String(c.completedPhotoBack).indexOf('data:') === 0) c.completedPhotoBack = '';
      }
      if (c.photo && String(c.photo).indexOf('data:') === 0) c.photo = '';
      return c;
    });
  }
  if (table === 'properties' && Array.isArray(toSave.serviceLog)) {
    toSave.serviceLog = toSave.serviceLog.map(function(entry) {
      if (!entry) return entry;
      var e = Object.assign({}, entry);
      if (typeof StopYardPhotos !== 'undefined' && StopYardPhotos.sanitizeLogPhotos) StopYardPhotos.sanitizeLogPhotos(e);
      else {
        if (e.photo && String(e.photo).indexOf('data:') === 0) e.photo = '';
        if (e.photoFront && String(e.photoFront).indexOf('data:') === 0) e.photoFront = '';
        if (e.photoBack && String(e.photoBack).indexOf('data:') === 0) e.photoBack = '';
      }
      return e;
    });
  }
  if (table === 'projects' || table === 'projectSections') {
    delete toSave.id;
    ['contractAmount','materialsCost','otherCost','laborCost','laborCovered','notes','price','amount','rate','monthlyRate','invoice','estimate','invoiceNumber','privateNotes'].forEach(function(k){ delete toSave[k]; });
  }
  if (table === 'projectPrivate') delete toSave.id;
  if (toSave.completedPhoto && toSave.completedPhoto.startsWith('data:')) toSave.completedPhoto = '';
  if (table === 'workOrders' && Array.isArray(toSave.referencePhotos) && typeof WORefPhotos !== 'undefined' && WORefPhotos.sanitizeForSave) {
    toSave.referencePhotos = WORefPhotos.sanitizeForSave(toSave.referencePhotos);
  }
  // Crew rules only allow completion fields. Sending referencePhotos (added
  // 2026-12-30) or other manager fields makes the whole completion write fail,
  // so the work order on the server stays unchanged.
  if (table === 'workOrders' && typeof isCrewWorkOrderWriter === 'function' && isCrewWorkOrderWriter()
      && typeof crewWorkOrderPatch === 'function') {
    toSave = crewWorkOrderPatch(toSave);
    if (toSave.completedPhoto && String(toSave.completedPhoto).indexOf('data:') === 0) toSave.completedPhoto = '';
  }
  if (toSave.photo          && toSave.photo.startsWith('data:'))          toSave.photo          = '';
  if (toSave.resolvePhoto   && toSave.resolvePhoto.startsWith('data:'))   toSave.resolvePhoto   = '';
  if (Array.isArray(toSave.resolvePhotos)) {
    toSave.resolvePhotos = toSave.resolvePhotos.map(function(p) {
      return (p && String(p).startsWith('data:')) ? '' : p;
    });
  }

  // Sanitize undefined values — Firestore rejects them
  var safe = JSON.parse(JSON.stringify(toSave, function(k,v) { return v === undefined ? null : v; }));

  var replaceDoc = (typeof _billsPrivateTable === 'function' && _billsPrivateTable(table));
  var _svKey = table + '/' + record.id;
  _svBegin(_svKey);
  var _svTok = _fsUnsyncedAdd(_svKey, table, record.id, safe, !replaceDoc);
  window._fbSDK.setDoc(window._fbSDK.doc(_db, table, String(record.id)), safe, { merge: !replaceDoc })
    .then(function() { syncOnline = true; _fsUnsyncedDone(_svKey, _svTok); _svOk(_svKey); })
    .catch(function(err) {
      _svFail(_svKey, (_attempt||0) >= 3, err && err.code === 'permission-denied');
      console.warn('gsSave failed [' + table + ']:', err.message);
      syncOnline = false;
      if (table === 'workOrders' && err && err.code === 'permission-denied'
          && typeof showCrewWoError === 'function'
          && typeof isCrewWorkOrderWriter === 'function' && isCrewWorkOrderWriter()) {
        showCrewWoError(
          'This work order did not save. The office copy was not updated.',
          'Esta orden no se guardó. La copia de la oficina no se actualizó.'
        );
      }
      if ((_attempt||0) < 3) {
        setTimeout(function() { gsSave(table, record, (_attempt||0)+1); },
          Math.pow(2, (_attempt||0)+1) * 1000);
      } else if (typeof _financeImportTable === 'function' && _financeImportTable(table)) {
        window._financeImportUnreadable = true;
        console.warn('gsSave: ' + table + ' was not saved. Transaction rules are not published. Nothing was stored on this phone.', record.id);
      } else if (table === 'routeWeeks' && err && err.code === 'permission-denied') {
        window._routeWeeksUnreadable = true;
        console.warn('gsSave: routeWeeks rules are not published. The completion is on the route. Publish the routeWeeks rules to share the week list.', record.id);
      } else if (table === 'crewPrivate' || table === 'jobCosting' || table === 'projectPrivate' || (typeof _billsPrivateTable === 'function' && _billsPrivateTable(table))) {
        if (table === 'jobCosting') window._jobCostUnreadable = true;
        if (table === 'projectPrivate') window._projectPrivateUnreadable = true;
        if (typeof _billsPrivateTable === 'function' && _billsPrivateTable(table)) window._billsUnreadable = true;
        console.warn('gsSave: ' + table + ' write failed and was not stored locally. Publish the manager rules, then save again.', record.id);
      } else {
        // Exhausted retries — don't lose this write, queue it durably instead
        console.warn('gsSave: exhausted retries, queuing for later [' + table + ']:', record.id);
        queuePendingWrite(table, record);
        if (table === 'workOrders' && typeof showCrewWoError === 'function'
            && typeof isCrewWorkOrderWriter === 'function' && isCrewWorkOrderWriter()) {
          showCrewWoError(
            'This work order did not save. Check signal and try again.',
            'Esta orden no se guardó. Revise la señal e intente de nuevo.'
          );
        }
      }
    });
}

// Retry queued writes whenever we come back online, and once shortly after
// the app finishes loading (covers "was offline the whole session" case).
window.addEventListener('online', flushPendingWrites);
window.addEventListener('online', function(){ setTimeout(retryPendingPhotos, 2000); });
setTimeout(flushPendingWrites, 5000);

// ── Delete one record from Firestore ──────────────────────────────────────
function gsDelete(table, id, _attempt) {
  if (window._dlFixture) return;
  if (!_fbReady || !_db) {
    setTimeout(function() { gsDelete(table, id, (_attempt||0)+1); }, 2000);
    return;
  }
  if (table === 'properties') _removePropertyDirectory(id);
  window._fbSDK.deleteDoc(window._fbSDK.doc(_db, table, String(id)))
    .catch(function(err) {
      console.warn('gsDelete failed [' + table + ']:', err.message);
      if ((_attempt||0) < 3) {
        setTimeout(function() { gsDelete(table, id, (_attempt||0)+1); },
          Math.pow(2, (_attempt||0)+1) * 1000);
      } else if (table === 'crewPrivate' || table === 'jobCosting' || table === 'projectPrivate' || (typeof _billsPrivateTable === 'function' && _billsPrivateTable(table))) {
        console.warn('gsDelete: ' + table + ' was not stored locally. Publish the manager rules, then delete again.', id);
      } else {
        // Exhausted retries — don't let this delete silently vanish. The
        // local screen already shows it as gone (no visible error), but
        // without this the record would survive on the server forever and
        // every other device would keep seeing it.
        console.warn('gsDelete: exhausted retries, queuing for later [' + table + ']:', id);
        queuePendingDelete(table, id);
      }
    });
}

// ── Bulk-write an array of records in Firestore batches ───────────────────
async function gsPushAll(table, records) {
  if (window._dlFixture) return;
  if (!_fbReady || !_db) { console.warn('gsPushAll: Firebase not ready'); return; }
  var BATCH_SIZE = 400;
  try {
    for (var i = 0; i < records.length; i += BATCH_SIZE) {
      var batch = window._fbSDK.writeBatch(_db);
      records.slice(i, i + BATCH_SIZE).forEach(function(r) {
        if (!r || !r.id) return;
        var safe = JSON.parse(JSON.stringify(r, function(k,v) { return v === undefined ? null : v; }));
        if (table === 'properties') _stripRateFields(safe); // RATE SPLIT (import/bulk)
        if (table === 'crew' || table === 'routes' || table === 'attendance') delete safe.dailyRate; // PAY SPLIT
        if (table === 'crew') { if (safe.phone && state.role === 'manager') _setCrewPhone(safe.id, safe.phone); delete safe.pin; delete safe.phone; }
        batch.set(window._fbSDK.doc(_db, table, String(r.id)), safe);
      });
      await batch.commit();
      if (i + BATCH_SIZE < records.length) await new Promise(function(r) { setTimeout(r, 200); });
    }
    syncOnline = true;
  } catch(err) {
    console.warn('gsPushAll failed:', err.message);
    syncOnline = false;
  }
}

// ── saveAndSync and deleteAndSync ─────────────────────────────────────────
function saveAndSync(table, record) { save(); gsSave(table, record); }
function deleteAndSync(table, id)   { save(); gsDelete(table, id); }

// ── startAutoSync — no-op: listeners handle everything ───────────────────
function startAutoSync() { /* real-time listeners replace polling */ }

// ── Firebase Storage photo upload ─────────────────────────────────────────
// Uploads a base64/dataURL photo and returns a permanent HTTPS download URL.
// Path format: e.g. 'workOrders/wo_123_photo.jpg' or 'flags/flag_456_photo.jpg'
// ── Durable photo retry queue ───────────────────────────────────────────
// A photo that fails to upload (weak cell signal in the field, the 15-second
// stop-completion timeout, a transient Storage error) used to be dropped for
// good: the flag/stop was saved WITHOUT the photo and the picture was lost.
// Now the photo is kept in IndexedDB and retried on its own — on app start,
// when the phone comes back online, and every minute while any are pending —
// and attached to the right record as soon as an upload succeeds.
var PENDING_PHOTO_KEY = 'pending_photos_v1';
var _ppRunning = false;
var _ppChain = Promise.resolve();
function _ppLoad() { return idbGet(PENDING_PHOTO_KEY).then(function(v){ return Array.isArray(v) ? v : []; }).catch(function(){ return []; }); }
function _ppSave(list) { return idbSet(PENDING_PHOTO_KEY, list).catch(function(e){ console.warn('pending photo save failed', e); }); }

function queuePendingPhoto(entry) {
  entry.key = entry.key || uid();
  // Two yard photos can fail together. Queue writes one after another so the
  // second save cannot drop the first photo from IndexedDB.
  var run = _ppChain.then(function() { return _ppLoad(); }).then(function(list) {
    // A work order has one photo. A newer failed upload replaces the older retry
    // so the queue cannot put the previous picture back later.
    if (entry.kind === 'wo' && entry.recordId) {
      list = list.filter(function(e) { return !(e.kind === 'wo' && e.recordId === entry.recordId); });
    }
    if (entry.kind === 'woRef' && entry.path) {
      list = list.filter(function(e) { return !(e.kind === 'woRef' && e.path === entry.path); });
    }
    if (entry.kind === 'stop' && entry.recordId && entry.propId) {
      var stopField = entry.field || 'completedPhoto';
      list = list.filter(function(e) {
        return !(e.kind === 'stop' && e.recordId === entry.recordId && e.propId === entry.propId && (e.field || 'completedPhoto') === stopField);
      });
    }
    list.push(entry);
    return _ppSave(list);
  }).then(function() {
    toast((typeof LangDisplay !== 'undefined' && LangDisplay.uiMsg) ? LangDisplay.uiMsg('📷 Photo saved on this phone, will upload', '📷 Foto guardada, se subirá') : '📷 Photo saved on this phone, will upload');
    setTimeout(retryPendingPhotos, 20000);
  });
  _ppChain = run.catch(function() {});
  return run;
}

function _ppApply(e, url) {
  if (e.kind === 'flag') {
    var f = (state.flags || []).find(function(x){ return x.id === e.recordId; });
    if (f) {
      if (e.field === 'resolvePhotos' && e.index != null) {
        if (!Array.isArray(f.resolvePhotos)) f.resolvePhotos = [];
        f.resolvePhotos[e.index] = url;
        if (Number(e.index) === 0) f.resolvePhoto = url;
      } else {
        f[e.field] = url;
      }
      saveAndSync('flags', f);
    }
  } else if (e.kind === 'stop') {
    var r = (state.routes || []).find(function(x){ return x.id === e.recordId; });
    var touched = false;
    var photoField = e.field || 'completedPhoto';
    if (r) {
      var s1 = (r.stops || []).find(function(x){ return x.propId === e.propId; });
      if (s1) {
        if (typeof StopYardPhotos !== 'undefined' && StopYardPhotos.applyUploadedStopPhoto) StopYardPhotos.applyUploadedStopPhoto(s1, photoField, url);
        else s1.completedPhoto = url;
        touched = true;
      }
      var inst = e.weekKey && state.routeWeeks && state.routeWeeks[e.weekKey];
      var s2 = inst ? (inst.stops || []).find(function(x){ return x.propId === e.propId; }) : null;
      if (s2) {
        if (typeof StopYardPhotos !== 'undefined' && StopYardPhotos.applyUploadedStopPhoto) StopYardPhotos.applyUploadedStopPhoto(s2, photoField, url);
        else s2.completedPhoto = url;
        touched = true;
        if (typeof persistWeekInstance === 'function') persistWeekInstance(inst);
      }
      if (touched) saveAndSync('routes', r);
    }
    var p = (state.properties || []).find(function(x){ return x.id === e.propId; });
    var le = p && (p.serviceLog || []).find(function(x){ return x.id === e.logEntryId; });
    if (le) {
      if (typeof StopYardPhotos !== 'undefined' && StopYardPhotos.applyUploadedLogPhoto) StopYardPhotos.applyUploadedLogPhoto(le, photoField, url);
      else le.photo = url;
      saveAndSync('properties', p);
    }
  } else if (e.kind === 'wo') {
    var wo = (state.workOrders || []).find(function(x) { return x.id === e.recordId; });
    if (!wo) return;
    // Ignore a retry that a newer photo on this device already superseded.
    if (e.gen && _woPhotoGen[wo.id] && _woPhotoGen[wo.id] !== e.gen) return;
    wo.completedPhoto = url;
    try {
      var ph = JSON.parse(localStorage.getItem('dlphotos') || '{}');
      ph[wo.id] = url;
      localStorage.setItem('dlphotos', JSON.stringify(ph));
    } catch (err) {}
    saveAndSync('workOrders', wo);
    if (document.getElementById('wo-detail-sheet')) refreshWODetailPhoto(wo.id);
  } else if (e.kind === 'woRef' && typeof applyUploadedWORefPhoto === 'function') {
    applyUploadedWORefPhoto(e.recordId, e.path, url);
  } else if (e.kind === 'projectPhoto' && window.projectsAttachUploadedPhoto) {
    window.projectsAttachUploadedPhoto(e, url);
  }
}

// Bumps each time a work-order photo upload starts, so an older upload that
// finishes late cannot overwrite the picture the user picked after it.
var _woPhotoGen = {};
function bumpWOPhotoGen(woId) {
  _woPhotoGen[woId] = (_woPhotoGen[woId] || 0) + 1;
  return _woPhotoGen[woId];
}

function retryPendingPhotos() {
  if (_ppRunning) return Promise.resolve();
  _ppRunning = true;
  return _ppLoad().then(function(list) {
    if (!list.length) return;
    var remaining = [];
    var started = {};
    var uploadedCount = 0;
    list.forEach(function(e) { if (e && e.key) started[e.key] = true; });
    return list.reduce(function(chain, e) {
      return chain.then(function() {
        return new Promise(function(resolve) {
          uploadPhotoToStorage(e.dataUrl, e.path, function(url) { uploadedCount++; _ppApply(e, url); resolve(); },
            function() { remaining.push(e); resolve(); }, true);
        });
      });
    }, Promise.resolve()).then(function() {
      // Keep anything queued while this pass was running. Saving only
      // `remaining` used to drop a photo that failed mid-retry.
      return _ppLoad().then(function(latest) {
        (latest || []).forEach(function(e) {
          if (e && e.key && !started[e.key]) remaining.push(e);
        });
        return _ppSave(remaining).then(function() {
          if (uploadedCount) toast('📷 ' + uploadedCount + ' pending photo(s) uploaded ✓');
          if (remaining.length) setTimeout(retryPendingPhotos, 60000);
        });
      });
    });
  }).catch(function(e){ console.warn('retryPendingPhotos failed', e); }).then(function(){ _ppRunning = false; });
}

// Shows a red banner with the real reason a photo upload failed. Uploads used
// to fail with only a brief generic toast, so "photos not uploading" couldn't
// be diagnosed — the actual Firebase error (permissions, quota, billing,
// offline…) was only in the console. This makes it visible on the phone.
function showUploadError(msg, path) {
  window._lastUploadError = { msg: msg, path: path, at: new Date().toISOString() };
  var old = document.getElementById('upload-err-banner'); if (old) old.remove();
  var b = document.createElement('div');
  b.id = 'upload-err-banner';
  b.style.cssText = 'position:fixed;left:12px;right:12px;top:calc(12px + env(safe-area-inset-top));z-index:9999;background:#7f1d1d;color:#fff;border:1px solid #f87171;border-radius:12px;padding:12px 14px;font-size:13px;line-height:1.4;box-shadow:0 6px 24px rgba(0,0,0,.5);';
  var title = (typeof crewPhotoMsg === 'function')
    ? crewPhotoMsg('Photo did not upload', 'La foto no se subió')
    : t('Photo did not upload');
  var dismiss = (typeof crewPhotoMsg === 'function')
    ? crewPhotoMsg('Tap to dismiss', 'Toque para cerrar')
    : t('Tap to dismiss');
  b.innerHTML = '<div style="font-weight:800;margin-bottom:4px;">⚠️ ' + title + '</div><div style="opacity:.95;word-break:break-word;">' + String(msg || ((typeof LangDisplay !== 'undefined' && LangDisplay.uiMsg) ? LangDisplay.uiMsg('Unknown error', 'Error desconocido') : 'Unknown error')).replace(/</g,'&lt;') + '</div><div style="opacity:.7;font-size:11px;margin-top:4px;">' + dismiss + '</div>';
  b.onclick = function() { b.remove(); };
  document.body.appendChild(b);
  setTimeout(function() { if (b.parentNode) b.remove(); }, 15000);
}

function uploadPhotoToStorage(base64Data, storagePath, onSuccess, onError, quiet) {
  if (window._dlFixture) { if (onError) onError('fixture'); return; }
  if (!_fbReady || !_storage) {
    // Fallback: keep photo local if storage not ready
    if (!quiet) showUploadError((typeof LangDisplay !== 'undefined' && LangDisplay.uiMsg) ? LangDisplay.uiMsg('Firebase Storage not ready (still connecting, or offline). Try again in a moment.', 'El almacenamiento no está listo. Intente de nuevo en un momento.') : 'Firebase Storage not ready (still connecting, or offline). Try again in a moment.', storagePath);
    onError('Firebase Storage not ready');
    return;
  }
  // Wait for auth before uploading — Storage rules require request.auth != null
  if (!window._authReady) {
    setTimeout(function() {
      uploadPhotoToStorage(base64Data, storagePath, onSuccess, onError, quiet);
    }, 1000);
    return;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    // Offline: don't start an upload that hangs; caller queues it in IndexedDB.
    onError('offline');
    return;
  }
  var storageRef = window._fbSDK.ref(_storage, storagePath);
  var _svKey = 'photo/' + storagePath;
  _svBegin(_svKey);
  window._fbSDK.uploadString(storageRef, base64Data, 'data_url')
    .then(function(snapshot) { return window._fbSDK.getDownloadURL(snapshot.ref); })
    .then(function(url) { _svOk(_svKey); onSuccess(url); })
    .catch(function(err) {
      _svFail(_svKey, true, false);
      console.error('Storage upload failed:', err.message);
      if (!quiet) showUploadError((err && err.code ? err.code + ' — ' : '') + (err && err.message ? err.message : err), storagePath);
      onError(err.message);
    });
}

// ── Delete a photo from Firebase Storage by its full URL ─────────────────
// Safe to call even if the URL is empty or not a Storage URL
function deleteStoragePhoto(url) {
  if (!url || !url.includes('firebasestorage.googleapis.com')) return;
  if (!_fbReady || !_storage) return;
  try {
    // Extract the storage path from the URL
    // URL format: https://firebasestorage.googleapis.com/v0/b/{bucket}/o/{encoded-path}?...
    var match = url.match(/\/o\/([^?]+)/);
    if (!match) return;
    var path = decodeURIComponent(match[1]);
    var storageRef = window._fbSDK.ref(_storage, path);
    window._fbSDK.deleteObject(storageRef)
      .then(function() { console.log('Storage photo deleted:', path); })
      .catch(function(err) { console.warn('Storage delete failed (may already be gone):', err.message); });
  } catch(e) {
    console.warn('deleteStoragePhoto error:', e.message);
  }
}
function _flushPendingSaves() {}


