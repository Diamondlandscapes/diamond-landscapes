// Auto-archive completed work orders after 7 calendar days.
// Pure date checks live here so node can test them. The runner is manager-only
// and is called once after work orders load. Classic script: the runner is
// copied onto window. Node: require('./workorders-archive.js').
// node scripts/workorders-archive.test.mjs
(function (root) {
  'use strict';

  var ZONE = 'America/New_York';
  var ARCHIVE_AFTER_DAYS = 7;
  var MONTHS = {
    jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
    jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12
  };

  function validYmd(y, m, d) {
    if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
    var dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    return { y: y, m: m, d: d };
  }

  function calendarYmdInZone(date, timeZone) {
    if (!(date instanceof Date) || isNaN(date.getTime())) return null;
    var parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timeZone || ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(date);
    var y, m, d;
    parts.forEach(function (p) {
      if (p.type === 'year') y = +p.value;
      if (p.type === 'month') m = +p.value;
      if (p.type === 'day') d = +p.value;
    });
    return validYmd(y, m, d);
  }

  // Calendar date for a completion field. Empty or unparseable returns null.
  // Date-only strings stay on that calendar day. Timestamps with a zone use
  // the America/New_York calendar date.
  function parseWorkOrderCompletionYmd(raw) {
    if (raw == null) return null;
    var s = String(raw).trim();
    if (!s) return null;

    var iso = /^(\d{4})-(\d{2})-(\d{2})(.*)$/.exec(s);
    if (iso) {
      var rest = iso[4] || '';
      if (rest === '') return validYmd(+iso[1], +iso[2], +iso[3]);
      if (rest.charAt(0) !== 'T') return null;
      if (/[zZ]|[+-]\d{2}:?\d{2}$/.test(rest)) {
        var dt = new Date(s);
        if (isNaN(dt.getTime())) return null;
        return calendarYmdInZone(dt, ZONE);
      }
      return validYmd(+iso[1], +iso[2], +iso[3]);
    }

    var slash = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(s);
    if (slash) {
      var year = +slash[3];
      if (slash[3].length === 2) year += 2000;
      return validYmd(year, +slash[1], +slash[2]);
    }

    var text = /^([A-Za-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})$/.exec(s);
    if (text) {
      var mon = MONTHS[text[1].slice(0, 3).toLowerCase()];
      if (!mon) return null;
      return validYmd(+text[3], mon, +text[2]);
    }
    return null;
  }

  function todayYmd(today) {
    if (today && typeof today === 'object' && !(today instanceof Date) && today.y && today.m && today.d) {
      return validYmd(today.y, today.m, today.d);
    }
    if (today instanceof Date) return calendarYmdInZone(today, ZONE);
    if (typeof today === 'string') return parseWorkOrderCompletionYmd(today);
    return calendarYmdInZone(new Date(), ZONE);
  }

  function calendarDaysBetween(fromYmd, toYmd) {
    if (!fromYmd || !toYmd) return null;
    var a = Date.UTC(fromYmd.y, fromYmd.m - 1, fromYmd.d);
    var b = Date.UTC(toYmd.y, toYmd.m - 1, toYmd.d);
    return Math.round((b - a) / 86400000);
  }

  // The app writes both fields. Manual archive prefers dateCompleted when set.
  function workOrderCompletionRaw(wo) {
    if (!wo) return '';
    if (wo.dateCompleted) return wo.dateCompleted;
    if (wo.completedOn) return wo.completedOn;
    return '';
  }

  function isCompletedWorkOrderReadyToArchive(wo, today) {
    if (!wo || typeof wo !== 'object' || wo.status !== 'completed') return false;
    var raw = workOrderCompletionRaw(wo);
    if (!raw || !String(raw).trim()) return false;
    var done = parseWorkOrderCompletionYmd(raw);
    if (!done) return false;
    var now = todayYmd(today);
    if (!now) return false;
    var days = calendarDaysBetween(done, now);
    return days != null && days >= ARCHIVE_AFTER_DAYS;
  }

  function managerMayAutoArchive() {
    var state = root.state;
    if (!state || state.role !== 'manager') return false;
    if (!root._managerSessionUnlocked) return false;
    if (typeof root._isCrewSession === 'function' && root._isCrewSession()) return false;
    if (root._dlFixture) return false;
    return true;
  }

  function refreshWorkOrderLists() {
    if (typeof document === 'undefined' || !document || typeof document.getElementById !== 'function') return;
    try {
      // The load handler re-renders the open tab. This only rebuilds an
      // archive sheet the manager already has open.
      var panel = document.getElementById('wo-community-panel');
      if (panel && root._woCommunity && typeof root.openCommunityWO === 'function') {
        panel.remove();
        root.openCommunityWO(root._woCommunity);
      }
    } catch (e) {}
  }

  // opts.fromCache: a cache snapshot does not close the session. The following
  // server snapshot may still archive. Later snapshots in the same session no-op.
  function autoArchiveCompletedWorkOrders(opts) {
    opts = opts || {};
    var fromCache = !!opts.fromCache;
    if (!managerMayAutoArchive()) return { ran: false, archived: 0 };
    if (fromCache) {
      if (root._woAutoArchiveCacheRan || root._woAutoArchiveRan) return { ran: false, archived: 0 };
    } else if (root._woAutoArchiveRan) {
      return { ran: false, archived: 0 };
    }

    var list = opts.workOrders || (root.state && root.state.workOrders) || [];
    var today = opts.today || new Date();
    var due = [];
    for (var i = 0; i < list.length; i++) {
      if (isCompletedWorkOrderReadyToArchive(list[i], today)) due.push(list[i]);
    }
    if (fromCache) root._woAutoArchiveCacheRan = true;
    else root._woAutoArchiveRan = true;
    if (!due.length) return { ran: true, archived: 0 };

    var stamp = opts.archivedAt || new Date().toLocaleDateString('en-US');
    var save = opts.save || function (wo) {
      if (typeof root.saveAndSync === 'function') root.saveAndSync('workOrders', wo);
    };
    due.forEach(function (wo) {
      wo.status = 'archived';
      wo.archivedAt = stamp;
      try { save(wo); } catch (e) { console.warn('work order auto-archive save failed', e); }
    });
    // After this snapshot handler finishes normalizing dates.
    if (!opts.skipRefresh) setTimeout(refreshWorkOrderLists, 0);
    return { ran: true, archived: due.length };
  }

  var api = {
    ZONE: ZONE,
    ARCHIVE_AFTER_DAYS: ARCHIVE_AFTER_DAYS,
    parseWorkOrderCompletionYmd: parseWorkOrderCompletionYmd,
    calendarYmdInZone: calendarYmdInZone,
    calendarDaysBetween: calendarDaysBetween,
    workOrderCompletionRaw: workOrderCompletionRaw,
    isCompletedWorkOrderReadyToArchive: isCompletedWorkOrderReadyToArchive,
    autoArchiveCompletedWorkOrders: autoArchiveCompletedWorkOrders
  };

  root.autoArchiveCompletedWorkOrders = autoArchiveCompletedWorkOrders;
  root.WorkOrderArchive = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
