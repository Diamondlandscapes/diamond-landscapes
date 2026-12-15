import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('./bills-model.js');
require('./projects-model.js');
const F = require('./finance-dashboard-model.js');
const TODAY = '2026-12-11';

function bundle(extra) {
  return Object.assign(F.sampleBundle(TODAY), extra || {});
}

test('cash is Chase plus Bank of America, and stays blank if either balance is missing', function () {
  const data = bundle();
  const cash = F.cashNow(data.balances, TODAY);
  assert.equal(cash.chase.amount, 18420.55);
  assert.equal(cash.boa.amount, 6110);
  assert.equal(cash.total, 24530.55);
  assert.equal(cash.asOf, TODAY);
  data.balances.boa1003.amount = null;
  assert.equal(F.cashNow(data.balances, TODAY).total, null);
});

test('open invoices age into current, 1-30, 31-60, and 60+, largest customer first', function () {
  const ar = F.aging(bundle().invoices, TODAY);
  assert.equal(ar.count, 4);
  assert.equal(ar.buckets.d60, 4200);
  assert.equal(ar.buckets.d31_60, 1800);
  assert.equal(ar.buckets.d1_30, 1250);
  assert.equal(ar.buckets.current, 2400);
  assert.equal(ar.total, 9650);
  assert.equal(ar.customers[0].customer, 'Palm Court HOA');
  assert.equal(ar.customers[0].total, 6600);
  assert.ok(ar.customers[0].total >= ar.customers[1].total);
});

test('financing lists loans and truck payments, without inventing a remaining balance', function () {
  const rows = F.financing(bundle().bills);
  const names = rows.map(function (r) { return r.name; });
  assert.ok(names.indexOf('YouLend') >= 0);
  assert.ok(names.indexOf('Truck payment') >= 0);
  assert.ok(names.indexOf('Equipment loan') >= 0);
  rows.forEach(function (r) { assert.equal(r.balance, null); });
  const you = rows.filter(function (r) { return r.name === 'YouLend'; })[0];
  assert.equal(you.monthly, 980);
});

test('the cash line skips the Dec 11 paycheck and takes half the monthly payroll on Dec 25', function () {
  const line = F.projectLine(Object.assign(bundle(), { countAr: false, horizon: '30' }));
  assert.equal(line.ok, true);
  assert.equal(line.paycheck.amount, 4250);
  const dec11 = line.days[0];
  assert.equal(dec11.date, TODAY);
  assert.equal(dec11.items.filter(function (i) { return i.kind === 'payroll'; }).length, 0);
  const dec25 = line.days.filter(function (d) { return d.date === '2026-12-25'; })[0];
  const pay = dec25.items.filter(function (i) { return i.kind === 'payroll'; });
  assert.equal(pay.length, 1);
  assert.equal(pay[0].amount, 4250);
  const payrollBill = dec25.items.filter(function (i) { return i.label === 'Crew payroll'; });
  assert.equal(payrollBill.length, 0);
});

test('past-due bills leave today, and counting A/R can be turned off or weighted', function () {
  const off = F.projectLine(Object.assign(bundle(), { countAr: false, horizon: 'month' }));
  const on = F.projectLine(Object.assign(bundle(), { countAr: true, weightAr: false, horizon: 'month' }));
  const weighted = F.projectLine(Object.assign(bundle(), { countAr: true, weightAr: true, horizon: 'month' }));
  assert.ok(off.days[0].cash < on.days[0].cash);
  assert.ok(weighted.days[0].cash < on.days[0].cash);
  assert.ok(weighted.days[0].cash > off.days[0].cash);
  const truck = off.days[0].items.filter(function (i) { return i.label === 'Truck payment'; })[0];
  assert.equal(truck.amount, 740);
});

test('the line flags the lowest cash point', function () {
  const line = F.projectLine(Object.assign(bundle(), { countAr: false, horizon: '60' }));
  const min = line.days.reduce(function (n, d) { return Math.min(n, d.cash); }, Infinity);
  assert.equal(line.lowest.cash, min);
  assert.ok(line.days.some(function (d) { return d.date === line.lowest.date && d.cash === line.lowest.cash; }));
});

