/* Diamond Landscapes — attendance-ui
   Classic script, shared globals, no build step. Loaded from index.html. */
// ATTENDANCE MODULE
// ══════════════════════════════════════════════════════════════════════════════

function todayStr() {
  return new Date().toISOString().slice(0,10);
}

function normalizeAttDate(d) {
  if (!d) return '';
  // Already ISO format
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(d))) return String(d);
  // Try to parse and convert to ISO
  try {
    var dt = new Date(d);
    if (!isNaN(dt.getTime())) return dt.toISOString().slice(0,10);
  } catch(e) {}
  return String(d);
}
// ── Clock In / Clock Out ─────────────────────────────────────────────────
// Extends the existing attendance record (same one the manager's Attendance
// tab already uses) with real timestamps, rather than building a separate
// system. One record per crew member per day — status and hours worked
// live together.
function getTodayAttendanceRecord(crewId) {
  var dateStr = todayStr();
  var id = 'att_' + crewId + '_' + dateStr.replace(/-/g,'');
  var existing = (state.attendance||[]).find(function(r){ return r.id === id; });
  if (existing) return existing;
  var crew = (state.crew||[]).find(function(c){ return c.id === crewId; });
  return { id: id, date: dateStr, crewId: crewId, name: crew?crew.name:'', role: crew?crew.role||'':'', status: 'present', note: '' };
}

function crewClockIn() {
  var crewId = state.loggedInCrewId;
  if (!crewId) return;
  var rec = getTodayAttendanceRecord(crewId);
  rec.clockInISO = new Date().toISOString();
  rec.status = 'present'; // clocking in confirms they're here today
  saveAttendanceRecord(rec);
  toast('✓ Clocked in');
  renderClockWidget();
}

function crewClockOut() {
  var crewId = state.loggedInCrewId;
  if (!crewId) return;
  var rec = getTodayAttendanceRecord(crewId);
  if (!rec.clockInISO) { toast('Clock in first'); return; }
  rec.clockOutISO = new Date().toISOString();
  saveAttendanceRecord(rec);
  toast('✓ Clocked out');
  renderClockWidget();
}

function renderClockWidget() {
  var el = document.getElementById('clock-widget');
  if (!el) return;
  var crewId = state.loggedInCrewId;
  if (!crewId) { el.innerHTML = ''; return; }
  var rec = getTodayAttendanceRecord(crewId);

  if (rec.clockInISO && rec.clockOutISO) {
    var mins = Math.round((new Date(rec.clockOutISO) - new Date(rec.clockInISO)) / 60000);
    var hrs = Math.floor(mins/60), rem = mins%60;
    el.innerHTML = '<div class="card" style="background:rgba(63,185,80,.08);border-color:rgba(63,185,80,.25);margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;">'
      + '<div><div style="font-size:13px;font-weight:700;color:var(--green);">✓ Clocked out</div>'
      + '<div style="font-size:11px;color:var(--text3);margin-top:2px;">' + formatTimeEST(rec.clockInISO) + ' – ' + formatTimeEST(rec.clockOutISO) + ' · ' + hrs + 'h ' + rem + 'm worked</div></div>'
    + '</div>';
  } else if (rec.clockInISO) {
    el.innerHTML = '<div class="card" style="background:rgba(88,166,255,.08);border-color:rgba(88,166,255,.25);margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;">'
      + '<div><div style="font-size:13px;font-weight:700;color:var(--blue);">🕐 ' + t('Clocked in') + ' ' + formatTimeEST(rec.clockInISO) + '</div>'
      + '<div style="font-size:11px;color:var(--text3);margin-top:2px;">' + t('Optional — tap when you head out for the day') + '</div></div>'
      + '<button onclick="crewClockOut()" style="background:var(--bg4);border:1px solid var(--border2);border-radius:10px;padding:10px 16px;color:var(--text);font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap;">' + t('Clock Out') + '</button>'
    + '</div>';
  } else {
    el.innerHTML = '<button onclick="crewClockIn()" class="card" style="width:100%;text-align:left;background:var(--bg3);border:1px solid var(--border2);margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;cursor:pointer;">'
      + '<div><div style="font-size:13px;font-weight:700;">🕐 ' + t('Clock In') + '</div>'
      + '<div style="font-size:11px;color:var(--text3);margin-top:2px;">' + t('Optional — just lets the office know you\'re here') + '</div></div>'
      + '<i class="ti ti-chevron-right" style="font-size:16px;color:var(--text3);"></i>'
    + '</button>';
  }
}

function getAttendanceDay(dateStr) {
  var norm = normalizeAttDate(dateStr);
  return (state.attendance||[]).filter(function(r){
    return r && normalizeAttDate(r.date) === norm;
  });
}

