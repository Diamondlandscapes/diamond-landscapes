// Sales CRM model: pure functions, no DOM, no Firebase.
// Loaded only for the manager (sales-ui.js loads it on demand).
// Also usable from Node for tests: node scripts/sales-model.test.mjs
(function (root) {
  'use strict';

  var STAGES = [
    { id: 'lead',        label: 'Lead' },
    { id: 'contacted',   label: 'Contacted' },
    { id: 'walkthrough', label: 'Interested / walk-through' },
    { id: 'proposal',    label: 'Proposal sent' },
    { id: 'negotiating', label: 'Negotiating' },
    { id: 'won',         label: 'Won' },
    { id: 'lost',        label: 'Lost' }
  ];
  // Pipeline and weighted totals start when someone has said they are
  // interested. Lead and contacted stay on the record; they are prospects.
  var OPEN_STAGES = ['walkthrough', 'proposal', 'negotiating'];
  var PIPELINE_STAGES = ['walkthrough', 'proposal', 'negotiating', 'won', 'lost'];
  var DEAL_STAGES = ['proposal', 'negotiating', 'won', 'lost'];
  var PROSPECT_STAGES = ['lead', 'contacted'];

  var ACTIVITY_TYPES = [
    { id: 'email',       label: 'Email',        icon: 'ti-mail' },
    { id: 'reply',       label: 'Reply',        icon: 'ti-message' },
    { id: 'call',        label: 'Call',         icon: 'ti-phone' },
    { id: 'dropoff',     label: 'Drop-off',     icon: 'ti-package' },
    { id: 'walkthrough', label: 'Walk-through', icon: 'ti-walk' },
    { id: 'proposal',    label: 'Proposal',     icon: 'ti-file-text' }
  ];

  var OWNERS = [
    { id: 'dustin', label: 'Dustin' },
    { id: 'ae',     label: 'AE bot' }
  ];

  var DEAL_TYPES = [
    { id: 'maintenance', label: 'Maintenance' },
    { id: 'install',     label: 'Install' }
  ];

  // Defaults the owner can edit on the Goals screen. Stage weights and
  // stale-day limits are working assumptions, not owner-given numbers.
  var DEFAULT_SETTINGS = {
    stageWeights: { lead: 0.1, contacted: 0.2, walkthrough: 0.35, proposal: 0.5, negotiating: 0.75, won: 1, lost: 0 },
    staleDays:    { lead: 30, contacted: 14, walkthrough: 10, proposal: 7, negotiating: 7 }
  };

  // 2027 goals from /workspace/diamond-sales/targets/2027-sales-targets.md
  // (approved by the owner). Per-person shares default to 50/50 until the
  // owner sets them on the Goals screen.
  function default2027Goals() {
    var rows = [
      // mrr, contracts, maintProposals, maintWalks, installSigned, installProposals, installWalks, emails, dropoffs
      [10000, 2.5, 10, 13, 100000, 29, 32, 188, 62],
      [12000, 3.0, 12, 15, 120000, 35, 39, 225, 75],
      [14000, 3.5, 14, 18, 140000, 40, 45, 262, 88],
      [12000, 3.0, 12, 15, 140000, 40, 45, 225, 75],
      [10000, 2.5, 10, 13, 130000, 38, 42, 188, 62],
      [8000,  2.0,  8, 10, 110000, 32, 35, 150, 50],
      [6000,  1.5,  6,  8, 100000, 29, 32, 112, 38],
      [6000,  1.5,  6,  8, 100000, 29, 32, 112, 38],
      [10000, 2.5, 10, 13, 120000, 35, 39, 188, 62],
      [14000, 3.5, 14, 18, 150000, 43, 48, 262, 88],
      [18000, 4.5, 18, 23, 160000, 46, 51, 338, 112],
      [20000, 5.0, 20, 25, 130000, 38, 42, 375, 125]
    ];
    return {
      id: '2027',
      year: 2027,
      source: '2027-sales-targets.md (owner approved)',
      annualRevenueGoal: 3000000,
      newMrrGoal: 140000,
      installGoal: 1500000,
      baseMaintMonthly: 71000,
      months: rows.map(function (r, i) {
        return { month: i + 1, newMrr: r[0], contracts: r[1], maintProposals: r[2], maintWalks: r[3],
          installSigned: r[4], installProposals: r[5], installWalks: r[6], emails: r[7], dropoffs: r[8] };
      }),
      shares: { dustin: 0.5, ae: 0.5 },
      sharesConfirmed: false,
      stageWeights: clone(DEFAULT_SETTINGS.stageWeights),
      staleDays: clone(DEFAULT_SETTINGS.staleDays)
    };
  }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function isoDay(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseDay(s) {
    if (!s || typeof s !== 'string') return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3]);
  }
  function daysBetween(a, b) { // b - a in whole days
    var da = parseDay(a), db = parseDay(b);
    if (!da || !db) return null;
    return Math.round((db - da) / 86400000);
  }
  function addDays(iso, n) { var d = parseDay(iso); d.setDate(d.getDate() + n); return isoDay(d); }
  // Monday-start week
  function weekStart(iso) {
    var d = parseDay(iso); var dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow); return isoDay(d);
  }

  function ownerOf(id) { return id === 'ae' ? 'ae' : 'dustin'; }
  function creditOf(deal) {
    if (!deal) return 'dustin';
    if (deal.creditedTo === 'ae' || deal.creditedTo === 'dustin') return deal.creditedTo;
    return ownerOf(deal.owner);
  }
  function stageIndex(id) { for (var i = 0; i < STAGES.length; i++) if (STAGES[i].id === id) return i; return -1; }
  function stageLabel(id) { var i = stageIndex(id); return i < 0 ? id : STAGES[i].label; }
  function ownerLabel(id) { for (var i = 0; i < OWNERS.length; i++) if (OWNERS[i].id === id) return OWNERS[i].label; return id || 'Unassigned'; }
  function activityLabel(id) { for (var i = 0; i < ACTIVITY_TYPES.length; i++) if (ACTIVITY_TYPES[i].id === id) return ACTIVITY_TYPES[i].label; return id; }
  function isOpen(deal) { return !!deal && OPEN_STAGES.indexOf(deal.stage) >= 0; }
  function hasPositiveValue(deal) { return dealValue(deal) > 0; }
  // Prospects: outreach with no reply yet. Current customers are not prospects.
  function isProspect(deal) {
    return !!deal && !deal.currentCustomer && PROSPECT_STAGES.indexOf(deal.stage) >= 0;
  }
  // Pipeline board: interested and later. Lead and contacted stay off it.
  function inPipeline(deal) {
    return !!deal && !deal.currentCustomer && PIPELINE_STAGES.indexOf(deal.stage) >= 0;
  }
  // Deals list: quoted work only (proposal or negotiating), plus won or lost
  // quotes that have a dollar value. No current customers, no blank values.
  function inDealsList(deal) {
    return !!deal && !deal.currentCustomer && hasPositiveValue(deal) && DEAL_STAGES.indexOf(deal.stage) >= 0;
  }

  // Value of a deal in dollars. Maintenance is monthly; annualized x12 for
  // pipeline totals. Install is one-time.
  function dealValue(deal) {
    if (deal.type === 'install') return num(deal.installValue);
    return num(deal.monthlyValue) * 12;
  }

  function newId(prefix) {
    var s = '';
    var chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    for (var i = 0; i < 12; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return (prefix || 'd') + '_' + Date.now().toString(36) + s.slice(0, 6);
  }

  function normalizeDeal(d) {
    d = d || {};
    var out = {
      id: d.id || newId('deal'),
      name: String(d.name || '').trim(),
      propertyType: d.propertyType || '',
      city: d.city || '',
      address: d.address || '',
      units: d.units || '',
      mgmtCompany: d.mgmtCompany || '',
      contacts: Array.isArray(d.contacts) ? d.contacts.map(function (c) {
        return { name: c.name || '', role: c.role === 'board' ? 'board' : (c.role === 'other' ? 'other' : 'management'),
          title: c.title || '', email: c.email || '', phone: c.phone || '' };
      }) : [],
      currentLandscaper: d.currentLandscaper || '',
      type: d.type === 'install' ? 'install' : 'maintenance',
      monthlyValue: d.monthlyValue == null || d.monthlyValue === '' ? null : num(d.monthlyValue),
      installValue: d.installValue == null || d.installValue === '' ? null : num(d.installValue),
      owner: ownerOf(d.owner),
      // Credit stays with whoever started the deal. An empty value is filled
      // once, from the owner at create. A later owner change does not move it.
      creditedTo: d.creditedTo === 'ae' || d.creditedTo === 'dustin' ? d.creditedTo : ownerOf(d.owner),
      stage: stageIndex(d.stage) >= 0 ? d.stage : 'lead',
      nextFollowUp: d.nextFollowUp || '',
      source: d.source || '',
      rank: d.rank || '',
      contractRenewal: d.contractRenewal || '',
      notes: d.notes || '',
      lostReason: d.lostReason || '',
      lostFromStage: d.lostFromStage || '',
      currentCustomer: !!d.currentCustomer,
      stageChangedAt: d.stageChangedAt || '',
      lastActivityAt: d.lastActivityAt || '',
      wonAt: d.wonAt || '',
      lostAt: d.lostAt || '',
      createdAt: d.createdAt || '',
      updatedAt: d.updatedAt || ''
    };
    return out;
  }

  // Moving a deal to a stage stamps the dates the reports use.
  function moveStage(deal, stage, today) {
    var d = clone(deal);
    if (d.stage === stage) return d;
    d.stage = stage;
    d.stageChangedAt = today;
    if (stage === 'won') { d.wonAt = today; d.lostAt = ''; d.nextFollowUp = ''; }
    else if (stage === 'lost') { d.lostFromStage = deal.stage; d.lostAt = today; d.wonAt = ''; d.nextFollowUp = ''; }
    else { d.wonAt = ''; d.lostAt = ''; }
    return d;
  }

  // Last activity date per deal from the activity list (newer wins over
  // the stored stamp).
  function lastActivityMap(activities) {
    var m = {};
    (activities || []).forEach(function (a) {
      if (!a || !a.dealId || !a.date) return;
      if (!m[a.dealId] || a.date > m[a.dealId]) m[a.dealId] = a.date;
    });
    return m;
  }

  function filterByOwner(list, owner) {
    if (!owner || owner === 'all') return list || [];
    return (list || []).filter(function (x) { return x.owner === owner; });
  }
  function filterByCredit(list, owner) {
    if (!owner || owner === 'all') return list || [];
    return (list || []).filter(function (x) { return creditOf(x) === owner; });
  }

  // Follow-up queue: open deals whose next follow-up is due within
  // 'horizon' days (overdue first), plus open deals with no date set.
  function followUpQueue(deals, today, horizon) {
    horizon = horizon == null ? 7 : horizon;
    var due = [], noDate = [];
    (deals || []).forEach(function (d) {
      if (!isOpen(d)) return;
      if (!d.nextFollowUp) { noDate.push(d); return; }
      var diff = daysBetween(today, d.nextFollowUp);
      if (diff == null) { noDate.push(d); return; }
      if (diff <= horizon) due.push({ deal: d, daysUntil: diff, overdue: diff < 0, today: diff === 0 });
    });
    due.sort(function (a, b) { return a.daysUntil - b.daysUntil || a.deal.name.localeCompare(b.deal.name); });
    noDate.sort(function (a, b) { return a.name.localeCompare(b.name); });
    return { due: due, noDate: noDate };
  }

  // Stale: open deal with no activity (or stage move) for longer than the
  // stage's limit.
  function staleDeals(deals, activities, today, staleDays) {
    staleDays = staleDays || DEFAULT_SETTINGS.staleDays;
    var last = lastActivityMap(activities);
    var out = [];
    (deals || []).forEach(function (d) {
      if (!isOpen(d)) return;
      var ref = [last[d.id], d.lastActivityAt, d.stageChangedAt, (d.createdAt || '').slice(0, 10)]
        .filter(Boolean).sort().pop();
      if (!ref) return;
      var idle = daysBetween(ref.slice(0, 10), today);
      var limit = num(staleDays[d.stage]) || 14;
      if (idle != null && idle > limit) out.push({ deal: d, idleDays: idle, limit: limit, since: ref.slice(0, 10) });
    });
    out.sort(function (a, b) { return (b.idleDays - b.limit) - (a.idleDays - a.limit); });
    return out;
  }

  function weightedPipeline(deals, weights) {
    weights = weights || DEFAULT_SETTINGS.stageWeights;
    var byStage = {};
    var total = 0, weighted = 0, mrrOpen = 0, mrrWeighted = 0, installOpen = 0, installWeighted = 0;
    OPEN_STAGES.forEach(function (s) { byStage[s] = { count: 0, value: 0, weighted: 0 }; });
    (deals || []).forEach(function (d) {
      if (!isOpen(d)) return;
      var w = weights[d.stage] == null ? 0 : num(weights[d.stage]);
      var v = dealValue(d);
      byStage[d.stage].count++;
      byStage[d.stage].value += v;
      byStage[d.stage].weighted += v * w;
      total += v; weighted += v * w;
      if (d.type === 'install') { installOpen += v; installWeighted += v * w; }
      else { mrrOpen += num(d.monthlyValue); mrrWeighted += num(d.monthlyValue) * w; }
    });
    return { byStage: byStage, total: total, weighted: weighted, mrrOpen: mrrOpen, mrrWeighted: mrrWeighted,
      installOpen: installOpen, installWeighted: installWeighted };
  }

  // Funnel: how many deals reached each stage. A deal counts for every
  // stage up to its current one. Lost deals count up to lostFromStage
  // (or 'lead' when unknown). Current customers staged as won are left
  // out so they do not inflate the win rate.
  function funnel(deals) {
    var reached = {};
    OPEN_STAGES.concat(['won']).forEach(function (s) { reached[s] = 0; });
    var won = 0, lost = 0;
    (deals || []).forEach(function (d) {
      if (d.currentCustomer) return;
      var top;
      if (d.stage === 'lost') { lost++; top = stageIndex(d.lostFromStage || 'lead'); }
      else { top = stageIndex(d.stage); if (d.stage === 'won') won++; }
      for (var i = 0; i <= top && i < 6; i++) {
        var sid = STAGES[i].id;
        if (reached[sid] != null) reached[sid]++;
      }
    });
    var steps = OPEN_STAGES.concat(['won']).map(function (s, i, arr) {
      var prev = i === 0 ? null : reached[arr[i - 1]];
      return { stage: s, label: stageLabel(s), count: reached[s], conv: prev ? reached[s] / prev : null };
    });
    var closed = won + lost;
    return { steps: steps, won: won, lost: lost, winRate: closed ? won / closed : null };
  }

  function monthGoal(goals, year, month) {
    if (!goals || num(goals.year) !== year || !Array.isArray(goals.months)) return null;
    for (var i = 0; i < goals.months.length; i++) if (num(goals.months[i].month) === month) return goals.months[i];
    return null;
  }

  // Goal row for a date. Before the goal year starts, uses January of the
  // goal year and says so (preview: true).
  function goalForDate(goals, iso) {
    var d = parseDay(iso);
    if (!goals || !d) return null;
    var row = monthGoal(goals, d.getFullYear(), d.getMonth() + 1);
    if (row) return { row: row, preview: false, year: d.getFullYear(), month: d.getMonth() + 1 };
    if (d.getFullYear() < num(goals.year)) return { row: monthGoal(goals, num(goals.year), 1), preview: true, year: num(goals.year), month: 1 };
    return null;
  }

  function daysInMonth(y, m) { return new Date(y, m, 0).getDate(); }

  // Activity targets map: activity type -> monthly target key(s).
  // emails target is "emails + follow-ups", so calls count toward it too.
  function monthlyActivityTargets(row) {
    if (!row) return null;
    return {
      email: num(row.emails),
      dropoff: num(row.dropoffs),
      walkthrough: num(row.maintWalks) + num(row.installWalks),
      proposal: num(row.maintProposals) + num(row.installProposals)
    };
  }

  // Weekly target = monthly target x 7 / days in that month.
  function weeklyActivityTargets(goals, today, share) {
    var g = goalForDate(goals, today);
    if (!g || !g.row) return null;
    var monthly = monthlyActivityTargets(g.row);
    var f = 7 / daysInMonth(g.year, g.month) * (share == null ? 1 : share);
    var out = {};
    Object.keys(monthly).forEach(function (k) { out[k] = Math.round(monthly[k] * f * 10) / 10; });
    return { targets: out, preview: g.preview, year: g.year, month: g.month };
  }

  function countActivities(activities, from, to, owner) {
    var c = { email: 0, reply: 0, call: 0, dropoff: 0, walkthrough: 0, proposal: 0, total: 0 };
    (activities || []).forEach(function (a) {
      if (!a || !a.date) return;
      var day = a.date.slice(0, 10);
      if (day < from || day > to) return;
      if (owner && owner !== 'all' && a.owner !== owner) return;
      if (c[a.type] != null) c[a.type]++;
      c.total++;
    });
    return c;
  }

  // Signed results in a date window from won deals (wonAt).
  function signedBetween(deals, from, to, owner) {
    var r = { newMrr: 0, install: 0, contracts: 0, deals: [] };
    (deals || []).forEach(function (d) {
      if (d.stage !== 'won' || !d.wonAt || d.currentCustomer) return;
      if (d.wonAt < from || d.wonAt > to) return;
      if (owner && owner !== 'all' && creditOf(d) !== owner) return;
      if (d.type === 'install') r.install += num(d.installValue);
      else { r.newMrr += num(d.monthlyValue); r.contracts++; }
      r.deals.push(d);
    });
    return r;
  }

  // Year view: revenue goal vs actual, same method as the targets file:
  // base maintenance x12 + new MRR x months left after the signing month
  // + installs signed.
  function yearProgress(goals, deals, today, owner) {
    if (!goals) return null;
    var year = num(goals.year);
    var from = year + '-01-01', to = year + '-12-31';
    var signed = signedBetween(deals, from, to, owner);
    var inYearMaint = 0;
    signed.deals.forEach(function (d) {
      if (d.type === 'install') return;
      var m = parseDay(d.wonAt).getMonth() + 1; // service starts the month after signing
      inYearMaint += num(d.monthlyValue) * Math.max(0, 12 - m);
    });
    var share = (!owner || owner === 'all') ? 1 : num((goals.shares || {})[owner]);
    var base = (!owner || owner === 'all') ? num(goals.baseMaintMonthly) * 12 : 0;
    var d = parseDay(today);
    var monthsDone = d.getFullYear() < year ? 0 : (d.getFullYear() > year ? 12 : d.getMonth() + 1);
    var mrrToDate = 0, installToDate = 0;
    (goals.months || []).forEach(function (m) {
      if (num(m.month) <= monthsDone) { mrrToDate += num(m.newMrr); installToDate += num(m.installSigned); }
    });
    return {
      year: year,
      share: share,
      newMrrGoal: num(goals.newMrrGoal) * share,
      newMrrSigned: signed.newMrr,
      newMrrPlanToDate: mrrToDate * share,
      installGoal: num(goals.installGoal) * share,
      installSigned: signed.install,
      installPlanToDate: installToDate * share,
      revenueGoal: (!owner || owner === 'all') ? num(goals.annualRevenueGoal) : null,
      revenueBooked: base + inYearMaint + signed.install,
      baseMaint: base,
      inYearMaint: inYearMaint,
      contracts: signed.contracts
    };
  }

  // Leaderboard for a window: each owner's activity counts, signed
  // results and open weighted pipeline. Score is activity points plus
  // signed value per $1k (shown with its formula in the UI).
  var POINTS = { email: 1, reply: 1, call: 1, dropoff: 2, walkthrough: 5, proposal: 8 };
  function leaderboard(deals, activities, from, to, weights) {
    return OWNERS.map(function (o) {
      var c = countActivities(activities, from, to, o.id);
      var s = signedBetween(deals, from, to, o.id);
      var p = weightedPipeline(filterByCredit(deals, o.id), weights);
      var pts = 0;
      Object.keys(POINTS).forEach(function (k) { pts += c[k] * POINTS[k]; });
      return { owner: o.id, label: o.label, activities: c, signed: s, pipeline: p, points: pts };
    }).sort(function (a, b) { return b.points - a.points; });
  }

  // Renewal calendar: deals with a contractRenewal date in the next
  // 'months' months, grouped by YYYY-MM.
  function renewalCalendar(deals, today, months) {
    months = months || 12;
    var start = today.slice(0, 7);
    var d = parseDay(today); d.setDate(1); d.setMonth(d.getMonth() + months);
    var end = isoDay(d).slice(0, 7);
    var groups = {};
    var overdue = [];
    (deals || []).forEach(function (x) {
      if (!x.contractRenewal || x.stage === 'lost') return;
      var ym = x.contractRenewal.slice(0, 7);
      if (ym < start) { overdue.push(x); return; }
      if (ym >= end) return;
      (groups[ym] = groups[ym] || []).push(x);
    });
    var keys = [];
    var c = parseDay(today); c.setDate(1);
    for (var i = 0; i < months; i++) { keys.push(isoDay(c).slice(0, 7)); c.setMonth(c.getMonth() + 1); }
    return {
      months: keys.map(function (k) {
        return { ym: k, deals: (groups[k] || []).sort(function (a, b) { return a.contractRenewal.localeCompare(b.contractRenewal); }) };
      }),
      past: overdue
    };
  }

  // Validation used by the form before a write (rules check shape too).
  function validateDeal(d) {
    var errs = [];
    if (!d.name || d.name.length < 2) errs.push('Company or community name is required.');
    if (d.name && d.name.length > 160) errs.push('Name is too long.');
    if (d.monthlyValue != null && (d.monthlyValue < 0 || d.monthlyValue > 1000000)) errs.push('Monthly value looks wrong.');
    if (d.installValue != null && (d.installValue < 0 || d.installValue > 10000000)) errs.push('Install value looks wrong.');
    if (d.nextFollowUp && !parseDay(d.nextFollowUp)) errs.push('Follow-up date is not a date.');
    if (d.contacts && d.contacts.length > 30) errs.push('Too many contacts (30 max).');
    return errs;
  }

  function money(n, opts) {
    n = num(n);
    var abs = Math.abs(n);
    if (opts && opts.short) {
      if (abs >= 1000000) return '$' + (n / 1000000).toFixed(abs >= 10000000 ? 0 : 2).replace(/\.?0+$/, '') + 'M';
      if (abs >= 1000) return '$' + (n / 1000).toFixed(abs >= 100000 ? 0 : 1).replace(/\.0$/, '') + 'k';
    }
    return '$' + Math.round(n).toLocaleString('en-US');
  }

  var api = {
    STAGES: STAGES, OPEN_STAGES: OPEN_STAGES, PIPELINE_STAGES: PIPELINE_STAGES,
    DEAL_STAGES: DEAL_STAGES, PROSPECT_STAGES: PROSPECT_STAGES,
    ACTIVITY_TYPES: ACTIVITY_TYPES, OWNERS: OWNERS,
    DEAL_TYPES: DEAL_TYPES, DEFAULT_SETTINGS: DEFAULT_SETTINGS, POINTS: POINTS,
    default2027Goals: default2027Goals, normalizeDeal: normalizeDeal, moveStage: moveStage,
    stageIndex: stageIndex, stageLabel: stageLabel, ownerLabel: ownerLabel, activityLabel: activityLabel,
    creditOf: creditOf, filterByCredit: filterByCredit,
    isOpen: isOpen, hasPositiveValue: hasPositiveValue, isProspect: isProspect,
    inPipeline: inPipeline, inDealsList: inDealsList,
    dealValue: dealValue, newId: newId, lastActivityMap: lastActivityMap,
    filterByOwner: filterByOwner, followUpQueue: followUpQueue, staleDeals: staleDeals,
    weightedPipeline: weightedPipeline, funnel: funnel, goalForDate: goalForDate, monthGoal: monthGoal,
    monthlyActivityTargets: monthlyActivityTargets, weeklyActivityTargets: weeklyActivityTargets,
    countActivities: countActivities, signedBetween: signedBetween, yearProgress: yearProgress,
    leaderboard: leaderboard, renewalCalendar: renewalCalendar, validateDeal: validateDeal,
    money: money, isoDay: isoDay, parseDay: parseDay, addDays: addDays, weekStart: weekStart,
    daysBetween: daysBetween, clone: clone
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SalesModel = api;
})(typeof window !== 'undefined' ? window : this);
