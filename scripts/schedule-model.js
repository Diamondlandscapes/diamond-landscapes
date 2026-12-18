// Schedule due dates and recurrence. Pure functions, no DOM, no Firebase.
// One source of truth for the Schedule tab and the crew week view.
// Classic script: names are copied onto window. Node: require('./schedule-model.js').
// node scripts/schedule-model.test.mjs
(function (root) {
  'use strict';

  var FREQ_DAYS = {
    'Weekly': 7,
    '2x Per Week': 3,
    'Bi-Weekly': 14,
    'Monthly': 30,
    '2x Per Month': 15,
    'Quarterly': 90,
    'As Needed': null
  };

  var WEEKDAY_NUM = {
    'Sunday': 0, 'Monday': 1, 'Tuesday': 2, 'Wednesday': 3,
    'Thursday': 4, 'Friday': 5, 'Saturday': 6
  };

  var DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function parseLocalDate(str) {
    if (!str) return new Date();
    if (str instanceof Date) return new Date(str.getTime());
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(str))) {
      var parts = String(str).split('-').map(Number);
      return new Date(parts[0], parts[1] - 1, parts[2]);
    }
    var d = new Date(str);
    if (!isNaN(d.getTime())) return d;
    return new Date();
  }

  function startOfDay(d) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function formatDateForInput(dateStr) {
    if (!dateStr) return '';
    try {
      var d = dateStr instanceof Date ? dateStr : parseLocalDate(dateStr);
      if (isNaN(d.getTime())) return '';
      var yr = d.getFullYear();
      var mo = String(d.getMonth() + 1).padStart(2, '0');
      var day = String(d.getDate()).padStart(2, '0');
      return yr + '-' + mo + '-' + day;
    } catch (e) { return ''; }
  }

  function freqDaysFor(frequency) {
    if (!frequency) return null;
    if (FREQ_DAYS[frequency] != null) return FREQ_DAYS[frequency];
    var norm = String(frequency).trim().toLowerCase();
    var match = Object.keys(FREQ_DAYS).find(function (k) { return k.toLowerCase() === norm; });
    return match ? FREQ_DAYS[match] : null;
  }

  // The date of the nth (1-4) occurrence of a weekday in a given month.
  function nthWeekdayOfMonth(year, month, weekdayNum, n) {
    var firstOfMonth = new Date(year, month, 1);
    var offset = (weekdayNum - firstOfMonth.getDay() + 7) % 7;
    return new Date(year, month, 1 + offset + (n - 1) * 7);
  }

  // Next real calendar date for a pattern like Monday + [1, 3] ("1st & 3rd Monday").
  // A flat day count drifts off that pattern, so completion must use this.
  function nextServiceFromMonthlyPattern(lastServiceDate, weekdayName, occurrences) {
    var weekdayNum = WEEKDAY_NUM[weekdayName];
    if (weekdayNum == null || !occurrences || !occurrences.length) return null;
    var sortedOcc = occurrences.slice().sort(function (a, b) { return a - b; });
    var last = lastServiceDate instanceof Date ? new Date(lastServiceDate.getTime()) : new Date(lastServiceDate);
    if (isNaN(last.getTime())) last = new Date();
    var year = last.getFullYear(), month = last.getMonth();

    for (var i = 0; i < sortedOcc.length; i++) {
      var candidate = nthWeekdayOfMonth(year, month, weekdayNum, sortedOcc[i]);
      if (candidate > last) return candidate;
    }
    month += 1;
    if (month > 11) { month = 0; year += 1; }
    return nthWeekdayOfMonth(year, month, weekdayNum, sortedOcc[0]);
  }

  // yyyy-mm-dd of the next service, or ''. Uses the weekday pattern when a
  // 2x Per Month property has one; otherwise last service plus the flat interval.
  function calculateNextService(prop) {
    if (!prop) return '';
    var base = prop.lastServiceDate ? parseLocalDate(prop.lastServiceDate) : new Date();
    if (isNaN(base.getTime())) return '';
    if (prop.frequency === '2x Per Month' && prop.monthlyWeekday && prop.monthlyOccurrences && prop.monthlyOccurrences.length) {
      var next = nextServiceFromMonthlyPattern(base, prop.monthlyWeekday, prop.monthlyOccurrences);
      if (next) return formatDateForInput(next);
    }
    var days = freqDaysFor(prop.frequency);
    if (!days) return '';
    var flatNext = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
    return formatDateForInput(flatNext);
  }

  // True when the property should be serviced on asOf (default: today).
  // Schedule "due now" and the crew week view both call this. A property with
  // no frequency, As Needed, or Custom is not auto-due. Never serviced is due.
  function isPropertyDue(prop, asOf) {
    if (!prop) return false;
    var freq = prop.frequency;
    if (!freq || freq === 'As Needed' || freq === 'Custom') return false;
    var when = asOf ? (asOf instanceof Date ? asOf : parseLocalDate(asOf)) : new Date();
    if (isNaN(when.getTime())) when = new Date();
    if (!prop.lastServiceDate) return true;
    var nextInput = calculateNextService(prop);
    if (!nextInput) return false;
    return startOfDay(when).getTime() >= startOfDay(parseLocalDate(nextInput)).getTime();
  }

  // Same helper as isPropertyDue. The second argument is the day being
  // viewed (the route date), not a separate rule.
  function isPropertyDueThisWeek(prop, asOf) {
    return isPropertyDue(prop, asOf);
  }

  // Whether a template stop belongs on this route day. Unknown properties stay
  // on the route. 2x Per Week keeps the stop only on a listed service day.
  function stopDueOnDate(prop, routeDayName, date) {
    if (!prop) return true;
    if (prop.frequency === '2x Per Week' && prop.serviceDays && prop.serviceDays.length) {
      if (routeDayName && prop.serviceDays.indexOf(routeDayName) === -1) return false;
    }
    return isPropertyDue(prop, date || new Date());
  }

  function getWeekNumber(date) {
    var d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
    var yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  }

  function getWeekKey(routeId, date) {
    var when = date instanceof Date ? date : parseLocalDate(date);
    var y = when.getFullYear();
    var w = String(getWeekNumber(when)).padStart(2, '0');
    return routeId + '_' + y + '_' + w;
  }

  function getMondayOfWeek(date) {
    var d = new Date(date instanceof Date ? date.getTime() : parseLocalDate(date));
    var day = d.getDay();
    var diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  // Dated routes: the stop list is that day. Undated templates: a completed
  // flag counts only for the ISO week stored on the stop (or implied by
  // completedAtISO). Otherwise last week's check would still look done.
  function stopCompletedOn(route, stop, date) {
    if (!stop || !stop.completed) return false;
    if (!route || route.date) return true;
    var when = date instanceof Date ? date : (date ? parseLocalDate(date) : new Date());
    if (isNaN(when.getTime())) when = new Date();
    var key = getWeekKey(route.id, when);
    if (stop.completedWeekKey) return stop.completedWeekKey === key;
    if (stop.completedAtISO) {
      var done = new Date(stop.completedAtISO);
      if (isNaN(done.getTime())) return false;
      return getWeekKey(route.id, done) === key;
    }
    return false;
  }

  function applyNextServiceDate(prop) {
    if (!prop) return '';
    var calc = calculateNextService(prop);
    if (!calc) return '';
    prop.nextServiceDate = parseLocalDate(calc).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    return prop.nextServiceDate;
  }

  var api = {
    FREQ_DAYS: FREQ_DAYS,
    WEEKDAY_NUM: WEEKDAY_NUM,
    DAY_NAMES: DAY_NAMES,
    parseLocalDate: parseLocalDate,
    formatDateForInput: formatDateForInput,
    freqDaysFor: freqDaysFor,
    nthWeekdayOfMonth: nthWeekdayOfMonth,
    nextServiceFromMonthlyPattern: nextServiceFromMonthlyPattern,
    calculateNextService: calculateNextService,
    isPropertyDue: isPropertyDue,
    isPropertyDueThisWeek: isPropertyDueThisWeek,
    stopDueOnDate: stopDueOnDate,
    getWeekNumber: getWeekNumber,
    getWeekKey: getWeekKey,
    getMondayOfWeek: getMondayOfWeek,
    stopCompletedOn: stopCompletedOn,
    applyNextServiceDate: applyNextServiceDate
  };

  Object.keys(api).forEach(function (name) { root[name] = api[name]; });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ScheduleModel = api;
})(typeof window !== 'undefined' ? window : this);
