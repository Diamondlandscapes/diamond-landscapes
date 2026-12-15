import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const P = require('./payroll-model.js');

let n = 0;
function t(name, fn) { fn(); n++; console.log('ok', name); }

const yulieth = { id: 'yulieth', name: 'Yulieth' };
const ana = { id: 'ana', name: 'Ana' };

t('Dec 15 sits in the period that ends on the Dec 25 payday', () => {
  const p = P.periodContaining('2026-12-15');
  assert.equal(p.start, '2026-12-12');
  assert.equal(p.end, '2026-12-25');
  assert.equal(P.periodContaining('2026-12-11').end, '2026-12-11');
  assert.equal(P.periodContaining('2026-12-25').start, '2026-12-12');
  assert.equal(P.projectionPeriod('2026-12-15').end, '2026-12-11');
  assert.equal(P.projectionPeriod('2026-12-25').start, '2026-12-12');
});

t('an absence removes the day even when the person is on a route', () => {
  const work = P.personDays('yulieth', '2026-12-12', '2026-12-25', [
    { crewId: 'yulieth', date: '2026-12-14', status: 'absent' },
    { crewId: 'yulieth', date: '2026-12-15', status: 'present' },
    { crewId: 'yulieth', date: '2026-12-16', status: 'halfday' }
  ], [
    { date: '2026-12-14', crewId: 'yulieth' },
    { date: '2026-12-17', crewId: 'yulieth' }
  ]);
  assert.equal(work.absent, 1);
  assert.equal(work.days, 1 + 0.5 + 1);
});

t('gross is days times the day rate, and a missing rate is not invented', () => {
  const period = P.periodContaining('2026-12-15');
  const out = P.periodRows(period, [yulieth, ana], [
    { crewId: 'yulieth', date: '2026-12-14', status: 'absent' },
    { crewId: 'yulieth', date: '2026-12-15', status: 'present' },
    { crewId: 'ana', date: '2026-12-15', status: 'present' }
  ], [], { yulieth: 180, ana: null });
  const y = out.rows.find(function (r) { return r.crewId === 'yulieth'; });
  const a = out.rows.find(function (r) { return r.crewId === 'ana'; });
  assert.equal(y.days, 1);
  assert.equal(y.absent, 1);
  assert.equal(y.gross, 180);
  assert.equal(a.rate, null);
  assert.equal(a.gross, null);
  assert.equal(out.total, 180);
  assert.equal(out.complete, false);
  assert.equal(out.missingRates, 1);
});

console.log(n + ' tests passed');
