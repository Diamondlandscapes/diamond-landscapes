// Monthly Health Report screens for the crew stop and the manager property.
// Depends on window.HealthReport (health-report-model.js), state, save,
// gsSave, toast, compressPhoto, readFileAsDataUrl, uploadPhotoToStorage.
// Colors come from the theme CSS variables, so light/dark both work.
(function () {
  var H = function () { return window.HealthReport; };
  var L = {};
  var draft = null;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function reports() {
    if (!Array.isArray(state.healthReports)) state.healthReports = [];
    return state.healthReports;
  }
  function propById(id) {
    return (state.properties || []).find(function (p) { return p && p.id === id; }) || null;
  }
  function who() {
    if (state.role === 'manager') return 'Manager';
    var c = (state.crew || []).find(function (x) { return x.id === state.loggedInCrewId; });
    return (c && c.name) || 'Crew';
  }
  function monthNow() { return H().monthKey(new Date()); }
  function isManager() { return state.role === 'manager'; }
  function hrEs() {
    try {
      return !isManager() && typeof getCrewLang === 'function' && getCrewLang() === 'es';
    } catch (e) { return false; }
  }
  function hrMsg(en, es) {
    if (typeof LangDisplay !== 'undefined' && LangDisplay.uiMsg) return LangDisplay.uiMsg(en, es, hrEs() ? 'es' : 'en');
    return hrEs() ? (es || en) : (en || es);
  }

  function ensureStyles() {
    if (document.getElementById('hr-styles')) return;
    var el = document.createElement('style');
    el.id = 'hr-styles';
    el.textContent = [
      '.hr-box{background:rgba(63,185,80,.08);border:1px solid rgba(63,185,80,.28);border-radius:12px;padding:12px;margin-bottom:10px;}',
      '.hr-due{background:rgba(250,204,21,.08);border-color:rgba(250,204,21,.35);}',
      '.hr-done{background:rgba(74,222,128,.1);border-color:rgba(74,222,128,.35);}',
      '.hr-title{font-size:13px;font-weight:800;color:var(--text);line-height:1.35;}',
      '.hr-sub{font-size:12px;color:var(--text3);margin-top:3px;line-height:1.4;}',
      '.hr-badge{display:inline-flex;align-items:center;gap:4px;background:rgba(74,222,128,.16);border:1px solid rgba(74,222,128,.4);color:var(--green);border-radius:20px;padding:3px 10px;font-size:12px;font-weight:800;}',
      '.hr-lock{font-size:12px;font-weight:700;color:var(--yellow);margin:0 0 8px;line-height:1.4;}',
      '.hr-overlay{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:80;display:flex;align-items:flex-end;justify-content:center;}',
      '.hr-sheet{background:var(--bg2);width:100%;max-width:560px;max-height:94vh;overflow:auto;border-radius:16px 16px 0 0;padding:16px 14px 24px;}',
      '.hr-sec{font-size:11px;font-weight:800;letter-spacing:1px;color:var(--green);margin:14px 0 8px;}',
      '.hr-slot{background:var(--bg3);border:1px solid var(--border);border-radius:12px;padding:10px;margin-bottom:8px;}',
      '.hr-slot img{width:100%;max-height:160px;object-fit:cover;border-radius:8px;margin-top:8px;cursor:zoom-in;}',
      '.hr-file{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);}',
      '.hr-grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;}',
      '.hr-grid img{width:100%;height:72px;object-fit:cover;border-radius:8px;cursor:zoom-in;border:1px solid var(--border2);}',
      '.hr-verdict{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0;}',
      '.hr-verdict button{min-height:48px;border-radius:10px;font-weight:800;font-size:13px;cursor:pointer;}',
      '.hr-on{background:rgba(74,222,128,.16);border:1px solid var(--green);color:var(--green);}',
      '.hr-off{background:var(--bg3);border:1px solid var(--border2);color:var(--text2);}'
    ].join('');
    document.head.appendChild(el);
  }

  function rerender() {
    try {
      if (typeof loadFieldView === 'function' && document.getElementById('field-stops')) loadFieldView();
    } catch (e) {}
    try {
      if (window._openPropId && typeof openPropDetail === 'function' && document.getElementById('prop-panel') && document.getElementById('prop-panel').classList.contains('open')) {
        openPropDetail(window._openPropId);
      }
    } catch (e2) {}
  }

  window.healthReportEnsureListeners = function () {
    reports();
    if (window._dlFixture || !window._db || !window._fbSDK || !window._authReady) return;
    if (L.reports) return;
    var sdk = window._fbSDK;
    L.reports = sdk.onSnapshot(sdk.collection(window._db, 'healthReports'), function (snap) {
      var rows = [];
      snap.forEach(function (d) { var o = d.data() || {}; o.id = d.id; rows.push(o); });
      state.healthReports = rows;
      try { save(); } catch (e) {}
      rerender();
    }, function () { delete L.reports; });
  };

  window.healthReportBlocksStop = function (propId) {
    window.healthReportEnsureListeners();
    var prop = propById(propId);
    return H().stopLocked(prop, reports(), monthNow());
  };

  window.healthReportStopHtml = function (propId, route) {
    ensureStyles();
    window.healthReportEnsureListeners();
    var prop = propById(propId);
    if (!H().isEligible(prop)) return '';
    var key = monthNow();
    var taken = 0;
    if (draft && draft.propId === propId) taken = H().requiredTaken(draft.photos);
    if (H().isSatisfied(reports(), propId, key)) {
      return '<div class="hr-box hr-done"><span class="hr-badge">' + esc(hrMsg('Monthly Health Report Done ✓', 'Reporte mensual de salud listo ✓')) + '</span>'
        + '<div class="hr-sub">' + esc(key) + '</div></div>';
    }
    var routeId = route && route.id ? route.id : '';
    return '<div class="hr-box hr-due">'
      + '<div class="hr-title">' + esc(hrMsg('Monthly Health Report Due', 'Reporte mensual de salud')) + '</div>'
      + '<div class="hr-sub">' + esc(hrMsg(taken + ' of 6 close-ups taken', taken + ' de 6 fotos de cerca')) + '</div>'
      + '<button class="btn btn-green" style="width:100%;margin-top:10px;min-height:48px;font-size:14px;" onclick="event.stopPropagation();openHealthReportSheet(\'' + esc(propId) + '\',\'' + esc(routeId) + '\')">📷 ' + esc(hrMsg('Take Health Photos (' + taken + '/6)', 'Tomar fotos de salud (' + taken + '/6)')) + '</button>'
      + '</div>';
  };

  window.healthReportLockNoteHtml = function (propId) {
    if (!window.healthReportBlocksStop(propId)) return '';
    return '<div class="hr-lock">' + esc(hrMsg('Complete Monthly Health Report first', 'Completa el reporte mensual primero')) + '</div>';
  };

  function overlay() {
    var el = document.getElementById('hr-overlay');
    if (!el) {
      el = document.createElement('div');
      el.id = 'hr-overlay';
      el.className = 'hr-overlay';
      el.onclick = function (ev) { if (ev.target === el) closeHealthReportSheet(); };
      document.body.appendChild(el);
    }
    return el;
  }

  window.closeHealthReportSheet = function () {
    var el = document.getElementById('hr-overlay');
    if (el) el.remove();
  };

  window.openHealthReportSheet = function (propId, routeId) {
    ensureStyles();
    window.healthReportEnsureListeners();
    var prop = propById(propId);
    if (!prop || !H().isEligible(prop)) return;
    if (H().isSatisfied(reports(), propId, monthNow())) {
      toast(hrMsg('Monthly Health Report Done ✓', 'Reporte mensual de salud listo ✓'));
      return;
    }
    if (!draft || draft.propId !== propId) {
      draft = { propId: propId, routeId: routeId || '', photos: {}, verdict: 'healthy', issueNote: '', busy: '' };
    } else {
      draft.routeId = routeId || draft.routeId;
    }
    paintSheet();
  };

  function slotCard(meta) {
    var photo = draft.photos[meta.slot];
    var cam = 'hr-cam-' + meta.slot;
    var lib = 'hr-lib-' + meta.slot;
    var busy = draft.busy === meta.slot;
    var html = '<div class="hr-slot">'
      + '<div style="font-weight:800;font-size:13px;">' + esc(hrMsg(meta.label, meta.labelEs)) + '</div>'
      + '<div class="hr-sub">' + esc(hrMsg(meta.hint, meta.hintEs)) + '</div>';
    if (photo && photo.url) {
      html += '<img src="' + esc(photo.url) + '" alt="" referrerpolicy="no-referrer" onclick="openPhoto(\'' + esc(photo.url) + '\',\'' + esc(meta.label) + '\')">';
    }
    html += '<input class="hr-file" id="' + cam + '" type="file" accept="image/*" capture="environment" onchange="healthReportOnPhoto(\'' + meta.slot + '\',this)">'
      + '<input class="hr-file" id="' + lib + '" type="file" accept="image/*" onchange="healthReportOnPhoto(\'' + meta.slot + '\',this)">'
      + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;">'
      + '<button class="btn ' + (photo ? 'btn-outline' : 'btn-green') + '" style="min-height:44px;" ' + (busy ? 'disabled' : '') + ' onclick="document.getElementById(\'' + cam + '\').click()">📷 ' + esc(hrMsg('Camera', 'Cámara')) + '</button>'
      + '<button class="btn btn-outline" style="min-height:44px;" ' + (busy ? 'disabled' : '') + ' onclick="document.getElementById(\'' + lib + '\').click()">' + esc(hrMsg('Library', 'Galería')) + '</button>'
      + '</div>'
      + (busy ? '<div class="hr-sub">' + esc(hrMsg('Uploading…', 'Subiendo…')) + '</div>' : '')
      + '</div>';
    return html;
  }

  function paintSheet() {
    if (!draft) return;
    var prop = propById(draft.propId);
    var taken = H().requiredTaken(draft.photos);
    var ready = H().photosReady(draft.photos);
    var left = H().remainingLabel(draft.photos);
    var html = '<div class="hr-sheet" onclick="event.stopPropagation()">'
      + '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">'
      + '<div><div class="hr-title">' + esc(hrMsg('Monthly Health Report', 'Reporte mensual de salud')) + '</div>'
      + '<div class="hr-sub">' + esc(prop && prop.name || '') + ' · ' + esc(monthNow()) + ' · ' + esc(hrMsg(taken + ' of 6 close-ups taken', taken + ' de 6 fotos de cerca')) + '</div></div>'
      + '<button class="btn btn-outline" style="min-height:36px;" onclick="closeHealthReportSheet()">✕</button></div>'
      + '<div class="hr-sec">' + esc(hrMsg('FRONT YARD (3 required)', 'PATIO DELANTERO (3 fotos)')) + '</div>'
      + H().REQUIRED_SLOTS.filter(function (s) { return s.section === 'front'; }).map(slotCard).join('')
      + '<div class="hr-sec">' + esc(hrMsg('BACK YARD (3 required)', 'PATIO TRASERO (3 fotos)')) + '</div>'
      + H().REQUIRED_SLOTS.filter(function (s) { return s.section === 'back'; }).map(slotCard).join('')
      + '<div class="hr-sec">' + esc(hrMsg('HEALTH VERDICT', 'ESTADO')) + '</div>'
      + '<div class="hr-verdict">'
      + '<button class="' + (draft.verdict === 'healthy' ? 'hr-on' : 'hr-off') + '" onclick="healthReportSetVerdict(\'healthy\')">' + esc(hrMsg('All looks healthy', 'Todo sano')) + '</button>'
      + '<button class="' + (draft.verdict === 'issue' ? 'hr-on' : 'hr-off') + '" onclick="healthReportSetVerdict(\'issue\')">' + esc(hrMsg('Spot an issue', 'Reportar problema')) + '</button>'
      + '</div>';
    if (draft.verdict === 'issue') {
      html += slotCard(H().OPTIONAL_SLOT)
        + '<label class="hr-sub">' + esc(hrMsg('Note', 'Nota')) + '</label>'
        + '<textarea class="inp" id="hr-issue-note" style="min-height:72px;margin:4px 0 10px;" oninput="healthReportSetNote(this.value)">' + esc(draft.issueNote) + '</textarea>';
    }
    html += '<button class="btn btn-green" style="width:100%;min-height:52px;font-size:15px;" ' + (ready && !draft.busy ? '' : 'disabled') + ' onclick="submitHealthReport()">'
      + (ready ? esc(hrMsg('Submit Health Report', 'Enviar reporte')) : esc(left || hrMsg('Take all 6 photos', 'Tome las 6 fotos')))
      + '</button></div>';
    overlay().innerHTML = html;
  }

  window.healthReportSetVerdict = function (v) {
    if (!draft) return;
    draft.verdict = v === 'issue' ? 'issue' : 'healthy';
    paintSheet();
  };
  window.healthReportSetNote = function (v) {
    if (draft) draft.issueNote = v;
  };

  function saveDraftPhoto(slot, photo) {
    if (!draft) return;
    draft.photos[slot] = photo;
    draft.busy = '';
    paintSheet();
    try { if (typeof loadFieldView === 'function') loadFieldView(); } catch (e) {}
  }

  window.healthReportOnPhoto = function (slot, input) {
    var file = input && input.files && input.files[0];
    if (input) input.value = '';
    if (!file || !draft) return;
    if (!H().slotMeta(slot)) return;
    draft.busy = slot;
    paintSheet();
    var afterRead = function (dataUrl) {
      if (!dataUrl) { draft.busy = ''; paintSheet(); toast('Could not read that photo.'); return; }
      var finish = function (compressed) {
        var key = monthNow();
        var path = H().photoPath(draft.propId, key, slot, Date.now());
        var at = new Date().toISOString();
        var meta = H().slotMeta(slot);
        if (window._dlFixture) {
          saveDraftPhoto(slot, { slot: slot, section: meta.section, url: compressed, path: path, at: at });
          return;
        }
        if (typeof uploadPhotoToStorage !== 'function') {
          draft.busy = ''; paintSheet(); toast('Upload is not ready.'); return;
        }
        uploadPhotoToStorage(compressed, path, function (url) {
          saveDraftPhoto(slot, { slot: slot, section: meta.section, url: url, path: path, at: at });
        }, function () {
          draft.busy = ''; paintSheet(); toast(hrMsg('Photo did not upload', 'La foto no se subió'));
        });
      };
      if (typeof compressPhoto === 'function') compressPhoto(dataUrl, 1280, 0.72, finish);
      else finish(dataUrl);
    };
    if (typeof readFileAsDataUrl === 'function') readFileAsDataUrl(file, afterRead);
    else {
      var reader = new FileReader();
      reader.onload = function () { afterRead(reader.result); };
      reader.onerror = function () { afterRead(null); };
      reader.readAsDataURL(file);
    }
  };

  function persistReport(report, flag) {
    var list = reports();
    var i = list.findIndex(function (r) { return r && r.id === report.id; });
    if (i >= 0) list[i] = report; else list.push(report);
    state.healthReports = list;
    if (flag) {
      state.flags = state.flags || [];
      state.flags.push(flag);
    }
    try { save(); } catch (e) {}
    if (!window._dlFixture) {
      if (typeof gsSave === 'function') gsSave('healthReports', report);
      if (flag && typeof gsSave === 'function') gsSave('flags', flag);
    }
  }

  window.submitHealthReport = function () {
    if (!draft) return;
    var noteEl = document.getElementById('hr-issue-note');
    if (noteEl) draft.issueNote = noteEl.value;
    var prop = propById(draft.propId);
    var flagId = '';
    if (draft.verdict === 'issue') {
      flagId = (typeof uid === 'function' ? uid() : String(Date.now())).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
    }
    var built = H().buildReport({
      property: prop,
      monthKey: monthNow(),
      photos: draft.photos,
      verdict: draft.verdict,
      issueNote: draft.issueNote,
      submittedBy: who(),
      routeId: draft.routeId,
      flagId: flagId,
      dateText: new Date().toLocaleDateString('en-US')
    });
    if (!built.ok) { toast(built.error); return; }
    persistReport(built.report, built.flag);
    draft = null;
    closeHealthReportSheet();
    toast(built.flag ? hrMsg('⚑ Issue flagged', '⚑ Problema enviado') : hrMsg('Monthly Health Report Done ✓', 'Reporte mensual de salud listo ✓'));
    rerender();
  };

  window.toggleMonthlyHealthReport = function (propId) {
    if (!isManager()) return;
    var prop = propById(propId);
    if (!prop) return;
    var next = !H().isEligible(prop);
    prop.monthlyHealthReport = next;
    try { saveAndSync('properties', prop); } catch (e) { try { save(); } catch (e2) {} }
    if (typeof openPropDetail === 'function') openPropDetail(propId);
    toast(next ? 'Monthly Health Report on' : 'Monthly Health Report off');
  };

  function thumbGrid(photos, section) {
    var rows = H().photosBySection(photos, section);
    if (!rows.length) return '<div class="hr-sub">No photos</div>';
    return '<div class="hr-grid">' + rows.map(function (p) {
      return '<img src="' + esc(p.url) + '" alt="' + esc(p.slot) + '" referrerpolicy="no-referrer" onclick="openPhoto(\'' + esc(p.url) + '\',\'' + esc(p.slot) + '\')">';
    }).join('') + '</div>';
  }

  window.healthReportPropCardHtml = function (propId) {
    if (!isManager()) return '';
    ensureStyles();
    window.healthReportEnsureListeners();
    var prop = propById(propId);
    if (!prop) return '';
    var eligible = H().isEligible(prop);
    var history = H().reportsForProperty(reports(), propId);
    var html = '<div class="card" style="margin-bottom:12px;" id="hr-prop-card">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">'
      + '<div class="sec-title" style="margin-bottom:0;">Monthly Health Reports</div>'
      + '<button class="btn-sm" onclick="toggleMonthlyHealthReport(\'' + esc(propId) + '\')" style="background:' + (eligible ? 'rgba(74,222,128,.15)' : 'var(--bg4)') + ';color:' + (eligible ? 'var(--green)' : 'var(--text3)') + ';border:1px solid ' + (eligible ? 'var(--green)' : 'var(--border2)') + ';">'
      + (eligible ? 'On' : 'Off') + '</button></div>'
      + '<div class="hr-sub" style="margin-bottom:10px;">Once a month for Fertilization & Pest Control. Manager can turn this on or off. Default is on when services include Fertilize, Weed Control, or Pest Control.</div>';
    if (!history.length) {
      html += '<div class="hr-sub">' + (eligible ? 'No reports yet this property.' : 'Monthly Health Report is off for this property.') + '</div></div>';
      return html;
    }
    html += history.map(function (r) {
      var issue = r.verdict === 'issue';
      var when = r.submittedAt ? new Date(r.submittedAt).toLocaleString('en-US') : '';
      return '<div class="card-flat" style="margin-bottom:10px;">'
        + '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:8px;">'
        + '<div style="font-weight:800;">' + esc(r.monthKey || '') + '</div>'
        + '<span class="badge ' + (issue ? 'badge-red' : 'badge-green') + '">' + (issue ? 'Issue Flagged' : 'Healthy') + '</span></div>'
        + '<div class="hr-sub">Submitted by ' + esc(r.submittedBy || '—') + (when ? ' · ' + esc(when) : '') + '</div>'
        + (r.issueNote ? '<div style="font-size:13px;margin-top:6px;">' + esc(r.issueNote) + '</div>' : '')
        + '<div class="hr-sec">' + esc(hrMsg('Front', 'Frente')) + '</div>' + thumbGrid(r.photos, 'front')
        + '<div class="hr-sec">' + esc(hrMsg('Back', 'Atrás')) + '</div>' + thumbGrid(r.photos, 'back')
        + '</div>';
    }).join('');
    html += '</div>';
    return html;
  };

  function swatch(label, color) {
    var c = document.createElement('canvas'); c.width = 640; c.height = 480;
    var g = c.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, 640, 480);
    g.fillStyle = '#f8fafc'; g.font = 'bold 36px sans-serif'; g.fillText(label, 28, 250);
    return c.toDataURL('image/jpeg', 0.82);
  }

  function fixturePhotos(prefix) {
    var colors = ['#166534', '#14532d', '#3f6212', '#365314', '#1e3a8a', '#7c2d12'];
    return H().REQUIRED_SLOTS.map(function (s, i) {
      return { slot: s.slot, section: s.section, url: swatch(prefix + ' ' + s.slot, colors[i]), path: 'fixture/' + prefix + '-' + s.slot + '.jpg', at: new Date().toISOString() };
    });
  }

  window.healthReportFixtureFill = function (propId) {
    if (!window._dlFixture || window._dlFixtureName !== 'healthreport') return;
    openHealthReportSheet(propId, 'rt-today');
    H().REQUIRED_SLOTS.forEach(function (s, i) {
      draft.photos[s.slot] = { slot: s.slot, section: s.section, url: swatch(s.slot, ['#166534', '#14532d', '#3f6212', '#365314', '#1e3a8a', '#7c2d12'][i]), path: 'fixture/' + s.slot + '.jpg', at: new Date().toISOString() };
    });
    paintSheet();
  };

  window.startHealthReportFixture = function () {
    if (!window._dlFixture || window._dlFixtureName !== 'healthreport') return;
    var today = new Date();
    var todayISO = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
    var key = H().monthKey(today);
    var when = today.toISOString();
    state.properties = [
      { id: 'fert-lawn', name: 'TEST Fert Lawn', address: '100 Example Lane', services: ['Fertilize', 'Mow & Edge'], serviceDays: [], notes: 'Walk the whole yard for the monthly photos.' },
      { id: 'mow-only', name: 'TEST Mow Only', address: '200 Example Lane', services: ['Mow & Edge', 'Blow & Clean'], serviceDays: [], notes: '' },
      { id: 'weed-done', name: 'TEST Weed Done', address: '300 Example Lane', services: ['Weed Control'], serviceDays: [], notes: '' },
      { id: 'pest-issue', name: 'TEST Pest Issue', address: '400 Example Lane', services: ['Pest Control'], serviceDays: [], monthlyHealthReport: true, notes: '' }
    ];
    state.crew = [{ id: 'test-crew', name: 'TEST Crew', role: 'Crew' }];
    state.routes = [{
      id: 'rt-today', date: todayISO, day: today.toLocaleDateString('en-US', { weekday: 'long' }),
      name: 'TEST health route', crewId: 'test-crew', status: 'Scheduled',
      stops: [
        { propId: 'fert-lawn', completed: false, completedServices: [] },
        { propId: 'mow-only', completed: false, completedServices: [] },
        { propId: 'weed-done', completed: false, completedServices: [] },
        { propId: 'pest-issue', completed: false, completedServices: [] }
      ]
    }];
    state.workOrders = [];
    state.flags = [];
    var weedPhotos = fixturePhotos('WEED');
    var pestPhotos = fixturePhotos('PEST').concat([{ slot: 'problem_spot', section: 'issue', url: swatch('PEST problem', '#7f1d1d'), path: 'fixture/pest-problem.jpg', at: when }]);
    state.healthReports = [
      { id: 'weed-done_' + key, propId: 'weed-done', propName: 'TEST Weed Done', monthKey: key, submittedAt: when, submittedBy: 'TEST Crew', routeId: 'rt-today', verdict: 'healthy', issueNote: '', flagId: '', photos: weedPhotos },
      { id: 'pest-issue_' + key, propId: 'pest-issue', propName: 'TEST Pest Issue', monthKey: key, submittedAt: when, submittedBy: 'TEST Crew', routeId: 'rt-today', verdict: 'issue', issueNote: 'White scale on the back palm', flagId: 'fxhrflag1', photos: pestPhotos }
    ];
    state.flags = [H().flagFor(state.healthReports[1], { id: 'fxhrflag1', by: 'TEST Crew', dateText: today.toLocaleDateString('en-US') })];
    var asCrew = /(?:\?|&)as=crew(?:&|$)/.test(location.search || '');
    if (asCrew) {
      state.loggedInCrewId = 'test-crew';
      try { dismissLoginScreen('field'); } catch (e) { console.warn(e); }
    } else {
      try { dismissLoginScreen('manager'); } catch (e2) { console.warn(e2); }
    }
    window._dlFixtureReady = true;
    setTimeout(function () {
      if (asCrew) {
        try { switchTab('field'); } catch (e3) {}
        try { toggleStop('fs-0'); } catch (e4) {}
      } else {
        try { switchTab('properties'); } catch (e5) {}
        try { openPropDetail('pest-issue'); } catch (e6) {}
      }
    }, 450);
  };
})();
