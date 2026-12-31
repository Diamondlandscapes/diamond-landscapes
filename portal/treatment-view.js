// Customer-safe treatment rendering. Reads only a treatmentShares document.
// Never queries properties, sprayLogs, routes, or any internal collection.
(function (root) {
  var PHONE = '561-341-9315';
  var EMAIL = 'contact@yourdiamondlawn.com';
  var TOKEN_RE = /^[a-zA-Z0-9_-]{32,96}$/;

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

  function irrigLabel(en, es) {
    return en + ' / ' + es;
  }

  function fieldText(item, enKey, esKey) {
    var en = item && item[enKey];
    var es = item && item[esKey];
    return en || es || '';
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
      var area = fieldText(item, 'treatedArea', 'treatedAreaEs');
      var areaEs = item.treatedAreaEs && item.treatedArea && item.treatedAreaEs !== item.treatedArea ? item.treatedAreaEs : '';
      var care = fieldText(item, 'careNote', 'careNoteEs');
      var careEs = item.careNoteEs && item.careNote && item.careNoteEs !== item.careNote ? item.careNoteEs : '';
      var chem = fieldText(item, 'chemicalName', 'chemicalNameEs');
      return '<div class="tp-card">'
        + '<div class="tp-latest-head"><div class="tp-kicker">' + esc(irrigLabel('Latest update', 'Última actualización')) + '</div><span class="tp-pill">' + esc(irrigLabel('Set', 'Programado')) + '</span></div>'
        + '<div class="tp-title">' + esc(irrigLabel('Irrigation', 'Riego')) + '</div>'
        + row(irrigLabel('Date Set', 'Fecha'), fmtDate(item.completedDate, true))
        + row(irrigLabel('Irrigation Schedule', 'Horario de riego'), area, areaEs)
        + row(irrigLabel('Chemical Used', 'Químico usado'), chem, item.activeIngredient)
        + (care ? '<div class="tp-care"><div class="tp-label">' + esc(irrigLabel('Care Note', 'Nota de cuidado')) + '</div><div>' + esc(care) + '</div>'
          + (careEs ? '<div class="tp-sub">' + esc(careEs) + '</div>' : '') + '</div>' : '')
        + (item.nextCheckDate ? '<div class="tp-next"><div class="tp-label">' + esc(irrigLabel('Next Check-Up', 'Próxima revisión')) + '</div><div class="tp-value">' + esc(fmtDate(item.nextCheckDate, true)) + '</div></div>' : '')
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
      ? esc(irrigLabel('Recent History', 'Historial reciente'))
      : 'Recent Treatment History') + '</div>'
      + rows.map(function (item) {
        if (isIrrigation(item)) {
          var area = fieldText(item, 'treatedArea', 'treatedAreaEs');
          var chem = fieldText(item, 'chemicalName', 'chemicalNameEs');
          return '<div class="tp-hist">'
            + '<div class="tp-sub">' + esc(fmtDate(item.completedDate)) + '</div>'
            + '<div class="tp-value">' + esc(chem || irrigLabel('Irrigation', 'Riego')) + '</div>'
            + (item.activeIngredient || chem ? '<div class="tp-sub">' + esc(irrigLabel('Chemical', 'Químico')) + ': ' + esc(item.activeIngredient || chem) + '</div>' : '')
            + (area ? '<div class="tp-sub">' + esc(irrigLabel('Schedule', 'Horario')) + ': ' + esc(area) + '</div>' : '')
            + (item.treatedAreaEs && item.treatedArea && item.treatedAreaEs !== item.treatedArea ? '<div class="tp-sub">' + esc(item.treatedAreaEs) + '</div>' : '')
            + (item.nextCheckDate ? '<div class="tp-sub">' + esc(irrigLabel('Follow-up check', 'Próxima revisión')) + ': ' + esc(fmtDate(item.nextCheckDate)) + '</div>' : '')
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

  var api = {
    PHONE: PHONE,
    EMAIL: EMAIL,
    tokenOk: tokenOk,
    tokenFromHash: tokenFromHash,
    fmtDate: fmtDate,
    isIrrigation: isIrrigation,
    typeTitle: typeTitle,
    renderShare: renderShare,
    errorHtml: errorHtml,
    emptyHtml: emptyHtml,
    fixtureShare: fixtureShare,
    fixtureIrrigationShare: fixtureIrrigationShare,
    esc: esc
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TreatmentView = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
