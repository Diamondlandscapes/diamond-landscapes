// node scripts/workorders-archive.test.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const A = require('./workorders-archive.js');

let n = 0;
function t(name, fn) { fn(); n++; console.log('ok', name); }

const TODAY = '2026-12-18';
// 11:30pm Eastern on Dec 17 is already Dec 18 in UTC.
const LATE_UTC_STILL_DEC_17_ET = new Date('2026-12-18T04:30:00.000Z');

function wo(status, dateCompleted, completedOn) {
  return { id: 'wo_test', status: status, dateCompleted: dateCompleted || '', completedOn: completedOn || '' };
}

function resetSession() {
  globalThis._woAutoArchiveRan = false;
  globalThis._woAutoArchiveCacheRan = false;
  globalThis._managerSessionUnlocked = false;
  globalThis._dlFixture = false;
  globalThis._isCrewSession = function () { return false; };
  globalThis.state = { role: 'crew', workOrders: [] };
}

t('6 calendar days is not archived', () => {
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', '12/12/2026'), TODAY), false);
  assert.equal(A.calendarDaysBetween(A.parseWorkOrderCompletionYmd('12/12/2026'), A.parseWorkOrderCompletionYmd(TODAY)), 6);
});

t('7 calendar days is archived', () => {
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', '12/11/2026'), TODAY), true);
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', '', '12/11/2026'), TODAY), true);
});

t('more than 7 calendar days is archived', () => {
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', '12/10/2026'), TODAY), true);
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', '1/1/2026'), TODAY), true);
});

t('missing or invalid completion dates are skipped', () => {
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', '', ''), TODAY), false);
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', '   ', ''), TODAY), false);
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', 'yesterday', ''), TODAY), false);
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', '2026-02-31', ''), TODAY), false);
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', '13/11/2026', ''), TODAY), false);
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', 'not-a-date', ''), TODAY), false);
  assert.equal(A.parseWorkOrderCompletionYmd(''), null);
  assert.equal(A.parseWorkOrderCompletionYmd(null), null);
});

t('non-completed statuses are skipped', () => {
  ['open', 'in progress', 'archived', 'placeholder', ''].forEach(function (status) {
    assert.equal(A.isCompletedWorkOrderReadyToArchive(wo(status, '12/1/2026'), TODAY), false);
  });
  assert.equal(A.isCompletedWorkOrderReadyToArchive(null, TODAY), false);
  assert.equal(A.isCompletedWorkOrderReadyToArchive({ status: 'completed' }, TODAY), false);
});

t('en-US, ISO date, month name, and zoned timestamp all parse', () => {
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', '12/11/2026'), TODAY), true);
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', '6/5/2026'), TODAY), true);
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', '12/11/26'), TODAY), true);
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', '2026-12-11'), TODAY), true);
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', '2026-12-11T22:00:00'), TODAY), true);
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', 'Dec 11, 2026'), TODAY), true);
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', 'December 11, 2026'), TODAY), true);
  // 2026-12-11T04:00:00Z is still Dec 10 in New York.
  var zoned = A.parseWorkOrderCompletionYmd('2026-12-11T04:00:00.000Z');
  assert.deepEqual(zoned, { y: 2026, m: 12, d: 10 });
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', '2026-12-11T04:00:00.000Z'), TODAY), true);
  // Date-only ISO is that calendar day, not the previous evening.
  assert.deepEqual(A.parseWorkOrderCompletionYmd('2026-12-11'), { y: 2026, m: 12, d: 11 });
});

t('dateCompleted wins when both fields are set', () => {
  assert.equal(A.workOrderCompletionRaw(wo('completed', '12/12/2026', '1/1/2026')), '12/12/2026');
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', '12/12/2026', '1/1/2026'), TODAY), false);
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', 'nope', '1/1/2026'), TODAY), false);
});

t('cutoff uses the America/New_York calendar day across DST and UTC midnight', () => {
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', '12/11/2026'), LATE_UTC_STILL_DEC_17_ET), false);
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', '12/10/2026'), LATE_UTC_STILL_DEC_17_ET), true);
  var spring = new Date('2026-03-15T16:00:00.000Z');
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', '3/8/2026'), spring), true);
  assert.equal(A.isCompletedWorkOrderReadyToArchive(wo('completed', '3/9/2026'), spring), false);
});