function saveAttendanceRecord(record) {
  if (!state.attendance) state.attendance = [];
  var idx = state.attendance.findIndex(function(r){ return r.id===record.id; });
  if (idx>=0) state.attendance[idx]=record; else state.attendance.push(record);
  save();
  saveAndSync('attendance', record);
}

function deleteAttendanceRecord(id) {
  state.attendance = (state.attendance||[]).filter(function(r){ return r.id!==id; });
  save();
  gsDelete('attendance', id);
}

function getAttStatuses(){return[
  {key:'present', label:'Present', color:'var(--green)', bg:'rgba(74,222,128,.18)', border:'rgba(74,222,128,.4)'},
  {key:'absent',  label:'Absent',  color:'var(--red)',   bg:'rgba(248,113,113,.18)',border:'rgba(248,113,113,.4)'},
  {key:'late',    label:'Late',    color:'#f59e0b',      bg:'rgba(245,158,11,.18)', border:'rgba(245,158,11,.4)'},
  {key:'halfday', label:'Half Day',color:'#f97316',      bg:'rgba(249,115,22,.18)', border:'rgba(249,115,22,.4)'}
];}
var ATT_STATUSES = getAttStatuses();
function nextStatus(cur){var s=getAttStatuses(),i=s.findIndex(function(x){return x.key===cur;});return s[i<0?0:i+1>=s.length?0:i+1].key;}
function statusMeta(key){var s=getAttStatuses();return s.find(function(x){return x.key===key;})||s[0];}

