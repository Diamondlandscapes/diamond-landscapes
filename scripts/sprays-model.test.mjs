import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const S = require('./sprays-model.js');
const scriptDir = dirname(fileURLToPath(import.meta.url));

function routeLoadOutHtml(route, plans, crew, kits) {
  const sandbox = {
    console,
    state: {
      sprayPlans: plans,
      sprayKits: kits || [kit],
      crew: crew || [],
      properties: [],
      routeDate: route.date
    }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(join(scriptDir, 'sprays-model.js'), 'utf8'), sandbox);
  sandbox.sprayUi = {
    lang: () => 'en',
    tr: (s) => s,
    bi: (en, es) => en || es || '',
    esc: (s) => String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
    findKit: (id) => (sandbox.state.sprayKits || []).find((k) => k && k.id === id) || null,
    ensureStyles() {},
    ensureArrays() {}
  };
  vm.runInContext(readFileSync(join(scriptDir, 'sprays-route-ui.js'), 'utf8'), sandbox);
  return sandbox.sprayRouteLoadOutHtml(route, route.stops, route.date);
}

const kit = {
  id: 'sk_strobe50wdg01',
  name: 'Strobe 50WDG',
  nameEs: 'Strobe 50WDG',
  chemicalName: 'Strobe 50WDG fungicide',
  chemicalNameEs: 'Fungicida Strobe 50WDG',
  amountText: '2 oz',
  amountTextEs: '2 onzas',
  jugName: '2-gallon pump sprayer',
  jugNameEs: 'Bomba de 2 galones',
  photoProduct: { url: 'https://example.com/product.jpg', path: 'sprays/kits/sk_strobe50wdg01/product_abcd1234.jpg' },
  photoMeasure: { url: 'https://example.com/measure.jpg', path: 'sprays/kits/sk_strobe50wdg01/measure_abcd1234.jpg' },
  photoJug: { url: 'https://example.com/jug.jpg', path: 'sprays/kits/sk_strobe50wdg01/jug_abcd1234.jpg' }
};

const plan = {
  id: 'sp_philswift0001',
  propId: 'phil-swift',
  propName: 'Phil Swift',
  kitId: kit.id,
  intervalDays: 28,
  nextDueDate: '2026-12-29',
  targetArea: 'Front and side turf',
  targetAreaEs: 'Césped del frente y los lados',
  postSprayRule: 'Keep irrigation off for 48 hours after spraying',
  postSprayRuleEs: 'Mantener el riego apagado 48 horas después de rociar',
  active: true
};

test('status is due, overdue, or upcoming from nextDueDate', () => {
  assert.equal(S.statusOf(plan, '2026-12-29'), 'due');
  assert.equal(S.statusOf(plan, '2026-12-30'), 'overdue');
  assert.equal(S.statusOf(plan, '2026-12-28'), 'upcoming');
  assert.equal(S.statusOf(Object.assign({}, plan, { active: false }), '2026-12-29'), 'inactive');
});

test('completing a recurring spray requires a photo and advances nextDueDate by the interval', () => {
  const noPhoto = S.completePlan(plan, { by: 'Crew', completedDate: '2026-12-29' });
  assert.equal(noPhoto.ok, false);
  assert.ok(noPhoto.errors.includes('photo'));

  const done = S.completePlan(plan, {
    photo: { url: 'https://example.com/done.jpg', path: 'sprays/logs/sl_done0001/done_abcd1234.jpg' },
    by: 'Alex',
    at: '2026-12-29T15:00:00.000Z',
    completedDate: '2026-12-29',
    notes: 'Front lawn done',
    kitName: 'Strobe 50WDG',
    logId: 'sl_done0001'
  });
  assert.equal(done.ok, true);
  assert.equal(done.log.completedBy, 'Alex');
  assert.equal(done.log.dueDateAtCompletion, '2026-12-29');
  assert.equal(done.plan.nextDueDate, '2027-01-26');
  assert.equal(done.plan.active, true);
  assert.equal(done.plan.lastCompletedBy, 'Alex');
});

