import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const H = require('./healthchecks-model.js');

const project = { id: 'prj_wjalqd7wmxizicp5', name: 'Lexington Install – Sat 12/12', nameEs: 'Instalación en Lexington – sábado 12/12', propertyId: 'lex', propertyName: 'Lexington club', date: '2026-12-12', addressLabel: '29 homes' };
const sections = Array.from({ length: 29 }, (_, i) => ({ id: 'sec_abcdefgh' + String(i).padStart(4, '0'), projectId: project.id, stopKey: 'home-' + (i + 1), stopLabel: i ? (7800 + i) + ' Unit B' : 'Community front entrance', stopSort: i, status: 'complete', completedAt: '2026-12-12T15:00:00Z' }));
// Real Lexington pattern (11/18–12/17/2026): Wed + Thu each week, a one-off Saturday makeup.
const lexDates = ['2026-11-18', '2026-11-19', '2026-11-21', '2026-12-02', '2026-12-03', '2026-12-09', '2026-12-10', '2026-12-16', '2026-12-17'];
const routes = lexDates.map((d, i) => ({ id: 'r' + i, date: d, name: d, stops: [{ propId: 'lex' }] }));

test('cadence months and Lexington Wednesdays match the owner (Jan 13 … Dec 8, 2027)', () => {
  const out = H.plan({ project, sections, property: { id: 'lex' }, routes, today: '2026-12-14', baseDate: '2026-12-12', createdBy: 'Manager', now: 'x' });
  assert.equal(out.ok, true);
  assert.deepEqual(out.checks.map(c => c.months), [1, 2, 3, 6, 9, 12]);
  assert.deepEqual(out.checks.map(c => c.scheduledDate), ['2027-01-13', '2027-02-10', '2027-03-10', '2027-06-09', '2027-09-08', '2027-12-08']);
  assert.ok(out.checks.every(c => c.serviceDay === 'Wednesday' && c.assignedTo === '__team__' && c.dayStatus === 'scheduled'));
  assert.equal(out.items.length, 6 * 29);
  assert.deepEqual(out.schedule.days, ['Wednesday', 'Thursday']);
});

test('manager can pick Thursday instead', () => {
  const out = H.plan({ project, sections, property: { id: 'lex' }, routes, today: '2026-12-14', baseDate: '2026-12-12', serviceDay: 'Thursday' });
  assert.equal(out.checks[0].scheduledDate, '2027-01-14');
});

test('no regular service day → needs a day, never a guess', () => {
  const out = H.plan({ project, sections, property: { id: 'lex' }, routes: [], today: '2026-12-14', baseDate: '2026-12-12' });
  assert.ok(out.checks.every(c => c.scheduledDate === '' && c.dayStatus === 'needs_day'));
});

test('property serviceDays win over history', () => {
  const s = H.serviceDaysFor({ property: { id: 'lex', serviceDays: ['Friday'] }, routes, today: '2026-12-14' });
  assert.deepEqual(s.days, ['Friday']);
});

test('open install cannot start checks', () => {
  const open = sections.map((s, i) => i ? s : Object.assign({}, s, { status: 'open' }));
  assert.equal(H.plan({ project, sections: open, routes, today: '2026-12-14' }).ok, false);
});

test('landing: built week uses the real route; missing property rolls to next routed visit', () => {
  const out = H.plan({ project, sections, property: { id: 'lex' }, routes, today: '2026-12-14', baseDate: '2026-12-12' });
  const c = out.checks[0];
  assert.equal(H.landing(c, routes).state, 'planned');
  const built = [{ id: 'a', date: '2027-01-14', stops: [{ propId: 'lex' }] }];
  assert.deepEqual([H.landing(c, built).date, H.landing(c, built).state], ['2027-01-14', 'on_route']);
  const skip = [{ id: 'a', date: '2027-01-13', stops: [{ propId: 'x' }] }, { id: 'b', date: '2027-01-20', stops: [{ propId: 'lex' }] }];
  assert.deepEqual([H.landing(c, skip).date, H.landing(c, skip).state], ['2027-01-20', 'rolled']);
  const none = [{ id: 'a', date: '2027-01-13', stops: [{ propId: 'x' }] }];
  assert.equal(H.landing(c, none).state, 'not_on_route');
});