function renderAttendance() {
  var root = document.getElementById('attendance-root');
  if (!root) return;

  // Make sure attendance array exists
  if (!state.attendance) state.attendance = [];

  var isManager = state.role === 'manager';
  var dateStr   = window._attDate || todayStr();
  window._attDate = dateStr;
  var mode = window._attMode || 'day';
  window._attMode = mode;

  if (mode === 'report' && !isManager) {
    window._attMode = 'day'; mode = 'day';
  }

  // ── Day view ────────────────────────────────────────────────
  if (mode === 'day') {
    var dayRecords = getAttendanceDay(dateStr);
    var crew = state.crew || [];

    // Build roster: permanent crew merged with saved records
    var roster = [];
    crew.filter(function(c){return c.id&&c.name&&String(c.name).toLowerCase()!=='name'&&String(c.id).toLowerCase()!=='id';}).forEach(function(c) {
      var saved = dayRecords.find(function(r){ return String(r.crewId)===String(c.id); });
      roster.push(saved || {
        id: 'att_' + c.id + '_' + dateStr.replace(/-/g,''),
        date: dateStr, crewId: c.id,
        name: c.name, role: c.role||'', status: 'present', note: ''
      });
    });
    // Add day laborers: saved ones from attendance records
    dayRecords.filter(function(r){ return r.crewId==='temp'; })
      .forEach(function(r){ roster.push(r); });
    // Also preserve any unsaved laborers added this session (not yet in dayRecords)
    var savedTempIds = dayRecords.filter(function(r){return r.crewId==='temp';}).map(function(r){return r.id;});
    (window._attRoster||[]).filter(function(r){
      return r.crewId==='temp' && !savedTempIds.includes(r.id) &&
             normalizeAttDate(r.date) === normalizeAttDate(dateStr);
    }).forEach(function(r){ roster.push(r); });

    window._attRoster = roster;

    // Counts
    var counts = { present:0, absent:0, late:0, halfday:0 };
    roster.forEach(function(r){ var k=r.status||'present'; if(counts[k]!==undefined) counts[k]++; });

    var rows = roster.map(function(rec) {
      var sm = statusMeta(rec.status || 'present');
      var initials = (rec.name||'?').trim()[0].toUpperCase();
      var clockLabel = rec.clockInISO
        ? (formatTimeEST(rec.clockInISO) + (rec.clockOutISO ? ' – ' + formatTimeEST(rec.clockOutISO) : ' – now'))
        : '';
      return '<div style="display:flex;align-items:center;gap:10px;padding:11px 0;border-bottom:1px solid var(--border);">'
        + '<div style="width:40px;height:40px;border-radius:50%;background:linear-gradient(135deg,var(--green),var(--teal));'
        +   'display:flex;align-items:center;justify-content:center;font-weight:800;font-size:17px;color:#fff;flex-shrink:0;">'
        +   initials
        + '</div>'
        + '<div style="flex:1;min-width:0;">'
        +   '<div style="font-weight:700;font-size:14px;line-height:1.2;">' + (rec.name||'') + '</div>'
        +   (rec.role ? '<div style="font-size:11px;color:var(--text3);">' + rec.role + '</div>' : '')
        +   (rec.crewId==='temp' ? '<div style="font-size:10px;color:#f97316;font-weight:700;">Day Laborer</div>' : '')
        +   (clockLabel ? '<div onclick="attEditClockTimes(\'' + rec.id + '\')" style="font-size:11px;color:var(--blue);margin-top:2px;cursor:pointer;text-decoration:underline dotted;text-underline-offset:2px;">🕐 ' + clockLabel + '</div>' : '')
        + '</div>'
        + '<button data-recid="' + rec.id + '" onclick="attCycleStatus(this)"'
        +   ' style="padding:7px 16px;border-radius:20px;font-size:12px;font-weight:800;cursor:pointer;'
        +   'white-space:nowrap;border:1.5px solid ' + sm.border + ';background:' + sm.bg + ';color:' + sm.color + ';'
        +   'transition:all .15s;flex-shrink:0;">' + sm.label + '</button>'
        + '<button data-recid="' + rec.id + '" onclick="attEditNote(this)" title="Note"'
        +   ' style="width:34px;height:34px;border-radius:50%;background:var(--bg3);border:1px solid var(--border2);'
        +   'cursor:pointer;font-size:15px;flex-shrink:0;">' + (rec.note ? '📝' : '➕') + '</button>'
        + (rec.crewId==='temp'
          ? '<button data-recid="' + rec.id + '" onclick="attDeleteTemp(this)"'
          +   ' style="width:34px;height:34px;border-radius:50%;background:rgba(248,113,113,.12);'
          +   'border:1px solid rgba(248,113,113,.3);cursor:pointer;font-size:15px;flex-shrink:0;">🗑</button>'
          : '')
        + '</div>';
    }).join('');

    var pillBar = getAttStatuses().map(function(s) {
      return '<span style="padding:4px 12px;border-radius:20px;font-size:12px;font-weight:700;'
        + 'background:' + s.bg + ';color:' + s.color + ';border:1px solid ' + s.border + ';">'
        + s.label + ': ' + (counts[s.key]||0) + '</span>';
    }).join('');

    root.innerHTML =
      // Header
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:8px;">'
      + '<div style="font-size:20px;font-weight:800;">Attendance</div>'
      + (isManager
        ? '<button onclick="attSetMode(\'report\')"'
        +   ' style="font-size:12px;padding:6px 14px;border-radius:8px;background:rgba(96,165,250,.15);'
        +   'color:var(--blue);border:1px solid rgba(96,165,250,.3);cursor:pointer;font-weight:700;">📊 Payroll Report</button>'
        : '')
      + '</div>'

      // Date nav
      + '<div style="display:flex;align-items:center;gap:8px;margin-bottom:14px;">'
      + '<button onclick="attChangeDate(-1)"'
      +   ' style="width:38px;height:38px;border-radius:50%;background:var(--bg3);border:1px solid var(--border2);'
      +   'cursor:pointer;font-size:20px;font-weight:700;display:flex;align-items:center;justify-content:center;">‹</button>'
      + '<input type="date" value="' + dateStr + '" onchange="window._attDate=this.value;renderAttendance()"'
      +   ' style="flex:1;background:var(--bg3);border:1px solid var(--border2);border-radius:10px;'
      +   'padding:9px 12px;color:var(--text);font-size:14px;font-weight:700;text-align:center;"/>'
      + '<button onclick="attChangeDate(1)"'
      +   ' style="width:38px;height:38px;border-radius:50%;background:var(--bg3);border:1px solid var(--border2);'
      +   'cursor:pointer;font-size:20px;font-weight:700;display:flex;align-items:center;justify-content:center;">›</button>'
      + '</div>'

      // Summary pills
      + '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;">' + pillBar + '</div>'

      // Roster card
      + '<div class="card" style="padding:0 14px;">'
      + (roster.length
        ? rows
        : '<div style="text-align:center;padding:32px;color:var(--text4);font-size:13px;">No crew members found.<br>Add crew members in the Crew tab first.</div>')
      + '</div>'

      // Add day laborer
      + '<button onclick="attAddLaborer()"'
      +   ' style="width:100%;margin-top:12px;padding:12px;border-radius:12px;background:rgba(249,115,22,.12);'
      +   'color:#f97316;border:1.5px solid rgba(249,115,22,.3);font-size:14px;font-weight:700;cursor:pointer;">'
      +   '+ Add Day Laborer</button>'

      // Manual resync — edits now save automatically as you make them (status
      // taps, notes, adding a laborer). This button just re-pushes everything
      // again, useful if you suspect something didn't sync over a bad connection.
      + '<button onclick="attSaveDay()"'
      +   ' style="width:100%;margin-top:10px;padding:12px;border-radius:12px;background:var(--bg3);'
      +   'color:var(--text3);border:1px solid var(--border2);font-size:13px;font-weight:700;cursor:pointer;">↻ Sync Now</button>'
      + '<div style="text-align:center;font-size:11px;color:var(--text4);margin-top:6px;">Changes save automatically</div>';
  }

  // ── Report view (manager only) ──────────────────────────────
  if (mode === 'report') {
    if (window._attRptFrom == null && window.Payroll) {
      var payPeriod = Payroll.periodContaining(todayStr());
      if (payPeriod) { window._attRptFrom = payPeriod.start; window._attRptTo = payPeriod.end; }
    }
    var rFrom = window._attRptFrom || '';
    var rTo   = window._attRptTo   || '';
    var recs  = state.attendance || [];
    var filtered = recs.slice();
    if (rFrom) filtered = filtered.filter(function(r){ return r.date >= rFrom; });
    if (rTo)   filtered = filtered.filter(function(r){ return r.date <= rTo; });

    var dates = [];
    filtered.forEach(function(r){ if (!dates.includes(r.date)) dates.push(r.date); });
    dates.sort();

    var people = {};
    filtered.forEach(function(r){ if(!r.name||String(r.name).toLowerCase()==='name') return;
      if (!people[r.name]) people[r.name] = { name:r.name, role:r.role||'', records:{} };
      people[r.name].records[r.date] = r;
    });
    var peopleList = Object.values(people).sort(function(a,b){ return a.name.localeCompare(b.name); });

    var dateHdrs = dates.map(function(d){
      var dt=new Date(d.indexOf('T')>=0?d:d+'T12:00:00');var isValidDt=!isNaN(dt.getTime());
      return '<th style="font-size:10px;font-weight:700;color:var(--text3);padding:4px 3px;text-align:center;white-space:nowrap;">'
        + (isValidDt ? dt.toLocaleDateString('en-US',{month:'short',day:'numeric'}) : d) + '</th>';
    }).join('');

    var tableRows = peopleList.map(function(p){
      var totals = { present:0, absent:0, late:0, halfday:0 };
      var cells = dates.map(function(d){
        var rec = p.records[d];
        if (!rec) return '<td style="text-align:center;color:var(--text4);font-size:11px;">—</td>';
        var sm = statusMeta(rec.status||'present');
        totals[rec.status||'present'] = (totals[rec.status||'present']||0)+1;
        return '<td style="text-align:center;padding:3px;">'
          + '<div title="' + (rec.note||'') + '" style="width:28px;height:28px;border-radius:50%;'
          + 'background:' + sm.bg + ';border:1.5px solid ' + sm.border + ';'
          + 'display:flex;align-items:center;justify-content:center;'
          + 'font-size:11px;font-weight:800;color:' + sm.color + ';margin:0 auto;">'
          + sm.label[0] + '</div>'
          + (rec.note ? '<div style="font-size:9px;text-align:center;">📝</div>' : '')
          + '</td>';
      }).join('');
      return '<tr style="border-bottom:1px solid var(--border);">'
        + '<td style="padding:8px 6px;font-weight:700;font-size:13px;white-space:nowrap;">'
        +   p.name + (p.role?'<br><span style="font-size:10px;color:var(--text3);font-weight:400;">'+p.role+'</span>':'')
        + '</td>'
        + cells
        + '<td style="text-align:center;font-weight:800;color:var(--green);font-size:13px;">' + (totals.present||0) + '</td>'
        + '<td style="text-align:center;font-weight:800;color:var(--red);font-size:13px;">'    + (totals.absent||0)  + '</td>'
        + '</tr>';
    }).join('');

    root.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:8px;">'
      + '<div style="font-size:20px;font-weight:800;">Payroll Report</div>'
      + '<button onclick="attSetMode(\'day\')"'
      +   ' style="font-size:12px;padding:6px 14px;border-radius:8px;background:var(--bg3);'
      +   'color:var(--text2);border:1px solid var(--border2);cursor:pointer;font-weight:700;">← Back</button>'
      + '</div>'

      + '<div class="card" style="margin-bottom:14px;">'
      + '<div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:8px;">DATE RANGE</div>'
      + '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">'
      +   '<input type="date" id="rpt-from" value="' + rFrom + '"'
      +     ' style="flex:1;background:var(--bg2);border:1px solid var(--border2);border-radius:8px;padding:7px 8px;color:var(--text);font-size:13px;"/>'
      +   '<span style="font-size:12px;color:var(--text4);">to</span>'
      +   '<input type="date" id="rpt-to" value="' + rTo + '"'
      +     ' style="flex:1;background:var(--bg2);border:1px solid var(--border2);border-radius:8px;padding:7px 8px;color:var(--text);font-size:13px;"/>'
      + '</div>'
      + '<div style="display:flex;gap:8px;">'
      +   '<button onclick="attApplyReport()" style="flex:1;padding:8px;border-radius:8px;background:var(--blue);color:#fff;border:none;font-size:13px;font-weight:700;cursor:pointer;">Apply</button>'
      +   (rFrom||rTo ? '<button onclick="attClearReport()"'
      +     ' style="padding:8px 14px;border-radius:8px;background:rgba(248,113,113,.15);color:var(--red);'
      +     'border:1px solid rgba(248,113,113,.3);font-size:13px;font-weight:700;cursor:pointer;">✕ Clear</button>' : '')
      + '</div>'
      + '</div>'

      + payrollCardHtml(rFrom, rTo)

      + (peopleList.length && dates.length
        ? '<div style="overflow-x:auto;-webkit-overflow-scrolling:touch;">'
          + '<table style="width:100%;border-collapse:collapse;font-size:12px;">'
          + '<thead><tr>'
          + '<th style="text-align:left;padding:6px;font-size:12px;font-weight:700;color:var(--text3);">Name</th>'
          + dateHdrs
          + '<th style="text-align:center;font-size:11px;padding:4px 6px;color:var(--green);white-space:nowrap;">&#x2713; Present</th>'
          + '<th style="text-align:center;font-size:11px;padding:4px 6px;color:var(--red);white-space:nowrap;">&#x2717; Absent</th>'
          + '</tr></thead>'
          + '<tbody>' + tableRows + '</tbody>'
          + '</table></div>'
          + '<button onclick="attExportPDF()" style="width:100%;margin-top:14px;padding:13px;border-radius:12px;'
          +   'background:var(--green);color:#fff;border:none;font-size:14px;font-weight:800;cursor:pointer;">'
          +   '📄 Export PDF Report</button>'
        : '<div style="text-align:center;color:var(--text4);padding:32px;font-size:13px;">'
          + 'No attendance records'+(rFrom||rTo?' in that date range':'')+'. '
          + 'Mark and save attendance for a few days first.</div>');
  }
}

