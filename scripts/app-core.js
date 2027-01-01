/* Diamond Landscapes — app-core
   Classic script, shared globals, no build step. Loaded from index.html. */
// ─── DATA ────────────────────────────────────────────────────────────────
const SERVICES = ['Mow & Edge','Blow & Clean','Mulch Refresh','Rock Refresh','Irrigation Check','Fertilize','Trim Shrubs','Weed Control','Aeration','Leaf Removal'];
// Flag category list only. "Other" stays off SERVICES so it does not appear
// on the services-performed checklist or property service assignment.
const FLAG_SERVICES = SERVICES.concat(['Other']);
function flagServiceOptions(selected) {
  return FLAG_SERVICES.map(function(s) {
    return '<option value="' + s + '"' + (s === selected ? ' selected' : '') + '>' + t(s) + '</option>';
  }).join('');
}
const DAYS_OF_WEEK = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const PRIORITIES = ['Low','Medium','High','Urgent'];
const PCOLORS = {Low:'green',Medium:'yellow',High:'orange',Urgent:'red'};

var APP_VERSION='2027-01-01-v106'; var CREW_EMAIL_DOMAIN='@crew.diamondlandscapes.app'; var _isCrewEmail=function(e){ e=String(e||'').toLowerCase(); return /^[a-z]+@crew\.diamondlandscapes\.app$/.test(e); }; var _BASE_COLLECTIONS=['crew','routes','flags','properties','workOrders','inventory','equipment','attendance','customerRequests','propEvents','wetChecks','treatments','projects','projectSections','routeWeeks']; // auto-synced to Firestore on load — bump when deploying so open clients drop cached files
(function(){try{var v=localStorage.getItem('app_version');if(v!==APP_VERSION){localStorage.setItem('app_version',APP_VERSION);if('caches' in window){caches.keys().then(function(k){return Promise.all(k.map(function(x){return caches.delete(x);}));}).then(function(){window.location.reload(true);});}else{window.location.reload(true);}}}catch(e){}})();
// Local fixtures for tests. Only localhost, and only with ?fixture=lexington,
// ?fixture=calls, ?fixture=jobcost, ?fixture=bills, ?fixture=headsup, or ?fixture=projects.
// Never set on the live GitHub Pages host, so a test cannot publish a version
// or write production Firestore.
window._dlFixture = false;
window._dlFixtureName = '';
try {
  var _dlHost = location.hostname;
  var _dlQs = new URLSearchParams(location.search);
  window._dlFixtureName = _dlQs.get('fixture') || '';
  window._dlFixture = (_dlHost === 'localhost' || _dlHost === '127.0.0.1') && (window._dlFixtureName === 'lexington' || window._dlFixtureName === 'calls' || window._dlFixtureName === 'jobcost' || window._dlFixtureName === 'bills' || window._dlFixtureName === 'headsup' || window._dlFixtureName === 'projects' || window._dlFixtureName === 'health' || window._dlFixtureName === 'healthreport' || window._dlFixtureName === 'finance' || window._dlFixtureName === 'sales' || window._dlFixtureName === 'flags' || window._dlFixtureName === 'notes' || window._dlFixtureName === 'sprays' || window._dlFixtureName === 'lang' || window._dlFixtureName === 'yardphotos');
} catch (eFix) { window._dlFixture = false; window._dlFixtureName = ''; }

// Compares two 'YYYY-MM-DD-vN' version strings correctly (numeric vN, not lexicographic —
// plain string comparison breaks once N reaches double digits, e.g. 'v9' > 'v10' as text).
function isVersionNewer(remote, local) {
  if (!remote || !local) return false;
  var rm = /^(\d{4}-\d{2}-\d{2})-v(\d+)$/.exec(remote);
  var lm = /^(\d{4}-\d{2}-\d{2})-v(\d+)$/.exec(local);
  if (!rm || !lm) return remote > local; // unexpected format — fall back to old behavior
  if (rm[1] !== lm[1]) return rm[1] > lm[1]; // different date — ISO dates sort correctly as strings
  return parseInt(rm[2], 10) > parseInt(lm[2], 10); // same date — compare vN numerically
}

let state = {
  role: 'manager',
  properties: [],
  routes: [],
  crew: [],
  inventory: [],
  flags: [],
  equipment: [],
  workOrders: [],
  attendance: [],
  customerRequests: [],
  residentRequests: [], // Aspen Ridge homeowner requests. Not cached. Crew never subscribes.
  residentPortalAddresses: [],
  propEvents: [],
  receptionistCalls: [], // Ara calls. Manager memory only — stripped from the IndexedDB cache so crew phones never keep them.
  externalEvents: [], // iCloud (manager-only; populated lazily in manager calendar). App writes are done/doneAt and the movedTo/movedAt override — never the synced date.
  propertyPrivate: [], // RATE SPLIT: always kept empty in state/cache — rates live only in _propPrivateById (manager memory)
  propertyDirectory: [], // name + address only. Crew property list reads this, never properties.
  crewPrivate: [], // PAY SPLIT: always kept empty in state/cache — daily rates live only in _crewPrivateById (manager memory)
  jobCosting: [], // site days + break-even. Manager memory only — never cached, never shown to crew.
  projects: [],
  projectSections: [],
  projectPrivate: [], // contract amount + office notes. Manager memory only — never cached, never shown to crew.
  wetChecks: [],
  treatments: [], // pest & fertilization service reports. Collection: treatments.
  sprayKits: [], // mix recipes with 3 photos. Collection: sprayKits.
  sprayPlans: [], // property spray schedules. Collection: sprayPlans.
  sprayLogs: [], // spray completion history. Collection: sprayLogs.
  healthReports: [], // monthly Fert/Pest yard reports. Collection: healthReports.
  routeWeeks: {},
  eqCategory: 'All',
  routeDay: 'Monday',
  routeDate: new Date().toISOString().slice(0,10),
  selectedProps: [],
};

// ── IndexedDB — replaces localStorage for the main state cache ──────────
// localStorage caps out around 5-10MB per browser, and a real business
// with months of properties/routes/work orders WILL hit that ceiling —
// this app already did, in production, and every save() silently failed
// until it was found and fixed. IndexedDB has no such practical limit
// (browsers grant it a large share of available disk space) and never
// blocks the main thread. Kept as a small, self-contained wrapper so
// save()/load() can swap their storage backend without every one of
// save()'s 60+ call sites needing to change at all — they still just
// call save() synchronously, exactly as before.
var IDB_NAME = 'diamondlandscapes_idb';
var IDB_STORE = 'state';
var _idbConn = null;

function idbOpen() {
  if (_idbConn) return Promise.resolve(_idbConn);
  return new Promise(function(resolve, reject) {
    try {
      var req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = function(e) {
        var db = e.target.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
      };
      req.onsuccess = function(e) { _idbConn = e.target.result; resolve(_idbConn); };
      req.onerror = function(e) { reject(e.target.error); };
    } catch(e) { reject(e); }
  });
}

