// Sales CRM screen. Manager-only.
// index.html loads this file (and sales-model.js, sales.css) only after a
// manager opens Sales, so crew phones never download it. Every render also
// checks state.role. Firestore rules (firestore.sales.rules) are the real
// guard: salesDeals, salesActivities and salesGoals are manager-only.
(function () {
  'use strict';
  var M = function () { return window.SalesModel; };

  var S = {
    deals: [], activities: [], goals: null,
    view: 'overview', owner: 'all', q: '', fStage: '', fType: '', pipeStage: 'walkthrough', lbWindow: 'week',
    live: false, fixture: false, error: '', loaded: { deals: false, activities: false, goals: false },
    unsub: [], openDealId: null, draft: null, logType: null, bound: false
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function toastMsg(m) { try { if (typeof toast === 'function') toast(m); else console.log(m); } catch (e) {} }
  // index.html declares 'state' with let/const, so it is a global binding
  // but not a property of window.
  function appState() { try { return state; } catch (e) { return window.state || null; } }
  function isManager() { var st = appState(); return !!(st && st.role === 'manager'); }
  function today() {
    try { var q = new URLSearchParams(location.search).get('today'); if (S.fixture && q && /^\d{4}-\d{2}-\d{2}$/.test(q)) return q; } catch (e) {}
    return M().isoDay(new Date());
  }
  function nowIso() { return new Date().toISOString(); }
  function money(n, short) { return M().money(n, short ? { short: true } : null); }
  function pct(n) { return n == null ? '–' : Math.round(n * 100) + '%'; }
  function fmtDay(iso) {
    var d = M().parseDay(iso); if (!d) return '';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined });
  }
  function goals() { return S.goals || M().default2027Goals(); }
  function weights() { return goals().stageWeights || M().DEFAULT_SETTINGS.stageWeights; }
  function dealsFor() { return M().filterByOwner(S.deals, S.owner); }
  function actsFor() { return M().filterByOwner(S.activities, S.owner); }
  function dealById(id) { for (var i = 0; i < S.deals.length; i++) if (S.deals[i].id === id) return S.deals[i]; return null; }
  function ownerBadge(o) { return '<span class="sl-badge ' + (o === 'ae' ? 'purple' : 'blue') + '">' + esc(M().ownerLabel(o)) + '</span>'; }
  function creditBadge(d) {
    var who = M().creditOf(d);
    var label = who === 'ae' ? 'AE' : 'Dustin';
    return '<span class="sl-badge sl-credit ' + (who === 'ae' ? 'purple' : 'blue') + '">Credit: ' + label + '</span>';
  }
  function valueText(d) {
    if (d.type === 'install') return d.installValue != null ? money(d.installValue, true) + ' install' : 'Install, no value yet';
    return d.monthlyValue != null ? money(d.monthlyValue, true) + '/mo' : 'No value yet';
  }
  function hasValue(d) { return d.type === 'install' ? d.installValue != null : d.monthlyValue != null; }
  function followText(d) {
    if (!d.nextFollowUp) return '';
    var diff = M().daysBetween(today(), d.nextFollowUp);
    var cls = diff < 0 ? 'red' : (diff === 0 ? 'yellow' : '');
    var label = diff < 0 ? 'Overdue ' + fmtDay(d.nextFollowUp) : (diff === 0 ? 'Follow up today' : 'Follow up ' + fmtDay(d.nextFollowUp));
    return '<span class="sl-badge ' + cls + '">' + esc(label) + '</span>';
  }

  // ---------- data ----------
  function sdk() { return window._fbSDK; }
  function db() { return window._db; }

  function startLive() {
    if (S.live || S.fixture) return;
    if (!sdk() || !db() || !sdk().onSnapshot) { S.error = 'Firebase is not ready yet. Try again in a moment.'; return; }
    S.live = true; S.error = '';
    function listen(name, key, map) {
      var u = sdk().onSnapshot(sdk().collection(db(), name), function (snap) {
        var out = [];
        snap.forEach(function (doc) { var d = doc.data() || {}; d.id = doc.id; out.push(d); });
        map(out); S.loaded[key] = true; S.error = '';
        rerender();
      }, function (err) {
        S.loaded[key] = true;
        S.error = (err && err.code === 'permission-denied')
          ? 'Sales data is locked. Sign in with the manager login. If you are signed in, the sales rules may not be published yet.'
          : 'Could not load sales data (' + esc(err && (err.code || err.message) || 'error') + ').';
        rerender();
      });
      S.unsub.push(u);
    }
    listen('salesDeals', 'deals', function (rows) { S.deals = rows.map(function (r) { return M().normalizeDeal(r); }); });
    listen('salesActivities', 'activities', function (rows) {
      S.activities = rows.sort(function (a, b) { return (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''); });
    });
    listen('salesGoals', 'goals', function (rows) {
      var g = rows.filter(function (r) { return r.id === '2027'; })[0];
      S.goals = g ? mergeGoals(g) : null;
    });
  }

  function stopLive() {
    S.unsub.forEach(function (u) { try { u(); } catch (e) {} });
    S.unsub = []; S.live = false;
    S.deals = []; S.activities = []; S.goals = null;
    S.loaded = { deals: false, activities: false, goals: false };
  }

  function mergeGoals(g) {
    var base = M().default2027Goals();
    Object.keys(g).forEach(function (k) { base[k] = g[k]; });
    base.stageWeights = Object.assign({}, M().DEFAULT_SETTINGS.stageWeights, g.stageWeights || {});
    base.staleDays = Object.assign({}, M().DEFAULT_SETTINGS.staleDays, g.staleDays || {});
    return base;
  }

  function cleanForWrite(obj) {
    var o = JSON.parse(JSON.stringify(obj));
    Object.keys(o).forEach(function (k) { if (o[k] === undefined) delete o[k]; });
    return o;
  }

  function write(coll, id, data) {
    data = cleanForWrite(data);
    data.id = id;
    data.updatedAt = nowIso();
    data.updatedBy = 'manager';
    if (S.fixture) {
      var list = coll === 'salesDeals' ? S.deals : (coll === 'salesActivities' ? S.activities : null);
      if (coll === 'salesGoals') { S.goals = mergeGoals(data); rerender(); return Promise.resolve(); }
      var i = list.findIndex(function (x) { return x.id === id; });
      var row = coll === 'salesDeals' ? M().normalizeDeal(data) : data;
      if (i >= 0) list[i] = row; else list.unshift(row);
      if (coll === 'salesActivities') list.sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
      rerender();
      return Promise.resolve();
    }
    if (!sdk() || !db()) return Promise.reject(new Error('Firebase not ready'));
    return sdk().setDoc(sdk().doc(db(), coll, id), data);
  }

  function remove(coll, id) {
    if (S.fixture) {
      if (coll === 'salesDeals') S.deals = S.deals.filter(function (x) { return x.id !== id; });
      if (coll === 'salesActivities') S.activities = S.activities.filter(function (x) { return x.id !== id; });
      rerender();
      return Promise.resolve();
    }
    return sdk().deleteDoc(sdk().doc(db(), coll, id));
  }

  function fail(err) {
    console.warn('sales write failed', err);
    toastMsg(err && err.code === 'permission-denied' ? 'Not saved: sales rules deny this write' : 'Not saved: ' + (err && err.message || 'error'));
  }

  // ---------- fixture (localhost ?fixture=sales only) ----------
  function startFixture() {
    S.fixture = true;
    var t = today();
    function d(n) { return M().addDays(t, n); }
    function finish(seed) {
      S.deals = (seed.deals || []).map(function (x) { return M().normalizeDeal(x); });
      S.activities = (seed.activities || []).slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
      S.goals = seed.goals ? mergeGoals(seed.goals) : null;
      S.loaded = { deals: true, activities: true, goals: true };
      rerender();
    }
    // A local seed (never committed, see .gitignore) wins over the TEST rows.
    fetch('sales-seed.local.json', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('none'); return r.json(); })
      .then(function (seed) { S.fixtureNote = 'Local seed file (not live data)'; finish(seed); })
      .catch(function () {
        S.fixtureNote = 'TEST data only';
        finish({
          deals: [
            { id: 't1', name: 'TEST Palm Lakes HOA', stage: 'lead', owner: 'ae', type: 'maintenance', monthlyValue: 6500, city: 'Delray Beach', currentLandscaper: 'TEST Vendor A', source: 'Test', nextFollowUp: d(-2), createdAt: d(-40), contacts: [{ name: 'TEST Board President', role: 'board', email: 'board@example.com' }, { name: 'TEST CAM', role: 'management', email: 'cam@example.com' }] },
            { id: 't2', name: 'TEST Harbor Condo', stage: 'contacted', owner: 'ae', type: 'maintenance', monthlyValue: 4200, nextFollowUp: d(0), stageChangedAt: d(-20), source: 'Test' },
            { id: 't3', name: 'TEST Office Park', stage: 'walkthrough', owner: 'dustin', type: 'maintenance', monthlyValue: 9000, nextFollowUp: d(3), stageChangedAt: d(-2), source: 'Test', contractRenewal: d(70) },
            { id: 't4', name: 'TEST Entry Install', stage: 'proposal', owner: 'dustin', type: 'install', installValue: 38000, nextFollowUp: d(5), stageChangedAt: d(-12), source: 'Test' },
            { id: 't5', name: 'TEST Villas', stage: 'negotiating', owner: 'dustin', type: 'maintenance', monthlyValue: 7800, nextFollowUp: d(1), stageChangedAt: d(-3), source: 'Test', contractRenewal: d(120) },
            { id: 't6', name: 'TEST Won Shops', stage: 'won', owner: 'ae', type: 'maintenance', monthlyValue: 3100, wonAt: d(-5), source: 'Test', contractRenewal: d(360) },
            { id: 't7', name: 'TEST Lost Club', stage: 'lost', owner: 'dustin', type: 'maintenance', monthlyValue: 12000, lostAt: d(-9), lostFromStage: 'proposal', lostReason: 'Price', source: 'Test' },
            { id: 't8', name: 'TEST Pool Deck Install', stage: 'contacted', owner: 'ae', type: 'install', installValue: 15000, source: 'Test', stageChangedAt: d(-1) }
          ],
          activities: [
            { id: 'a1', dealId: 't1', dealName: 'TEST Palm Lakes HOA', type: 'email', owner: 'ae', date: d(0), note: 'Intro email' },
            { id: 'a2', dealId: 't2', dealName: 'TEST Harbor Condo', type: 'dropoff', owner: 'ae', date: d(-1), note: 'Dropped folder at office' },
            { id: 'a3', dealId: 't3', dealName: 'TEST Office Park', type: 'walkthrough', owner: 'dustin', date: d(-2), note: 'Walked the property' },
            { id: 'a4', dealId: 't4', dealName: 'TEST Entry Install', type: 'proposal', owner: 'dustin', date: d(-12), amount: 38000, note: 'Sent PDF estimate' },
            { id: 'a5', dealId: 't5', dealName: 'TEST Villas', type: 'call', owner: 'dustin', date: d(-3), note: 'Board questions' },
            { id: 'a6', dealId: 't8', dealName: 'TEST Pool Deck Install', type: 'email', owner: 'ae', date: d(-1), note: 'Follow-up' }
          ]
        });
      });
  }

  // ---------- rendering ----------
  var VIEWS = [
    { id: 'overview', label: 'Overview' }, { id: 'prospects', label: 'Prospects' },
    { id: 'pipeline', label: 'Pipeline' }, { id: 'deals', label: 'Deals' },
    { id: 'followups', label: 'Follow-ups' }, { id: 'renewals', label: 'Renewals' },
    { id: 'leaderboard', label: 'Leaderboard' }, { id: 'goals', label: 'Goals' }
  ];

  function rerender() {
    var st = appState(); if (st && st.currentTab === 'sales') renderSales();
    if (S.openDealId) renderDeal();
  }

  function renderSales() {
    var root = document.getElementById('sales-root');
    if (!root) return;
    if (!isManager()) { root.innerHTML = ''; closeDeal(); stopLive(); return; }
    if (!S.fixture && window._dlFixture && window._dlFixtureName === 'sales') startFixture();
    else if (!S.fixture) startLive();
    bind(root);
    var t = today();
    var fq = M().followUpQueue(dealsFor(), t, 0);
    var overdueCount = fq.due.length;
    var prospectCount = dealsFor().filter(M().isProspect).length;
    var stale = M().staleDeals(dealsFor(), S.activities, t, goals().staleDays);
    var html = '';
    html += '<div class="sl-head"><div><div class="sl-title">Sales</div><div class="sl-sub">' +
      esc(S.deals.filter(M().isOpen).length) + ' open deals' + (S.fixture ? ' · <b>' + esc(S.fixtureNote || 'TEST') + '</b>' : '') + '</div></div>' +
      '<div class="sl-chips">' + [['all', 'Everyone']].concat(M().OWNERS.map(function (o) { return [o.id, o.label]; })).map(function (o) {
        return '<button class="sl-chip' + (S.owner === o[0] ? ' on' : '') + '" data-act="owner" data-v="' + o[0] + '">' + esc(o[1]) + '</button>';
      }).join('') + '<button class="sl-btn primary sm" data-act="new">+ New deal</button></div></div>';
    html += '<div class="sl-tabs">' + VIEWS.map(function (v) {
      var badge = '';
      if (v.id === 'followups' && overdueCount) badge = '<span class="sl-badge red">' + overdueCount + '</span>';
      if (v.id === 'prospects' && prospectCount) badge = '<span class="sl-badge">' + prospectCount + '</span>';
      if (v.id === 'overview' && stale.length) badge = '<span class="sl-badge yellow">' + stale.length + '</span>';
      return '<button class="sl-tab' + (S.view === v.id ? ' on' : '') + '" data-act="view" data-v="' + v.id + '">' + esc(v.label) + badge + '</button>';
    }).join('') + '</div>';
    if (S.error) html += '<div class="sl-banner err">' + esc(S.error) + '</div>';
    if (!S.fixture && !(S.loaded.deals && S.loaded.activities) && !S.error) html += '<div class="sl-empty">Loading sales…</div>';
    else {
      var fn = { overview: viewOverview, prospects: viewProspects, pipeline: viewPipeline, deals: viewDeals, followups: viewFollowups,
        renewals: viewRenewals, leaderboard: viewLeaderboard, goals: viewGoals }[S.view] || viewOverview;
      html += fn(t);
    }
    root.innerHTML = html;
  }

  function goalBar(label, actual, goal, planToDate, fmt) {
    fmt = fmt || function (v) { return money(v, true); };
    var p = goal ? Math.min(1, actual / goal) : 0;
    var mark = goal && planToDate != null ? Math.min(1, planToDate / goal) : null;
    var cls = mark != null && actual < planToDate * 0.8 ? ' warn' : '';
    return '<div class="sl-goal"><div class="sl-goal-top"><span>' + esc(label) + '</span><span>' + fmt(actual) + ' of ' + fmt(goal) +
      (planToDate != null ? ' · plan to date ' + fmt(planToDate) : '') + '</span></div>' +
      '<div class="sl-bar' + cls + '"><i style="width:' + (p * 100).toFixed(1) + '%"></i>' + (mark != null && mark > 0 ? '<b style="left:' + (mark * 100).toFixed(1) + '%"></b>' : '') + '</div></div>';
  }

  function dealRow(d, right) {
    return '<div class="sl-row sl-link" data-act="open" data-id="' + esc(d.id) + '"><div class="sl-main"><div class="sl-name">' + esc(d.name) +
      '</div><div class="sl-muted">' + esc(M().stageLabel(d.stage)) + ' · ' + esc(valueText(d)) + '</div></div>' + (right || '') + '</div>';
  }

  function weeklyGoalsCard(t, owner) {
    var g = goals();
    var share = (!owner || owner === 'all') ? 1 : Number((g.shares || {})[owner] || 0);
    var w = M().weeklyActivityTargets(g, t, share);
    var ws = M().weekStart(t), we = M().addDays(ws, 6);
    var c = M().countActivities(S.activities, ws, we, owner);
    var h = '<div class="sl-card"><h3><span>This week' + (owner && owner !== 'all' ? ' · ' + esc(M().ownerLabel(owner)) : '') + '</span><span class="sl-muted">' + esc(fmtDay(ws)) + ' – ' + esc(fmtDay(we)) + '</span></h3>';
    if (!w) return h + '<div class="sl-empty">No goals for this month.</div></div>';
    if (w.preview) h += '<div class="sl-muted" style="margin-bottom:4px;">Goals start in January ' + w.year + '. Showing January\'s weekly pace.</div>';
    if (share !== 1 && !g.sharesConfirmed) h += '<div class="sl-muted" style="margin-bottom:4px;">Split is the default ' + Math.round(share * 100) + '%. Set it on Goals.</div>';
    var n = function (v) { return String(Math.round(v * 10) / 10); };
    h += goalBar('Emails + follow-ups (incl. calls)', c.email + c.call, w.targets.email, null, n);
    h += goalBar('Office drop-offs', c.dropoff, w.targets.dropoff, null, n);
    h += goalBar('Walk-throughs', c.walkthrough, w.targets.walkthrough, null, n);
    h += goalBar('Proposals', c.proposal, w.targets.proposal, null, n);
    return h + '</div>';
  }

  function viewOverview(t) {
    var g = goals();
    var deals = dealsFor();
    var y = M().yearProgress(g, S.deals, t, S.owner);
    var pipe = M().weightedPipeline(deals, weights());
    var f = M().funnel(deals);
    var fq = M().followUpQueue(deals, t, 7);
    var stale = M().staleDeals(deals, S.activities, t, g.staleDays);
    var h = '<div class="sl-kpis">';
    h += '<div class="sl-card"><div class="sl-kpi-v">' + money(y.newMrrSigned, true) + '</div><div class="sl-kpi-l">New MRR signed ' + y.year + ' · goal ' + money(y.newMrrGoal, true) + '</div></div>';
    h += '<div class="sl-card"><div class="sl-kpi-v">' + money(y.installSigned, true) + '</div><div class="sl-kpi-l">Installs signed ' + y.year + ' · goal ' + money(y.installGoal, true) + '</div></div>';
    h += '<div class="sl-card"><div class="sl-kpi-v">' + money(pipe.weighted, true) + '</div><div class="sl-kpi-l">Weighted pipeline (annualized) of ' + money(pipe.total, true) + '</div></div>';
    h += '<div class="sl-card"><div class="sl-kpi-v">' + pct(f.winRate) + '</div><div class="sl-kpi-l">Win rate · ' + f.won + ' won, ' + f.lost + ' lost</div></div>';
    h += '</div><div class="sl-grid two">';
    h += '<div class="sl-card"><h3><span>' + y.year + ' goals vs actual</span></h3>';
    if (y.revenueGoal) h += goalBar('Revenue booked (base + new maint in-year + installs)', y.revenueBooked, y.revenueGoal, null);
    h += goalBar('New maintenance MRR', y.newMrrSigned, y.newMrrGoal, y.newMrrPlanToDate);
    h += goalBar('Installs signed', y.installSigned, y.installGoal, y.installPlanToDate);
    if (y.revenueGoal) h += '<div class="sl-muted">Booked = base ' + money(g.baseMaintMonthly) + '/mo × 12 + each new contract × months left after signing + installs. Same method as the 2027 targets file.</div>';
    h += '</div>';
    h += weeklyGoalsCard(t, S.owner);
    h += '<div class="sl-card"><h3><span>Follow-ups due (7 days)</span><button class="sl-btn sm" data-act="view" data-v="followups">All</button></h3>' +
      (fq.due.length ? fq.due.slice(0, 6).map(function (x) { return dealRow(x.deal, followText(x.deal)); }).join('') : '<div class="sl-empty">Nothing due this week.</div>') + '</div>';
    h += '<div class="sl-card"><h3><span>Stale deals</span><span class="sl-badge yellow">' + stale.length + '</span></h3>' +
      (stale.length ? stale.slice(0, 6).map(function (x) { return dealRow(x.deal, '<span class="sl-badge yellow">' + x.idleDays + 'd idle</span>'); }).join('') : '<div class="sl-empty">No stale deals.</div>') + '</div>';
    h += '<div class="sl-card"><h3><span>Funnel</span><span class="sl-muted">win rate ' + pct(f.winRate) + '</span></h3>' + funnelHtml(f) + '</div>';
    h += '<div class="sl-card"><h3><span>Weighted pipeline by stage</span></h3>' + M().OPEN_STAGES.map(function (s) {
      var b = pipe.byStage[s];
      return '<div class="sl-row"><div class="sl-main">' + esc(M().stageLabel(s)) + ' <span class="sl-muted">· ' + b.count + ' · ' + Math.round((weights()[s] || 0) * 100) + '%</span></div><div class="sl-num">' + money(b.weighted, true) + ' <span class="sl-muted">of ' + money(b.value, true) + '</span></div></div>';
    }).join('') + '<div class="sl-muted" style="margin-top:6px;">Maintenance counted at monthly × 12. Stage weights are editable on Goals.</div></div>';
    h += '</div>';
    h += '<div style="margin-top:10px;">' + leaderboardHtml(M().weekStart(t), M().addDays(M().weekStart(t), 6), 'This week') + '</div>';
    return h;
  }

  function funnelHtml(f) {
    var max = f.steps[0].count || 1;
    return f.steps.map(function (s) {
      return '<div class="sl-funnel-step"><span class="sl-flabel">' + esc(s.label) + '</span><span class="sl-fbar" style="width:' + Math.max(8, s.count / max * 100).toFixed(0) + '%">' + s.count + '</span>' +
        (s.conv != null ? '<span class="sl-muted">' + pct(s.conv) + '</span>' : '') + '</div>';
    }).join('') + '<div class="sl-muted">Counts deals that reached each stage. Current customers are left out.</div>';
  }

  function viewPipeline(t) {
    var deals = dealsFor().filter(M().inPipeline);
    var stages = M().STAGES.filter(function (s) { return M().PIPELINE_STAGES.indexOf(s.id) >= 0; });
    if (!stages.some(function (s) { return s.id === S.pipeStage; })) S.pipeStage = stages[0] ? stages[0].id : 'walkthrough';
    var wide = window.innerWidth >= 700;
    var byStage = {};
    stages.forEach(function (s) { byStage[s.id] = []; });
    deals.forEach(function (d) { (byStage[d.stage] = byStage[d.stage] || []).push(d); });
    Object.keys(byStage).forEach(function (k) {
      byStage[k].sort(function (a, b) { return (a.nextFollowUp || '9999').localeCompare(b.nextFollowUp || '9999') || a.name.localeCompare(b.name); });
    });
    function card(d) {
      return '<div class="sl-dcard" draggable="' + (wide ? 'true' : 'false') + '" data-act="open" data-id="' + esc(d.id) + '"><div class="sl-name">' + esc(d.name) + '</div>' +
        '<div class="sl-meta"><span class="sl-val' + (hasValue(d) ? '' : ' none') + '">' + esc(valueText(d)) + '</span>' + ownerBadge(d.owner) + creditBadge(d) + followText(d) + '</div>' +
        (d.currentLandscaper ? '<div class="sl-muted" style="margin-top:4px;">Now: ' + esc(d.currentLandscaper) + '</div>' : '') + '</div>';
    }
    if (wide) {
      return '<div class="sl-muted" style="margin-bottom:6px;">Drag a card to move it. Tap to open. Leads stay on Prospects until someone says they are interested.</div><div class="sl-board">' + stages.map(function (s) {
        var list = byStage[s.id];
        var total = list.reduce(function (a, d) { return a + M().dealValue(d); }, 0);
        var shown = list.slice(0, 60);
        return '<div class="sl-col" data-stage="' + s.id + '"><div class="sl-col-h"><span>' + esc(s.label) + ' <small>' + list.length + '</small></span><small>' + money(total, true) + '</small></div>' +
          shown.map(card).join('') + (list.length > shown.length ? '<div class="sl-muted">+' + (list.length - shown.length) + ' more in Deals</div>' : '') + '</div>';
      }).join('') + '</div>';
    }
    var h = '<div class="sl-stage-bar">' + stages.map(function (s) {
      return '<button class="sl-chip' + (S.pipeStage === s.id ? ' on' : '') + '" data-act="pstage" data-v="' + s.id + '">' + esc(s.label) + ' ' + byStage[s.id].length + '</button>';
    }).join('') + '</div>';
    var list = byStage[S.pipeStage] || [];
    return h + (list.length ? list.slice(0, 100).map(card).join('') : '<div class="sl-empty">No deals in this stage.</div>');
  }

  function contactLine(d) {
    var list = (d.contacts || []).filter(function (c) { return c.name || c.email || c.phone; });
    if (!list.length) return '';
    var c = list[0];
    return [c.name, c.email || c.phone].filter(Boolean).join(' · ');
  }
  function lastTouch(d) {
    var best = null;
    S.activities.forEach(function (a) {
      if (!a || a.dealId !== d.id || !a.date) return;
      if (!best || a.date > best.date || (a.date === best.date && (a.createdAt || '') > (best.createdAt || ''))) best = a;
    });
    var stored = (d.lastActivityAt || '').slice(0, 10);
    var bestDay = best ? String(best.date).slice(0, 10) : '';
    if (stored && (!bestDay || stored > bestDay)) return { date: stored, label: '', note: '' };
    if (!best) return { date: '', label: '', note: '' };
    return { date: bestDay, label: M().activityLabel(best.type), note: best.note || '' };
  }
  function searchBox(placeholder) {
    return '<input class="sl-in" id="sl-q" placeholder="' + esc(placeholder) + '" value="' + esc(S.q) + '">';
  }
  function viewProspects(t) {
    var q = S.q.toLowerCase();
    var list = dealsFor().filter(M().isProspect).filter(function (d) {
      if (!q) return true;
      var touch = lastTouch(d);
      var blob = [d.name, contactLine(d), M().ownerLabel(d.owner), touch.date, touch.label, touch.note, fmtDay(touch.date)].join(' ').toLowerCase();
      return blob.indexOf(q) >= 0 || d.contacts.some(function (c) { return (c.name + ' ' + c.email + ' ' + c.phone).toLowerCase().indexOf(q) >= 0; });
    }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    var h = '<div class="sl-muted" style="margin-bottom:8px;">People we have reached who have not said they are interested. They stay off the pipeline until they reply.</div>';
    h += '<div style="margin-bottom:8px;">' + searchBox('Search name, contact, owner, activity') + '</div>';
    h += '<div class="sl-muted" style="margin-bottom:6px;">' + list.length + ' prospects</div>';
    if (!list.length) return h + '<div class="sl-empty">No prospects match.</div>';
    h += list.map(function (d) {
      var touch = lastTouch(d);
      var when = touch.date ? ((touch.label ? touch.label + ' · ' : '') + fmtDay(touch.date)) : 'No activity yet';
      var who = contactLine(d) || 'No contact on file';
      return '<div class="sl-prospect"><button type="button" class="sl-prospect-main" data-act="open" data-id="' + esc(d.id) + '"><div class="sl-name">' + esc(d.name) + '</div>' +
        '<div class="sl-muted">' + esc(who) + '</div><div class="sl-meta">' + ownerBadge(d.owner) + '<span class="sl-muted">' + esc(when) + '</span></div></button>' +
        '<button type="button" class="sl-btn primary sl-prospect-go" data-act="interested" data-id="' + esc(d.id) + '">They replied, interested</button></div>';
    }).join('');
    return h;
  }

  function viewDeals(t) {
    var q = S.q.toLowerCase();
    var stages = M().STAGES.filter(function (s) { return M().DEAL_STAGES.indexOf(s.id) >= 0; });
    if (S.fStage && stages.every(function (s) { return s.id !== S.fStage; })) S.fStage = '';
    var list = dealsFor().filter(M().inDealsList).filter(function (d) {
      if (S.fStage && d.stage !== S.fStage) return false;
      if (S.fType && d.type !== S.fType) return false;
      if (!q) return true;
      return [d.name, d.city, d.mgmtCompany, d.currentLandscaper, d.source].join(' ').toLowerCase().indexOf(q) >= 0 ||
        d.contacts.some(function (c) { return (c.name + ' ' + c.email).toLowerCase().indexOf(q) >= 0; });
    }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    var h = '<div class="sl-muted" style="margin-bottom:8px;">Quoted opportunities only: proposal or negotiating, plus won or lost quotes that have a value.</div>';
    h += '<div class="sl-grid two" style="margin-bottom:8px;">' + searchBox('Search name, city, manager, landscaper, contact') +
      '<div style="display:flex;gap:6px;"><select class="sl-in" id="sl-fstage"><option value="">All stages</option>' + stages.map(function (s) { return '<option value="' + s.id + '"' + (S.fStage === s.id ? ' selected' : '') + '>' + esc(s.label) + '</option>'; }).join('') + '</select>' +
      '<select class="sl-in" id="sl-ftype"><option value="">All types</option>' + M().DEAL_TYPES.map(function (s) { return '<option value="' + s.id + '"' + (S.fType === s.id ? ' selected' : '') + '>' + esc(s.label) + '</option>'; }).join('') + '</select></div></div>';
    h += '<div class="sl-muted" style="margin-bottom:6px;">' + list.length + ' deals</div>';
    if (!list.length) return h + '<div class="sl-empty">No deals match.</div>';
    h += '<div class="sl-card sl-scroll"><table class="sl-table sl-deals"><thead><tr><th>Company / community</th><th>Stage</th><th>Type</th><th class="sl-num">Value</th><th>Owner</th><th>Follow-up</th><th>Current landscaper</th></tr></thead><tbody>';
    h += list.slice(0, 400).map(function (d) {
      return '<tr class="sl-link" data-act="open" data-id="' + esc(d.id) + '"><td><b>' + esc(d.name) + '</b>' + (d.city ? '<div class="sl-muted">' + esc(d.city) + '</div>' : '') + '</td><td>' + esc(M().stageLabel(d.stage)) + '</td><td>' + (d.type === 'install' ? 'Install' : 'Maint.') + '</td><td class="sl-num">' +
        (d.type === 'install' ? (d.installValue != null ? money(d.installValue) : '–') : (d.monthlyValue != null ? money(d.monthlyValue) + '/mo' : '–')) + '</td><td>' + ownerBadge(d.owner) + '</td><td>' + (d.nextFollowUp ? followText(d) : '<span class="sl-muted">–</span>') + '</td><td>' + esc(d.currentLandscaper || '') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
    return h;
  }

  function viewFollowups(t) {
    var fq = M().followUpQueue(dealsFor(), t, 14);
    var groups = [['Overdue', fq.due.filter(function (x) { return x.overdue; })], ['Today', fq.due.filter(function (x) { return x.today; })],
      ['Next 14 days', fq.due.filter(function (x) { return x.daysUntil > 0; })]];
    var h = '';
    groups.forEach(function (g) {
      h += '<div class="sl-card" style="margin-bottom:10px;"><h3><span>' + g[0] + '</span><span class="sl-badge' + (g[0] === 'Overdue' && g[1].length ? ' red' : '') + '">' + g[1].length + '</span></h3>' +
        (g[1].length ? g[1].map(function (x) {
          return dealRow(x.deal, '<div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;justify-content:flex-end;">' + followText(x.deal) + ownerBadge(x.deal.owner) +
            '<button class="sl-btn sm" data-act="snooze" data-id="' + esc(x.deal.id) + '" data-v="3">+3d</button><button class="sl-btn sm" data-act="snooze" data-id="' + esc(x.deal.id) + '" data-v="7">+7d</button></div>');
        }).join('') : '<div class="sl-empty">None.</div>') + '</div>';
    });
    h += '<div class="sl-card"><h3><span>Open deals with no follow-up date</span><span class="sl-badge">' + fq.noDate.length + '</span></h3>' +
      (fq.noDate.length ? fq.noDate.slice(0, 50).map(function (d) { return dealRow(d, ownerBadge(d.owner)); }).join('') + (fq.noDate.length > 50 ? '<div class="sl-muted">+' + (fq.noDate.length - 50) + ' more. Use Deals to search.</div>' : '') : '<div class="sl-empty">Every open deal has a date.</div>') + '</div>';
    return h;
  }

  function viewRenewals(t) {
    var r = M().renewalCalendar(dealsFor(), t, 12);
    var h = '<div class="sl-muted" style="margin-bottom:8px;">Contract end or renewal dates for the next 12 months: our contracts up for renewal, and prospects whose current landscaper contract ends (best time to bid). Set the date on each deal.</div>';
    if (r.past.length) h += '<div class="sl-banner warn">' + r.past.length + ' deal(s) have a renewal date that already passed: ' + r.past.slice(0, 5).map(function (d) { return esc(d.name); }).join(', ') + '</div>';
    h += '<div class="sl-renew">' + r.months.map(function (m) {
      var d = M().parseDay(m.ym + '-01');
      return '<div class="sl-card"><h3><span>' + d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) + '</span><span class="sl-badge' + (m.deals.length ? ' green' : '') + '">' + m.deals.length + '</span></h3>' +
        (m.deals.length ? m.deals.map(function (x) {
          return '<div class="sl-row sl-link" data-act="open" data-id="' + esc(x.id) + '"><div class="sl-main"><div class="sl-name">' + esc(x.name) + '</div><div class="sl-muted">' + esc(fmtDay(x.contractRenewal)) + ' · ' + (x.stage === 'won' ? 'Our contract' : 'Prospect') + '</div></div></div>';
        }).join('') : '<div class="sl-muted">—</div>') + '</div>';
    }).join('') + '</div>';
    return h;
  }

  function lbWindow(t) {
    if (S.lbWindow === 'month') return [t.slice(0, 7) + '-01', t, 'This month'];
    if (S.lbWindow === 'year') return [t.slice(0, 4) + '-01-01', t, 'This year'];
    var ws = M().weekStart(t); return [ws, M().addDays(ws, 6), 'This week'];
  }

  function leaderboardHtml(from, to, label) {
    var lb = M().leaderboard(S.deals, S.activities, from, to, weights());
    return '<div class="sl-card"><h3><span>Leaderboard · ' + esc(label) + '</span><span class="sl-muted">Dustin vs AE bot</span></h3><div class="sl-lb">' + lb.map(function (r, i) {
      var a = r.activities;
      return '<div class="sl-card" style="background:var(--bg3,var(--bg2));"><div style="display:flex;align-items:center;"><span class="sl-lb-rank">' + (i + 1) + '</span><div style="flex:1;"><div class="sl-name">' + esc(r.label) + '</div><div class="sl-muted">' + r.points + ' pts</div></div>' +
        '<div class="sl-num"><div class="sl-val">' + money(r.signed.newMrr, true) + '/mo</div><div class="sl-muted">' + money(r.signed.install, true) + ' installs</div></div></div>' +
        '<div class="sl-muted" style="margin-top:6px;">' + a.email + ' emails · ' + a.call + ' calls · ' + a.dropoff + ' drop-offs · ' + a.walkthrough + ' walk-throughs · ' + a.proposal + ' proposals</div>' +
        '<div class="sl-muted">Open pipeline ' + money(r.pipeline.total, true) + ', weighted ' + money(r.pipeline.weighted, true) + '</div></div>';
    }).join('') + '</div><div class="sl-muted" style="margin-top:6px;">Points: email 1, call 1, drop-off 2, walk-through 5, proposal 8. Signed = deals marked Won in the window.</div></div>';
  }

  function viewLeaderboard(t) {
    var w = lbWindow(t);
    var h = '<div class="sl-chips" style="margin-bottom:10px;">' + [['week', 'This week'], ['month', 'This month'], ['year', 'This year']].map(function (o) {
      return '<button class="sl-chip' + (S.lbWindow === o[0] ? ' on' : '') + '" data-act="lbw" data-v="' + o[0] + '">' + o[1] + '</button>';
    }).join('') + '</div>';
    h += leaderboardHtml(w[0], w[1], w[2]);
    h += '<div class="sl-grid two" style="margin-top:10px;">' + M().OWNERS.map(function (o) { return weeklyGoalsCard(t, o.id); }).join('') + '</div>';
    var g = goals();
    h += '<div class="sl-grid two" style="margin-top:10px;">' + M().OWNERS.map(function (o) {
      var y = M().yearProgress(g, S.deals, t, o.id);
      return '<div class="sl-card"><h3><span>' + esc(o.label) + ' · ' + y.year + '</span><span class="sl-muted">' + Math.round(y.share * 100) + '% share</span></h3>' +
        goalBar('New MRR', y.newMrrSigned, y.newMrrGoal, y.newMrrPlanToDate) + goalBar('Installs', y.installSigned, y.installGoal, y.installPlanToDate) + '</div>';
    }).join('') + '</div>';
    return h;
  }

  function numIn(id, v, step) { return '<input class="sl-in" type="number" inputmode="decimal" step="' + (step || 'any') + '" data-g="' + id + '" value="' + esc(v) + '">'; }

  function viewGoals(t) {
    var g = goals();
    var h = '<div class="sl-muted" style="margin-bottom:8px;">From the approved 2027 sales targets. Edit and press Save. ' + (S.goals ? '' : '<b>Not saved yet: these are the file defaults.</b>') + '</div>';
    h += '<div class="sl-grid two"><div class="sl-card"><h3><span>' + g.year + ' annual goals</span></h3>' +
      '<div class="sl-field"><label>Revenue goal ($)</label>' + numIn('annualRevenueGoal', g.annualRevenueGoal, 1000) + '</div>' +
      '<div class="sl-field"><label>New maintenance MRR to sign ($/mo)</label>' + numIn('newMrrGoal', g.newMrrGoal, 100) + '</div>' +
      '<div class="sl-field"><label>Installs to sign ($)</label>' + numIn('installGoal', g.installGoal, 1000) + '</div>' +
      '<div class="sl-field"><label>Base maintenance today ($/mo)</label>' + numIn('baseMaintMonthly', g.baseMaintMonthly, 100) + '</div></div>';
    h += '<div class="sl-card"><h3><span>Split by person</span>' + (g.sharesConfirmed ? '<span class="sl-badge green">Set</span>' : '<span class="sl-badge yellow">Default 50/50</span>') + '</h3>' +
      M().OWNERS.map(function (o) { return '<div class="sl-field"><label>' + esc(o.label) + ' share (%)</label>' + numIn('share_' + o.id, Math.round(((g.shares || {})[o.id] || 0) * 100), 1) + '</div>'; }).join('') +
      '<div class="sl-muted">Per-person monthly and weekly targets are the team target × this share.</div>' +
      '<h3 style="margin-top:12px;"><span>Stage weights (%)</span></h3><div class="sl-form2">' + M().OPEN_STAGES.map(function (s) {
        return '<div class="sl-field"><label>' + esc(M().stageLabel(s)) + '</label>' + numIn('w_' + s, Math.round((g.stageWeights[s] || 0) * 100), 1) + '</div>';
      }).join('') + '</div><h3><span>Stale after (days idle)</span></h3><div class="sl-form2">' + M().OPEN_STAGES.map(function (s) {
        return '<div class="sl-field"><label>' + esc(M().stageLabel(s)) + '</label>' + numIn('st_' + s, g.staleDays[s], 1) + '</div>';
      }).join('') + '</div></div></div>';
    var cols = [['newMrr', 'New MRR $'], ['contracts', 'Contracts'], ['maintProposals', 'Maint props'], ['maintWalks', 'Maint walks'], ['installSigned', 'Install $'],
      ['installProposals', 'Install props'], ['installWalks', 'Install walks'], ['emails', 'Emails+FU'], ['dropoffs', 'Drop-offs']];
    var mn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var y = g.year, actualRows = (g.months || []).map(function (m) {
      var from = y + '-' + String(m.month).padStart(2, '0') + '-01';
      var to = y + '-' + String(m.month).padStart(2, '0') + '-31';
      var c = M().countActivities(S.activities, from, to, 'all');
      var s = M().signedBetween(S.deals, from, to, 'all');
      return { c: c, s: s };
    });
    h += '<div class="sl-card sl-scroll" style="margin-top:10px;"><h3><span>Monthly team targets ' + y + '</span><span class="sl-muted">actual under each target</span></h3><table class="sl-table"><thead><tr><th>Month</th>' + cols.map(function (c) { return '<th class="sl-num">' + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>' +
      (g.months || []).map(function (m, i) {
        var a = actualRows[i];
        var act = { newMrr: money(a.s.newMrr), contracts: a.s.contracts, maintProposals: '', maintWalks: '', installSigned: money(a.s.install), installProposals: '', installWalks: '',
          emails: a.c.email + a.c.call, dropoffs: a.c.dropoff };
        act.maintProposals = a.c.proposal + ' all'; act.maintWalks = a.c.walkthrough + ' all';
        return '<tr><td>' + mn[m.month - 1] + '</td>' + cols.map(function (c) {
          return '<td class="sl-num"><input class="sl-in" style="width:84px;padding:5px;font-size:13px;text-align:right;" type="number" step="any" data-m="' + i + '" data-k="' + c[0] + '" value="' + esc(m[c[0]]) + '"><div class="sl-muted">' + esc(act[c[0]]) + '</div></td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table><div class="sl-muted">Actuals: proposals and walk-throughs are logged activities of any deal type, so they show under the maintenance column. Emails+FU counts emails and calls.</div></div>';
    h += '<div style="display:flex;gap:8px;margin-top:10px;"><button class="sl-btn primary" data-act="saveGoals">Save goals</button><button class="sl-btn" data-act="resetGoals">Reset to the targets file</button></div>';
    return h;
  }

  function readGoalsForm() {
    var g = M().clone(goals());
    var root = document.getElementById('sales-root');
    root.querySelectorAll('[data-g]').forEach(function (el) {
      var k = el.getAttribute('data-g'); var v = Number(el.value);
      if (!isFinite(v)) return;
      if (k.indexOf('share_') === 0) { g.shares = g.shares || {}; g.shares[k.slice(6)] = v / 100; }
      else if (k.indexOf('w_') === 0) g.stageWeights[k.slice(2)] = v / 100;
      else if (k.indexOf('st_') === 0) g.staleDays[k.slice(3)] = Math.round(v);
      else g[k] = v;
    });
    root.querySelectorAll('[data-m]').forEach(function (el) {
      var i = +el.getAttribute('data-m'), k = el.getAttribute('data-k'), v = Number(el.value);
      if (isFinite(v) && g.months[i]) g.months[i][k] = v;
    });
    var tot = M().OWNERS.reduce(function (a, o) { return a + (g.shares[o.id] || 0); }, 0);
    if (Math.abs(tot - 1) > 0.001) { toastMsg('Shares must add up to 100%'); return null; }
    g.sharesConfirmed = true;
    return g;
  }

  // ---------- deal overlay ----------
  function openDeal(id) {
    S.openDealId = id || '__new__';
    S.draft = id ? M().clone(dealById(id) || M().normalizeDeal({ id: id })) : M().normalizeDeal({ owner: S.owner === 'ae' ? 'ae' : 'dustin', createdAt: nowIso(), stageChangedAt: today() });
    S.logType = null;
    renderDeal();
  }
  function closeDeal() {
    S.openDealId = null; S.draft = null;
    var ov = document.getElementById('sales-overlay'); if (ov) ov.remove();
  }

  function renderDeal() {
    if (!isManager()) { closeDeal(); return; }
    var isNew = S.openDealId === '__new__';
    var d = S.draft; if (!d) return;
    var ov = document.getElementById('sales-overlay');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'sales-overlay';
      document.body.appendChild(ov);
      ov.addEventListener('click', onClick);
      ov.addEventListener('change', onChange);
    }
    var scroll = ov.scrollTop;
    var acts = S.activities.filter(function (a) { return a.dealId === d.id; });
    var h = '<div class="sl-wrap"><div class="sl-ov-top"><button class="sl-btn" data-act="close">← Back</button><div class="sl-name" style="flex:1;text-align:center;">' + (isNew ? 'New deal' : esc(d.name)) + '</div>' +
      '<button class="sl-btn primary" data-act="saveDeal">Save</button></div>';
    if (!isNew) {
      h += '<div class="sl-stages">' + M().STAGES.map(function (s) {
        return '<button class="sl-chip' + (d.stage === s.id ? ' on' : '') + '" data-act="stage" data-v="' + s.id + '">' + esc(s.label) + '</button>';
      }).join('') + '</div>';
    }
    h += '<div class="sl-grid two"><div class="sl-card"><h3><span>Deal</span>' + (d.currentCustomer ? '<span class="sl-badge green">Current customer</span>' : '') + '</h3>' +
      '<div style="margin:-2px 0 10px;">' + creditBadge(d) + '</div>' +
      fld('name', 'Company / community', d.name) +
      '<div class="sl-form2">' + sel('type', 'Type', d.type, M().DEAL_TYPES) + sel('owner', 'Owner', d.owner, M().OWNERS) + '</div>' +
      sel('creditedTo', 'Credited to', d.creditedTo || M().creditOf(d), M().OWNERS) +
      '<div class="sl-form2">' + (d.type === 'install' ? fld('installValue', 'Install value ($)', d.installValue == null ? '' : d.installValue, 'number') : fld('monthlyValue', 'Monthly value ($/mo)', d.monthlyValue == null ? '' : d.monthlyValue, 'number')) +
      fld('nextFollowUp', 'Next follow-up', d.nextFollowUp, 'date') + '</div>' +
      (isNew ? sel('stage', 'Stage', d.stage, M().STAGES) : '') +
      '<div class="sl-form2">' + fld('source', 'Source', d.source) + fld('currentLandscaper', 'Current landscaper', d.currentLandscaper) + '</div>' +
      '<div class="sl-form2">' + fld('mgmtCompany', 'Management company', d.mgmtCompany) + fld('contractRenewal', 'Contract end / renewal', d.contractRenewal, 'date') + '</div>' +
      '<div class="sl-form2">' + fld('city', 'City', d.city) + fld('units', 'Units / size', d.units) + '</div>' +
      fld('address', 'Address', d.address) +
      (d.stage === 'lost' ? fld('lostReason', 'Lost reason', d.lostReason) : '') +
      '<div class="sl-field"><label>Notes</label><textarea data-f="notes">' + esc(d.notes) + '</textarea></div></div>';
    h += '<div class="' + (isNew ? '' : 'sl-ov-side') + '">';
    if (!isNew) {
      h += '<div class="sl-card"><h3><span>Activity</span><span class="sl-muted">' + acts.length + '</span></h3><div class="sl-acts">' + M().ACTIVITY_TYPES.map(function (a) {
        return '<button class="sl-chip' + (S.logType === a.id ? ' on' : '') + '" data-act="logType" data-v="' + a.id + '"><i class="ti ' + a.icon + '"></i> ' + esc(a.label) + '</button>';
      }).join('') + '</div>';
      if (S.logType) {
        h += '<div style="margin-top:10px;padding:10px;border:1px solid var(--border);border-radius:10px;"><div class="sl-form2">' +
          '<div class="sl-field"><label>Date</label><input class="sl-in" type="date" id="sl-log-date" value="' + today() + '"></div>' +
          '<div class="sl-field"><label>By</label><select class="sl-in" id="sl-log-owner">' + M().OWNERS.map(function (o) { return '<option value="' + o.id + '"' + (o.id === d.owner ? ' selected' : '') + '>' + esc(o.label) + '</option>'; }).join('') + '</select></div></div>' +
          (S.logType === 'proposal' ? '<div class="sl-field"><label>Proposal amount ($' + (d.type === 'install' ? '' : '/mo') + ')</label><input class="sl-in" type="number" id="sl-log-amt"></div>' : '') +
          '<div class="sl-field"><label>Note</label><textarea id="sl-log-note" placeholder="What happened"></textarea></div>' +
          '<div class="sl-field"><label>Next follow-up (optional)</label><input class="sl-in" type="date" id="sl-log-next" value="' + esc(d.nextFollowUp) + '"></div>' +
          '<div style="display:flex;gap:6px;"><button class="sl-btn primary" data-act="logSave">Log ' + esc(M().activityLabel(S.logType)) + '</button><button class="sl-btn" data-act="logType" data-v="">Cancel</button></div></div>';
      }
      h += '<div class="sl-tl" style="margin-top:12px;">' + (acts.length ? acts.map(function (a) {
        return '<div class="sl-tl-item"><div style="display:flex;justify-content:space-between;gap:6px;"><b>' + esc(M().activityLabel(a.type)) + '</b><span class="sl-muted">' + esc(fmtDay(a.date)) + ' · ' + esc(M().ownerLabel(a.owner)) +
          ' <button class="sl-btn sm danger" style="min-height:24px;padding:0 6px;" data-act="rmAct" data-id="' + esc(a.id) + '">×</button></span></div>' +
          (a.amount ? '<div class="sl-val">' + money(a.amount) + '</div>' : '') + (a.note ? '<div class="sl-muted" style="white-space:pre-wrap;">' + esc(a.note) + '</div>' : '') + '</div>';
      }).join('') : '<div class="sl-muted">No activity logged yet.</div>') + '</div></div>';
    }
    h += '<div class="sl-card" style="margin-top:10px;"><h3><span>Contacts</span><span><button class="sl-btn sm" data-act="addContact" data-v="board">+ Board</button> <button class="sl-btn sm" data-act="addContact" data-v="management">+ Management</button></span></h3>' +
      (d.contacts.length ? d.contacts.map(function (c, i) {
        return '<div class="sl-contact"><select class="sl-in" data-c="' + i + '" data-k="role">' + [['board', 'Board member'], ['management', 'Management'], ['other', 'Other']].map(function (o) {
          return '<option value="' + o[0] + '"' + (c.role === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
          '<input class="sl-in" data-c="' + i + '" data-k="name" placeholder="Name" value="' + esc(c.name) + '">' +
          '<input class="sl-in" data-c="' + i + '" data-k="title" placeholder="Title (President, CAM…)" value="' + esc(c.title) + '">' +
          '<input class="sl-in" data-c="' + i + '" data-k="email" placeholder="Email" value="' + esc(c.email) + '">' +
          '<input class="sl-in" data-c="' + i + '" data-k="phone" placeholder="Phone" value="' + esc(c.phone) + '">' +
          '<button class="sl-btn sm danger" data-act="rmContact" data-v="' + i + '">Remove</button></div>';
      }).join('') : '<div class="sl-muted">No contacts yet. Add board members as well as management.</div>') + '</div>';
    if (!isNew) h += '<div style="margin-top:10px;text-align:right;"><button class="sl-btn danger" data-act="delDeal">Delete deal</button></div>';
    h += '</div></div></div>';
    ov.innerHTML = h;
    ov.scrollTop = scroll;
  }

  function fld(k, label, v, type) {
    return '<div class="sl-field"><label>' + esc(label) + '</label><input data-f="' + k + '" type="' + (type || 'text') + '"' + (type === 'number' ? ' inputmode="decimal" step="any" min="0"' : '') + ' value="' + esc(v == null ? '' : v) + '"></div>';
  }
  function sel(k, label, v, opts) {
    return '<div class="sl-field"><label>' + esc(label) + '</label><select data-f="' + k + '">' + opts.map(function (o) {
      return '<option value="' + o.id + '"' + (o.id === v ? ' selected' : '') + '>' + esc(o.label) + '</option>'; }).join('') + '</select></div>';
  }

  function readDealForm() {
    var ov = document.getElementById('sales-overlay'); if (!ov || !S.draft) return;
    ov.querySelectorAll('[data-f]').forEach(function (el) {
      var k = el.getAttribute('data-f'); var v = el.value;
      if (k === 'monthlyValue' || k === 'installValue') S.draft[k] = v === '' ? null : Number(v);
      else S.draft[k] = v;
    });
    ov.querySelectorAll('[data-c]').forEach(function (el) {
      var i = +el.getAttribute('data-c'); var k = el.getAttribute('data-k');
      if (S.draft.contacts[i]) S.draft.contacts[i][k] = el.value;
    });
  }

  function saveDeal(close) {
    readDealForm();
    var d = M().normalizeDeal(S.draft);
    d.contacts = d.contacts.filter(function (c) { return c.name || c.email || c.phone; });
    var errs = M().validateDeal(d);
    if (errs.length) { toastMsg(errs[0]); return Promise.resolve(false); }
    if (!d.createdAt) d.createdAt = nowIso();
    if (!d.stageChangedAt) d.stageChangedAt = today();
    var wasNew = S.openDealId === '__new__';
    return write('salesDeals', d.id, d).then(function () {
      toastMsg(wasNew ? 'Deal added' : 'Saved');
      S.draft = d; S.openDealId = d.id;
      if (close) closeDeal(); else renderDeal();
      return true;
    }).catch(function (e) { fail(e); return false; });
  }

  // One tap on Prospects: they said they are interested. Uses the same
  // deal write as a stage change. The activity is a call with that note
  // because the rules only accept email, call, dropoff, walkthrough, or proposal.
  var interestedBusy = {};
  function markInterested(id, btn) {
    if (!id || interestedBusy[id]) return;
    var d = dealById(id);
    if (!d || !M().isProspect(d)) return;
    interestedBusy[id] = true;
    if (btn) btn.disabled = true;
    var upd = M().moveStage(d, 'walkthrough', today());
    upd.lastActivityAt = today();
    var a = {
      id: M().newId('act'), dealId: d.id, dealName: d.name, type: 'call',
      owner: d.owner === 'ae' ? 'ae' : 'dustin', date: today(),
      note: 'They replied, interested', createdAt: nowIso()
    };
    write('salesActivities', a.id, a).then(function () { return write('salesDeals', upd.id, upd); }).then(function () {
      toastMsg(d.name + ' → ' + M().stageLabel('walkthrough'));
    }).catch(function (e) { interestedBusy[id] = false; if (btn) btn.disabled = false; fail(e); });
  }

  // Logging an activity nudges an early-stage deal forward.
  var AUTO_STAGE = { email: 'contacted', call: 'contacted', dropoff: 'contacted', walkthrough: 'walkthrough', proposal: 'proposal' };

  function logActivity() {
    readDealForm();
    var d = S.draft; var type = S.logType; if (!d || !type) return;
    var date = (document.getElementById('sl-log-date') || {}).value || today();
    var owner = (document.getElementById('sl-log-owner') || {}).value || d.owner;
    var note = ((document.getElementById('sl-log-note') || {}).value || '').trim();
    var amtEl = document.getElementById('sl-log-amt');
    var next = (document.getElementById('sl-log-next') || {}).value || '';
    var a = { id: M().newId('act'), dealId: d.id, dealName: d.name, type: type, owner: owner === 'ae' ? 'ae' : 'dustin', date: date, note: note.slice(0, 2000), createdAt: nowIso() };
    if (amtEl && amtEl.value !== '') a.amount = Number(amtEl.value);
    var upd = M().normalizeDeal(d);
    if (!upd.lastActivityAt || date > upd.lastActivityAt) upd.lastActivityAt = date;
    upd.nextFollowUp = next;
    var target = AUTO_STAGE[type], moved = '';
    if (target && M().isOpen(upd) && M().stageIndex(target) > M().stageIndex(upd.stage)) { upd = M().moveStage(upd, target, today()); moved = target; }
    if (type === 'proposal' && a.amount && !(upd.type === 'install' ? upd.installValue : upd.monthlyValue)) {
      if (upd.type === 'install') upd.installValue = a.amount; else upd.monthlyValue = a.amount;
    }
    write('salesActivities', a.id, a).then(function () { return write('salesDeals', upd.id, upd); }).then(function () {
      S.draft = upd; S.logType = null;
      toastMsg('Logged' + (moved ? ' · moved to ' + M().stageLabel(moved) : ''));
      renderDeal();
    }).catch(fail);
  }

  // ---------- events ----------
  function bind(root) {
    if (S.bound) return;
    S.bound = true;
    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
    root.addEventListener('input', function (e) {
      if (e.target.id === 'sl-q') {
        S.q = e.target.value;
        clearTimeout(S._qt);
        S._qt = setTimeout(function () { var pos = e.target.selectionStart; renderSales(); var q = document.getElementById('sl-q'); if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch (x) {} } }, 200);
      }
    });
    root.addEventListener('dragstart', function (e) {
      var c = e.target.closest && e.target.closest('.sl-dcard'); if (!c) return;
      e.dataTransfer.setData('text/plain', c.getAttribute('data-id')); e.dataTransfer.effectAllowed = 'move';
    });
    root.addEventListener('dragover', function (e) {
      var col = e.target.closest && e.target.closest('.sl-col'); if (!col) return;
      e.preventDefault(); col.classList.add('drop');
    });
    root.addEventListener('dragleave', function (e) { var col = e.target.closest && e.target.closest('.sl-col'); if (col) col.classList.remove('drop'); });
    root.addEventListener('drop', function (e) {
      var col = e.target.closest && e.target.closest('.sl-col'); if (!col) return;
      e.preventDefault(); col.classList.remove('drop');
      var id = e.dataTransfer.getData('text/plain'); var d = dealById(id); var st = col.getAttribute('data-stage');
      if (d && st && d.stage !== st) {
        write('salesDeals', d.id, M().moveStage(d, st, today())).then(function () { toastMsg(d.name + ' → ' + M().stageLabel(st)); }).catch(fail);
      }
    });
  }

  function onChange(e) {
    var id = e.target.id;
    if (id === 'sl-fstage') { S.fStage = e.target.value; renderSales(); }
    else if (id === 'sl-ftype') { S.fType = e.target.value; renderSales(); }
    else if (e.target.getAttribute && e.target.getAttribute('data-f') === 'type') { readDealForm(); renderDeal(); }
  }

  function onClick(e) {
    var el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el) return;
    if (!isManager()) return;
    var act = el.getAttribute('data-act'), v = el.getAttribute('data-v'), id = el.getAttribute('data-id');
    if (act === 'owner') { S.owner = v; renderSales(); }
    else if (act === 'view') { S.view = v; renderSales(); var r = document.getElementById('screens'); if (r) r.scrollTop = 0; }
    else if (act === 'pstage') { S.pipeStage = v; renderSales(); }
    else if (act === 'lbw') { S.lbWindow = v; renderSales(); }
    else if (act === 'open') { openDeal(id); }
    else if (act === 'new') { openDeal(null); }
    else if (act === 'close') { closeDeal(); }
    else if (act === 'saveDeal') { saveDeal(false); }
    else if (act === 'stage') {
      readDealForm();
      var moved = M().moveStage(S.draft, v, today());
      if (v === 'lost' && !moved.lostReason) {
        var why = window.prompt('Why was it lost? (optional)', '');
        if (why) moved.lostReason = why.slice(0, 300);
      }
      S.draft = moved; saveDeal(false);
    }
    else if (act === 'addContact') { readDealForm(); S.draft.contacts.push({ name: '', role: v, title: '', email: '', phone: '' }); renderDeal(); }
    else if (act === 'rmContact') { readDealForm(); S.draft.contacts.splice(+v, 1); renderDeal(); }
    else if (act === 'logType') {
      readDealForm();
      if (v && S.openDealId === '__new__') return;
      S.logType = v || null; renderDeal();
    }
    else if (act === 'logSave') { logActivity(); }
    else if (act === 'rmAct') {
      if (!window.confirm('Delete this activity?')) return;
      remove('salesActivities', id).then(function () { toastMsg('Activity deleted'); renderDeal(); }).catch(fail);
    }
    else if (act === 'delDeal') {
      if (!window.confirm('Delete ' + (S.draft && S.draft.name) + '? Its activity log stays in the database.')) return;
      remove('salesDeals', S.draft.id).then(function () { toastMsg('Deal deleted'); closeDeal(); }).catch(fail);
    }
    else if (act === 'interested') { markInterested(id, el); }
    else if (act === 'snooze') {
      var d = dealById(id); if (!d) return;
      var base = d.nextFollowUp && d.nextFollowUp > today() ? d.nextFollowUp : today();
      var u = M().clone(d); u.nextFollowUp = M().addDays(base, +v);
      write('salesDeals', u.id, u).then(function () { toastMsg('Follow-up moved to ' + fmtDay(u.nextFollowUp)); }).catch(fail);
    }
    else if (act === 'saveGoals') {
      var g = readGoalsForm(); if (!g) return;
      write('salesGoals', '2027', g).then(function () { toastMsg('Goals saved'); }).catch(fail);
    }
    else if (act === 'resetGoals') {
      if (!window.confirm('Reset every goal to the 2027 targets file?')) return;
      write('salesGoals', '2027', M().default2027Goals()).then(function () { toastMsg('Goals reset'); }).catch(fail);
    }
  }

  // Called by index.html when the role changes (logout / crew login).
  function salesTeardown() { closeDeal(); stopLive(); var r = document.getElementById('sales-root'); if (r) r.innerHTML = ''; }

  window.renderSales = renderSales;
  window.salesTeardown = salesTeardown;
  window._salesState = S; // debugging and tests only
})();