// ── Helpers ──────────────────────────────────────────────────
function payrollMoney(n) {
  if (n == null || n === '') return '—';
  return '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function payrollCardHtml(from, to) {
  if (!state || state.role !== 'manager' || !window.Payroll || !from || !to) return '';
  var att = (state.attendance || []).map(function(r) {
    return { crewId: r.crewId, name: r.name, date: normalizeAttDate(r.date), status: r.status };
  });
  var rates = {};
  var anyRate = false;
  (state.crew || []).forEach(function(c) {
    if (!c || !c.id) return;
    var rate = _crewDailyRate(c.id);
    if (rate != null) { rates[c.id] = rate; anyRate = true; }
  });
  var out = Payroll.periodRows({ start: from, end: to }, state.crew || [], att, state.routes || [], rates);
  var rows = out.rows.map(function(r) {
    return '<tr style="border-bottom:1px solid var(--border);">'
      + '<td style="padding:8px 6px;font-weight:700;">' + escFlagText(r.name) + '</td>'
      + '<td style="text-align:center;">' + r.days + '</td>'
      + '<td style="text-align:center;color:var(--red);">' + r.absent + '</td>'
      + '<td style="text-align:right;padding:6px;">'
      +   '<input type="number" min="0" step="0.01" data-crewid="' + escFlagText(r.crewId) + '" value="' + (r.rate == null ? '' : r.rate) + '" onchange="attSaveRate(this)"'
      +   ' style="width:88px;background:var(--bg2);border:1px solid var(--border2);border-radius:8px;padding:6px;color:var(--text);font-size:13px;"/>'
      + '</td>'
      + '<td style="text-align:right;font-weight:800;">' + payrollMoney(r.gross) + '</td>'
      + '</tr>';
  }).join('');
  var note = anyRate
    ? (out.missingRates ? (out.missingRates + ' people worked and have no day rate, so this total is incomplete. Cash keeps the payroll bill until every worked day has a rate.') : 'Day rates are saved in manager-only crew records. Crew cannot read them.')
    : 'No day rates are on file yet. Enter them here. They save to manager-only crew records, and crew cannot read them. Until then, cash still uses the payroll bill.';
  var cashNote = '';
  var proj = Payroll.projectionPeriod(todayStr());
  if (proj) cashNote = 'Cash projection uses the last finished period (' + proj.start + ' to ' + proj.end + ') in full on each payday. An open period is not used as the paycheck until it ends.';
  return '<div id="payroll-pay-card" class="card" style="margin-bottom:14px;">'
    + '<div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:8px;">PAY FOR ' + escFlagText(from) + ' TO ' + escFlagText(to) + '</div>'
    + '<table style="width:100%;border-collapse:collapse;font-size:13px;">'
    + '<thead><tr>'
    + '<th style="text-align:left;padding:6px;color:var(--text3);">Name</th>'
    + '<th style="text-align:center;color:var(--text3);">Days</th>'
    + '<th style="text-align:center;color:var(--text3);">Absent</th>'
    + '<th style="text-align:right;color:var(--text3);">Day rate</th>'
    + '<th style="text-align:right;color:var(--text3);">Gross</th>'
    + '</tr></thead><tbody>' + rows + '</tbody></table>'
    + '<div style="display:flex;justify-content:space-between;margin-top:10px;font-size:16px;font-weight:800;">'
    + '<span>Period total</span><span id="payroll-period-total">' + payrollMoney(out.complete ? out.total : null) + '</span></div>'
    + '<div style="font-size:12px;color:var(--text3);margin-top:8px;line-height:1.45;">' + escFlagText(note) + '</div>'
    + (cashNote ? '<div style="font-size:12px;color:var(--text3);margin-top:6px;line-height:1.45;">' + escFlagText(cashNote) + '</div>' : '')
    + '</div>';
}
function attSaveRate(el) {
  if (!el || state.role !== 'manager') return;
  _saveCrewDailyRate(el.dataset.crewid, el.value);
  renderAttendance();
}
function attSetMode(m){window._attMode=m;renderAttendance();}
function attApplyReport(){window._attRptFrom=(document.getElementById("rpt-from")||{}).value||"";window._attRptTo=(document.getElementById("rpt-to")||{}).value||"";renderAttendance();}
function attClearReport(){window._attRptFrom="";window._attRptTo="";renderAttendance();}
function attClosePDF(){var e=document.querySelector("[data-att-pdf]");if(e)e.remove();}