function idbGet(key) {
  return idbOpen().then(function(db) {
    return new Promise(function(resolve, reject) {
      try {
        var tx = db.transaction(IDB_STORE, 'readonly');
        var req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = function() { resolve(req.result); };
        req.onerror = function() { reject(req.error); };
      } catch(e) { reject(e); }
    });
  });
}

function idbSet(key, value) {
  return idbOpen().then(function(db) {
    return new Promise(function(resolve, reject) {
      try {
        var tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(value, key);
        tx.oncomplete = function() { resolve(); };
        tx.onerror = function() { reject(tx.error); };
      } catch(e) { reject(e); }
    });
  });
}

async function load() {
  try {
    var fromIdb = await idbGet('diamondlandscapes_v1');
    if (fromIdb) {
      Object.assign(state, fromIdb);
    } else {
      // One-time migration path — an existing user's device may still have
      // the old localStorage blob from before this change. Read it once,
      // adopt it, and write it into IndexedDB so every save() from here on
      // goes there instead. Never touches localStorage again after this.
      var legacy = localStorage.getItem('diamondlandscapes_v1');
      if (legacy) {
        var parsed = JSON.parse(legacy);
        Object.assign(state, parsed);
        idbSet('diamondlandscapes_v1', parsed).catch(function(){});
      }
    }
  } catch(e) { console.warn('load() failed:', e); }
  if (!state.routeWeeks || typeof state.routeWeeks !== 'object' || Array.isArray(state.routeWeeks)) state.routeWeeks = {};
  if(!Array.isArray(state.attendance)) state.attendance=[];
  if(!Array.isArray(state.treatments)) state.treatments=[];
  if(!Array.isArray(state.sprayKits)) state.sprayKits=[];
  if(!Array.isArray(state.sprayPlans)) state.sprayPlans=[];
  if(!Array.isArray(state.sprayLogs)) state.sprayLogs=[];
  if(!Array.isArray(state.healthReports)) state.healthReports=[];
  // Calls are manager-only and must not come back from a shared-phone cache.
  state.receptionistCalls = [];
  // PAY SPLIT: a previous cache must never revive crew pay. Rates live only
  // in _crewPrivateById after a verified manager listener, never in IndexedDB.
  state.crewPrivate = [];
  state.jobCosting = [];
  state.projectPrivate = [];
  if (!Array.isArray(state.projects)) state.projects = [];
  if (!Array.isArray(state.projectSections)) state.projectSections = [];
  state.projects.forEach(function(p) {
    if (!p) return;
    ['contractAmount','materialsCost','otherCost','laborCost','laborCovered','notes','price','amount','rate','monthlyRate','invoice','estimate','invoiceNumber','privateNotes'].forEach(function(k){ delete p[k]; });
  });
  state.finance = [];
  state.bills = [];
  state.billPayments = [];
  state.financeInvoices = [];
  state.financeTransactions = [];
  state.financeAccounts = [];
  (state.properties || []).forEach(function(p) {
    if (!p) return;
    delete p.budgetHoursPerVisit;
    delete p.budgetCrewSize;
  });
  if (!Array.isArray(state.propertyDirectory)) state.propertyDirectory = [];
  state.propertyDirectory = state.propertyDirectory.map(function(d) {
    return d && d.id ? { id: String(d.id), name: d.name == null ? '' : String(d.name), address: d.address == null ? '' : String(d.address) } : null;
  }).filter(Boolean);
  ['crew','routes','attendance'].forEach(function(tbl) {
    (state[tbl] || []).forEach(function(rec) { if (rec) delete rec.dailyRate; });
  });
  try {
    var pq = JSON.parse(localStorage.getItem('dl_pending_writes') || '[]');
    if (Array.isArray(pq)) {
      var pqFiltered = pq.filter(function(item) {
        if (!item) return false;
        if (typeof _billsPrivateTable === 'function' && _billsPrivateTable(item.table)) return false;
        if (item.table !== 'crewPrivate' && item.table !== 'jobCosting' && item.table !== 'projectPrivate') return true;
        return item.op === 'delete'; // id only — never keep a queued pay or job-cost payload
      });
      if (pqFiltered.length !== pq.length) localStorage.setItem('dl_pending_writes', JSON.stringify(pqFiltered));
    }
  } catch (ePay) {}
}
// Walks an entire object tree and strips any embedded base64 image data
// (data: URLs), wherever it's nested — route stop photos, flag photos,
// checklist item photos, customer request photos, anything. This replaces
// only checking one specific field (workOrders[].completedPhoto), which
// missed every other place a photo can end up, and after months of real
// use that leftover base64 data is what silently exceeded the browser's
// localStorage quota and broke save() everywhere in the app.
function stripBase64Deep(obj) {
  if (obj == null) return obj;
  if (typeof obj === 'string') return obj.startsWith('data:') ? '[photo]' : obj;
  if (Array.isArray(obj)) { for (var i=0;i<obj.length;i++) obj[i]=stripBase64Deep(obj[i]); return obj; }
  if (typeof obj === 'object') { for (var k in obj) if (Object.prototype.hasOwnProperty.call(obj,k)) obj[k]=stripBase64Deep(obj[k]); return obj; }
  return obj;
}

function save() {
  try {
    // Save photos separately so main state stays small
    var photos = {};
    (state.workOrders||[]).forEach(function(w) {
      if (w.completedPhoto && (w.completedPhoto.startsWith('data:') || w.completedPhoto.startsWith('http'))) {
        photos[w.id] = w.completedPhoto;
      }
    });

    // Save slim state — strip ANY embedded base64 photo data anywhere in
    // the tree, not just the one field this used to check.
    var slim = stripBase64Deep(JSON.parse(JSON.stringify(state)));
    // PAY SPLIT: never persist crew pay in the IndexedDB cache, even if a
    // listener briefly assigned the collection or a crew doc still carried it.
    slim.crewPrivate = [];
    slim.jobCosting = []; // site days and break-even stay in manager memory, not the shared cache
    slim.projectPrivate = [];
    slim.projectIssues = [];
    if (Array.isArray(slim.projects)) {
      slim.projects.forEach(function(p) {
        if (!p) return;
        ['contractAmount','materialsCost','otherCost','laborCost','laborCovered','notes','price','amount','rate','monthlyRate','invoice','estimate','invoiceNumber','privateNotes'].forEach(function(k){ delete p[k]; });
      });
    }
    slim.finance = [];
    slim.bills = [];
    slim.billPayments = [];
    slim.financeInvoices = [];
    slim.financeTransactions = [];
    slim.financeAccounts = [];
    slim.receptionistCalls = []; // never cache call transcripts/numbers on device
    slim.residentRequests = []; // homeowner emails stay on the server, not in the device cache
    slim.residentPortalAddresses = [];
    (slim.properties || []).forEach(function(p) {
      if (!p) return;
      delete p.budgetHoursPerVisit;
      delete p.budgetCrewSize;
    });
    if (Array.isArray(slim.propertyDirectory)) {
      slim.propertyDirectory = slim.propertyDirectory.map(function(d) {
        return d && d.id ? { id: String(d.id), name: d.name == null ? '' : String(d.name), address: d.address == null ? '' : String(d.address) } : null;
      }).filter(Boolean);
    }
    ['crew','routes','attendance'].forEach(function(tbl) {
      (slim[tbl] || []).forEach(function(rec) { if (rec) delete rec.dailyRate; });
    });

    // Fire-and-forget — every one of save()'s 60+ call sites across the app
    // calls this synchronously and doesn't wait for it, exactly as before.
    // IndexedDB writes are async under the hood, but nothing outside this
    // function needs to know that.
    idbSet('diamondlandscapes_v1', slim).catch(function(e) {
      console.error('save() to IndexedDB failed:', e);
    });

    // Save photos in separate key
    if (Object.keys(photos).length > 0) {
      try {
        var existing = JSON.parse(localStorage.getItem('dlphotos') || '{}');
        Object.assign(existing, photos);
        localStorage.setItem('dlphotos', JSON.stringify(existing));
      } catch(pe) {
        // Photos key full - save individually
        Object.keys(photos).forEach(function(id) {
          try { localStorage.setItem('dlphoto_' + id, photos[id]); } catch(e2) {}
        });
      }
    }
  } catch(e) {
    console.error('save() failed:', e);
  }
}


