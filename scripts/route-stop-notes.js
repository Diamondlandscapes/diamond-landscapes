// Route-stop notes and spray alerts that belong to ONE truck/route.
// A stop may carry notes / note / sprayPlanIds. Those fields stay on that
// stop so another crew at the same property does not see them.
// Classic script (window.RouteStopNotes) and CommonJS for tests.
(function (root) {
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function trimText(s) {
    return String(s == null ? '' : s).replace(/^\s+|\s+$/g, '');
  }

  function stopNoteText(stop) {
    if (!stop) return '';
    var notes = stop.notes != null ? String(stop.notes) : '';
    if (trimText(notes)) return notes;
    if (stop.note != null && trimText(stop.note)) return String(stop.note);
    return notes;
  }

  function stopHasRouteNote(stop) {
    return trimText(stopNoteText(stop)).length > 0;
  }

  function stopSprayPlanIds(stop) {
    if (!stop || !Array.isArray(stop.sprayPlanIds)) return [];
    var out = [];
    var seen = {};
    stop.sprayPlanIds.forEach(function (id) {
      var clean = trimText(id);
      if (!clean || seen[clean]) return;
      seen[clean] = true;
      out.push(clean);
    });
    return out;
  }

  function notesMentionSpray(text) {
    var raw = String(text == null ? '' : text);
    if (/🧪|🌿/.test(raw)) return true;
    var s = raw.toLowerCase();
    return /\b(spray|sprays|spraying|sprayed|fumigat\w*|fungicid\w*|herbicid\w*|pesticid\w*|fertiliz\w*|insecticid\w*)\b/.test(s)
      || /fumigaci[oó]n|rociar|roc[ií]o|fertilizaci[oó]n/.test(s);
  }

  function stopHasSprayScope(stop) {
    return stopHasRouteNote(stop) || stopSprayPlanIds(stop).length > 0;
  }

  function findTemplateStop(route, stop) {
    if (!route || !stop || !Array.isArray(route.stops)) return null;
    for (var i = 0; i < route.stops.length; i++) {
      var t = route.stops[i];
      if (t && t.propId === stop.propId) return t;
    }
    return null;
  }

  // Week-instance stops start blank (notes: ''). Copy this-truck fields
  // from the route template so the crew phone still sees them.
  function resolveStopForDisplay(route, stop) {
    if (!stop) return stop;
    var src = findTemplateStop(route, stop);
    if (!src || src === stop) return stop;
    var notes = stopHasRouteNote(stop) ? stopNoteText(stop) : stopNoteText(src);
    var ids = stopSprayPlanIds(stop).length ? stopSprayPlanIds(stop) : stopSprayPlanIds(src);
    var note = trimText(stop.note) ? stop.note : (src.note || stop.note || '');
    if (notes === stop.notes && ids === stop.sprayPlanIds && note === (stop.note || '')) return stop;
    return Object.assign({}, stop, {
      notes: notes,
      note: note,
      sprayPlanIds: ids
    });
  }

  function todayISO(today) {
    if (today && /^\d{4}-\d{2}-\d{2}$/.test(String(today))) return String(today);
    var Sprays = root.Sprays;
    if (Sprays && typeof Sprays.todayISO === 'function') return Sprays.todayISO();
    return new Date().toISOString().slice(0, 10);
  }

  function planIsDueOrOverdue(plan, today) {
    var Sprays = root.Sprays;
    if (Sprays && typeof Sprays.dueOrOverdue === 'function') return Sprays.dueOrOverdue(plan, today);
    if (!plan || plan.active === false || !plan.nextDueDate) return false;
    return String(plan.nextDueDate) <= String(today);
  }

  function plansForStop(stop, plans, today) {
    if (!stopHasSprayScope(stop)) return [];
    today = todayISO(today);
    var list = (plans || []).filter(function (p) { return p && p.active !== false; });
    var ids = stopSprayPlanIds(stop);
    var propId = stop && stop.propId;
    if (ids.length) {
      var want = {};
      ids.forEach(function (id) { want[id] = true; });
      return list.filter(function (p) {
        return want[p.id] && (!propId || !p.propId || p.propId === propId);
      });
    }
    if (!notesMentionSpray(stopNoteText(stop))) return [];
    return list.filter(function (p) {
      return p.propId === propId && planIsDueOrOverdue(p, today);
    });
  }

  function translator(opts) {
    opts = opts || {};
    var t = typeof opts.t === 'function' ? opts.t
      : (typeof root.t === 'function' ? root.t : function (s) { return s; });
    var tf = typeof opts.tf === 'function' ? opts.tf
      : (typeof root.tf === 'function' ? root.tf : function (s) { return s; });
    return { t: t, tf: tf };
  }

  function noteBannerHtml(stop, opts) {
    var text = stopNoteText(stop);
    if (!trimText(text)) return '';
    var tr = translator(opts);
    var body = esc(tr.tf(text)).replace(/\r\n|\r|\n/g, '<br>');
    return '<div class="route-stop-note" style="background:rgba(249,115,22,.16);border:2px solid rgba(249,115,22,.7);border-radius:10px;padding:12px 14px;margin:8px 0 10px;box-shadow:0 0 0 1px rgba(249,115,22,.2);">'
      + '<div style="font-size:11px;font-weight:800;color:#fb923c;letter-spacing:.6px;text-transform:uppercase;margin-bottom:6px;line-height:1.35;">🧪 '
      + esc(tr.t('Spray / Stop Note (This Truck Only)'))
      + '</div>'
      + '<div style="font-size:14px;color:var(--text);line-height:1.45;white-space:normal;word-break:break-word;">'
      + body
      + '</div></div>';
  }

  // app-core.js declares `let state`, which is visible to later classic
  // scripts by name but is not a property of window.
  function appState() {
    try {
      if (typeof state !== 'undefined' && state) return state;
    } catch (e) {}
    return root.state || {};
  }

  function planLabel(plan, opts) {
    var Sprays = root.Sprays;
    var lang = 'en';
    try {
      var st = appState();
      if (typeof root.getCrewLang === 'function' && root.getCrewLang() === 'es'
          && !(st && st.role === 'manager')) lang = 'es';
    } catch (e) {}
    var kit = null;
    var kits = (opts && opts.kits) || appState().sprayKits || [];
    if (plan && plan.kitId) {
      for (var i = 0; i < kits.length; i++) {
        if (kits[i] && kits[i].id === plan.kitId) { kit = kits[i]; break; }
      }
    }
    if (Sprays && kit && typeof Sprays.kitLabel === 'function') return Sprays.kitLabel(kit, lang);
    if (kit && kit.name) return kit.name;
    return (plan && (plan.propName || plan.id)) || '';
  }

  function sprayBannerHtml(stop, opts) {
    opts = opts || {};
    var plans = opts.plans || appState().sprayPlans || [];
    var rows = plansForStop(stop, plans, opts.today);
    if (!rows.length) return '';
    var tr = translator(opts);
    var today = todayISO(opts.today);
    var html = '<div class="route-stop-spray" style="background:rgba(34,197,94,.1);border:1px solid rgba(34,197,94,.4);border-radius:10px;padding:10px 12px;margin:0 0 10px;">'
      + '<div style="font-size:11px;font-weight:800;color:var(--green);letter-spacing:.6px;text-transform:uppercase;margin-bottom:8px;">🌿 '
      + esc(tr.t('Spray for this truck'))
      + '</div>';
    rows.forEach(function (plan) {
      var dueNow = planIsDueOrOverdue(plan, today);
      var id = esc(plan.id);
      html += '<button type="button" onclick="typeof sprayStartComplete===\'function\'&&sprayStartComplete(\'' + id + '\')" '
        + 'style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px;margin-bottom:6px;background:var(--bg3);border:1px solid rgba(34,197,94,.35);border-radius:10px;color:var(--text);font-size:14px;font-weight:700;cursor:pointer;text-align:left;min-height:44px;">'
        + '<span style="min-width:0;flex:1;">' + esc(planLabel(plan, opts))
        + (dueNow ? ' · ' + esc(tr.t('Due today')) : '')
        + '</span>'
        + '<span style="flex-shrink:0;color:var(--green);font-size:12px;">' + esc(tr.t('Log spray')) + ' →</span>'
        + '</button>';
    });
    html += '</div>';
    return html;
  }

  function extrasHtml(stop, opts) {
    return noteBannerHtml(stop, opts) + sprayBannerHtml(stop, opts);
  }

  var api = {
    esc: esc,
    stopNoteText: stopNoteText,
    stopHasRouteNote: stopHasRouteNote,
    stopSprayPlanIds: stopSprayPlanIds,
    notesMentionSpray: notesMentionSpray,
    stopHasSprayScope: stopHasSprayScope,
    resolveStopForDisplay: resolveStopForDisplay,
    plansForStop: plansForStop,
    noteBannerHtml: noteBannerHtml,
    sprayBannerHtml: sprayBannerHtml,
    extrasHtml: extrasHtml
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RouteStopNotes = api;
  root.routeStopExtrasHtml = function (stop, route) {
    var resolved = resolveStopForDisplay(route, stop);
    return extrasHtml(resolved, {
      t: typeof root.t === 'function' ? root.t : null,
      tf: typeof root.tf === 'function' ? root.tf : null
    });
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
