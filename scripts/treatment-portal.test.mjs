import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const V = require('../portal/treatment-view.js');
const rules = fs.readFileSync(path.join(here, '..', 'firestore.treatment-portal.rules'), 'utf8');
const sprays = fs.readFileSync(path.join(here, '..', 'firestore.sprays.rules'), 'utf8');
const page = fs.readFileSync(path.join(here, '..', 'portal', 'treatment', 'index.html'), 'utf8');
const portal = fs.readFileSync(path.join(here, '..', 'portal', 'index.html'), 'utf8');

test('token helper accepts unguessable hashes and rejects short values', () => {
  assert.equal(V.tokenOk('philSwiftFixtureToken00000000001'), true);
  assert.equal(V.tokenFromHash('#philSwiftFixtureToken00000000001'), 'philSwiftFixtureToken00000000001');
  assert.equal(V.tokenFromHash('#short'), '');
  assert.equal(V.tokenOk('bad token with spaces!!!!!!!!!!!!'), false);
});

test('customer treatment page never queries internal collections', () => {
  assert.match(page, /no-referrer/);
  assert.match(page, /noindex, nofollow/);
  assert.match(page, /treatmentShares/);
  assert.doesNotMatch(page, /collection\(db, ['"]properties['"]\)/);
  assert.doesNotMatch(page, /sprayLogs/);
  assert.doesNotMatch(page, /['"]routes['"]/);
  assert.match(portal, /treatmentShareToken/);
  assert.match(portal, /treatmentShares/);
  assert.match(portal, /No treatments logged yet/);
});

test('rendered share shows customer-safe fields and hides prices or notes', () => {
  const html = V.renderShare(V.fixtureShare());
  assert.match(html, /Phil Swift/);
  assert.match(html, /Strobe 50WDG/);
  assert.match(html, /Azoxystrobin/);
  assert.match(html, /Keep irrigation off/);
  assert.match(html, /561-341-9315/);
  assert.match(html, /contact@yourdiamondlawn.com/);
  const compact = V.renderShare(V.fixtureShare(), { compact: true });
  assert.doesNotMatch(compact, /Treatment Record/);
  assert.doesNotMatch(html, /\$/);
  assert.doesNotMatch(html, /JOINT JOB/);
  const empty = V.renderShare({ displayName: 'Phil Swift', latest: null, history: [] });
  assert.match(empty, /No treatments logged yet/);
  const err = V.errorHtml('invalid');
  assert.match(err, /contact@yourdiamondlawn.com/);
});

test('lawn treatment entries keep the original heading and labels', () => {
  const html = V.renderShare(V.fixtureShare());
  assert.match(html, /Latest treatment/);
  assert.match(html, /Lawn Treatment/);
  assert.match(html, /Date Applied/);
  assert.match(html, /What Was Treated/);
  assert.match(html, /Chemical Used/);
  assert.match(html, /Care Note/);
  assert.match(html, /Next Check-Up/);
  assert.match(html, /Recent Treatment History/);
  assert.doesNotMatch(html, /Irrigation \/ Riego/);
  assert.doesNotMatch(html, /Date Set/);
  assert.doesNotMatch(html, /Irrigation Schedule/);
  assert.doesNotMatch(html, /Riego|Fecha|Horario|Nota de cuidado|Próxima|Césped/);
  const lawnWithEs = V.renderShare({
    displayName: 'TEST Phil Swift',
    latest: {
      completedDate: '2026-12-29',
      treatmentType: 'fungicide',
      treatedArea: 'Zoysia lawn (brown patches + buffer zone)',
      treatedAreaEs: 'Césped zoysia',
      chemicalName: 'Strobe 50WDG',
      chemicalNameEs: 'Strobe 50WDG',
      careNote: 'Keep irrigation off for 48 hours so treatment absorbs properly.',
      careNoteEs: 'Mantenga el riego apagado durante 48 horas.',
      nextCheckDate: '2027-01-08'
    },
    history: []
  });
  assert.match(lawnWithEs, /Lawn Treatment/);
  assert.match(lawnWithEs, /Date Applied/);
  assert.match(lawnWithEs, /What Was Treated/);
  assert.match(lawnWithEs, /Zoysia lawn/);
  assert.doesNotMatch(lawnWithEs, /Césped zoysia/);
  assert.doesNotMatch(lawnWithEs, /Mantenga el riego apagado/);
  assert.equal(V.typeTitle({ treatmentType: 'other' }), 'Lawn Treatment');
  assert.equal(V.typeTitle({ treatmentType: 'fungicide' }), 'Lawn Treatment');
  assert.equal(V.isIrrigation({ treatmentType: 'fungicide', treatedArea: 'Zoysia lawn', careNote: 'Keep irrigation off for 48 hours' }), false);
});

test('irrigation entries show Irrigation heading, schedule labels, and hide empty chemical rows', () => {
  const share = V.fixtureIrrigationShare();
  const html = V.renderShare(share);
  assert.equal(V.isIrrigation(share.latest), true);
  assert.equal(V.typeTitle(share.latest), 'Irrigation');
  assert.match(html, />Irrigation</);
  assert.match(html, /Date Set/);
  assert.match(html, /Irrigation Schedule/);
  assert.match(html, /Irrigation schedule: 2 times per week, Monday and Thursday/);
  assert.match(html, /Care Note/);
  assert.match(html, /Keep the new irrigation days unless rain is already in the forecast/);
  assert.match(html, /Next Check-Up/);
  assert.doesNotMatch(html, /Lawn Treatment/);
  assert.doesNotMatch(html, /Date Applied/);
  assert.doesNotMatch(html, /What Was Treated/);
  assert.doesNotMatch(html, /Chemical Used/);
  assert.doesNotMatch(html, /Chemical:/);
  assert.doesNotMatch(html, /Riego|Fecha|Horario de riego|Nota de cuidado|Próxima|Mantenga|Historial|Programado|Última/);
  const typed = V.renderShare({
    displayName: 'TEST Phil Swift',
    latest: {
      completedDate: '2026-12-31',
      treatmentType: 'irrigation',
      treatedArea: '2 times per week, Monday and Thursday',
      chemicalName: '',
      activeIngredient: '',
      nextCheckDate: '2027-01-14'
    },
    history: []
  });
  assert.match(typed, />Irrigation</);
  assert.match(typed, /Date Set/);
  assert.doesNotMatch(typed, /Chemical Used/);
  assert.doesNotMatch(typed, /Riego|Fecha/);
  const compact = V.renderShare(share, { compact: true });
  assert.match(compact, />Irrigation</);
  assert.doesNotMatch(compact, /Treatment Record/);
  assert.doesNotMatch(compact, /Riego|Horario de riego|Mantenga/);
});

test('irrigation weekdays are parsed from the saved schedule text', () => {
  const item = V.fixtureIrrigationShare().latest;
  assert.deepEqual(V.irrigationDays(item), ['Monday', 'Thursday']);
  assert.equal(V.irrigationDays({ treatedArea: 'Front lawn' }).length, 0);
  const strip = V.weekStripHtml(['Monday', 'Thursday'], new Date(2026, 11, 31));
  assert.match(strip, /class="day on">Mon/);
  assert.match(strip, /class="day on">Thu/);
  assert.match(strip, /class="day">Tue/);
});

test('redesigned portal stays English-only and has the new sections', () => {
  assert.match(portal, /Request service/);
  assert.match(portal, /Message us/);
  assert.match(portal, /Pay invoice/);
  assert.match(portal, /data-nav="treatments"/);
  assert.match(portal, /data-nav="irrigation"/);
  assert.match(portal, /data-nav="history"/);
  assert.match(portal, /data-nav="photos"/);
  assert.match(portal, /data-nav="invoices"/);
  assert.match(portal, /data-nav="requests"/);
  assert.match(portal, /data-nav="contact"/);
  assert.match(portal, /Invoice payment is not available in the portal yet/);
  assert.doesNotMatch(portal, /Your property is on track/);
  assert.doesNotMatch(portal, /On track/);
  assert.doesNotMatch(portal, /Riego|Español|Spanish/);
  const oneTap = V.renderOneTap(V.fixturePortalShare());
  assert.match(oneTap, /Phil Swift/);
  assert.match(oneTap, /Strobe 50WDG/);
  assert.match(oneTap, /Irrigation/);
  assert.match(oneTap, /Monday/);
  assert.match(oneTap, /Thursday/);
  assert.doesNotMatch(oneTap, /Your property is on track/);
  assert.doesNotMatch(oneTap, /Riego|Español/);
});

test('rules fragment keeps shares unlisted and customer-safe', () => {
  assert.match(rules, /allow get: if tpTokenOk\(token\);/);
  assert.match(rules, /allow list: if false;/);
  assert.match(rules, /\^\[a-zA-Z0-9_-\]\{32,96\}\$/);
  assert.match(rules, /allow create, update: if \(isManager\(\) \|\| isBot\(\)\)/);
  assert.match(rules, /homeownerEmailStatus/);
  assert.match(rules, /\['pending', 'skipped'\]/);
  assert.doesNotMatch(rules, /monthlyRate|'price'|\"price\"|'cost'|\"cost\"/);
  assert.match(sprays, /chemicalName/);
  assert.match(sprays, /homeownerEmailStatus/);
  assert.match(sprays, /allow update: if spLogEmailUpdate\(\);/);
});

test('manual log rules let the bot create a skipped no-photo log and keep crew photo logs', () => {
  const manual = fs.readFileSync(path.join(here, '..', 'firestore.spray-manual.rules'), 'utf8');
  assert.match(manual, /REPLACE the live sprayLogs match/);
  assert.match(manual, /isBot\(\) && tpManualLogOk\(logId\)/);
  assert.match(manual, /isCrewAnon\(\) && tpLogCreateOk\(logId\)/);
  assert.match(manual, /d.homeownerEmailStatus == 'skipped'/);
  assert.match(manual, /tpPhotoOrBlank/);
  assert.match(manual, /allow delete: if isManager\(\);/);
  assert.doesNotMatch(manual, /allow delete: if isBot/);
  assert.doesNotMatch(manual, /allow list: if true/);
  assert.match(rules, /tpManualLogOk/);
  assert.match(rules, /allow get: if tpTokenOk\(token\);/);
  assert.match(rules, /allow list: if false;/);
});