function uid() { return Date.now() + Math.random().toString(36).slice(2,7); }

function toast(msg='✓ Saved') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2200);
}

// ─── TABS ─────────────────────────────────────────────────────────────────
function switchTab(tab) {
  // The old Aspen tab is gone. Homeowner requests open under Work Orders → Aspen Ridge.
  // Crew never get that list (it includes notice emails).
  if (tab === 'aspenrequests') {
    if (state.role !== 'manager') tab = state.role === 'field' ? 'field' : 'dashboard';
    else { window._openAspenCommunity = true; tab = 'workorders'; }
  }
  // Calls is manager-only. A crew session that reaches this tab is sent home.
  if (tab === 'calls' && state.role !== 'manager') {
    tab = state.role === 'field' ? 'field' : 'dashboard';
  }
  // Job costing shows rates, budgets, and truck break-even. Crew never get it.
  if (tab === 'jobcost' && state.role !== 'manager') {
    tab = state.role === 'field' ? 'field' : 'dashboard';
  }
  // Bills & expenses is bank balances, must-pays, and invoices. Crew never get it.
  if (tab === 'bills' && state.role !== 'manager') {
    tab = state.role === 'field' ? 'field' : 'dashboard';
  }
  // Finance is the same money, plus projections. Crew never get it.
  if (tab === 'finance' && state.role !== 'manager') {
    var financeRoot = document.getElementById('finance-root');
    if (financeRoot) financeRoot.innerHTML = '';
    tab = state.role === 'field' ? 'field' : 'dashboard';
  }
  // SALES CRM is manager-only. Crew never load it.
  if (tab === 'sales' && state.role !== 'manager') {
    tab = state.role === 'field' ? 'field' : 'dashboard';
  }
  // Property map is the full record (notes, rates, contact). Crew never get it.
  // The properties tab is the name/address list, and only with the permission.
  if (tab === 'propmap' && state.role !== 'manager') {
    tab = state.role === 'field' ? 'field' : 'dashboard';
  }
  if (tab === 'properties' && state.role === 'field' && !crewCanViewPropertyList()) {
    tab = 'field';
  }
  if (tab !== 'projects' && typeof closeProjectOverlay === 'function') closeProjectOverlay();
  var callSheet = document.getElementById('call-sheet');
  if (callSheet && tab !== 'calls') callSheet.remove();
  // Leaving Work Orders resets the community selection, so coming back
  // always starts at "pick a community" instead of remembering the last one.
  if (state.currentTab === 'wo-crew' && tab !== 'wo-crew') {
    window._crewWOSelectedCommunity = '';
    window._crewWOVillage = '';
    window._crewWOType = '';
  }
  state.currentTab = tab;
  // Clear any existing crew status refresh
  if (window._crewStatusInterval) { clearInterval(window._crewStatusInterval); window._crewStatusInterval = null; }
  // Start live refresh when on dashboard
  if (tab === 'dashboard') {
    window._crewStatusInterval = setInterval(function() {
      if (state.currentTab === 'dashboard') renderCrewStatusCard();
      else { clearInterval(window._crewStatusInterval); window._crewStatusInterval = null; }
    }, 30000);
  }
  // Close any open panels when switching tabs
  document.querySelectorAll('.panel.open').forEach(p => p.classList.remove('open'));
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const screenEl = document.getElementById('screen-' + tab);
  if (screenEl) screenEl.classList.add('active');
  document.querySelectorAll('.nb').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  const screensEl = document.getElementById('screens');
  if (screensEl) screensEl.scrollTop = 0;
  updateDrawerActive(tab);
  if (state.role === 'field') updateCrewBottomNav(tab);
  // auto-render reports immediately when opened
  if (tab === 'reports') { setTimeout(() => renderReports(), 50); }
  const renders = { dashboard: renderDashboard, routes: renderRoutes,
    properties: renderProperties, propmap: renderPropertyMap, crew: renderCrew, inventory: renderInventory,
    equipment: renderEquipment, reports: renderReports,
    schedule: renderSchedule, 'crew-week': renderCrewWeek, field: renderFieldView,
    workorders: renderWorkOrders, 'wo-crew': renderCrewWorkOrders, attendance: renderAttendance,
    customerrequests: renderCustomerRequests, calls: renderReceptionistCalls, calendar: renderCalendar,
    jobcost: renderJobCost, bills: renderBills, finance: window.renderFinance, projects: window.renderProjects,
    sales: renderSalesTab, sprays: window.renderSprays };
  renders[tab]?.();
}

function closePanel(id) { document.getElementById(id).classList.remove('open'); }

// SALES CRM (manager-only). The module files load the first time a manager
// opens Sales, so crew phones never download them. Firestore rules
// (firestore.sales.rules) keep the data manager-only either way.
var SALES_ASSET_VER = '20270101a';
function renderSalesTab() {
  if (state.role !== 'manager') return;
  if (typeof window.renderSales === 'function') { window.renderSales(); return; }
  if (window._salesLoading) return;
  window._salesLoading = true;
  var root = document.getElementById('sales-root');
  if (root) root.innerHTML = '<div style="padding:16px;color:var(--text3);">Loading sales…</div>';
  var css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = 'scripts/sales.css?v=' + SALES_ASSET_VER;
  document.head.appendChild(css);
  function add(src, done) {
    var el = document.createElement('script');
    el.src = src + '?v=' + SALES_ASSET_VER;
    el.onload = done;
    el.onerror = function() { window._salesLoading = false; if (typeof toast === 'function') toast('Could not load Sales'); };
    document.head.appendChild(el);
  }
  add('scripts/sales-model.js', function() {
    add('scripts/sales-ui.js', function() {
      window._salesLoading = false;
      if (state.role === 'manager' && state.currentTab === 'sales') window.renderSales();
    });
  });
}

