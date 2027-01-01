/* Diamond Landscapes — one language per viewer.
   Classic script + CommonJS. Crew defaults to Spanish. Manager stays English
   and can tap Translate on a note that has a Spanish half.
   Old records may store both languages in one string ("/ Español:" or
   "English / Spanish"). Separate *Es fields win when present. Stored data
   is not rewritten. */
(function (root) {
  'use strict';

  function trimText(s) {
    return String(s == null ? '' : s).replace(/^\s+|\s+$/g, '');
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function looksSpanish(s) {
    s = String(s || '');
    if (/[áéíóúñü¿¡]/i.test(s)) return true;
    return /\b(el|la|los|las|del|que|para|por|con|una|uno|corte|corten|haga|hagan|riego|fotos|solo|solamente|no corte|tomar|antes|despu[eé]s)\b/i.test(s);
  }

  function splitBilingual(text) {
    var raw = String(text == null ? '' : text);
    var trimmed = trimText(raw);
    if (!trimmed) return { en: '', es: '', split: false, raw: raw };

    var marked = trimmed.match(/^(.*?)(?:\s*[\/|]\s*)?(?:Español|Espanol)\s*:\s*([\s\S]+)$/i);
    if (marked) {
      var enMarked = trimText(marked[1]);
      var esMarked = trimText(marked[2]);
      if (enMarked && esMarked) return { en: enMarked, es: esMarked, split: true, raw: raw };
    }

    var slash = trimmed.lastIndexOf(' / ');
    if (slash > 0) {
      var left = trimText(trimmed.slice(0, slash));
      var right = trimText(trimmed.slice(slash + 3));
      if (left && right && looksSpanish(right) && !looksSpanish(left)) {
        return { en: left, es: right, split: true, raw: raw };
      }
    }

    return { en: trimmed, es: '', split: false, raw: raw };
  }

  function pairFrom(enText, esText) {
    var es = trimText(esText);
    var split = splitBilingual(enText);
    if (es) {
      return { en: split.split ? split.en : trimText(enText), es: es, split: true, raw: String(enText == null ? '' : enText) };
    }
    return split;
  }

  function appState() {
    try {
      if (typeof state !== 'undefined' && state) return state;
    } catch (e) {}
    return root.state || null;
  }

  function isManagerViewer() {
    var st = appState();
    return !!(st && st.role === 'manager');
  }

  function crewLang() {
    try {
      var saved = root.localStorage && root.localStorage.getItem('dl_crew_lang');
      if (saved === 'en' || saved === 'es') return saved;
    } catch (e) {}
    return 'es';
  }

  function viewerLang() {
    if (isManagerViewer()) return 'en';
    var st = appState();
    if (st && st.role && st.role !== 'manager') return crewLang();
    return 'en';
  }

  function pickPair(pair, lang) {
    pair = pair || { en: '', es: '', split: false, raw: '' };
    lang = lang || viewerLang();
    if (lang === 'es') return pair.es || pair.en || pair.raw || '';
    return pair.en || pair.raw || '';
  }

  function noteText(enText, esText, lang) {
    return pickPair(pairFrom(enText, esText), lang);
  }

  function uiMsg(en, es, lang) {
    lang = lang || viewerLang();
    if (lang === 'es') return String(es || en || '');
    return String(en || es || '');
  }

  function nl2br(s) {
    return esc(s).replace(/\r\n|\r|\n/g, '<br>');
  }

  function noteHtml(enText, esText, opts) {
    opts = opts || {};
    var pair = pairFrom(enText, esText);
    var lang = opts.lang || viewerLang();
    var shown = pickPair(pair, lang);
    var html = nl2br(shown);
    var manager = opts.manager != null ? !!opts.manager : isManagerViewer();
    if (manager && pair.es) {
      html += ' <button type="button" class="dl-translate-btn" onclick="event.stopPropagation();LangDisplay.toggleTranslate(this)"'
        + ' style="display:inline-block;margin-top:6px;font-size:11px;padding:3px 10px;border-radius:8px;background:rgba(96,165,250,.15);color:var(--blue);border:1px solid rgba(96,165,250,.3);cursor:pointer;font-weight:700;">Translate</button>'
        + '<div class="dl-translate-es" style="display:none;margin-top:6px;color:var(--text2);">' + nl2br(pair.es) + '</div>';
    }
    return html;
  }

  function toggleTranslate(btn) {
    if (!btn) return;
    var box = btn.nextElementSibling;
    if (!box || !box.classList || !box.classList.contains('dl-translate-es')) {
      box = btn.parentNode && btn.parentNode.querySelector('.dl-translate-es');
    }
    if (!box) return;
    var open = box.style.display !== 'none';
    box.style.display = open ? 'none' : 'block';
    btn.textContent = open ? 'Translate' : 'Hide Spanish';
  }

  function isResidentialCommunity(name) {
    return trimText(name).toLowerCase() === 'residential';
  }

  function isCommercialWorkOrder(wo) {
    return !isResidentialCommunity(wo && wo.community);
  }

  function commercialWorkOrders(list) {
    return (list || []).filter(isCommercialWorkOrder);
  }

  function woField(wo, enKey, esKey, lang) {
    wo = wo || {};
    return noteText(wo[enKey], wo[esKey], lang);
  }

  var api = {
    splitBilingual: splitBilingual,
    pairFrom: pairFrom,
    viewerLang: viewerLang,
    crewLang: crewLang,
    noteText: noteText,
    noteHtml: noteHtml,
    uiMsg: uiMsg,
    toggleTranslate: toggleTranslate,
    isResidentialCommunity: isResidentialCommunity,
    isCommercialWorkOrder: isCommercialWorkOrder,
    commercialWorkOrders: commercialWorkOrders,
    woField: woField,
    looksSpanish: looksSpanish
  };

  root.LangDisplay = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

// Local-only language / work-order fixture. localhost ?fixture=lang
function startLangFixture() {
  if (window._dlFixtureName !== 'lang') return;
  var asCrew = true;
  try { asCrew = new URLSearchParams(location.search).get('as') !== 'manager'; } catch (e) {}
  var day = new Date().toISOString().slice(0, 10);
  var noteEn = 'Check the soil moisture and take before and after photos.';
  var noteEs = 'Revisen la humedad del suelo y tomen fotos de antes y después.';
  var combined = noteEn + ' / Español: ' + noteEs;
  var title = 'DO NOT MOW EARLY / NO CORTE ANTES';
  state.crew = [{ id: 'crew_lang', name: 'Luis Crew', role: 'Crew' }];
  state.loggedInCrewId = 'crew_lang';
  state.properties = [{
    id: 'prop_lang', name: 'TEST Oak Court', address: '10 Test Lane',
    phone: '', frequency: 'Weekly', notes: combined, notesEs: '',
    services: ['Mow & Edge'], checklist: []
  }];
  state.routes = [{
    id: 'route_lang', name: 'TEST route', date: day, crewId: 'crew_lang',
    stops: [{ propId: 'prop_lang', completed: false, notes: combined }]
  }];
  state.workOrders = [
    {
      id: 'wo_lang_comm', type: 'landscape', community: 'TEST Oaks',
      woNumber: '1001', ownerName: 'TEST Owner', address: '10 Test Lane',
      requestType: title, details: combined, assignedTo: '__team__',
      status: 'open', dueDate: day, date: day
    },
    {
      id: 'wo_lang_res', type: 'landscape', community: 'Residential',
      woNumber: '0796', ownerName: 'TEST Home', address: '1 Home St',
      requestType: title, details: combined, assignedTo: '__team__',
      status: 'open', dueDate: day, date: day
    }
  ];
  state.flags = [];
  try { dismissLoginScreen(asCrew ? 'field' : 'manager'); } catch (e2) { console.warn(e2); }
  if (!asCrew) applyRole('manager');
  setTimeout(function () {
    if (asCrew) {
      switchTab('field');
      if (typeof loadFieldView === 'function') loadFieldView();
    } else {
      switchTab('workorders');
      if (typeof renderWorkOrders === 'function') renderWorkOrders();
    }
    window._langFixtureReady = true;
  }, 300);
}
