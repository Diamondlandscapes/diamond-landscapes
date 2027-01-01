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
    var projectId = trimText(stop.projectId) ? stop.projectId : (src.projectId || stop.projectId || '');
    if (notes === stop.notes && ids === stop.sprayPlanIds && note === (stop.note || '') && projectId === (stop.projectId || '')) return stop;
    return Object.assign({}, stop, {
      notes: notes,
      note: note,
      sprayPlanIds: ids,
      projectId: projectId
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

  function appCrew() {
    var st = appState();
    return (st && Array.isArray(st.crew)) ? st.crew : [];
  }

  function planCheckDue(plan, today) {
    var Sprays = root.Sprays;
    if (Sprays && typeof Sprays.checkDueOrOverdue === 'function') return Sprays.checkDueOrOverdue(plan, today);
    if (!plan || plan.active === false || !plan.nextCheckDate) return false;
    return String(plan.nextCheckDate) <= String(today);
  }

  function planVisibleHere(plan, stop, route, crewList) {
    var Sprays = root.Sprays;
    if (Sprays && typeof Sprays.planVisibleOnStop === 'function') {
      return Sprays.planVisibleOnStop(plan, stop, route, crewList || appCrew());
    }
    if (!stopHasSprayScope(stop)) return false;
    var ids = stopSprayPlanIds(stop);
    if (ids.length) return ids.indexOf(plan.id) >= 0;
    return notesMentionSpray(stopNoteText(stop)) && plan.propId === (stop && stop.propId);
  }

  // Follow-up photo checks are for any crew visiting the property.
  function planCheckVisibleHere(plan, stop) {
    var Sprays = root.Sprays;
    if (Sprays && typeof Sprays.checkVisibleOnStop === 'function') {
      return Sprays.checkVisibleOnStop(plan, stop);
    }
    return !!(stop && plan && stop.propId && plan.propId === stop.propId && plan.active !== false);
  }

  function plansForStop(stop, plans, today, route, crewList) {
    today = todayISO(today);
    var list = (plans || []).filter(function (p) { return p && p.active !== false; });
    return list.filter(function (p) {
      var sprayHere = planVisibleHere(p, stop, route, crewList) && planIsDueOrOverdue(p, today);
      var checkHere = planCheckVisibleHere(p, stop) && planCheckDue(p, today);
      return sprayHere || checkHere;
    });
  }

  function treatedAreaLabel(plan, opts) {
    var Sprays = root.Sprays;
    var lang = 'en';
    try {
      var st = appState();
      if (typeof root.getCrewLang === 'function' && root.getCrewLang() === 'es'
          && !(st && st.role === 'manager')) lang = 'es';
    } catch (e) {}
    if (opts && opts.lang) lang = opts.lang;
    if (Sprays && typeof Sprays.bilingual === 'function') {
      return Sprays.bilingual(plan && plan.targetArea, plan && plan.targetAreaEs, lang);
    }
    if (lang === 'es' && plan && plan.targetAreaEs) return plan.targetAreaEs;
    return (plan && (plan.targetArea || plan.targetAreaEs)) || '';
  }

  function sprayDueHere(plan, stop, today, route, crewList) {
    return planVisibleHere(plan, stop, route, crewList) && planIsDueOrOverdue(plan, today);
  }

  function stopSprayAndCheck(stop, opts) {
    opts = opts || {};
    var today = todayISO(opts.today);
    var plans = opts.plans || appState().sprayPlans || [];
    var rows = plansForStop(stop, plans, today, opts.route, opts.crew);
    var hasSpray = rows.some(function (p) { return sprayDueHere(p, stop, today, opts.route, opts.crew); });
    var hasCheck = rows.some(function (p) { return planCheckDue(p, today); });
    return { today: today, rows: rows, hasSpray: hasSpray, hasCheck: hasCheck, checkOnly: hasCheck && !hasSpray };
  }

  function translator(opts) {
    opts = opts || {};
    var t = typeof opts.t === 'function' ? opts.t
      : (typeof root.t === 'function' ? root.t : function (s) { return s; });
    var tf = typeof opts.tf === 'function' ? opts.tf
      : (typeof root.tf === 'function' ? root.tf : function (s) { return s; });
    return { t: t, tf: tf };
  }

  function stopActionPlanIds(stop, opts) {
    opts = opts || {};
    var plans = opts.plans || appState().sprayPlans || [];
    return plansForStop(stop, plans, opts.today, opts.route, opts.crew).map(function (p) { return p.id; });
  }

  function projectComplete(project, sections) {
    if (!project) return true;
    var rows = (sections || []).filter(function (s) { return s && s.projectId === project.id; });
    if (!rows.length) return false;
    return rows.every(function (s) { return s.status === 'done' || s.completedAt; });
  }

  function openProjectForStop(stop, opts) {
    opts = opts || {};
    var st = appState();
    var projects = opts.projects || st.projects || [];
    var sections = opts.sections || st.projectSections || [];
    var wantId = stop && trimText(stop.projectId);
    var i;
    if (wantId) {
      for (i = 0; i < projects.length; i++) {
        if (projects[i] && projects[i].id === wantId && !projectComplete(projects[i], sections)) return projects[i];
      }
    }
    var propId = stop && stop.propId;
    if (!propId) return null;
    for (i = 0; i < projects.length; i++) {
      var p = projects[i];
      if (p && p.propertyId === propId && !projectComplete(p, sections)) return p;
    }
    return null;
  }

  function stopHasOpenFlag(stop, opts) {
    opts = opts || {};
    var flags = opts.flags || appState().flags || [];
    var propId = stop && stop.propId;
    if (!propId) return false;
    return flags.some(function (f) { return f && f.propId === propId && !f.resolved; });
  }

  function bannerDestination(stop, opts) {
    opts = opts || {};
    var actionIds = stopActionPlanIds(stop, opts);
    var sprayIds = stopSprayPlanIds(stop);
    if (sprayIds.length || actionIds.length) return { kind: 'spray', actionIds: actionIds };
    if (!stopHasRouteNote(stop)) return { kind: '' };
    var project = openProjectForStop(stop, opts);
    if (project) return { kind: 'project', projectId: project.id };
    if (stopHasOpenFlag(stop, opts)) return { kind: 'flag' };
    return { kind: '' };
  }

  function tapHint(stop, opts) {
    var tr = translator(opts);
    var dest = bannerDestination(stop, opts);
    if (dest.kind === 'spray') {
      var flags = stopSprayAndCheck(stop, opts);
      if (flags.hasSpray || !flags.hasCheck) return tr.t('Tap to log spray');
      return tr.t('Tap to log follow-up');
    }
    if (dest.kind === 'project') return tr.t('Tap to open project & upload photos');
    if (dest.kind === 'flag') return tr.t('Tap to open flags & photos');
    return '';
  }

  function noteBannerHtml(stop, opts) {
    opts = opts || {};
    var text = stopNoteText(stop);
    var dest = bannerDestination(stop, opts);
    var sprayIds = stopSprayPlanIds(stop);
    var isSpray = dest.kind === 'spray' || sprayIds.length > 0;
    if (!trimText(text) && !isSpray) return '';
    var tr = translator(opts);
    var shown = text;
    if (trimText(text) && root.LangDisplay && typeof root.LangDisplay.noteText === 'function') {
      shown = root.LangDisplay.noteText(text, stop && stop.notesEs, root.LangDisplay.viewerLang());
    } else if (trimText(text)) {
      var split = String(text).match(/^(.*?)(?:\s*\/\s*)?(?:Español|Espanol)\s*:\s*([\s\S]+)$/i);
      shown = (split && trimText(split[1]) && trimText(split[2])) ? trimText(split[1]) : tr.tf(text);
    }
    var body = trimText(text) ? esc(shown).replace(/\r\n|\r|\n/g, '<br>') : '';
    try {
      var stNote = appState();
      if (trimText(text) && stNote && stNote.role === 'manager' && root.LangDisplay && typeof root.LangDisplay.noteHtml === 'function') {
        body = root.LangDisplay.noteHtml(text, stop && stop.notesEs, { manager: true, lang: 'en' });
      }
    } catch (eNote) {}
    var clickable = dest.kind === 'spray' || dest.kind === 'project' || dest.kind === 'flag';
    var propId = esc((stop && stop.propId) || '');
    var routeId = esc((opts.route && opts.route.id) || '');
    var hint = clickable ? tapHint(stop, opts) : '';
    var tag = clickable ? 'button' : 'div';
    var extra = clickable
      ? ' type="button" onclick="typeof routeStopBannerTap===\'function\'&&routeStopBannerTap(this,\'' + propId + '\',\'' + routeId + '\')" '
      : ' ';
    var flags = isSpray ? stopSprayAndCheck(stop, opts) : { checkOnly: false, rows: [] };
    var checkOnly = !!flags.checkOnly;
    var icon = checkOnly ? '📷 ' : (isSpray ? '🧪 ' : '📝 ');
    var title = checkOnly
      ? tr.t('Follow-up photo check (no spray needed)')
      : (isSpray ? tr.t('Spray (This Truck Only)') : tr.t('Stop Note (This Truck Only)'));
    if (checkOnly) {
      var areas = [];
      flags.rows.forEach(function (plan) {
        if (!planCheckDue(plan, todayISO(opts.today))) return;
        var area = treatedAreaLabel(plan, opts);
        if (area && areas.indexOf(area) < 0) areas.push(area);
      });
      if (areas.length) {
        var areaHtml = esc(areas.join(' · '));
        body = body ? (body + '<br>' + areaHtml) : areaHtml;
      }
    }
    var accent = checkOnly ? '#facc15' : '#fb923c';
    var bg = checkOnly ? 'rgba(250,204,21,.14)' : 'rgba(249,115,22,.16)';
    var border = checkOnly ? 'rgba(250,204,21,.75)' : 'rgba(249,115,22,.7)';
    var glow = checkOnly ? 'rgba(250,204,21,.2)' : 'rgba(249,115,22,.2)';
    return '<' + tag + extra + 'class="route-stop-note" style="display:block;width:100%;text-align:left;background:' + bg + ';border:2px solid ' + border + ';border-radius:10px;padding:12px 14px;margin:8px 0 10px;box-shadow:0 0 0 1px ' + glow + ';'
      + (clickable ? 'cursor:pointer;min-height:44px;color:inherit;font:inherit;' : '') + '">'
      + '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">'
      + '<div style="min-width:0;flex:1;">'
      + '<div style="font-size:11px;font-weight:800;color:' + accent + ';letter-spacing:.6px;text-transform:uppercase;margin-bottom:6px;line-height:1.35;">' + icon
      + esc(title)
      + '</div>'
      + (body ? '<div style="font-size:14px;color:var(--text);line-height:1.45;white-space:normal;word-break:break-word;">' + body + '</div>' : '')
      + (hint ? '<div style="margin-top:8px;font-size:13px;font-weight:800;color:' + accent + ';">' + esc(hint) + '</div>' : '')
      + '</div>'
      + (clickable ? '<span aria-hidden="true" style="flex-shrink:0;font-size:22px;line-height:1;color:' + accent + ';font-weight:800;">›</span>' : '')
      + '</div></' + tag + '>';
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
    var rows = plansForStop(stop, plans, opts.today, opts.route, opts.crew);
    if (!rows.length) return '';
    var tr = translator(opts);
    var today = todayISO(opts.today);
    var hasSpray = rows.some(function (p) { return sprayDueHere(p, stop, today, opts.route, opts.crew); });
    var hasCheck = rows.some(function (p) { return planCheckDue(p, today); });
    var checkOnly = hasCheck && !hasSpray;
    var html = '<div class="route-stop-spray" style="background:' + (checkOnly ? 'rgba(250,204,21,.12)' : 'rgba(34,197,94,.1)') + ';border:1px solid ' + (checkOnly ? 'rgba(250,204,21,.55)' : 'rgba(34,197,94,.4)') + ';border-radius:10px;padding:10px 12px;margin:0 0 10px;">'
      + '<div style="font-size:11px;font-weight:800;color:' + (checkOnly ? 'var(--yellow)' : 'var(--green)') + ';letter-spacing:.6px;text-transform:uppercase;margin-bottom:8px;">'
      + (checkOnly ? '📷 ' : '🌿 ')
      + esc(checkOnly
        ? tr.t('Follow-up photo check (no spray needed)')
        : tr.t('Spray for this truck'))
      + '</div>';
    rows.forEach(function (plan) {
      var dueNow = sprayDueHere(plan, stop, today, opts.route, opts.crew);
      var checkNow = planCheckDue(plan, today);
      var id = esc(plan.id);
      var area = treatedAreaLabel(plan, opts);
      if (dueNow) {
        html += '<button type="button" onclick="typeof sprayStartComplete===\'function\'&&sprayStartComplete(\'' + id + '\')" '
          + 'style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px;margin-bottom:6px;background:var(--bg3);border:1px solid rgba(34,197,94,.35);border-radius:10px;color:var(--text);font-size:14px;font-weight:700;cursor:pointer;text-align:left;min-height:44px;">'
          + '<span style="min-width:0;flex:1;">' + esc(planLabel(plan, opts))
          + ' · ' + esc(tr.t('Due today'))
          + '</span>'
          + '<span style="flex-shrink:0;color:var(--green);font-size:12px;">' + esc(tr.t('Log spray')) + ' →</span>'
          + '</button>';
      }
      if (checkNow) {
        html += '<button type="button" onclick="typeof sprayStartCheck===\'function\'&&sprayStartCheck(\'' + id + '\')" '
          + 'style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px;margin-bottom:6px;background:var(--bg3);border:1px solid rgba(250,204,21,.4);border-radius:10px;color:var(--text);font-size:14px;font-weight:700;cursor:pointer;text-align:left;min-height:44px;">'
          + '<span style="min-width:0;flex:1;">' + esc(planLabel(plan, opts))
          + (area ? ' · ' + esc(area) : '')
          + ' · ' + esc(tr.t('Follow-up check due'))
          + '</span>'
          + '<span style="flex-shrink:0;color:var(--yellow);font-size:12px;">' + esc(tr.t('Log Follow-Up Check')) + ' →</span>'
          + '</button>';
      }
    });
    html += '</div>';
    return html;
  }

  function extrasHtml(stop, opts) {
    // Keep the stop close-out screen clean: one orange banner, no extra
    // inline spray forms. Tapping the banner opens the log / check modal.
    return noteBannerHtml(stop, opts);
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
    extrasHtml: extrasHtml,
    stopActionPlanIds: stopActionPlanIds,
    bannerDestination: bannerDestination,
    openProjectForStop: openProjectForStop
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RouteStopNotes = api;
  root.routeStopExtrasHtml = function (stop, route) {
    var resolved = resolveStopForDisplay(route, stop);
    return extrasHtml(resolved, {
      t: typeof root.t === 'function' ? root.t : null,
      tf: typeof root.tf === 'function' ? root.tf : null,
      route: route,
      today: route && route.date ? route.date : null
    });
  };

  root.routeStopBannerTap = function (fromEl, propId, routeId) {
    var st = appState();
    var route = ((st && st.routes) || []).find(function (r) { return r && r.id === routeId; }) || null;
    var stop = route ? ((route.stops || []).find(function (s) { return s && s.propId === propId; }) || { propId: propId }) : { propId: propId };
    stop = resolveStopForDisplay(route, stop);
    var dest = bannerDestination(stop, {
      route: route,
      today: route && route.date ? route.date : null,
      plans: (st && st.sprayPlans) || [],
      crew: (st && st.crew) || [],
      projects: (st && st.projects) || [],
      sections: (st && st.projectSections) || [],
      flags: (st && st.flags) || []
    });
    if (dest.kind === 'spray' && typeof root.sprayOpenStopBanner === 'function') {
      root.sprayOpenStopBanner(fromEl, propId, routeId);
      return;
    }
    if (dest.kind === 'project' && dest.projectId && typeof root.openProject === 'function') {
      root.openProject(dest.projectId);
      return;
    }
    if (dest.kind === 'flag') {
      var manager = st && st.role === 'manager';
      if (manager && typeof root.openManagerFlagDetail === 'function') root.openManagerFlagDetail(propId);
      else if (typeof root.openCrewPropFlags === 'function') root.openCrewPropFlags(propId);
      else if (routeId && typeof root.openStopCompletion === 'function') root.openStopCompletion(routeId, propId);
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