// Shared panel-opener — closes any other open static panel first, then
// opens the one requested. This exact "close others first" step used to be
// hand-copied into four separate functions (route/crew/property/equipment
// detail), and one of them (route detail) was missing it entirely — which
// is exactly what caused Route Assigned links to silently do nothing: the
// still-open property panel visually covered the route panel underneath.
// Consolidating to one function means that bug class can't recur in a
// fifth place without this helper catching it too.
function openPanel(id) {
  document.querySelectorAll('.panel.open').forEach(function(p){ if (p.id !== id) p.classList.remove('open'); });
  var el = document.getElementById(id);
  if (el) el.classList.add('open');
}

// Shared route/date matcher — a route matches a given date if its own
// `date` field matches exactly, or (only when it has no date of its own)
// its `day` name matches instead. The day-name fallback must never apply
// to a route that already has a real date — otherwise it matches every
// occurrence of that weekday, including past and future weeks it was
// never actually scheduled for, which is exactly the bug that let last
// week's routes bleed into this week's view. This same inline expression
// used to be hand-copied into eight separate places; consolidating here
// means the fix can't silently regress in a ninth.
function routeMatchesDate(route, dateISO, dayName) {
  if (!route) return false;
  return route.date === dateISO || (!route.date && route.day === dayName);
}

// Same matching rule as routeMatchesDate, but for the handful of places
// that need to find ONE route and must prefer an exact date match over a
// day-name fallback — scanning the whole list for a date match first,
// only falling back to day-name if genuinely none exists. A single
// combined .find() would return whichever comes first in array order,
// which isn't necessarily the one with the real date — this keeps that
// priority explicit and correct.
function findRouteForDate(routes, dateISO, dayName) {
  return (routes||[]).find(function(r){ return r.date === dateISO; })
      || (routes||[]).find(function(r){ return !r.date && r.day === dayName; });
}
function closeOverlay(id) { document.getElementById(id).classList.remove('open'); }
function openOverlay(id) { document.getElementById(id).classList.add('open'); }

// ─── ROLE ─────────────────────────────────────────────────────────────────
// ─── AUTH & LOGIN ─────────────────────────────────────────────────────────
// Manager sign-in is Firebase Auth email/password only (see managerEmailLogin).
// There is no manager PIN: config/auth is not read or written by the app.

// In-session role switch. Without "Remember this device", manager Auth is
// memory-only and a reload returns to the splash. Sign out ends the session.
function openLoginSheet() {
  showLoginWho();
  openOverlay('login-overlay');
}

function showLoginWho() {
  document.getElementById('login-who').style.display = 'flex';
  document.getElementById('login-manager-pin').style.display = 'none';
  document.getElementById('login-crew-select').style.display = 'none';
}

// ── Manager email/password sign-in (Phase 1, transitional) ──────────────
// Real Firebase Auth identity for the manager (email/password only;
// there is no PIN fallback). Firestore rules, not this UI check, are
// the security boundary. Default: Auth stays in memory and a reload
// shows the splash. "Remember this device" is opt-in and keeps the
// Firebase session on this phone until Sign out. On success this
// sets role=manager; _ensureExternalEventsListener() then subscribes to
// externalEvents, which the Phase 2 rules allow only for the manager
// allowlist email. No manager email is hard-coded here.
async function managerEmailLogin() {
  // Splash (#ls-manager: ls-mgr-*) and drawer overlay (#login-manager-pin:
  // mgr-*) share this handler. IDs are unique per screen (no duplicates);
  // pick the visible form with an email entered, else any form with one.
  var _forms = [
    { email: document.getElementById('mgr-email'), pass: document.getElementById('mgr-pass'), err: document.getElementById('mgr-auth-error') },
    { email: document.getElementById('ls-mgr-email'), pass: document.getElementById('ls-mgr-pass'), err: document.getElementById('ls-mgr-auth-error') }
  ].filter(function(f) { return f.email && f.pass; });
  function _visible(f) { return !!(f.email && f.email.offsetParent !== null); }
  var _form = _forms.find(function(f) { return _visible(f) && (f.email.value || '').trim(); })
    || _forms.find(function(f) { return (f.email.value || '').trim(); })
    || _forms.find(_visible) || _forms[0] || {};
  var errEl = _form.err || null;
  var email = ((_form.email && _form.email.value) || '').trim();
  var pass = (_form.pass && _form.pass.value) || '';
  if (!email || !pass) { if (errEl) errEl.textContent = 'Enter email and password.'; return; }
  var remember = typeof _managerRememberChecked === 'function' && _managerRememberChecked();
  if (window._fsPersistent) {
    if (typeof _stashManagerRememberChoice === 'function') _stashManagerRememberChoice(remember);
    if (errEl) errEl.textContent = 'Switching this phone to manager mode…';
    _offlineToManagerMode();
    return;
  }
  try {
    if (!window._fbAuth || !window._fbAuthMod) await gsLoad();
    // Cold-load sign-out of a legacy persisted manager runs inside this
    // promise. Wait so a fast sign-in is not wiped by that one-time sign-out.
    if (window._authStartupPromise) {
      try { await window._authStartupPromise; } catch (eStart) {}
    }
    if (!window._fbAuth) throw new Error('Firebase not ready — check connection and try again.');
    // Unchecked: memory only, so a reload has nothing to restore.
    // Checked: local persistence, gated by the remember flag on the next open.
    if (typeof _useManagerAuthPersistence === 'function') {
      await _useManagerAuthPersistence(window._fbAuth, window._fbAuthMod, remember);
    } else {
      await _useInMemoryAuth(window._fbAuth, window._fbAuthMod);
    }
    var cred = await window._fbAuthMod.signInWithEmailAndPassword(window._fbAuth, email, pass);
    if (cred.user && !cred.user.emailVerified) {
      // Phase 2 rules require a verified manager email; send the link once per attempt.
      try { await window._fbAuthMod.sendEmailVerification(cred.user); } catch (e2) {}
      if (typeof _setManagerRemembered === 'function') _setManagerRemembered(false);
      try { await window._fbAuthMod.signOut(window._fbAuth); } catch (eOut) {}
      if (errEl) errEl.textContent = 'Verify your email (link sent), then sign in again.';
      return;
    }
    if (typeof _setManagerRemembered === 'function') _setManagerRemembered(remember);
    window._managerAuthEmail = cred.user && cred.user.email;
    window._managerSessionUnlocked = true; // gates private listeners; restore also sets this when remembered
    _relistenBase(); // base collections need a real session (crew data no longer open to anonymous)
    closeOverlay('login-overlay');
    var _lsScreen = document.getElementById('login-screen');
    if (_lsScreen && _lsScreen.style.display !== 'none') dismissLoginScreen('manager');
    else applyRole('manager');
    if (typeof _ensureExternalEventsListener === 'function') _ensureExternalEventsListener();
    if (typeof _ensureReceptionistCallsListener === 'function') _ensureReceptionistCallsListener();
    if (typeof _ensurePropertyPrivateListener === 'function') _ensurePropertyPrivateListener();
    if (typeof _ensureCrewPrivateListener === 'function') _ensureCrewPrivateListener();
    if (typeof _ensureJobCostListener === 'function') _ensureJobCostListener();
    if (typeof _ensureBillsListener === 'function') _ensureBillsListener();
    if (typeof _ensureProjectPrivateListener === 'function') _ensureProjectPrivateListener();
    if (typeof _ensureResidentPortalListener === 'function') _ensureResidentPortalListener();
  } catch (e) {
    console.warn('Manager email sign-in failed:', e && e.message);
    if (typeof _setManagerRemembered === 'function') _setManagerRemembered(false);
    if (errEl) errEl.textContent = '✕ Sign-in failed — check email/password.';
  }
}

