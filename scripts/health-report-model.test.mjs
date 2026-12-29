import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const H = require('./health-report-model.js');

const fert = { id: 'fert-1', name: 'TEST Fert Lawn', services: ['Fertilize', 'Mow & Edge'] };
const weed = { id: 'weed-1', name: 'TEST Weed Yard', services: ['Weed Control'] };
const pest = { id: 'pest-1', name: 'TEST Pest House', services: ['pest control'] };
const mow = { id: 'mow-1', name: 'TEST Mow Only', services: ['Mow & Edge', 'Blow & Clean'] };
const forced = { id: 'mow-2', name: 'TEST Forced On', services: ['Mow & Edge'], monthlyHealthReport: true };
const optedOut = { id: 'fert-2', name: 'TEST Opted Out', services: ['Fertilize'], monthlyHealthReport: false };

function shot(slot, n) {
  const meta = H.slotMeta(slot);
  return { slot, section: meta.section, url: 'https://example.test/' + slot + '.jpg', path: 'healthReports/x/2026-12/' + slot + '_' + n + '.jpg', at: '2026-12-29T12:00:00.000Z' };
}

function allSix() {
  return H.REQUIRED_SLOTS.map((s, i) => shot(s.slot, i + 1));
}

test('eligibility: Fert / Weed / Pest match, mow-only does not', () => {
  assert.equal(H.isEligible(fert), true);
  assert.equal(H.isEligible(weed), true);
  assert.equal(H.isEligible(pest), true);
  assert.equal(H.isEligible(mow), false);
  assert.equal(H.servicesEligible({ services: ['FERTILIZER'] }), true);
  assert.equal(H.isEligible(forced), true);
  assert.equal(H.isEligible(optedOut), false);
});

test('month key is YYYY-MM and report id is propId_month', () => {
  assert.equal(H.monthKey(new Date(2027, 0, 15)), '2027-01');
  assert.equal(H.monthKey(new Date(2026, 11, 29)), '2026-12');
  assert.equal(H.validMonthKey('2027-01'), true);
  assert.equal(H.validMonthKey('2027-13'), false);
  assert.equal(H.reportId('fert-1', '2027-01'), 'fert-1_2027-01');
});

test('a submitted report for this YYYY-MM unlocks the stop; last month does not', () => {
  const key = '2026-12';
  assert.equal(H.stopLocked(fert, [], key), true);
  assert.equal(H.stopLocked(mow, [], key), false);
  const lastMonth = { id: 'fert-1_2026-11', propId: 'fert-1', monthKey: '2026-11', submittedAt: '2026-11-04T12:00:00.000Z' };
  assert.equal(H.stopLocked(fert, [lastMonth], key), true);
  const thisMonth = { id: 'fert-1_2026-12', propId: 'fert-1', monthKey: '2026-12', submittedAt: '2026-12-02T12:00:00.000Z' };
  assert.equal(H.isSatisfied([thisMonth], 'fert-1', key), true);
  assert.equal(H.stopLocked(fert, [thisMonth], key), false);
});

test('6-photo validation requires 3 front and 3 back', () => {
  assert.equal(H.REQUIRED_COUNT, 6);
  assert.deepEqual(H.REQUIRED_SLOTS.map(s => s.section), ['front', 'front', 'front', 'back', 'back', 'back']);
  assert.equal(H.photosReady([]), false);
  assert.equal(H.requiredTaken(allSix().slice(0, 4)), 4);
  assert.equal(H.remainingLabel(allSix().slice(0, 4)), '2 required photos left');
  const missingBack = allSix().filter(p => p.slot !== 'back_beds_weakest');
  assert.deepEqual(H.missingRequired(missingBack), ['back_beds_weakest']);
  assert.equal(H.photosReady(allSix()), true);
  assert.equal(H.photosReady(allSix().concat([shot('problem_spot', 9)])), true);
  const built = H.buildReport({ property: fert, monthKey: '2026-12', photos: allSix().slice(0, 5), verdict: 'healthy', submittedBy: 'TEST Crew' });
  assert.equal(built.ok, false);
});

test('healthy submit stores the 6 photos and does not build a flag', () => {
  const built = H.buildReport({
    property: fert, monthKey: '2026-12', photos: allSix(), verdict: 'healthy',
    submittedBy: 'TEST Crew', routeId: 'rt-today', submittedAt: '2026-12-29T15:00:00.000Z'
  });
  assert.equal(built.ok, true);
  assert.equal(built.report.id, 'fert-1_2026-12');
  assert.equal(built.report.verdict, 'healthy');
  assert.equal(built.report.photos.length, 6);
  assert.equal(built.flag, null);
  assert.equal(H.photoPath('fert-1', '2026-12', 'front_turf', 99), 'healthReports/fert-1/2026-12/front_turf_99.jpg');
});

test('issue flag payload uses the problem photo, else a weakest-spot photo', () => {
  const withProblem = allSix().concat([shot('problem_spot', 9)]);
  const issue = H.buildReport({
    property: fert, monthKey: '2026-12', photos: withProblem, verdict: 'issue',
    issueNote: 'White scale on the front palm', submittedBy: 'TEST Crew',
    flagId: 'flaghr1', dateText: '12/29/2026', submittedAt: '2026-12-29T15:00:00.000Z'
  });
  assert.equal(issue.ok, true);
  assert.equal(issue.report.verdict, 'issue');
  assert.equal(issue.report.flagId, 'flaghr1');
  assert.equal(issue.flag.propId, 'fert-1');
  assert.equal(issue.flag.photo, 'https://example.test/problem_spot.jpg');
  assert.equal(issue.flag.resolved, false);
  assert.equal(issue.flag.source, 'healthReport');
  assert.match(issue.flag.note, /White scale/);
  assert.equal(issue.flag.healthReportId, 'fert-1_2026-12');

  const noProblem = H.buildReport({
    property: fert, monthKey: '2026-12', photos: allSix(), verdict: 'issue',
    issueNote: 'Thin turf in back', submittedBy: 'TEST Crew', flagId: 'flaghr2', dateText: '12/29/2026'
  });
  assert.equal(noProblem.ok, true);
  assert.equal(noProblem.flag.photo, 'https://example.test/front_beds_weakest.jpg');
});

test('issue notes reject prices', () => {
  const built = H.buildReport({
    property: fert, monthKey: '2026-12', photos: allSix(), verdict: 'issue',
    issueNote: 'Charge $40 extra', submittedBy: 'TEST Crew', flagId: 'flaghr3'
  });
  assert.equal(built.ok, false);
});
