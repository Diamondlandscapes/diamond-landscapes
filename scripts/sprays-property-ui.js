// Property-level Fertilizing & Spraying. Reuses window.sprayUi and the
// PR #56 overlays (plan form, mix kit form, photo zoom, How to spray).
// Manager edits schedules on the property panel. Crew sees assigned sprays
// on today's stop through sprayStopTaskHtml.
(function () {
  function ui() { return window.sprayUi; }
  function S() { return window.Sprays; }

  function intervalLabel(plan) {
    var U = ui();
    if (!plan || !plan.intervalDays) return U.tr('One-time (0 days)');
    return U.tr('Every') + ' ' + plan.intervalDays + ' ' + U.tr('days');
  }

  function historyHtml(propId) {
    var U = ui();
    if (typeof U.ensureShareLoaded === 'function') U.ensureShareLoaded(propId);
    var share = typeof U.cachedShare === 'function' ? U.cachedShare(propId) : null;
    var rows = S().historyForProperty(state.sprayLogs || [], share, propId, 5);
    var html = '<div class="sp-label" style="margin:12px 0 8px;">' + U.esc(U.tr('Spray History')) + '</div>';
    if (!rows.length) {
      return html + '<div class="sp-muted">' + U.esc(U.tr('No applications logged yet.')) + '</div>';
    }
    return html + rows.map(function (log) {
      var src = U.photoSrc(log.photo);
      var who = log.manual
        ? U.tr('Manual entry')
        : (U.tr(log.entryKind === 'check' ? 'Checked by' : 'Completed by') + ' ' + (log.completedBy || ''));
      return '<div class="card-flat" style="margin-bottom:8px;">'
        + '<div style="font-weight:800;">' + U.esc(log.kitName || log.chemicalName || '') + '</div>'
        + '<div class="sp-muted">' + U.esc(log.entryKind === 'check' ? U.tr('Follow-up Check') : (log.kitName || log.chemicalName || '')) + ' · ' + U.esc(log.completedDate || '') + ' · ' + U.esc(who) + '</div>'
        + (log.outcome ? '<div class="sp-rule">' + U.esc(U.tr('Outcome')) + ': ' + U.esc(log.outcome === 'cleared' ? U.tr('Cleared') : log.outcome === 'improving' ? U.tr('Improving') : log.outcome === 'needs_respray' ? U.tr('Still Active — Needs Respray') : log.outcome) + '</div>' : '')
        + (src ? '<img class="sp-thumb" style="margin-top:8px;max-width:120px;" src="' + U.esc(src) + '" alt="" referrerpolicy="no-referrer" onclick="openPhoto(\'' + String(src).replace(/'/g, '') + '\',\'\')"/>' : '')
        + (log.chemicalName || log.treatedArea ? '<div class="sp-muted" style="margin-top:4px;">' + U.esc(log.chemicalName || '') + (log.treatedArea ? ' · ' + U.esc(U.bi(log.treatedArea, log.treatedAreaEs)) : '') + '</div>' : '')
        + (U.bi(log.notes, log.notesEs) ? '<div style="margin-top:6px;">' + U.esc(U.bi(log.notes, log.notesEs)) + '</div>' : '')
        + '</div>';
    }).join('');
  }

  function planHtml(plan, manager) {
    var U = ui();
    var kit = U.findKit(plan.kitId) || {};
    var paused = plan.active === false;
    var due = plan.nextDueDate || '';
    var html = '<div class="sp-card" id="sp-prop-plan-' + U.esc(plan.id) + '">'
      + '<div class="sp-row" style="justify-content:space-between;">'
        + '<div><div style="font-weight:800;font-size:16px;">' + U.esc(S().kitLabel(kit, U.lang()) || plan.kitId) + '</div>'
        + '<div class="sp-muted">' + U.esc(due) + (due ? ' · ' : '') + U.esc(intervalLabel(plan)) + '</div></div>'
        + (paused ? '<span class="sp-chip sp-ok">' + U.esc(U.tr('Paused')) + '</span>' : U.statusChip(plan))
      + '</div>'
      + U.mixThumbsHtml(kit)
      + '<div style="font-size:14px;font-weight:800;margin-top:4px;">' + U.esc(U.tr('Grab this chemical')) + ': ' + U.esc(U.bi(kit.chemicalName, kit.chemicalNameEs)) + '</div>'
      + '<div style="font-size:14px;font-weight:800;">' + U.esc(U.tr('Measure this amount')) + ': ' + U.esc(U.bi(kit.amountText, kit.amountTextEs)) + '</div>'
      + '<div style="font-size:14px;font-weight:800;">' + U.esc(U.tr('Use this jug')) + ': ' + U.esc(U.bi(kit.jugName, kit.jugNameEs)) + '</div>'
      + (U.bi(plan.targetArea, plan.targetAreaEs) ? '<div style="margin-top:8px;"><span class="sp-label">' + U.esc(U.tr('Target area')) + '</span><div>' + U.esc(U.bi(plan.targetArea, plan.targetAreaEs)) + '</div></div>' : '')
      + (U.bi(plan.notes, plan.notesEs) ? '<div style="margin-top:6px;"><span class="sp-label">' + U.esc(U.tr('Notes')) + '</span><div>' + U.esc(U.bi(plan.notes, plan.notesEs)) + '</div></div>' : '')
      + (U.bi(plan.postSprayRule, plan.postSprayRuleEs) ? '<div class="sp-rule">⚠ ' + U.esc(U.bi(plan.postSprayRule, plan.postSprayRuleEs)) + '</div>' : '')
      + (!S().kitPhotosReady(kit) ? '<div class="sp-muted">' + U.esc(U.tr('Need the 3 mix photos before crew can spray from this kit.')) + '</div>' : '')
      + '<div class="sp-row" style="margin-top:10px;">'
        + '<button class="sp-tab" onclick="sprayOpenGuide()">' + U.esc(U.tr('How to spray')) + '</button>'
        + (manager ? '<button class="sp-tab" onclick="sprayEditPlan(\'' + U.esc(plan.id) + '\',{fromProperty:true,lockProp:true})">' + U.esc(U.tr('Edit')) + '</button>' : '')
        + (manager && !paused ? '<button class="sp-tab" onclick="spraySetPlanActive(\'' + U.esc(plan.id) + '\',false)">' + U.esc(U.tr('Pause')) + '</button>' : '')
        + (manager && paused ? '<button class="sp-tab on" onclick="spraySetPlanActive(\'' + U.esc(plan.id) + '\',true)">' + U.esc(U.tr('Resume')) + '</button>' : '')
        + (plan.nextCheckDate ? '<div class="sp-muted" style="margin-top:6px;">' + U.esc(U.tr('Next check')) + ': ' + U.esc(plan.nextCheckDate) + '</div>' : '')
        + (plan.assignedCrew ? '<div class="sp-muted">' + U.esc(U.tr('Assigned crew')) + ': ' + U.esc(plan.assignedCrew) + '</div>' : '')
        + (!paused && S().dueOrOverdue(plan, U.todayISO()) && !manager
          ? '<button class="sp-tab on" onclick="sprayStartComplete(\'' + U.esc(plan.id) + '\')">' + U.esc(U.tr('Complete with photo')) + '</button>'
          : '')
        + (!paused && S().checkDueOrOverdue(plan, U.todayISO())
          ? '<button class="sp-tab on" onclick="sprayStartCheck(\'' + U.esc(plan.id) + '\')">' + U.esc(U.tr('Log Follow-Up Check')) + '</button>'
          : '')
      + '</div></div>';
    return html;
  }

  window.renderPropSprayCard = function (propId) {
    if (!window.sprayUi || !window.Sprays) return '';
    var U = ui();
    U.ensureStyles();
    U.ensureArrays();
    if (typeof window.sprayEnsureListeners === 'function') window.sprayEnsureListeners();
    var manager = U.isManager();
    var plans = manager
      ? S().sortPlans(S().allPlansForProperty(state.sprayPlans || [], propId), U.todayISO())
      : S().sortPlans(S().plansForProperty(state.sprayPlans || [], propId), U.todayISO());
    var html = '<div class="card" id="prop-spray-card" style="margin-bottom:12px;">'
      + '<div class="sp-head" style="margin-bottom:10px;">'
        + '<div class="sec-title" style="margin-bottom:0;flex:1;min-width:0;">🌿 ' + U.esc(U.tr('Fertilizing & Spraying')) + '</div>'
        + '<button class="sp-tab" style="flex-shrink:0;" onclick="sprayToggleLang()">' + (U.lang() === 'es' ? '🇺🇸 English' : '🇪🇸 Español') + '</button>'
      + '</div>';
    if (manager) {
      html += '<button class="sp-btn sp-btn-green" style="margin-bottom:12px;" onclick="sprayEditPlan(\'\',{propId:\'' + U.esc(propId) + '\',fromProperty:true,lockProp:true})">+ ' + U.esc(U.tr('Add Spray Schedule')) + '</button>';
    }
    if (!plans.length) html += '<div class="sp-muted" style="margin-bottom:8px;">' + U.esc(U.tr('No sprays on this property.')) + '</div>';
    html += plans.map(function (p) { return planHtml(p, manager); }).join('');
    html += historyHtml(propId);
    if (manager) {
      html += '<button class="sp-tab" style="margin-top:8px;" onclick="sprayShareProperty(\'' + U.esc(propId) + '\')">' + U.esc(U.tr('Share with customer')) + '</button>';
    }
    html += '</div>';
    return html;
  };
})();