test('a bank line does not mark a bill paid, and the import date stays visible', function () {
  const data = bundle();
  const B = require('./bills-model.js');
  const prepared = B.normalizeTransaction({
    source: 'diamond-ops-finance',
    sourceId: 'bank-looks-like-truck',
    accountId: 'chase-0714',
    amount: 740,
    direction: 'out',
    kind: 'bank_debit',
    purchaseDate: '2026-12-08',
    effectiveDate: '2026-12-08',
    status: 'posted',
    merchant: 'Truck payment',
    importedAt: '2026-12-11T15:00:00.000Z',
    target: 'bill',
    billId: 'bill_truck',
    category: 'Vehicles & equipment',
    confidence: 'manual',
    confirmed: true
  });
  assert.equal(prepared.ok, true);
  const owed = F.billsDue(Object.assign({}, data, { transactions: [prepared.tx] }));
  const truck = owed.unpaid.filter(function (r) { return r.billId === 'bill_truck'; })[0];
  assert.equal(truck.remaining, 740);
  assert.equal(F.bankFreshness(data).importThrough, '2026-11-12');
});

test('this month separates invoiced, collected, paid expenses, and project profit', function () {
  const month = F.monthSnapshot(bundle());
  assert.equal(month.month, '2026-12');
  assert.equal(month.invoiced, 9650 + 900);
  assert.equal(month.collected, 900);
  assert.ok(month.expenses > 900);
  assert.equal(month.net, month.collected - month.expenses);
  assert.equal(month.projectProfit, 8500);
});

test('a computed paycheck is taken in full, so a $1000 change moves month-end cash by $1000', function () {
  function endCash(line) { return line.days[line.days.length - 1].cash; }
  const base = F.projectLine(Object.assign(bundle(), { countAr: false, horizon: 'month', payrollAmount: 16800 }));
  const up = F.projectLine(Object.assign(bundle(), { countAr: false, horizon: 'month', payrollAmount: 17800 }));
  assert.equal(Math.round((endCash(base) - endCash(up)) * 100) / 100, 1000);
  const pay = up.days.filter(function (d) { return d.date === '2026-12-25'; })[0].items.filter(function (i) { return i.kind === 'payroll'; })[0];
  assert.equal(pay.amount, 17800);
  assert.equal(base.days[base.days.length - 1].date, '2026-12-31');
});

test('month-end cash includes unpaid bills from a prior tracked month as one line', function () {
  const B = require('./bills-model.js');
  const data = bundle();
  const partial = B.buildPayment({ billId: 'bill_rent', month: '2026-11', amount: 2200 }, 1000, '2026-11-03', 'sample');
  data.payments = data.payments.concat([partial]);
  const line = F.projectLine(Object.assign(data, { countAr: false, horizon: 'month' }));
  const overdue = line.days[0].items.filter(function (i) { return i.kind === 'overdue-prior'; });
  assert.equal(overdue.length, 1);
  assert.equal(overdue[0].label, 'Overdue bills from prior months');
  const nov = B.instancesForMonth(data.bills, data.payments, '2026-11', TODAY, []);
  let expectSum = 0;
  nov.forEach(function (inst) {
    if (!inst || inst.paid || !(inst.remaining > 0)) return;
    if (inst.category === 'Payroll' || /payroll|paycheck/i.test(inst.name || '')) return;
    if (inst.dueDate < TODAY) expectSum = Math.round((expectSum + inst.remaining) * 100) / 100;
  });
  assert.equal(overdue[0].amount, expectSum);
  assert.ok(expectSum > 1000);
  const without = F.projectLine(Object.assign(bundle(), { countAr: false, horizon: 'month' }));
  assert.equal(Math.round((without.days[without.days.length - 1].cash - line.days[line.days.length - 1].cash) * 100) / 100, expectSum);
  assert.equal(line.days[line.days.length - 1].date, '2026-12-31');
});

test('the December goal uses project profit dated Dec 10-31 until a manual number replaces it', function () {
  const fromProjects = F.goalView(bundle());
  assert.equal(fromProjects.progress, 8500);
  assert.equal(fromProjects.source, 'projects');
  assert.equal(fromProjects.target, 30000);
  const manual = F.goalView(Object.assign(bundle(), { manualGoal: 12000 }));
  assert.equal(manual.progress, 12000);
  assert.equal(manual.source, 'manual');
  assert.equal(manual.projectProfit, 8500);
  const empty = F.goalView({ projects: [], privateById: {}, manualGoal: null });
  assert.equal(empty.progress, null);
  assert.equal(empty.source, 'none');
});