function attChangeDate(delta) {
  var d = new Date((window._attDate || todayStr()) + 'T12:00:00');
  d.setDate(d.getDate() + delta);
  window._attDate = d.toISOString().slice(0,10);
  renderAttendance();
}

function attCycleStatus(btn) {
  var recId = btn.dataset.recid;
  var roster = window._attRoster || [];
  var rec = roster.find(function(r){ return r.id===recId; });
  if (!rec) return;
  rec.status = nextStatus(rec.status || 'present');
  var sm = statusMeta(rec.status);
  btn.textContent = sm.label;
  btn.style.background = sm.bg;
  btn.style.color = sm.color;
  btn.style.borderColor = sm.border;
  saveAttendanceRecord(rec); // save immediately — don't wait for a separate Save step that a live re-render could wipe out first
}

function attEditNote(btn) {
  var recId = btn.dataset.recid;
  var rec = (window._attRoster||[]).find(function(r){ return r.id===recId; });
  if (!rec) return;
  var note = prompt('Note for ' + rec.name + ' (leave blank to remove):', rec.note||'');
  if (note === null) return;
  rec.note = note.trim();
  btn.textContent = rec.note ? '📝' : '➕';
  saveAttendanceRecord(rec); // save immediately, same reasoning as attCycleStatus
  toast('✓ Saved');
}

