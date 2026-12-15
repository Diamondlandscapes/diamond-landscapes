// Manager-only Finance / Projections. Reads Bills balances, invoices, bills,
// and project office amounts. Crew never get this screen.
(function () {
  var GOAL_KEY = 'dl_finance_goal_manual';

  function F() { return window.FinanceDash || null; }
  function B() { return window.Bills || null; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) {
    var api = B();
    return api ? api.money(n) : (n == null ? '—' : String(n));
  }
  function prefs() {
    window._financeUi = window._financeUi || { horizon: '60', countAr: true, weightAr: false };
    return window._financeUi;
  }
  function manualGoal() {
    if (window._financeGoalManual != null && window._financeGoalManual !== '') return window._financeGoalManual;
    try {
      var raw = localStorage.getItem(GOAL_KEY);
      if (raw == null || raw === '') return null;
      var n = Number(raw);
      return isFinite(n) ? n : null;
    } catch (e) { return null; }
  }
  function asOfText(slot) {
    var raw = slot && slot.asOf ? String(slot.asOf) : '';
    if (!raw) return 'No as-of time stored';
    if (raw.length > 10) {
      var d = new Date(raw);
      if (!isNaN(d.getTime())) {
        try {
          return d.toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET';
        } catch (e) {}
      }
    }
    var api = B();
    return (api ? api.prettyDate(raw.slice(0, 10)) : raw.slice(0, 10)) + ' · no clock time stored';
  }
  function ensureStyles() {
    if (document.getElementById('finance-styles')) return;
    var el = document.createElement('style');
    el.id = 'finance-styles';
    el.textContent = [
      '.fin-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;}',
      '.fin-wide{grid-column:1 / -1;}',
      '.fin-k{font-size:11px;font-weight:700;letter-spacing:.4px;color:var(--text3);text-transform:uppercase;}',
      '.fin-v{font-size:22px;font-weight:800;line-height:1.15;margin-top:2px;}',
      '.fin-note{font-size:12px;color:var(--text3);line-height:1.4;margin-top:4px;}',
      '.fin-row{display:flex;justify-content:space-between;gap:8px;align-items:baseline;padding:7px 0;border-bottom:1px solid var(--border);}',
      '.fin-row:last-child{border-bottom:none;}',
      '.fin-bar{height:8px;border-radius:99px;background:var(--bg3);overflow:hidden;margin-top:6px;}',
      '.fin-bar > div{height:100%;background:var(--green);}',
      '.fin-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch;margin:8px 0 4px;}',
      '.fin-chart{display:block;height:150px;}',
      '.fin-pills{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0;}',
      '.fin-neg{color:var(--red);font-weight:800;}',
      '@media(min-width:800px){.fin-grid{grid-template-columns:repeat(4,1fr);}}'
    ].join('');
    document.head.appendChild(el);
  }
  function stat(label, value, note, extra) {
    return '<div class="card' + (extra || '') + '"><div class="fin-k">' + esc(label) + '</div><div class="fin-v">' + value + '</div>'
      + (note ? '<div class="fin-note">' + note + '</div>' : '') + '</div>';
  }
  function chart(days, lowest) {
    if (!days || !days.length) return '';
    var vals = days.map(function (d) { return d.cash; });
    var min = Math.min.apply(null, vals.concat([0]));
    var max = Math.max.apply(null, vals.concat([0]));
    if (min === max) { min -= 1; max += 1; }
    var w = Math.max(360, days.length * 12);
    var h = 150;
    var pad = 16;
    function x(i) { return pad + (w - pad * 2) * (i / Math.max(1, days.length - 1)); }
    function y(v) { return pad + (h - pad * 2) * (1 - (v - min) / (max - min)); }
    var pts = days.map(function (d, i) { return x(i).toFixed(1) + ',' + y(d.cash).toFixed(1); }).join(' ');
    var zero = y(0);
    var lowI = 0;
    days.forEach(function (d, i) { if (lowest && d.date === lowest.date) lowI = i; });
    return '<div class="fin-scroll"><svg class="fin-chart" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" role="img" aria-label="Cash projection">'
      + '<line x1="' + pad + '" y1="' + zero.toFixed(1) + '" x2="' + (w - pad) + '" y2="' + zero.toFixed(1) + '" stroke="rgba(248,81,73,.45)" stroke-dasharray="3 3"/>'
      + '<polyline fill="none" stroke="#3fb950" stroke-width="2.5" points="' + pts + '"/>'
      + '<circle cx="' + x(lowI).toFixed(1) + '" cy="' + y(days[lowI].cash).toFixed(1) + '" r="4" fill="#f0883e"/>'
      + '</svg></div>';
  }
  function bucketLine(label, amount, total) {
    var pct = total > 0 ? Math.max(2, Math.round(amount / total * 100)) : 0;
    if (!(amount > 0)) pct = 0;
    return '<div style="margin-top:8px;"><div class="fin-row" style="border:none;padding:0;"><span>' + esc(label) + '</span><b>' + esc(money(amount)) + '</b></div>'
      + '<div class="fin-bar"><div style="width:' + pct + '%;"></div></div></div>';
  }

  function payrollAmountFor(today) {
    try {
      if (typeof state === 'undefined' || state.role !== 'manager' || !window.Payroll || typeof _crewDailyRate !== 'function') return null;
      var period = window.Payroll.projectionPeriod(today);
      if (!period) return null;
      var rates = {};
      var any = false;
      (state.crew || []).forEach(function (c) {
        if (!c || !c.id) return;
        var rate = _crewDailyRate(c.id);
        if (rate != null) { rates[c.id] = rate; any = true; }
      });
      if (!any) return null;
      var att = (state.attendance || []).map(function (r) {
        var day = typeof normalizeAttDate === 'function' ? normalizeAttDate(r.date) : String(r && r.date || '').slice(0, 10);
        return { crewId: r.crewId, date: day, status: r.status };
      });
      var out = window.Payroll.periodRows(period, state.crew || [], att, state.routes || [], rates);
      if (!out.complete || !(out.total > 0)) return null;
      return out.total;
    } catch (ePay) { return null; }
  }

  function readPack() {
    var api = F();
    var bills = B();
    var today = bills.todayISO(new Date());
    var ui = prefs();
    var manual = manualGoal();
    if (window._dlFixtureName === 'finance' && window._financeSample) {
      return api.build(Object.assign({}, window._financeSample, {
        today: today,
        countAr: ui.countAr,
        weightAr: ui.weightAr,
        horizon: ui.horizon,
        manualGoal: manual
      }));
    }
    return api.build({
      today: today,
      balances: window._financeBalances,
      invoices: window._financeInvoices || [],
      bills: window._billsTemplates || [],
      payments: window._billPayments || [],
      transactions: window._financeTransactions || [],
      accounts: window._financeAccounts || [],
      projects: (typeof state !== 'undefined' && state.projects) || [],
      privateById: window._projectPrivateById || {},
      importMeta: window._financeImportMeta || null,
      countAr: ui.countAr,
      weightAr: ui.weightAr,
      horizon: ui.horizon,
      manualGoal: manual,
      payrollAmount: payrollAmountFor(today)
    });
  }

  window.renderFinance = function () {
    ensureStyles();
    var root = document.getElementById('finance-root');
    if (!root) return;
    if (typeof state === 'undefined' || state.role !== 'manager') { root.innerHTML = ''; return; }
    var api = F();
    var bills = B();
    if (!api || !bills) {
      root.innerHTML = '<div class="card">Finance could not load. Refresh and try again.</div>';
      return;
    }
    var view = readPack();
    var ui = prefs();
    var html = '';
    if (window._dlFixtureName === 'finance') {
      html += '<div style="font-size:12px;color:var(--text);background:rgba(227,179,65,.12);border:1px solid rgba(227,179,65,.45);border-radius:10px;padding:10px 12px;margin-bottom:12px;"><b>SAMPLE DATA</b> — fixture numbers on this computer only. Not the company books.</div>';
    }
    html += '<div style="font-size:20px;font-weight:800;">Finance</div>';
    html += '<div class="fin-note" style="margin-bottom:8px;">Manager only. Cash, invoices, and bills come from Bills &amp; Expenses. Project profit comes from the office amounts on Projects. This is not a live bank connection.</div>';
    var through = view.bank && view.bank.importThrough;
    var typed = view.bank && view.bank.balanceAsOf;
    html += '<div class="card" style="margin-bottom:12px;border:1px solid rgba(88,166,255,.35);">'
      + '<div style="font-size:15px;font-weight:800;">' + (through ? ('Bank data as of ' + esc(bills.prettyDate(through))) : 'No bank file imported yet') + '</div>'
      + '<div class="fin-note">The import can lag a few days.' + (typed ? (' Typed balances are as of ' + esc(bills.prettyDate(typed)) + '.') : '') + ' A bill counts as paid only from its Mark paid record (billPayments/pay_{bill}_{month}), not from a bank line.</div></div>';

    var cash = view.cash;
    html += '<div class="fin-grid">';
    html += stat('Chase ···0714', esc(money(cash.chase.amount)), esc(asOfText(cash.chase)));
    html += stat('Bank of America ···1003', esc(money(cash.boa.amount)), esc(asOfText(cash.boa)));
    html += stat('Cash now', esc(money(cash.total)), cash.total == null ? 'Both balances are needed.' : ('Older as-of ' + esc(bills.prettyDate(cash.asOf) || '—')));
    html += stat('Money owed to you', esc(money(view.ar.total)), view.ar.count + ' open invoice' + (view.ar.count === 1 ? '' : 's'));
    html += '</div>';

    html += '<div class="card" style="margin-bottom:10px;"><div class="sec-title">Who owes you</div>';
    html += bucketLine('Current', view.ar.buckets.current, view.ar.total);
    html += bucketLine('1–30 days', view.ar.buckets.d1_30, view.ar.total);
    html += bucketLine('31–60 days', view.ar.buckets.d31_60, view.ar.total);
    html += bucketLine('60+ days', view.ar.buckets.d60, view.ar.total);
    if (!view.ar.customers.length) {
      html += '<div class="fin-note">No open invoices on file.</div>';
    } else {
      view.ar.customers.forEach(function (c) {
        html += '<div class="fin-row"><div style="min-width:0;"><b>' + esc(c.customer) + '</b>';
        html += '<div class="fin-note">' + c.invoices.length + ' invoice' + (c.invoices.length === 1 ? '' : 's') + '</div></div>';
        html += '<b>' + esc(money(c.total)) + '</b></div>';
      });
    }
    html += '</div>';

    var owed = view.owed;
    html += '<div class="card" style="margin-bottom:10px;"><div class="sec-title">Bills left this month</div>';
    html += '<div class="fin-v" style="font-size:18px;">' + esc(money(owed.unpaidTotal)) + '</div>';
    html += '<div class="fin-note" style="margin-bottom:6px;">Unpaid fixed bills, by due date. Past due is ' + esc(money(owed.pastDueTotal)) + '. Open or paid comes from the Mark paid records, not from the bank file.</div>';
    if (!owed.unpaid.length) html += '<div class="fin-note">Nothing unpaid this month.</div>';
    owed.unpaid.forEach(function (bill) {
      var late = bill.dueDate < view.today;
      html += '<div class="fin-row"><div style="min-width:0;"><b>' + esc(bill.name) + '</b>';
      html += '<div class="fin-note">' + esc(bills.prettyDate(bill.dueDate)) + (late ? ' · past due' : '') + (bill.estimateAmount ? ' · estimate' : '') + '</div></div>';
      html += '<b class="' + (late ? 'fin-neg' : '') + '">' + esc(money(bill.remaining)) + '</b></div>';
    });
    html += '</div>';

    html += '<div class="card" style="margin-bottom:10px;"><div class="sec-title">Loans and financing</div>';
    html += '<div class="fin-note" style="margin-bottom:6px;">Monthly payment is the bill amount. A remaining balance is shown only when the bill notes already say so.</div>';
    if (!owed.financing.length) html += '<div class="fin-note">No loan, truck, Affirm, Forward, or YouLend bill on file.</div>';
    owed.financing.forEach(function (row) {
      html += '<div class="fin-row"><div style="min-width:0;"><b>' + esc(row.name) + '</b>';
      html += '<div class="fin-note">' + (row.balance == null ? 'Remaining balance is not on file' : ('Balance ' + esc(money(row.balance)))) + (row.estimate ? ' · payment is an estimate' : '') + '</div></div>';
      html += '<b style="white-space:nowrap;">' + esc(money(row.monthly)) + '<span class="fin-note">/mo</span></b></div>';
    });
    html += '</div>';

    var line = view.line;
    html += '<div class="card" style="margin-bottom:10px;"><div class="sec-title">Cash projection</div>';
    html += '<div class="fin-pills">';
    [['month', 'Month end'], ['30', '30 days'], ['60', '60 days']].forEach(function (pair) {
      html += '<button type="button" class="pill' + (ui.horizon === pair[0] ? ' active' : '') + '" onclick="financeSetHorizon(\'' + pair[0] + '\')">' + pair[1] + '</button>';
    });
    html += '</div>';
    html += '<label style="display:flex;gap:8px;align-items:center;font-size:13px;margin:4px 0;"><input type="checkbox"' + (ui.countAr ? ' checked' : '') + ' onchange="financeToggleAr(this.checked)"> Count money owed to you</label>';
    html += '<label style="display:flex;gap:8px;align-items:center;font-size:13px;margin:4px 0 8px;"><input type="checkbox"' + (ui.weightAr ? ' checked' : '') + (ui.countAr ? '' : ' disabled') + ' onchange="financeToggleWeight(this.checked)"> Weight older invoices (80% / 50% / 25%)</label>';
    if (!line.ok) {
      html += '<div class="fin-note">' + esc(line.reason) + '</div>';
    } else {
      html += chart(line.days, line.lowest);
      var lowNeg = line.lowest && line.lowest.cash < 0;
      html += '<div class="fin-note">Lowest point ' + esc(bills.prettyDate(line.lowest.date)) + ' · <b class="' + (lowNeg ? 'fin-neg' : '') + '">' + esc(money(line.lowest.cash)) + '</b></div>';
      if (line.negative.length) {
        html += '<div class="fin-note fin-neg">Cash goes negative on ' + esc(bills.prettyDate(line.negative[0].date)) + (line.negative.length > 1 ? (' and ' + (line.negative.length - 1) + ' more day' + (line.negative.length === 2 ? '' : 's')) : '') + '.</div>';
      } else {
        html += '<div class="fin-note">Cash stays at or above zero through ' + esc(bills.prettyDate(line.end)) + '.</div>';
      }
      html += '<div class="fin-note">' + esc(line.paycheck.basis) + ' Running expense budgets stay off this line. They do not have a due date.</div>';
      if (line.overduePrior && line.overduePrior.amount > 0) {
        html += '<div class="fin-row"><div><b>Overdue bills from prior months</b><div class="fin-note">' + line.overduePrior.count + ' unpaid bill' + (line.overduePrior.count === 1 ? '' : 's') + ' from earlier months.</div></div>';
        html += '<div>out ' + esc(money(line.overduePrior.amount)) + '</div></div>';
      }
      var moves = [];
      line.days.forEach(function (d) { if (d.in || d.out) moves.push(d); });
      moves.slice(0, 8).forEach(function (d) {
        html += '<div class="fin-row"><div><b>' + esc(bills.prettyDate(d.date)) + '</b><div class="fin-note">' + esc(d.items.map(function (i) { return i.label; }).slice(0, 3).join(', ')) + '</div></div>';
        html += '<div style="text-align:right;"><div class="fin-note">in ' + esc(money(d.in)) + '</div><div>out ' + esc(money(d.out)) + '</div></div></div>';
      });
    }
    html += '</div>';

    var month = view.month;
    html += '<div class="sec-title" style="margin:12px 0 8px;">' + esc(month.label) + '</div>';
    html += '<div class="fin-grid">';
    html += stat('Invoiced', esc(money(month.invoiced)), month.invoicedCount + ' invoice' + (month.invoicedCount === 1 ? '' : 's') + ' created');
    html += stat('Collected', esc(money(month.collected)), month.collectedCount + ' marked paid');
    html += stat('Expenses paid', esc(money(month.expenses)), 'Bills marked paid ' + esc(money(month.billsMarkedPaid)) + '. Running expenses from the bank file ' + esc(money(month.bankSpend)) + (month.bankAsOf ? (', bank data as of ' + esc(bills.prettyDate(month.bankAsOf))) : '') + '.' + (month.expensesIncomplete ? ' Some budgets have no import yet and are not in the bank number.' : ''));
    html += stat('Net', '<span class="' + (month.net < 0 ? 'fin-neg' : '') + '">' + esc(money(month.net)) + '</span>', 'Collected minus expenses paid.');
    html += stat('Project profit', esc(money(month.projectProfit)), month.projectCount ? (month.projectCount + ' project' + (month.projectCount === 1 ? '' : 's') + ' dated this month') : 'No office profit on a project dated this month.', ' fin-wide');
    html += '</div>';

    var goal = view.goal;
    var pct = goal.ratio == null ? 0 : Math.max(0, Math.min(100, Math.round(goal.ratio * 100)));
    html += '<div class="card" style="margin-bottom:16px;"><div class="sec-title">$30,000 extra profit</div>';
    html += '<div class="fin-note">Goal set Dec 10, 2026. Due Dec 31, 2026.</div>';
    html += '<div class="fin-v" style="font-size:18px;margin:8px 0 4px;">' + (goal.progress == null ? '—' : esc(money(goal.progress))) + ' <span class="fin-note">of ' + esc(money(goal.target)) + '</span></div>';
    html += '<div class="fin-bar"><div style="width:' + pct + '%;"></div></div>';
    if (goal.source === 'projects') {
      html += '<div class="fin-note">Progress is project profit dated Dec 10–31 (' + goal.projectCount + ' project' + (goal.projectCount === 1 ? '' : 's') + '). Service-route profit is not in that number.</div>';
    } else if (goal.source === 'manual') {
      html += '<div class="fin-note">Using the number saved on this phone. Project profit in the window is ' + esc(money(goal.projectProfit)) + '.</div>';
    } else {
      html += '<div class="fin-note">No project profit is dated Dec 10–31, so type the extra profit to count.</div>';
    }
    html += '<label class="fin-k" style="display:block;margin-top:10px;" for="fin-goal">Replace with a number</label>';
    html += '<input class="inp" id="fin-goal" inputmode="decimal" placeholder="Optional" value="' + (goal.manual == null ? '' : esc(String(goal.manual))) + '" style="margin:4px 0 8px;">';
    html += '<div style="display:flex;gap:8px;flex-wrap:wrap;">';
    html += '<button type="button" class="btn btn-green" style="min-height:44px;" onclick="financeSaveGoal()">Save on this phone</button>';
    html += '<button type="button" class="btn btn-outline" style="min-height:44px;" onclick="financeClearGoal()">Use project profit</button>';
    html += '</div></div>';
    root.innerHTML = html;
  };

  window.financeSetHorizon = function (mode) { prefs().horizon = mode; window.renderFinance(); };
  window.financeToggleAr = function (on) { prefs().countAr = !!on; window.renderFinance(); };
  window.financeToggleWeight = function (on) { prefs().weightAr = !!on; window.renderFinance(); };
  window.financeSaveGoal = function () {
    var el = document.getElementById('fin-goal');
    var raw = el ? String(el.value || '').replace(/[$,\s]/g, '') : '';
    if (!raw) { window.financeClearGoal(); return; }
    var n = Number(raw);
    if (!isFinite(n) || n < 0) return;
    window._financeGoalManual = Math.round(n * 100) / 100;
    try { localStorage.setItem(GOAL_KEY, String(window._financeGoalManual)); } catch (e) {}
    window.renderFinance();
  };
  window.financeClearGoal = function () {
    window._financeGoalManual = null;
    try { localStorage.removeItem(GOAL_KEY); } catch (e) {}
    window.renderFinance();
  };

  window.startFinanceFixture = function () {
    if (window._dlFixtureName !== 'finance') return;
    var api = F();
    var bills = B();
    if (!api || !bills) { setTimeout(window.startFinanceFixture, 40); return; }
    var today = bills.todayISO(new Date());
    var data = api.sampleBundle(today);
    window._financeSample = data;
    window._financeBalances = data.balances;
    window._billsTemplates = data.bills;
    window._billPayments = data.payments;
    window._financeInvoices = data.invoices;
    window._financeTransactions = data.transactions || [];
    window._financeAccounts = data.accounts || [];
    state.projects = data.projects;
    window._projectPrivateById = data.privateById;
    try { dismissLoginScreen('manager'); } catch (e) {}
    setTimeout(function () { switchTab('finance'); }, 400);
  };
})();