test('a one-time spray closes after completion', () => {
  const once = Object.assign({}, plan, { intervalDays: 0 });
  const done = S.completePlan(once, {
    photo: 'data:image/jpeg;base64,abc123456',
    by: 'Crew',
    completedDate: '2026-12-29'
  });
  assert.equal(done.ok, true);
  assert.equal(done.plan.active, false);
});

test('late completion advances from the day it was actually sprayed', () => {
  assert.equal(S.nextDueAfterComplete(plan, '2026-12-31'), '2027-01-28');
});

test('interval weeks convert to days, and kit validation catches missing mix fields', () => {
  assert.equal(S.intervalDaysOf({ intervalWeeks: 4 }), 28);
  assert.deepEqual(S.kitErrors({ name: 'X' }), ['chemicalName', 'amountText', 'jugName']);
  assert.equal(S.kitPhotosReady(kit), true);
  assert.equal(S.kitPhotosReady(Object.assign({}, kit, { photoJug: '' })), false);
});

test('property helpers list every plan on that property and the newest logs first', () => {
  const paused = Object.assign({}, plan, { id: 'sp_paused', active: false, nextDueDate: '2026-12-01' });
  const other = Object.assign({}, plan, { id: 'sp_other', propId: 'other' });
  const rows = [plan, paused, other];
  assert.deepEqual(S.plansForProperty(rows, 'phil-swift').map(p => p.id), ['sp_philswift0001']);
  assert.deepEqual(S.allPlansForProperty(rows, 'phil-swift').map(p => p.id).sort(), ['sp_paused', 'sp_philswift0001']);
  const logs = [
    { id: 'sl_old', propId: 'phil-swift', completedAt: '2026-11-01T12:00:00.000Z' },
    { id: 'sl_new', propId: 'phil-swift', completedAt: '2026-12-01T12:00:00.000Z' },
    { id: 'sl_other', propId: 'other', completedAt: '2026-12-15T12:00:00.000Z' }
  ];
  assert.deepEqual(S.logsForProperty(logs, 'phil-swift', 5).map(l => l.id), ['sl_new', 'sl_old']);
  assert.deepEqual(S.logsForProperty(logs, 'phil-swift', 1).map(l => l.id), ['sl_new']);
});

test('due plans for a property ignore upcoming and inactive rows', () => {
  const rows = [
    plan,
    Object.assign({}, plan, { id: 'sp_later', nextDueDate: '2027-02-01' }),
    Object.assign({}, plan, { id: 'sp_off', active: false, nextDueDate: '2026-12-01' }),
    Object.assign({}, plan, { id: 'sp_other', propId: 'other' })
  ];
  const due = S.duePlansForProperty(rows, 'phil-swift', '2026-12-29');
  assert.deepEqual(due.map(p => p.id), ['sp_philswift0001']);
  const sum = S.summarize(rows, '2026-12-29');
  assert.equal(sum.due, 2);
  assert.equal(sum.upcoming, 1);
});

test('bilingual helper prefers Spanish when asked, and storage paths stay under sprays/', () => {
  assert.equal(S.bilingual('Keep irrigation off', 'Mantener el riego apagado', 'es'), 'Mantener el riego apagado');
  assert.equal(S.bilingual('Keep irrigation off', '', 'es'), 'Keep irrigation off');
  assert.equal(S.kitPhotoPath(kit.id, 'measure', 'zz99yy88'), 'sprays/kits/sk_strobe50wdg01/measure_zz99yy88.jpg');
  assert.equal(S.logPhotoPath('sl_done0001', 'aa11bb22'), 'sprays/logs/sl_done0001/done_aa11bb22.jpg');
});

test('guide is present in English and Spanish with spray steps and tank cleaning', () => {
  assert.equal(S.GUIDE.en.sections.length, 5);
  assert.equal(S.GUIDE.es.sections.length, 5);
  assert.match(S.GUIDE.en.sections[1].items[0], /halfway/i);
  assert.match(S.GUIDE.es.sections[0].heading, /Antes/);
  assert.equal(S.GUIDE.en.sections[4].heading, 'Tank Cleaning');
  assert.equal(S.GUIDE.es.sections[4].heading, 'Limpieza del tanque');
  assert.match(S.GUIDE.en.sections[4].items.join(' '), /herbicide/i);
  assert.match(S.GUIDE.es.sections[4].items.join(' '), /herbicida/i);
});