function startManagerLogin() {
  document.getElementById('login-who').style.display = 'none';
  document.getElementById('login-manager-pin').style.display = 'flex';
  document.getElementById('login-manager-pin').innerHTML = `
    <div style="font-size:13px;color:var(--text3);text-align:center;margin-bottom:4px;">Manager sign-in</div>
    <input id="mgr-email" type="email" autocomplete="username" placeholder="Manager email" class="inp" style="margin-bottom:8px;"/>
    <input id="mgr-pass" type="password" autocomplete="current-password" placeholder="Password" class="inp" style="margin-bottom:8px;"/>
    ${_managerRememberCheckboxHtml('mgr-remember')}
    <div id="mgr-auth-error" style="font-size:12px;color:var(--red);text-align:center;min-height:16px;margin-bottom:4px;"></div>
    <button class="btn btn-green" style="width:100%;margin-bottom:14px;" onclick="managerEmailLogin()">Sign in as Manager</button>
    <button class="btn btn-outline" onclick="showLoginWho()" style="margin-top:8px;">← Back</button>`;
  if (typeof _restoreManagerRememberChoice === 'function') _restoreManagerRememberChoice();
}


function startCrewLogin() {
  document.getElementById('login-who').style.display = 'none';
  const box = document.getElementById('login-crew-select');
  box.style.display = 'flex';
  if (box.dataset.orig === undefined && document.getElementById('crew-name-list')) box.dataset.orig = box.innerHTML;
  if (!_isCrewSession()) {
    box.innerHTML = _crewSignInHtml('dcs', 'showLoginWho()');
    window._crewSignInDone['dcs'] = function() { if (box.dataset.orig !== undefined) box.innerHTML = box.dataset.orig; startCrewLogin(); };
    return;
  }
  if (_crewSessionUser()) {
    var _t = 0; (function goD() { var cid = _crewIdForSession(); if (cid) { loginAsCrew(cid); return; } if (++_t < 30) setTimeout(goD, 300); })();
    return;
  }
  if (!document.getElementById('crew-name-list') && box.dataset.orig !== undefined) box.innerHTML = box.dataset.orig;
  const list = document.getElementById('crew-name-list');
  if (!state.crew.length) {
    list.innerHTML = '<div style="font-size:13px;color:var(--text4);text-align:center;padding:10px;">No crew members added yet</div>';
    return;
  }
  list.innerHTML = state.crew.map(c => `
    <button onclick="loginAsCrew('${c.id}')" style="display:flex;align-items:center;gap:12px;width:100%;background:var(--bg4);border:1px solid var(--border2);border-radius:12px;padding:12px 14px;cursor:pointer;margin-bottom:8px;">
      <div style="width:36px;height:36px;border-radius:50%;background:linear-gradient(135deg,var(--green3),var(--teal));display:flex;align-items:center;justify-content:center;font-weight:800;font-size:16px;color:#fff;flex-shrink:0;">${c.name[0].toUpperCase()}</div>
      <div style="text-align:left;"><div style="font-size:14px;font-weight:700;color:var(--text);">${c.name}</div><div style="font-size:12px;color:var(--text3);">${c.role}</div></div>
    </button>`).join('');
}

function loginAsCrew(crewId) {
  const crew = state.crew.find(c => c.id === crewId);
  if (!crew) return;
  state.loggedInCrewId = crewId;
  closeOverlay('login-overlay');
  applyRole('field');
  // Ensure Firebase is initialized
  if (!window._fbReady) gsLoad();
}

