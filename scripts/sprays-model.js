// Fertilizing & Chemical Spraying — pure helpers. No Firebase, no DOM.
// A mix kit is the 3-photo recipe (product, measuring cup, spray jug) plus
// the exact amount. A plan assigns a kit to a property on a day/week
// interval. Completing a plan writes a log with a required photo and
// advances nextDueDate so the next visit stays on schedule.
//
// Loaded by index.html as a classic script (window.Sprays) and by tests
// via require.
(function (root) {
  var KIT_PREFIX = 'sk_';
  // Tank-cleaning kits stay in sprayKits with the same 3 photo slots.
  // The id prefix marks the category so live rules do not need a new field.
  var CLEAN_KIT_PREFIX = 'sk_tank';
  var PLAN_PREFIX = 'sp_';
  var LOG_PREFIX = 'sl_';
  var PHOTO_SLOTS = ['product', 'measure', 'jug'];
  var MAX_TEXT = 400;
  var MAX_NAME = 120;
  var MAX_CREW = 80;
  var CHECK_OUTCOMES = ['cleared', 'improving', 'needs_respray'];
  var LOG_KINDS = ['spray', 'check'];

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function todayISO(now) {
    var d = now ? new Date(now) : new Date();
    if (isNaN(d.getTime())) d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function validDate(iso) {
    return typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso);
  }

  function addDays(iso, n) {
    if (!validDate(iso)) return '';
    var p = iso.split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    d.setDate(d.getDate() + (Number(n) || 0));
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function daysBetween(a, b) {
    if (!validDate(a) || !validDate(b)) return 0;
    var pa = a.split('-'), pb = b.split('-');
    var da = Date.UTC(+pa[0], +pa[1] - 1, +pa[2]);
    var db = Date.UTC(+pb[0], +pb[1] - 1, +pb[2]);
    return Math.round((db - da) / 86400000);
  }

  function cleanText(s, max) {
    s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    if (max && s.length > max) s = s.slice(0, max);
    return s;
  }

  function hasMoney(s) {
    s = String(s || '');
    return /[$€£]/.test(s) || /\d+\.\d{2}/.test(s);
  }

  function newId(prefix) {
    var rand = Math.random().toString(36).slice(2, 10);
    return prefix + Date.now().toString(36) + rand;
  }

  function isCleanKit(kit) {
    var id = typeof kit === 'string' ? kit : (kit && kit.id);
    return typeof id === 'string' && id.indexOf(CLEAN_KIT_PREFIX) === 0;
  }

  function treatKits(list) {
    return (list || []).filter(function (k) { return k && !isCleanKit(k); });
  }

  function cleanKits(list) {
    return (list || []).filter(function (k) { return k && isCleanKit(k); });
  }

  function newKitId(kind) {
    return newId(kind === 'clean' ? CLEAN_KIT_PREFIX : KIT_PREFIX);
  }

  function photoUrl(p) {
    if (!p) return '';
    if (typeof p === 'string') return p;
    return p.url || '';
  }

  function photoOk(p) {
    if (!p) return false;
    if (typeof p === 'string') return p.length > 8;
    return !!(p.url && String(p.url).length > 8);
  }

  function kitPhotosReady(kit) {
    return !!(kit && photoOk(kit.photoProduct) && photoOk(kit.photoMeasure) && photoOk(kit.photoJug));
  }

  function intervalDaysOf(raw) {
    if (!raw) return 0;
    if (raw.intervalDays != null && raw.intervalDays !== '') {
      var d = Math.floor(Number(raw.intervalDays));
      if (isFinite(d) && d >= 0) return Math.min(d, 730);
    }
    if (raw.intervalWeeks != null && raw.intervalWeeks !== '') {
      var w = Math.floor(Number(raw.intervalWeeks));
      if (isFinite(w) && w >= 0) return Math.min(w * 7, 730);
    }
    return 0;
  }

  function checkAfterDaysOf(raw) {
    if (!raw || raw.checkAfterDays == null || raw.checkAfterDays === '') return 0;
    var d = Math.floor(Number(raw.checkAfterDays));
    if (!isFinite(d) || d < 0) return 0;
    return Math.min(d, 90);
  }

  function outcomeOf(raw) {
    var s = cleanText(raw, 40);
    return CHECK_OUTCOMES.indexOf(s) >= 0 ? s : '';
  }

  function logKindOf(raw) {
    var s = cleanText(raw, 20);
    return LOG_KINDS.indexOf(s) >= 0 ? s : '';
  }

  function kitNeedsTankClean(kit) {
    kit = kit || {};
    var blob = [kit.mixNotes, kit.mixNotesEs, kit.name, kit.nameEs].join(' ').toLowerCase();
    return /clean(?:ing)? (?:the )?tank|tank[- ]clean|rinse (?:the )?tank|limpi(?:ar|eza) (?:el )?tanque|enjuag(?:a|ar) (?:el )?tanque/.test(blob);
  }

  function normalizeKit(raw) {
    raw = raw || {};
    return {
      id: cleanText(raw.id, 40),
      name: cleanText(raw.name, MAX_NAME),
      nameEs: cleanText(raw.nameEs, MAX_NAME),
      chemicalName: cleanText(raw.chemicalName, MAX_NAME),
      chemicalNameEs: cleanText(raw.chemicalNameEs, MAX_NAME),
      amountText: cleanText(raw.amountText, 80),
      amountTextEs: cleanText(raw.amountTextEs, 80),
      jugName: cleanText(raw.jugName, MAX_NAME),
      jugNameEs: cleanText(raw.jugNameEs, MAX_NAME),
      mixNotes: cleanText(raw.mixNotes, MAX_TEXT),
      mixNotesEs: cleanText(raw.mixNotesEs, MAX_TEXT),
      photoProduct: raw.photoProduct || '',
      photoMeasure: raw.photoMeasure || '',
      photoJug: raw.photoJug || '',
      createdAt: cleanText(raw.createdAt, 40),
      createdBy: cleanText(raw.createdBy, 80),
      updatedAt: cleanText(raw.updatedAt, 40)
    };
  }

  function kitErrors(kit) {
    kit = normalizeKit(kit);
    var errors = [];
    if (!kit.name) errors.push('name');
    if (!kit.chemicalName) errors.push('chemicalName');
    if (!kit.amountText) errors.push('amountText');
    if (!kit.jugName) errors.push('jugName');
    ['name', 'nameEs', 'chemicalName', 'chemicalNameEs', 'amountText', 'amountTextEs',
      'jugName', 'jugNameEs', 'mixNotes', 'mixNotesEs'].forEach(function (k) {
      if (hasMoney(kit[k])) errors.push(k + '-money');
    });
    return errors;
  }

  function normalizePlan(raw) {
    raw = raw || {};
    var intervalDays = intervalDaysOf(raw);
    return {
      id: cleanText(raw.id, 40),
      propId: cleanText(raw.propId, 80),
      propName: cleanText(raw.propName, 200),
      kitId: cleanText(raw.kitId, 40),
      intervalDays: intervalDays,
      nextDueDate: validDate(raw.nextDueDate) ? raw.nextDueDate : '',
      targetArea: cleanText(raw.targetArea, MAX_TEXT),
      targetAreaEs: cleanText(raw.targetAreaEs, MAX_TEXT),
      notes: cleanText(raw.notes, MAX_TEXT),
      notesEs: cleanText(raw.notesEs, MAX_TEXT),
      postSprayRule: cleanText(raw.postSprayRule, MAX_TEXT),
      postSprayRuleEs: cleanText(raw.postSprayRuleEs, MAX_TEXT),
      active: raw.active === false ? false : true,
      lastCompletedAt: cleanText(raw.lastCompletedAt, 40),
      lastCompletedBy: cleanText(raw.lastCompletedBy, 80),
      assignedCrew: cleanText(raw.assignedCrew, MAX_CREW),
      checkAfterDays: checkAfterDaysOf(raw),
      nextCheckDate: validDate(raw.nextCheckDate) ? raw.nextCheckDate : '',
      lastCheckAt: cleanText(raw.lastCheckAt, 40),
      lastCheckBy: cleanText(raw.lastCheckBy, 80),
      lastCheckOutcome: outcomeOf(raw.lastCheckOutcome),
      lastCheckNotes: cleanText(raw.lastCheckNotes, MAX_TEXT),
      createdAt: cleanText(raw.createdAt, 40),
      createdBy: cleanText(raw.createdBy, 80),
      updatedAt: cleanText(raw.updatedAt, 40)
    };
  }

  function planErrors(plan) {
    plan = normalizePlan(plan);
    var errors = [];
    if (!plan.propId) errors.push('propId');
    if (!plan.kitId) errors.push('kitId');
    if (!plan.nextDueDate) errors.push('nextDueDate');
    ['propName', 'targetArea', 'targetAreaEs', 'notes', 'notesEs', 'postSprayRule', 'postSprayRuleEs',
      'assignedCrew', 'lastCheckNotes'].forEach(function (k) {
      if (hasMoney(plan[k])) errors.push(k + '-money');
    });
    if (plan.checkAfterDays < 0 || plan.checkAfterDays > 90) errors.push('checkAfterDays');
    return errors;
  }

  function statusOf(plan, today) {
    plan = normalizePlan(plan);
    today = validDate(today) ? today : todayISO();
    if (!plan.active) return 'inactive';
    if (!plan.nextDueDate) return 'upcoming';
    if (plan.nextDueDate < today) return 'overdue';
    if (plan.nextDueDate === today) return 'due';
    return 'upcoming';
  }

  function dueOrOverdue(plan, today) {
    var s = statusOf(plan, today);
    return s === 'due' || s === 'overdue';
  }

  function checkDueOrOverdue(plan, today) {
    plan = normalizePlan(plan);
    today = validDate(today) ? today : todayISO();
    if (!plan.active) return false;
    if (!plan.nextCheckDate) return false;
    return plan.nextCheckDate <= today;
  }

  function sprayDueOnDate(plan, routeDate) {
    plan = normalizePlan(plan);
    routeDate = validDate(routeDate) ? routeDate : todayISO();
    if (!plan.active || !plan.nextDueDate) return false;
    return plan.nextDueDate <= routeDate;
  }

  function nextDueAfterComplete(plan, completedDate) {
    plan = normalizePlan(plan);
    completedDate = validDate(completedDate) ? completedDate : todayISO();
    if (!plan.intervalDays) return '';
    return addDays(completedDate, plan.intervalDays);
  }

  function bilingual(en, es, lang) {
    en = cleanText(en, MAX_TEXT);
    es = cleanText(es, MAX_TEXT);
    if (lang === 'es' && es) return es;
    return en || es;
  }

  function kitLabel(kit, lang) {
    kit = normalizeKit(kit);
    return bilingual(kit.name, kit.nameEs, lang) || bilingual(kit.chemicalName, kit.chemicalNameEs, lang);
  }

  function normalizeLog(raw) {
    raw = raw || {};
    return {
      id: cleanText(raw.id, 40),
      planId: cleanText(raw.planId, 40),
      propId: cleanText(raw.propId, 80),
      propName: cleanText(raw.propName, 200),
      kitId: cleanText(raw.kitId, 40),
      kitName: cleanText(raw.kitName, MAX_NAME),
      completedAt: cleanText(raw.completedAt, 40),
      completedBy: cleanText(raw.completedBy, 80),
      completedDate: validDate(raw.completedDate) ? raw.completedDate : '',
      dueDateAtCompletion: validDate(raw.dueDateAtCompletion) ? raw.dueDateAtCompletion : '',
      photo: raw.photo || '',
      notes: cleanText(raw.notes, MAX_TEXT),
      notesEs: cleanText(raw.notesEs, MAX_TEXT),
      entryKind: logKindOf(raw.entryKind),
      outcome: outcomeOf(raw.outcome)
    };
  }

  function completePlan(plan, opts) {
    opts = opts || {};
    plan = normalizePlan(plan);
    var errors = [];
    if (!plan.id) errors.push('plan');
    if (!plan.active) errors.push('inactive');
    if (!photoOk(opts.photo)) errors.push('photo');
    if (hasMoney(opts.notes) || hasMoney(opts.notesEs)) errors.push('notes-money');
    if (errors.length) return { ok: false, errors: errors };
    var at = opts.at || new Date().toISOString();
    var date = validDate(opts.completedDate) ? opts.completedDate : todayISO(at);
    var by = cleanText(opts.by, 80) || 'Crew';
    var nextDue = nextDueAfterComplete(plan, date);
    var checkDays = plan.checkAfterDays || 0;
    var nextCheck = checkDays > 0 ? addDays(date, checkDays) : '';
    // One-time sprays with a follow-up stay active until the check is cleared.
    var stayActive = plan.intervalDays ? true : (checkDays > 0);
    var nextPlan = Object.assign({}, plan, {
      lastCompletedAt: at,
      lastCompletedBy: by,
      nextDueDate: nextDue || (plan.intervalDays ? plan.nextDueDate : (stayActive ? '' : plan.nextDueDate)),
      nextCheckDate: nextCheck,
      active: stayActive,
      updatedAt: at
    });
    var log = normalizeLog({
      id: opts.logId || newId(LOG_PREFIX),
      planId: plan.id,
      propId: plan.propId,
      propName: plan.propName,
      kitId: plan.kitId,
      kitName: cleanText(opts.kitName, MAX_NAME),
      completedAt: at,
      completedBy: by,
      completedDate: date,
      dueDateAtCompletion: plan.nextDueDate,
      photo: opts.photo,
      notes: opts.notes,
      notesEs: opts.notesEs,
      entryKind: 'spray',
      outcome: ''
    });
    return { ok: true, plan: nextPlan, log: log };
  }

  function logFollowUpCheck(plan, opts) {
    opts = opts || {};
    plan = normalizePlan(plan);
    var errors = [];
    var outcome = outcomeOf(opts.outcome);
    if (!plan.id) errors.push('plan');
    if (!plan.active) errors.push('inactive');
    if (!photoOk(opts.photo)) errors.push('photo');
    if (!outcome) errors.push('outcome');
    if (hasMoney(opts.notes) || hasMoney(opts.notesEs)) errors.push('notes-money');
    if (errors.length) return { ok: false, errors: errors };
    var at = opts.at || new Date().toISOString();
    var date = validDate(opts.completedDate) ? opts.completedDate : todayISO(at);
    var by = cleanText(opts.by, 80) || 'Crew';
    var notes = cleanText(opts.notes, MAX_TEXT);
    var notesEs = cleanText(opts.notesEs, MAX_TEXT);
    var nextPlan = Object.assign({}, plan, {
      lastCheckAt: at,
      lastCheckBy: by,
      lastCheckOutcome: outcome,
      lastCheckNotes: notes || notesEs,
      nextCheckDate: '',
      updatedAt: at
    });
    if (outcome === 'cleared' && !plan.intervalDays) {
      nextPlan.active = false;
    }
    if (outcome === 'needs_respray') {
      nextPlan.nextDueDate = date;
      nextPlan.active = true;
    }
    var log = normalizeLog({
      id: opts.logId || newId(LOG_PREFIX),
      planId: plan.id,
      propId: plan.propId,
      propName: plan.propName,
      kitId: plan.kitId,
      kitName: cleanText(opts.kitName, MAX_NAME),
      completedAt: at,
      completedBy: by,
      completedDate: date,
      dueDateAtCompletion: plan.nextCheckDate || plan.nextDueDate,
      photo: opts.photo,
      notes: notes,
      notesEs: notesEs,
      entryKind: 'check',
      outcome: outcome
    });
    return { ok: true, plan: nextPlan, log: log };
  }

  function crewKeys(route, crewList) {
    var keys = [];
    function add(v) {
      v = cleanText(v, MAX_CREW).toLowerCase();
      if (v && keys.indexOf(v) < 0) keys.push(v);
    }
    if (!route) return keys;
    add(route.crewId);
    add(route.crewName);
    add(route.assignedCrew);
    var id = cleanText(route.crewId, MAX_CREW);
    (crewList || []).forEach(function (c) {
      if (!c) return;
      if (id && c.id === id) {
        add(c.id);
        add(c.name);
      }
    });
    return keys;
  }

  function assignedCrewMatches(plan, route, crewList) {
    plan = normalizePlan(plan);
    var assigned = cleanText(plan.assignedCrew, MAX_CREW).toLowerCase();
    if (!assigned) return true;
    return crewKeys(route, crewList).indexOf(assigned) >= 0;
  }

  function stopPlanIds(stop) {
    if (!stop || !Array.isArray(stop.sprayPlanIds)) return [];
    var out = [];
    var seen = {};
    stop.sprayPlanIds.forEach(function (id) {
      var clean = cleanText(id, 40);
      if (!clean || seen[clean]) return;
      seen[clean] = true;
      out.push(clean);
    });
    return out;
  }

  // A plan is for THIS truck when:
  // - the stop lists the plan id, or
  // - assignedCrew is blank (any crew servicing that property), or
  // - assignedCrew matches the route lead / crew key.
  // If the stop lists sprayPlanIds, only those ids are in scope for the stop.
  function planVisibleOnStop(plan, stop, route, crewList) {
    plan = normalizePlan(plan);
    if (!plan.active || !stop) return false;
    if (stop.propId && plan.propId && plan.propId !== stop.propId) return false;
    var ids = stopPlanIds(stop);
    if (ids.length) return ids.indexOf(plan.id) >= 0;
    if (!plan.assignedCrew) return true;
    return assignedCrewMatches(plan, route, crewList);
  }

  function routeStops(route, stops) {
    if (Array.isArray(stops) && stops.length) return stops;
    return (route && Array.isArray(route.stops)) ? route.stops : [];
  }

  function loadOutForRoute(route, plans, opts) {
    opts = opts || {};
    var date = validDate(opts.date) ? opts.date : ((route && validDate(route.date)) ? route.date : todayISO());
    var crewList = opts.crew || [];
    var stops = routeStops(route, opts.stops);
    var sprays = [];
    var checks = [];
    var seenSpray = {};
    var seenCheck = {};
    stops.forEach(function (stop) {
      (plans || []).forEach(function (raw) {
        var plan = normalizePlan(raw);
        if (!planVisibleOnStop(plan, stop, route, crewList)) return;
        var row = { plan: plan, stop: stop, propId: stop.propId || plan.propId, propName: plan.propName };
        if (sprayDueOnDate(plan, date) && !seenSpray[plan.id]) {
          seenSpray[plan.id] = true;
          sprays.push(row);
        }
        if (checkDueOrOverdue(plan, date) && !seenCheck[plan.id]) {
          seenCheck[plan.id] = true;
          checks.push(row);
        }
      });
    });
    return { date: date, sprays: sprays, checks: checks };
  }

  function dueChecksForProperty(plans, propId, today) {
    return plansForProperty(plans, propId).filter(function (p) { return checkDueOrOverdue(p, today); });
  }

  function plansForProperty(plans, propId) {
    return (plans || []).filter(function (p) { return p && p.propId === propId && p.active !== false; });
  }

  // Manager property screens also list paused rows so they can resume or edit.
  function allPlansForProperty(plans, propId) {
    return (plans || []).filter(function (p) { return p && p.propId === propId; });
  }

  function logsForProperty(logs, propId, limit) {
    var rows = (logs || []).filter(function (l) { return l && l.propId === propId; })
      .slice()
      .sort(function (a, b) { return String(b.completedAt || b.completedDate || '').localeCompare(String(a.completedAt || a.completedDate || '')); });
    var n = Math.floor(Number(limit));
    if (isFinite(n) && n > 0) rows = rows.slice(0, n);
    return rows;
  }

  function duePlansForProperty(plans, propId, today) {
    return plansForProperty(plans, propId).filter(function (p) { return dueOrOverdue(p, today); });
  }

  function sortPlans(plans, today) {
    today = validDate(today) ? today : todayISO();
    var rank = { overdue: 0, due: 1, upcoming: 2, inactive: 3 };
    return (plans || []).slice().sort(function (a, b) {
      var sa = statusOf(a, today), sb = statusOf(b, today);
      if (rank[sa] !== rank[sb]) return rank[sa] - rank[sb];
      var da = a.nextDueDate || '9999-99-99', db = b.nextDueDate || '9999-99-99';
      if (da !== db) return da < db ? -1 : 1;
      return String(a.propName || '').localeCompare(String(b.propName || ''));
    });
  }

  function summarize(plans, today) {
    today = validDate(today) ? today : todayISO();
    var out = { overdue: 0, due: 0, upcoming: 0, active: 0 };
    (plans || []).forEach(function (p) {
      var s = statusOf(p, today);
      if (s === 'inactive') return;
      out.active += 1;
      if (out[s] != null) out[s] += 1;
    });
    return out;
  }

  function kitPhotoPath(kitId, slot, rand) {
    slot = PHOTO_SLOTS.indexOf(slot) >= 0 ? slot : 'product';
    rand = String(rand || 'xxxxxxxx').replace(/[^a-z0-9]/g, '').slice(0, 16) || 'xxxxxxxx';
    return 'sprays/kits/' + kitId + '/' + slot + '_' + rand + '.jpg';
  }

  function logPhotoPath(logId, rand) {
    rand = String(rand || 'xxxxxxxx').replace(/[^a-z0-9]/g, '').slice(0, 16) || 'xxxxxxxx';
    return 'sprays/logs/' + logId + '/done_' + rand + '.jpg';
  }

  function dataUrlBytes(dataUrl) {
    var s = String(dataUrl || '');
    var i = s.indexOf(',');
    var b64 = i >= 0 ? s.slice(i + 1) : s;
    return Math.floor(b64.length * 3 / 4);
  }

  var GUIDE = {
    en: {
      title: 'How to spray properly',
      sections: [
        {
          heading: 'Before mixing',
          items: [
            'Read the product label. Use only the chemical and amount shown on this card.',
            'Wear gloves, eye protection, long sleeves, long pants, and boots.',
            'Check wind and rain. Do not spray in high wind or right before heavy rain.'
          ]
        },
        {
          heading: 'Mixing',
          items: [
            'Fill the spray jug halfway with water first.',
            'Measure the exact chemical with the measuring cup shown. Fill only to the line.',
            'Add the chemical, then top off with water. Cap the jug and gently shake.',
            'Never mix stronger than the amount shown on this card.'
          ]
        },
        {
          heading: 'Spraying',
          items: [
            'Walk at a steady pace. Spray an even fan with a little overlap.',
            'Do not leave missed strips, and do not double-spray a spot (that can burn the turf).',
            'Keep the wand low so spray does not drift onto pools, patios, driveways, cars, or flowers.'
          ]
        },
        {
          heading: 'After spraying',
          items: [
            'Follow the property post-spray rule (irrigation hold, and keep people and pets off until dry).',
            'Triple-rinse empty containers and the measuring cup back into the tank when the label allows.',
            'Rinse the sprayer before switching to a different chemical.',
            'Wash your hands, gloves, and any skin that touched the mix.'
          ]
        },
        {
          heading: 'Tank Cleaning',
          items: [
            'Drain leftover mix safely. Do not dump it on soil, drains, sidewalks, or plants.',
            'Rinse the tank, pump, hose, wand, and nozzle with clean water.',
            'Add the tank-cleaning chemical shown on this card at the shown measurement.',
            'Fill the tank and agitate so the cleaner reaches every surface.',
            'Flush the cleaner through the hose, wand, and nozzle.',
            'Rinse thoroughly with clean water, especially before switching between herbicide and fungicide or fertilizer.'
          ]
        }
      ]
    },
    es: {
      title: 'Cómo rociar correctamente',
      sections: [
        {
          heading: 'Antes de mezclar',
          items: [
            'Lee la etiqueta del producto. Usa solo el químico y la cantidad que muestra esta tarjeta.',
            'Usa guantes, protección para los ojos, mangas largas, pantalones largos y botas.',
            'Revisa el viento y la lluvia. No rocíes con mucho viento ni justo antes de lluvia fuerte.'
          ]
        },
        {
          heading: 'Mezcla',
          items: [
            'Primero llena el galón hasta la mitad con agua.',
            'Mide el químico exacto con el vaso medidor que se muestra. Llena solo hasta la línea.',
            'Agrega el químico y luego termina de llenar con agua. Tapa el galón y agítalo con cuidado.',
            'Nunca mezcles más fuerte que la cantidad de esta tarjeta.'
          ]
        },
        {
          heading: 'Al rociar',
          items: [
            'Camina a un paso constante. Rocía un abanico parejo con un poco de traslape.',
            'No dejes franjas sin rociar, y no pases dos veces por el mismo lugar (puede quemar el césped).',
            'Mantén la varilla baja para que el rocío no llegue a piscinas, patios, entradas, carros o flores.'
          ]
        },
        {
          heading: 'Después de rociar',
          items: [
            'Sigue la regla de la propiedad (riego apagado, y personas y mascotas fuera hasta que se seque).',
            'Enjuaga tres veces los envases vacíos y el vaso medidor hacia el tanque cuando la etiqueta lo permita.',
            'Enjuaga la bomba antes de cambiar a otro químico.',
            'Lávate las manos, los guantes y cualquier piel que tocó la mezcla.'
          ]
        },
        {
          heading: 'Limpieza del tanque',
          items: [
            'Vacía la mezcla sobrante con cuidado. No la tires en tierra, drenajes, banquetas o plantas.',
            'Enjuaga el tanque, la bomba, la manguera, la varilla y la boquilla con agua limpia.',
            'Agrega el químico de limpieza del tanque que muestra esta tarjeta, en la medida indicada.',
            'Llena el tanque y agítalo para que el limpiador llegue a todas las superficies.',
            'Pasa el limpiador por la manguera, la varilla y la boquilla.',
            'Enjuaga muy bien con agua limpia, sobre todo antes de cambiar entre herbicida y fungicida o fertilizante.'
          ]
        }
      ]
    }
  };

  var api = {
    KIT_PREFIX: KIT_PREFIX,
    CLEAN_KIT_PREFIX: CLEAN_KIT_PREFIX,
    PLAN_PREFIX: PLAN_PREFIX,
    LOG_PREFIX: LOG_PREFIX,
    PHOTO_SLOTS: PHOTO_SLOTS,
    CHECK_OUTCOMES: CHECK_OUTCOMES,
    MAX_PHOTO_BYTES: 1500 * 1024,
    todayISO: todayISO,
    validDate: validDate,
    addDays: addDays,
    daysBetween: daysBetween,
    cleanText: cleanText,
    hasMoney: hasMoney,
    newId: newId,
    isCleanKit: isCleanKit,
    treatKits: treatKits,
    cleanKits: cleanKits,
    newKitId: newKitId,
    photoUrl: photoUrl,
    photoOk: photoOk,
    kitPhotosReady: kitPhotosReady,
    intervalDaysOf: intervalDaysOf,
    checkAfterDaysOf: checkAfterDaysOf,
    kitNeedsTankClean: kitNeedsTankClean,
    normalizeKit: normalizeKit,
    kitErrors: kitErrors,
    normalizePlan: normalizePlan,
    planErrors: planErrors,
    statusOf: statusOf,
    dueOrOverdue: dueOrOverdue,
    checkDueOrOverdue: checkDueOrOverdue,
    sprayDueOnDate: sprayDueOnDate,
    nextDueAfterComplete: nextDueAfterComplete,
    bilingual: bilingual,
    kitLabel: kitLabel,
    normalizeLog: normalizeLog,
    completePlan: completePlan,
    logFollowUpCheck: logFollowUpCheck,
    assignedCrewMatches: assignedCrewMatches,
    planVisibleOnStop: planVisibleOnStop,
    loadOutForRoute: loadOutForRoute,
    dueChecksForProperty: dueChecksForProperty,
    plansForProperty: plansForProperty,
    allPlansForProperty: allPlansForProperty,
    logsForProperty: logsForProperty,
    duePlansForProperty: duePlansForProperty,
    sortPlans: sortPlans,
    summarize: summarize,
    kitPhotoPath: kitPhotoPath,
    logPhotoPath: logPhotoPath,
    dataUrlBytes: dataUrlBytes,
    GUIDE: GUIDE
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Sprays = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