// Manager correction for clock times — crew will inevitably forget to clock
// in/out sometimes, so this needs to be fixable without deleting and redoing
// the whole attendance record.
function attEditClockTimes(recId) {
  var rec = (state.attendance||[]).find(function(r){ return r.id===recId; })
    || (window._attRoster||[]).find(function(r){ return r.id===recId; });
  if (!rec) return;
  var toLocalInput = function(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0');
  };
  var ex = document.getElementById('att-clock-edit-sheet'); if (ex) ex.remove();
  var sheet = document.createElement('div');
  sheet.id = 'att-clock-edit-sheet';
  sheet.className = 'overlay open';
  sheet.innerHTML = '<div class="sheet">'
    + '<div class="sheet-title">🕐 Edit Clock Times — ' + (rec.name||'') + '</div>'
    + '<div style="font-size:12px;color:var(--text3);margin-bottom:14px;">' + normalizeAttDate(rec.date) + '</div>'
    + '<div style="font-size:11px;font-weight:700;color:var(--text3);margin-bottom:4px;">CLOCK IN</div>'
    + '<input type="time" class="inp" id="att-clock-in-input" value="' + toLocalInput(rec.clockInISO) + '" style="color-scheme:dark;margin-bottom:14px;"/>'
    + '<div style="font-size:11px;font-weight:700;color:var(--text3);margin-bottom:4px;">CLOCK OUT</div>'
    + '<input type="time" class="inp" id="att-clock-out-input" value="' + toLocalInput(rec.clockOutISO) + '" style="color-scheme:dark;margin-bottom:16px;"/>'
    + '<button class="btn btn-green" style="width:100%;margin-bottom:8px;" onclick="saveAttClockTimes(\'' + recId + '\')">Save</button>'
    + (rec.clockInISO ? '<button class="btn" style="width:100%;background:rgba(248,113,113,.1);border:1px solid rgba(248,113,113,.3);color:var(--red);" onclick="clearAttClockTimes(\'' + recId + '\')">Clear Clock Times</button>' : '')
  + '</div>';
  document.body.appendChild(sheet);
}