test('tank-cleaning kits use the same collection and are marked by id prefix', () => {
  const cleanId = S.newKitId('clean');
  const treatId = S.newKitId('treat');
  assert.match(cleanId, /^sk_tank[a-z0-9]+$/);
  assert.equal(S.isCleanKit(cleanId), true);
  assert.equal(S.isCleanKit(treatId), false);
  assert.equal(S.isCleanKit({ id: 'sk_strobe50wdg01' }), false);
  const rows = [{ id: treatId, name: 'Strobe' }, { id: cleanId, name: 'Tank cleaner' }];
  assert.deepEqual(S.treatKits(rows).map(k => k.name), ['Strobe']);
  assert.deepEqual(S.cleanKits(rows).map(k => k.name), ['Tank cleaner']);
  assert.equal(S.kitPhotoPath(cleanId, 'product', 'abcd1234'), 'sprays/kits/' + cleanId + '/product_abcd1234.jpg');
});

test('prices are rejected in notes', () => {
  assert.equal(S.hasMoney('Charge $40'), true);
  const bad = S.completePlan(plan, {
    photo: { url: 'https://example.com/done.jpg' },
    notes: 'Bill 40.00 extra',
    completedDate: '2026-12-29'
  });
  assert.equal(bad.ok, false);
});

test('legacy plans without the new optional fields still normalize', () => {
  const legacy = S.normalizePlan(plan);
  assert.equal(legacy.assignedCrew, '');
  assert.equal(legacy.checkAfterDays, 0);
  assert.equal(legacy.nextCheckDate, '');
  assert.equal(legacy.lastCheckOutcome, '');
  const log = S.normalizeLog({ id: 'sl_old', planId: plan.id, propId: plan.propId, kitId: kit.id });
  assert.equal(log.entryKind, '');
  assert.equal(log.outcome, '');
});

test('logging a spray with checkAfterDays sets nextCheckDate', () => {
  const watched = Object.assign({}, plan, { checkAfterDays: 14 });
  const done = S.completePlan(watched, {
    photo: { url: 'https://example.com/done.jpg' },
    by: 'Alex',
    completedDate: '2026-12-29',
    logId: 'sl_checkset01'
  });
  assert.equal(done.ok, true);
  assert.equal(done.plan.nextCheckDate, '2027-01-12');
  assert.equal(done.plan.nextDueDate, '2027-01-26');
  assert.equal(done.log.entryKind, 'spray');
});

test('a one-time spray with a follow-up stays active until the check', () => {
  const once = Object.assign({}, plan, { intervalDays: 0, checkAfterDays: 7 });
  const done = S.completePlan(once, {
    photo: { url: 'https://example.com/done.jpg' },
    by: 'Crew',
    completedDate: '2026-12-29'
  });
  assert.equal(done.ok, true);
  assert.equal(done.plan.active, true);
  assert.equal(done.plan.nextDueDate, '');
  assert.equal(done.plan.nextCheckDate, '2027-01-05');
});