t('runner archives eligible orders once per manager session', () => {
  resetSession();
  globalThis._managerSessionUnlocked = true;
  globalThis.state = {
    role: 'manager',
    workOrders: [
      { id: 'old', status: 'completed', dateCompleted: '12/11/2026', completedOn: '12/11/2026' },
      { id: 'recent', status: 'completed', dateCompleted: '12/12/2026', completedOn: '' },
      { id: 'open', status: 'open', dateCompleted: '1/1/2026', completedOn: '' },
      { id: 'blank', status: 'completed', dateCompleted: '', completedOn: '' }
    ]
  };
  var saved = [];
  var first = A.autoArchiveCompletedWorkOrders({
    today: TODAY,
    archivedAt: '12/18/2026',
    fromCache: false,
    skipRefresh: true,
    save: function (wo) { saved.push({ id: wo.id, status: wo.status, archivedAt: wo.archivedAt }); }
  });
  assert.equal(first.ran, true);
  assert.equal(first.archived, 1);
  assert.deepEqual(saved, [{ id: 'old', status: 'archived', archivedAt: '12/18/2026' }]);
  assert.equal(globalThis.state.workOrders[0].status, 'archived');
  assert.equal(globalThis.state.workOrders[1].status, 'completed');
  var again = A.autoArchiveCompletedWorkOrders({
    today: TODAY,
    archivedAt: '12/18/2026',
    fromCache: false,
    skipRefresh: true,
    save: function () { throw new Error('should not save again'); }
  });
  assert.equal(again.ran, false);
  assert.equal(again.archived, 0);
});

t('a cache snapshot does not block the server snapshot', () => {
  resetSession();
  globalThis._managerSessionUnlocked = true;
  var order = { id: 'old', status: 'completed', dateCompleted: '12/1/2026', completedOn: '12/1/2026' };
  globalThis.state = { role: 'manager', workOrders: [order] };
  var saves = 0;
  var cache = A.autoArchiveCompletedWorkOrders({
    today: TODAY, archivedAt: '12/18/2026', fromCache: true, skipRefresh: true,
    save: function () { saves++; }
  });
  assert.equal(cache.archived, 1);
  order.status = 'completed';
  order.archivedAt = '';
  var server = A.autoArchiveCompletedWorkOrders({
    today: TODAY, archivedAt: '12/18/2026', fromCache: false, skipRefresh: true,
    save: function () { saves++; }
  });
  assert.equal(server.archived, 1);
  assert.equal(saves, 2);
  var later = A.autoArchiveCompletedWorkOrders({
    today: TODAY, fromCache: false, skipRefresh: true,
    save: function () { throw new Error('should not save again'); }
  });
  assert.equal(later.ran, false);
});

t('crew, locked, and non-manager sessions do not archive', () => {
  resetSession();
  var order = { id: 'old', status: 'completed', dateCompleted: '12/1/2026', completedOn: '' };
  globalThis.state = { role: 'field', workOrders: [order] };
  globalThis._managerSessionUnlocked = true;
  var crew = A.autoArchiveCompletedWorkOrders({ today: TODAY, fromCache: false, skipRefresh: true, save: function () { throw new Error('crew'); } });
  assert.equal(crew.ran, false);
  assert.equal(order.status, 'completed');

  globalThis.state.role = 'manager';
  globalThis._managerSessionUnlocked = false;
  var locked = A.autoArchiveCompletedWorkOrders({ today: TODAY, fromCache: false, skipRefresh: true, save: function () { throw new Error('locked'); } });
  assert.equal(locked.ran, false);

  globalThis._managerSessionUnlocked = true;
  globalThis._isCrewSession = function () { return true; };
  var crewLogin = A.autoArchiveCompletedWorkOrders({ today: TODAY, fromCache: false, skipRefresh: true, save: function () { throw new Error('crew login'); } });
  assert.equal(crewLogin.ran, false);

  globalThis._isCrewSession = function () { return false; };
  globalThis._dlFixture = true;
  var fixture = A.autoArchiveCompletedWorkOrders({ today: TODAY, fromCache: false, skipRefresh: true, save: function () { throw new Error('fixture'); } });
  assert.equal(fixture.ran, false);
  assert.equal(globalThis._woAutoArchiveRan, false);

  globalThis._dlFixture = false;
  var ok = A.autoArchiveCompletedWorkOrders({
    today: TODAY, archivedAt: '12/18/2026', fromCache: false, skipRefresh: true,
    save: function (row) { assert.equal(row.status, 'archived'); }
  });
  assert.equal(ok.archived, 1);
});

t('nothing eligible is a silent no-op and still counts as the session run', () => {
  resetSession();
  globalThis._managerSessionUnlocked = true;
  globalThis.state = { role: 'manager', workOrders: [wo('completed', '12/17/2026')] };
  var calls = 0;
  var result = A.autoArchiveCompletedWorkOrders({
    today: TODAY, fromCache: false, skipRefresh: true,
    save: function () { calls++; }
  });
  assert.equal(result.ran, true);
  assert.equal(result.archived, 0);
  assert.equal(calls, 0);
  assert.equal(globalThis.state.workOrders[0].status, 'completed');
});

console.log(n + ' tests passed');
