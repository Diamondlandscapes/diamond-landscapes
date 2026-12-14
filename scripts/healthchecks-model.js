// Plant Health Checks — pure planning helpers. No Firebase, no DOM.
// After an install project is complete, the manager turns on health checks.
// The app plans 6 follow-up checks (months 1, 2, 3, 6, 9 and 12 after the
// install). Each check rides on the property's NORMAL route visit in the
// week it is due. It is never a separate trip. A property with no regular
// service day gets "needs a day" for the manager instead of a guess.
//
// Each check is a work-order-shaped record (assignedTo "__team__") with one
// item per address or section of the install. The crew must add a photo,
// then tap Looks good or Flag issue (dead, stressed, missing, irrigation,
// other) with a note. A flag becomes a normal row in /flags (the app's
// existing alert), with the photo, so the manager sees it on the dashboard.
//
// Records are kept. Twelve months after the install the schedule ends and
// the checks drop out of active views. Nothing is deleted.
//
// Loaded by index.html as a classic script (window.HealthChecks) and by
// tests via require.
(function (root) {
  var TEAM = '__team__';
  var CADENCE = [1, 2, 3, 6, 9, 12];
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var ISSUE_TYPES = ['dead', 'stressed', 'missing', 'irrigation', 'other'];
  var ISSUE_LABELS = {
    dead: 'Dead plant',
    stressed: 'Stressed plant',
    missing: 'Missing plant',
    irrigation: 'Irrigation',
    other: 'Other'
  };
  var ISSUE_LABELS_ES = {
    dead: 'Planta muerta',
    stressed: 'Planta estresada',
    missing: 'Falta una planta',
    irrigation: 'Riego',
    other: 'Otro'
  };
  var MAX_PHOTOS = 4;
  var LOOKBACK_DAYS = 56;   // 8 weeks of route history
  var GRACE_DAYS = 21;      // keep the 12-month check visible this long after its day

  function hasMoney(text) {
    var s = String(text == null ? '' : text);
    if (/[$€£]/.test(s)) return true;
    if (/\d+\.\d{2}/.test(s)) return true;
    if (/\b(invoice|estimate|quote)\b[^a-z0-9]{0,12}\d/i.test(s)) return true;
    if (/\b\d+\s*(dollars|usd)\b/i.test(s)) return true;
    return false;
  }

  function cleanText(value, max) {
    return String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, max);
  }

  function safeText(value, max) {
    var s = cleanText(value, max);
    return hasMoney(s) ? '' : s;
  }

  function newId(prefix) {
    var a = Math.random().toString(36).slice(2, 10);
    var b = Date.now().toString(36).slice(-6);
    return prefix + '_' + (a + b).replace(/[^a-z0-9]/g, '').slice(0, 16);
  }

  // ── Dates (ISO YYYY-MM-DD, calendar math in UTC so no DST drift) ──
  function validDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return false;
    var p = iso.split('-');
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    return d.getUTCFullYear() === +p[0] && d.getUTCMonth() === +p[1] - 1 && d.getUTCDate() === +p[2];
  }

  function toDate(iso) {
    var p = String(iso).split('-');
    return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
  }

  function toIso(d) {
    var m = d.getUTCMonth() + 1;
    var day = d.getUTCDate();
    return d.getUTCFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }

  function addDays(iso, n) {
    var d = toDate(iso);
    d.setUTCDate(d.getUTCDate() + n);
    return toIso(d);
  }

  function addMonths(iso, months) {
    var p = String(iso).split('-');
    var y = +p[0], m = +p[1] - 1 + months, day = +p[2];
    y += Math.floor(m / 12);
    m = ((m % 12) + 12) % 12;
    var last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return toIso(new Date(Date.UTC(y, m, Math.min(day, last))));
  }

  function weekdayOf(iso) {
    return DAYS[toDate(iso).getUTCDay()];
  }

  // Monday of the Monday–Sunday week that holds iso.
  function weekStart(iso) {
    var d = toDate(iso);
    var dow = d.getUTCDay();
    var back = dow === 0 ? 6 : dow - 1;
    return addDays(iso, -back);
  }

  function daysBetween(a, b) {
    return Math.round((toDate(b) - toDate(a)) / 86400000);
  }

  function routeHasProp(route, propId) {
    return !!(route && Array.isArray(route.stops) && route.stops.some(function (s) { return s && s.propId === propId; }));
  }

  // ── Which days is this property normally serviced? ──
  // 1. A manager override on the plan wins.
  // 2. The property's own serviceDays, when set.
  // 3. Route history: dated routes in the last 8 weeks (and the next two)
  //    that hold this property. A weekday counts as regular when it shows up
  //    in at least half of the weeks with a visit, and in 2+ weeks. A one-off
  //    Saturday makeup day does not count.
  // Returns { days: ['Wednesday','Thursday'], source, weeks, lastVisit, every }.
  function serviceDaysFor(input) {
    var prop = input.property || null;
    var propId = input.propertyId || (prop && prop.id) || '';
    var routes = input.routes || [];
    var today = input.today;
    var override = input.override || '';
    var freq = String(prop && prop.frequency || '');
    var every = freq === 'Bi-Weekly' ? 2 : 1;
    var lastVisit = '';
    routes.forEach(function (r) {
      if (!r || !validDate(r.date) || r.date > today) return;
      if (routeHasProp(r, propId) && r.date > lastVisit) lastVisit = r.date;
    });
    if (override && DAYS.indexOf(override) > 0) {
      return { days: [override], source: 'manager', weeks: 0, lastVisit: lastVisit, every: every };
    }
    var own = (prop && Array.isArray(prop.serviceDays)) ? prop.serviceDays.filter(function (d) { return DAYS.indexOf(d) > 0; }) : [];
    if (own.length) return { days: sortDays(own), source: 'property', weeks: 0, lastVisit: lastVisit, every: every };
    var from = addDays(today, -LOOKBACK_DAYS);
    var to = addDays(today, 13);
    var weeksByDay = {};
    var weeks = {};
    routes.forEach(function (r) {
      if (!r || !validDate(r.date) || r.date < from || r.date > to) return;
      if (!routeHasProp(r, propId)) return;
      var wk = weekStart(r.date);
      weeks[wk] = 1;
      var day = weekdayOf(r.date);
      weeksByDay[day] = weeksByDay[day] || {};
      weeksByDay[day][wk] = 1;
    });
    var nWeeks = Object.keys(weeks).length;
    var need = Math.max(2, Math.ceil(nWeeks / 2));
    var days = Object.keys(weeksByDay).filter(function (day) {
      return day !== 'Sunday' && Object.keys(weeksByDay[day]).length >= need;
    });
    if (!days.length) return { days: [], source: 'none', weeks: nWeeks, lastVisit: lastVisit, every: every };
    if (nWeeks && every === 1) {
      // Routed in about half the weeks or fewer: every other week.
      var span = Math.max(1, Math.round(daysBetween(weekStart(from), weekStart(to)) / 7) + 1);
      var activeSpan = Math.min(span, Math.round(daysBetween(weekStart(Object.keys(weeks).sort()[0]), weekStart(to)) / 7) + 1);
      if (nWeeks >= 2 && nWeeks <= Math.ceil(activeSpan / 2) && activeSpan >= 4) every = 2;
    }
    return { days: sortDays(days), source: 'routes', weeks: nWeeks, lastVisit: lastVisit, every: every };
  }

  function sortDays(list) {
    var seen = {};
    return list.filter(function (d) { if (seen[d]) return false; seen[d] = 1; return true; })
      .sort(function (a, b) { return DAYS.indexOf(a) - DAYS.indexOf(b); });
  }

  // First predicted regular visit in the due week. Bi-weekly properties
  // may fall in the following week; that is still their normal visit.
  // Returns '' when there is no regular day (the manager picks one).
  function predictVisit(dueIso, sched, preferDay) {
    if (!sched || !sched.days || !sched.days.length) return '';
    var start = weekStart(dueIso);
    var days = sched.days.slice();
    if (preferDay && days.indexOf(preferDay) >= 0) days = [preferDay].concat(days.filter(function (d) { return d !== preferDay; }));
    var horizon = sched.every === 2 ? 14 : 7;
    for (var pass = 0; pass < days.length; pass++) {
      for (var i = 0; i < horizon; i++) {
        var d = addDays(start, i);
        if (weekdayOf(d) !== days[pass]) continue;
        if (sched.every === 2 && sched.lastVisit) {
          var gap = daysBetween(weekStart(sched.lastVisit), weekStart(d));
          if (((gap / 7) % 2 + 2) % 2 !== 0) continue;
        }
        return d;
      }
    }
    return '';
  }

  // Next normal visit strictly after a day (for a fix work order).
  function nextVisitAfter(sched, dayIso) {
    for (var w = 0; w < 5; w++) {
      var d = predictVisit(addDays(weekStart(dayIso), 7 * w), sched, '');
      if (d && d > dayIso) return d;
    }
    return '';
  }

  // ── Groups of an install project: one health item per home / section ──
  function stopsOf(sections) {
    var byKey = {};
    var order = [];
    (sections || []).forEach(function (s) {
      if (!s) return;
      var key = s.stopKey || s.id;
      if (!byKey[key]) {
        byKey[key] = { key: key, label: s.stopLabel || s.name || 'Home', unitId: s.unitId || '', stopSort: s.stopSort || 0, sectionIds: [], names: [], done: '' };
        order.push(key);
      }
      var g = byKey[key];
      g.sectionIds.push(s.id);
      if (s.name) g.names.push(s.name);
      if (s.completedAt && s.completedAt > g.done) g.done = s.completedAt;
    });
    return order.map(function (k) { return byKey[k]; }).sort(function (a, b) { return a.stopSort - b.stopSort; });
  }

  // An install counts as complete when every section is complete.
  function installComplete(sections) {
    var list = (sections || []).filter(Boolean);
    return list.length > 0 && list.every(function (s) { return s.status === 'complete'; });
  }

  // Looks like an install (plants, sod, trees). Health checks default ON.
  function looksLikeInstall(project) {
    var s = String((project && project.name) || '') + ' ' + String((project && project.description) || '');
    return /\b(install|installs|installation|installed|planting|plantings|plant|plants|sod|annuals|instalaci)/i.test(s);
  }

  // Default start date: the install's job date. A long install that ran
  // past its date still counts from the job date, which is how the owner
  // talks about it ("the 12/12 install").
  function defaultBaseDate(project, sections) {
    if (project && validDate(project.date)) return project.date;
    var last = '';
    (sections || []).forEach(function (s) { if (s && s.completedAt && s.completedAt > last) last = s.completedAt; });
    return last ? last.slice(0, 10) : '';
  }

  function checkName(project, seq, months) {
    var base = safeText(project && project.name, 80) || 'Install';
    return { en: 'Plant health check ' + seq + ' of ' + CADENCE.length + ' · ' + months + ' mo · ' + base,
      es: 'Revisión de plantas ' + seq + ' de ' + CADENCE.length + ' · ' + months + (months === 1 ? ' mes' : ' meses') + ' · ' + (safeText(project && project.nameEs, 80) || base) };
  }

  // Build the plan, the 6 checks, and one item per home for each check.
  // input: { project, sections, property, routes, today, baseDate,
  //          serviceDay (optional override), createdBy, now }
  function plan(input) {
    var project = input.project;
    if (!project || !/^prj_[a-z0-9]{8,22}$/.test(project.id || '')) return { ok: false, error: 'Pick an install project.' };
    var sections = (input.sections || []).filter(function (s) { return s && s.projectId === project.id; });
    if (!installComplete(sections) && !input.allowOpen) return { ok: false, error: 'Finish the install first. Every home or section has to be done.' };
    var base = input.baseDate || defaultBaseDate(project, sections);
    if (!validDate(base)) return { ok: false, error: 'Set the install date.' };
    var today = input.today;
    if (!validDate(today)) return { ok: false, error: 'Bad today date.' };
    var stops = stopsOf(sections);
    if (!stops.length) return { ok: false, error: 'The install has no homes or sections.' };
    if (stops.length > 80) return { ok: false, error: 'An install can track up to 80 addresses.' };
    var now = input.now || new Date().toISOString();
    var by = safeText(input.createdBy, 80) || 'Manager';
    var propertyId = project.propertyId || '';
    var sched = serviceDaysFor({ property: input.property, propertyId: propertyId, routes: input.routes, today: today, override: input.serviceDay });
    var preferDay = input.serviceDay || '';
    var checks = [];
    var items = [];
    CADENCE.forEach(function (months, idx) {
      var due = addMonths(base, months);
      var day = predictVisit(due, sched, preferDay);
      var id = 'hc_' + project.id.slice(4, 14) + 'm' + (months < 10 ? '0' : '') + months;
      var nm = checkName(project, idx + 1, months);
      var check = {
        id: id,
        type: 'plant_health',
        projectId: project.id,
        propertyId: propertyId,
        propertyName: safeText(project.propertyName, 200),
        addressLabel: safeText(project.addressLabel, 300),
        name: nm.en,
        nameEs: nm.es,
        seq: idx + 1,
        months: months,
        baseDate: base,
        dueDate: due,
        weekStart: weekStart(due),
        scheduledDate: day,
        dayStatus: day ? 'scheduled' : 'needs_day',
        serviceDay: day ? weekdayOf(day) : '',
        daySource: sched.source,
        assignedTo: TEAM,
        itemCount: stops.length,
        status: 'open',
        createdAt: now,
        createdBy: by
      };
      checks.push(check);
      stops.forEach(function (g, i) {
        items.push({
          id: id + '_' + (i < 10 ? '0' : '') + i,
          checkId: id,
          projectId: project.id,
          propertyId: propertyId,
          sectionId: g.sectionIds[0],
          stopKey: safeText(g.key, 80) || ('stop-' + i),
          stopLabel: safeText(g.label, 300) || 'Home',
          unitId: safeText(g.unitId, 160),
          sort: i,
          scheduledDate: day,
          result: '',
          issueType: '',
          note: '',
          photos: [],
          checkedAt: '',
          checkedBy: '',
          flagId: '',
          fixWorkOrderId: ''
        });
      });
    });
    var last = checks[checks.length - 1];
    var planDoc = {
      id: project.id,
      projectId: project.id,
      propertyId: propertyId,
      enabled: true,
      baseDate: base,
      cadence: CADENCE.slice(),
      serviceDay: preferDay,
      daySource: sched.source,
      serviceDays: sched.days.slice(),
      endsOn: addDays(last.scheduledDate || last.dueDate, GRACE_DAYS),
      checkIds: checks.map(function (c) { return c.id; }),
      createdAt: now,
      createdBy: by,
      updatedAt: now
    };
    return { ok: true, plan: planDoc, checks: checks, items: items, schedule: sched };
  }

  // ── Where does the check actually land once routes are built? ──
  // routes = dated route docs. When any route exists in the check's week,
  // the real route wins: the first route that week holding the property
  // (preferring the planned weekday). If the week is built and the
  // property is on none of them, the check rolls to the next week the
  // property is routed (still a normal visit) and says so.
  function landing(check, routes) {
    var planned = check.scheduledDate || '';
    var ws = check.weekStart || (check.dueDate ? weekStart(check.dueDate) : '');
    if (!ws) return { date: planned, state: planned ? 'planned' : 'needs_day', routeId: '' };
    var built = false;
    var hits = [];
    (routes || []).forEach(function (r) {
      if (!r || !validDate(r.date)) return;
      if (r.date < ws || r.date > addDays(ws, 13)) return;
      if (r.date <= addDays(ws, 6)) built = true;
      if (routeHasProp(r, check.propertyId)) hits.push(r);
    });
    hits.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return String(a.id || '').localeCompare(String(b.id || ''));
    });
    var inWeek = hits.filter(function (r) { return r.date <= addDays(ws, 6); });
    if (inWeek.length) {
      var pref = inWeek.filter(function (r) { return check.serviceDay && weekdayOf(r.date) === check.serviceDay; })[0] || inWeek[0];
      return { date: pref.date, state: 'on_route', routeId: pref.id || '', routeName: pref.name || '' };
    }
    if (built) {
      if (hits.length) return { date: hits[0].date, state: 'rolled', routeId: hits[0].id || '', routeName: hits[0].name || '' };
      return { date: planned, state: 'not_on_route', routeId: '' };
    }
    if (!planned) return { date: '', state: 'needs_day', routeId: '' };
    return { date: planned, state: 'planned', routeId: '' };
  }

  // ── Items and check status ──
  function itemsFor(checkId, items) {
    return (items || []).filter(function (i) { return i && i.checkId === checkId; })
      .sort(function (a, b) { return (a.sort || 0) - (b.sort || 0); });
  }

  function summarize(check, items) {
    var list = itemsFor(check.id, items);
    var ok = 0, flag = 0;
    list.forEach(function (i) { if (i.result === 'ok') ok++; else if (i.result === 'flag') flag++; });
    return { total: list.length, ok: ok, flagged: flag, done: ok + flag, complete: list.length > 0 && ok + flag === list.length };
  }

  // due | upcoming | today | overdue | in_progress | done | flagged | needs_day | not_on_route
  function checkState(check, items, routes, today) {
    var s = summarize(check, items);
    var land = landing(check, routes);
    if (s.complete) return { state: s.flagged ? 'flagged' : 'done', date: land.date, landing: land, summary: s };
    if (land.state === 'needs_day') return { state: 'needs_day', date: '', landing: land, summary: s };
    if (land.state === 'not_on_route') return { state: 'not_on_route', date: land.date, landing: land, summary: s };
    if (s.done > 0) return { state: land.date && land.date < today ? 'overdue' : 'in_progress', date: land.date, landing: land, summary: s };
    if (land.date === today) return { state: 'today', date: land.date, landing: land, summary: s };
    if (land.date < today) return { state: 'overdue', date: land.date, landing: land, summary: s };
    if (land.date <= addDays(today, 7)) return { state: 'due', date: land.date, landing: land, summary: s };
    return { state: 'upcoming', date: land.date, landing: land, summary: s };
  }

  function photoOk(p) {
    return !!(p && typeof p.url === 'string' && p.url.length > 8 && typeof p.path === 'string' && p.path.length > 4);
  }

  function addPhoto(item, photo) {
    if (!photoOk(photo)) return { ok: false, error: 'Photo did not upload' };
    var list = Array.isArray(item.photos) ? item.photos.slice() : [];
    if (list.some(function (p) { return p && p.path === photo.path; })) return { ok: true, item: item, duplicate: true };
    if (list.length >= MAX_PHOTOS) return { ok: false, error: '4 photos is the limit.' };
    list.push({ url: photo.url, path: photo.path, at: String(photo.at || ''), by: cleanText(photo.by, 79) || 'Crew' });
    var next = copy(item);
    next.photos = list;
    return { ok: true, item: next };
  }

  // result: 'ok' | 'flag'. A photo is required first. A flag needs a type
  // and a note.
  function setResult(item, input) {
    var photos = Array.isArray(item.photos) ? item.photos : [];
    if (!photos.length) return { ok: false, error: 'Take a photo first.' };
    var result = input.result;
    if (result !== 'ok' && result !== 'flag') return { ok: false, error: 'Pick Looks good or Flag issue.' };
    var note = cleanText(input.note, 500);
    if (hasMoney(note)) return { ok: false, error: 'Leave prices out of the note.' };
    var type = result === 'flag' ? String(input.issueType || '') : '';
    if (result === 'flag' && ISSUE_TYPES.indexOf(type) < 0) return { ok: false, error: 'Pick what is wrong.' };
    if (result === 'flag' && !note) return { ok: false, error: 'Add a note.' };
    var next = copy(item);
    next.result = result;
    next.issueType = type;
    next.note = note;
    next.checkedAt = input.at || new Date().toISOString();
    next.checkedBy = cleanText(input.by, 79) || 'Crew';
    if (input.flagId) next.flagId = String(input.flagId);
    return { ok: true, item: next };
  }

  function copy(o) { return JSON.parse(JSON.stringify(o)); }

  // A normal /flags row (the app's existing alert). The photo is the
  // check photo. propId is the install's property, so the flag shows on
  // that property, on the dashboard flag panel, and on the crew stop.
  function flagFor(item, check, input) {
    var label = ISSUE_LABELS[item.issueType] || 'Plant issue';
    var note = '[Plant health check ' + check.seq + '/' + CADENCE.length + '] ' + (item.stopLabel || 'Home') + ' — ' + label + ': ' + (item.note || '');
    return {
      id: input.id,
      propId: check.propertyId || '',
      service: 'Plant health check',
      priority: item.issueType === 'dead' || item.issueType === 'irrigation' ? 'High' : 'Medium',
      note: cleanText(note, 600),
      photo: (item.photos && item.photos.length) ? item.photos[item.photos.length - 1].url : '',
      by: cleanText(input.by, 79) || 'Team',
      date: input.dateText || '',
      resolved: false,
      source: 'healthCheck',
      healthCheckId: check.id,
      healthItemId: item.id,
      projectId: check.projectId,
      address: item.stopLabel || ''
    };
  }

  // One tap from a flag: a General Team work order, due on the property's
  // next normal visit. Crew-visible text, so no prices.
  function fixWorkOrder(item, check, input) {
    var label = ISSUE_LABELS[item.issueType] || 'Plant issue';
    var lex = /lexington/i.test(String(check.propertyName || ''));
    var details = 'Plant health fix — ' + label + (item.note ? ': ' + item.note : '') + ' (found on health check ' + check.seq + ' of ' + CADENCE.length + ')';
    return {
      id: input.id,
      type: item.issueType === 'irrigation' ? 'irrigation' : 'landscape',
      community: lex ? 'The Lexington Club' : safeText(check.propertyName, 120),
      date: input.dateText || '',
      dateReceived: input.dateText || '',
      dateCompleted: '',
      woNumber: '',
      address: safeText(item.stopLabel, 120),
      village: safeText(input.village, 40),
      ownerName: '',
      requestType: 'Plant health fix',
      details: safeText(details, 500),
      assignedTo: TEAM,
      status: 'open',
      completedOn: '',
      completedPhoto: '',
      completedBy: '',
      dueDate: input.dueDate || '',
      createdAt: input.dateText || '',
      propertyId: check.propertyId || '',
      source: 'healthCheck',
      healthCheckId: check.id,
      healthItemId: item.id
    };
  }

  // Active until 12 months after the install plus a short grace for the
  // last check. After that it is hidden (not deleted).
  function planActive(planDoc, today) {
    if (!planDoc || planDoc.enabled === false) return false;
    return !planDoc.endsOn || today <= planDoc.endsOn;
  }

  // Photo history per address across the 12 months.
  function history(checks, items) {
    var bySeq = {};
    (checks || []).forEach(function (c) { bySeq[c.id] = c; });
    var rows = {};
    var order = [];
    (items || []).forEach(function (i) {
      var c = bySeq[i.checkId];
      if (!c) return;
      if (!rows[i.stopKey]) { rows[i.stopKey] = { stopKey: i.stopKey, stopLabel: i.stopLabel, sort: i.sort || 0, visits: [] }; order.push(i.stopKey); }
      rows[i.stopKey].visits.push({ seq: c.seq, months: c.months, result: i.result, issueType: i.issueType, note: i.note, photos: i.photos || [], checkedAt: i.checkedAt, checkedBy: i.checkedBy, flagId: i.flagId || '', fixWorkOrderId: i.fixWorkOrderId || '' });
    });
    return order.map(function (k) {
      var r = rows[k];
      r.visits.sort(function (a, b) { return a.seq - b.seq; });
      return r;
    }).sort(function (a, b) { return a.sort - b.sort; });
  }

  // Client-facing plant health report. Same safety rules as the
  // completion report: no prices, crew names, GPS, internal notes or
  // problem write-ups. A flagged address reads "Follow-up care scheduled".
  function clientReport(project, check, items, options) {
    options = options || {};
    var list = itemsFor(check.id, items).filter(function (i) { return i.result; });
    if (!list.length) return { ok: false, error: 'Nothing checked on this visit yet.' };
    var ok = list.filter(function (i) { return i.result === 'ok'; }).length;
    var dates = {};
    list.forEach(function (i) { if (i.checkedAt) dates[i.checkedAt.slice(0, 10)] = 1; });
    return {
      ok: true,
      report: {
        company: 'Diamond Landscapes',
        email: 'contact@yourdiamondlawn.com',
        phone: options.phone || '',
        web: options.web || '',
        title: safeText(project.name, 120) + ' — plant health check ' + check.seq + ' of ' + CADENCE.length,
        client: safeText(project.propertyName, 200),
        install: project.date || '',
        months: check.months,
        dates: Object.keys(dates).sort(),
        summary: ok + ' of ' + list.length + ' addresses look healthy' + (list.length - ok ? '; follow-up care scheduled at ' + (list.length - ok) : '') + '.',
        notes: safeText(options.clientNotes, 1000),
        rows: list.map(function (i) {
          var last = (i.photos || [])[i.photos.length - 1];
          return {
            address: safeText(i.stopLabel, 300),
            status: i.result === 'ok' ? 'Looks healthy' : 'Follow-up care scheduled',
            good: i.result === 'ok',
            photo: last ? { url: last.url, takenAt: last.at || '' } : null
          };
        })
      }
    };
  }

  var api = {
    TEAM: TEAM,
    CADENCE: CADENCE,
    DAYS: DAYS,
    ISSUE_TYPES: ISSUE_TYPES,
    ISSUE_LABELS: ISSUE_LABELS,
    ISSUE_LABELS_ES: ISSUE_LABELS_ES,
    hasMoney: hasMoney,
    cleanText: cleanText,
    newId: newId,
    validDate: validDate,
    addDays: addDays,
    addMonths: addMonths,
    weekStart: weekStart,
    weekdayOf: weekdayOf,
    serviceDaysFor: serviceDaysFor,
    predictVisit: predictVisit,
    nextVisitAfter: nextVisitAfter,
    stopsOf: stopsOf,
    installComplete: installComplete,
    looksLikeInstall: looksLikeInstall,
    defaultBaseDate: defaultBaseDate,
    plan: plan,
    landing: landing,
    itemsFor: itemsFor,
    summarize: summarize,
    checkState: checkState,
    addPhoto: addPhoto,
    setResult: setResult,
    flagFor: flagFor,
    fixWorkOrder: fixWorkOrder,
    planActive: planActive,
    history: history,
    clientReport: clientReport
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.HealthChecks = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