test('follow-up check requires a photo and outcome, then records history', () => {
  const waiting = Object.assign({}, plan, {
    intervalDays: 0,
    nextDueDate: '',
    nextCheckDate: '2026-12-29',
    checkAfterDays: 7
  });
  const missing = S.logFollowUpCheck(waiting, { by: 'Crew', completedDate: '2026-12-29' });
  assert.equal(missing.ok, false);
  assert.ok(missing.errors.includes('photo'));
  assert.ok(missing.errors.includes('outcome'));

  const cleared = S.logFollowUpCheck(waiting, {
    photo: { url: 'https://example.com/check.jpg', path: 'sprays/logs/sl_check0001/done_abcd1234.jpg' },
    outcome: 'cleared',
    by: 'Alex',
    at: '2026-12-29T16:00:00.000Z',
    completedDate: '2026-12-29',
    notes: 'Spots gone',
    logId: 'sl_check0001'
  });
  assert.equal(cleared.ok, true);
  assert.equal(cleared.log.entryKind, 'check');
  assert.equal(cleared.log.outcome, 'cleared');
  assert.equal(cleared.plan.nextCheckDate, '');
  assert.equal(cleared.plan.lastCheckOutcome, 'cleared');
  assert.equal(cleared.plan.active, false);

  const improving = S.logFollowUpCheck(Object.assign({}, waiting, { intervalDays: 28, nextDueDate: '2027-01-26' }), {
    photo: { url: 'https://example.com/check.jpg' },
    outcome: 'improving',
    completedDate: '2026-12-29'
  });
  assert.equal(improving.plan.nextCheckDate, '');
  assert.equal(improving.plan.active, true);
  assert.equal(improving.plan.nextDueDate, '2027-01-26');

  const respray = S.logFollowUpCheck(waiting, {
    photo: { url: 'https://example.com/check.jpg' },
    outcome: 'needs_respray',
    completedDate: '2026-12-29'
  });
  assert.equal(respray.plan.nextDueDate, '2026-12-29');
  assert.equal(respray.plan.nextCheckDate, '');
  assert.equal(respray.plan.active, true);
});

test('route load-out scopes sprays to this truck and lists due checks', () => {
  const today = '2026-12-29';
  const route = { id: 'rt1', date: today, crewId: 'jeremias', stops: [
    { propId: 'phil-swift' },
    { propId: 'oak-court' }
  ] };
  const crew = [{ id: 'jeremias', name: 'Jeremias' }, { id: 'other', name: 'Other Crew' }];
  const rows = [
    Object.assign({}, plan, { assignedCrew: 'Jeremias' }),
    Object.assign({}, plan, { id: 'sp_oakcourt00001', propId: 'oak-court', propName: 'Oak Court', assignedCrew: 'Other Crew', nextDueDate: today }),
    Object.assign({}, plan, { id: 'sp_checkdue0001', nextDueDate: '2027-02-01', nextCheckDate: today, checkAfterDays: 7 }),
    Object.assign({}, plan, { id: 'sp_blankcrew001', propId: 'oak-court', assignedCrew: '', nextDueDate: today })
  ];
  const load = S.loadOutForRoute(route, rows, { date: today, crew: crew });
  assert.deepEqual(load.sprays.map(r => r.plan.id).sort(), ['sp_blankcrew001', 'sp_philswift0001']);
  assert.deepEqual(load.checks.map(r => r.plan.id), ['sp_checkdue0001']);
  assert.equal(S.planVisibleOnStop(rows[1], { propId: 'oak-court' }, route, crew), false);
  assert.equal(S.planVisibleOnStop(rows[1], { propId: 'oak-court', sprayPlanIds: ['sp_oakcourt00001'] }, route, crew), true);
  assert.equal(S.checkDueOrOverdue(rows[2], today), true);
  assert.equal(S.kitNeedsTankClean({ mixNotes: 'Clean the tank first, then mix.' }), true);
  assert.equal(S.kitNeedsTankClean({ mixNotes: 'Fill halfway with water.' }), false);
});

test('mowing crew sees follow-up checks on a visited property but not another truck spray', () => {
  const today = '2026-12-29';
  const mowRoute = { id: 'rt-mow', date: today, crewId: 'mowers', stops: [{ propId: 'oak-court' }] };
  const crew = [{ id: 'mowers', name: 'Mow Crew' }, { id: 'jeremias', name: 'Jeremias' }];
  const sprayPlan = Object.assign({}, plan, {
    id: 'sp_oakcourt00001', propId: 'oak-court', propName: 'Oak Court',
    assignedCrew: 'Jeremias', nextDueDate: today
  });
  const checkPlan = Object.assign({}, plan, {
    id: 'sp_checkdue0001', propId: 'oak-court', propName: 'Oak Court',
    assignedCrew: 'Jeremias', nextDueDate: '2027-02-01', nextCheckDate: today, checkAfterDays: 7
  });
  const load = S.loadOutForRoute(mowRoute, [sprayPlan, checkPlan], { date: today, crew: crew });
  assert.deepEqual(load.sprays.map((r) => r.plan.id), []);
  assert.deepEqual(load.checks.map((r) => r.plan.id), ['sp_checkdue0001']);
  assert.equal(S.planVisibleOnStop(sprayPlan, { propId: 'oak-court' }, mowRoute, crew), false);
  assert.equal(S.checkVisibleOnStop(checkPlan, { propId: 'oak-court' }), true);
});