test('photo first, then result; flag needs type and note; no prices', () => {
  const out = H.plan({ project, sections, property: { id: 'lex' }, routes, today: '2026-12-14', baseDate: '2026-12-12' });
  let it = out.items[0];
  assert.equal(H.setResult(it, { result: 'ok' }).ok, false);
  it = H.addPhoto(it, { url: 'https://x/y.jpg', path: 'projects/p/s/health_abcdef.jpg', at: 't', by: 'Rudy' }).item;
  assert.equal(H.setResult(it, { result: 'flag', issueType: 'dead' }).ok, false);
  assert.equal(H.setResult(it, { result: 'flag', issueType: 'dead', note: 'costs $40' }).ok, false);
  const f = H.setResult(it, { result: 'flag', issueType: 'dead', note: 'Croton brown', by: 'Rudy' });
  assert.equal(f.ok, true);
  const flag = H.flagFor(f.item, out.checks[0], { id: 'f1', by: 'Rudy', dateText: '1/13/2027' });
  assert.equal(flag.propId, 'lex');
  assert.equal(flag.photo, 'https://x/y.jpg');
  assert.equal(flag.resolved, false);
  assert.equal(H.hasMoney(flag.note), false);
  const wo = H.fixWorkOrder(f.item, out.checks[0], { id: 'wo_1', dueDate: '2027-01-14' });
  assert.equal(wo.assignedTo, '__team__');
  assert.equal(wo.community, 'The Lexington Club');
  assert.equal(H.hasMoney(wo.details), false);
});

test('status and retention', () => {
  const out = H.plan({ project, sections, property: { id: 'lex' }, routes, today: '2026-12-14', baseDate: '2026-12-12' });
  const c = out.checks[0];
  assert.equal(H.checkState(c, out.items, routes, '2026-12-14').state, 'upcoming');
  assert.equal(H.checkState(c, out.items, routes, '2027-01-13').state, 'today');
  assert.equal(H.checkState(c, out.items, routes, '2027-01-20').state, 'overdue');
  const done = out.items.map(i => i.checkId === c.id ? Object.assign({}, i, { result: 'ok', photos: [{ url: 'u', path: 'p' }] }) : i);
  assert.equal(H.checkState(c, done, routes, '2027-01-20').state, 'done');
  assert.equal(H.planActive(out.plan, '2027-12-20'), true);
  assert.equal(H.planActive(out.plan, '2028-01-15'), false);
});

test('client report hides problem notes and crew names', () => {
  const out = H.plan({ project, sections, property: { id: 'lex' }, routes, today: '2026-12-14', baseDate: '2026-12-12' });
  const c = out.checks[0];
  const items = out.items.map((i, n) => i.checkId !== c.id || n > 1 ? i : Object.assign({}, i, { result: n ? 'flag' : 'ok', issueType: n ? 'dead' : '', note: n ? 'secret note' : '', checkedBy: 'Rudy', checkedAt: '2027-01-13T15:00:00Z', photos: [{ url: 'https://u', path: 'p', at: 'a', by: 'Rudy' }] }));
  const r = H.clientReport(project, c, items, {});
  assert.equal(r.ok, true);
  const text = JSON.stringify(r.report);
  assert.equal(text.includes('secret note'), false);
  assert.equal(text.includes('Rudy'), false);
  assert.match(r.report.summary, /1 of 2/);
});

test('looksLikeInstall', () => {
  assert.equal(H.looksLikeInstall(project), true);
  assert.equal(H.looksLikeInstall({ name: 'Palm removal', description: 'cut down the palm' }), false);
  assert.equal(H.looksLikeInstall({ name: 'Garcinia tree install', description: 'Plant one tree' }), true);
  assert.equal(H.looksLikeInstall({ name: 'Pressure wash', description: 'driveway' }), false);
});