function applyRole(r) {
  state.role = r;
  if (r !== 'manager' && typeof _clearExternalEvents === 'function') _clearExternalEvents(); // never carry iPhone events into crew/guest
  if (r !== 'manager' && typeof _clearReceptionistCalls === 'function') _clearReceptionistCalls(); // never carry Ara calls into crew/guest
  if (r !== 'manager' && typeof _clearPropertyPrivate === 'function') _clearPropertyPrivate(); // RATE SPLIT: never carry rates into crew/guest (strips merged rates before save() below)
  if (r !== 'manager' && typeof _clearCrewPrivate === 'function') _clearCrewPrivate(); // PAY SPLIT: never carry crew pay into crew/guest
  if (r !== 'manager' && typeof _clearJobCost === 'function') _clearJobCost(); // job costing is rates and break-even — crew screens stay clear of it
  if (r !== 'manager' && typeof _clearBills === 'function') _clearBills(); // bills are bank balances and must-pays — crew screens stay clear of them
  if (r !== 'manager') { var financeRoot = document.getElementById('finance-root'); if (financeRoot) financeRoot.innerHTML = ''; }
  if (r !== 'manager' && typeof window.salesTeardown === 'function') window.salesTeardown(); // SALES CRM: drop deals and listeners
  if (r !== 'manager' && typeof _clearProjectPrivate === 'function') _clearProjectPrivate();
  if (r === 'manager' && typeof _ensureProjectPrivateListener === 'function') _ensureProjectPrivateListener();
  if (r === 'manager' && typeof _ensurePropertyPrivateListener === 'function') _ensurePropertyPrivateListener(); // no-op until a verified manager auth session exists
  if (r === 'manager' && typeof _ensureCrewPrivateListener === 'function') _ensureCrewPrivateListener(); // no-op until a verified manager auth session exists
  if (r === 'manager' && typeof _ensureJobCostListener === 'function') _ensureJobCostListener();
  if (r === 'manager' && typeof _ensureBillsListener === 'function') _ensureBillsListener();
  if (r === 'manager' && typeof _ensureReceptionistCallsListener === 'function') _ensureReceptionistCallsListener();
  if (typeof _syncPropertyDirectoryAccess === 'function') _syncPropertyDirectoryAccess();
  save();
  const roleBadge = document.getElementById('role-badge');
  if (roleBadge) roleBadge.textContent = r === 'manager' ? 'MANAGER' : ((typeof t === 'function') ? t('CREW') : 'CREW');
  const drawerRole = document.getElementById('drawer-role-label');
  const drawerLogin = document.getElementById('drawer-login-label');
  if (drawerRole) drawerRole.textContent = r === 'manager' ? 'MANAGER' : ((typeof t === 'function') ? t('CREW') : 'CREW');
  if (drawerLogin) drawerLogin.textContent = r === 'field' ? ((typeof t === 'function') ? t('Sign Out') : 'Sign Out') : 'Switch / Sign Out';
  buildDrawerItems(r === 'field' ? getCrewMenu() : MANAGER_MENU, r === 'field' ? 'field' : 'dashboard');
  if (r === 'field') { showCrewBottomNav(); } else { hideCrewBottomNav(); }

  if (r === 'field') {
    rebuildCrewNav('field');
    switchTab('field');
    // pre-select the logged-in crew member
    setTimeout(() => {
      const sel = document.getElementById('field-crew-select');
      if (sel && state.loggedInCrewId) {
        sel.value = state.loggedInCrewId;
        loadFieldView();
      }
    }, 100);
  } else {
    document.getElementById('nav').innerHTML = `
    <div style="display:flex;align-items:center;gap:8px;padding:12px 12px 14px;border-bottom:1px solid var(--border);margin-bottom:6px;">
      <div style="width:28px;height:28px;background:rgba(63,185,80,.15);border-radius:7px;display:flex;align-items:center;justify-content:center;">
        <i class="ti ti-leaf" style="font-size:15px;color:var(--green);"></i>
      </div>
      <div>
        <div style="font-size:13px;font-weight:700;color:var(--text);letter-spacing:-.2px;">Diamond</div>
        <div style="font-size:9px;font-weight:600;color:var(--text3);letter-spacing:.8px;text-transform:uppercase;">Landscapes</div>
      </div>
    </div>
    <div id="nav-tabs-wrap">
    <!-- Sales CRM slot (branch crm-1214): scripts/theme.js shows it only when #screen-sales exists. -->
    <div class="nav-group" id="nav-sales-slot" data-nav-slot="sales" hidden>
      <div class="nav-group-label">Sales</div>
      <button class="nb" onclick="switchTab('sales')" data-tab="sales"><span class="ni"><i class="ti ti-chart-line"></i></span><span class="nl">Sales CRM</span></button>
    </div>
    <div class="nav-group-label">Field</div>
    <button class="nb active" onclick="switchTab('dashboard')" data-tab="dashboard"><span class="ni"><i class="ti ti-layout-dashboard"></i></span><span class="nl">Today</span></button>
    <button class="nb" onclick="switchTab('routes')" data-tab="routes"><span class="ni"><i class="ti ti-route"></i></span><span class="nl">Routes</span></button>
    <button class="nb" onclick="switchTab('schedule')" data-tab="schedule"><span class="ni"><i class="ti ti-calendar-week"></i></span><span class="nl">Schedule</span></button>
    <button class="nb" onclick="switchTab('workorders')" data-tab="workorders"><span class="ni"><i class="ti ti-clipboard-list"></i></span><span class="nl">Work Orders</span></button>
    <button class="nb" onclick="switchTab('calendar')" data-tab="calendar"><span class="ni"><i class="ti ti-calendar"></i></span><span class="nl">Calendar</span></button>
    <button class="nb" onclick="switchTab('crew')" data-tab="crew"><span class="ni"><i class="ti ti-users"></i></span><span class="nl">Crew</span><span class="n-count" id="nav-crew-count"></span></button>
    <button class="nb" onclick="switchTab('attendance')" data-tab="attendance"><span class="ni"><i class="ti ti-calendar-check"></i></span><span class="nl">Attendance</span></button>
    <button class="nb" onclick="switchTab('equipment')" data-tab="equipment"><span class="ni"><i class="ti ti-tool"></i></span><span class="nl">Equipment</span></button>
    <button class="nb" onclick="switchTab('inventory')" data-tab="inventory"><span class="ni"><i class="ti ti-package"></i></span><span class="nl">Inventory</span></button>
    <button class="nb" onclick="switchTab('sprays')" data-tab="sprays"><span class="ni"><i class="ti ti-droplet"></i></span><span class="nl">Fertilizing &amp; Spraying</span></button>
    <div class="nav-group-label" style="margin-top:10px;">Customers</div>
    <button class="nb" onclick="switchTab('properties')" data-tab="properties"><span class="ni"><i class="ti ti-home"></i></span><span class="nl">Properties</span><span class="n-count" id="nav-prop-count"></span></button>
    <button class="nb" onclick="switchTab('propmap')" data-tab="propmap"><span class="ni"><i class="ti ti-map-pin"></i></span><span class="nl">Property Map</span></button>
    <button class="nb" onclick="switchTab('customerrequests')" data-tab="customerrequests"><span class="ni"><i class="ti ti-message-circle-2"></i></span><span class="nl">Customer Requests</span><span class="n-count" id="nav-creq-count"></span></button>
    <button class="nb" onclick="switchTab('calls')" data-tab="calls"><span class="ni"><i class="ti ti-phone-incoming"></i></span><span class="nl">Calls</span><span class="n-badge" id="nav-calls-count" style="display:none;"></span></button>
    <div class="nav-group-label" style="margin-top:10px;">Money</div>
    <button class="nb" onclick="switchTab('finance')" data-tab="finance"><span class="ni"><i class="ti ti-cash"></i></span><span class="nl">Finance</span><i class="ti ti-lock bills-lock" aria-hidden="true"></i></button>
    <button class="nb" onclick="switchTab('bills')" data-tab="bills"><span class="ni"><i class="ti ti-receipt"></i></span><span class="nl">Bills & Expenses</span><i class="ti ti-lock bills-lock" aria-hidden="true"></i></button>
    <button class="nb" onclick="switchTab('jobcost')" data-tab="jobcost"><span class="ni"><i class="ti ti-calculator"></i></span><span class="nl">Job costing</span></button>
    <button class="nb" onclick="switchTab('reports')" data-tab="reports"><span class="ni"><i class="ti ti-chart-bar"></i></span><span class="nl">Reports</span></button>
    <div class="nav-group-label" style="margin-top:10px;">Projects</div>
    <button class="nb" onclick="switchTab('projects')" data-tab="projects"><span class="ni"><i class="ti ti-camera"></i></span><span class="nl">Projects</span></button>
    </div>
    <div id="nav-utils-inner">
      <button class="nb" onclick="dlToggleTheme()"><span class="ni"><i data-dl-theme-icon class="ti ti-sun"></i></span><span class="nl" data-dl-theme-label>Light mode</span></button>
      <button class="nb" onclick="openLoginSheet()"><span class="ni"><i class="ti ti-logout"></i></span><span class="nl">Switch / Sign Out</span></button>
    </div>`;
    if (typeof updateCallsNavBadge === 'function') updateCallsNavBadge();
    switchTab('dashboard');
    // Ensure Firebase is initialized - safe to call multiple times
    if (!window._fbReady) gsLoad();
  }
}

function crewSignOut_old() {
  state.loggedInCrewId = null;
  applyRole('manager');
  
}

function openRoleSwitch() { openLoginSheet(); }


