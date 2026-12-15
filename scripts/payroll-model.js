// Manager payroll math. Rates are passed in; this file never reads crew docs.
// A pay period is the 14 days ending on a payday. Paydays are every 14 days
// from Friday 2026-12-11 (that Friday is the end of a period already paid).
(function (root) {
  'use strict';

  var ANCHOR = '2026-12-11';

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function parseDay(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3]);
  }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDays(s, n) { var d = parseDay(s); d.setDate(d.getDate() + n); return iso(d); }
  function daysBetween(a, b) {
    var da = parseDay(a), db = parseDay(b);
    if (!da || !db) return null;
    return Math.round((db - da) / 86400000);
  }
  function cents(n) { return Math.round((Number(n) || 0) * 100) / 100; }

  function periodContaining(date) {
    var n = daysBetween(ANCHOR, date);
    if (n == null) return null;
    var k = Math.floor(n / 14);
    if (n >= 0 && n % 14 !== 0) k += 1;
    var end = addDays(ANCHOR, k * 14);
    return { start: addDays(end, -13), end: end };
  }

  // Cash uses the last period that has already ended. The open period is
  // still short of its days, so using it would shrink the paycheck.
  function projectionPeriod(today) {
    var current = periodContaining(today);
    if (!current) return null;
    if (current.end > today) return periodContaining(addDays(current.start, -1));
    return current;
  }

  function eachDay(start, end, fn) {
    var d = start;
    var guard = 0;
    while (d && d <= end && guard < 40) { fn(d); d = addDays(d, 1); guard++; }
  }

  // present and late are a full day. halfday is half. absent is zero,
  // even when the person is on a route that day.
  function unitsForStatus(status) {
    if (status === 'absent') return 0;
    if (status === 'halfday') return 0.5;
    if (status === 'present' || status === 'late') return 1;
    return null;
  }

  function routeCrewIds(route) {
    var ids = [];
    if (route && route.crewId) ids.push(String(route.crewId));
    return ids;
  }

  function onRoute(routes, crewId, date) {
    return (routes || []).some(function (r) {
      return r && r.date === date && routeCrewIds(r).indexOf(String(crewId)) >= 0;
    });
  }

  function personDays(crewId, start, end, attendance, routes) {
    var byDate = {};
    (attendance || []).forEach(function (r) {
      if (!r || String(r.crewId) !== String(crewId)) return;
      var day = String(r.date || '').slice(0, 10);
      if (day < start || day > end) return;
      byDate[day] = r.status || 'present';
    });
    var days = 0;
    var absent = 0;
    var detail = [];
    eachDay(start, end, function (date) {
      var status = byDate[date];
      var routed = onRoute(routes, crewId, date);
      var units = 0;
      if (status === 'absent') { absent += 1; units = 0; }
      else if (status) {
        var u = unitsForStatus(status);
        units = u == null ? 0 : u;
      } else if (routed) units = 1;
      if (units || status === 'absent') detail.push({ date: date, status: status || (routed ? 'route' : ''), units: units });
      days += units;
    });
    return { days: days, absent: absent, detail: detail };
  }

  function periodRows(period, crew, attendance, routes, ratesById) {
    var rows = [];
    var total = 0;
    var missing = 0;
    (crew || []).forEach(function (c) {
      if (!c || !c.id || !c.name) return;
      var work = personDays(c.id, period.start, period.end, attendance, routes);
      var rate = ratesById && ratesById[c.id] != null ? Number(ratesById[c.id]) : null;
      if (!(rate > 0)) rate = null;
      var gross = rate == null ? null : cents(work.days * rate);
      if (gross == null && work.days > 0) missing += 1;
      if (gross != null) total = cents(total + gross);
      rows.push({
        crewId: c.id,
        name: c.name,
        days: work.days,
        absent: work.absent,
        rate: rate,
        gross: gross
      });
    });
    rows.sort(function (a, b) { return a.name.localeCompare(b.name); });
    return { start: period.start, end: period.end, rows: rows, total: total, missingRates: missing, complete: missing === 0 };
  }

  var api = {
    ANCHOR: ANCHOR,
    periodContaining: periodContaining,
    projectionPeriod: projectionPeriod,
    personDays: personDays,
    periodRows: periodRows
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Payroll = api;
})(typeof window !== 'undefined' ? window : this);
