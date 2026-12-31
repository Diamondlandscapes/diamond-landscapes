// Customer-safe treatment rendering. Reads only a treatmentShares document.
// Never queries properties, sprayLogs, routes, or any internal collection.
(function (root) {
  var PHONE = '561-341-9315';
  var EMAIL = 'contact@yourdiamondlawn.com';
  var TOKEN_RE = /^[a-zA-Z0-9_-]{32,96}$/;
  var WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var WEEK_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function tokenOk(token) {
    return typeof token === 'string' && TOKEN_RE.test(token);
  }

  function tokenFromHash(hash) {
    var raw = String(hash || '').replace(/^#/, '').trim();
    return tokenOk(raw) ? raw : '';
  }

  function fmtDate(iso, long) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
    var p = iso.split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-US', long
      ? { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' }
      : { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function isIrrigation(item) {
    if (!item) return false;
    if (item.treatmentType === 'irrigation') return true;
    var key = String(item.key || '');
    if (/\|irrigation$/i.test(key)) return true;
    var area = String(item.treatedArea || '');
    var areaEs = String(item.treatedAreaEs || '');
    if (/^irrigation\b/i.test(area)) return true;
    if (/^(riego|horario de riego)\b/i.test(areaEs)) return true;
    return false;
  }

  function typeTitle(item) {
    if (isIrrigation(item)) return 'Irrigation';
    var t = item && item.treatmentType;
    if (t === 'fertilization') return 'Fertilization';
    if (t === 'fungicide') return 'Lawn Treatment';
    if (t === 'pest') return 'Pest Treatment';
    if (t === 'herbicide') return 'Weed Treatment';
    return 'Lawn Treatment';
  }

  function itemKey(item) {
    item = item || {};
    return item.key || [item.completedDate || '', item.chemicalName || '', item.treatedArea || ''].join('|');
  }

  function shareItems(share) {
    share = share || {};
    var rows = [];
    var seen = {};
    function add(item) {
      if (!item || !item.completedDate) return;
      var key = itemKey(item);
      if (seen[key]) return;
      seen[key] = true;
      rows.push(item);
    }
    add(share.latest);
    (Array.isArray(share.history) ? share.history : []).forEach(add);
    rows.sort(function (a, b) {
      return String(b.completedDate || '').localeCompare(String(a.completedDate || ''));
    });
    return rows;
  }

  function irrigationDays(item) {
    if (!item) return [];
    var blob = [item.treatedArea, item.careNote, item.chemicalName, item.IrrigationSchedule]
      .map(function (s) { return String(s || ''); }).join(' ');
    return WEEKDAYS.filter(function (name) {
      return new RegExp('\\b' + name + '\\b', 'i').test(blob);
    });
  }

  function latestIrrigation(share) {
    var items = shareItems(share).filter(isIrrigation);
    return items[0] || null;
  }

  function treatmentItems(share) {
    return shareItems(share).filter(function (item) { return !isIrrigation(item); });
  }

  function nextCheckDate(share) {
    var dates = shareItems(share).map(function (item) { return item.nextCheckDate; })
      .filter(function (d) { return /^\d{4}-\d{2}-\d{2}$/.test(d || ''); })
      .sort();
    return dates.length ? dates[dates.length - 1] : '';
  }

  function weekStripHtml(onDays, refDate) {
    onDays = Array.isArray(onDays) ? onDays : [];
    var now = refDate instanceof Date ? refDate : new Date();
    var start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    var html = '<div class="days">';
    for (var i = 0; i < 7; i++) {
      var d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      var name = WEEKDAYS[d.getDay()];
      var on = onDays.indexOf(name) >= 0;
      html += '<div class="day' + (on ? ' on' : '') + '">' + WEEK_SHORT[d.getDay()]
        + '<b>' + d.getDate() + '</b></div>';
    }
    return html + '</div>';
  }

  function contactHtml() {
    return '<div class="tp-contact">'
      + '<div class="tp-kicker">Questions about your treatment?</div>'
      + '<div class="tp-contact-row">'
      + '<a class="tp-btn-outline" href="tel:' + PHONE + '">Call ' + PHONE + '</a>'
      + '<a class="tp-btn-outline" href="mailto:' + EMAIL + '">Email ' + EMAIL + '</a>'
      + '</div>'
      + '<div class="tp-foot">Diamond Landscapes LLC<br/>Read-only record for this property</div>'
      + '</div>';
  }

  function errorHtml(reason) {
    var msg = reason === 'missing'
      ? 'This treatment link is missing or incomplete.'
      : 'This treatment link is invalid or no longer available.';
    return '<div class="tp-card tp-error">'
      + '<div class="tp-title">Treatment details unavailable</div>'
      + '<p>' + esc(msg) + ' Contact Diamond Landscapes and we will send a current link.</p>'
      + contactHtml()
      + '</div>';
  }

  function emptyHtml() {
    return '<div class="tp-card"><div class="tp-muted">No treatments logged yet</div></div>';
  }

  function row(label, value, sub) {
    if (!value) return '';
    return '<div class="tp-row"><div class="tp-label">' + esc(label) + '</div>'
      + '<div class="tp-value">' + esc(value) + '</div>'
      + (sub ? '<div class="tp-sub">' + esc(sub) + '</div>' : '')
      + '</div>';
  }

  function latestHtml(item) {
    if (!item) return emptyHtml();
    if (isIrrigation(item)) {
      var days = irrigationDays(item);
      return '<div class="tp-card">'
        + '<div class="tp-latest-head"><div class="tp-kicker">Latest update</div><span class="tp-pill">Set</span></div>'
        + '<div class="tp-title">Irrigation</div>'
        + row('Date Set', fmtDate(item.completedDate, true))
        + row('Irrigation Schedule', item.treatedArea)
        + row('Chemical Used', item.chemicalName, item.activeIngredient)
        + (days.length ? '<div class="week" style="margin-top:12px;"><h3>Watering days</h3><p>'
          + esc(days.join(' and ')) + '.</p>' + weekStripHtml(days) + '</div>' : '')
        + (item.careNote ? '<div class="tp-care"><div class="tp-label">Care Note</div><div>' + esc(item.careNote) + '</div></div>' : '')
        + (item.nextCheckDate ? '<div class="tp-next"><div class="tp-label">Next Check-Up</div><div class="tp-value">' + esc(fmtDate(item.nextCheckDate, true)) + '</div></div>' : '')
        + '</div>';
    }
    return '<div class="tp-card">'
      + '<div class="tp-latest-head"><div class="tp-kicker">Latest treatment</div><span class="tp-pill">Completed</span></div>'
      + '<div class="tp-title">' + esc(typeTitle(item)) + '</div>'
      + row('Date Applied', fmtDate(item.completedDate, true))
      + row('What Was Treated', item.treatedArea)
      + row('Chemical Used', item.chemicalName, item.activeIngredient)
      + (item.careNote ? '<div class="tp-care"><div class="tp-label">Care Note</div><div>' + esc(item.careNote) + '</div></div>' : '')
      + (item.nextCheckDate ? '<div class="tp-next"><div class="tp-label">Next Check-Up</div><div class="tp-value">' + esc(fmtDate(item.nextCheckDate, true)) + '</div></div>' : '')
      + '</div>';
  }

  function historyHtml(rows) {
    rows = Array.isArray(rows) ? rows : [];
    if (!rows.length) return '';
    return '<div class="tp-section-title">' + (rows.every(isIrrigation)
      ? 'Recent History'
      : 'Recent Treatment History') + '</div>'
      + rows.map(function (item) {
        if (isIrrigation(item)) {
          return '<div class="tp-hist">'
            + '<div class="tp-sub">' + esc(fmtDate(item.completedDate)) + '</div>'
            + '<div class="tp-value">Irrigation</div>'
            + (item.treatedArea ? '<div class="tp-sub">Schedule: ' + esc(item.treatedArea) + '</div>' : '')
            + (item.nextCheckDate ? '<div class="tp-sub">Follow-up check: ' + esc(fmtDate(item.nextCheckDate)) + '</div>' : '')
            + '</div>';
        }
        return '<div class="tp-hist">'
          + '<div class="tp-sub">' + esc(fmtDate(item.completedDate)) + '</div>'
          + '<div class="tp-value">' + esc(item.chemicalName || typeTitle(item)) + '</div>'
          + (item.activeIngredient || item.chemicalName ? '<div class="tp-sub">Chemical: ' + esc(item.activeIngredient || item.chemicalName) + '</div>' : '')
          + (item.treatedArea ? '<div class="tp-sub">Area: ' + esc(item.treatedArea) + '</div>' : '')
          + (item.nextCheckDate ? '<div class="tp-sub">Follow-up check: ' + esc(fmtDate(item.nextCheckDate)) + '</div>' : '')
          + '</div>';
      }).join('');
  }

  function renderShare(share, opts) {
    share = share || {};
    opts = opts || {};
    if (share.revoked) return errorHtml('revoked');
    var latest = share.latest || null;
    var history = Array.isArray(share.history) ? share.history : [];
    var head = opts.compact ? '' : ('<div class="tp-head">'
      + '<div class="tp-brand">Diamond Landscapes</div>'
      + '<div class="tp-title">Treatment Record · ' + esc(share.displayName || 'Your property') + '</div>'
      + (share.address ? '<div class="tp-sub">' + esc(share.address) + '</div>' : '')
      + '</div>');
    if (!latest && !history.length) {
      return head + emptyHtml() + (opts.compact ? '' : contactHtml());
    }
    return head
      + latestHtml(latest)
      + historyHtml(history)
      + (opts.compact ? '' : contactHtml());
  }

  function detailHtml(item) {
    if (!item) return emptyHtml();
    if (isIrrigation(item)) {
      var days = irrigationDays(item);
      return '<div class="detail-grid">'
        + '<section class="detail-hero"><span class="pill">Set</span><h1>Irrigation</h1>'
        + '<div class="svc-sum">' + esc(fmtDate(item.completedDate, true)) + '</div></section>'
        + (item.nextCheckDate ? '<div class="next"><div class="lbl">Next Check-Up</div><div class="val">' + esc(fmtDate(item.nextCheckDate, true)) + '</div></div>' : '<div></div>')
        + '<div class="row"><div class="lbl">Date Set</div><div class="val">' + esc(fmtDate(item.completedDate, true)) + '</div></div>'
        + (item.treatedArea ? '<div class="row"><div class="lbl">Irrigation Schedule</div><div class="val">' + esc(item.treatedArea) + '</div></div>' : '')
        + (days.length ? '<section class="week"><h3>This week’s watering</h3><p>' + esc(days.join(' and ')) + '.</p>' + weekStripHtml(days) + '</section>' : '')
        + (item.careNote ? '<div class="care"><div class="lbl">Care Note</div><div style="margin-top:6px;font-weight:700;">' + esc(item.careNote) + '</div></div>' : '')
        + '</div>';
    }
    return '<div class="detail-grid">'
      + '<section class="detail-hero"><span class="pill">Completed</span><h1>' + esc(item.chemicalName || typeTitle(item)) + '</h1>'
      + '<div class="svc-sum">' + esc(typeTitle(item)) + ' · ' + esc(fmtDate(item.completedDate, true)) + '</div></section>'
      + (item.nextCheckDate ? '<div class="next"><div class="lbl">Next Check-Up</div><div class="val">' + esc(fmtDate(item.nextCheckDate, true)) + '</div></div>' : '<div></div>')
      + '<div class="row"><div class="lbl">Date Applied</div><div class="val">' + esc(fmtDate(item.completedDate, true)) + '</div></div>'
      + (item.treatedArea ? '<div class="row"><div class="lbl">What Was Treated</div><div class="val">' + esc(item.treatedArea) + '</div></div>' : '')
      + (item.chemicalName ? '<div class="row"><div class="lbl">Chemical Used</div><div class="val">' + esc(item.chemicalName) + '</div>'
        + (item.activeIngredient ? '<div class="sub">' + esc(item.activeIngredient) + '</div>' : '') + '</div>' : '')
      + (item.careNote ? '<div class="care"><div class="lbl">Care Note</div><div style="margin-top:6px;font-weight:700;">' + esc(item.careNote) + '</div></div>' : '')
      + '</div>';
  }

  function cardHtml(item, idx) {
    var irrig = isIrrigation(item);
    return '<button type="button" class="svc ' + (irrig ? 'water' : 'lawn') + '" data-share-idx="' + idx + '">'
      + '<div class="svc-head"><div class="svc-ico">' + (irrig ? '💧' : '🌿') + '</div><div>'
      + '<div class="svc-type">' + esc(typeTitle(item)) + '</div>'
      + '<h2>' + esc(irrig ? (item.treatedArea || 'Irrigation schedule') : (item.chemicalName || typeTitle(item))) + '</h2>'
      + '</div></div>'
      + '<p class="svc-sum">' + esc(fmtDate(item.completedDate, true) || '') + '</p>'
      + '<div class="svc-more">View details →</div></button>';
  }

  function renderOneTap(share) {
    share = share || {};
    if (share.revoked) return errorHtml('revoked');
    var items = shareItems(share);
    var check = nextCheckDate(share);
    var latestTreat = treatmentItems(share)[0] || null;
    var irrig = latestIrrigation(share);
    var head = '<div class="one-tap-head">'
      + '<div class="brand">Diamond Landscapes</div>'
      + '<h1>' + esc(share.displayName || 'Your property') + '</h1>'
      + (share.address ? '<div class="addr-dark">' + esc(share.address) + '</div>' : '')
      + '</div>';
    if (!items.length) return head + '<div class="wrap">' + emptyHtml() + contactHtml() + '</div>';
    var dates = '<div class="dates" style="margin:12px 0 16px;">'
      + '<div class="date-box"><div class="lbl">Last update</div><div class="val">'
      + esc(fmtDate((share.latest && share.latest.completedDate) || items[0].completedDate) || '—') + '</div></div>'
      + '<div class="date-box"><div class="lbl">Next check-up</div><div class="val">'
      + esc(check ? fmtDate(check) : 'Not scheduled yet') + '</div></div></div>';
    var body = '';
    if (latestTreat) body += detailHtml(latestTreat);
    if (irrig) body += '<div class="section-title">Irrigation</div>' + detailHtml(irrig);
    var older = items.filter(function (item) {
      return item !== latestTreat && item !== irrig;
    });
    if (older.length) body += historyHtml(older);
    return head + '<div class="wrap">' + dates + body + contactHtml() + '</div>';
  }

  function fixtureShare() {
    return {
      displayName: 'Phil Swift',
      address: '1275 N Ocean Blvd, Gulf Stream FL',
      latest: {
        completedDate: '2026-12-29',
        treatmentType: 'fungicide',
        treatedArea: 'Zoysia lawn (brown patches + buffer zone)',
        chemicalName: 'Strobe 50WDG',
        activeIngredient: 'Azoxystrobin — Turf Fungicide',
        careNote: 'Keep irrigation off for 48 hours so treatment absorbs properly.',
        nextCheckDate: '2027-01-08'
      },
      history: [
        {
          completedDate: '2026-11-18',
          treatmentType: 'fertilization',
          chemicalName: 'Granular Turf Fertilizer',
          activeIngredient: '24-0-11 granular fertilizer',
          treatedArea: 'Front and back lawn',
          nextCheckDate: '2026-11-28'
        },
        {
          completedDate: '2026-10-14',
          treatmentType: 'herbicide',
          chemicalName: 'Broadleaf Weed & Pest Treatment',
          activeIngredient: 'Three-way broadleaf herbicide + bifenthrin',
          treatedArea: 'Front and back lawn',
          nextCheckDate: '2026-10-24'
        }
      ],
      revoked: false
    };
  }

  function fixtureIrrigationShare() {
    return {
      displayName: 'TEST Phil Swift',
      address: '100 Example Lane',
      latest: {
        key: 'sample|2026-12-31|irrigation',
        completedDate: '2026-12-31',
        treatmentType: 'other',
        treatedArea: 'Irrigation schedule: 2 times per week, Monday and Thursday',
        treatedAreaEs: 'Horario de riego: 2 veces por semana, lunes y jueves',
        chemicalName: '',
        chemicalNameEs: '',
        activeIngredient: '',
        careNote: 'Keep the new irrigation days unless rain is already in the forecast.',
        careNoteEs: 'Mantenga los nuevos días de riego a menos que ya se espere lluvia.',
        nextCheckDate: '2027-01-14'
      },
      history: [
        {
          key: 'sample|2026-12-31|irrigation',
          completedDate: '2026-12-31',
          treatmentType: 'other',
          treatedArea: 'Irrigation schedule: 2 times per week, Monday and Thursday',
          treatedAreaEs: 'Horario de riego: 2 veces por semana, lunes y jueves',
          chemicalName: '',
          chemicalNameEs: '',
          activeIngredient: '',
          careNote: 'Keep the new irrigation days unless rain is already in the forecast.',
          careNoteEs: 'Mantenga los nuevos días de riego a menos que ya se espere lluvia.',
          nextCheckDate: '2027-01-14'
        }
      ],
      revoked: false
    };
  }

  function fixturePortalShare() {
    var irrig = fixtureIrrigationShare();
    var lawn = fixtureShare();
    return {
      displayName: 'Phil Swift',
      address: '1275 N Ocean Blvd, Gulf Stream FL',
      latest: irrig.latest,
      history: [irrig.latest, lawn.latest].concat(lawn.history),
      revoked: false
    };
  }

  var api = {
    PHONE: PHONE,
    EMAIL: EMAIL,
    tokenOk: tokenOk,
    tokenFromHash: tokenFromHash,
    fmtDate: fmtDate,
    isIrrigation: isIrrigation,
    typeTitle: typeTitle,
    shareItems: shareItems,
    irrigationDays: irrigationDays,
    latestIrrigation: latestIrrigation,
    treatmentItems: treatmentItems,
    nextCheckDate: nextCheckDate,
    weekStripHtml: weekStripHtml,
    renderShare: renderShare,
    renderOneTap: renderOneTap,
    detailHtml: detailHtml,
    cardHtml: cardHtml,
    errorHtml: errorHtml,
    emptyHtml: emptyHtml,
    fixtureShare: fixtureShare,
    fixtureIrrigationShare: fixtureIrrigationShare,
    fixturePortalShare: fixturePortalShare,
    esc: esc
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TreatmentView = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
