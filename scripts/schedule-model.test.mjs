// node scripts/schedule-model.test.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const M = require('./schedule-model.js');

let n = 0;
function t(name, fn) { fn(); n++; console.log('ok', name); }

// January 2026: the 5th, 12th, 19th, and 26th are Mondays (1st through 4th).
const jan5 = new Date(2026, 0, 5);
const jan12 = new Date(2026, 0, 12);
const jan18 = new Date(2026, 0, 18);
const jan19 = new Date(2026, 0, 19);
const jan20 = new Date(2026, 0, 20);
const feb2 = new Date(2026, 1, 2);

t('1st and 3rd Monday is the real Monday, not last service plus 15 days', () => {
  var next = M.nextServiceFromMonthlyPattern(jan5, 'Monday', [1, 3]);
  assert.equal(M.formatDateForInput(next), '2026-01-19');
  assert.notEqual(M.formatDateForInput(next), '2026-01-20');
  var afterThird = M.nextServiceFromMonthlyPattern(jan19, 'Monday', [1, 3]);
  assert.equal(M.formatDateForInput(afterThird), '2026-02-02');
  assert.equal(M.formatDateForInput(feb2), '2026-02-02');
});

t('calculateNextService uses the pattern for 2x Per Month and the interval otherwise', () => {
  var patterned = {
    frequency: '2x Per Month',
    lastServiceDate: 'Jan 5, 2026',
    monthlyWeekday: 'Monday',
    monthlyOccurrences: [1, 3]
  };
  assert.equal(M.calculateNextService(patterned), '2026-01-19');
  var plain = { frequency: '2x Per Month', lastServiceDate: 'Jan 5, 2026' };
  assert.equal(M.calculateNextService(plain), '2026-01-20');
  var weekly = { frequency: 'Weekly', lastServiceDate: 'Jan 5, 2026' };
  assert.equal(M.calculateNextService(weekly), '2026-01-12');
});

t('schedule and crew week use the same due helper', () => {
  var prop = {
    frequency: '2x Per Month',
    lastServiceDate: 'Jan 5, 2026',
    monthlyWeekday: 'Monday',
    monthlyOccurrences: [1, 3]
  };
  assert.equal(M.isPropertyDue(prop, jan18), false);
  assert.equal(M.isPropertyDue(prop, jan19), true);
  assert.equal(M.isPropertyDue(prop, jan20), true);
  assert.equal(M.isPropertyDueThisWeek(prop, jan19), M.isPropertyDue(prop, jan19));
  assert.equal(M.isPropertyDueThisWeek(prop, jan18), M.isPropertyDue(prop, jan18));
  var weekly = { frequency: 'Weekly', lastServiceDate: 'Jan 5, 2026' };
  assert.equal(M.isPropertyDue(weekly, jan12), true);
  assert.equal(M.isPropertyDue(weekly, new Date(2026, 0, 11)), false);
  assert.equal(M.isPropertyDueThisWeek(weekly, jan12), true);
});

t('never serviced is due; As Needed and Custom are not', () => {
  assert.equal(M.isPropertyDue({ frequency: 'Bi-Weekly' }, jan12), true);
  assert.equal(M.isPropertyDue({ frequency: 'Monthly' }, jan12), true);
  assert.equal(M.isPropertyDue({ frequency: 'As Needed', lastServiceDate: '' }, jan12), false);
  assert.equal(M.isPropertyDue({ frequency: 'Custom' }, jan12), false);
  assert.equal(M.isPropertyDue({ frequency: '' }, jan12), false);
  assert.equal(M.isPropertyDue(null, jan12), false);
});

t('2x Per Week stays off a route day that is not a service day', () => {
  var prop = { frequency: '2x Per Week', serviceDays: ['Monday', 'Thursday'], lastServiceDate: 'Jan 5, 2026' };
  assert.equal(M.stopDueOnDate(prop, 'Thursday', new Date(2026, 0, 8)), true);
  assert.equal(M.stopDueOnDate(prop, 'Tuesday', new Date(2026, 0, 6)), false);
  assert.equal(M.stopDueOnDate(null, 'Monday', jan5), true);
});

t('undated completion counts only in its week; a dated route counts its own stops', () => {
  var route = { id: 'r1', day: 'Monday' };
  var key = M.getWeekKey('r1', jan19);
  var done = { completed: true, completedWeekKey: key, propId: 'p1' };
  assert.equal(M.stopCompletedOn(route, done, jan19), true);
  assert.equal(M.stopCompletedOn(route, done, jan12), false);
  assert.equal(M.stopCompletedOn({ id: 'r2', date: '2026-01-12' }, { completed: true }, jan12), true);
  assert.equal(M.stopCompletedOn(route, { completed: false, completedWeekKey: key }, jan19), false);
  var iso = { completed: true, completedAtISO: new Date(2026, 0, 19, 15, 0, 0).toISOString() };
  assert.equal(M.stopCompletedOn(route, iso, jan19), true);
  assert.equal(M.stopCompletedOn(route, iso, new Date(2026, 0, 26)), false);
});

t('applyNextServiceDate stores the pattern date, not a 15-day shift', () => {
  var prop = {
    frequency: '2x Per Month',
    lastServiceDate: 'Jan 5, 2026',
    monthlyWeekday: 'Monday',
    monthlyOccurrences: [1, 3]
  };
  assert.equal(M.applyNextServiceDate(prop), 'Jan 19, 2026');
  assert.equal(prop.nextServiceDate, 'Jan 19, 2026');
});

console.log(n + ' tests passed');
