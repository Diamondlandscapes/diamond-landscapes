// Morning load-out card for Fertilizing & Spraying. Scans THIS route's
// stops for due sprays and follow-up checks, then renders a bilingual
// card before Stop 1. "Sprays to Bring Today" appears only when this
// truck actually has chemicals to bring. Follow-up photo checks can
// show for any crew visiting the property. Classic script.
(function () {
  function S() { return window.Sprays; }
  function ui() { return window.sprayUi; }

  function routeDate(route, fallback) {
    if (route && S() && S().validDate(route.date)) return route.date;
    if (S() && S().validDate(fallback)) return fallback;
    try {
      if (typeof state !== 'undefined' && state && S().validDate(state.routeDate)) return state.routeDate;
    } catch (e) {}
    return S() ? S().todayISO() : '';
  }

  function resolvedStops(route, stops) {
    var list = Array.isArray(stops) && stops.length ? stops : ((route && route.stops) || []);
    if (typeof RouteStopNotes === 'undefined' || !RouteStopNotes.resolveStopForDisplay) return list;
    return list.map(function (stop) { return RouteStopNotes.resolveStopForDisplay(route, stop); });
  }

  function crewList() {
    try {
      if (typeof state !== 'undefined' && state && Array.isArray(state.crew)) return state.crew;
    } catch (e) {}
    return [];
  }

  function kitOf(plan) {
    var U = ui();
    return (U && U.findKit) ? (U.findKit(plan.kitId) || {}) : {};
  }

  function both(en, es) {
    var U = ui();
    var lang = (U && typeof U.lang === 'function') ? U.lang() : 'en';
    if (typeof LangDisplay !== 'undefined' && LangDisplay.uiMsg) return LangDisplay.uiMsg(en, es, lang);
    return lang === 'es' ? (es || en) : (en || es);
  }

  function propName(row) {
    var U = ui();
    if (row.propName) return row.propName;
    try {
      var props = (typeof state !== 'undefined' && state && state.properties) || [];
      var p = props.find(function (x) { return x && x.id === row.propId; });
      if (p && p.name) return p.name;
    } catch (e) {}
    return row.propId || '';
  }

  function treatedArea(plan) {
    var U = ui();
    var lang = (U && typeof U.lang === 'function') ? U.lang() : 'en';
    if (S() && typeof S().bilingual === 'function') {
      return S().bilingual(plan && plan.targetArea, plan && plan.targetAreaEs, lang);
    }
    if (lang === 'es' && plan && plan.targetAreaEs) return plan.targetAreaEs;
    return (plan && (plan.targetArea || plan.targetAreaEs)) || '';
  }

  function checkRowHtml(row) {
    var U = ui();
    var plan = row.plan;
    var area = treatedArea(plan);
    var label = U.esc(propName(row)) + (area ? ' · ' + U.esc(area) : '');
    return '<button type="button" onclick="sprayStartCheck(\'' + U.esc(plan.id) + '\')" '
      + 'style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px;margin-bottom:6px;background:var(--bg3);border:1px solid rgba(250,204,21,.4);border-radius:10px;color:var(--text);font-size:14px;font-weight:700;cursor:pointer;text-align:left;min-height:44px;">'
      + '<span style="min-width:0;flex:1;">' + label + '</span>'
      + '<span style="flex-shrink:0;color:var(--yellow);font-size:12px;">' + U.esc(U.tr('Log Follow-Up Check')) + ' →</span>'
      + '</button>';
  }

  function spraysCardHtml(load, date) {
    var U = ui();
    var html = '<div class="sp-loadout" style="background:rgba(249,115,22,.14);border:2px solid rgba(249,115,22,.75);border-radius:14px;padding:12px 14px;margin:0 0 12px;">'
      + '<div style="font-size:12px;font-weight:800;color:#fb923c;letter-spacing:.4px;line-height:1.35;margin-bottom:10px;">🧪 '
      + U.esc(both('Sprays to Bring Today', 'Químicos para traer hoy')) + '</div>';
    load.sprays.forEach(function (row) {
      var plan = row.plan;
      var kit = kitOf(plan);
      var tank = S().kitNeedsTankClean(kit);
      html += '<div class="sp-card" style="margin-bottom:8px;background:var(--bg2);">'
        + '<div style="font-weight:800;font-size:15px;">' + U.esc(propName(row)) + '</div>'
        + '<div style="font-size:14px;font-weight:800;margin-top:4px;">' + U.esc(U.tr('Chemical')) + ': ' + U.esc(U.bi(kit.chemicalName, kit.chemicalNameEs) || S().kitLabel(kit, U.lang())) + '</div>'
        + '<div style="font-size:14px;font-weight:800;">' + U.esc(U.tr('Amount')) + ': ' + U.esc(U.bi(kit.amountText, kit.amountTextEs)) + '</div>'
        + '<div style="font-size:14px;font-weight:800;">' + U.esc(U.tr('Spray jug')) + ': ' + U.esc(U.bi(kit.jugName, kit.jugNameEs)) + '</div>'
        + (tank ? '<div class="sp-rule" style="margin-top:8px;">⚠ ' + U.esc(both('Tank Clean', 'Limpia el tanque')) + ' — ' + U.esc(U.tr('Clean the tank first')) + '</div>' : '')
        + '<button type="button" class="sp-btn sp-btn-green" style="margin-top:8px;" onclick="sprayOpenMixRef(\'' + U.esc(kit.id || plan.kitId) + '\')">'
        + U.esc(both('View Mix & 3 Photos', 'Ver mezcla y 3 fotos')) + '</button>'
        + (S().dueOrOverdue(plan, date)
          ? '<button type="button" class="sp-tab" style="margin-top:8px;width:100%;" onclick="sprayStartComplete(\'' + U.esc(plan.id) + '\')">' + U.esc(U.tr('Log spray')) + '</button>'
          : '')
        + '</div>';
    });
    if (load.checks.length) {
      html += '<div class="sp-label" style="margin:10px 0 6px;">' + U.esc(both('Follow-Up Checks', 'Revisiones de seguimiento')) + '</div>';
      load.checks.forEach(function (row) { html += checkRowHtml(row); });
    }
    html += '</div>';
    return html;
  }

  function checksOnlyCardHtml(load) {
    var U = ui();
    var html = '<div class="sp-loadout sp-loadout-checks" style="background:rgba(250,204,21,.12);border:2px solid rgba(250,204,21,.75);border-radius:14px;padding:12px 14px;margin:0 0 12px;">'
      + '<div style="font-size:12px;font-weight:800;color:#facc15;letter-spacing:.4px;line-height:1.35;margin-bottom:10px;">📷 '
      + U.esc(both('Follow-Up Checks Today (No Spray Needed)', 'Revisiones con foto hoy (sin químico)')) + '</div>';
    load.checks.forEach(function (row) { html += checkRowHtml(row); });
    html += '</div>';
    return html;
  }

  window.sprayRouteLoadOutHtml = function (route, stops, dateISO) {
    if (!window.Sprays || !window.sprayUi || !route) return '';
    var U = ui();
    U.ensureStyles();
    U.ensureArrays();
    if (typeof window.sprayEnsureListeners === 'function') window.sprayEnsureListeners();
    var date = routeDate(route, dateISO);
    var load = S().loadOutForRoute(route, (typeof state !== 'undefined' && state.sprayPlans) || [], {
      date: date,
      stops: resolvedStops(route, stops),
      crew: crewList()
    });
    if (!load.sprays.length && !load.checks.length) return '';
    if (load.sprays.length) return spraysCardHtml(load, date);
    return checksOnlyCardHtml(load);
  };
})();
