// Finance / Projections — pure math on data Bills & Expenses and Projects
// already store. No bank API and no invented balances. A missing number
// stays null. Payroll on the cash line is every other Friday after
// 2026-12-11 (that Friday is treated as already paid). The paycheck is
// half a monthly payroll bill unless the bill itself says biweekly.
(function (root) {
  var B = root.Bills;
  var P = root.Projects;
  var PAYDAY_ANCHOR = '2026-12-11';
  var GOAL = { target: 30000, start: '2026-12-10', end: '2026-12-31', setOn: '2026-12-10' };
  var WEIGHT = { current: 1, d1_30: 0.8, d31_60: 0.5, d60: 0.25 };

  function cents(n) { return B.cents(n); }

  function ageBucket(due, today) {
    if (!B.isISODate(due) || due >= today) return 'current';
    var days = B.daysBetween(due, today) || 0;
    if (days <= 30) return 'd1_30';
    if (days <= 60) return 'd31_60';
    return 'd60';
  }

  function cashNow(balances, today) {
    var chase = B.balanceView(balances && balances.chase0714, today);
    var boa = B.balanceView(balances && balances.boa1003, today);
    var dates = [chase.asOf, boa.asOf].filter(function (d) { return B.isISODate(String(d || '').slice(0, 10)); });
    dates.sort();
    var total = (chase.amount == null || boa.amount == null) ? null : cents(chase.amount + boa.amount);
    return { chase: chase, boa: boa, total: total, asOf: dates[0] || '', latestAsOf: dates.length ? dates[dates.length - 1] : '' };
  }

  function aging(invoices, today) {
    var buckets = { current: 0, d1_30: 0, d31_60: 0, d60: 0 };
    var byCustomer = {};
    var open = [];
    (invoices || []).forEach(function (inv) {
      if (!inv || inv.status === 'paid') return;
      var amount = cents(inv.amount || 0);
      var bucket = ageBucket(inv.dueDate, today);
      buckets[bucket] = cents(buckets[bucket] + amount);
      var name = String(inv.customer || 'Unknown customer');
      if (!byCustomer[name]) byCustomer[name] = { customer: name, total: 0, current: 0, d1_30: 0, d31_60: 0, d60: 0, invoices: [] };
      byCustomer[name][bucket] = cents(byCustomer[name][bucket] + amount);
      byCustomer[name].total = cents(byCustomer[name].total + amount);
      byCustomer[name].invoices.push({
        id: inv.id || '',
        number: inv.invoiceNumber || '',
        amount: amount,
        dueDate: inv.dueDate || '',
        bucket: bucket,
        daysOverdue: B.invoiceDaysOverdue(inv, today)
      });
      open.push(inv);
    });
    var customers = Object.keys(byCustomer).map(function (k) { return byCustomer[k]; });
    customers.sort(function (a, b) { return b.total - a.total || a.customer.localeCompare(b.customer); });
    var total = cents(buckets.current + buckets.d1_30 + buckets.d31_60 + buckets.d60);
    return { total: open.length ? total : 0, count: open.length, buckets: buckets, customers: customers };
  }

  function isFinancing(bill) {
    if (!bill) return false;
    var cat = bill.category || '';
    if (cat === 'Loans' || cat === 'Card minimums/Affirm') return true;
    return /forward|youlend|you lend|affirm|loan|truck|lift|financ/i.test(String(bill.name || '') + ' ' + String(bill.notes || ''));
  }

  function balanceFromNotes(notes) {
    var m = /(?:balance|principal|remaining)\s*[:\s]*\$?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i.exec(String(notes || ''));
    if (!m) return null;
    var n = Number(m[1].replace(/,/g, ''));
    return isFinite(n) ? cents(n) : null;
  }

  function financing(templates) {
    return (templates || []).filter(function (t) {
      return t && t.active !== false && isFinancing(t);
    }).map(function (t) {
      return {
        id: t.id,
        name: t.name || 'Financing',
        category: t.category || '',
        monthly: cents(t.amount || 0),
        dueDay: t.dueDay,
        balance: balanceFromNotes(t.notes),
        estimate: !!(t.variableAmount || t.type === 'credit_card'),
        notes: t.notes || ''
      };
    }).sort(function (a, b) { return b.monthly - a.monthly || a.name.localeCompare(b.name); });
  }

  function isPayroll(bill) {
    return !!(bill && (bill.category === 'Payroll' || /payroll|paycheck/i.test(bill.name || '')));
  }

  function paycheckOf(templates, override) {
    if (override != null && override !== '' && isFinite(Number(override)) && Number(override) > 0) {
      var computed = cents(override);
      return {
        amount: computed,
        basis: 'Paycheck is the computed payroll for the last finished pay period (' + B.money(computed) + '), taken in full on each payday.'
      };
    }
    var monthly = 0;
    var stated = 0;
    var any = false;
    var statedAny = false;
    (templates || []).forEach(function (t) {
      if (!t || t.active === false || !isPayroll(t)) return;
      any = true;
      var text = String(t.name || '') + ' ' + String(t.notes || '');
      if (/biweekly|bi-weekly|every other friday/i.test(text)) {
        statedAny = true;
        stated = cents(stated + (Number(t.amount) || 0));
      } else monthly = cents(monthly + (Number(t.amount) || 0));
    });
    if (!any) {
      return { amount: null, basis: 'No payroll bill is on file, so the line does not subtract paychecks.' };
    }
    if (statedAny && monthly === 0) {
      return { amount: stated, basis: 'Paycheck amount is the biweekly payroll bill (' + B.money(stated) + ').' };
    }
    var half = cents(monthly / 2);
    var amount = cents(half + stated);
    return {
      amount: amount,
      basis: 'Paycheck is half the monthly payroll bill (' + B.money(monthly) + (stated ? ' plus ' + B.money(stated) + ' marked biweekly' : '') + '), every other Friday. Dec 11, 2026 is treated as already paid.'
    };
  }

  function isPayday(date) {
    var n = B.daysBetween(PAYDAY_ANCHOR, date);
    return n != null && n > 0 && n % 14 === 0;
  }

  function monthsFrom(start, end) {
    var out = [];
    var ym = String(start || '').slice(0, 7);
    var last = String(end || '').slice(0, 7);
    var guard = 0;
    while (B.isMonthKey(ym) && ym <= last && guard < 36) {
      out.push(ym);
      ym = B.addMonths(ym, 1);
      guard++;
    }
    return out;
  }

  function horizonEnd(today, mode) {
    var monthEnd = B.monthKeyFromDate(today);
    var last = B.lastDayOfMonth(monthEnd);
    var endOfMonth = monthEnd + '-' + (last < 10 ? '0' : '') + last;
    if (mode === 'month') return endOfMonth;
    var days = mode === '30' ? 30 : 60;
    var far = B.addDays(today, days);
    return far > endOfMonth ? far : endOfMonth;
  }

  function billOutflows(templates, payments, transactions, today, end) {
    var hits = [];
    var ym0 = B.monthKeyFromDate(today);
    monthsFrom(ym0, end.slice(0, 7)).forEach(function (ym) {
      // Paid status comes only from billPayments (pay_{billId}_{YYYY-MM}).
      // A bank line is not treated as a payment, even if it was assigned to a bill.
      B.instancesForMonth(templates, payments, ym, today, []).forEach(function (inst) {
        if (!inst || inst.paid || !(inst.remaining > 0)) return;
        if (isPayroll(inst)) return;
        var when = inst.dueDate < today ? today : inst.dueDate;
        if (when > end) return;
        hits.push({
          date: when,
          amount: cents(inst.remaining),
          label: inst.name,
          estimate: !!inst.estimateAmount,
          kind: 'bill'
        });
      });
    });
    (templates || []).forEach(function (t) {
      if (!t || t.recurrence !== 'once' || t.active === false || isPayroll(t)) return;
      if (!B.isISODate(t.dueDate)) return;
      var ym = B.monthKeyFromDate(t.dueDate);
      if (ym >= ym0 && ym <= end.slice(0, 7)) return;
      var pays = B.paymentsFor(payments, t.id, ym);
      var paid = 0;
      pays.forEach(function (p) { paid = cents(paid + (Number(p.amountPaid) || 0)); });
      var rem = cents(Math.max(0, (Number(t.amount) || 0) - paid));
      if (!(rem > 0)) return;
      var when = t.dueDate < today ? today : t.dueDate;
      if (when > end || when < today) return;
      hits.push({ date: when, amount: rem, label: t.name || 'Bill', estimate: false, kind: 'bill' });
    });
    return hits;
  }

  // Unpaid non-payroll bills from earlier months that already have a payment
  // record (the month was being tracked). One combined line, dated today,
  // so month-end cash includes them. Current-month bills stay on their own dates.
  function priorOverdue(templates, payments, today) {
    var current = B.monthKeyFromDate(today);
    var months = {};
    (payments || []).forEach(function (p) {
      var ym = p && String(p.month || '').slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(ym) && ym < current) months[ym] = true;
    });
    var amount = 0;
    var count = 0;
    Object.keys(months).sort().forEach(function (ym) {
      B.instancesForMonth(templates, payments, ym, today, []).forEach(function (inst) {
        if (!inst || inst.paid || !(inst.remaining > 0) || isPayroll(inst)) return;
        if (!(inst.dueDate < today)) return;
        amount = cents(amount + inst.remaining);
        count++;
      });
    });
    return { amount: amount, count: count, label: 'Overdue bills from prior months' };
  }

  function receivableInflows(invoices, today, end, countAr, weight) {
    if (!countAr) return [];
    var hits = [];
    (invoices || []).forEach(function (inv) {
      if (!inv || inv.status === 'paid') return;
      var due = B.isISODate(inv.dueDate) ? inv.dueDate : today;
      var when = due < today ? today : due;
      if (when > end) return;
      var bucket = ageBucket(inv.dueDate, today);
      var factor = weight ? WEIGHT[bucket] : 1;
      var amount = cents((Number(inv.amount) || 0) * factor);
      if (!(amount > 0)) return;
      hits.push({
        date: when,
        amount: amount,
        label: (inv.customer || 'Invoice') + (weight && factor < 1 ? ' · ' + Math.round(factor * 100) + '%' : ''),
        kind: 'ar'
      });
    });
    return hits;
  }

  function projectLine(input) {
    var today = input.today || B.todayISO(new Date());
    var end = horizonEnd(today, input.horizon || '60');
    var banks = cashNow(input.balances, today);
    var pay = paycheckOf(input.bills, input.payrollAmount);
    var overdue = priorOverdue(input.bills, input.payments, today);
    if (banks.total == null) {
      return { ok: false, reason: 'Both bank balances are required before the line can start.', days: [], end: end, paycheck: pay, overduePrior: overdue, lowest: null, negative: [] };
    }
    var outs = billOutflows(input.bills, input.payments, input.transactions, today, end);
    var ins = receivableInflows(input.invoices, today, end, input.countAr !== false, !!input.weightAr);
    var byDay = {};
    function day(date) {
      if (!byDay[date]) byDay[date] = { date: date, in: 0, out: 0, items: [] };
      return byDay[date];
    }
    ins.forEach(function (hit) {
      var row = day(hit.date);
      row.in = cents(row.in + hit.amount);
      row.items.push(hit);
    });
    outs.forEach(function (hit) {
      var row = day(hit.date);
      row.out = cents(row.out + hit.amount);
      row.items.push(hit);
    });
    if (overdue.amount > 0) {
      var dueRow = day(today);
      dueRow.out = cents(dueRow.out + overdue.amount);
      dueRow.items.push({ date: today, amount: overdue.amount, label: overdue.label, kind: 'overdue-prior', count: overdue.count });
    }
    var cursor = today;
    while (cursor <= end) {
      if (isPayday(cursor) && pay.amount != null) {
        var row = day(cursor);
        row.out = cents(row.out + pay.amount);
        row.items.push({ date: cursor, amount: pay.amount, label: 'Payroll', kind: 'payroll' });
      }
      cursor = B.addDays(cursor, 1);
    }
    var cash = banks.total;
    var days = [];
    var lowest = null;
    var negative = [];
    cursor = today;
    while (cursor <= end) {
      var row = byDay[cursor] || { date: cursor, in: 0, out: 0, items: [] };
      cash = cents(cash + row.in - row.out);
      var point = { date: cursor, cash: cash, in: row.in, out: row.out, items: row.items };
      days.push(point);
      if (!lowest || cash < lowest.cash) lowest = { date: cursor, cash: cash };
      if (cash < 0) negative.push({ date: cursor, cash: cash });
      cursor = B.addDays(cursor, 1);
    }
    return { ok: true, days: days, end: end, paycheck: pay, overduePrior: overdue, lowest: lowest, negative: negative, start: banks.total };
  }

  function dateInMonth(value, ym) {
    return String(value || '').slice(0, 7) === ym;
  }

  function projectProfit(projects, privateById, from, to) {
    var total = 0;
    var any = false;
    var count = 0;
    (projects || []).forEach(function (project) {
      if (!project || !B.isISODate(project.date)) return;
      if (from && project.date < from) return;
      if (to && project.date > to) return;
      var fin = P.financeOf((privateById || {})[project.id]);
      if (fin.profit == null) return;
      any = true;
      count++;
      total = cents(total + fin.profit);
    });
    return { profit: any ? total : null, count: count };
  }

  function monthSnapshot(input) {
    var today = input.today || B.todayISO(new Date());
    var ym = B.monthKeyFromDate(today);
    var picture = B.monthPicture({
      today: today,
      month: ym,
      bills: input.bills,
      payments: input.payments,
      transactions: input.transactions,
      accounts: input.accounts,
      balances: input.balances
    });
    var invoiced = 0;
    var invoicedCount = 0;
    var collected = 0;
    var collectedCount = 0;
    (input.invoices || []).forEach(function (inv) {
      if (!inv) return;
      if (dateInMonth(inv.createdAt, ym)) {
        invoiced = cents(invoiced + (Number(inv.amount) || 0));
        invoicedCount++;
      }
      if (inv.status === 'paid' && dateInMonth(inv.updatedAt, ym)) {
        collected = cents(collected + (Number(inv.amount) || 0));
        collectedCount++;
      }
    });
    var marked = B.summarize(B.instancesForMonth(input.bills, input.payments, ym, today, []));
    var bankSpend = 0;
    var unknownBudgets = false;
    (picture.budgets || []).forEach(function (b) {
      if (!b.actual || b.actual.amount == null) unknownBudgets = true;
      else bankSpend = cents(bankSpend + b.actual.amount);
    });
    var expenses = cents(marked.paid + bankSpend);
    var projects = projectProfit(input.projects, input.privateById, ym + '-01', ym + '-31');
    var fresh = bankFreshness(input);
    return {
      month: ym,
      label: B.monthLabel(ym),
      invoiced: invoiced,
      invoicedCount: invoicedCount,
      collected: collected,
      collectedCount: collectedCount,
      billsMarkedPaid: marked.paid,
      bankSpend: unknownBudgets && bankSpend === 0 ? null : bankSpend,
      expenses: expenses,
      expensesIncomplete: unknownBudgets,
      net: cents(collected - expenses),
      projectProfit: projects.profit,
      projectCount: projects.count,
      bankAsOf: fresh.importThrough
    };
  }

  function goalView(input) {
    var computed = projectProfit(input.projects, input.privateById, GOAL.start, GOAL.end);
    var manual = input.manualGoal;
    var manualSet = manual != null && manual !== '' && isFinite(Number(manual));
    var progress = manualSet ? cents(manual) : computed.profit;
    return {
      target: GOAL.target,
      start: GOAL.start,
      end: GOAL.end,
      setOn: GOAL.setOn,
      projectProfit: computed.profit,
      projectCount: computed.count,
      manual: manualSet ? cents(manual) : null,
      progress: progress,
      source: manualSet ? 'manual' : (computed.profit == null ? 'none' : 'projects'),
      ratio: progress == null || !GOAL.target ? null : progress / GOAL.target
    };
  }

  function bankFreshness(input) {
    var through = [];
    (input.accounts || []).forEach(function (a) {
      var day = a && a.freshness && String(a.freshness.throughDate || '').slice(0, 10);
      if (B.isISODate(day)) through.push(day);
    });
    var metaDay = input.importMeta && String(input.importMeta.throughDate || input.importMeta.importedAt || '').slice(0, 10);
    if (B.isISODate(metaDay)) through.push(metaDay);
    through.sort();
    var balances = [];
    ['chase0714', 'boa1003'].forEach(function (key) {
      var slot = input.balances && input.balances[key];
      var day = slot && String(slot.asOf || '').slice(0, 10);
      if (B.isISODate(day)) balances.push(day);
    });
    balances.sort();
    return {
      importThrough: through.length ? through[0] : '',
      balanceAsOf: balances.length ? balances[0] : ''
    };
  }

  function billsDue(input) {
    var today = input.today;
    var ym = B.monthKeyFromDate(today);
    var rows = B.sortInstances(B.instancesForMonth(input.bills, input.payments, ym, today, []));
    var open = rows.filter(function (r) { return r && !r.paid && r.remaining > 0; });
    var past = open.filter(function (r) { return r.dueDate < today; });
    return {
      month: ym,
      unpaid: open,
      unpaidTotal: open.reduce(function (n, r) { return cents(n + r.remaining); }, 0),
      pastDue: past,
      pastDueTotal: past.reduce(function (n, r) { return cents(n + r.remaining); }, 0),
      financing: financing(input.bills)
    };
  }

  function build(input) {
    var src = input || {};
    var today = src.today || B.todayISO(new Date());
    var pack = {
      today: today,
      balances: src.balances,
      invoices: src.invoices || [],
      bills: src.bills || [],
      payments: src.payments || [],
      transactions: src.transactions || [],
      accounts: src.accounts || [],
      projects: src.projects || [],
      privateById: src.privateById || {},
      importMeta: src.importMeta || null,
      countAr: src.countAr !== false,
      weightAr: !!src.weightAr,
      horizon: src.horizon || '60',
      manualGoal: src.manualGoal
    };
    return {
      today: today,
      bank: bankFreshness(pack),
      cash: cashNow(pack.balances, today),
      ar: aging(pack.invoices, today),
      owed: billsDue(pack),
      line: projectLine(pack),
      month: monthSnapshot(pack),
      goal: goalView(pack)
    };
  }

  function sampleBundle(today) {
    var day = today || '2026-12-11';
    var data = B.sampleData(day);
    data.balances.chase0714.asOf = day;
    data.balances.boa1003.asOf = day;
    var samples = [
      { id: 'inv_old', customer: 'Palm Court HOA', invoiceNumber: 'INV-1001', amount: 4200, dueDate: B.addDays(day, -75), status: 'open' },
      { id: 'inv_mid', customer: 'Harbor Club', invoiceNumber: 'INV-1046', amount: 1800, dueDate: B.addDays(day, -40), status: 'open' },
      { id: 'inv_recent', customer: 'Sample Residence', invoiceNumber: 'INV-1045', amount: 1250, dueDate: B.addDays(day, -12), status: 'open' },
      { id: 'inv_current', customer: 'Palm Court HOA', invoiceNumber: 'INV-1102', amount: 2400, dueDate: B.addDays(day, 9), status: 'open' }
    ];
    data.invoices = samples.map(function (row) {
      var prepared = B.prepareInvoice(Object.assign({ source: 'manual', notes: 'SAMPLE invoice.', updatedBy: 'sample', createdAt: day.slice(0, 7) + '-02T15:00:00.000Z' }, row));
      prepared.invoice.updatedAt = day + 'T15:00:00.000Z';
      return prepared.invoice;
    });
    var paid = B.prepareInvoice({
      id: 'inv_paid', customer: 'Harbor Club', invoiceNumber: 'INV-1090', amount: 900, dueDate: B.addDays(day, -2),
      status: 'paid', source: 'manual', notes: 'SAMPLE paid invoice.', updatedBy: 'sample',
      createdAt: day.slice(0, 7) + '-01T15:00:00.000Z'
    }).invoice;
    paid.updatedAt = day.slice(0, 7) + '-04T15:00:00.000Z';
    data.invoices.push(paid);
    var extra = B.prepareTemplate({
      id: 'bill_youlend', name: 'YouLend', category: 'Loans', amount: 980, recurrence: 'monthly', dueDay: 18,
      type: 'fixed', notes: 'SAMPLE financing payment. Remaining balance is not stored.', active: true, updatedBy: 'sample'
    });
    if (extra.ok) data.bills.push(extra.bill);
    data.today = day;
    data.projects = [{ id: 'proj_sample', name: 'TEST Lexington install', date: day, kind: 'stops' }];
    data.privateById = {
      proj_sample: { contractAmount: 12000, materialsCost: 2800, otherCost: 700, laborCost: 0, laborCovered: true }
    };
    data.sample = true;
    return data;
  }

  var api = {
    PAYDAY_ANCHOR: PAYDAY_ANCHOR,
    GOAL: GOAL,
    WEIGHT: WEIGHT,
    cashNow: cashNow,
    aging: aging,
    financing: financing,
    paycheckOf: paycheckOf,
    isPayday: isPayday,
    horizonEnd: horizonEnd,
    projectLine: projectLine,
    monthSnapshot: monthSnapshot,
    goalView: goalView,
    billsDue: billsDue,
    projectProfit: projectProfit,
    bankFreshness: bankFreshness,
    build: build,
    sampleBundle: sampleBundle
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FinanceDash = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