test('route load-out card omits Sprays to Bring Today when only follow-up checks are due', () => {
  const today = '2026-12-29';
  const mowRoute = { id: 'rt-mow', date: today, crewId: 'mowers', stops: [{ propId: 'oak-court' }] };
  const crew = [{ id: 'mowers', name: 'Mow Crew' }, { id: 'jeremias', name: 'Jeremias' }];
  const checkPlan = Object.assign({}, plan, {
    id: 'sp_checkdue0001', propId: 'oak-court', propName: 'Oak Court',
    assignedCrew: 'Jeremias', nextDueDate: '2027-02-01', nextCheckDate: today, checkAfterDays: 7
  });
  const html = routeLoadOutHtml(mowRoute, [checkPlan], crew, [kit]);
  assert.equal(html.includes('Sprays to Bring Today'), false);
  assert.equal(html.includes('Químicos para traer hoy'), false);
  assert.match(html, /Follow-Up Checks Today \(No Spray Needed\)/);
  assert.equal(html.includes('Revisiones con foto hoy (sin químico)'), false);
  assert.match(html, /Oak Court/);
  assert.match(html, /Front and side turf/);
  assert.match(html, /Log Follow-Up Check/);
  assert.match(html, /sprayStartCheck\('sp_checkdue0001'\)/);
});

test('legacy logs without snapshot fields still normalize', () => {
  const log = S.normalizeLog({ id: 'sl_old', planId: plan.id, propId: plan.propId, kitId: kit.id });
  assert.equal(log.chemicalName, '');
  assert.equal(log.treatmentType, '');
  assert.equal(log.homeownerEmailStatus, '');
  assert.equal(log.homeownerEmailSentAt, '');
  assert.equal(log.nextCheckDate, '');
});

test('completing a spray snapshots customer-safe fields and queues the homeowner email', () => {
  const watched = Object.assign({}, plan, { checkAfterDays: 10 });
  const done = S.completePlan(watched, {
    photo: { url: 'https://example.com/done.jpg' },
    by: 'Jeremias',
    completedDate: '2026-12-29',
    kit: kit,
    kitName: 'Strobe 50WDG',
    logId: 'sl_snap0001'
  });
  assert.equal(done.ok, true);
  assert.equal(done.log.chemicalName, 'Strobe 50WDG fungicide');
  assert.equal(done.log.treatedArea, 'Front and side turf');
  assert.equal(done.log.careNote, 'Keep irrigation off for 48 hours after spraying');
  assert.equal(done.log.nextCheckDate, '2027-01-08');
  assert.equal(done.log.treatmentType, 'fungicide');
  assert.equal(done.log.homeownerEmailStatus, 'pending');
  assert.equal(done.log.homeownerEmailSentAt, '');
  assert.equal(done.log.notes, '');
});

test('follow-up checks skip the homeowner email and tank-clean kits do too', () => {
  const waiting = Object.assign({}, plan, { nextCheckDate: '2026-12-29', checkAfterDays: 7 });
  const check = S.logFollowUpCheck(waiting, {
    photo: { url: 'https://example.com/check.jpg' },
    outcome: 'cleared',
    completedDate: '2026-12-29'
  });
  assert.equal(check.log.homeownerEmailStatus, 'skipped');
  const cleanKit = Object.assign({}, kit, { id: 'sk_tankclean001' });
  const cleanPlan = Object.assign({}, plan, { kitId: cleanKit.id });
  const cleaned = S.completePlan(cleanPlan, {
    photo: { url: 'https://example.com/done.jpg' },
    kit: cleanKit,
    completedDate: '2026-12-29'
  });
  assert.equal(cleaned.log.homeownerEmailStatus, 'skipped');
});

