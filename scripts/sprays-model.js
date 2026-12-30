// Fertilizing & Chemical Spraying — pure helpers. No Firebase, no DOM.
// A mix kit is the 3-photo recipe (product, measuring cup, spray jug) plus
// the exact amount. A plan assigns a kit to a property on a day/week
// interval. Completing a plan writes a log with a required photo and
// advances nextDueDate so the next visit stays on schedule. Bot and
// manager manual records may omit the photo.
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
  var TREATMENT_TYPES = ['fertilization', 'fungicide', 'pest', 'herbicide', 'other'];
  var EMAIL_STATUSES = ['pending', 'skipped', 'sent', 'review'];
  var AREA_CHIPS = [
    { id: 'lawn', en: 'Lawn', es: 'Césped' },
    { id: 'shrubs', en: 'Shrubs', es: 'Arbustos' },
    { id: 'palms', en: 'Palms', es: 'Palmas' },
    { id: 'beds', en: 'Beds', es: 'Jardineras' }
  ];
  var TOKEN_RE = /^[a-zA-Z0-9_-]{32,96}$/;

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

  function treatmentTypeOf(raw) {
    var s = cleanText(raw, 20);
    return TREATMENT_TYPES.indexOf(s) >= 0 ? s : '';
  }

  function emailStatusOf(raw) {
    var s = cleanText(raw, 20);
    return EMAIL_STATUSES.indexOf(s) >= 0 ? s : '';
  }

  function inferTreatmentType(kit, plan) {
    kit = kit || {};
    plan = plan || {};
    var blob = [kit.name, kit.nameEs, kit.chemicalName, kit.chemicalNameEs, kit.mixNotes, plan.notes, plan.targetArea].join(' ').toLowerCase();
    if (/fungicid|strobe|azoxy/.test(blob)) return 'fungicide';
    if (/fertiliz|granular turf|24-0-11/.test(blob)) return 'fertilization';
    if (/herbicide|weed|broadleaf/.test(blob)) return 'herbicide';
    if (/pest|insect|bifenthrin/.test(blob)) return 'pest';
    return 'other';
  }

  function tokenOk(token) {
    return typeof token === 'string' && TOKEN_RE.test(token);
  }

  function newShareToken() {
    var chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-';
    var bytes = [];
    var i;
    try {
      if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
        var buf = new Uint8Array(32);
        crypto.getRandomValues(buf);
        for (i = 0; i < 32; i++) bytes.push(buf[i]);
      }
    } catch (e) {}
    while (bytes.length < 32) bytes.push(Math.floor(Math.random() * 256));
    var out = '';
    for (i = 0; i < 32; i++) out += chars.charAt(bytes[i] % chars.length);
    return out;
  }

  // Customer-facing names drop internal crew suffixes such as
  // "Phil Swift (JOINT JOB — 5 people)". An explicit customerDisplayName
  // or portalName on the property wins when the manager set one.
  function customerDisplayName(propOrName) {
    var raw = '';
    if (propOrName && typeof propOrName === 'object') {
      raw = cleanText(propOrName.customerDisplayName || propOrName.portalName, 200)
        || cleanText(propOrName.name || propOrName.propName, 200);
    } else {
      raw = cleanText(propOrName, 200);
    }
    var stripped = raw.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
    return stripped || raw;
  }

  function snapshotMoneyError(snap) {
    snap = snap || {};
    var keys = ['chemicalName', 'chemicalNameEs', 'activeIngredient', 'treatedArea', 'treatedAreaEs', 'careNote', 'careNoteEs'];
    for (var i = 0; i < keys.length; i++) {
      if (hasMoney(snap[keys[i]])) return keys[i] + '-money';
    }
    return '';
  }

  function customerSnapshot(plan, kit, opts, date) {
    plan = plan || {};
    kit = kit ? normalizeKit(kit) : {};
    opts = opts || {};
    date = validDate(date) ? date : todayISO();
    var checkDays = checkAfterDaysOf(plan);
    var nextCheck = validDate(opts.nextCheckDate) ? opts.nextCheckDate : (checkDays > 0 ? addDays(date, checkDays) : '');
    return {
      chemicalName: cleanText(opts.chemicalName, MAX_NAME) || kit.chemicalName || cleanText(opts.kitName, MAX_NAME),
      chemicalNameEs: cleanText(opts.chemicalNameEs, MAX_NAME) || kit.chemicalNameEs || '',
      activeIngredient: cleanText(opts.activeIngredient, MAX_TEXT),
      treatmentType: treatmentTypeOf(opts.treatmentType) || inferTreatmentType(kit, plan),
      treatedArea: cleanText(opts.treatedArea, MAX_TEXT) || cleanText(plan.targetArea, MAX_TEXT),
      treatedAreaEs: cleanText(opts.treatedAreaEs, MAX_TEXT) || cleanText(plan.targetAreaEs, MAX_TEXT),
      careNote: cleanText(opts.careNote, MAX_TEXT) || cleanText(plan.postSprayRule, MAX_TEXT),
      careNoteEs: cleanText(opts.careNoteEs, MAX_TEXT) || cleanText(plan.postSprayRuleEs, MAX_TEXT),
      nextCheckDate: nextCheck
    };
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
      outcome: outcomeOf(raw.outcome),
      chemicalName: cleanText(raw.chemicalName, MAX_NAME),
      chemicalNameEs: cleanText(raw.chemicalNameEs, MAX_NAME),
      activeIngredient: cleanText(raw.activeIngredient, MAX_TEXT),
      treatmentType: treatmentTypeOf(raw.treatmentType),
      treatedArea: cleanText(raw.treatedArea, MAX_TEXT),
      treatedAreaEs: cleanText(raw.treatedAreaEs, MAX_TEXT),
      careNote: cleanText(raw.careNote, MAX_TEXT),
      careNoteEs: cleanText(raw.careNoteEs, MAX_TEXT),
      nextCheckDate: validDate(raw.nextCheckDate) ? raw.nextCheckDate : '',
      homeownerEmailStatus: emailStatusOf(raw.homeownerEmailStatus),
      homeownerEmailSentAt: cleanText(raw.homeownerEmailSentAt, 40)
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
    var kit = opts.kit ? normalizeKit(opts.kit) : { id: plan.kitId };
    var at = opts.at || new Date().toISOString();
    var date = validDate(opts.completedDate) ? opts.completedDate : todayISO(at);
    var snap = customerSnapshot(plan, kit, opts, date);
    var moneyKey = snapshotMoneyError(snap);
    if (moneyKey) errors.push(moneyKey);
    if (errors.length) return { ok: false, errors: errors };
    var by = cleanText(opts.by, 80) || 'Crew';
    var nextDue = nextDueAfterComplete(plan, date);
    var checkDays = plan.checkAfterDays || 0;
    var nextCheck = snap.nextCheckDate || (checkDays > 0 ? addDays(date, checkDays) : '');
    snap.nextCheckDate = nextCheck;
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
    var clean = isCleanKit(kit.id || plan.kitId);
    var log = normalizeLog(Object.assign({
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
      outcome: '',
      homeownerEmailStatus: clean ? 'skipped' : 'pending',
      homeownerEmailSentAt: ''
    }, snap));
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
      outcome: outcome,
      homeownerEmailStatus: 'skipped',
      homeownerEmailSentAt: ''
    });
    return { ok: true, plan: nextPlan, log: log };
  }

  function shareItemKey(item) {
    item = item || {};
    return [item.completedDate || '', item.chemicalName || '', item.treatedArea || ''].join('|');
  }

  function foldName(s) {
    return cleanText(s, MAX_NAME).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function distinctiveTokens(folded) {
    return String(folded || '').split(' ').filter(function (t) {
      return t.length >= 5 && !/^(fungicide|fertilizer|fertilization|granular|treatment|lawn|spray|gallon|herbicide)$/.test(t);
    });
  }

  function namesOverlap(a, b) {
    a = foldName(a);
    b = foldName(b);
    if (!a || !b) return false;
    if (a === b) return true;
    var da = distinctiveTokens(a);
    var db = distinctiveTokens(b);
    if (da.some(function (t) { return b.indexOf(t) >= 0; })) return true;
    if (db.some(function (t) { return a.indexOf(t) >= 0; })) return true;
    var codes = a.split(' ').filter(function (t) { return /\d/.test(t) && t.length >= 2; });
    return codes.some(function (t) { return b.indexOf(t) >= 0; });
  }

  function keyHasToken(key, token) {
    token = cleanText(token, 80).toLowerCase();
    if (!token || token.length < 4) return false;
    return String(key || '').toLowerCase().indexOf(token) >= 0;
  }

  // Same calendar day plus a shared chemical, kit id, or product slug.
  // Bot share keys look like "<propId>|2026-12-29|sk_safari1gal" or
  // "2026-12-29|Strobe 50WDG — 1 Gal Lawn Fungicide|".
  function sameTreatment(a, b) {
    a = a || {};
    b = b || {};
    var da = validDate(a.completedDate) ? a.completedDate : '';
    var db = validDate(b.completedDate) ? b.completedDate : '';
    if (!da || da !== db) return false;
    var ka = shareItemKey(a);
    var kb = shareItemKey(b);
    if (ka === kb && (a.chemicalName || a.treatedArea || b.chemicalName || b.treatedArea)) return true;
    if (a.kitId && (keyHasToken(b.key, a.kitId) || keyHasToken(b.chemicalName, a.kitId))) return true;
    if (b.kitId && (keyHasToken(a.key, b.kitId) || keyHasToken(a.chemicalName, b.kitId))) return true;
    if (namesOverlap(a.chemicalName || a.kitName, b.chemicalName || b.kitName)) return true;
    var slugA = String(a.key || '').split('|').pop();
    var slugB = String(b.key || '').split('|').pop();
    if (slugA && namesOverlap(slugA.replace(/[-_]/g, ' '), b.chemicalName || b.kitName || '')) return true;
    if (slugB && namesOverlap(slugB.replace(/[-_]/g, ' '), a.chemicalName || a.kitName || '')) return true;
    if (slugA && slugB && foldName(slugA) && foldName(slugA) === foldName(slugB)) return true;
    return false;
  }

  function normalizeShareItem(raw) {
    raw = raw || {};
    var item = {
      completedDate: validDate(raw.completedDate) ? raw.completedDate : '',
      treatmentType: treatmentTypeOf(raw.treatmentType) || 'other',
      treatedArea: cleanText(raw.treatedArea, MAX_TEXT),
      treatedAreaEs: cleanText(raw.treatedAreaEs, MAX_TEXT),
      chemicalName: cleanText(raw.chemicalName, MAX_NAME),
      chemicalNameEs: cleanText(raw.chemicalNameEs, MAX_NAME),
      activeIngredient: cleanText(raw.activeIngredient, MAX_TEXT),
      careNote: cleanText(raw.careNote, MAX_TEXT),
      careNoteEs: cleanText(raw.careNoteEs, MAX_TEXT),
      nextCheckDate: validDate(raw.nextCheckDate) ? raw.nextCheckDate : ''
    };
    var given = cleanText(raw.key, 400);
    item.key = given || shareItemKey(item);
    return item;
  }

  function shareItemFromLog(log) {
    log = normalizeLog(log);
    if (log.entryKind === 'check') return null;
    if (isCleanKit(log.kitId)) return null;
    if (!log.completedDate) return null;
    return normalizeShareItem({
      completedDate: log.completedDate,
      treatmentType: log.treatmentType || 'other',
      treatedArea: log.treatedArea,
      treatedAreaEs: log.treatedAreaEs,
      chemicalName: log.chemicalName || log.kitName,
      chemicalNameEs: log.chemicalNameEs,
      activeIngredient: log.activeIngredient,
      careNote: log.careNote,
      careNoteEs: log.careNoteEs,
      nextCheckDate: log.nextCheckDate
    });
  }

  function mergeShareItems(existing, incoming) {
    var rows = [];
    function add(raw, keepExisting) {
      var item = normalizeShareItem(raw);
      if (!item.completedDate) return;
      for (var i = 0; i < rows.length; i++) {
        if (sameTreatment(rows[i], item) || (rows[i].key && item.key && rows[i].key === item.key)) {
          if (!keepExisting) rows[i] = item;
          return;
        }
      }
      rows.push(item);
    }
    (existing || []).forEach(function (row) { add(row, true); });
    (incoming || []).forEach(function (row) { add(row, true); });
    return rows.sort(function (a, b) {
      return String(b.completedDate || '').localeCompare(String(a.completedDate || ''));
    });
  }

  function shareItemsFromDoc(doc) {
    doc = doc || {};
    return mergeShareItems(
      [].concat(doc.latest ? [doc.latest] : [], Array.isArray(doc.history) ? doc.history : []),
      []
    );
  }

  function shareHasMoney(doc) {
    doc = doc || {};
    if (hasMoney(doc.displayName) || hasMoney(doc.address)) return true;
    var rows = [];
    if (doc.latest) rows.push(doc.latest);
    (doc.history || []).forEach(function (row) { rows.push(row); });
    for (var i = 0; i < rows.length; i++) {
      if (snapshotMoneyError(rows[i])) return true;
    }
    return false;
  }

  function normalizeShare(raw) {
    raw = raw || {};
    var latest = raw.latest ? normalizeShareItem(raw.latest) : null;
    if (latest && !latest.completedDate) latest = null;
    var history = mergeShareItems([], raw.history || []);
    return {
      displayName: customerDisplayName({ customerDisplayName: raw.displayName, name: raw.displayName }),
      address: cleanText(raw.address, 300),
      latest: latest,
      history: history,
      updatedAt: cleanText(raw.updatedAt, 40),
      revoked: raw.revoked === true
    };
  }

  function buildTreatmentShare(prop, logs, opts) {
    opts = opts || {};
    prop = prop || {};
    var incoming = [];
    (logs || []).forEach(function (log) {
      if (!log || (prop.id && log.propId !== prop.id)) return;
      var item = shareItemFromLog(log);
      if (item) incoming.push(item);
    });
    var existing = opts.existing || {};
    var items = mergeShareItems(shareItemsFromDoc(existing), incoming);
    var doc = {
      displayName: customerDisplayName(prop) || cleanText(opts.displayName, 200),
      address: cleanText(prop.address || opts.address, 300),
      latest: items[0] || null,
      history: items.slice(1),
      updatedAt: cleanText(opts.updatedAt, 40) || new Date().toISOString(),
      revoked: false
    };
    if (shareHasMoney(doc)) return { ok: false, errors: ['money'] };
    return { ok: true, doc: doc };
  }

  // Read must succeed before a republish. A missing doc is fine; a failed
  // read is not, or a share-only history would be wiped.
  function planSharePublish(prop, logs, read, opts) {
    if (!read || read.ok !== true) return { ok: false, skip: true, errors: ['unreadable'] };
    opts = Object.assign({}, opts || {}, { existing: read.exists ? (read.doc || {}) : {} });
    return buildTreatmentShare(prop, logs, opts);
  }

  // Bot / manager manual record. Photo, plan, and kit are optional so a
  // property with no spray schedule can still keep a completed treatment.
  // homeownerEmailStatus stays skipped so a later review does not email again.
  function recordManualTreatment(opts) {
    opts = opts || {};
    var errors = [];
    var propId = cleanText(opts.propId, 80);
    if (!propId) errors.push('propId');
    var date = validDate(opts.completedDate) ? opts.completedDate : todayISO(opts.at);
    if (!date) errors.push('date');
    var chemical = cleanText(opts.chemicalName || opts.kitName, MAX_NAME);
    if (!chemical) errors.push('chemicalName');
    if (hasMoney(opts.notes) || hasMoney(opts.notesEs) || hasMoney(chemical)
      || hasMoney(opts.treatedArea) || hasMoney(opts.careNote)) errors.push('money');
    if (errors.length) return { ok: false, errors: errors };
    var at = opts.at || new Date().toISOString();
    var log = normalizeLog({
      id: opts.logId || newId(LOG_PREFIX),
      planId: cleanText(opts.planId, 40),
      propId: propId,
      propName: cleanText(opts.propName, 200),
      kitId: cleanText(opts.kitId, 40),
      kitName: cleanText(opts.kitName || chemical, MAX_NAME),
      completedAt: at,
      completedBy: cleanText(opts.by, 80) || 'Manager',
      completedDate: date,
      dueDateAtCompletion: validDate(opts.dueDateAtCompletion) ? opts.dueDateAtCompletion : '',
      photo: opts.photo || '',
      notes: opts.notes,
      notesEs: opts.notesEs,
      entryKind: 'spray',
      outcome: '',
      chemicalName: chemical,
      chemicalNameEs: opts.chemicalNameEs,
      activeIngredient: opts.activeIngredient,
      treatmentType: treatmentTypeOf(opts.treatmentType) || 'other',
      treatedArea: opts.treatedArea,
      treatedAreaEs: opts.treatedAreaEs,
      careNote: opts.careNote,
      careNoteEs: opts.careNoteEs,
      nextCheckDate: opts.nextCheckDate,
      homeownerEmailStatus: 'skipped',
      homeownerEmailSentAt: ''
    });
    return { ok: true, log: log };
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

  // A spray is for THIS truck when:
  // - the stop lists the plan id, or
  // - assignedCrew is blank (any crew servicing that property), or
  // - assignedCrew matches the route lead / crew key.
  // If the stop lists sprayPlanIds, only those ids are in scope for the stop.
  // Follow-up checks use checkVisibleOnStop instead: any crew visiting the
  // property can inspect, even when assignedCrew is another truck.
  function planVisibleOnStop(plan, stop, route, crewList) {
    plan = normalizePlan(plan);
    if (!plan.active || !stop) return false;
    if (stop.propId && plan.propId && plan.propId !== stop.propId) return false;
    var ids = stopPlanIds(stop);
    if (ids.length) return ids.indexOf(plan.id) >= 0;
    if (!plan.assignedCrew) return true;
    return assignedCrewMatches(plan, route, crewList);
  }

  // Any crew visiting this property can see a due follow-up check.
  // assignedCrew and sprayPlanIds do not hide the photo inspection.
  function checkVisibleOnStop(plan, stop) {
    plan = normalizePlan(plan);
    if (!plan.active || !stop) return false;
    if (!stop.propId || !plan.propId) return false;
    return plan.propId === stop.propId;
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
        var row = { plan: plan, stop: stop, propId: stop.propId || plan.propId, propName: plan.propName };
        if (planVisibleOnStop(plan, stop, route, crewList) && sprayDueOnDate(plan, date) && !seenSpray[plan.id]) {
          seenSpray[plan.id] = true;
          sprays.push(row);
        }
        if (checkVisibleOnStop(plan, stop) && checkDueOrOverdue(plan, date) && !seenCheck[plan.id]) {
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

  function shareItemAsHistoryRow(item, propId) {
    item = normalizeShareItem(item);
    return {
      id: 'share:' + (item.key || shareItemKey(item)),
      propId: propId || '',
      planId: '',
      kitId: item.kitId || '',
      kitName: item.chemicalName || item.kitName || '',
      chemicalName: item.chemicalName || '',
      chemicalNameEs: item.chemicalNameEs || '',
      treatedArea: item.treatedArea || '',
      treatedAreaEs: item.treatedAreaEs || '',
      careNote: item.careNote || '',
      completedDate: item.completedDate,
      completedAt: item.completedDate,
      completedBy: '',
      photo: '',
      notes: '',
      notesEs: '',
      entryKind: 'spray',
      treatmentType: item.treatmentType,
      manual: true,
      source: 'share'
    };
  }

  // Manager property history: crew / manual sprayLogs plus share-only rows
  // the bot already wrote. Newest first. A share item that matches a log
  // is omitted so the same treatment is not listed twice.
  function historyForProperty(logs, share, propId, limit) {
    var rows = logsForProperty(logs, propId);
    shareItemsFromDoc(share).forEach(function (item) {
      var matched = rows.some(function (log) {
        if (log.entryKind === 'check') return false;
        return sameTreatment({
          completedDate: log.completedDate,
          chemicalName: log.chemicalName || log.kitName,
          kitName: log.kitName,
          treatedArea: log.treatedArea,
          kitId: log.kitId,
          key: ''
        }, item);
      });
      if (!matched) rows.push(shareItemAsHistoryRow(item, propId));
    });
    rows.sort(function (a, b) {
      return String(b.completedAt || b.completedDate || '').localeCompare(String(a.completedAt || a.completedDate || ''));
    });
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
    TREATMENT_TYPES: TREATMENT_TYPES,
    EMAIL_STATUSES: EMAIL_STATUSES,
    AREA_CHIPS: AREA_CHIPS,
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
    treatmentTypeOf: treatmentTypeOf,
    emailStatusOf: emailStatusOf,
    inferTreatmentType: inferTreatmentType,
    tokenOk: tokenOk,
    newShareToken: newShareToken,
    customerDisplayName: customerDisplayName,
    customerSnapshot: customerSnapshot,
    shareItemFromLog: shareItemFromLog,
    mergeShareItems: mergeShareItems,
    shareItemsFromDoc: shareItemsFromDoc,
    sameTreatment: sameTreatment,
    normalizeShare: normalizeShare,
    buildTreatmentShare: buildTreatmentShare,
    planSharePublish: planSharePublish,
    recordManualTreatment: recordManualTreatment,
    shareHasMoney: shareHasMoney,
    assignedCrewMatches: assignedCrewMatches,
    planVisibleOnStop: planVisibleOnStop,
    checkVisibleOnStop: checkVisibleOnStop,
    loadOutForRoute: loadOutForRoute,
    dueChecksForProperty: dueChecksForProperty,
    plansForProperty: plansForProperty,
    allPlansForProperty: allPlansForProperty,
    logsForProperty: logsForProperty,
    historyForProperty: historyForProperty,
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
