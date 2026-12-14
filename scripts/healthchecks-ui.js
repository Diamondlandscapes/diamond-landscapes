// Plant Health Checks screens for the crew phone and the manager.
// Lives under Projects (and on the crew's route stop). Depends on
// window.HealthChecks (healthchecks-model.js), window.Projects, state,
// save, gsSave, toast, and (outside fixtures) window._db / window._fbSDK.
// Colors come from the theme CSS variables, so light/dark both work.
(function () {
  var H = function () { return window.HealthChecks; };
  var ES = {
    'Plant health check': 'Revisión de plantas',
    'PLANT HEALTH CHECK': 'REVISIÓN DE PLANTAS',
    'PLANT HEALTH CHECKS': 'REVISIONES DE PLANTAS',
    'Plant health checks': 'Revisiones de plantas',
    'On this stop today': 'En esta parada hoy',
    'addresses checked': 'direcciones revisadas',
    'Take a photo first.': 'Primero toma una foto.',
    'Looks good': 'Se ve bien',
    'Flag issue': 'Reportar problema',
    'Dead plant': 'Planta muerta',
    'Stressed plant': 'Planta estresada',
    'Missing plant': 'Falta una planta',
    'Irrigation': 'Riego',
    'Other': 'Otro',
    'What is wrong?': '¿Qué está mal?',
    'Note': 'Nota',
    'Add a note.': 'Agrega una nota.',
    'Pick what is wrong.': 'Elige qué está mal.',
    'Send flag': 'Enviar problema',
    'Camera': 'Cámara',
    'Library': 'Galería',
    'Uploading': 'Subiendo',
    'Photo saved': 'Foto guardada',
    'Photo did not upload': 'La foto no se subió',
    'Retry upload': 'Reintentar carga',
    'Next home': 'Siguiente casa',
    'Back': 'Atrás',
    'Done': 'Hecho',
    'Flagged': 'Con problema',
    'To do': 'Por hacer',
    'Photo of the plants at this address, then pick one.': 'Foto de las plantas en esta dirección, luego elige una.',
    'Installed': 'Instalado',
    'Problem sent': 'Problema enviado',
    'Saved': 'Guardado',
    'Open': 'Abrir',
    'Leave prices out of the note.': 'No pongas precios en la nota.',
    'All addresses checked. Thank you!': '¡Todas las direcciones revisadas. Gracias!',
    'Change answer': 'Cambiar respuesta'
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  var _esMerged = false;
  function mergeEs() {
    if (_esMerged) return;
    try {
      if (typeof UI_ES === 'object' && UI_ES) {
        Object.keys(ES).forEach(function (k) { if (!UI_ES[k]) UI_ES[k] = ES[k]; });
        _esMerged = true;
      }
    } catch (e) {}
  }
  function tr(s) {
    mergeEs();
    try { if (typeof t === 'function') return t(s); } catch (e) {}
    return s;
  }
  function isManager() { return state.role === 'manager'; }
  function crewSpanish() {
    try { return !isManager() && typeof getCrewLang === 'function' && getCrewLang() === 'es'; } catch (e) { return false; }
  }
  function todayISO() {
    var d = new Date();
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  function fmtDay(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
    var p = iso.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString(crewSpanish() ? 'es-US' : 'en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  }
  function fmtWhen(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return isNaN(d.getTime()) ? '' : d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  }
  function who() {
    if (!isManager()) {
      var c = (state.crew || []).find(function (x) { return x.id === state.loggedInCrewId; });
      var n = c && c.name ? H().cleanText(c.name, 79) : 'Crew';
      return H().hasMoney(n) ? 'Crew' : (n || 'Crew');
    }
    return 'Manager';
  }
  function checks() { return Array.isArray(state.healthChecks) ? state.healthChecks : []; }
  function items() { return Array.isArray(state.healthCheckItems) ? state.healthCheckItems : []; }
  function plans() { return window._healthPlansById || {}; }
  function findCheck(id) { return checks().find(function (c) { return c && c.id === id; }) || null; }
  function findItem(id) { return items().find(function (i) { return i && i.id === id; }) || null; }
  function checkName(c) { return esc(crewSpanish() && c.nameEs ? c.nameEs : c.name); }
  function issueLabel(type) {
    var en = H().ISSUE_LABELS[type] || type;
    return crewSpanish() ? (H().ISSUE_LABELS_ES[type] || en) : en;
  }
  function ensureArrays() {
    if (!Array.isArray(state.healthChecks)) state.healthChecks = [];
    if (!Array.isArray(state.healthCheckItems)) state.healthCheckItems = [];
    if (!window._healthPlansById) window._healthPlansById = {};
  }
  function rerender() {
    try {
      if (document.getElementById('hc-overlay')) paintScreen();
      if (state.currentTab === 'projects' && typeof renderProjects === 'function') renderProjects();
      else if (state.role !== 'manager' && typeof loadFieldView === 'function' && (state.currentTab === 'field' || !state.currentTab)) loadFieldView();
    } catch (e) {}
  }

  function ensureStyles() {
    if (document.getElementById('hc-styles')) return;
    var el = document.createElement('style');
    el.id = 'hc-styles';
    el.textContent = [
      '#hc-overlay{position:fixed;inset:0;z-index:345;background:var(--bg);color:var(--text);overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px 14px calc(24px + var(--safe-bottom, 0px));}',
      '.hc-chip{display:inline-block;border-radius:20px;padding:2px 8px;font-size:11px;font-weight:800;white-space:nowrap;}',
      '.hc-ok{background:rgba(63,185,80,.15);color:var(--green);}',
      '.hc-flag{background:rgba(248,81,73,.15);color:var(--red);}',
      '.hc-due{background:rgba(210,153,34,.16);color:var(--yellow);}',
      '.hc-wait{background:var(--bg4);color:var(--text3);}',
      '.hc-need{background:rgba(88,166,255,.15);color:var(--blue);}',
      '.hc-box{background:rgba(63,185,80,.08);border:1px solid rgba(63,185,80,.3);border-radius:14px;padding:12px;margin-bottom:12px;}',
      '.hc-row{display:flex;justify-content:space-between;align-items:center;gap:8px;}',
      '.hc-btn{display:block;width:100%;text-align:left;cursor:pointer;color:inherit;font:inherit;border:1px solid var(--border);background:var(--bg2);border-radius:12px;padding:12px;margin-bottom:8px;min-height:48px;}',
      '.hc-big{min-height:56px;font-size:16px;font-weight:800;width:100%;}',
      '.hc-pill{border:1px solid var(--border);background:var(--bg3);color:var(--text);border-radius:20px;padding:10px 12px;font-weight:700;min-height:44px;cursor:pointer;}',
      '.hc-pill.on{background:rgba(248,81,73,.15);border-color:var(--red);color:var(--red);}',
      '.hc-shot{width:100%;border-radius:10px;display:block;background:var(--bg4);aspect-ratio:4/3;object-fit:cover;}',
      '.hc-thumb{width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:8px;background:var(--bg4);display:block;}',
      '.hc-tl{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin-top:8px;}',
      '.hc-tl > div{border:1px solid var(--border);border-radius:10px;padding:6px;text-align:center;background:var(--bg3);}',
      '.hc-hist{display:grid;grid-template-columns:110px repeat(7,1fr);gap:4px;align-items:center;font-size:11px;}',
      '@media (max-width:520px){.hc-tl{grid-template-columns:repeat(3,1fr);}.hc-hist{grid-template-columns:80px repeat(7,1fr);}}',
      '.hc-file{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);}',
      '.hc-muted{font-size:12px;color:var(--text3);line-height:1.4;}'
    ].join('');
    document.head.appendChild(el);
  }

  // ── Firestore listeners (own, so an unpublished rule never marks the
  //    rest of the app offline) ──
  var L = {};
  window.healthEnsureListeners = function () {
    ensureArrays();
    if (window._dlFixture || !window._db || !window._fbSDK || !window._authReady) return;
    var sdk = window._fbSDK;
    var mgr = isManager() && window._managerSessionUnlocked;
    var mode = mgr ? 'manager' : 'crew';
    if (L.mode && L.mode !== mode) {
      Object.keys(L).forEach(function (k) { if (typeof L[k] === 'function') { try { L[k](); } catch (e) {} } });
      L = {};
    }
    L.mode = mode;
    function fail(name) {
      return function () { window._healthUnreadable = true; delete L[name]; };
    }
    if (!L.checks) {
      L.checks = sdk.onSnapshot(sdk.collection(window._db, 'healthChecks'), function (snap) {
        var rows = []; snap.forEach(function (d) { var o = d.data() || {}; o.id = d.id; rows.push(o); });
        state.healthChecks = rows; window._healthUnreadable = false; rerender();
      }, fail('checks'));
    }
    if (!L.items) {
      var ref = sdk.collection(window._db, 'healthCheckItems');
      if (!mgr && sdk.query && sdk.where) {
        // Crew phones pull only the last 5 weeks forward.
        ref = sdk.query(ref, sdk.where('scheduledDate', '>=', H().addDays(todayISO(), -35)));
      }
      L.items = sdk.onSnapshot(ref, function (snap) {
        var rows = []; snap.forEach(function (d) { var o = d.data() || {}; o.id = d.id; rows.push(o); });
        state.healthCheckItems = rows; rerender();
      }, fail('items'));
    }
    if (mgr && !L.plans) {
      L.plans = sdk.onSnapshot(sdk.collection(window._db, 'healthPlans'), function (snap) {
        var map = {}; snap.forEach(function (d) { var o = d.data() || {}; o.id = d.id; map[d.id] = o; });
        window._healthPlansById = map; rerender();
      }, fail('plans'));
    }
  };

  function itemWrite(next) {
    // Local first, then the server.
    var list = items();
    var i = list.findIndex(function (x) { return x.id === next.id; });
    if (i >= 0) list[i] = next; else list.push(next);
    state.healthCheckItems = list;
    try { save(); } catch (e) {}
    if (window._dlFixture || !window._db || !window._fbSDK) return Promise.resolve();
    var body = JSON.parse(JSON.stringify(next)); delete body.id;
    return window._fbSDK.setDoc(window._fbSDK.doc(window._db, 'healthCheckItems', next.id), body);
  }

  // Server-side merge so two phones on the same check do not clobber each other.
  function itemTx(id, change) {
    var local = findItem(id);
    if (!local) return Promise.reject(new Error('That address is gone.'));
    var applied = change(local);
    if (!applied.ok) return Promise.reject(new Error(applied.error));
    var list = items();
    var idx = list.findIndex(function (x) { return x.id === id; });
    if (idx >= 0) list[idx] = applied.item;
    try { save(); } catch (e) {}
    if (window._dlFixture || !window._db || !window._fbSDK || !window._fbSDK.runTransaction) return Promise.resolve(applied.item);
    var sdk = window._fbSDK;
    var ref = sdk.doc(window._db, 'healthCheckItems', id);
    return sdk.runTransaction(window._db, function (tx) {
      return tx.get(ref).then(function (snap) {
        if (!snap.exists()) throw new Error('That check is not on the server yet.');
        var server = snap.data() || {}; server.id = id;
        var again = change(server);
        if (!again.ok) throw new Error(again.error);
        if (again.duplicate) return;
        var body = JSON.parse(JSON.stringify(again.item)); delete body.id;
        tx.set(ref, body);
      });
    }).then(function () { return applied.item; }).catch(function (err) {
      if (idx >= 0) list[idx] = local;
      try { save(); } catch (e) {}
      throw err;
    });
  }

  // ── Crew: what lands today ──
  function activeCheckRows(dayISO) {
    var routes = state.routes || [];
    return checks().filter(function (c) { return c && c.status !== 'closed'; }).map(function (c) {
      return { check: c, st: H().checkState(c, items(), routes, dayISO) };
    });
  }
  function todaysChecks() {
    var today = todayISO();
    return activeCheckRows(today).filter(function (r) {
      return r.st.date === today && r.st.state !== 'done' && r.st.state !== 'flagged';
    });
  }
  function progressText(sum) {
    return sum.done + '/' + sum.total + ' ' + tr('addresses checked');
  }
  function crewCard(r, compact) {
    var s = r.st.summary;
    return '<button class="hc-btn" onclick="openHealthCheck(\'' + esc(r.check.id) + '\')" style="background:var(--bg3);border:none;">'
      + '<div class="hc-row"><div style="font-weight:800;font-size:14px;">🌱 ' + checkName(r.check) + '</div>'
      + '<div style="font-size:12px;font-weight:800;color:var(--green);white-space:nowrap;">' + s.done + '/' + s.total + '</div></div>'
      + (compact ? '' : '<div class="hc-muted">' + esc(r.check.propertyName || '') + '</div>')
      + '</button>';
  }

  // Banner on the crew home screen, next to PROJECTS TODAY.
  window.healthFieldBannerHtml = function (route) {
    ensureStyles(); ensureArrays();
    window.healthEnsureListeners();
    var rows = todaysChecks();
    if (route && Array.isArray(route.stops)) {
      var ids = {}; route.stops.forEach(function (s) { if (s && s.propId) ids[s.propId] = 1; });
      var mine = rows.filter(function (r) { return ids[r.check.propertyId]; });
      if (mine.length) rows = mine;
    }
    if (!rows.length) return '';
    return '<div class="hc-box"><div style="font-size:11px;font-weight:800;color:var(--green);letter-spacing:1px;margin-bottom:8px;">🌱 ' + tr('PLANT HEALTH CHECK') + '</div>'
      + rows.map(function (r) { return crewCard(r, false); }).join('')
      + '<div class="hc-muted">' + tr('Photo of the plants at this address, then pick one.') + '</div></div>';
  };

  // Task inside the route stop for that property.
  window.healthStopTaskHtml = function (propId) {
    ensureStyles(); ensureArrays();
    var rows = todaysChecks().filter(function (r) { return r.check.propertyId === propId; });
    if (!rows.length) return '';
    return '<div class="hc-box" style="margin-bottom:10px;"><div style="font-size:10px;font-weight:800;color:var(--green);letter-spacing:1px;margin-bottom:6px;">🌱 ' + tr('PLANT HEALTH CHECK') + ' · ' + tr('On this stop today') + '</div>'
      + rows.map(function (r) { return crewCard(r, true); }).join('') + '</div>';
  };

  // Top of the crew Projects tab: today, then anything this week not done.
  window.healthCrewListHtml = function () {
    ensureStyles(); ensureArrays();
    window.healthEnsureListeners();
    var today = todayISO();
    var rows = activeCheckRows(today).filter(function (r) {
      if (r.st.state === 'done' || r.st.state === 'flagged') return false;
      return r.st.date && r.st.date <= today && r.st.date >= H().addDays(today, -6);
    });
    if (!rows.length) return '';
    return '<div class="hc-box"><div style="font-size:11px;font-weight:800;color:var(--green);letter-spacing:1px;margin-bottom:8px;">🌱 ' + tr('PLANT HEALTH CHECKS') + '</div>'
      + rows.map(function (r) { return crewCard(r, false); }).join('') + '</div>';
  };

  // ── Overlay screens ──
  function overlay() {
    var el = document.getElementById('hc-overlay');
    if (!el) { el = document.createElement('div'); el.id = 'hc-overlay'; document.body.appendChild(el); }
    return el;
  }
  window.closeHealthOverlay = function () {
    var el = document.getElementById('hc-overlay'); if (el) el.remove();
    window._hcScreen = null;
    rerender();
  };
  function typing() {
    var el = document.activeElement;
    return !!(el && el.closest && el.closest('#hc-overlay') && /INPUT|TEXTAREA|SELECT/.test(el.tagName));
  }
  function paintScreen() {
    var s = window._hcScreen;
    if (!s || typing() || window._hcBusy) return;
    if (s.type === 'check') paintCheck(s.id);
    else if (s.type === 'item') paintItem(s.id);
    else if (s.type === 'history') paintHistory(s.id);
  }
  window.openHealthCheck = function (id) {
    ensureStyles();
    window._hcScreen = { type: 'check', id: id };
    paintCheck(id);
  };
  window.openHealthItem = function (id) {
    ensureStyles();
    window._hcScreen = { type: 'item', id: id };
    window._hcFlagDraft = null;
    paintItem(id);
  };

  function resultChip(it) {
    if (it.result === 'ok') return '<span class="hc-chip hc-ok">✓ ' + tr('Looks good') + '</span>';
    if (it.result === 'flag') return '<span class="hc-chip hc-flag">⚑ ' + esc(issueLabel(it.issueType)) + '</span>';
    if ((it.photos || []).length) return '<span class="hc-chip hc-due">📷 ' + (it.photos || []).length + '</span>';
    return '<span class="hc-chip hc-wait">' + tr('To do') + '</span>';
  }

  function paintCheck(id) {
    var c = findCheck(id);
    var el = overlay();
    if (!c) { el.innerHTML = '<button class="btn btn-outline" onclick="closeHealthOverlay()">' + tr('Back') + '</button>'; return; }
    var list = H().itemsFor(id, items());
    var st = H().checkState(c, items(), state.routes || [], todayISO());
    var sum = st.summary;
    var html = '<div class="hc-row" style="align-items:flex-start;margin-bottom:10px;"><div>'
      + '<div class="hc-muted">' + esc(fmtDay(st.date) || '') + '</div>'
      + '<div style="font-size:20px;font-weight:800;line-height:1.2;">🌱 ' + checkName(c) + '</div>'
      + '<div class="hc-muted" style="margin-top:4px;">' + esc(progressText(sum)) + (sum.flagged ? ' · <b style="color:var(--red);">⚑ ' + sum.flagged + '</b>' : '') + '</div>'
      + '</div><button class="close-btn" onclick="closeHealthOverlay()" aria-label="Close">✕</button></div>';
    html += '<div class="pj-bar" style="height:6px;background:var(--bg4);border-radius:6px;overflow:hidden;margin-bottom:12px;"><div style="height:100%;width:' + (sum.total ? Math.round(sum.done / sum.total * 100) : 0) + '%;background:var(--green);"></div></div>';
    if (sum.complete) html += '<div class="card" style="color:var(--green);font-weight:800;margin-bottom:10px;">' + tr('All addresses checked. Thank you!') + '</div>';
    html += list.map(function (it) {
      return '<button class="hc-btn" onclick="openHealthItem(\'' + esc(it.id) + '\')"><div class="hc-row"><div style="font-weight:800;">' + esc(it.stopLabel) + '</div>' + resultChip(it) + '</div></button>';
    }).join('');
    el.innerHTML = html;
  }

  function installPhoto(it) {
    var sec = (state.projectSections || []).find(function (s) { return s && s.id === it.sectionId; });
    var list = sec && Array.isArray(sec.afterPhotos) ? sec.afterPhotos : [];
    return list.length ? list[list.length - 1] : null;
  }

  function uploadState(id) { return (window._hcUpload || {})[id] || null; }
  function setUpload(id, patch) {
    window._hcUpload = window._hcUpload || {};
    if (patch === null) { delete window._hcUpload[id]; return; }
    window._hcUpload[id] = Object.assign(window._hcUpload[id] || {}, patch);
  }

  function nextOpen(it) {
    var list = H().itemsFor(it.checkId, items());
    var i = list.findIndex(function (x) { return x.id === it.id; });
    for (var k = 1; k <= list.length; k++) {
      var n = list[(i + k) % list.length];
      if (n && !n.result) return n;
    }
    return null;
  }

  function paintItem(id) {
    var it = findItem(id);
    var el = overlay();
    if (!it) { el.innerHTML = '<button class="btn btn-outline" onclick="closeHealthOverlay()">' + tr('Back') + '</button>'; return; }
    var c = findCheck(it.checkId) || { name: '', seq: 0 };
    var photos = it.photos || [];
    var inst = installPhoto(it);
    var up = uploadState(id);
    var draft = window._hcFlagDraft && window._hcFlagDraft.id === id ? window._hcFlagDraft : null;
    var html = '<div class="hc-row" style="align-items:flex-start;margin-bottom:10px;"><div>'
      + '<button onclick="openHealthCheck(\'' + esc(it.checkId) + '\')" style="background:none;border:none;color:var(--blue);font-weight:700;padding:0 0 6px;cursor:pointer;">← ' + checkName(c) + '</button>'
      + '<div style="font-size:22px;font-weight:800;">' + esc(it.stopLabel) + '</div></div>'
      + '<button class="close-btn" onclick="closeHealthOverlay()" aria-label="Close">✕</button></div>';
    if (inst) {
      html += '<div class="card" style="padding:10px;margin-bottom:10px;"><div class="hc-muted" style="font-weight:800;letter-spacing:.6px;margin-bottom:6px;">' + tr('Installed').toUpperCase() + '</div>'
        + '<img class="hc-shot" style="max-height:180px;" src="' + esc(inst.url) + '" alt="" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'"></div>';
    }
    html += '<div class="card" style="padding:10px;margin-bottom:10px;">';
    html += '<div class="hc-muted" style="margin-bottom:8px;">' + tr('Photo of the plants at this address, then pick one.') + '</div>';
    if (photos.length) {
      html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">' + photos.map(function (p) {
        return '<img class="hc-shot" src="' + esc(p.url) + '" alt="" referrerpolicy="no-referrer">';
      }).join('') + '</div>';
    }
    var cam = 'hc-cam-' + id, lib = 'hc-lib-' + id;
    if (photos.length < 4) {
      html += '<input class="hc-file" id="' + cam + '" type="file" accept="image/*" capture="environment" onchange="healthOnPhoto(\'' + esc(id) + '\',this)">'
        + '<input class="hc-file" id="' + lib + '" type="file" accept="image/*" onchange="healthOnPhoto(\'' + esc(id) + '\',this)">'
        + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">'
        + '<button class="btn ' + (photos.length ? 'btn-outline' : 'btn-green') + '" style="min-height:52px;" onclick="document.getElementById(\'' + cam + '\').click()">📷 ' + tr('Camera') + '</button>'
        + '<button class="btn btn-outline" style="min-height:52px;" onclick="document.getElementById(\'' + lib + '\').click()">' + tr('Library') + '</button></div>';
    }
    if (up) {
      var pct = Math.round((up.progress || 0) * 100);
      html += '<div style="margin-top:8px;"><div style="height:6px;background:var(--bg4);border-radius:6px;overflow:hidden;"><div style="height:100%;width:' + pct + '%;background:' + (up.error ? 'var(--red)' : 'var(--green)') + ';"></div></div>'
        + '<div class="hc-muted" style="margin-top:4px;">' + esc(up.error ? tr('Photo did not upload') + ' — ' + up.error : tr('Uploading') + ' ' + pct + '%') + '</div>'
        + (up.error && up.blob ? '<button class="btn btn-outline" style="margin-top:6px;min-height:44px;width:100%;" onclick="healthRetryUpload(\'' + esc(id) + '\')">' + tr('Retry upload') + '</button>' : '')
        + '</div>';
    }
    html += '</div>';

    var ready = photos.length > 0;
    if (it.result && !draft && !window._hcEdit) {
      html += '<div class="card" style="margin-bottom:10px;">' + resultChip(it)
        + (it.note ? '<div style="margin-top:6px;font-size:14px;">' + esc(it.note) + '</div>' : '')
        + '<div class="hc-muted" style="margin-top:6px;">' + esc(it.checkedBy || '') + (it.checkedAt ? ' · ' + esc(fmtWhen(it.checkedAt)) : '') + '</div>'
        + (isManager() ? '' : '<button class="btn btn-outline" style="margin-top:8px;min-height:44px;width:100%;" onclick="healthEditResult(\'' + esc(id) + '\')">' + tr('Change answer') + '</button>')
        + '</div>';
    } else if (!isManager() || window._dlFixture) {
      html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;' + (ready ? '' : 'opacity:.45;') + '">'
        + '<button class="btn btn-green hc-big" ' + (ready ? '' : 'disabled') + ' onclick="healthLooksGood(\'' + esc(id) + '\')">✓ ' + tr('Looks good') + '</button>'
        + '<button class="btn hc-big" style="background:rgba(248,81,73,.15);color:var(--red);border:1px solid rgba(248,81,73,.4);" ' + (ready ? '' : 'disabled') + ' onclick="healthStartFlag(\'' + esc(id) + '\')">⚑ ' + tr('Flag issue') + '</button></div>';
      if (!ready) html += '<div class="hc-muted" style="margin-top:6px;text-align:center;">' + tr('Take a photo first.') + '</div>';
      if (draft) {
        html += '<div class="card" style="margin-top:10px;border:1px solid rgba(248,81,73,.35);"><div style="font-weight:800;margin-bottom:8px;">' + tr('What is wrong?') + '</div>'
          + '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">' + H().ISSUE_TYPES.map(function (k) {
            return '<button class="hc-pill' + (draft.type === k ? ' on' : '') + '" onclick="healthPickIssue(\'' + esc(id) + '\',\'' + k + '\')">' + esc(issueLabel(k)) + '</button>';
          }).join('') + '</div>'
          + '<label class="hc-muted">' + tr('Note') + '</label><textarea class="inp" id="hc-note" style="min-height:80px;margin:4px 0 10px;">' + esc(draft.note || '') + '</textarea>'
          + '<button class="btn hc-big" style="background:var(--red);color:#fff;border:none;" onclick="healthSendFlag(\'' + esc(id) + '\')">' + tr('Send flag') + '</button></div>';
      }
    }
    var nx = nextOpen(it);
    if (nx && it.result) html += '<button class="btn btn-outline" style="width:100%;min-height:52px;margin-top:12px;" onclick="openHealthItem(\'' + esc(nx.id) + '\')">' + tr('Next home') + ' → ' + esc(nx.stopLabel) + '</button>';
    el.innerHTML = html;
  }

  function compress(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('Could not read that photo.')); };
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var max = 1280, w = img.width, h = img.height;
          if (w > max || h > max) { if (w >= h) { h = Math.round(h * max / w); w = max; } else { w = Math.round(w * max / h); h = max; } }
          var cv = document.createElement('canvas'); cv.width = Math.max(1, w); cv.height = Math.max(1, h);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          cv.toBlob(function (b) { b ? resolve(b) : reject(new Error('Could not compress that photo.')); }, 'image/jpeg', 0.72);
        };
        img.onerror = function () { reject(new Error('That file is not a photo the phone can use.')); };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }
  function toDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader(); r.onload = function () { resolve(r.result); }; r.onerror = reject; r.readAsDataURL(blob);
    });
  }
  function upload(blob, path, onProgress) {
    if (window._dlFixture) { onProgress(1); return toDataUrl(blob); }
    var sdk = window._fbSDK;
    if (!window._storage || !sdk || !sdk.ref || !sdk.uploadBytesResumable) return Promise.reject(new Error('Storage is still connecting. Retry in a moment.'));
    return new Promise(function (resolve, reject) {
      var task = sdk.uploadBytesResumable(sdk.ref(window._storage, path), blob, { contentType: 'image/jpeg' });
      task.on('state_changed', function (s) { if (s.totalBytes) onProgress(s.bytesTransferred / s.totalBytes); },
        function (err) { reject(new Error((err && (err.code || err.message)) || 'Upload failed.')); },
        function () { sdk.getDownloadURL(task.snapshot.ref).then(resolve, reject); });
    });
  }
  function rand() { return Math.random().toString(36).slice(2, 12).replace(/[^a-z0-9]/g, 'x').padEnd(8, '0'); }

  function sendPhoto(id, blob) {
    var it = findItem(id);
    if (!it) return;
    var path = 'projects/' + it.projectId + '/' + it.sectionId + '/health_' + rand() + '.jpg';
    window._hcBusy = true;
    setUpload(id, { progress: 0, error: '', blob: blob });
    paintItemForce(id);
    upload(blob, path, function (p) { setUpload(id, { progress: p }); var bar = document.querySelector('#hc-overlay [style*="background:var(--green)"]'); if (bar) bar.style.width = Math.round(p * 100) + '%'; })
      .then(function (url) {
        return itemTx(id, function (cur) { return H().addPhoto(cur, { url: url, path: path, at: new Date().toISOString(), by: who() }); });
      })
      .then(function () { setUpload(id, null); window._hcBusy = false; toast(tr('Photo saved')); paintItemForce(id); })
      .catch(function (err) { setUpload(id, { error: (err && err.message) || 'Upload failed.' }); window._hcBusy = false; paintItemForce(id); });
  }
  function paintItemForce(id) { if (window._hcScreen && window._hcScreen.type === 'item' && window._hcScreen.id === id) paintItem(id); }

  window.healthOnPhoto = function (id, input) {
    var f = input && input.files && input.files[0];
    if (!f) return;
    input.value = '';
    compress(f).then(function (blob) { sendPhoto(id, blob); }).catch(function (e) { toast(e.message); });
  };
  window.healthRetryUpload = function (id) {
    var up = uploadState(id);
    if (up && up.blob) sendPhoto(id, up.blob);
  };
  window.healthEditResult = function (id) { window._hcEdit = true; paintItem(id); window._hcEdit = false; };

  window.healthLooksGood = function (id) {
    itemTx(id, function (cur) { return H().setResult(cur, { result: 'ok', by: who(), at: new Date().toISOString(), flagId: cur.flagId || '' }); })
      .then(function () {
        toast('✓ ' + tr('Saved'));
        var it = findItem(id); var nx = it && nextOpen(it);
        if (nx) openHealthItem(nx.id); else openHealthCheck(it ? it.checkId : '');
      })
      .catch(function (e) { toast(tr(e.message)); });
  };
  window.healthStartFlag = function (id) {
    var it = findItem(id);
    if (!it || !(it.photos || []).length) { toast(tr('Take a photo first.')); return; }
    window._hcFlagDraft = { id: id, type: it.issueType || '', note: it.note || '' };
    paintItem(id);
    setTimeout(function () { var n = document.getElementById('hc-note'); if (n) n.scrollIntoView({ block: 'center' }); }, 30);
  };
  window.healthPickIssue = function (id, type) {
    var n = document.getElementById('hc-note');
    window._hcFlagDraft = { id: id, type: type, note: n ? n.value : '' };
    paintItem(id);
  };
  window.healthSendFlag = function (id) {
    var d = window._hcFlagDraft || {};
    var note = ((document.getElementById('hc-note') || {}).value || '').trim();
    if (!d.type) { toast(tr('Pick what is wrong.')); return; }
    if (!note) { toast(tr('Add a note.')); return; }
    if (H().hasMoney(note)) { toast(tr('Leave prices out of the note.')); return; }
    var flagId = (typeof uid === 'function' ? uid() : String(Date.now())).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
    var at = new Date().toISOString();
    itemTx(id, function (cur) { return H().setResult(cur, { result: 'flag', issueType: d.type, note: note, by: who(), at: at, flagId: flagId }); })
      .then(function (saved) {
        var c = findCheck(saved.checkId);
        if (c) {
          var flag = H().flagFor(saved, c, { id: flagId, by: who(), dateText: new Date().toLocaleDateString('en-US') });
          state.flags = state.flags || [];
          state.flags.push(flag);
          try { save(); } catch (e) {}
          if (typeof gsSave === 'function' && !window._dlFixture) gsSave('flags', flag);
        }
        window._hcFlagDraft = null;
        toast('⚑ ' + tr('Problem sent'));
        var nx = nextOpen(saved);
        if (nx) openHealthItem(nx.id); else openHealthCheck(saved.checkId);
      })
      .catch(function (e) { toast(tr(e.message)); });
  };

  // ── Manager ──
  function stateChip(st) {
    var map = {
      done: ['hc-ok', 'Done'], flagged: ['hc-flag', 'Flagged'], today: ['hc-due', 'Today'], due: ['hc-due', 'This week'],
      overdue: ['hc-flag', 'Overdue'], in_progress: ['hc-due', 'In progress'], upcoming: ['hc-wait', 'Upcoming'],
      needs_day: ['hc-need', 'Needs a day'], not_on_route: ['hc-need', 'Not on a route']
    };
    var m = map[st] || ['hc-wait', st];
    return '<span class="hc-chip ' + m[0] + '">' + m[1] + '</span>';
  }
  function projectSections(projectId) {
    return (state.projectSections || []).filter(function (s) { return s && s.projectId === projectId; });
  }
  function propertyOf(id) { return (state.properties || []).find(function (p) { return p && p.id === id; }) || null; }
  function checksOf(projectId) {
    return checks().filter(function (c) { return c.projectId === projectId; }).sort(function (a, b) { return a.seq - b.seq; });
  }

  window.healthProjectPanelHtml = function (project) {
    if (!isManager() || !project) return '';
    ensureStyles(); ensureArrays(); window.healthEnsureListeners();
    var plan = plans()[project.id];
    var list = checksOf(project.id);
    if (!plan && !list.length) return enablePanel(project);
    var today = todayISO();
    var active = H().planActive(plan || { enabled: true, endsOn: '' }, today);
    var rows = list.map(function (c) { return { c: c, st: H().checkState(c, items(), state.routes || [], today) }; });
    var html = '<div class="card" style="margin-top:12px;"><div class="hc-row"><div style="font-size:11px;font-weight:800;letter-spacing:1px;color:var(--green);">🌱 PLANT HEALTH CHECKS</div>'
      + (active ? '' : '<span class="hc-chip hc-wait">Ended · kept for records</span>') + '</div>';
    html += '<div class="hc-muted" style="margin-top:4px;">From the install on ' + esc(fmtDay(plan ? plan.baseDate : (list[0] && list[0].baseDate))) + '. Each check rides on the normal ' + esc((plan && plan.serviceDays && plan.serviceDays.length) ? plan.serviceDays.join('/') : 'service') + ' visit. Months 1, 2, 3, 6, 9, 12.</div>';
    html += '<div class="hc-tl">' + rows.map(function (r) {
      var s = r.st.summary;
      return '<div><div style="font-weight:800;font-size:12px;">' + r.c.months + ' mo</div>'
        + '<div style="font-size:11px;margin:2px 0 4px;">' + esc(r.st.date ? fmtDay(r.st.date).replace(/, \d{4}$/, '') : '—') + '</div>'
        + stateChip(r.st.state)
        + '<div class="hc-muted" style="margin-top:4px;">' + s.done + '/' + s.total + (s.flagged ? ' · <b style="color:var(--red);">⚑' + s.flagged + '</b>' : '') + '</div></div>';
    }).join('') + '</div>';
    rows.forEach(function (r) {
      if (r.st.state === 'needs_day' || r.st.state === 'not_on_route') {
        html += '<div class="hc-row" style="margin-top:8px;"><div class="hc-muted">Check ' + r.c.seq + ' (' + r.c.months + ' mo, week of ' + esc(fmtDay(r.c.weekStart)) + ') '
          + (r.st.state === 'needs_day' ? 'needs a service day.' : 'is not on a route that week.') + '</div>'
          + '<input type="date" class="inp" style="width:auto;margin:0;min-height:36px;" value="' + esc(r.c.scheduledDate || '') + '" onchange="healthSetDay(\'' + esc(r.c.id) + '\',this.value)"></div>';
      }
    });
    var flags = [];
    rows.forEach(function (r) { H().itemsFor(r.c.id, items()).forEach(function (it) { if (it.result === 'flag') flags.push({ c: r.c, it: it }); }); });
    if (flags.length) {
      html += '<div style="margin-top:12px;font-size:11px;font-weight:800;letter-spacing:1px;color:var(--red);">FLAGS</div>';
      html += flags.map(function (f) {
        var ph = (f.it.photos || [])[f.it.photos.length - 1];
        return '<div style="display:grid;grid-template-columns:64px 1fr;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--border);">'
          + (ph ? '<img class="hc-thumb" src="' + esc(ph.url) + '" alt="" onclick="typeof openPhoto===\'function\'&&openPhoto(\'' + esc(ph.url) + '\',\'' + esc(f.it.stopLabel) + '\')">' : '<div class="hc-thumb"></div>')
          + '<div><div style="font-weight:800;">' + esc(f.it.stopLabel) + ' · <span style="color:var(--red);">' + esc(H().ISSUE_LABELS[f.it.issueType] || '') + '</span></div>'
          + '<div class="hc-muted">' + esc(f.it.note) + ' · check ' + f.c.seq + ' · ' + esc(f.it.checkedBy || '') + '</div>'
          + (f.it.fixWorkOrderId
            ? '<div class="hc-muted" style="color:var(--green);margin-top:4px;">✓ Fix work order created</div>'
            : '<button class="btn-sm" style="margin-top:6px;background:rgba(63,185,80,.12);color:var(--green);border:1px solid rgba(63,185,80,.3);min-height:36px;" onclick="healthCreateFix(\'' + esc(f.it.id) + '\')">+ Fix work order</button>')
          + '</div></div>';
      }).join('');
    }
    html += '<div class="pj-actions" style="margin-top:12px;">'
      + '<button class="btn btn-outline" onclick="openHealthHistory(\'' + esc(project.id) + '\')">Photo history</button>';
    rows.forEach(function (r) {
      if (r.st.summary.done) html += '<button class="btn btn-outline" onclick="openHealthCheck(\'' + esc(r.c.id) + '\')">Open check ' + r.c.seq + ' (' + r.c.months + ' mo)</button>';
    });
    rows.forEach(function (r) {
      if (r.st.summary.done) html += '<button class="btn btn-outline" onclick="showHealthReport(\'' + esc(r.c.id) + '\')">Client report · check ' + r.c.seq + '</button>';
    });
    if (plan && plan.enabled !== false && active) html += '<button class="btn btn-outline" style="color:var(--text3);" onclick="healthTurnOff(\'' + esc(project.id) + '\')">Stop health checks (keeps the records)</button>';
    html += '</div></div>';
    return html;
  };

  function enablePanel(project) {
    var secs = projectSections(project.id);
    var complete = H().installComplete(secs);
    var install = H().looksLikeInstall(project);
    var skipped = false;
    try { skipped = localStorage.getItem('dl_hc_skip_' + project.id) === '1'; } catch (e) {}
    if (!complete) {
      return '<div class="card" style="margin-top:12px;"><div style="font-size:11px;font-weight:800;letter-spacing:1px;color:var(--text3);">🌱 PLANT HEALTH CHECKS</div>'
        + '<div class="hc-muted" style="margin-top:4px;">' + (install ? 'Turns on when every home or section is done.' : 'Available once the job is done.') + '</div></div>';
    }
    if (skipped) {
      return '<button class="btn btn-outline" style="margin-top:12px;width:100%;" onclick="healthUnskip(\'' + esc(project.id) + '\')">🌱 Set up plant health checks</button>';
    }
    var base = (window._hcDraftBase && window._hcDraftBase[project.id]) || H().defaultBaseDate(project, secs);
    var day = (window._hcDraftDay && window._hcDraftDay[project.id]) || '';
    var prev = H().plan({ project: project, sections: secs, property: propertyOf(project.propertyId), routes: state.routes || [], today: todayISO(), baseDate: base, serviceDay: day });
    var sched = prev.ok ? prev.schedule : { days: [] };
    var html = '<div class="card" style="margin-top:12px;border:1px solid ' + (install ? 'rgba(63,185,80,.45)' : 'var(--border)') + ';">'
      + '<div style="font-size:11px;font-weight:800;letter-spacing:1px;color:var(--green);">🌱 PLANT HEALTH CHECKS' + (install ? ' · RECOMMENDED' : '') + '</div>'
      + '<div style="font-size:14px;margin-top:6px;line-height:1.45;">' + (install ? 'This install is done. Turn on 12 months of follow-up checks?' : 'Track this job for 12 months?')
      + ' A team member photographs every address and taps Looks good or Flag issue. Flags come to you with the photo.</div>'
      + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;">'
      + '<div><label class="hc-muted">Install date</label><input type="date" class="inp" style="margin:4px 0 0;" value="' + esc(base) + '" onchange="healthDraft(\'' + esc(project.id) + '\',\'base\',this.value)"></div>'
      + '<div><label class="hc-muted">Service day</label><select class="inp" style="margin:4px 0 0;" onchange="healthDraft(\'' + esc(project.id) + '\',\'day\',this.value)">'
      + '<option value="">Auto' + (sched.days && sched.days.length ? ' (' + esc(sched.days.join('/')) + ')' : '') + '</option>'
      + ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(function (d) { return '<option' + (day === d ? ' selected' : '') + '>' + d + '</option>'; }).join('')
      + '</select></div></div>';
    if (prev.ok) {
      html += '<div class="hc-muted" style="margin-top:8px;">' + (sched.source === 'routes' ? 'Service days from the last 8 weeks of routes.' : sched.source === 'property' ? 'Service days from the property.' : sched.source === 'manager' ? 'Day you picked.' : 'No regular service day found. Checks show "Needs a day" until you pick one.') + '</div>';
      html += '<div class="hc-tl">' + prev.checks.map(function (c) {
        return '<div><div style="font-weight:800;font-size:12px;">' + c.months + ' mo</div><div style="font-size:11px;">' + esc(c.scheduledDate ? fmtDay(c.scheduledDate).replace(/, \d{4}$/, '') : 'Needs a day') + '</div></div>';
      }).join('') + '</div>';
      html += '<div class="hc-muted" style="margin-top:6px;">' + prev.checks[0].itemCount + (prev.checks[0].itemCount === 1 ? ' address' : ' addresses') + ' per check · General Team</div>';
    } else {
      html += '<div class="hc-muted" style="margin-top:8px;color:var(--yellow);">' + esc(prev.error) + '</div>';
    }
    html += '<div style="display:grid;grid-template-columns:2fr 1fr;gap:8px;margin-top:10px;">'
      + '<button class="btn btn-green" style="min-height:48px;" ' + (prev.ok ? '' : 'disabled') + ' onclick="healthEnable(\'' + esc(project.id) + '\')">Turn on health checks</button>'
      + '<button class="btn btn-outline" style="min-height:48px;" onclick="healthSkip(\'' + esc(project.id) + '\')">Not for this job</button></div></div>';
    return html;
  }

  function repaintProject(projectId) {
    try { if (typeof openProject === 'function' && window._pjScreen && window._pjScreen.id === projectId) openProject(projectId); } catch (e) {}
  }
  window.healthDraft = function (projectId, key, value) {
    var bag = key === 'base' ? (window._hcDraftBase = window._hcDraftBase || {}) : (window._hcDraftDay = window._hcDraftDay || {});
    bag[projectId] = value;
    repaintProject(projectId);
  };
  window.healthSkip = function (projectId) { try { localStorage.setItem('dl_hc_skip_' + projectId, '1'); } catch (e) {} repaintProject(projectId); };
  window.healthUnskip = function (projectId) { try { localStorage.removeItem('dl_hc_skip_' + projectId); } catch (e) {} repaintProject(projectId); };

  window.healthEnable = function (projectId) {
    if (!isManager()) return;
    var project = (state.projects || []).find(function (p) { return p.id === projectId; });
    if (!project) return;
    var out = H().plan({
      project: project, sections: projectSections(projectId), property: propertyOf(project.propertyId),
      routes: state.routes || [], today: todayISO(),
      baseDate: (window._hcDraftBase || {})[projectId], serviceDay: (window._hcDraftDay || {})[projectId] || '',
      createdBy: 'Manager', now: new Date().toISOString()
    });
    if (!out.ok) { toast(out.error); return; }
    ensureArrays();
    window._healthPlansById[projectId] = out.plan;
    state.healthChecks = checks().filter(function (c) { return c.projectId !== projectId; }).concat(out.checks);
    state.healthCheckItems = items().filter(function (i) { return i.projectId !== projectId; }).concat(out.items);
    try { save(); } catch (e) {}
    repaintProject(projectId);
    if (window._dlFixture || !window._db || !window._fbSDK) { toast('🌱 Health checks on'); return; }
    var sdk = window._fbSDK, db = window._db;
    var batch = sdk.writeBatch(db);
    function strip(o) { var b = JSON.parse(JSON.stringify(o)); delete b.id; return b; }
    batch.set(sdk.doc(db, 'healthPlans', projectId), strip(out.plan));
    out.checks.forEach(function (c) { batch.set(sdk.doc(db, 'healthChecks', c.id), strip(c)); });
    out.items.forEach(function (i) { batch.set(sdk.doc(db, 'healthCheckItems', i.id), strip(i)); });
    batch.commit().then(function () { toast('🌱 Health checks on · 6 checks scheduled'); })
      .catch(function (err) { toast('Not saved on the server: ' + ((err && err.code) || 'error') + '. The health check rules may not be published yet.'); });
  };

  window.healthSetDay = function (checkId, iso) {
    var c = findCheck(checkId);
    if (!c || !isManager()) return;
    if (iso && !H().validDate(iso)) return;
    var next = Object.assign({}, c, { scheduledDate: iso || '', dayStatus: iso ? 'scheduled' : 'needs_day', serviceDay: iso ? H().weekdayOf(iso) : '', daySource: 'manager', updatedAt: new Date().toISOString() });
    if (iso) next.weekStart = H().weekStart(iso);
    var list = checks(); list[list.indexOf(c)] = next;
    var its = H().itemsFor(checkId, items());
    its.forEach(function (it) { it.scheduledDate = next.scheduledDate; });
    try { save(); } catch (e) {}
    repaintProject(c.projectId);
    if (window._dlFixture || !window._db) return;
    var sdk = window._fbSDK, b = sdk.writeBatch(window._db);
    var body = JSON.parse(JSON.stringify(next)); delete body.id;
    b.set(sdk.doc(window._db, 'healthChecks', checkId), body);
    its.forEach(function (it) { var x = JSON.parse(JSON.stringify(it)); delete x.id; b.set(sdk.doc(window._db, 'healthCheckItems', it.id), x); });
    b.commit().then(function () { toast('Day saved'); }).catch(function () { toast('Day not saved on the server.'); });
  };

  window.healthTurnOff = function (projectId) {
    if (!isManager()) return;
    if (!confirm('Stop the remaining health checks? Photos and flags already taken are kept.')) return;
    var plan = Object.assign({}, plans()[projectId] || {}, { enabled: false, updatedAt: new Date().toISOString() });
    window._healthPlansById[projectId] = plan;
    var today = todayISO();
    var closing = checksOf(projectId).filter(function (c) { return !H().summarize(c, items()).complete && (c.scheduledDate || c.dueDate) >= today; });
    closing.forEach(function (c) { c.status = 'closed'; c.closedAt = new Date().toISOString(); });
    repaintProject(projectId);
    if (window._dlFixture || !window._db) return;
    var sdk = window._fbSDK, b = sdk.writeBatch(window._db);
    var pb = JSON.parse(JSON.stringify(plan)); delete pb.id;
    b.set(sdk.doc(window._db, 'healthPlans', projectId), pb);
    closing.forEach(function (c) { var x = JSON.parse(JSON.stringify(c)); delete x.id; b.set(sdk.doc(window._db, 'healthChecks', c.id), x); });
    b.commit().catch(function () { toast('Not saved on the server.'); });
  };

  function villageFor(prop, unitId) {
    var v = prop && prop.community && Array.isArray(prop.community.villages) ? prop.community.villages : [];
    for (var i = 0; i < v.length; i++) {
      var hit = (v[i].addresses || []).some(function (a) { return a && (a.id === unitId || a.unitId === unitId); });
      if (hit) return String(v[i].name || '').replace(/^Village\s*/i, '');
    }
    return '';
  }

  window.healthCreateFix = function (itemId) {
    if (!isManager()) return;
    var it = findItem(itemId);
    var c = it && findCheck(it.checkId);
    if (!it || !c || it.fixWorkOrderId) return;
    var prop = propertyOf(c.propertyId);
    var sched = H().serviceDaysFor({ property: prop, propertyId: c.propertyId, routes: state.routes || [], today: todayISO() });
    var due = H().nextVisitAfter(sched, todayISO());
    var woId = 'wo_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    var wo = H().fixWorkOrder(it, c, { id: woId, dateText: new Date().toLocaleDateString('en-US'), dueDate: due, village: villageFor(prop, it.unitId) });
    state.workOrders = state.workOrders || [];
    state.workOrders.push(wo);
    try { save(); } catch (e) {}
    if (typeof gsSave === 'function' && !window._dlFixture) gsSave('workOrders', wo);
    var next = Object.assign({}, it, { fixWorkOrderId: woId });
    itemWrite(next).then(function () { toast('✓ Fix work order created' + (due ? ' for ' + fmtDay(due) : '')); })
      .catch(function () { toast('Work order made. The flag link did not save.'); });
    repaintProject(c.projectId);
  };

  // Photo history: one row per address, install photo + 6 checks.
  window.openHealthHistory = function (projectId) {
    ensureStyles();
    window._hcScreen = { type: 'history', id: projectId };
    paintHistory(projectId);
  };
  function paintHistory(projectId) {
    var el = overlay();
    var list = checksOf(projectId);
    var hist = H().history(list, items());
    var project = (state.projects || []).find(function (p) { return p.id === projectId; }) || {};
    var html = '<div class="hc-row" style="margin-bottom:10px;"><div><div style="font-size:20px;font-weight:800;">Photo history</div><div class="hc-muted">' + esc(project.name || '') + '</div></div>'
      + '<button class="close-btn" onclick="closeHealthOverlay()">✕</button></div>';
    html += '<div class="hc-hist-wrap"><div class="hc-hist" style="font-weight:800;color:var(--text3);margin-bottom:6px;"><div>Address</div><div>Install</div>'
      + list.map(function (c) { return '<div>' + c.months + ' mo</div>'; }).join('') + '</div>';
    hist.forEach(function (row) {
      var sec = (state.projectSections || []).find(function (s) { return s.projectId === projectId && s.stopKey === row.stopKey; });
      var inst = sec && (sec.afterPhotos || [])[(sec.afterPhotos || []).length - 1];
      html += '<div class="hc-hist" style="margin-bottom:6px;"><div style="font-weight:700;">' + esc(row.stopLabel) + '</div>'
        + '<div>' + (inst ? '<img class="hc-thumb" src="' + esc(inst.url) + '" alt="">' : '<div class="hc-thumb"></div>') + '</div>'
        + list.map(function (c) {
          var v = row.visits.find(function (x) { return x.seq === c.seq; });
          var ph = v && v.photos && v.photos[v.photos.length - 1];
          var ring = v && v.result === 'flag' ? 'outline:3px solid var(--red);' : v && v.result === 'ok' ? 'outline:2px solid var(--green);' : '';
          return '<div>' + (ph ? '<img class="hc-thumb" style="' + ring + '" src="' + esc(ph.url) + '" alt="" title="' + esc(v.result === 'flag' ? (H().ISSUE_LABELS[v.issueType] + ': ' + v.note) : 'Looks good') + '">' : '<div class="hc-thumb" style="display:flex;align-items:center;justify-content:center;color:var(--text4);">—</div>') + '</div>';
        }).join('') + '</div>';
    });
    html += '</div>';
    el.innerHTML = html;
  }

  // Client-facing plant health report (same look as the completion report).
  window.showHealthReport = function (checkId) {
    if (!isManager()) return;
    var c = findCheck(checkId);
    var project = c && (state.projects || []).find(function (p) { return p.id === c.projectId; });
    if (!c || !project) return;
    var built = H().clientReport(project, c, items(), {});
    if (!built.ok) { toast(built.error); return; }
    var r = built.report;
    var old = document.getElementById('pdf-print-overlay'); if (old) old.remove();
    var root = document.createElement('div');
    root.id = 'pdf-print-overlay';
    var html = '<div id="pdf-btns" style="position:sticky;top:0;z-index:2;display:flex;gap:8px;padding:10px;background:#f4f1ea;">'
      + '<button type="button" class="btn btn-green" style="flex:1;min-height:48px;" onclick="window.print()">Download PDF</button>'
      + '<button type="button" class="btn btn-outline" style="min-height:48px;background:#fff;" onclick="document.getElementById(\'pdf-print-overlay\').remove()">Close</button></div>';
    html += '<div class="pj-report-sheet">'
      + '<div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;border-bottom:3px solid #166534;padding-bottom:12px;">'
      + '<div><div style="font-size:22px;font-weight:800;">Diamond Landscapes</div><div style="font-size:12px;color:#444;margin-top:4px;">' + esc(r.email) + '</div></div>'
      + '<div style="font-size:11px;font-weight:800;letter-spacing:1px;color:#166534;text-align:right;">PLANT HEALTH REPORT</div></div>'
      + '<div style="margin-top:16px;"><div style="font-size:18px;font-weight:800;">' + esc(r.client) + '</div>'
      + '<div style="font-size:14px;margin-top:4px;">' + esc(r.title) + '</div>'
      + '<div style="font-size:13px;color:#444;margin-top:4px;">' + r.months + '-month check' + (r.dates.length ? ', ' + esc(r.dates.map(function (d) { return fmtDay(d); }).join(', ')) : '') + '</div>'
      + '<div style="font-size:13px;margin-top:4px;">' + esc(r.summary) + '</div></div>';
    html += '<div class="pj-report-photos" style="grid-template-columns:1fr 1fr 1fr;">' + r.rows.map(function (row) {
      return '<div><div style="font-size:12px;font-weight:800;">' + esc(row.address) + '</div>'
        + (row.photo ? '<img src="' + esc(row.photo.url) + '" alt="" style="height:150px;">' : '<div style="height:150px;background:#f3f4f6;border-radius:8px;"></div>')
        + '<div style="font-size:11px;font-weight:700;color:' + (row.good ? '#166534' : '#9a6700') + ';">' + esc(row.status) + '</div></div>';
    }).join('') + '</div></div>';
    root.innerHTML = html;
    document.body.appendChild(root);
  };

  // Summary strip at the top of the manager Projects list.
  window.healthManagerSummaryHtml = function () {
    if (!isManager()) return '';
    ensureStyles(); ensureArrays(); window.healthEnsureListeners();
    var today = todayISO();
    var weekEnd = H().addDays(H().weekStart(today), 6);
    var due = 0, needs = 0, flags = 0, open = [];
    checks().forEach(function (c) {
      var plan = plans()[c.projectId];
      if (plan && !H().planActive(plan, today)) return;
      if (c.status === 'closed') return;
      var st = H().checkState(c, items(), state.routes || [], today);
      if (st.state === 'needs_day' || st.state === 'not_on_route') needs++;
      if (st.date && st.date >= H().weekStart(today) && st.date <= weekEnd && !st.summary.complete) { due++; open.push(c); }
      H().itemsFor(c.id, items()).forEach(function (it) { if (it.result === 'flag' && !it.fixWorkOrderId) flags++; });
    });
    if (!due && !needs && !flags) return '';
    return '<div class="card" style="margin-bottom:12px;border:1px solid rgba(63,185,80,.35);"><div style="font-size:11px;font-weight:800;letter-spacing:1px;color:var(--green);margin-bottom:6px;">🌱 PLANT HEALTH CHECKS</div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;">'
      + '<span class="hc-chip hc-due">' + due + ' this week</span>'
      + '<span class="hc-chip ' + (flags ? 'hc-flag' : 'hc-wait') + '">' + flags + ' flag' + (flags === 1 ? '' : 's') + ' without a fix</span>'
      + '<span class="hc-chip ' + (needs ? 'hc-need' : 'hc-wait') + '">' + needs + ' need a day</span></div>'
      + open.slice(0, 3).map(function (c) { return '<button class="hc-btn" style="margin-top:8px;" onclick="openProject(\'' + esc(c.projectId) + '\')">' + esc(c.name) + '</button>'; }).join('')
      + '</div>';
  };

  // ── Local fixture: ?fixture=health on localhost (add &as=crew for the
  //    crew phone). TEST data only. Never starts Firebase or writes. ──
  window.startHealthFixture = function () {
    if (!window._dlFixture || window._dlFixtureName !== 'health' || !window.Projects) return;
    function swatch(label, color) {
      var c = document.createElement('canvas'); c.width = 640; c.height = 480;
      var g = c.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, 640, 480);
      g.fillStyle = '#f0fdf4'; g.font = 'bold 44px sans-serif'; g.fillText(label, 30, 250);
      return c.toDataURL('image/jpeg', 0.8);
    }
    var today = todayISO();
    var base = H().addMonths(today, -1);
    var when = new Date().toISOString();
    state.properties = [{ id: 'test-lex', name: 'TEST Lexington Club', address: '7799 Example Blvd', services: [], serviceDays: [], community: { enabled: true, villages: [{ name: 'Village 3', sort: 1, addresses: [{ id: 'u1', fullAddress: '7817 Example Ln B' }] }] } }];
    state.crew = [{ id: 'test-crew', name: 'TEST Crew', role: 'Crew' }];
    var routes = [];
    for (var w = 8; w >= 1; w--) {
      routes.push({ id: 'rt-past-' + w, date: H().addDays(today, -7 * w), name: 'TEST route', crewId: 'test-crew', status: 'Scheduled', stops: [{ propId: 'test-lex', completed: true }] });
    }
    routes.push({ id: 'rt-today', date: today, day: new Date().toLocaleDateString('en-US', { weekday: 'long' }), name: 'TEST route today', crewId: 'test-crew', status: 'Scheduled', stops: [{ propId: 'test-lex', completed: false, completedServices: [] }] });
    state.routes = routes;
    state.workOrders = [];
    state.flags = [];
    var homes = ['Community front entrance', '7817 Unit B', '7829 Unit B', '7829 Unit A', '7873 Unit A', '7805 Unit B'];
    var planned = window.Projects.plan({
      name: 'TEST Lexington install', date: base, description: 'Foundation plantings at each home.',
      propertyId: 'test-lex', propertyName: 'TEST Lexington Club', mode: 'stops', sectionName: 'Front yard',
      paste: homes.map(function (h) { return h + ' | Install'; }).join('\n'),
      addresses: [], createdBy: 'TEST Manager', now: when
    });
    if (!planned.ok) { window._dlFixtureError = 'health fixture: ' + planned.error; return; }
    var after = swatch('INSTALLED', '#166534');
    planned.sections = planned.sections.map(function (s, i) {
      s.unitId = i === 1 ? 'u1' : '';
      s = window.Projects.appendPhoto(s, 'before', { url: swatch('BEFORE', '#713f12'), path: 'fixture/b' + i + '.jpg', at: when, by: 'TEST Crew' }).section;
      s = window.Projects.appendPhoto(s, 'after', { url: after, path: 'fixture/a' + i + '.jpg', at: when, by: 'TEST Crew' }).section;
      return window.Projects.completeSection(s, 'TEST Crew', when).section;
    });
    var done = window.Projects.plan({
      name: 'TEST backyard sod install', date: H().addDays(today, -2), description: 'Sod the back yard.',
      propertyId: 'test-lex', propertyName: 'TEST Lexington Club', sections: [{ name: 'Back yard sod' }], createdBy: 'TEST Manager', now: when
    });
    done.sections = done.sections.map(function (s) {
      s = window.Projects.appendPhoto(s, 'before', { url: swatch('BEFORE', '#713f12'), path: 'fixture/sb.jpg', at: when, by: 'TEST Crew' }).section;
      s = window.Projects.appendPhoto(s, 'after', { url: after, path: 'fixture/sa.jpg', at: when, by: 'TEST Crew' }).section;
      return window.Projects.completeSection(s, 'TEST Crew', when).section;
    });
    state.projects = [planned.project, done.project];
    state.projectSections = planned.sections.concat(done.sections);
    window._projectPrivateById = {};
    var hp = H().plan({ project: planned.project, sections: planned.sections, property: state.properties[0], routes: routes, today: today, baseDate: base, createdBy: 'TEST Manager', now: when });
    if (!hp.ok) { window._dlFixtureError = 'health plan: ' + hp.error; return; }
    window._healthPlansById = {}; window._healthPlansById[planned.project.id] = hp.plan;
    state.healthChecks = hp.checks;
    // Today's check: two addresses already done (one flagged).
    var first = hp.checks[0];
    var shot = swatch('CHECK', '#15803d');
    var brown = swatch('DEAD CROTON', '#78350f');
    state.healthCheckItems = hp.items.map(function (it) {
      if (it.checkId !== first.id) return it;
      if (it.sort === 0) { it = H().addPhoto(it, { url: shot, path: 'fixture/h0.jpg', at: when, by: 'TEST Crew' }).item; return H().setResult(it, { result: 'ok', by: 'TEST Crew', at: when }).item; }
      if (it.sort === 1) { it = H().addPhoto(it, { url: brown, path: 'fixture/h1.jpg', at: when, by: 'TEST Crew' }).item; return H().setResult(it, { result: 'flag', issueType: 'dead', note: 'Two crotons by the door are brown', by: 'TEST Crew', at: when, flagId: 'fxflag1' }).item; }
      return it;
    });
    var flagged = state.healthCheckItems.find(function (i) { return i.flagId === 'fxflag1'; });
    state.flags = [H().flagFor(flagged, first, { id: 'fxflag1', by: 'TEST Crew', dateText: new Date().toLocaleDateString('en-US') })];
    var asCrew = /(?:\?|&)as=crew(?:&|$)/.test(location.search || '');
    if (asCrew) { state.loggedInCrewId = 'test-crew'; try { dismissLoginScreen('field'); } catch (e) { console.warn(e); } }
    else { try { dismissLoginScreen('manager'); } catch (e2) { console.warn(e2); } }
    window._dlFixtureReady = true;
    setTimeout(function () { if (!asCrew) switchTab('projects'); }, 400);
  };
})();
