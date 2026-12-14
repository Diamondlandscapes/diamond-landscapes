// Projects screens for the crew phone and the manager.
// Depends on window.Projects, state, save, and (when not in a fixture)
// the Firebase helpers index.html puts on window._fbSDK.
(function () {
  var P = function () { return window.Projects; };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function tSafe(s) {
    try { if (typeof t === 'function') return t(s); } catch (e) {}
    return s;
  }

  function ensureStyles() {
    if (document.getElementById('pj-styles')) return;
    var el = document.createElement('style');
    el.id = 'pj-styles';
    el.textContent = [
      '.pj-card{display:block;width:100%;text-align:left;cursor:pointer;margin-bottom:10px;border:none;color:inherit;font:inherit;}',
      '.pj-bar{height:6px;background:var(--bg4);border-radius:6px;overflow:hidden;margin-top:8px;}',
      '.pj-bar > div{height:100%;background:var(--green);border-radius:6px;}',
      '.pj-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;}',
      '.pj-shot{width:100%;border-radius:8px;display:block;background:var(--bg4);aspect-ratio:4/3;object-fit:cover;}',
      '.pj-drawing{width:100%;height:auto;max-height:70vh;object-fit:contain;border-radius:8px;background:var(--bg4);display:block;}',
      '.pj-check{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--border);}',
      '.pj-check input{-webkit-appearance:checkbox;appearance:auto;accent-color:var(--green);width:26px;height:26px;min-width:26px;min-height:26px;margin-top:2px;flex-shrink:0;}',
      '.pj-actions{display:flex;flex-direction:column;gap:8px;margin-top:10px;}',
      '.pj-actions button,.pj-go{min-height:48px;}',
      '.pj-file{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);}',
      '#pj-overlay{position:fixed;inset:0;z-index:340;background:var(--bg);overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px 14px calc(24px + var(--safe-bottom));}',
      '.pj-top{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:12px;}',
      '.pj-muted{font-size:12px;color:var(--text3);line-height:1.4;}',
      '.pj-pair{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;}',
      '.pj-stats{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;}',
      '@media (min-width:900px){.pj-stats{grid-template-columns:repeat(3,1fr);}}',
      '.pj-stat{margin-bottom:0;padding:12px;}',
      '.pj-money{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px;}',
      '@media (max-width:380px){.pj-money{grid-template-columns:1fr 1fr;}}',
      '#pdf-print-overlay{position:fixed;inset:0;z-index:9000;background:#f4f1ea;color:#1a1a1a;overflow:auto;-webkit-overflow-scrolling:touch;}',
      '#pdf-print-overlay .pj-report-sheet{max-width:760px;margin:0 auto;background:#fff;padding:28px 22px 48px;min-height:100%;}',
      '#pdf-print-overlay .pj-report-photos{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0;}',
      '#pdf-print-overlay .pj-report-photos img{width:100%;height:220px;object-fit:contain;background:#f3f4f6;border-radius:8px;}',
      '#pdf-print-overlay .pj-report-home{break-before:page;page-break-before:always;padding-top:8px;}',
      '#pdf-print-overlay .pj-report-home:first-of-type{break-before:auto;page-break-before:auto;}',
      '@media print{#pdf-print-overlay .pj-report-sheet{max-width:none;padding:0;}@page{size:letter;margin:0.55in;}}'
    ].join('');
    document.head.appendChild(el);
  }

  function todayISO() {
    var d = new Date();
    var m = d.getMonth() + 1;
    var day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }

  function formatDay(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
    var p = iso.split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  }

  function formatWhen(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  }

  function who() {
    if (state.role === 'field') {
      var c = (state.crew || []).find(function (x) { return x.id === state.loggedInCrewId; });
      var name = c && c.name ? P().cleanText(c.name, 80) : 'Crew';
      return P().hasMoney(name) ? 'Crew' : (name || 'Crew');
    }
    var email = window._managerAuthEmail || 'Manager';
    return P().hasMoney(email) ? 'Manager' : P().cleanText(email, 80);
  }

  function showCrewText(value) {
    var s = P().cleanText(value, 2000);
    if (!s) return '';
    if (P().hasMoney(s)) return '';
    return esc(s);
  }

  // Crew Spanish uses a full sentence the office wrote (*Es). It never
  // word-swaps the English. With no Spanish sentence, the English stays as written.
  function crewSeesSpanish() {
    try {
      return state.role !== 'manager' && typeof getCrewLang === 'function' && getCrewLang() === 'es';
    } catch (e) { return false; }
  }

  function showRecord(record, key) {
    var spanish = record && record[key + 'Es'];
    var raw = (crewSeesSpanish() && spanish) ? spanish : (record && record[key]);
    return showCrewText(raw);
  }

  function findProject(id) {
    return (state.projects || []).find(function (p) { return p && p.id === id; }) || null;
  }

  function findSection(id) {
    return (state.projectSections || []).find(function (s) { return s && s.id === id; }) || null;
  }

  function sectionsOf(projectId) {
    return P().sectionsFor(projectId, state.projectSections || []);
  }

  function listedProperties() {
    return (state.properties || []).filter(function (p) {
      if (!p) return false;
      if (typeof isListedCustomer === 'function') return isListedCustomer(p);
      return !p.communityUnit && !p.parentPropId;
    }).slice().sort(function (a, b) {
      return String(a.name || '').localeCompare(String(b.name || ''));
    });
  }

  function communityAddresses(prop) {
    var c = prop && prop.community;
    if (!c || c.enabled === false) return [];
    var rows = [];
    (c.villages || []).forEach(function (v) {
      (v.addresses || []).forEach(function (a) {
        if (!a) return;
        rows.push({
          id: a.id || '',
          fullAddress: a.fullAddress || a.label || '',
          label: a.label || a.fullAddress || '',
          village: v.name || ''
        });
      });
    });
    (c.addresses || []).forEach(function (a) {
      if (!a) return;
      rows.push({
        id: a.id || a.addressId || '',
        fullAddress: a.fullAddress || a.label || '',
        label: a.label || a.fullAddress || '',
        village: ''
      });
    });
    return rows;
  }

  function progressOf(project) {
    return P().progress(sectionsOf(project.id));
  }

  function bar(prog) {
    var pct = prog.total ? Math.round(prog.done / prog.total * 100) : 0;
    return '<div class="pj-bar" aria-hidden="true"><div style="width:' + pct + '%;"></div></div>';
  }

  function progLabel(prog, project) {
    if (!prog.total) return tSafe('No sections yet');
    if (prog.complete) return tSafe('Done');
    var homes = project && project.kind === 'stops';
    var noun = homes ? (prog.total === 1 ? tSafe('home') : tSafe('homes')) : (prog.total === 1 ? tSafe('section') : tSafe('sections'));
    return prog.done + '/' + prog.total + ' ' + noun;
  }

  function mapsHref(address) {
    if (!address || P().hasMoney(address)) return '';
    return 'https://maps.google.com/?q=' + encodeURIComponent(address);
  }

  function ensureArrays() {
    if (!Array.isArray(state.projects)) state.projects = [];
    if (!Array.isArray(state.projectSections)) state.projectSections = [];
    window._projectPrivateById = window._projectPrivateById || {};
  }

  function replaceSection(next) {
    state.projectSections = (state.projectSections || []).map(function (s) {
      return s && s.id === next.id ? next : s;
    });
  }

  function payload(record) {
    var copy = JSON.parse(JSON.stringify(record));
    delete copy.id;
    ['contractAmount', 'notes', 'price', 'amount', 'rate', 'monthlyRate', 'invoice', 'estimate', 'invoiceNumber', 'privateNotes'].forEach(function (k) {
      if (copy && Object.prototype.hasOwnProperty.call(copy, k) && record && record.contractAmount === undefined && k === 'contractAmount') delete copy[k];
    });
    if (!record || record.contractAmount === undefined) {
      delete copy.contractAmount;
      delete copy.materialsCost;
      delete copy.otherCost;
      delete copy.laborCost;
      delete copy.laborCovered;
      delete copy.notes;
      delete copy.price;
      delete copy.amount;
      delete copy.rate;
      delete copy.monthlyRate;
      delete copy.invoice;
      delete copy.estimate;
      delete copy.invoiceNumber;
      delete copy.privateNotes;
    }
    ['nameEs', 'descriptionEs', 'stopDescriptionEs'].forEach(function (k) {
      if (copy && !copy[k]) delete copy[k];
    });
    if (copy && (!copy.referenceImages || !copy.referenceImages.length)) delete copy.referenceImages;
    return copy;
  }

  function privatePayload(doc) {
    var fin = P().readPrivate(doc);
    return {
      contractAmount: fin.contractAmount,
      materialsCost: fin.materialsCost,
      otherCost: fin.otherCost,
      laborCost: fin.laborCost,
      laborCovered: fin.laborCovered === true,
      notes: fin.notes || '',
      updatedAt: doc.updatedAt || new Date().toISOString(),
      updatedBy: doc.updatedBy || 'Manager'
    };
  }

  function moneyText(n) {
    if (state.role !== 'manager') return '';
    if (n == null || n === '') return '—';
    var neg = n < 0;
    var abs = Math.abs(Number(n));
    var body = abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (neg ? '-$' : '$') + body;
  }

  function marginText(ratio) {
    if (state.role !== 'manager' || ratio == null || !isFinite(ratio)) return '—';
    return Math.round(ratio * 100) + '%';
  }

  function queueCreate(project, sections) {
    try {
      var q = JSON.parse(localStorage.getItem('dl_project_creates') || '[]');
      if (!Array.isArray(q)) q = [];
      q = q.filter(function (item) { return item && item.project && item.project.id !== project.id; });
      q.push({ project: P().stripCrewUnsafe(project), sections: sections.map(P().stripCrewUnsafe) });
      localStorage.setItem('dl_project_creates', JSON.stringify(q));
    } catch (e) {}
  }

  function forgetCreate(id) {
    try {
      var q = JSON.parse(localStorage.getItem('dl_project_creates') || '[]');
      q = (q || []).filter(function (item) { return item && item.project && item.project.id !== id; });
      localStorage.setItem('dl_project_creates', JSON.stringify(q));
    } catch (e) {}
  }

  var _flushingCreates = false;
  function flushProjectCreates() {
    if (_flushingCreates || window._dlFixture || !window._db || !window._fbSDK || !window._authReady) return;
    var q;
    try { q = JSON.parse(localStorage.getItem('dl_project_creates') || '[]'); } catch (e) { return; }
    if (!q || !q.length) return;
    _flushingCreates = true;
    var item = q[0];
    commitRemote(item.project, item.sections, null).then(function () {
      forgetCreate(item.project.id);
      _flushingCreates = false;
      flushProjectCreates();
    }).catch(function () {
      _flushingCreates = false;
    });
  }

  function commitRemote(project, sections, privateDoc) {
    var sdk = window._fbSDK;
    var db = window._db;
    return sdk.setDoc(sdk.doc(db, 'projects', project.id), payload(project)).then(function () {
      var chain = Promise.resolve();
      for (var i = 0; i < sections.length; i += 400) {
        (function (slice) {
          chain = chain.then(function () {
            var batch = sdk.writeBatch(db);
            slice.forEach(function (s) {
              batch.set(sdk.doc(db, 'projectSections', s.id), payload(s));
            });
            return batch.commit();
          });
        })(sections.slice(i, i + 400));
      }
      return chain;
    }).then(function () {
      if (!privateDoc || state.role !== 'manager') return;
      return sdk.setDoc(sdk.doc(db, 'projectPrivate', privateDoc.id), privatePayload(privateDoc)).catch(function () {
        window._projectPrivateUnreadable = true;
      });
    });
  }

  function writeDoc(table, record) {
    if (window._dlFixture || !window._db || !window._fbSDK) return Promise.resolve();
    var body = table === 'projectPrivate' ? privatePayload(record) : payload(record);
    return window._fbSDK.setDoc(window._fbSDK.doc(window._db, table, record.id), body);
  }

  function rememberLocal(project, sections, privateDoc) {
    ensureArrays();
    state.projects = state.projects.filter(function (p) { return p.id !== project.id; });
    state.projects.push(P().stripCrewUnsafe(project));
    var ids = {};
    sections.forEach(function (s) { ids[s.id] = 1; });
    state.projectSections = state.projectSections.filter(function (s) { return s.projectId !== project.id || ids[s.id]; });
    sections.forEach(function (s) {
      var i = state.projectSections.findIndex(function (x) { return x.id === s.id; });
      if (i >= 0) state.projectSections[i] = s;
      else state.projectSections.push(s);
    });
    if (privateDoc && state.role === 'manager') window._projectPrivateById[project.id] = privateDoc;
    save();
  }

  window._ensureProjectPrivateListener = function () {
    if (window._dlFixture) return;
    if (!window._managerSessionUnlocked) return;
    if (state.role !== 'manager' || !window._db || (window._listeners && window._listeners.projectPrivate)) return;
    var u = window._fbAuth && window._fbAuth.currentUser;
    if (!u || u.isAnonymous || !u.emailVerified) return;
    if (typeof _listenCollection === 'function') _listenCollection('projectPrivate');
    if (typeof _listenCollection === 'function' && !(window._listeners && window._listeners.projectIssues)) _listenCollection('projectIssues');
  };

  window._clearProjectPrivate = function () {
    try {
      if (window._listeners && window._listeners.projectPrivate) {
        window._listeners.projectPrivate();
        delete window._listeners.projectPrivate;
      }
    } catch (e) {}
    window._projectPrivateById = {};
    if (typeof state !== 'undefined') state.projectPrivate = [];
    window._projectPrivateUnreadable = false;
  };

  function unreadableHtml() {
    return '<div class="card" style="border:1px solid rgba(250,204,21,.35);">'
      + '<div style="font-weight:800;margin-bottom:6px;">Projects are not on the server yet</div>'
      + '<div class="pj-muted">The screen is ready. The owner still has to publish the project rules. Nothing else in the app was changed, and no job was created.</div>'
      + '</div>';
  }

  function listHtml() {
    ensureArrays();
    var today = todayISO();
    var manager = state.role === 'manager';
    var filter = window._pjFilter || (manager ? 'open' : 'todo');
    var month = manager ? (window._pjMonth || '') : '';
    var rows = (state.projects || []).slice().filter(function (p) {
      if (!p || P().hasMoney(p.name) || P().hasMoney(p.description)) return false;
      if (month && String(p.date || '').slice(0, 7) !== month) return false;
      var prog = progressOf(p);
      if (filter === 'done') return prog.complete;
      if (filter === 'open' || filter === 'todo') return !prog.complete;
      return true;
    });
    rows.sort(function (a, b) {
      var pa = progressOf(a).complete ? 1 : 0;
      var pb = progressOf(b).complete ? 1 : 0;
      if (pa !== pb) return pa - pb;
      var ad = a.date || '9999-99-99';
      var bd = b.date || '9999-99-99';
      var ar = ad < today ? 0 : ad === today ? 1 : 2;
      var br = bd < today ? 0 : bd === today ? 1 : 2;
      if (ar !== br) return ar - br;
      if (ad !== bd) return ad < bd ? -1 : 1;
      return String(a.name || '').localeCompare(String(b.name || ''));
    });
    var pills = manager
      ? [['open', 'Open'], ['done', 'Done'], ['all', 'All']]
      : [['todo', tSafe('To do')], ['done', tSafe('Done')], ['all', tSafe('All')]];
    var html = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;flex-wrap:wrap;">'
      + '<div style="font-size:20px;font-weight:800;">' + (manager ? 'Projects' : tSafe('Projects')) + '</div>'
      + (manager ? '<button class="btn-sm" onclick="openProjectCreate()" style="background:rgba(74,222,128,.15);color:var(--green);border:1px solid rgba(74,222,128,.3);min-height:40px;">+ New project</button>' : '')
      + '</div>';
    html += '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:12px;">'
      + '<div class="pills" style="margin:0;">' + pills.map(function (pair) {
      return '<button class="pill' + (filter === pair[0] ? ' active' : '') + '" onclick="setProjectFilter(\'' + pair[0] + '\')">' + esc(pair[1]) + '</button>';
    }).join('') + '</div>'
      + (manager ? monthSelect(month) : '')
      + '</div>';
    if (manager && typeof window.healthManagerSummaryHtml === 'function') html += window.healthManagerSummaryHtml();
    if (!manager && typeof window.healthCrewListHtml === 'function') html += window.healthCrewListHtml();
    if (manager) html += managerDashboard(rows, today);
    if (!rows.length) {
      html += '<div class="card" style="text-align:center;color:var(--text4);font-size:14px;padding:22px 14px;">'
        + (manager
          ? 'No projects here yet. Create one for a single property, or paste a list of homes.'
          : tSafe('No projects assigned right now.'))
        + '</div>';
      return html;
    }
    html += rows.map(function (p) {
      return manager ? managerProjectCard(p) : crewProjectCard(p);
    }).join('');
    return html;
  }

  function crewProjectCard(p) {
    var prog = progressOf(p);
    var where = showCrewText(p.propertyName || p.addressLabel);
    return '<button class="card pj-card" onclick="openProject(\'' + esc(p.id) + '\')">'
      + '<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">'
      + '<div style="font-weight:800;font-size:16px;line-height:1.25;">' + showRecord(p, 'name') + '</div>'
      + '<div style="font-size:12px;font-weight:800;color:' + (prog.complete ? 'var(--green)' : 'var(--text2)') + ';white-space:nowrap;">' + esc(progLabel(prog, p)) + '</div>'
      + '</div>'
      + '<div class="pj-muted" style="margin-top:4px;">' + esc(formatDay(p.date) || p.date || '') + (where ? ' · ' + where : '') + '</div>'
      + bar(prog)
      + '</button>';
  }

  function managerProjectCard(p) {
    var prog = progressOf(p);
    var fin = P().financeOf((window._projectPrivateById || {})[p.id]);
    var where = showCrewText(p.propertyName || p.addressLabel);
    var profitColor = fin.profit == null ? 'var(--text2)' : (fin.profit < 0 ? 'var(--red)' : 'var(--green)');
    return '<button class="card pj-card" onclick="openProject(\'' + esc(p.id) + '\')">'
      + '<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">'
      + '<div style="font-weight:800;font-size:16px;line-height:1.25;">' + showRecord(p, 'name') + '</div>'
      + '<div style="font-size:12px;font-weight:800;color:' + (prog.complete ? 'var(--green)' : 'var(--text3)') + ';white-space:nowrap;">' + (prog.complete ? 'Done' : 'Open') + '</div>'
      + '</div>'
      + '<div class="pj-muted" style="margin-top:4px;">' + esc(formatDay(p.date) || '') + (where ? ' · ' + where : '') + ' · ' + esc(progLabel(prog, p)) + issueBadge(p.id) + '</div>'
      + bar(prog)
      + '<div class="pj-money">'
      + moneyCell('Contract', moneyText(fin.contractAmount))
      + moneyCell('Materials', moneyText(fin.materialsCost))
      + moneyCell('Other', moneyText(fin.otherCost))
      + moneyCell('Labor', fin.laborCovered ? 'Covered' : moneyText(fin.laborCost))
      + moneyCell('Profit', '<span style="color:' + profitColor + ';">' + moneyText(fin.profit) + '</span>')
      + moneyCell('Margin', marginText(fin.margin))
      + '</div></button>';
  }

  function moneyCell(label, value) {
    return '<div><div class="pj-muted" style="font-size:10px;letter-spacing:.4px;text-transform:uppercase;">' + label + '</div><div style="font-weight:800;font-size:14px;margin-top:2px;">' + value + '</div></div>';
  }

  function managerDashboard(rows, today) {
    var week = P().weekBounds(today);
    var summary = P().summarizeProjects(rows.map(function (p) {
      return { date: p.date, progress: progressOf(p), private: (window._projectPrivateById || {})[p.id] };
    }), week);
    var profitColor = summary.profit == null ? 'var(--text)' : (summary.profit < 0 ? 'var(--red)' : 'var(--green)');
    var html = '<div class="pj-stats">'
      + statCard('Contract', moneyText(summary.contract), 'Entered amounts')
      + statCard('Costs', moneyText(summary.costs), 'Materials, other, labor')
      + statCard('Profit', '<span style="color:' + profitColor + ';">' + moneyText(summary.profit) + '</span>', marginText(summary.margin) + ' margin')
      + statCard('Active', String(summary.active), 'Not finished')
      + statCard('Completed', summary.sectionsDone + '/' + summary.sectionsTotal, 'Homes and sections')
      + statCard('Due this week', String(summary.dueThisWeek), formatDay(week.start) + ' – ' + formatDay(week.end))
      + '</div>';
    html += profitChart(rows);
    return html;
  }

  function statCard(label, value, sub) {
    return '<div class="card pj-stat"><div class="pj-muted" style="font-size:10px;font-weight:800;letter-spacing:.6px;">' + label.toUpperCase() + '</div>'
      + '<div style="font-size:22px;font-weight:800;margin-top:4px;line-height:1.1;">' + value + '</div>'
      + '<div class="pj-muted" style="margin-top:4px;">' + sub + '</div></div>';
  }

  function profitChart(rows) {
    var items = rows.map(function (p) {
      var fin = P().financeOf((window._projectPrivateById || {})[p.id]);
      return { name: p.name, profit: fin.profit };
    }).filter(function (item) { return item.profit != null; });
    if (!items.length) return '';
    var max = 0;
    items.forEach(function (item) { max = Math.max(max, Math.abs(item.profit)); });
    if (!max) max = 1;
    return '<div class="card" style="margin-bottom:12px;">'
      + '<div style="font-size:11px;font-weight:800;letter-spacing:1px;color:var(--text3);margin-bottom:10px;">PROFIT BY PROJECT</div>'
      + items.map(function (item) {
        var width = Math.max(6, Math.round(Math.abs(item.profit) / max * 100));
        var color = item.profit < 0 ? 'var(--red)' : 'var(--green)';
        return '<div style="margin-bottom:10px;">'
          + '<div style="display:flex;justify-content:space-between;gap:8px;font-size:13px;margin-bottom:4px;"><span style="font-weight:700;">' + showRecord(item, 'name') + '</span><span style="font-weight:800;color:' + color + ';">' + moneyText(item.profit) + '</span></div>'
          + '<div class="pj-bar"><div style="width:' + width + '%;background:' + color + ';"></div></div>'
          + '</div>';
      }).join('')
      + '</div>';
  }

  function monthSelect(selected) {
    var seen = {};
    (state.projects || []).forEach(function (p) {
      var key = String(p && p.date || '').slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(key)) seen[key] = 1;
    });
    var keys = Object.keys(seen).sort().reverse();
    var now = todayISO().slice(0, 7);
    if (keys.indexOf(now) < 0) keys.unshift(now);
    return '<select class="inp" style="width:auto;min-height:36px;margin:0;" onchange="setProjectMonth(this.value)" aria-label="Month">'
      + '<option value=""' + (selected ? '' : ' selected') + '>All months</option>'
      + keys.map(function (key) {
        var label = formatDay(key + '-01').replace(/^\w+, /, '') || key;
        var parts = key.split('-');
        var named = new Date(+parts[0], +parts[1] - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
        return '<option value="' + key + '"' + (selected === key ? ' selected' : '') + '>' + esc(named || label) + '</option>';
      }).join('')
      + '</select>';
  }

  window.setProjectFilter = function (name) {
    window._pjFilter = name;
    renderProjects();
  };

  window.setProjectMonth = function (value) {
    window._pjMonth = value || '';
    renderProjects();
  };

  window.renderProjects = function renderProjects() {
    ensureStyles();
    ensureArrays();
    flushProjectCreates();
    flushProjectPatches();
    var root = document.getElementById('projects-root');
    if (root) {
      if (window._projectsUnreadable && !(state.projects || []).length) root.innerHTML = unreadableHtml();
      else root.innerHTML = listHtml();
    }
    if (document.getElementById('pj-overlay') && !window._projectUploadBusy && !overlayTyping()) paintOverlay();
  };

  window.renderProjectsDash = function () {
    var card = document.getElementById('dash-projects-card');
    var list = document.getElementById('dash-projects-list');
    if (!card || !list) return;
    ensureArrays();
    if (window._projectsUnreadable && !(state.projects || []).length) { card.style.display = 'none'; return; }
    var today = todayISO();
    var rows = (state.projects || []).filter(function (p) {
      if (!p || P().hasMoney(p.name)) return false;
      var prog = progressOf(p);
      return !prog.complete && (p.date === today || p.date < today);
    }).slice(0, 4);
    var issues = (window._projectIssues || []).filter(function (row) { return row && row.kind === 'issue'; }).slice(0, 6);
    if (!rows.length && !issues.length) { card.style.display = 'none'; return; }
    card.style.display = '';
    var issueHtml = issues.map(function (row) {
      return '<div class="pj-muted" style="margin-bottom:6px;"><b style="color:var(--red);">' + esc(row.summary || 'Problem') + '</b>'
        + (row.note ? '<br>' + esc(row.note) : '') + '</div>';
    }).join('');
    list.innerHTML = issueHtml + rows.map(function (p) {
      var prog = progressOf(p);
      return '<button class="card-flat" style="width:100%;text-align:left;cursor:pointer;margin-bottom:6px;color:inherit;font:inherit;border:1px solid var(--border);" onclick="switchTab(\'projects\');setTimeout(function(){openProject(\'' + esc(p.id) + '\');},30);">'
        + '<div style="display:flex;justify-content:space-between;gap:8px;"><div style="font-weight:700;">' + showRecord(p, 'name') + '</div>'
        + '<div style="font-size:12px;font-weight:800;color:var(--green);">' + prog.done + '/' + prog.total + '</div></div>'
        + '<div class="pj-muted">' + esc(formatDay(p.date)) + '</div>'
        + bar(prog)
        + '</button>';
    }).join('');
  };

  window.projectsFieldBannerHtml = function () {
    ensureArrays();
    var today = todayISO();
    var rows = (state.projects || []).filter(function (p) {
      return p && p.date === today && !P().hasMoney(p.name) && !progressOf(p).complete;
    });
    if (!rows.length) return '';
    var bits = rows.slice(0, 3).map(function (p) {
      var prog = progressOf(p);
      return '<button onclick="switchTab(\'projects\');setTimeout(function(){openProject(\'' + esc(p.id) + '\');},30);" style="width:100%;text-align:left;background:var(--bg3);border:none;border-radius:10px;padding:10px 12px;margin-bottom:6px;color:inherit;cursor:pointer;">'
        + '<div style="display:flex;justify-content:space-between;gap:8px;"><div style="font-weight:800;font-size:14px;">' + showRecord(p, 'name') + '</div>'
        + '<div style="font-size:12px;font-weight:800;color:var(--green);">' + prog.done + '/' + prog.total + '</div></div>'
        + '<div class="pj-muted">' + tSafe('Before and after photos') + '</div></button>';
    }).join('');
    return '<div style="background:rgba(63,185,80,.08);border:1px solid rgba(63,185,80,.3);border-radius:14px;padding:12px;margin-bottom:12px;">'
      + '<div style="font-size:11px;font-weight:800;color:var(--green);letter-spacing:1px;margin-bottom:8px;">' + tSafe('PROJECTS TODAY') + '</div>'
      + bits + '</div>';
  };

  function overlayTyping() {
    var el = document.activeElement;
    if (!el || !el.closest) return false;
    if (!el.closest('#pj-overlay')) return false;
    var tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  }

  function closeProjectOverlay() {
    var el = document.getElementById('pj-overlay');
    if (el) el.remove();
    window._pjScreen = null;
  }
  window.closeProjectOverlay = closeProjectOverlay;

  function openOverlay() {
    var el = document.getElementById('pj-overlay');
    if (!el) {
      el = document.createElement('div');
      el.id = 'pj-overlay';
      document.body.appendChild(el);
    }
    return el;
  }

  function paintOverlay() {
    var screen = window._pjScreen;
    if (!screen) return;
    if (screen.type === 'create' || screen.type === 'edit') return;
    if (screen.type === 'section') paintSection(screen.id);
    else if (screen.type === 'project') paintProject(screen.id);
  }

  window.openProject = function (id) {
    ensureStyles();
    window._pjScreen = { type: 'project', id: id };
    paintProject(id);
  };

  function paintProject(id) {
    var project = findProject(id);
    var el = openOverlay();
    if (!project) {
      el.innerHTML = '<button class="btn btn-outline" onclick="closeProjectOverlay()">Back</button><div class="card">That project is no longer on this phone.</div>';
      return;
    }
    var manager = state.role === 'manager';
    var prog = progressOf(project);
    var groups = P().groupStops(sectionsOf(id));
    var desc = showRecord(project, 'description');
    var html = '<div class="pj-top"><div><div style="font-size:12px;color:var(--text3);letter-spacing:.4px;">' + esc(formatDay(project.date)) + '</div>'
      + '<div style="font-size:22px;font-weight:800;line-height:1.15;margin-top:2px;">' + showRecord(project, 'name') + '</div>'
      + '<div class="pj-muted" style="margin-top:4px;">' + esc(progLabel(prog, project)) + (project.propertyName && showCrewText(project.propertyName) ? ' · ' + showCrewText(project.propertyName) : '') + '</div>'
      + '</div><button class="close-btn" onclick="closeProjectOverlay()" aria-label="Close">✕</button></div>';
    html += bar(prog);
    html += loadSheetHtml(project);
    if (manager) html += projectIssuesHtml(project);
    if (manager && typeof window.healthProjectPanelHtml === 'function') html += window.healthProjectPanelHtml(project);
    if (desc) html += '<div class="card" style="margin-top:12px;font-size:14px;line-height:1.45;">' + desc + '</div>';
    if (!desc && P().hasMoney(project.description)) {
      html += '<div class="card" style="margin-top:12px;color:var(--yellow);">A description was hidden because it contained a price. '
        + (manager ? 'Edit the project and remove the price.' : 'Ask the office to fix the description.') + '</div>';
    }
    var addr = showCrewText(project.addressLabel);
    if (addr && groups.length <= 1) {
      var href = mapsHref(project.addressLabel);
      html += '<a class="pj-go" href="' + esc(href) + '" target="_blank" rel="noopener" style="display:flex;align-items:center;justify-content:center;margin-top:10px;background:rgba(88,166,255,.15);border:1px solid rgba(88,166,255,.3);border-radius:12px;color:var(--blue);text-decoration:none;font-weight:800;">'
        + tSafe('Go') + ' · ' + addr + '</a>';
    }
    if (manager) html += officeCard(project);
    html += '<div style="height:12px;"></div>';
    if (groups.length > 1 || project.kind === 'stops') {
      html += groups.map(function (g) {
        var gp = P().progress(g.sections);
        var only = g.sections.length === 1 ? g.sections[0] : null;
        var click = only
          ? 'openProjectSection(\'' + esc(only.id) + '\')'
          : 'openProjectStop(\'' + esc(project.id) + '\',\'' + esc(g.key) + '\')';
        var note = showRecord(g, 'description');
        return '<button class="card pj-card" onclick="' + click + '">'
          + '<div style="display:flex;justify-content:space-between;gap:8px;"><div style="font-weight:800;">' + (showCrewText(g.label) || tSafe('Home')) + '</div>'
          + '<div style="font-size:12px;font-weight:800;color:' + (gp.complete ? 'var(--green)' : 'var(--text3)') + ';">' + (gp.complete ? '✓' : (gp.done + '/' + gp.total)) + '</div></div>'
          + (note ? '<div class="pj-muted" style="margin-top:4px;">' + note + '</div>' : '')
          + '</button>';
      }).join('');
    } else {
      var secs = (groups[0] && groups[0].sections) || [];
      html += secs.map(sectionRow).join('');
    }
    if (manager) {
      html += '<div class="pj-actions">';
      var anyDone = sectionsOf(id).some(function (s) { return P().isSectionDone(s); });
      var reportLabel = prog.complete && prog.total ? 'Final report' : 'Completion report';
      html += '<button class="btn btn-green" ' + (anyDone ? '' : 'disabled style="opacity:.45;"') + ' onclick="openCompletionReport(\'' + esc(project.id) + '\')">' + reportLabel + '</button>';
      if (project.kind === 'stops') {
        html += '<button class="btn btn-outline" onclick="openAddProjectHome(\'' + esc(project.id) + '\')">+ Add a home</button>';
      } else {
        html += '<button class="btn btn-outline" onclick="openAddProjectSection(\'' + esc(project.id) + '\')">+ Add a section</button>';
      }
      html += '<button class="btn btn-outline" onclick="openProjectEdit(\'' + esc(project.id) + '\')">Edit project</button>';
      html += '<button class="btn btn-outline" style="color:var(--red);border-color:rgba(248,81,73,.4);" onclick="deleteProject(\'' + esc(project.id) + '\')">Delete project</button>';
      html += '</div>';
    }
    el.innerHTML = html;
  }

  function sectionRow(s) {
    var done = P().isSectionDone(s);
    var b = (s.beforePhotos || []).length;
    var a = (s.afterPhotos || []).length;
    return '<button class="card pj-card" onclick="openProjectSection(\'' + esc(s.id) + '\')">'
      + '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">'
      + '<div><div style="font-weight:800;">' + (showRecord(s, 'name') || tSafe('Section')) + '</div>'
      + '<div class="pj-muted" style="margin-top:3px;">' + (done ? (tSafe('Done') + (s.completedAt ? ' · ' + esc(formatWhen(s.completedAt)) : '')) : (b ? b + ' ' + tSafe('before') : tSafe('No before')) + ' · ' + (a ? a + ' ' + tSafe('after') : tSafe('no after'))) + '</div></div>'
      + '<div style="font-size:18px;color:' + (done ? 'var(--green)' : 'var(--text3)') + ';">' + (done ? '✓' : '›') + '</div></div></button>';
  }

  window.openProjectStop = function (projectId, stopKey) {
    var project = findProject(projectId);
    if (!project) return;
    var group = P().groupStops(sectionsOf(projectId)).find(function (g) { return g.key === stopKey; });
    if (!group) return;
    if (group.sections.length === 1) { openProjectSection(group.sections[0].id); return; }
    var el = openOverlay();
    window._pjScreen = { type: 'project', id: projectId, stopKey: stopKey };
    var note = showRecord(group, 'description');
    var href = mapsHref(group.label);
    el.innerHTML = '<div class="pj-top"><div><button onclick="openProject(\'' + esc(projectId) + '\')" style="background:none;border:none;color:var(--blue);font-weight:700;padding:0 0 6px;cursor:pointer;">← ' + showRecord(project, 'name') + '</button>'
      + '<div style="font-size:22px;font-weight:800;">' + (showCrewText(group.label) || tSafe('Home')) + '</div></div>'
      + '<button class="close-btn" onclick="closeProjectOverlay()">✕</button></div>'
      + (note ? '<div class="card" style="margin-bottom:10px;">' + note + '</div>' : '')
      + (href ? '<a class="pj-go" href="' + esc(href) + '" target="_blank" rel="noopener" style="display:flex;align-items:center;justify-content:center;margin-bottom:10px;background:rgba(88,166,255,.15);border:1px solid rgba(88,166,255,.3);border-radius:12px;color:var(--blue);text-decoration:none;font-weight:800;">' + tSafe('Go') + '</a>' : '')
      + group.sections.map(sectionRow).join('');
  };

  function photoTile(photo, caption) {
    var when = formatWhen(photo.at);
    var by = showCrewText(photo.by);
    if (state.role === 'manager' && photo.takenAt) when = formatWhen(photo.takenAt) || photo.takenAt;
    var cap = [when, by].filter(Boolean).join(' · ');
    return '<button type="button" onclick="openPhoto(\'' + esc(photo.url) + '\',\'' + esc(cap || caption) + '\')" style="display:block;width:100%;padding:0;border:none;background:none;cursor:zoom-in;margin-bottom:8px;">'
      + '<img class="pj-shot" alt="' + esc(caption) + '" src="' + esc(photo.url) + '" referrerpolicy="no-referrer"/>'
      + (cap ? '<div class="pj-muted" style="text-align:left;margin-top:4px;">' + esc(cap) + '</div>' : '')
      + '</button>';
  }

  function referenceBlock(section) {
    var manager = state.role === 'manager';
    var imgs = (section.referenceImages || []).filter(function (img) {
      return img && typeof img.url === 'string' && img.url.indexOf('https://') === 0;
    });
    if (!imgs.length && !manager) return '';
    var html = '';
    if (imgs.length) {
      html += '<div style="margin-bottom:10px;"><div style="font-size:11px;font-weight:800;letter-spacing:1px;color:var(--text3);margin-bottom:6px;">' + tSafe('Design drawing') + '</div>';
      imgs.forEach(function (img) {
        var cap = img.caption || tSafe('Design drawing');
        html += '<button type="button" onclick="openPhoto(\'' + esc(img.url) + '\',\'' + esc(cap) + '\')" style="display:block;width:100%;padding:0;border:none;background:none;cursor:zoom-in;margin-bottom:8px;">'
          + '<img class="pj-drawing" alt="' + esc(cap) + '" src="' + esc(img.url) + '" referrerpolicy="no-referrer"/>'
          + '</button>';
        if (manager) {
          html += '<button type="button" class="btn btn-outline" style="width:100%;min-height:44px;margin:-2px 0 10px;color:var(--red);border-color:rgba(248,81,73,.4);" onclick="removeDesignDrawing(\'' + esc(section.id) + '\',\'' + esc(img.path) + '\')">Remove design drawing</button>';
        }
      });
      html += '</div>';
    }
    if (manager && imgs.length < 4) {
      var inputId = 'pj-ref-' + section.id;
      html += '<input class="pj-file" id="' + esc(inputId) + '" type="file" accept="image/jpeg,.jpg,image/*" onchange="projectsOnReferenceFile(\'' + esc(section.id) + '\', this)">'
        + '<button type="button" class="btn btn-outline" style="width:100%;min-height:48px;margin-bottom:10px;" onclick="document.getElementById(\'' + esc(inputId) + '\').click()">Add design drawing</button>';
    }
    return html;
  }

  function sideColumn(title, photos) {
    var body = (photos || []).map(function (ph) { return photoTile(ph, title); }).join('');
    if (!body) body = '<div class="pj-muted" style="padding:18px 6px;text-align:center;">' + tSafe('None yet') + '</div>';
    return '<div><div style="font-size:11px;font-weight:800;letter-spacing:1px;color:var(--text3);margin-bottom:6px;">' + tSafe(title) + '</div>' + body + '</div>';
  }

  window.openProjectSection = function (id) {
    ensureStyles();
    window._pjScreen = { type: 'section', id: id };
    paintSection(id);
  };

  function paintSection(id) {
    var section = findSection(id);
    var el = openOverlay();
    if (!section) {
      el.innerHTML = '<button class="btn btn-outline" onclick="closeProjectOverlay()">Back</button>';
      return;
    }
    var project = findProject(section.projectId);
    var manager = state.role === 'manager';
    var done = P().isSectionDone(section);
    var ready = P().canComplete(section);
    var back = 'openProject(\'' + esc(section.projectId) + '\')';
    if (project && project.kind === 'stops') {
      var group = P().groupStops(sectionsOf(project.id)).find(function (g) { return g.key === section.stopKey; });
      if (group && group.sections.length > 1) back = 'openProjectStop(\'' + esc(project.id) + '\',\'' + esc(section.stopKey) + '\')';
    }
    var note = showRecord(section, 'description') || showRecord(section, 'stopDescription');
    var job = project ? showRecord(project, 'description') : '';
    if (note && note === job) note = '';
    var html = '<div class="pj-top"><div style="min-width:0;"><button onclick="' + back + '" style="background:none;border:none;color:var(--blue);font-weight:700;padding:0 0 6px;cursor:pointer;">' + tSafe('← Back') + '</button>'
      + '<div style="font-size:12px;color:var(--text3);">' + (project ? showRecord(project, 'name') : '') + '</div>'
      + '<div style="font-size:22px;font-weight:800;line-height:1.15;">' + (showCrewText(section.stopLabel) || '') + '</div>'
      + '<div style="font-size:15px;font-weight:700;margin-top:2px;">' + (showRecord(section, 'name') || tSafe('Section')) + '</div>'
      + '</div><button class="close-btn" onclick="closeProjectOverlay()">✕</button></div>';
    html += checklistHtml(section);
    if (job && section.stopKey === 'main') html += '<details style="margin-bottom:10px;"><summary style="font-weight:800;cursor:pointer;">' + tSafe('Details') + '</summary><div class="card" style="margin-top:8px;font-size:14px;line-height:1.45;">' + job + '</div></details>';
    else if (note) html += '<details style="margin-bottom:10px;"><summary style="font-weight:800;cursor:pointer;">' + tSafe('Details') + '</summary><div class="card" style="margin-top:8px;font-size:14px;line-height:1.45;">' + note + '</div></details>';
    else if (job) html += '<details style="margin-bottom:10px;"><summary style="font-weight:800;cursor:pointer;">' + tSafe('Details') + '</summary><div class="card" style="margin-top:8px;font-size:14px;line-height:1.45;">' + job + '</div></details>';
    var href = mapsHref(section.stopLabel);
    if (href && project && project.kind === 'stops') {
      html += '<a class="pj-go" href="' + esc(href) + '" target="_blank" rel="noopener" style="display:flex;align-items:center;justify-content:center;margin-bottom:10px;background:rgba(88,166,255,.15);border:1px solid rgba(88,166,255,.3);border-radius:12px;color:var(--blue);text-decoration:none;font-weight:800;">' + tSafe('Go') + '</a>';
    }
    html += referenceBlock(section);
    html += '<div class="pj-grid">' + sideColumn('BEFORE', section.beforePhotos) + sideColumn('AFTER', section.afterPhotos) + '</div>';
    html += uploadStatusHtml(section.id, 'before') + uploadStatusHtml(section.id, 'after');
    if (!done) {
      html += '<div class="pj-pair">' + captureButtons(section.id, 'before', 'Before') + captureButtons(section.id, 'after', 'After') + '</div>';
      html += '<button class="btn btn-green" style="width:100%;margin-top:12px;min-height:52px;font-size:16px;' + (ready ? '' : 'opacity:.45;') + '" '
        + (ready ? 'onclick="completeProjectSection(\'' + esc(section.id) + '\')"' : 'disabled')
        + '>' + (ready ? tSafe('Mark this done') : tSafe('Add a before and an after photo')) + '</button>';
      html += '<button type="button" class="btn btn-outline" style="width:100%;margin-top:8px;min-height:48px;" onclick="openProjectProblem(\'' + esc(section.id) + '\')">' + tSafe('Problem') + '</button>';
      html += nextHomeButton(section);
    } else {
      html += '<div class="card" style="margin-top:12px;border:1px solid rgba(63,185,80,.35);">'
        + '<div style="font-weight:800;color:var(--green);">✓ ' + tSafe('Done') + '</div>'
        + '<div class="pj-muted">' + esc(formatWhen(section.completedAt)) + (showCrewText(section.completedBy) ? ' · ' + showCrewText(section.completedBy) : '') + '</div></div>';
      if (manager) html += '<button class="btn btn-outline" style="width:100%;margin-top:10px;min-height:48px;" onclick="reopenProjectSection(\'' + esc(section.id) + '\')">Reopen this section</button>';
      html += nextHomeButton(section);
    }
    if (manager) {
      html += '<div class="card" style="margin-top:10px;">'
        + '<div class="pj-muted" style="margin-bottom:6px;">Spanish for the crew. Leave a box blank to keep the English text.</div>'
        + '<label class="pj-muted">Spanish section name</label><input class="inp" id="pj-sec-name-es" value="' + esc(section.nameEs || '') + '" style="margin:4px 0 8px;">'
        + '<label class="pj-muted">Spanish section notes</label><textarea class="inp" id="pj-sec-desc-es" style="min-height:64px;margin:4px 0 8px;">' + esc(section.descriptionEs || '') + '</textarea>'
        + '<label class="pj-muted">Spanish home note</label><textarea class="inp" id="pj-sec-stop-es" style="min-height:64px;margin:4px 0 8px;">' + esc(section.stopDescriptionEs || '') + '</textarea>'
        + '<button type="button" class="btn btn-outline" style="width:100%;min-height:44px;" onclick="saveSectionSpanish(\'' + esc(section.id) + '\')">Save Spanish</button></div>';
      html += '<button class="btn btn-outline" style="width:100%;margin-top:8px;color:var(--red);border-color:rgba(248,81,73,.4);" onclick="deleteProjectSection(\'' + esc(section.id) + '\')">Delete this section</button>';
    }
    el.innerHTML = html;
  }

  function captureButtons(sectionId, kind, label) {
    var cam = 'pj-cam-' + sectionId + '-' + kind;
    var lib = 'pj-lib-' + sectionId + '-' + kind;
    return '<div><div style="font-size:11px;font-weight:800;letter-spacing:1px;color:var(--text3);margin-bottom:6px;">' + tSafe(label).toUpperCase() + '</div>'
      + '<input class="pj-file" id="' + cam + '" type="file" accept="image/*" capture="environment" onchange="projectsOnPhotoFile(\'' + esc(sectionId) + '\',\'' + kind + '\',this)">'
      + '<input class="pj-file" id="' + lib + '" type="file" accept="image/*" onchange="projectsOnPhotoFile(\'' + esc(sectionId) + '\',\'' + kind + '\',this)">'
      + '<button class="btn btn-green" style="width:100%;min-height:52px;margin-bottom:6px;" onclick="document.getElementById(\'' + cam + '\').click()">' + tSafe('Camera') + '</button>'
      + '<button class="btn btn-outline" style="width:100%;min-height:44px;" onclick="document.getElementById(\'' + lib + '\').click()">' + tSafe('Library') + '</button></div>';
  }

  function uploadStatusHtml(sectionId, kind) {
    var st = (window._projectUploadState || {})[sectionId + ':' + kind];
    if (!st) return '';
    var pct = Math.max(0, Math.min(100, Math.round((st.progress || 0) * 100)));
    var label = st.error ? tSafe(st.error) : (st.progress >= 1 ? tSafe('Saving…') : (tSafe('Uploading') + ' ' + pct + '%'));
    return '<div style="margin-top:8px;"><div class="pj-bar"><div style="width:' + pct + '%;' + (st.error ? 'background:var(--red);' : '') + '"></div></div>'
      + '<div class="pj-muted" style="margin-top:4px;">' + esc(label) + '</div>'
      + (st.error ? '<button class="btn btn-outline" style="margin-top:6px;min-height:44px;" onclick="projectsRetryUpload(\'' + esc(sectionId) + '\',\'' + kind + '\')">' + tSafe('Retry upload') + '</button>' : '')
      + '</div>';
  }

  function setUpload(sectionId, kind, patch) {
    window._projectUploadState = window._projectUploadState || {};
    var key = sectionId + ':' + kind;
    var cur = window._projectUploadState[key] || { progress: 0 };
    Object.keys(patch).forEach(function (k) { cur[k] = patch[k]; });
    window._projectUploadState[key] = cur;
    if (patch.clear) delete window._projectUploadState[key];
  }

  function compressFile(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('Could not read that photo.')); };
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var max = 1280;
          var w = img.width, h = img.height;
          if (w > max || h > max) {
            if (w >= h) { h = Math.round(h * max / w); w = max; }
            else { w = Math.round(w * max / h); h = max; }
          }
          var canvas = document.createElement('canvas');
          canvas.width = Math.max(1, w);
          canvas.height = Math.max(1, h);
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          function tryQ(q, left) {
            canvas.toBlob(function (blob) {
              if (!blob) { reject(new Error('Could not compress that photo.')); return; }
              if (blob.size < 1400000 || left <= 0) {
                if (blob.size >= 1500 * 1024) { reject(new Error('That photo is still too large. Move closer and try again.')); return; }
                resolve(blob);
              } else tryQ(Math.max(0.4, q - 0.12), left - 1);
            }, 'image/jpeg', q);
          }
          tryQ(0.72, 3);
        };
        img.onerror = function () { reject(new Error('That file is not a photo the phone can use.')); };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function blobToDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(reader.error || new Error('read')); };
      reader.readAsDataURL(blob);
    });
  }

  function saveSectionDoc(section) {
    replaceSection(section);
    save();
    if (window._dlFixture || !window._db || !window._fbSDK) return Promise.resolve();
    return writeDoc('projectSections', section);
  }

  window.projectsOnReferenceFile = function (sectionId, input) {
    if (state.role !== 'manager') return;
    var file = input && input.files && input.files[0];
    if (input) input.value = '';
    if (!file) return;
    var section = findSection(sectionId);
    if (!section) return;
    if ((section.referenceImages || []).length >= 4) {
      toast('4 design drawings is the limit.');
      return;
    }
    var caption = window.prompt('Caption for the crew (optional)') || '';
    compressFile(file).then(function (blob) {
      var path = P().referencePath(section.projectId, sectionId);
      return uploadBlob(blob, path).then(function (url) {
        return { url: url, path: path, caption: caption };
      });
    }).then(function (image) {
      var applied = P().addReference(findSection(sectionId), image);
      if (!applied.ok) throw new Error(applied.error);
      return saveSectionDoc(applied.section);
    }).then(function () {
      toast('Design drawing saved');
      paintSection(sectionId);
    }).catch(function (err) {
      toast((err && err.message) || 'Upload failed.');
      paintSection(sectionId);
    });
  };

  window.removeDesignDrawing = function (sectionId, path) {
    if (state.role !== 'manager') return;
    var section = findSection(sectionId);
    if (!section) return;
    var next = P().removeReference(section, path);
    saveSectionDoc(next).then(function () { paintSection(sectionId); }).catch(function () {
      toast('Removed on this phone. The server did not take it yet.');
      paintSection(sectionId);
    });
  };

  window.saveSectionSpanish = function (sectionId) {
    if (state.role !== 'manager') return;
    var section = findSection(sectionId);
    if (!section) return;
    var nameEs = P().cleanText((document.getElementById('pj-sec-name-es') || {}).value, 120);
    var descriptionEs = P().cleanText((document.getElementById('pj-sec-desc-es') || {}).value, 2000);
    var stopDescriptionEs = P().cleanText((document.getElementById('pj-sec-stop-es') || {}).value, 2000);
    if ((nameEs && !P().textOk(nameEs, 1, 120)) || (descriptionEs && !P().textOk(descriptionEs, 1, 2000)) || (stopDescriptionEs && !P().textOk(stopDescriptionEs, 1, 2000))) {
      toast('Remove any prices from the Spanish text.');
      return;
    }
    section.nameEs = nameEs;
    section.descriptionEs = descriptionEs;
    section.stopDescriptionEs = stopDescriptionEs;
    saveSectionDoc(section).then(function () {
      toast('Spanish saved');
      paintSection(sectionId);
    }).catch(function () {
      toast('Saved on this phone. The server did not take the Spanish yet.');
      paintSection(sectionId);
    });
  };

  window.projectsOnPhotoFile = function (sectionId, kind, input) {
    var file = input && input.files && input.files[0];
    if (input) input.value = '';
    if (!file) return;
    var section = findSection(sectionId);
    if (!section) return;
    if ((section[kind === 'after' ? 'afterPhotos' : 'beforePhotos'] || []).length >= 4) {
      toast(tSafe('4 photos is the limit on this side.'));
      return;
    }
    window._projectUploadBusy = true;
    setUpload(sectionId, kind, { progress: 0.02, error: '', blob: null, path: '' });
    paintSection(sectionId);
    Promise.all([compressFile(file), captureStamp()]).then(function (pair) {
      var blob = pair[0];
      var stamp = pair[1];
      var path = P().photoPath(section.projectId, sectionId, kind);
      setUpload(sectionId, kind, { blob: blob, path: path, by: who(), at: new Date().toISOString(), takenAt: stamp.takenAt, lat: stamp.lat, lng: stamp.lng, accuracy: stamp.accuracy, progress: 0.08, error: '' });
      return uploadBlob(blob, path, function (frac) {
        setUpload(sectionId, kind, { progress: 0.08 + frac * 0.84 });
        var node = document.querySelector('#pj-overlay .pj-bar > div');
        if (window._pjScreen && window._pjScreen.id === sectionId) paintSection(sectionId);
      });
    }).then(function (url) {
      var st = (window._projectUploadState || {})[sectionId + ':' + kind] || {};
      setUpload(sectionId, kind, { progress: 0.96, url: url });
      return attachPhoto(sectionId, kind, {
        url: url, path: st.path, at: st.at || new Date().toISOString(), by: st.by || who(),
        takenAt: st.takenAt || '', lat: st.lat, lng: st.lng, accuracy: st.accuracy
      });
    }).then(function () {
      setUpload(sectionId, kind, { clear: true });
      window._projectUploadBusy = false;
      toast(tSafe('Photo saved'));
      paintSection(sectionId);
    }).catch(function (err) {
      window._projectUploadBusy = false;
      var message = (err && err.message) ? err.message : 'Upload failed.';
      setUpload(sectionId, kind, { error: message, progress: (window._projectUploadState[sectionId + ':' + kind] || {}).progress || 0 });
      var st = window._projectUploadState[sectionId + ':' + kind];
      if (st && st.blob && st.path && typeof queuePendingPhoto === 'function') {
        blobToDataUrl(st.blob).then(function (dataUrl) {
          queuePendingPhoto({
            kind: 'projectPhoto',
            dataUrl: dataUrl,
            path: st.path,
            sectionId: sectionId,
            photoKind: kind,
            by: st.by || who(),
            at: st.at || new Date().toISOString()
          });
        }).catch(function () {});
      }
      if (typeof showUploadError === 'function') showUploadError(message, st && st.path);
      paintSection(sectionId);
    });
  };

  window.projectsRetryUpload = function (sectionId, kind) {
    var st = (window._projectUploadState || {})[sectionId + ':' + kind];
    if (!st || !st.path || (!st.blob && !st.url)) { toast(tSafe('Take the photo again.')); return; }
    window._projectUploadBusy = true;
    setUpload(sectionId, kind, { error: '', progress: st.url ? 0.9 : 0.1 });
    paintSection(sectionId);
    var uploaded = st.url ? Promise.resolve(st.url) : uploadBlob(st.blob, st.path, function (frac) {
      setUpload(sectionId, kind, { progress: 0.1 + frac * 0.8 });
      paintSection(sectionId);
    });
    uploaded.then(function (url) {
      setUpload(sectionId, kind, { url: url });
      return attachPhoto(sectionId, kind, { url: url, path: st.path, at: st.at || new Date().toISOString(), by: st.by || who() });
    }).then(function () {
      setUpload(sectionId, kind, { clear: true });
      window._projectUploadBusy = false;
      toast(tSafe('Photo saved'));
      paintSection(sectionId);
    }).catch(function (err) {
      window._projectUploadBusy = false;
      setUpload(sectionId, kind, { error: (err && err.message) || 'Upload failed. Check the signal and retry.' });
      paintSection(sectionId);
    });
  };

  function uploadBlob(blob, path, onProgress) {
    if (window._dlFixture) {
      if (onProgress) onProgress(1);
      return blobToDataUrl(blob);
    }
    if (!window._storage || !window._fbSDK || !window._fbSDK.ref) {
      return Promise.reject(new Error('Storage is still connecting. Retry in a moment.'));
    }
    var sdk = window._fbSDK;
    var ref = sdk.ref(window._storage, path);
    if (sdk.uploadBytesResumable) {
      return new Promise(function (resolve, reject) {
        var task = sdk.uploadBytesResumable(ref, blob, { contentType: 'image/jpeg' });
        task.on('state_changed', function (snap) {
          if (onProgress && snap.totalBytes) onProgress(snap.bytesTransferred / snap.totalBytes);
        }, function (err) {
          reject(new Error((err && (err.code || err.message)) || 'Upload failed.'));
        }, function () {
          sdk.getDownloadURL(task.snapshot.ref).then(resolve, reject);
        });
      });
    }
    return blobToDataUrl(blob).then(function (dataUrl) {
      return new Promise(function (resolve, reject) {
        if (typeof uploadPhotoToStorage !== 'function') { reject(new Error('Upload is not ready.')); return; }
        uploadPhotoToStorage(dataUrl, path, resolve, function (msg) { reject(new Error(msg || 'Upload failed.')); });
      });
    });
  }

  function attachPhoto(sectionId, kind, photo) {
    var section = findSection(sectionId);
    if (!section) return Promise.reject(new Error('That section is gone.'));
    var applied = P().appendPhoto(section, kind, photo);
    if (!applied.ok) return Promise.reject(new Error(applied.error));
    if (applied.duplicate) return Promise.resolve();
    replaceSection(applied.section);
    save();
    if (window._dlFixture || !window._db || !window._fbSDK || !window._fbSDK.runTransaction) return Promise.resolve();
    var field = kind === 'after' ? 'afterPhotos' : 'beforePhotos';
    var entry = applied.section[field][applied.section[field].length - 1];
    var ref = window._fbSDK.doc(window._db, 'projectSections', sectionId);
    return window._fbSDK.runTransaction(window._db, function (tx) {
      return tx.get(ref).then(function (snap) {
        if (!snap.exists()) throw new Error('That section is not on the server yet.');
        var data = snap.data() || {};
        var list = Array.isArray(data[field]) ? data[field].slice() : [];
        if (list.some(function (p) { return p && p.path === entry.path; })) return;
        if (list.length >= 4) throw new Error('4 photos is the limit on this side.');
        list.push({ url: entry.url, path: entry.path, at: entry.at, by: entry.by });
        var patch = {};
        patch[field] = list;
        tx.update(ref, patch);
      });
    }).catch(function (err) {
      replaceSection(section);
      save();
      queuePatch(sectionId, field, entry);
      throw new Error((err && err.message) || 'The photo uploaded, but the job did not record it. Retry.');
    });
  }

  window.projectsAttachUploadedPhoto = function (entry, url) {
    if (!entry || !entry.sectionId) return;
    attachPhoto(entry.sectionId, entry.photoKind || 'before', {
      url: url,
      path: entry.path,
      at: entry.at || new Date().toISOString(),
      by: entry.by || who()
    }).then(function () {
      if (window._pjScreen && window._pjScreen.type === 'section') paintSection(window._pjScreen.id);
      else if (typeof renderProjects === 'function') renderProjects();
    }).catch(function (err) {
      if (typeof showUploadError === 'function') showUploadError(err.message, entry.path);
    });
  };

  function queuePatch(sectionId, field, entry) {
    try {
      var q = JSON.parse(localStorage.getItem('dl_project_patches') || '[]');
      if (!Array.isArray(q)) q = [];
      q.push({ sectionId: sectionId, field: field, entry: entry });
      localStorage.setItem('dl_project_patches', JSON.stringify(q));
    } catch (e) {}
  }

  var _flushingPatches = false;
  function flushProjectPatches() {
    if (_flushingPatches || window._dlFixture || !window._db || !window._fbSDK || !window._fbSDK.runTransaction || !window._authReady) return;
    var q;
    try { q = JSON.parse(localStorage.getItem('dl_project_patches') || '[]'); } catch (e) { return; }
    if (!q || !q.length) return;
    _flushingPatches = true;
    var item = q[0];
    var ref = window._fbSDK.doc(window._db, 'projectSections', item.sectionId);
    window._fbSDK.runTransaction(window._db, function (tx) {
      return tx.get(ref).then(function (snap) {
        if (!snap.exists()) return;
        var data = snap.data() || {};
        var list = Array.isArray(data[item.field]) ? data[item.field].slice() : [];
        if (list.some(function (p) { return p && p.path === item.entry.path; })) return;
        if (list.length >= 4) return;
        list.push(item.entry);
        var patch = {};
        patch[item.field] = list;
        tx.update(ref, patch);
      });
    }).then(function () {
      q.shift();
      localStorage.setItem('dl_project_patches', JSON.stringify(q));
      _flushingPatches = false;
      flushProjectPatches();
    }).catch(function () { _flushingPatches = false; });
  }

  function captureStamp() {
    var stamp = { takenAt: new Date().toISOString(), lat: null, lng: null, accuracy: null };
    return new Promise(function (resolve) {
      var settled = false;
      function finish() { if (!settled) { settled = true; resolve(stamp); } }
      if (!navigator.geolocation) { finish(); return; }
      var timer = setTimeout(finish, 4000);
      try {
        navigator.geolocation.getCurrentPosition(function (pos) {
          clearTimeout(timer);
          if (pos && pos.coords) {
            stamp.lat = Math.round(pos.coords.latitude * 1e6) / 1e6;
            stamp.lng = Math.round(pos.coords.longitude * 1e6) / 1e6;
            if (pos.coords.accuracy != null && isFinite(pos.coords.accuracy)) stamp.accuracy = Math.round(pos.coords.accuracy);
          }
          finish();
        }, function () { clearTimeout(timer); finish(); }, { enableHighAccuracy: true, timeout: 3500, maximumAge: 120000 });
      } catch (e) { clearTimeout(timer); finish(); }
    });
  }

  function checklistLabel(item) {
    var text = crewSeesSpanish() && item.textEs ? item.textEs : item.text;
    var bits = [tSafe(item.kind === 'remove' ? 'Remove' : item.kind === 'plant' ? 'Plant' : item.kind === 'mulch' ? 'Mulch' : 'Other')];
    if (text) bits.push(text);
    if (item.size) bits.push(item.size);
    if (item.qty != null && item.qty !== '') bits.push('× ' + item.qty);
    return bits.join(' · ');
  }

  function checklistHtml(section) {
    var items = section.checklist || [];
    var manager = state.role === 'manager';
    if (!items.length && !manager) return '';
    var html = '<div class="card" style="margin-bottom:10px;"><div style="font-size:11px;font-weight:800;letter-spacing:1px;color:var(--text3);margin-bottom:4px;">' + tSafe('Checklist') + '</div>';
    items.forEach(function (item) {
      if (!item) return;
      html += '<label class="pj-check"><input type="checkbox"' + (item.done ? ' checked' : '') + (manager ? ' disabled' : '') + ' onchange="toggleProjectCheck(\'' + esc(section.id) + '\',\'' + esc(item.id) + '\', this.checked)">'
        + '<span style="' + (item.done ? 'opacity:.55;text-decoration:line-through;' : '') + '">' + esc(checklistLabel(item)) + '</span></label>';
    });
    if (!items.length) html += '<div class="pj-muted">' + tSafe('No checklist yet.') + '</div>';
    if (manager) html += '<button type="button" class="btn btn-outline" style="width:100%;min-height:44px;margin-top:8px;" onclick="openChecklistEditor(\'' + esc(section.id) + '\')">' + tSafe('Edit checklist') + '</button>';
    html += '</div>';
    return html;
  }

  function nextHomeButton(section) {
    var project = findProject(section.projectId);
    if (!project) return '';
    var next = P().nextOpenSection(sectionsOf(project.id), section.id);
    if (!next || next.id === section.id) return '';
    var label = showCrewText(next.stopLabel) || showRecord(next, 'name') || tSafe('Next home');
    return '<button type="button" class="btn btn-outline" style="width:100%;margin-top:8px;min-height:52px;font-weight:800;" onclick="openProjectSection(\'' + esc(next.id) + '\')">' + tSafe('Next home') + ' · ' + label + '</button>';
  }

  function loadSheetHtml(project) {
    var lines = P().loadLines(sectionsOf(project.id));
    if (!lines.length) return '';
    var checks = project.loadSheetChecks || {};
    var html = '<div class="card" style="margin-top:12px;"><div style="font-size:11px;font-weight:800;letter-spacing:1px;color:var(--text3);margin-bottom:4px;">' + tSafe('Load sheet') + '</div>';
    lines.forEach(function (line) {
      var name = crewSeesSpanish() && line.nameEs ? line.nameEs : line.name;
      var label = name + (line.size ? ' ' + line.size : '') + ' × ' + line.qty;
      html += '<label class="pj-check"><input type="checkbox"' + (checks[line.key] ? ' checked' : '') + ' onchange="toggleLoadLine(\'' + esc(project.id) + '\',\'' + esc(line.key) + '\', this.checked)">'
        + '<span>' + esc(label) + '</span></label>';
    });
    html += '</div>';
    return html;
  }

  function issuesFor(projectId) {
    return (window._projectIssues || []).filter(function (row) { return row && row.projectId === projectId && row.kind === 'issue'; });
  }

  function issueBadge(projectId) {
    var n = issuesFor(projectId).length;
    if (!n || state.role !== 'manager') return '';
    return ' · ' + n + ' ' + (n === 1 ? tSafe('problem') : tSafe('problems'));
  }

  function projectIssuesHtml(project) {
    var rows = (window._projectIssues || []).filter(function (row) { return row && row.projectId === project.id; });
    if (!rows.length) return '';
    rows = rows.slice().sort(function (a, b) { return String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });
    var html = '<div class="card" style="margin-top:12px;border:1px solid rgba(248,81,73,.35);"><div style="font-size:11px;font-weight:800;letter-spacing:1px;color:var(--red);margin-bottom:6px;">' + tSafe('Problems') + '</div>';
    rows.slice(0, 12).forEach(function (row) {
      html += '<div class="pj-muted" style="margin-bottom:6px;"><b style="color:var(--text);">' + esc(row.summary || row.issueType || row.kind) + '</b>';
      if (row.note) html += '<br>' + esc(row.note);
      html += '</div>';
    });
    html += '</div>';
    return html;
  }

  function writeNotice(doc) {
    window._projectIssues = (window._projectIssues || []).filter(function (row) { return row.id !== doc.id; }).concat([doc]);
    if (window._dlFixture || !window._db || !window._fbSDK) return Promise.resolve();
    var body = JSON.parse(JSON.stringify(doc));
    delete body.id;
    return window._fbSDK.setDoc(window._fbSDK.doc(window._db, 'projectIssues', doc.id), body);
  }

  window.toggleProjectCheck = function (sectionId, itemId, done) {
    if (state.role === 'manager') return;
    var section = findSection(sectionId);
    if (!section) return;
    var next = P().toggleChecklistItem(section, itemId, done, who(), new Date().toISOString());
    replaceSection(next);
    save();
    if (window._dlFixture || !window._db || !window._fbSDK) { paintSection(sectionId); return; }
    window._fbSDK.updateDoc(window._fbSDK.doc(window._db, 'projectSections', sectionId), { checklist: next.checklist })
      .then(function () { paintSection(sectionId); })
      .catch(function () { toast(tSafe('Saved on this phone. The server did not take the check yet.')); paintSection(sectionId); });
  };

  window.toggleLoadLine = function (projectId, key, on) {
    var project = findProject(projectId);
    if (!project) return;
    var checks = {};
    Object.keys(project.loadSheetChecks || {}).forEach(function (k) { checks[k] = project.loadSheetChecks[k]; });
    if (on) checks[key] = true;
    else delete checks[key];
    project.loadSheetChecks = checks;
    save();
    if (!window._dlFixture && window._db && window._fbSDK) {
      window._fbSDK.updateDoc(window._fbSDK.doc(window._db, 'projects', projectId), { loadSheetChecks: checks }).catch(function () {
        toast(tSafe('Saved on this phone. The server did not take the load sheet yet.'));
      });
    }
    if (window._pjScreen && window._pjScreen.type === 'project') paintProject(projectId);
  };

  window.openProjectProblem = function (sectionId) {
    var section = findSection(sectionId);
    if (!section) return;
    var types = [['missing_plant', 'Missing plant'], ['irrigation', 'Irrigation'], ['resident', 'Resident'], ['damage', 'Damage'], ['other', 'Other']];
    var html = '<div class="pj-top"><div style="font-size:22px;font-weight:800;">' + tSafe('Problem') + '</div><button class="close-btn" onclick="openProjectSection(\'' + esc(sectionId) + '\')">✕</button></div>';
    html += '<div class="pills" style="margin-bottom:10px;">';
    types.forEach(function (pair, i) {
      html += '<button type="button" class="pill' + (i === 0 ? ' active' : '') + '" data-issue="' + pair[0] + '" onclick="document.querySelectorAll(\'[data-issue]\').forEach(function(b){b.classList.remove(\'active\');});this.classList.add(\'active\');">' + tSafe(pair[1]) + '</button>';
    });
    html += '</div><label class="pj-muted">' + tSafe('Note') + '</label><textarea class="inp" id="pj-issue-note" style="min-height:72px;margin:4px 0 10px;"></textarea>';
    html += '<input class="pj-file" id="pj-issue-photo" type="file" accept="image/*" capture="environment">';
    html += '<button type="button" class="btn btn-outline" style="width:100%;min-height:44px;margin-bottom:8px;" onclick="document.getElementById(\'pj-issue-photo\').click()">' + tSafe('Add photo') + '</button>';
    html += '<button type="button" class="btn btn-green" style="width:100%;min-height:52px;" onclick="saveProjectProblem(\'' + esc(sectionId) + '\')">' + tSafe('Send problem') + '</button>';
    openOverlay().innerHTML = html;
  };

  window.saveProjectProblem = function (sectionId) {
    var section = findSection(sectionId);
    var project = section && findProject(section.projectId);
    if (!section || !project) return;
    var active = document.querySelector('#pj-overlay .pill.active');
    var issueType = active ? active.getAttribute('data-issue') : 'other';
    var note = P().cleanText((document.getElementById('pj-issue-note') || {}).value, 500);
    if (P().hasMoney(note)) { toast(tSafe('Remove any prices from the note.')); return; }
    var file = (document.getElementById('pj-issue-photo') || {}).files && document.getElementById('pj-issue-photo').files[0];
    var id = P().newId('iss_');
    var stampPromise = captureStamp();
    var photoPromise = file ? Promise.all([compressFile(file), stampPromise]).then(function (pair) {
      var path = P().issuePath(section.projectId, section.id);
      return uploadBlob(pair[0], path).then(function (url) {
        return { url: url, path: path, stamp: pair[1] };
      });
    }) : stampPromise.then(function (stamp) { return { url: '', path: '', stamp: stamp }; });
    photoPromise.then(function (photo) {
      var doc = {
        id: id,
        projectId: project.id,
        sectionId: section.id,
        stopLabel: section.stopLabel || '',
        sectionName: section.name || '',
        kind: 'issue',
        issueType: issueType,
        note: note,
        photoUrl: photo.url || '',
        photoPath: photo.path || '',
        takenAt: photo.stamp.takenAt || '',
        lat: photo.stamp.lat,
        lng: photo.stamp.lng,
        accuracy: photo.stamp.accuracy,
        createdAt: new Date().toISOString(),
        createdBy: who(),
        progressDone: 0,
        progressTotal: 0,
        summary: (section.stopLabel || section.name || 'Section') + ' · ' + (issueType === 'missing_plant' ? 'Missing plant' : issueType === 'irrigation' ? 'Irrigation' : issueType === 'resident' ? 'Resident' : issueType === 'damage' ? 'Damage' : 'Other')
      };
      return writeNotice(doc);
    }).then(function () {
      toast(tSafe('Problem sent'));
      paintSection(sectionId);
    }).catch(function (err) {
      toast((err && err.message) || tSafe('Upload failed.'));
    });
  };

  window.openChecklistEditor = function (sectionId) {
    if (state.role !== 'manager') return;
    var section = findSection(sectionId);
    if (!section) return;
    window._pjChecklistDraft = (section.checklist || []).map(function (item) { return item; });
    paintChecklistEditor(sectionId);
  };

  function paintChecklistEditor(sectionId) {
    var rows = window._pjChecklistDraft || [];
    var html = '<div class="pj-top"><div style="font-size:22px;font-weight:800;">' + tSafe('Edit checklist') + '</div><button class="close-btn" onclick="openProjectSection(\'' + esc(sectionId) + '\')">✕</button></div>';
    rows.forEach(function (item, i) {
      html += '<div class="card" style="margin-bottom:8px;"><b>' + esc(item.kind) + '</b> · ' + esc(item.text) + (item.size ? ' · ' + esc(item.size) : '') + (item.qty != null ? ' × ' + esc(String(item.qty)) : '')
        + '<button type="button" class="btn btn-outline" style="margin-top:6px;min-height:36px;" onclick="removeChecklistDraft(' + i + ',\'' + esc(sectionId) + '\')">Remove</button></div>';
    });
    html += '<label class="pj-muted">Type</label><select class="inp" id="pj-ck-kind" style="margin:4px 0 8px;"><option value="plant">plant</option><option value="mulch">mulch</option><option value="remove">remove</option><option value="other">other</option></select>';
    html += '<label class="pj-muted">Text</label><input class="inp" id="pj-ck-text" style="margin:4px 0 8px;">';
    html += '<label class="pj-muted">Spanish text</label><input class="inp" id="pj-ck-text-es" style="margin:4px 0 8px;">';
    html += '<label class="pj-muted">Plant name for the load sheet</label><input class="inp" id="pj-ck-plant" style="margin:4px 0 8px;">';
    html += '<label class="pj-muted">Size</label><input class="inp" id="pj-ck-size" placeholder="3 gal" style="margin:4px 0 8px;">';
    html += '<label class="pj-muted">Qty</label><input class="inp" id="pj-ck-qty" inputmode="decimal" style="margin:4px 0 8px;">';
    html += '<button type="button" class="btn btn-outline" style="width:100%;min-height:44px;margin-bottom:8px;" onclick="addChecklistDraft(\'' + esc(sectionId) + '\')">Add line</button>';
    html += '<button type="button" class="btn btn-green" style="width:100%;min-height:48px;" onclick="saveChecklistDraft(\'' + esc(sectionId) + '\')">Save checklist</button>';
    openOverlay().innerHTML = html;
  }

  window.removeChecklistDraft = function (index, sectionId) {
    (window._pjChecklistDraft || []).splice(index, 1);
    paintChecklistEditor(sectionId);
  };

  window.addChecklistDraft = function (sectionId) {
    var built = P().checklistItem({
      kind: (document.getElementById('pj-ck-kind') || {}).value,
      text: (document.getElementById('pj-ck-text') || {}).value,
      textEs: (document.getElementById('pj-ck-text-es') || {}).value,
      plant: (document.getElementById('pj-ck-plant') || {}).value,
      size: (document.getElementById('pj-ck-size') || {}).value,
      qty: (document.getElementById('pj-ck-qty') || {}).value
    });
    if (!built.ok) { toast(built.error); return; }
    window._pjChecklistDraft = (window._pjChecklistDraft || []).concat([built.item]);
    paintChecklistEditor(sectionId);
  };

  window.saveChecklistDraft = function (sectionId) {
    if (state.role !== 'manager') return;
    var section = findSection(sectionId);
    if (!section) return;
    var normalized = P().normalizeChecklist(window._pjChecklistDraft || []);
    if (!normalized.ok) { toast(normalized.errors[0]); return; }
    section.checklist = normalized.items;
    saveSectionDoc(section).then(function () { paintSection(sectionId); }).catch(function () {
      toast('Saved on this phone. The server did not take the checklist yet.');
      paintSection(sectionId);
    });
  };

  window.completeProjectSection = function (id) {
    var section = findSection(id);
    if (!section) return;
    var openItems = P().openChecklistCount(section);
    if (openItems > 0) {
      var warn = tSafe('Some checklist items are not checked. Mark this section done anyway?');
      if (!window.confirm(warn)) return;
    }
    var result = P().completeSection(section, who(), new Date().toISOString());
    if (!result.ok) { toast(result.error); return; }
    replaceSection(result.section);
    save();
    var project = findProject(section.projectId);
    var sections = sectionsOf(section.projectId);
    var prog = P().progress(sections);
    var summary = P().doneSummary(result.section, prog.done, prog.total);
    writeNotice({
      id: P().newId('iss_'),
      projectId: section.projectId,
      sectionId: section.id,
      stopLabel: section.stopLabel || '',
      sectionName: section.name || '',
      kind: 'section_done',
      issueType: '',
      note: '',
      photoUrl: '',
      photoPath: '',
      takenAt: new Date().toISOString(),
      lat: null,
      lng: null,
      accuracy: null,
      createdAt: new Date().toISOString(),
      createdBy: who(),
      progressDone: prog.done,
      progressTotal: prog.total,
      summary: summary
    }).catch(function () {});
    var refPromise = Promise.resolve();
    if (!window._dlFixture && window._db && window._fbSDK) {
      refPromise = window._fbSDK.updateDoc(window._fbSDK.doc(window._db, 'projectSections', id), {
        status: 'complete',
        completedAt: result.section.completedAt,
        completedBy: result.section.completedBy
      }).catch(function (err) {
        toast(tSafe('Photo is here, but the server did not mark it done. Check the signal and tap again.'));
        console.warn(err);
      });
    }
    refPromise.then(function () {
      toast(summary);
      var next = project && P().nextOpenSection(sectionsOf(project.id), id);
      if (next) openProjectSection(next.id);
      else paintSection(id);
    });
  };

  window.reopenProjectSection = function (id) {
    if (state.role !== 'manager') return;
    var section = findSection(id);
    if (!section) return;
    var next = P().reopenSection(section);
    replaceSection(next);
    save();
    var done = Promise.resolve();
    if (!window._dlFixture && window._db && window._fbSDK) {
      done = window._fbSDK.updateDoc(window._fbSDK.doc(window._db, 'projectSections', id), {
        status: 'open', completedAt: '', completedBy: ''
      }).catch(function (err) { toast('Could not reopen on the server.'); console.warn(err); });
    }
    done.then(function () { paintSection(id); });
  };

  function amountField(id, label, hint, value) {
    var shown = value == null || value === '' ? '' : String(value);
    return '<label class="pj-muted" for="' + id + '">' + label + '</label>'
      + (hint ? '<div class="pj-muted" style="font-size:11px;">' + hint + '</div>' : '')
      + '<input class="inp" id="' + id + '" inputmode="decimal" placeholder="Optional" value="' + esc(shown) + '" style="margin:4px 0 8px;" oninput="previewProjectProfit()">';
  }

  function officeCard(project) {
    if (state.role !== 'manager') return '';
    var fin = P().readPrivate((window._projectPrivateById || {})[project.id]);
    var view = P().financeOf(fin);
    var warn = window._projectPrivateUnreadable ? '<div class="pj-muted" style="color:var(--yellow);margin-bottom:8px;">Office numbers are not readable yet. Publish the updated project rules, then save again.</div>' : '';
    var profitColor = view.profit == null ? 'var(--text)' : (view.profit < 0 ? 'var(--red)' : 'var(--green)');
    return '<div class="card" style="margin-top:12px;border:1px solid rgba(250,204,21,.28);">'
      + '<div style="font-size:11px;font-weight:800;letter-spacing:1px;color:var(--yellow);margin-bottom:6px;">OFFICE ONLY · CREW CANNOT SEE THIS</div>'
      + warn
      + amountField('pj-amt', 'Contract amount', '', fin.contractAmount)
      + amountField('pj-mat', 'Materials cost', '', fin.materialsCost)
      + amountField('pj-other', 'Other costs', 'Rentals, delivery, dump fees', fin.otherCost)
      + amountField('pj-labor', 'Labor cost', '', fin.laborCost)
      + '<label style="display:flex;gap:8px;align-items:flex-start;font-size:13px;margin:0 0 10px;"><input id="pj-labor-covered" type="checkbox"' + (fin.laborCovered ? ' checked' : '') + ' onchange="previewProjectProfit()" style="-webkit-appearance:checkbox;appearance:auto;accent-color:var(--green);width:26px;height:26px;min-width:26px;min-height:26px;margin-top:2px;flex-shrink:0;">'
      + '<span>Labor already covered by the regular service day. Profit will not subtract labor.</span></label>'
      + '<label class="pj-muted" for="pj-notes">Office notes</label>'
      + '<textarea class="inp" id="pj-notes" style="min-height:72px;margin:4px 0 8px;">' + esc(fin.notes || '') + '</textarea>'
      + '<div id="pj-profit-preview" style="font-size:16px;font-weight:800;margin-bottom:10px;color:' + profitColor + ';">Profit ' + moneyText(view.profit) + ' · ' + marginText(view.margin) + '</div>'
      + '<button class="btn btn-outline" style="min-height:44px;" onclick="saveProjectOffice(\'' + esc(project.id) + '\')">Save financials</button>'
      + '</div>';
  }

  window.previewProjectProfit = function () {
    if (state.role !== 'manager') return;
    var el = document.getElementById('pj-profit-preview');
    if (!el || !P()) return;
    var fin = readOfficeForm();
    if (!fin.ok) { el.textContent = fin.error; el.style.color = 'var(--red)'; return; }
    var view = P().financeOf(fin.doc);
    el.style.color = view.profit == null ? 'var(--text)' : (view.profit < 0 ? 'var(--red)' : 'var(--green)');
    el.textContent = 'Profit ' + moneyText(view.profit) + ' · ' + marginText(view.margin);
  };

  function readOfficeForm() {
    var amount = P().parseAmount((document.getElementById('pj-amt') || {}).value);
    var materials = P().parseAmount((document.getElementById('pj-mat') || {}).value);
    var other = P().parseAmount((document.getElementById('pj-other') || {}).value);
    var labor = P().parseAmount((document.getElementById('pj-labor') || {}).value);
    if (!amount.ok) return { ok: false, error: amount.error };
    if (!materials.ok) return { ok: false, error: materials.error };
    if (!other.ok) return { ok: false, error: other.error };
    if (!labor.ok) return { ok: false, error: labor.error };
    var notes = ((document.getElementById('pj-notes') || {}).value || '').replace(/\s+/g, ' ').trim().slice(0, 2000);
    var covered = !!((document.getElementById('pj-labor-covered') || {}).checked);
    return {
      ok: true,
      doc: {
        contractAmount: amount.amount,
        materialsCost: materials.amount,
        otherCost: other.amount,
        laborCost: labor.amount,
        laborCovered: covered,
        notes: notes
      }
    };
  }

  window.saveProjectOffice = function (id) {
    if (state.role !== 'manager') return;
    var fin = readOfficeForm();
    if (!fin.ok) { toast(fin.error); return; }
    var doc = fin.doc;
    doc.id = id;
    doc.updatedAt = new Date().toISOString();
    doc.updatedBy = who();
    window._projectPrivateById[id] = doc;
    var done = writeDoc('projectPrivate', doc);
    Promise.resolve(done).then(function () {
      toast('Financials saved');
      if (window._pjScreen && window._pjScreen.type === 'project') paintProject(id);
    }).catch(function () {
      toast('Financials stayed on this phone only. Publish the updated rules, then save again.');
    });
  };

  window.openProjectCreate = function () {
    ensureStyles();
    window._pjScreen = { type: 'create' };
    var el = openOverlay();
    var props = listedProperties();
    var opts = '<option value="">No property link</option>' + props.map(function (p) {
      return '<option value="' + esc(p.id) + '">' + esc(p.name || 'Property') + '</option>';
    }).join('');
    el.innerHTML = '<div class="pj-top"><div><div style="font-size:22px;font-weight:800;">New project</div>'
      + '<div class="pj-muted">Assigned to the General Team. The crew see the description and photos only.</div></div>'
      + '<button class="close-btn" onclick="closeProjectOverlay()">✕</button></div>'
      + '<label class="pj-muted">Project name</label><input class="inp" id="pj-name" placeholder="Lexington install batch" style="margin:4px 0 10px;">'
      + '<label class="pj-muted">Date</label><input class="inp" id="pj-date" type="date" value="' + todayISO() + '" style="margin:4px 0 10px;">'
      + '<label class="pj-muted">Job description for the crew</label>'
      + '<textarea class="inp" id="pj-desc" placeholder="Install the front yard plants. No prices." style="min-height:72px;margin:4px 0 10px;"></textarea>'
      + '<label class="pj-muted">Spanish name for the crew</label><input class="inp" id="pj-name-es" placeholder="Optional full Spanish title" style="margin:4px 0 10px;">'
      + '<label class="pj-muted">Spanish description for the crew</label>'
      + '<textarea class="inp" id="pj-desc-es" placeholder="Optional. A full Spanish sentence, not word-by-word." style="min-height:72px;margin:4px 0 10px;"></textarea>'
      + '<div id="pj-money-warn" class="pj-muted" style="color:var(--red);min-height:18px;margin-bottom:8px;"></div>'
      + '<label class="pj-muted">Property</label><input class="inp" id="pj-prop-filter" placeholder="Filter properties" oninput="filterProjectProps()" style="margin:4px 0 6px;">'
      + '<select class="inp" id="pj-prop" onchange="projectPropChanged()" style="margin-bottom:10px;">' + opts + '</select>'
      + '<div id="pj-unit-wrap" style="display:none;margin-bottom:10px;"><label class="pj-muted">Community address</label>'
      + '<input class="inp" id="pj-unit-filter" placeholder="Search an address" oninput="filterProjectUnits()" style="margin:4px 0 6px;">'
      + '<select class="inp" id="pj-unit" onchange="projectUnitChanged()"></select></div>'
      + '<label class="pj-muted">Address the crew should open</label><input class="inp" id="pj-address" placeholder="Street address" style="margin:4px 0 10px;">'
      + '<div class="pills" style="margin-bottom:10px;">'
      + '<button type="button" class="pill active" id="pj-mode-single" onclick="setProjectMode(\'single\')">One property</button>'
      + '<button type="button" class="pill" id="pj-mode-stops" onclick="setProjectMode(\'stops\')">Many homes</button></div>'
      + '<div id="pj-single">'
      + '<div class="pj-muted" style="margin-bottom:6px;">Sections. Start with one. Add an area when the job is split, like a hedge, a bed, and irrigation.</div>'
      + '<div id="pj-sections"></div>'
      + '<button class="btn btn-outline" type="button" style="margin-bottom:10px;" onclick="addProjectSectionRow()">+ Add section</button>'
      + '</div>'
      + '<div id="pj-stops" style="display:none;">'
      + '<label class="pj-muted">Section name for every home</label><input class="inp" id="pj-section-name" value="Front yard" style="margin:4px 0 8px;">'
      + '<label class="pj-muted">Spanish section name</label><input class="inp" id="pj-section-name-es" placeholder="Optional" style="margin:4px 0 8px;">'
      + '<label class="pj-muted">Paste one home per line. Address, then a pipe, then the note.</label>'
      + '<textarea class="inp" id="pj-paste" placeholder="123 Example St | Front yard install&#10;125 Example St | Front yard install" style="min-height:140px;margin:4px 0 6px;font-size:13px;"></textarea>'
      + '<div id="pj-paste-preview" class="pj-muted" style="margin-bottom:10px;"></div>'
      + '</div>'
      + '<div class="card" style="border:1px solid rgba(250,204,21,.28);margin-bottom:12px;">'
      + '<div style="font-size:11px;font-weight:800;letter-spacing:1px;color:var(--yellow);margin-bottom:6px;">OFFICE ONLY · NOT SHOWN TO CREW</div>'
      + '<label class="pj-muted">Contract amount</label><input class="inp" id="pj-amt" inputmode="decimal" placeholder="Optional" style="margin:4px 0 8px;">'
      + '<label class="pj-muted">Materials cost</label><input class="inp" id="pj-mat" inputmode="decimal" placeholder="Optional" style="margin:4px 0 8px;">'
      + '<label class="pj-muted">Other costs</label><div class="pj-muted" style="font-size:11px;">Rentals, delivery, dump fees</div><input class="inp" id="pj-other" inputmode="decimal" placeholder="Optional" style="margin:4px 0 8px;">'
      + '<label class="pj-muted">Labor cost</label><input class="inp" id="pj-labor" inputmode="decimal" placeholder="Optional" style="margin:4px 0 8px;">'
      + '<label style="display:flex;gap:8px;align-items:flex-start;font-size:13px;margin:0 0 8px;"><input id="pj-labor-covered" type="checkbox" style="-webkit-appearance:checkbox;appearance:auto;accent-color:var(--green);width:26px;height:26px;min-width:26px;min-height:26px;margin-top:2px;flex-shrink:0;"><span>Labor already covered by the regular service day</span></label>'
      + '<label class="pj-muted">Office notes</label><textarea class="inp" id="pj-notes" style="min-height:64px;margin:4px 0 0;"></textarea>'
      + '</div>'
      + '<button class="btn btn-green" style="width:100%;min-height:52px;" onclick="saveNewProject()">Create project</button>';
    window._pjSectionRows = 1;
    renderSectionRows();
    var paste = document.getElementById('pj-paste');
    if (paste) paste.addEventListener('input', previewPaste);
    ['pj-name', 'pj-desc', 'pj-address'].forEach(function (id) {
      var node = document.getElementById(id);
      if (node) node.addEventListener('input', warnMoney);
    });
  };

  function warnMoney() {
    var el = document.getElementById('pj-money-warn');
    if (!el || !P()) return;
    var bits = ['pj-name', 'pj-desc', 'pj-address'].map(function (id) {
      var node = document.getElementById(id);
      return node ? node.value : '';
    }).join('\n');
    el.textContent = P().hasMoney(bits) ? 'Take prices, dollar amounts, and estimate or invoice numbers out of the crew text.' : '';
  }

  window.setProjectMode = function (mode) {
    window._pjMode = mode;
    var single = document.getElementById('pj-single');
    var stops = document.getElementById('pj-stops');
    var a = document.getElementById('pj-mode-single');
    var b = document.getElementById('pj-mode-stops');
    if (single) single.style.display = mode === 'stops' ? 'none' : '';
    if (stops) stops.style.display = mode === 'stops' ? '' : 'none';
    if (a) a.classList.toggle('active', mode !== 'stops');
    if (b) b.classList.toggle('active', mode === 'stops');
  };

  function renderSectionRows() {
    var wrap = document.getElementById('pj-sections');
    if (!wrap) return;
    var n = window._pjSectionRows || 1;
    var html = '';
    for (var i = 0; i < n; i++) {
      html += '<div style="display:flex;gap:6px;margin-bottom:6px;">'
        + '<input class="inp" id="pj-sec-name-' + i + '" placeholder="' + (i === 0 ? 'Front yard' : 'Section name') + '" value="' + (i === 0 ? 'Front yard' : '') + '" style="flex:1;">'
        + (n > 1 ? '<button type="button" class="btn-sm" onclick="removeProjectSectionRow(' + i + ')" style="color:var(--red);">✕</button>' : '')
        + '</div>'
        + '<input class="inp" id="pj-sec-desc-' + i + '" placeholder="Notes for this area (optional)" style="margin-bottom:8px;">';
    }
    wrap.innerHTML = html;
  }

  window.addProjectSectionRow = function () {
    readSectionRows();
    window._pjSectionRows = (window._pjSectionDraft || []).length + 1;
    window._pjSectionDraft.push({ name: '', description: '' });
    renderSectionRows();
    fillSectionRows();
  };

  window.removeProjectSectionRow = function (index) {
    readSectionRows();
    window._pjSectionDraft.splice(index, 1);
    if (!window._pjSectionDraft.length) window._pjSectionDraft.push({ name: 'Front yard', description: '' });
    window._pjSectionRows = window._pjSectionDraft.length;
    renderSectionRows();
    fillSectionRows();
  };

  function readSectionRows() {
    var n = window._pjSectionRows || 1;
    var rows = [];
    for (var i = 0; i < n; i++) {
      var name = document.getElementById('pj-sec-name-' + i);
      var desc = document.getElementById('pj-sec-desc-' + i);
      if (!name) continue;
      rows.push({ name: name.value, description: desc ? desc.value : '' });
    }
    window._pjSectionDraft = rows;
    return rows;
  }

  function fillSectionRows() {
    (window._pjSectionDraft || []).forEach(function (row, i) {
      var name = document.getElementById('pj-sec-name-' + i);
      var desc = document.getElementById('pj-sec-desc-' + i);
      if (name) name.value = row.name || '';
      if (desc) desc.value = row.description || '';
    });
  }

  window.filterProjectProps = function () {
    var q = ((document.getElementById('pj-prop-filter') || {}).value || '').toLowerCase();
    var sel = document.getElementById('pj-prop');
    if (!sel) return;
    var current = sel.value;
    var props = listedProperties().filter(function (p) {
      return !q || String(p.name || '').toLowerCase().indexOf(q) >= 0 || String(p.address || '').toLowerCase().indexOf(q) >= 0;
    });
    sel.innerHTML = '<option value="">No property link</option>' + props.map(function (p) {
      return '<option value="' + esc(p.id) + '">' + esc(p.name || 'Property') + '</option>';
    }).join('');
    sel.value = current;
  };

  window.projectPropChanged = function () {
    var id = (document.getElementById('pj-prop') || {}).value || '';
    var prop = (state.properties || []).find(function (p) { return p.id === id; });
    var addr = document.getElementById('pj-address');
    if (addr && prop && prop.address && !P().hasMoney(prop.address)) addr.value = prop.address;
    var wrap = document.getElementById('pj-unit-wrap');
    var rows = communityAddresses(prop);
    window._pjUnits = rows;
    if (wrap) wrap.style.display = rows.length ? '' : 'none';
    filterProjectUnits();
  };

  window.filterProjectUnits = function () {
    var sel = document.getElementById('pj-unit');
    if (!sel) return;
    var q = ((document.getElementById('pj-unit-filter') || {}).value || '').toLowerCase();
    var rows = (window._pjUnits || []).filter(function (a) {
      var hay = (a.fullAddress + ' ' + a.village).toLowerCase();
      return !q || hay.indexOf(q) >= 0;
    }).slice(0, 80);
    sel.innerHTML = '<option value="">Whole property</option>' + rows.map(function (a) {
      return '<option value="' + esc(a.id) + '">' + esc((a.village ? a.village + ' · ' : '') + (a.fullAddress || a.label)) + '</option>';
    }).join('');
  };

  window.projectUnitChanged = function () {
    var id = (document.getElementById('pj-unit') || {}).value || '';
    var row = (window._pjUnits || []).find(function (a) { return String(a.id) === id; });
    var addr = document.getElementById('pj-address');
    if (addr && row && row.fullAddress) addr.value = row.fullAddress;
  };

  function previewPaste() {
    var el = document.getElementById('pj-paste-preview');
    if (!el) return;
    var parsed = P().parseStopList((document.getElementById('pj-paste') || {}).value || '');
    if (parsed.errors.length) {
      el.textContent = parsed.errors[0].message;
      el.style.color = 'var(--red)';
      return;
    }
    el.style.color = 'var(--text3)';
    el.textContent = parsed.stops.length ? (parsed.stops.length + ' home' + (parsed.stops.length === 1 ? '' : 's') + ' ready.') : '';
  }

  window.saveNewProject = function () {
    if (state.role !== 'manager') return;
    var propId = (document.getElementById('pj-prop') || {}).value || '';
    var prop = (state.properties || []).find(function (p) { return p.id === propId; }) || null;
    var unitId = (document.getElementById('pj-unit') || {}).value || '';
    var unit = (window._pjUnits || []).find(function (a) { return String(a.id) === unitId; }) || null;
    var mode = window._pjMode === 'stops' ? 'stops' : 'single';
    var built = P().plan({
      name: (document.getElementById('pj-name') || {}).value,
      nameEs: (document.getElementById('pj-name-es') || {}).value,
      date: (document.getElementById('pj-date') || {}).value,
      description: (document.getElementById('pj-desc') || {}).value,
      descriptionEs: (document.getElementById('pj-desc-es') || {}).value,
      propertyId: prop ? prop.id : '',
      propertyName: prop ? (prop.name || '') : '',
      addressLabel: (document.getElementById('pj-address') || {}).value,
      unitId: unit ? unit.id : '',
      mode: mode,
      sections: mode === 'single' ? readSectionRows() : [],
      paste: (document.getElementById('pj-paste') || {}).value,
      sectionName: (document.getElementById('pj-section-name') || {}).value,
      sectionNameEs: (document.getElementById('pj-section-name-es') || {}).value,
      addresses: prop ? communityAddresses(prop) : [],
      createdBy: who(),
      contractAmount: (document.getElementById('pj-amt') || {}).value,
      materialsCost: (document.getElementById('pj-mat') || {}).value,
      otherCost: (document.getElementById('pj-other') || {}).value,
      laborCost: (document.getElementById('pj-labor') || {}).value,
      laborCovered: !!((document.getElementById('pj-labor-covered') || {}).checked),
      privateNotes: (document.getElementById('pj-notes') || {}).value
    });
    if (!built.ok) { toast(built.errors[0].message); return; }
    if (P().moneyInCrewFields(built.project, built.sections).length) {
      toast('Crew text still has a price in it.');
      return;
    }
    rememberLocal(built.project, built.sections, built.privateDoc);
    closeProjectOverlay();
    toast('Project created');
    renderProjects();
    if (window._dlFixture || !window._db || !window._fbSDK) {
      openProject(built.project.id);
      return;
    }
    commitRemote(built.project, built.sections, built.privateDoc).then(function () {
      forgetCreate(built.project.id);
      openProject(built.project.id);
    }).catch(function (err) {
      console.warn(err);
      queueCreate(built.project, built.sections);
      toast('Saved on this phone. It will sync when the signal is back. If the office amount is missing, open the project and save it again.');
      openProject(built.project.id);
    });
  };

  function reportTime(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  }

  function reportCheckLine(item) {
    var bits = [item.text];
    if (item.size) bits.push(item.size);
    if (item.qty != null) bits.push('× ' + item.qty);
    return bits.join(' · ');
  }

  function reportHtml(report) {
    var html = '<div class="pj-report-sheet">';
    html += '<div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;border-bottom:3px solid #166534;padding-bottom:12px;">';
    html += '<div><div style="font-size:22px;font-weight:800;letter-spacing:-.3px;">Diamond Landscapes</div>';
    html += '<div style="font-size:12px;color:#444;margin-top:4px;">' + esc(report.email) + '<br>' + esc(report.phone) + '<br>' + esc(report.web) + '</div></div>';
    html += '<div style="font-size:11px;font-weight:800;letter-spacing:1px;color:#166534;text-align:right;">COMPLETION REPORT</div></div>';
    html += '<div style="margin-top:16px;"><div style="font-size:18px;font-weight:800;">' + esc(report.client || report.title) + '</div>';
    if (report.address) html += '<div style="font-size:14px;color:#333;">' + esc(report.address) + '</div>';
    html += '<div style="font-size:14px;margin-top:6px;">' + esc(report.title) + '</div>';
    if (report.dates.length) html += '<div style="font-size:13px;color:#444;margin-top:4px;">Completed ' + esc(report.dates.join(', ')) + '</div>';
    html += '<div style="font-size:13px;margin-top:4px;">' + esc(report.summary) + '</div></div>';
    if (report.notes) html += '<div style="margin-top:12px;font-size:14px;line-height:1.45;">' + esc(report.notes) + '</div>';
    report.sections.forEach(function (sec) {
      html += '<section class="pj-report-home"><h2 style="font-size:16px;margin:18px 0 4px;">' + esc(sec.home && sec.home !== report.address ? sec.home + ' — ' : '') + esc(sec.name) + '</h2>';
      if (sec.work) html += '<p style="font-size:14px;line-height:1.45;margin:0 0 8px;">' + esc(sec.work) + '</p>';
      if (sec.checks.length) {
        html += '<ul style="margin:0 0 8px;padding-left:18px;font-size:13px;">';
        sec.checks.forEach(function (item) { html += '<li>' + esc(reportCheckLine(item)) + '</li>'; });
        html += '</ul>';
      }
      html += '<div class="pj-report-photos">';
      html += '<div><div style="font-size:11px;font-weight:800;letter-spacing:1px;">BEFORE</div>';
      (sec.before.length ? sec.before : [null]).forEach(function (ph) {
        if (!ph) html += '<div style="height:120px;background:#f3f4f6;border-radius:8px;"></div>';
        else html += '<img src="' + esc(ph.url) + '" alt="Before"><div style="font-size:11px;color:#555;">' + esc(reportTime(ph.takenAt)) + '</div>';
      });
      html += '</div><div><div style="font-size:11px;font-weight:800;letter-spacing:1px;">AFTER</div>';
      (sec.after.length ? sec.after : [null]).forEach(function (ph) {
        if (!ph) html += '<div style="height:120px;background:#f3f4f6;border-radius:8px;"></div>';
        else html += '<img src="' + esc(ph.url) + '" alt="After"><div style="font-size:11px;color:#555;">' + esc(reportTime(ph.takenAt)) + '</div>';
      });
      html += '</div></div>';
      if (sec.completedOn) html += '<div style="font-size:12px;color:#444;">Completed ' + esc(sec.completedOn) + '</div>';
      html += '<div style="font-size:13px;font-weight:700;margin-top:4px;">' + esc(report.signoff) + '</div></section>';
    });
    html += '</div>';
    return html;
  }

  function shareReportText(report) {
    return report.company + ' completion report\n' + (report.client || '') + '\n' + (report.address || '') + '\n' + report.title + '\n' + report.summary + '\n' + report.signoff + '\n' + report.email + ' · ' + report.phone;
  }

  window.openCompletionReport = function (projectId) {
    if (state.role !== 'manager') return;
    var project = findProject(projectId);
    if (!project) return;
    var sections = sectionsOf(projectId).slice().sort(function (a, b) {
      var ds = (a.stopSort || 0) - (b.stopSort || 0);
      if (ds) return ds;
      return (a.sort || 0) - (b.sort || 0);
    });
    var done = sections.filter(function (s) { return P().isSectionDone(s); });
    if (!done.length) return;
    var el = openOverlay();
    var html = '<div class="pj-top"><div style="font-size:22px;font-weight:800;">' + (progressOf(project).complete ? 'Final report' : 'Completion report') + '</div>'
      + '<button class="close-btn" onclick="openProject(\'' + esc(projectId) + '\')">✕</button></div>';
    html += '<label class="pj-muted">Notes to client</label><textarea class="inp" id="pj-client-notes" placeholder="Optional. No prices." style="min-height:72px;margin:4px 0 10px;"></textarea>';
    html += '<button class="btn btn-green" style="width:100%;min-height:48px;margin-bottom:8px;" onclick="showCompletionReport(\'' + esc(projectId) + '\',\'\',\'\')">Whole project</button>';
    var seen = {};
    if (project.kind === 'stops') {
      sections.forEach(function (s) {
        if (!P().isSectionDone(s) || seen[s.stopKey]) return;
        seen[s.stopKey] = 1;
        html += '<button class="btn btn-outline" style="width:100%;min-height:44px;margin-bottom:6px;" onclick="showCompletionReport(\'' + esc(projectId) + '\',\'\',\'' + esc(s.stopKey) + '\')">' + esc(s.stopLabel || 'Home') + '</button>';
      });
    } else {
      done.forEach(function (s) {
        html += '<button class="btn btn-outline" style="width:100%;min-height:44px;margin-bottom:6px;" onclick="showCompletionReport(\'' + esc(projectId) + '\',\'' + esc(s.id) + '\',\'\')">' + esc(s.name || 'Section') + '</button>';
      });
    }
    el.innerHTML = html;
  };

  window.showCompletionReport = function (projectId, sectionId, stopKey) {
    if (state.role !== 'manager') return;
    var project = findProject(projectId);
    if (!project) return;
    var notes = (document.getElementById('pj-client-notes') || {}).value || '';
    var built = P().completionReport(project, state.projectSections || [], {
      sectionId: sectionId || '',
      stopKey: stopKey || '',
      clientNotes: notes
    });
    if (!built.ok) { toast(built.error); return; }
    window._pjClientReport = built.report;
    var old = document.getElementById('pdf-print-overlay');
    if (old) old.remove();
    var root = document.createElement('div');
    root.id = 'pdf-print-overlay';
    root.innerHTML = '<div id="pdf-btns" class="pj-report-actions" style="position:sticky;top:0;z-index:2;display:flex;gap:8px;padding:10px;background:#f4f1ea;">'
      + '<button type="button" class="btn btn-green" style="flex:1;min-height:48px;" onclick="downloadCompletionPdf()">Download PDF</button>'
      + '<button type="button" class="btn btn-outline" style="flex:1;min-height:48px;background:#fff;" onclick="shareCompletionReport()">Share</button>'
      + '<button type="button" class="btn btn-outline" style="min-height:48px;background:#fff;" onclick="document.getElementById(\'pdf-print-overlay\').remove()">Close</button>'
      + '</div>' + reportHtml(built.report);
    document.body.appendChild(root);
  };

  window.downloadCompletionPdf = function () {
    var node = document.getElementById('pdf-print-overlay');
    if (!node) return;
    var prev = document.title;
    var report = window._pjClientReport || {};
    document.title = 'Diamond Landscapes - ' + (report.title || 'Completion report');
    window.print();
    setTimeout(function () { document.title = prev; }, 500);
  };

  window.shareCompletionReport = function () {
    var report = window._pjClientReport;
    if (!report) return;
    var text = shareReportText(report);
    if (navigator.share) {
      navigator.share({ title: 'Diamond Landscapes completion report', text: text }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        toast('Use Download PDF, then share the file from the print sheet.');
      });
      return;
    }
    toast('Use Download PDF. On iPhone, open the print sheet and tap Share.');
  };

  window.openProjectEdit = function (id) {
    var project = findProject(id);
    if (!project || state.role !== 'manager') return;
    window._pjScreen = { type: 'edit', id: id };
    var el = openOverlay();
    el.innerHTML = '<div class="pj-top"><div style="font-size:22px;font-weight:800;">Edit project</div>'
      + '<button class="close-btn" onclick="openProject(\'' + esc(id) + '\')">✕</button></div>'
      + '<label class="pj-muted">Name</label><input class="inp" id="pj-edit-name" value="' + esc(project.name || '') + '" style="margin:4px 0 10px;">'
      + '<label class="pj-muted">Date</label><input class="inp" id="pj-edit-date" type="date" value="' + esc(project.date || '') + '" style="margin:4px 0 10px;">'
      + '<label class="pj-muted">Crew description</label><textarea class="inp" id="pj-edit-desc" style="min-height:80px;margin:4px 0 10px;">' + esc(project.description || '') + '</textarea>'
      + '<label class="pj-muted">Spanish name</label><input class="inp" id="pj-edit-name-es" value="' + esc(project.nameEs || '') + '" style="margin:4px 0 10px;">'
      + '<label class="pj-muted">Spanish description</label><textarea class="inp" id="pj-edit-desc-es" style="min-height:80px;margin:4px 0 10px;">' + esc(project.descriptionEs || '') + '</textarea>'
      + '<label class="pj-muted">Address</label><input class="inp" id="pj-edit-address" value="' + esc(project.addressLabel || '') + '" style="margin:4px 0 12px;">'
      + '<button class="btn btn-green" style="width:100%;min-height:48px;" onclick="saveProjectEdit(\'' + esc(id) + '\')">Save</button>';
  };

  window.saveProjectEdit = function (id) {
    var project = findProject(id);
    if (!project || state.role !== 'manager') return;
    var name = P().cleanText((document.getElementById('pj-edit-name') || {}).value, 120);
    var nameEs = P().cleanText((document.getElementById('pj-edit-name-es') || {}).value, 120);
    var date = (document.getElementById('pj-edit-date') || {}).value || '';
    var description = P().cleanText((document.getElementById('pj-edit-desc') || {}).value, 2000);
    var descriptionEs = P().cleanText((document.getElementById('pj-edit-desc-es') || {}).value, 2000);
    var address = P().cleanText((document.getElementById('pj-edit-address') || {}).value, 300);
    if (!P().textOk(name, 1, 120) || !P().validDate(date) || P().hasMoney(description) || P().hasMoney(address) || (nameEs && !P().textOk(nameEs, 1, 120)) || (descriptionEs && !P().textOk(descriptionEs, 1, 2000))) {
      toast('Check the name, date, and remove any prices from the crew text.');
      return;
    }
    project.name = name;
    project.nameEs = nameEs;
    project.date = date;
    project.description = description;
    project.descriptionEs = descriptionEs;
    project.addressLabel = address;
    project.updatedAt = new Date().toISOString();
    if (project.kind !== 'stops') {
      sectionsOf(id).forEach(function (s) {
        s.stopLabel = address || name;
        s.stopDescription = description;
        s.stopDescriptionEs = descriptionEs;
      });
    }
    save();
    var jobs = [writeDoc('projects', project)];
    if (project.kind !== 'stops') {
      sectionsOf(id).forEach(function (s) { jobs.push(writeDoc('projectSections', s)); });
    }
    Promise.all(jobs).then(function () { toast('Saved'); openProject(id); }).catch(function () {
      toast('Saved on this phone. The server did not take the edit yet.');
      openProject(id);
    });
  };

  window.openAddProjectSection = function (projectId) {
    var name = window.prompt('Section name');
    if (name == null) return;
    name = P().cleanText(name, 120);
    if (!P().textOk(name, 1, 120)) { toast('That name needs text and cannot include a price.'); return; }
    var project = findProject(projectId);
    if (!project) return;
    var existing = sectionsOf(projectId);
    var section = {
      id: P().newId('sec_'),
      projectId: projectId,
      stopKey: 'main',
      stopLabel: project.addressLabel || project.name,
      stopDescription: project.description || '',
      name: name,
      nameEs: '',
      description: '',
      descriptionEs: '',
      stopDescriptionEs: project.descriptionEs || '',
      sort: existing.length,
      stopSort: 0,
      status: 'open',
      beforePhotos: [],
      afterPhotos: [],
      referenceImages: [],
      completedAt: '',
      completedBy: '',
      unitId: project.unitId || ''
    };
    state.projectSections.push(section);
    save();
    writeDoc('projectSections', section).catch(function () { toast('The new section is on this phone only until the server accepts it.'); });
    openProject(projectId);
  };

  window.openAddProjectHome = function (projectId) {
    var project = findProject(projectId);
    if (!project) return;
    var line = window.prompt('Address | description');
    if (line == null) return;
    var parsed = P().parseStopList(line);
    if (parsed.errors.length || !parsed.stops.length) { toast(parsed.errors[0] ? parsed.errors[0].message : 'Need an address.'); return; }
    var stop = parsed.stops[0];
    var prop = (state.properties || []).find(function (p) { return p.id === project.propertyId; });
    var matched = P().matchAddress(communityAddresses(prop), stop.address);
    var existing = sectionsOf(projectId);
    var sample = existing[0];
    var section = {
      id: P().newId('sec_'),
      projectId: projectId,
      stopKey: 'home-' + (existing.length + 1),
      stopLabel: stop.address,
      stopDescription: stop.description,
      stopDescriptionEs: '',
      name: (sample && sample.name) || 'Front yard',
      nameEs: (sample && sample.nameEs) || '',
      description: '',
      descriptionEs: '',
      sort: 0,
      stopSort: existing.length,
      status: 'open',
      beforePhotos: [],
      afterPhotos: [],
      referenceImages: [],
      completedAt: '',
      completedBy: '',
      unitId: matched && matched.id ? String(matched.id).slice(0, 160) : ''
    };
    state.projectSections.push(section);
    save();
    writeDoc('projectSections', section).catch(function () { toast('The new home is on this phone only until the server accepts it.'); });
    openProject(projectId);
  };

  window.deleteProjectSection = function (id) {
    if (state.role !== 'manager') return;
    var section = findSection(id);
    if (!section) return;
    if (!window.confirm('Delete this section and its photos from the project?')) return;
    state.projectSections = state.projectSections.filter(function (s) { return s.id !== id; });
    save();
    if (!window._dlFixture && typeof gsDelete === 'function') gsDelete('projectSections', id);
    (section.beforePhotos || []).concat(section.afterPhotos || []).forEach(function (ph) {
      if (ph && ph.url && typeof deleteStoragePhoto === 'function') deleteStoragePhoto(ph.url);
    });
    openProject(section.projectId);
  };

  window.deleteProject = function (id) {
    if (state.role !== 'manager') return;
    var project = findProject(id);
    if (!project) return;
    if (!window.confirm('Delete this project, its homes, and its photos?')) return;
    var sections = sectionsOf(id);
    state.projects = state.projects.filter(function (p) { return p.id !== id; });
    state.projectSections = state.projectSections.filter(function (s) { return s.projectId !== id; });
    delete window._projectPrivateById[id];
    save();
    forgetCreate(id);
    if (!window._dlFixture && typeof gsDelete === 'function') {
      sections.forEach(function (s) { gsDelete('projectSections', s.id); });
      gsDelete('projectPrivate', id);
      gsDelete('projects', id);
    }
    sections.forEach(function (s) {
      (s.beforePhotos || []).concat(s.afterPhotos || []).forEach(function (ph) {
        if (ph && ph.url && typeof deleteStoragePhoto === 'function') deleteStoragePhoto(ph.url);
      });
    });
    closeProjectOverlay();
    renderProjects();
  };

  window.addEventListener('online', function () {
    setTimeout(flushProjectCreates, 1200);
    setTimeout(flushProjectPatches, 1800);
  });
})();