function renderDashboard() {
  const today = new Date().toLocaleDateString('en-US',{weekday:'long'});
  document.title = 'Diamond Landscapes';
const tdEl = document.getElementById('topbar-date'); if(tdEl) tdEl.textContent = new Date().toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'});

  // Show P&L card only for managers
  var pnlCard = document.getElementById('dash-pnl-card');
  if (pnlCard) pnlCard.style.display = state.role === 'manager' ? '' : 'none';

  // Render live crew status card
  renderCrewStatusCard();

  var todayISO    = new Date().toISOString().slice(0,10);
  const todayRoutes = state.routes.filter(r => routeMatchesDate(r, todayISO, today));
  const completed   = todayRoutes.filter(r => r.status === 'Done').length;
  const openFlags   = state.flags.filter(f => !f.resolved);
  const activeCrew  = new Set(todayRoutes.map(r => r.crewId).filter(Boolean)).size;

  // Count total stops across today's routes for "Jobs Today"
  const totalStops = todayRoutes.reduce(function(sum, r) { return sum + stopsForToday(r, new Date()).length; }, 0);
  const doneStops  = todayRoutes.reduce(function(sum, r) { return sum + countDoneToday(r, new Date()); }, 0);

  document.getElementById('dash-jobs-today').textContent = totalStops || todayRoutes.length;
  document.getElementById('dash-completed').textContent  = doneStops || completed;
  document.getElementById('dash-flags').textContent      = openFlags.length;
  document.getElementById('dash-crew-active').textContent = activeCrew;

  try { renderDashCalls(); } catch (eCalls) { console.warn('calls card failed', eCalls); }
  try { if (window.renderProjectsDash) renderProjectsDash(); } catch (eProj) { console.warn('projects card failed', eProj); }

  // routes summary
  const dr = document.getElementById('dash-routes');
  if (!todayRoutes.length) {
    dr.innerHTML = `<div style="font-size:13px;color:var(--text4);text-align:center;padding:8px 0;">No routes scheduled today</div>`;
  } else {
    dr.innerHTML = todayRoutes.map(r => {
      const crew = state.crew.find(c => c.id === r.crewId);
      const stops = stopsForToday(r, new Date()).length;
      const done = countDoneToday(r, new Date());
      return `<div class="card-flat" style="display:flex;justify-content:space-between;align-items:center;">
        <div>
          <div style="font-weight:700;font-size:14px;">${r.name}</div>
          <div style="font-size:12px;color:var(--text3);margin-top:2px;">${crew?.name || 'Unassigned'} · ${done}/${stops} stops</div>
        </div>
        <span class="badge badge-${r.status==='Done'?'green':r.status==='In Progress'?'yellow':'blue'}">${r.status||'Scheduled'}</span>
      </div>`;
    }).join('');
  }

  // Navigate usage compliance (manager only) — flags crew members completing
  // stops without tapping Navigate, so time tracking + drive estimates work.
  // Pending sync warning — surfaces writes that exhausted retries and are
  // sitting in the durable queue waiting for connectivity to come back.
  var syncCard = document.getElementById('dash-sync-card');
  if (syncCard) {
    var pendingQueue = [];
    try { pendingQueue = JSON.parse(localStorage.getItem('dl_pending_writes') || '[]'); } catch(e) {}
    if (pendingQueue.length) {
      syncCard.style.display = '';
      var detail = document.getElementById('dash-sync-detail');
      if (detail) detail.textContent = pendingQueue.length + ' change' + (pendingQueue.length>1?'s':'') + ' saved on this device but not yet on the server — will retry automatically when back online.';
    } else {
      syncCard.style.display = 'none';
    }
  }

  try { renderDashReminders(); } catch(e) { console.warn('reminders render failed', e); }
  try { if (window.renderAspenDashCard) renderAspenDashCard(); } catch(e) {}
  // New customer request alerts
  var creqCard = document.getElementById('dash-creq-card');
  if (creqCard) {
    var newReqs = (state.customerRequests||[]).filter(function(r){ return r.status==='new'; });
    if (newReqs.length) {
      creqCard.style.display = '';
      var creqEl = document.getElementById('dash-creq-alerts');
      if (creqEl) {
        var typeIcons = { issue:'🚩', estimate:'💰', other:'💬', feedback:'⭐' };
        creqEl.innerHTML = newReqs.slice(0,5).map(function(r) {
          var prop = (state.properties||[]).find(function(p){ return p.id === r.propId; });
          var subtitle = r.type === 'feedback'
            ? (r.rating||0) + '/5 rating' + (r.description ? ' — ' + r.description.slice(0,60) : '')
            : (r.description||'').slice(0,80);
          return '<div class="card-flat" style="margin-bottom:6px;cursor:pointer;" onclick="switchTab(\'customerrequests\')">'
            + '<div style="font-weight:700;font-size:13px;">' + (typeIcons[r.type]||'💬') + ' ' + (prop?prop.name:'Unknown') + '</div>'
            + '<div style="font-size:12px;color:var(--text3);margin-top:2px;">' + subtitle + '</div>'
          + '</div>';
        }).join('') + (newReqs.length > 5 ? '<div style="font-size:11px;color:var(--text4);text-align:center;margin-top:4px;">+' + (newReqs.length-5) + ' more</div>' : '');
      }
    } else {
      creqCard.style.display = 'none';
    }
  }

  var navCard = document.getElementById('dash-nav-card');
  if (navCard) navCard.style.display = state.role === 'manager' ? '' : 'none';
  if (state.role === 'manager') {
    var navEl = document.getElementById('dash-nav-alerts');
    if (navEl) {
      var byCrewMissing = {}; // crewId -> {name, missing, total}
      todayRoutes.forEach(function(r) {
        var crewMember = state.crew.find(function(c){ return c.id === r.crewId; });
        var crewName = crewMember ? crewMember.name : 'Unassigned';
        stopsForToday(r, new Date()).forEach(function(s) {
          if (!stopCompletedOn(r, s, new Date())) return; // this date only
          if (!byCrewMissing[crewName]) byCrewMissing[crewName] = { missing: 0, total: 0 };
          byCrewMissing[crewName].total++;
          if (!s.navigateTappedAtISO) byCrewMissing[crewName].missing++;
        });
      });
      var offenders = Object.keys(byCrewMissing)
        .map(function(name){ return { name: name, missing: byCrewMissing[name].missing, total: byCrewMissing[name].total }; })
        .filter(function(x){ return x.missing > 0; })
        .sort(function(a,b){ return b.missing - a.missing; });

      var anyCompletedToday = Object.keys(byCrewMissing).some(function(name){ return byCrewMissing[name].total > 0; });

      if (!anyCompletedToday) {
        navEl.innerHTML = '<div style="font-size:13px;color:var(--text4);text-align:center;padding:8px 0;">No completed stops yet today</div>';
      } else if (!offenders.length) {
        navEl.innerHTML = '<div style="font-size:13px;color:var(--text4);text-align:center;padding:8px 0;">Everyone used Navigate today ✓</div>';
      } else {
        navEl.innerHTML = offenders.map(function(o) {
          return '<div class="card-flat" style="display:flex;justify-content:space-between;align-items:center;">'
            + '<div><div style="font-weight:700;font-size:13px;">' + o.name + '</div>'
            + '<div style="font-size:11px;color:var(--yellow);">⚠ ' + o.missing + ' of ' + o.total + ' stops without Navigate</div></div>'
          + '</div>';
        }).join('');
      }
    }
  }

  // flags
  const fl = document.getElementById('dash-flags-list');
  const nofl = document.getElementById('dash-no-flags');
  const flagCount = document.getElementById('dash-flags-count');
  if (flagCount) flagCount.textContent = openFlags.length ? '(' + openFlags.length + ')' : '';
  if (!openFlags.length) { fl.innerHTML=''; nofl.style.display='block'; }
  else {
    nofl.style.display='none';
    // Sort by priority: Urgent > High > Medium > Low
    const pOrder = {Urgent:0,High:1,Medium:2,Low:3};
    const sorted = [...openFlags].sort((a,b)=>(pOrder[a.priority]||3)-(pOrder[b.priority]||3));
    fl.innerHTML = sorted.map(f => {
      const prop = state.properties.find(p => p.id === f.propId);
      return `<div class="card-flat" onclick="openDashFlags('${f.id}')" style="display:flex;gap:10px;align-items:flex-start;cursor:pointer;transition:background .1s;" onmouseover="this.style.background='var(--bg3)'" onmouseout="this.style.background=''">
        <div class="dot dot-${PCOLORS[f.priority]||'yellow'}" style="margin-top:4px;flex-shrink:0;"></div>
        <div style="flex:1;min-width:0;">
          <div style="font-size:13px;font-weight:700;">${prop?.name||'Unknown'}</div>
          <div style="font-size:12px;color:var(--text2);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${f.note}</div>
          <div style="font-size:11px;color:var(--text4);margin-top:3px;">${f.service||''} · ${f.date||''}</div>
        </div>
        <span class="badge badge-${PCOLORS[f.priority]||'yellow'}" style="flex-shrink:0;">${f.priority}</span>
      </div>`;
    }).join('');
  }

  // equipment service alerts on dashboard — retired machines stay out of this list
  const eqDue = (state.equipment||[]).filter(e => {
    if (eqIsArchived(e)) return false;
    const d = e.nextService ? Math.ceil((new Date(e.nextService+'T00:00:00')-new Date())/(1000*60*60*24)) : null;
    return d !== null && d <= 7;
  });
  const eqBanner = document.getElementById('dash-eq-alerts');
  if (eqBanner) {
    eqBanner.innerHTML = eqDue.length
      ? eqDue.map(e=>`<div class="card-flat" style="display:flex;justify-content:space-between;align-items:center;"><div><div style="font-weight:700;font-size:13px;">${EQ_ICONS[e.category]||'🔧'} ${e.name}</div><div style="font-size:11px;color:var(--red);">Service due ${e.nextService}</div></div><button class="btn-sm" onclick="switchTab('equipment')" style="background:rgba(248,113,113,.15);color:var(--red);border:1px solid rgba(248,113,113,.3);">View</button></div>`).join('')
      : '<div style="font-size:13px;color:var(--text4);text-align:center;padding:8px 0;">All equipment current ✓</div>';
  }

  // inventory alerts
  const ia = document.getElementById('dash-inv-alerts');
  const lowItems = state.inventory.filter(i => (+i.qty) <= (+i.lowAlert||5));
  if (!lowItems.length) {
    ia.innerHTML = `<div style="font-size:13px;color:var(--text4);text-align:center;padding:8px 0;">All stocked up ✓</div>`;
  } else {
    ia.innerHTML = lowItems.map(i => `
      <div class="card-flat" style="display:flex;justify-content:space-between;align-items:center;">
        <div><div style="font-size:13px;font-weight:700;">${i.name}</div>
        <div style="font-size:12px;color:var(--red);">⚠️ Only ${i.qty} ${i.unit} remaining</div></div>
        <button class="btn-sm" onclick="openAddInventory()" style="background:rgba(248,113,113,.15);color:var(--red);border:1px solid rgba(248,113,113,.3);">Restock</button>
      </div>`).join('');
  }
  // Today's P&L summary (manager only)
  if (state.role === 'manager') {
    var pnlEl = document.getElementById('dash-pnl');
    if (pnlEl) {
      var todayISO = new Date().toISOString().slice(0,10);
      var todayDateRoutes = state.routes.filter(function(r){ return routeMatchesDate(r, todayISO, today); });
      var propsWithRates = (state.properties||[]).filter(function(p){ return _rateFor(p) > 0; }); // RATE SPLIT: private first, properties fallback (manager only)
      if (!todayDateRoutes.length || !propsWithRates.length) {
        pnlEl.innerHTML = '<div style="font-size:13px;color:var(--text4);text-align:center;padding:8px 0;">Add monthly rates to properties to see today\'s P&L</div>';
      } else {
        var totalRev = 0, totalCost = 0, laborFallback = true;
        todayDateRoutes.forEach(function(r) {
          var p = getRoutePnL(r);
          totalRev  += p.revenue;
          totalCost += p.cost;
          if (!p.laborFallback) laborFallback = false;
        });
        var totalMargin = totalRev - totalCost;
        var marginPct   = totalRev > 0 ? (totalMargin/totalRev)*100 : 0;
        var mColor = totalMargin > 0 ? 'var(--green)' : 'var(--red)';
        // Real crew rates replace the old flat truck-day. Fuel stays in the
        // label only while that flat fallback is what the number still is.
        var laborLabel = laborFallback ? 'Labor+Fuel' : 'Labor';
        var laborTitle = laborFallback
          ? 'Flat truck-day (labor + fuel) until daily rates are entered'
          : 'Labor: driver + 2 helpers (avg)';
        pnlEl.innerHTML = '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">'
          + '<div style="background:var(--bg3);border-radius:8px;padding:10px;text-align:center;">'
            + '<div style="font-size:18px;font-weight:700;color:var(--blue);">$' + totalRev.toFixed(0) + '</div>'
            + '<div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:1px;margin-top:2px;">Revenue</div>'
          + '</div>'
          + '<div style="background:var(--bg3);border-radius:8px;padding:10px;text-align:center;" title="' + laborTitle + '">'
            + '<div style="font-size:18px;font-weight:700;color:var(--text2);">$' + totalCost.toFixed(0) + '</div>'
            + '<div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:1px;margin-top:2px;">' + laborLabel + '</div>'
          + '</div>'
          + '<div style="background:var(--bg3);border-radius:8px;padding:10px;text-align:center;">'
            + '<div style="font-size:18px;font-weight:700;color:' + mColor + ';">$' + totalMargin.toFixed(0) + '</div>'
            + '<div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:1px;margin-top:2px;">' + marginPct.toFixed(0) + '% Margin</div>'
          + '</div>'
        + '</div>'
        + '<div style="font-size:10px;color:var(--text3);margin-top:8px;text-align:center;">' + laborTitle + '</div>';
      }
    }
  }
}