test('customer display names drop internal crew suffixes unless a portal name is set', () => {
  assert.equal(S.customerDisplayName('Phil Swift (JOINT JOB — 5 people)'), 'Phil Swift');
  assert.equal(S.customerDisplayName({ name: 'Phil Swift (JOINT JOB — 5 people)' }), 'Phil Swift');
  assert.equal(S.customerDisplayName({ name: 'Phil Swift (JOINT JOB — 5 people)', customerDisplayName: 'The Swift House' }), 'The Swift House');
});

test('treatment shares stay duplicate-safe and never copy internal notes', () => {
  const first = S.completePlan(Object.assign({}, plan, { checkAfterDays: 10 }), {
    photo: { url: 'https://example.com/done.jpg' },
    completedDate: '2026-12-29',
    kit: kit,
    notes: 'Crew only: dog in yard',
    logId: 'sl_share0001'
  }).log;
  const older = S.normalizeLog({
    id: 'sl_share0000',
    propId: plan.propId,
    kitId: kit.id,
    kitName: 'Granular Turf Fertilizer',
    chemicalName: 'Granular Turf Fertilizer',
    treatedArea: 'Front and back lawn',
    completedDate: '2026-11-18',
    entryKind: 'spray',
    notes: 'internal'
  });
  const prop = { id: plan.propId, name: 'Phil Swift (JOINT JOB — 5 people)', address: '1275 N Ocean Blvd, Gulf Stream FL' };
  const built = S.buildTreatmentShare(prop, [older, first, first]);
  assert.equal(built.ok, true);
  assert.equal(built.doc.displayName, 'Phil Swift');
  assert.equal(built.doc.latest.chemicalName, 'Strobe 50WDG fungicide');
  assert.equal(built.doc.history.length, 1);
  assert.equal(JSON.stringify(built.doc).indexOf('Crew only'), -1);
  assert.equal(JSON.stringify(built.doc).indexOf('internal'), -1);
  const again = S.buildTreatmentShare(prop, [first], { existing: built.doc });
  assert.equal(again.doc.history.length, 1);
  assert.equal(S.tokenOk(S.newShareToken()), true);
  assert.equal(S.tokenOk('short'), false);
});

test('manual bot records need no photo, plan, or kit and skip homeowner email', () => {
  const crew = S.completePlan(plan, { by: 'Crew', completedDate: '2026-12-29' });
  assert.equal(crew.ok, false);
  assert.ok(crew.errors.includes('photo'));
  const manual = S.recordManualTreatment({
    propId: 'eileen',
    propName: 'Eileen',
    chemicalName: '15-0-15 granular fertilizer',
    treatmentType: 'fertilization',
    treatedArea: 'Front lawn',
    completedDate: '2026-12-29',
    by: 'Assistant',
    logId: 'sl_manual0001'
  });
  assert.equal(manual.ok, true);
  assert.equal(manual.log.photo, '');
  assert.equal(manual.log.planId, '');
  assert.equal(manual.log.kitId, '');
  assert.equal(manual.log.homeownerEmailStatus, 'skipped');
  assert.equal(manual.log.completedBy, 'Assistant');
});