function saveAttClockTimes(recId) {
  var rec = (state.attendance||[]).find(function(r){ return r.id===recId; })
    || (window._attRoster||[]).find(function(r){ return r.id===recId; });
  if (!rec) return;
  var dateStr = normalizeAttDate(rec.date);
  var inVal  = document.getElementById('att-clock-in-input').value;
  var outVal = document.getElementById('att-clock-out-input').value;
  rec.clockInISO  = inVal  ? new Date(dateStr + 'T' + inVal + ':00').toISOString()  : '';
  rec.clockOutISO = outVal ? new Date(dateStr + 'T' + outVal + ':00').toISOString() : '';
  saveAttendanceRecord(rec);
  document.getElementById('att-clock-edit-sheet')?.remove();
  renderAttendance();
  toast('✓ Clock times updated');
}

function clearAttClockTimes(recId) {
  var rec = (state.attendance||[]).find(function(r){ return r.id===recId; })
    || (window._attRoster||[]).find(function(r){ return r.id===recId; });
  if (!rec) return;
  rec.clockInISO = '';
  rec.clockOutISO = '';
  saveAttendanceRecord(rec);
  document.getElementById('att-clock-edit-sheet')?.remove();
  renderAttendance();
  toast('✓ Cleared');
}

function attDeleteTemp(btn) {
  var recId = btn.dataset.recid;
  if (!confirm('Remove this day laborer?')) return;
  window._attRoster = (window._attRoster||[]).filter(function(r){ return r.id!==recId; });
  deleteAttendanceRecord(recId);
  renderAttendance();
}

function attAddLaborer() {
  var name = (prompt('Day laborer name:')||'').trim();
  if (!name) return;
  var dateStr = window._attDate || todayStr();
  var rec = { id:'att_temp_'+Date.now(), date:dateStr, crewId:'temp', name:name, role:'Day Laborer', status:'present', note:'' };
  if (!window._attRoster) window._attRoster = [];
  window._attRoster.push(rec);
  saveAttendanceRecord(rec); // save immediately — previously this only lived in memory until Save was clicked
  renderAttendance();
  toast('✓ ' + name + ' added');
}

function attSaveDay() {
  var roster = window._attRoster || [];
  if (!roster.length) { toast('No crew to sync'); return; }
  roster.forEach(function(rec){ saveAttendanceRecord(rec); });
  toast('Synced ✓');
  if(typeof gsLoad==='function'&&typeof syncOnline!=='undefined'&&syncOnline){setTimeout(function(){gsLoad().catch(function(){});},800);}
}

