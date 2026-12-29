// Monthly Health Report — pure helpers. No Firebase, no DOM.
// Fertilization / pest / weed accounts get one report per calendar month
// (YYYY-MM). Any crew visiting that property can submit it. Six close-up
// photos are required: 3 front yard, 3 back yard. A submitted report
// unlocks Mark Stop Done for the rest of that month.
//
// Loaded by index.html as a classic script (window.HealthReport) and by
// tests via require.
(function (root) {
  var SERVICE_RE = /fertiliz|pest|weed/i;
  var MONTH_RE = /^\d{4}-\d{2}$/;
  var REQUIRED_SLOTS = [
    { slot: 'front_turf', section: 'front', label: 'Front Turf Close-Up', labelEs: 'Césped delantero de cerca', hint: 'Grass blades & any brown/yellow spots', hintEs: 'Hojas de césped y manchas marrones o amarillas' },
    { slot: 'front_palms_shrubs', section: 'front', label: 'Front Palms & Shrubs', labelEs: 'Palmas y arbustos (frente)', hint: 'Fronds for white scale, leaves for chewing', hintEs: 'Palmas por escama blanca, hojas por mordidas' },
    { slot: 'front_beds_weakest', section: 'front', label: 'Front Beds / Weakest Spot', labelEs: 'Camas o área más débil (frente)', hint: 'Flowers, groundcover, or worst spot in front', hintEs: 'Flores, cubresuelos o el peor punto del frente' },
    { slot: 'back_turf', section: 'back', label: 'Back Turf Close-Up', labelEs: 'Césped trasero de cerca', hint: 'Grass blades & any brown/yellow spots', hintEs: 'Hojas de césped y manchas marrones o amarillas' },
    { slot: 'back_palms_shrubs', section: 'back', label: 'Back Palms & Shrubs', labelEs: 'Palmas y arbustos (atrás)', hint: 'Fronds for white scale, leaves for chewing', hintEs: 'Palmas por escama blanca, hojas por mordidas' },
    { slot: 'back_beds_weakest', section: 'back', label: 'Back Beds / Weakest Spot', labelEs: 'Camas o área más débil (atrás)', hint: 'Flowers, groundcover, or worst spot in back', hintEs: 'Flores, cubresuelos o el peor punto de atrás' }
  ];
  var OPTIONAL_SLOT = { slot: 'problem_spot', section: 'issue', label: 'Problem Spot Close-Up', labelEs: 'Foto del problema', hint: 'Optional extra close-up of the issue', hintEs: 'Foto extra opcional del problema' };
  var REQUIRED_COUNT = REQUIRED_SLOTS.length;
  var SLOT_SET = {};
  REQUIRED_SLOTS.forEach(function (s) { SLOT_SET[s.slot] = s; });
  SLOT_SET[OPTIONAL_SLOT.slot] = OPTIONAL_SLOT;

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

  function monthKey(date) {
    var d = date instanceof Date ? date : (date ? new Date(date) : new Date());
    if (isNaN(d.getTime())) d = new Date();
    var m = d.getMonth() + 1;
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m;
  }

  function validMonthKey(key) {
    if (!MONTH_RE.test(String(key || ''))) return false;
    var p = String(key).split('-');
    var m = +p[1];
    return m >= 1 && m <= 12;
  }

  function reportId(propId, key) {
    return String(propId || '') + '_' + String(key || '');
  }

  function slotMeta(slot) {
    return SLOT_SET[slot] || null;
  }

  function isRequiredSlot(slot) {
    return REQUIRED_SLOTS.some(function (s) { return s.slot === slot; });
  }

  function servicesEligible(prop) {
    var list = (prop && prop.services) || [];
    if (!Array.isArray(list)) return false;
    return list.some(function (svc) { return SERVICE_RE.test(String(svc || '')); });
  }

  // Manager toggle wins when it is explicitly true or false. Otherwise
  // Fert / Pest / Weed services default the property to eligible.
  function isEligible(prop) {
    if (!prop) return false;
    if (prop.monthlyHealthReport === false) return false;
    if (prop.monthlyHealthReport === true) return true;
    return servicesEligible(prop);
  }

  function photoList(photos) {
    if (!photos) return [];
    if (Array.isArray(photos)) return photos.filter(Boolean);
    if (typeof photos === 'object') {
      return Object.keys(photos).map(function (k) {
        var p = photos[k];
        if (!p) return null;
        if (typeof p === 'string') return { slot: k, url: p };
        var out = Object.assign({}, p);
        if (!out.slot) out.slot = k;
        return out;
      }).filter(Boolean);
    }
    return [];
  }

  function photoForSlot(photos, slot) {
    var list = photoList(photos);
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].slot === slot && (list[i].url || list[i].path)) return list[i];
    }
    return null;
  }

  function requiredTaken(photos) {
    var n = 0;
    REQUIRED_SLOTS.forEach(function (s) { if (photoForSlot(photos, s.slot)) n++; });
    return n;
  }

  function missingRequired(photos) {
    return REQUIRED_SLOTS.filter(function (s) { return !photoForSlot(photos, s.slot); }).map(function (s) { return s.slot; });
  }

  function photosReady(photos) {
    return missingRequired(photos).length === 0;
  }

  function remainingLabel(photos) {
    var left = REQUIRED_COUNT - requiredTaken(photos);
    if (left <= 0) return '';
    return left + ' required photo' + (left === 1 ? '' : 's') + ' left';
  }

  function findReport(reports, propId, key) {
    var id = reportId(propId, key);
    var list = reports || [];
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (!r) continue;
      if (r.id === id) return r;
      if (r.propId === propId && r.monthKey === key) return r;
    }
    return null;
  }

  function isSatisfied(reports, propId, key) {
    var r = findReport(reports, propId, key);
    return !!(r && r.submittedAt);
  }

  function stopLocked(prop, reports, key) {
    if (!isEligible(prop)) return false;
    return !isSatisfied(reports, prop.id, key || monthKey());
  }

  function photoPath(propId, key, slot, timestamp) {
    var ts = timestamp || Date.now();
    return 'healthReports/' + String(propId || '') + '/' + String(key || '') + '/' + String(slot || '') + '_' + ts + '.jpg';
  }

  function normalizePhoto(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var slot = cleanText(raw.slot, 40);
    var meta = slotMeta(slot);
    if (!meta) return null;
    var url = String(raw.url || '');
    var path = String(raw.path || '');
    if (!url && !path) return null;
    return {
      slot: slot,
      section: meta.section,
      url: url,
      path: path,
      at: cleanText(raw.at, 40)
    };
  }

  function normalizePhotos(photos) {
    var seen = {};
    var out = [];
    photoList(photos).forEach(function (p) {
      var n = normalizePhoto(p);
      if (!n || seen[n.slot]) return;
      seen[n.slot] = true;
      out.push(n);
    });
    return out;
  }

  function issuePhoto(photos) {
    return photoForSlot(photos, 'problem_spot')
      || photoForSlot(photos, 'front_beds_weakest')
      || photoForSlot(photos, 'back_beds_weakest')
      || photoForSlot(photos, 'front_turf')
      || null;
  }

  function flagFor(report, input) {
    input = input || {};
    var photo = issuePhoto(report && report.photos);
    var note = cleanText(report && report.issueNote, 400);
    var month = (report && report.monthKey) || '';
    var body = '[Monthly health report ' + month + '] ' + (note || 'Issue spotted on the monthly yard walk.');
    return {
      id: input.id,
      propId: (report && report.propId) || '',
      service: 'Monthly health report',
      priority: 'Medium',
      note: cleanText(body, 600),
      photo: photo && photo.url ? photo.url : '',
      by: cleanText(input.by || (report && report.submittedBy), 79) || 'Team',
      date: input.dateText || '',
      resolved: false,
      source: 'healthReport',
      healthReportId: (report && report.id) || reportId(report && report.propId, month),
      monthKey: month
    };
  }

  function buildReport(input) {
    input = input || {};
    var prop = input.property || {};
    var key = validMonthKey(input.monthKey) ? input.monthKey : monthKey(input.now);
    var photos = normalizePhotos(input.photos);
    var verdict = input.verdict === 'issue' ? 'issue' : 'healthy';
    var note = cleanText(input.issueNote, 400);
    if (hasMoney(note) || hasMoney(prop.name)) {
      return { ok: false, error: 'Leave prices out of the note.' };
    }
    if (!prop.id) return { ok: false, error: 'Property is missing.' };
    if (!photosReady(photos)) return { ok: false, error: remainingLabel(photos) || 'Take all 6 close-up photos.' };
    var id = reportId(prop.id, key);
    var report = {
      id: id,
      propId: prop.id,
      propName: cleanText(prop.name, 200),
      monthKey: key,
      submittedAt: input.submittedAt || new Date().toISOString(),
      submittedBy: cleanText(input.submittedBy, 79) || 'Team',
      routeId: cleanText(input.routeId, 80),
      verdict: verdict,
      issueNote: verdict === 'issue' ? note : '',
      flagId: verdict === 'issue' ? cleanText(input.flagId, 80) : '',
      photos: photos
    };
    var flag = null;
    if (verdict === 'issue') {
      if (!report.flagId) return { ok: false, error: 'Flag id is missing.' };
      flag = flagFor(report, { id: report.flagId, by: report.submittedBy, dateText: input.dateText || '' });
      if (!flag.photo) return { ok: false, error: 'Attach a problem photo or a weakest-spot photo.' };
    }
    return { ok: true, report: report, flag: flag };
  }

  function reportsForProperty(reports, propId) {
    return (reports || []).filter(function (r) { return r && r.propId === propId; })
      .slice()
      .sort(function (a, b) { return String(b.monthKey || '').localeCompare(String(a.monthKey || '')); });
  }

  function photosBySection(photos, section) {
    return normalizePhotos(photos).filter(function (p) { return p.section === section; });
  }

  var api = {
    SERVICE_RE: SERVICE_RE,
    REQUIRED_SLOTS: REQUIRED_SLOTS,
    OPTIONAL_SLOT: OPTIONAL_SLOT,
    REQUIRED_COUNT: REQUIRED_COUNT,
    hasMoney: hasMoney,
    cleanText: cleanText,
    monthKey: monthKey,
    validMonthKey: validMonthKey,
    reportId: reportId,
    slotMeta: slotMeta,
    isRequiredSlot: isRequiredSlot,
    servicesEligible: servicesEligible,
    isEligible: isEligible,
    photoList: photoList,
    photoForSlot: photoForSlot,
    requiredTaken: requiredTaken,
    missingRequired: missingRequired,
    photosReady: photosReady,
    remainingLabel: remainingLabel,
    findReport: findReport,
    isSatisfied: isSatisfied,
    stopLocked: stopLocked,
    photoPath: photoPath,
    normalizePhoto: normalizePhoto,
    normalizePhotos: normalizePhotos,
    issuePhoto: issuePhoto,
    flagFor: flagFor,
    buildReport: buildReport,
    reportsForProperty: reportsForProperty,
    photosBySection: photosBySection
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.HealthReport = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