test('property history merges share-only bot rows with crew logs, newest first, no duplicates', () => {
  const crewLog = S.normalizeLog({
    id: 'sl_crewstrobe1',
    propId: 'phil-swift',
    kitId: 'sk_strobe50wdg01',
    kitName: 'Strobe 50WDG',
    chemicalName: 'Strobe 50WDG fungicide',
    treatedArea: 'Front and side turf',
    completedDate: '2026-12-29',
    completedAt: '2026-12-29T15:00:00.000Z',
    completedBy: 'Crew',
    entryKind: 'spray'
  });
  const share = {
    latest: {
      key: '2026-12-29|Strobe 50WDG — 1 Gal Lawn Fungicide|',
      completedDate: '2026-12-29',
      chemicalName: 'Strobe 50WDG — 1 Gal Lawn Fungicide',
      treatedArea: '',
      treatmentType: 'fungicide'
    },
    history: [
      {
        key: '2026-12-29|Strobe 50WDG — 1 Gal Lawn Fungicide|',
        completedDate: '2026-12-29',
        chemicalName: 'Strobe 50WDG — 1 Gal Lawn Fungicide',
        treatmentType: 'fungicide'
      },
      {
        key: 'phil-swift|2026-12-22|granular-15-0-15',
        completedDate: '2026-12-22',
        chemicalName: '15-0-15 granular fertilizer',
        treatmentType: 'fertilization',
        treatedArea: 'Lawn'
      },
      {
        key: 'phil-swift|2026-12-03|headway-g',
        completedDate: '2026-12-03',
        chemicalName: 'Headway G',
        treatmentType: 'fungicide'
      }
    ]
  };
  const rows = S.historyForProperty([crewLog], share, 'phil-swift');
  assert.deepEqual(rows.map(r => r.completedDate), ['2026-12-29', '2026-12-22', '2026-12-03']);
  assert.equal(rows[0].id, 'sl_crewstrobe1');
  assert.equal(rows.filter(r => r.completedDate === '2026-12-29').length, 1);
  assert.equal(rows[1].manual, true);
  const noPlan = S.historyForProperty([], {
    latest: {
      key: 'eileen|2026-12-29|sk_safari1gal',
      completedDate: '2026-12-29',
      chemicalName: 'Safari 1 gal',
      treatmentType: 'pest'
    },
    history: []
  }, 'eileen');
  assert.equal(noPlan.length, 1);
  assert.equal(noPlan[0].chemicalName, 'Safari 1 gal');
});

test('republish keeps existing share rows, drops nothing, and refuses an unreadable share', () => {
  const prop = { id: 'eileen', name: 'Eileen', address: '300 Example Lane' };
  const existing = {
    latest: {
      key: 'eileen|2026-12-29|granular-15-0-15',
      completedDate: '2026-12-29',
      chemicalName: '15-0-15 granular fertilizer',
      treatedArea: 'Front lawn',
      treatmentType: 'fertilization',
      careNote: 'Water in after application'
    },
    history: [
      {
        key: 'eileen|2026-12-29|granular-15-0-15',
        completedDate: '2026-12-29',
        chemicalName: '15-0-15 granular fertilizer',
        treatedArea: 'Front lawn',
        treatmentType: 'fertilization'
      },
      {
        key: 'eileen|2026-12-03|headway-g',
        completedDate: '2026-12-03',
        chemicalName: 'Headway G',
        treatmentType: 'fungicide'
      }
    ]
  };
  const manual = S.recordManualTreatment({
    propId: 'eileen',
    chemicalName: 'Safari 1 gal',
    treatmentType: 'pest',
    completedDate: '2026-12-30',
    by: 'Assistant',
    logId: 'sl_manual0002'
  }).log;
  const wiped = S.buildTreatmentShare(prop, [manual]);
  assert.equal(wiped.doc.history.length, 0);
  const kept = S.planSharePublish(prop, [manual], { ok: true, exists: true, doc: existing }, { updatedAt: '2026-12-30T12:00:00.000Z' });
  assert.equal(kept.ok, true);
  assert.equal(kept.doc.latest.chemicalName, 'Safari 1 gal');
  const chemicals = [kept.doc.latest].concat(kept.doc.history).map(r => r.chemicalName);
  assert.deepEqual(chemicals, ['Safari 1 gal', '15-0-15 granular fertilizer', 'Headway G']);
  assert.equal(kept.doc.history.filter(r => r.chemicalName === '15-0-15 granular fertilizer').length, 1);
  const again = S.planSharePublish(prop, [manual], { ok: true, exists: true, doc: kept.doc }, { updatedAt: '2026-12-30T13:00:00.000Z' });
  assert.equal([again.doc.latest].concat(again.doc.history).length, 3);
  const blocked = S.planSharePublish(prop, [manual], { ok: false }, { updatedAt: '2026-12-30T12:00:00.000Z' });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.skip, true);
  assert.equal(JSON.stringify(kept.doc).indexOf('internal'), -1);
  assert.equal(JSON.stringify(kept.doc).indexOf('$'), -1);
});