function attExportPDF() {
  var rFrom = window._attRptFrom || '';
  var rTo   = window._attRptTo   || '';
  var recs  = (state.attendance||[]).slice();
  if (rFrom) recs = recs.filter(function(r){ return r.date>=rFrom; });
  if (rTo)   recs = recs.filter(function(r){ return r.date<=rTo; });

  var dates = [];
  recs.forEach(function(r){ if(!dates.includes(r.date)) dates.push(r.date); });
  dates.sort();

  var people = {};
  recs.forEach(function(r){
    if(!people[r.name]) people[r.name]={name:r.name,role:r.role||'',records:{}};
    people[r.name].records[r.date]=r;
  });
  var peopleList=Object.values(people).sort(function(a,b){return a.name.localeCompare(b.name);});

  var rangeLabel = (rFrom&&rTo) ? (rFrom+' to '+rTo) : (rFrom?'From '+rFrom:(rTo?'To '+rTo:'All dates'));

  var statusColors = { present:'#16a34a', absent:'#dc2626', late:'#d97706', halfday:'#ea580c' };
  var statusBgs    = { present:'#dcfce7', absent:'#fee2e2', late:'#fef3c7', halfday:'#ffedd5' };

  var dateHdrs = dates.map(function(d){
    var dt=new Date(d+'T12:00:00');
    return '<th style="font-size:10px;color:#6b7280;padding:4px;text-align:center;white-space:nowrap;border:1px solid #e5e7eb;">'
      +dt.toLocaleDateString('en-US',{month:'short',day:'numeric'})+'</th>';
  }).join('');

  var tableRows = peopleList.map(function(p){
    var totals={present:0,absent:0,late:0,halfday:0};
    var cells=dates.map(function(d){
      var rec=p.records[d];
      if(!rec) return '<td style="text-align:center;color:#9ca3af;font-size:11px;border:1px solid #e5e7eb;">—</td>';
      var st=rec.status||'present'; totals[st]=(totals[st]||0)+1;
      var sm=statusMeta(st);
      return '<td style="text-align:center;padding:4px;border:1px solid #e5e7eb;">'
        +'<div title="'+(rec.note||'')+'" style="width:26px;height:26px;border-radius:50%;'
        +'background:'+(statusBgs[st]||'#f3f4f6')+';display:flex;align-items:center;justify-content:center;'
        +'font-size:11px;font-weight:800;color:'+(statusColors[st]||'#374151')+';margin:0 auto;">'
        +sm.label[0]+'</div>'+(rec.note?'<div style="font-size:9px;">📝</div>':'')
        +'</td>';
    }).join('');
    return '<tr style="border-bottom:1px solid #f3f4f6;">'
      +'<td style="padding:8px 6px;font-weight:700;font-size:13px;white-space:nowrap;border:1px solid #e5e7eb;">'+p.name
      +(p.role?'<div style="font-size:10px;color:#6b7280;font-weight:400;">'+p.role+'</div>':'')+'</td>'
      +cells
      +'<td style="text-align:center;font-weight:800;color:#16a34a;border:1px solid #e5e7eb;">'+(totals.present||0)+'</td>'
      +'<td style="text-align:center;font-weight:800;color:#dc2626;border:1px solid #e5e7eb;">'+(totals.absent||0)+'</td>'
      +'<td style="text-align:center;font-weight:800;color:#d97706;border:1px solid #e5e7eb;">'+(totals.late||0)+'</td>'
      +'<td style="text-align:center;font-weight:800;color:#ea580c;border:1px solid #e5e7eb;">'+(totals.halfday||0)+'</td>'
      +'</tr>';
  }).join('');

  var html='<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Attendance Report</title>'
    +'<style>body{font-family:-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;padding:24px;color:#111;}'
    +'table{border-collapse:collapse;width:100%;}th{background:#f9fafb;padding:6px;font-size:11px;}'
    +'@media print{.no-print{display:none!important;}body{padding:8px;}}</style></head><body>'
    +'<div style="display:flex;justify-content:space-between;margin-bottom:20px;">'
    +'<div><div style="font-size:22px;font-weight:800;">Diamond Landscapes</div>'
    +'<div style="color:#6b7280;">Attendance Report &middot; '+rangeLabel+'</div></div>'
    +'<div style="font-size:11px;color:#6b7280;">Generated '+new Date().toLocaleDateString('en-US')+'</div></div>'
    +'<div style="display:flex;gap:16px;margin-bottom:12px;font-size:12px;">'
    +'<span><b>P</b> = Present</span><span><b>A</b> = Absent</span><span><b>L</b> = Late</span><span><b>H</b> = Half Day</span></div>'
    +'<table><thead><tr><th style="text-align:left;padding:6px;border:1px solid #e5e7eb;">Name</th>'
    +dateHdrs
    +'<th style="text-align:center;color:#16a34a;border:1px solid #e5e7eb;font-size:12px;">✓</th>'
    +'<th style="text-align:center;color:#dc2626;border:1px solid #e5e7eb;font-size:12px;">✗</th>'
    +'<th style="text-align:center;color:#d97706;border:1px solid #e5e7eb;font-size:12px;">L</th>'
    +'<th style="text-align:center;color:#ea580c;border:1px solid #e5e7eb;font-size:12px;">½</th>'
    +'</tr></thead><tbody>'+tableRows+'</tbody></table>'
    +'<div style="margin-top:20px;font-size:11px;color:#9ca3af;text-align:center;">Diamond Landscapes &middot; Attendance &middot; '+new Date().toLocaleDateString('en-US')+'</div>'
    +'</body></html>';

  var overlay=document.createElement('div');
  overlay.style.cssText='position:fixed;inset:0;background:#fff;z-index:9999;overflow-y:auto;padding:16px 16px 90px;';
  overlay.setAttribute('data-att-pdf','1');
  overlay.innerHTML=html;
  var bar='<div class="no-print" style="position:fixed;bottom:0;left:0;right:0;background:#fff;'
    +'border-top:2px solid #e5e7eb;padding:10px 16px;padding-bottom:calc(10px + env(safe-area-inset-bottom));'
    +'display:flex;gap:8px;z-index:10000;">'
    +'<button onclick="window.print()" style="flex:1;padding:10px;border-radius:10px;background:#16a34a;'
    +'color:#fff;border:none;font-size:14px;font-weight:700;cursor:pointer;">🖨 Print / Save PDF</button>'
    +'<button onclick="attClosePDF()" style="padding:10px 18px;'
    +'border-radius:10px;background:#6b7280;color:#fff;border:none;font-size:14px;font-weight:700;cursor:pointer;">✕ Close</button>'
    +'</div>';
  overlay.innerHTML+=bar;
  document.body.appendChild(overlay);
}
