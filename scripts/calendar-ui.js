/* Diamond Landscapes — calendar-ui
   Classic script, shared globals, no build step. Loaded from index.html. */
// PROPERTY CALENDAR / EVENTS, MASTER CALENDAR, AND IRRIGATION WET CHECKS
// ═══════════════════════════════════════════════════════════════════════
// propEvents  — per-property scheduled items (annual flowers, mulch, estimate
//               follow-ups…) with optional "repeat in N months" follow-up and
//               an "alert N days before" reminder. Collection: propEvents.
// wetChecks   — timed irrigation wet-check reports. Collection: wetChecks.
// treatments  — timed pest & fertilization service reports. Collection: treatments.
// All sync through the same saveAndSync/_listenCollection plumbing as every
// other collection. Events carry id/title/date/time/notes so they can be
// published as an iPhone-subscribable calendar feed later without reshaping.

var EVENT_TYPES = [
  { k:'flowers',  label:'Annual Flowers',     icon:'🌸' },
  { k:'mulch',    label:'Mulch',              icon:'🪵' },
  { k:'fert',     label:'Fertilize',          icon:'🌱' },
  { k:'irrig',    label:'Irrigation',         icon:'💧' },
  { k:'trees',    label:'Tree Trim',          icon:'🌳' },
  { k:'followup', label:'Estimate Follow-up', icon:'📞' },
  { k:'other',    label:'Other',              icon:'📌' }
];

function _pcEsc(s) {
  return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function _pcIso(d) {
  var m = d.getMonth() + 1, day = d.getDate();
  return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
}
function _pcToday() { return _pcIso(new Date()); }
function _pcParse(iso) {
  var p = String(iso || '').split('-');
  return new Date(parseInt(p[0],10), parseInt(p[1],10) - 1, parseInt(p[2],10));
}
function _pcAddDays(iso, n) {
  var d = _pcParse(iso); d.setDate(d.getDate() + n); return _pcIso(d);
}
function _pcAddMonths(iso, n) {
  var d = _pcParse(iso), day = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + n);
  var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return _pcIso(d);
}
function _pcDaysBetween(aIso, bIso) {
  return Math.round((_pcParse(bIso) - _pcParse(aIso)) / 86400000);
}
function _pcFmt(iso) {
  if (!iso) return '';
  var d = _pcParse(iso);
  var opts = { weekday:'short', month:'short', day:'numeric' };
  if (d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
  return d.toLocaleDateString('en-US', opts);
}
function _pcFmtTime(t) {
  if (!t) return '';
  var p = t.split(':'); var h = parseInt(p[0],10), m = p[1] || '00';
  return (h % 12 || 12) + ':' + m + (h >= 12 ? ' PM' : ' AM');
}
function _evType(k) {
  for (var i = 0; i < EVENT_TYPES.length; i++) if (EVENT_TYPES[i].k === k) return EVENT_TYPES[i];
  return EVENT_TYPES[EVENT_TYPES.length - 1];
}

// ── Reminder logic ──────────────────────────────────────────────────────
// An event needs attention when it is still scheduled and either (a) it is
// inside its "alert N days before" window and you haven't marked the client
// contacted, or (b) its date has passed without being marked done.
function _evNeedsAttention(ev) {
  if (!ev || ev.status === 'done') return false;
  var today = _pcToday();
  if (ev.date < today) return true;
  var rd = (ev.remindDays === undefined || ev.remindDays === null || ev.remindDays === '') ? 7 : parseInt(ev.remindDays, 10);
  if (isNaN(rd) || rd < 0) return false;
  if (ev.contactedAt) return false;
  return today >= _pcAddDays(ev.date, -rd);
}

function _evRefresh(propId) {
  try { renderDashboard(); } catch(e) {}
  try { if (state.currentTab === 'calendar') renderCalendar(); } catch(e) {}
  try { if (propId && document.getElementById('prop-panel').classList.contains('open')) openPropDetail(propId); } catch(e) {}
}

// ── Property panel card ─────────────────────────────────────────────────
function renderPropEventsCard(propId) {
  var today = _pcToday();
  var all = (state.propEvents || []).filter(function(e){ return e.propId === propId; });
  var upcoming = all.filter(function(e){ return e.status !== 'done'; }).sort(function(a,b){ return a.date < b.date ? -1 : 1; });
  var done = all.filter(function(e){ return e.status === 'done'; }).sort(function(a,b){ return a.date < b.date ? 1 : -1; }).slice(0, 3);

  function row(e) {
    var t = _evType(e.type);
    var isDone = e.status === 'done';
    var days = _pcDaysBetween(today, e.date);
    var badge = '';
    if (!isDone) {
      if (days < 0) badge = '<span class="badge badge-red">' + Math.abs(days) + 'd overdue</span>';
      else if (days === 0) badge = '<span class="badge badge-yellow">Today</span>';
      else badge = '<span class="badge badge-blue">in ' + days + 'd</span>';
    } else badge = '<span class="badge badge-green">✓ Done</span>';
    return '<div class="card-flat" style="margin-bottom:6px;cursor:pointer;" onclick="openEventSheet(\'' + propId + '\',\'' + e.id + '\')">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">'
        + '<div style="min-width:0;">'
          + '<div style="font-size:13px;font-weight:700;">' + t.icon + ' ' + _pcEsc(e.title) + '</div>'
          + '<div style="font-size:11px;color:var(--text3);margin-top:2px;">' + _pcFmt(e.date) + (e.time ? ' · ' + _pcFmtTime(e.time) : '')
            + (e.repeatMonths > 0 ? ' · ↻ every ' + e.repeatMonths + ' mo' : '')
            + (e.customerVisible ? ' · 👁 customer' : '') + '</div>'
        + '</div>' + badge
      + '</div></div>';
  }

  return '<div class="card" style="margin-bottom:12px;">'
    + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">'
      + '<div class="sec-title" style="margin-bottom:0;">📅 Calendar &amp; Reminders</div>'
      + '<button class="btn-sm" onclick="openEventSheet(\'' + propId + '\')" style="background:rgba(96,165,250,.15);color:var(--blue);border:1px solid rgba(96,165,250,.3);">+ Event</button>'
    + '</div>'
    + (upcoming.length ? upcoming.map(row).join('') : '<div style="font-size:13px;color:var(--text4);">Nothing scheduled</div>')
    + (done.length ? '<div style="font-size:11px;color:var(--text4);margin:10px 0 6px;font-weight:700;">RECENTLY DONE</div>' + done.map(row).join('') : '')
  + '</div>';
}

// ── Add / edit event sheet ──────────────────────────────────────────────
function openEventSheet(propId, evId, presetDate) {
  var ev = evId ? (state.propEvents || []).find(function(x){ return x.id === evId; }) : null;
  var prop = (state.properties || []).find(function(p){ return p.id === propId; });
  var old = document.getElementById('ev-sheet'); if (old) old.remove();
  window._evPickedType = ev ? ev.type : 'other';
  var rep = ev ? (ev.repeatMonths || 0) : 0;
  var rd  = ev ? ((ev.remindDays === undefined || ev.remindDays === null) ? 7 : ev.remindDays) : 7;

  function opt(val, label, cur) { return '<option value="' + val + '"' + (String(cur) === String(val) ? ' selected' : '') + '>' + label + '</option>'; }

  var sheet = document.createElement('div');
  sheet.id = 'ev-sheet';
  sheet.className = 'overlay open';
  sheet.style.zIndex = '340';
  sheet.innerHTML = '<div class="sheet">'
    + '<div class="sheet-title">' + (ev ? 'Edit Event' : 'New Event') + '</div>'
    + '<div style="font-size:12px;color:var(--text3);margin:-10px 0 10px;">' + _pcEsc(prop ? prop.name : '') + '</div>'
    + '<div style="display:flex;flex-direction:column;gap:10px;">'
      + '<div id="ev-chips" style="display:flex;flex-wrap:wrap;gap:6px;">'
        + EVENT_TYPES.map(function(t){
            return '<button type="button" data-k="' + t.k + '" onclick="evPickType(\'' + t.k + '\')" class="btn-sm" style="background:var(--bg4);color:var(--text3);border:1px solid var(--border2);">' + t.icon + ' ' + t.label + '</button>';
          }).join('')
      + '</div>'
      + '<input class="inp" id="ev-title" placeholder="What is it? (e.g. Annual flowers install)" value="' + _pcEsc(ev ? ev.title : '') + '"/>'
      + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">'
        + '<div><div style="font-size:11px;color:var(--text3);font-weight:700;margin-bottom:4px;">DATE</div><input class="inp" type="date" id="ev-date" value="' + (ev ? ev.date : (presetDate || _pcToday())) + '"/></div>'
        + '<div><div style="font-size:11px;color:var(--text3);font-weight:700;margin-bottom:4px;">TIME (optional)</div><input class="inp" type="time" id="ev-time" value="' + (ev && ev.time ? ev.time : '') + '"/></div>'
      + '</div>'
      + '<div><div style="font-size:11px;color:var(--text3);font-weight:700;margin-bottom:4px;">STATUS</div>'
        + '<select class="inp" id="ev-status">' + opt('scheduled','Scheduled (upcoming)', ev ? ev.status : 'scheduled') + opt('done','Done (already completed)', ev ? ev.status : 'scheduled') + '</select></div>'
      + '<div><div style="font-size:11px;color:var(--text3);font-weight:700;margin-bottom:4px;">DO IT AGAIN IN</div>'
        + '<select class="inp" id="ev-repeat">' + opt(0,'Don\'t repeat',rep) + opt(1,'1 month',rep) + opt(2,'2 months',rep) + opt(3,'3 months',rep) + opt(4,'4 months',rep) + opt(6,'6 months',rep) + opt(12,'12 months',rep) + '</select>'
        + '<div style="font-size:11px;color:var(--text4);margin-top:4px;">When this is marked done, the next one is scheduled automatically.</div></div>'
      + '<div><div style="font-size:11px;color:var(--text3);font-weight:700;margin-bottom:4px;">REMIND ME BEFORE</div>'
        + '<select class="inp" id="ev-remind">' + opt(-1,'No reminder',rd) + opt(1,'1 day before',rd) + opt(3,'3 days before',rd) + opt(7,'1 week before',rd) + opt(14,'2 weeks before',rd) + opt(30,'1 month before',rd) + '</select></div>'
      + '<textarea class="inp" id="ev-notes" rows="3" placeholder="Notes (optional)">' + _pcEsc(ev ? ev.notes : '') + '</textarea>'
      + '<label style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text3);"><input type="checkbox" id="ev-cust" style="-webkit-appearance:checkbox;appearance:auto;width:18px;height:18px;accent-color:var(--green);flex-shrink:0;"' + (ev ? (ev.customerVisible ? ' checked' : '') : ' checked') + '/> Show on customer portal</label>'
      + '<button class="btn btn-green" onclick="evSave(\'' + propId + '\',' + (ev ? '\'' + ev.id + '\'' : 'null') + ')">' + (ev ? 'Save Changes' : 'Add Event') + '</button>'
      + (ev && ev.status !== 'done' ? '<button class="btn btn-outline" onclick="evMarkDone(\'' + ev.id + '\')">✓ Mark Done</button>' : '')
      + (ev ? '<button class="btn btn-outline" style="color:var(--red);" onclick="evDelete(\'' + ev.id + '\')">🗑 Delete Event</button>' : '')
      + '<button class="btn btn-outline" onclick="document.getElementById(\'ev-sheet\').remove()">Cancel</button>'
    + '</div></div>';
  document.body.appendChild(sheet);
  evHighlightChip();
}

function evHighlightChip() {
  document.querySelectorAll('#ev-chips button').forEach(function(b) {
    var on = b.getAttribute('data-k') === window._evPickedType;
    b.style.background = on ? 'rgba(96,165,250,.2)' : 'var(--bg4)';
    b.style.color = on ? 'var(--blue)' : 'var(--text3)';
    b.style.borderColor = on ? 'rgba(96,165,250,.5)' : 'var(--border2)';
  });
}

function evPickType(k) {
  var prevLabel = _evType(window._evPickedType).label;
  window._evPickedType = k;
  var t = document.getElementById('ev-title');
  var isLabel = EVENT_TYPES.some(function(x){ return x.label === t.value; });
  if (k !== 'other' && (!t.value.trim() || isLabel || t.value === prevLabel)) t.value = _evType(k).label;
  evHighlightChip();
}

function _evMakeFollowUp(ev, baseIso) {
  var fu = {
    id: uid(), propId: ev.propId, title: ev.title, type: ev.type,
    date: _pcAddMonths(baseIso, ev.repeatMonths), time: '', notes: ev.notes || '',
    repeatMonths: ev.repeatMonths, remindDays: ev.remindDays,
    customerVisible: !!ev.customerVisible, status: 'scheduled',
    createdAt: new Date().toISOString(), fromId: ev.id
  };
  ev.followUpId = fu.id;
  state.propEvents.push(fu);
  saveAndSync('propEvents', fu);
  return fu;
}

function evSave(propId, evId) {
  var title = (document.getElementById('ev-title').value || '').trim();
  var date  = document.getElementById('ev-date').value;
  if (!title) { toast('Please enter a title'); return; }
  if (!date)  { toast('Please pick a date'); return; }
  state.propEvents = state.propEvents || [];
  var ev = evId ? state.propEvents.find(function(x){ return x.id === evId; }) : null;
  var isNew = !ev;
  if (isNew) ev = { id: uid(), propId: propId, createdAt: new Date().toISOString() };
  var wasDone = ev.status === 'done';
  // Changing the date of an event re-arms its reminder.
  if (!isNew && ev.date !== date) ev.contactedAt = '';
  ev.title = title; ev.type = window._evPickedType || 'other'; ev.date = date;
  ev.time = document.getElementById('ev-time').value || '';
  ev.status = document.getElementById('ev-status').value;
  ev.repeatMonths = parseInt(document.getElementById('ev-repeat').value, 10) || 0;
  ev.remindDays = parseInt(document.getElementById('ev-remind').value, 10);
  ev.notes = (document.getElementById('ev-notes').value || '').trim();
  ev.customerVisible = document.getElementById('ev-cust').checked;
  if (isNew) state.propEvents.push(ev);
  if (ev.status === 'done' && !wasDone) ev.completedAt = new Date().toISOString();
  if (ev.status === 'done' && ev.repeatMonths > 0 && !ev.followUpId) {
    var fu = _evMakeFollowUp(ev, ev.date);
    toast('Saved ✓ — next one scheduled ' + _pcFmt(fu.date));
  } else toast('Event saved ✓');
  saveAndSync('propEvents', ev);
  var sh = document.getElementById('ev-sheet'); if (sh) sh.remove();
  _evRefresh(ev.propId);
}

function evMarkDone(evId) {
  var ev = (state.propEvents || []).find(function(x){ return x.id === evId; });
  if (!ev) return;
  ev.status = 'done';
  ev.completedAt = new Date().toISOString();
  var msg = 'Marked done ✓';
  if (ev.repeatMonths > 0 && !ev.followUpId) {
    var fu = _evMakeFollowUp(ev, _pcToday());
    msg += ' — next one ' + _pcFmt(fu.date);
  }
  saveAndSync('propEvents', ev);
  var sh = document.getElementById('ev-sheet'); if (sh) sh.remove();
  toast(msg);
  _evRefresh(ev.propId);
}

function evContacted(evId) {
  var ev = (state.propEvents || []).find(function(x){ return x.id === evId; });
  if (!ev) return;
  ev.contactedAt = new Date().toISOString();
  saveAndSync('propEvents', ev);
  toast('Marked contacted ✓');
  _evRefresh(ev.propId);
}

function evDelete(evId) {
  var ev = (state.propEvents || []).find(function(x){ return x.id === evId; });
  if (!ev) return;
  if (!confirm('Delete "' + ev.title + '"?')) return;
  state.propEvents = state.propEvents.filter(function(x){ return x.id !== evId; });
  save();
  try { gsDelete('propEvents', evId); } catch(e) {}
  var sh = document.getElementById('ev-sheet'); if (sh) sh.remove();
  toast('Event deleted');
  _evRefresh(ev.propId);
}

// ── Dashboard reminders card ────────────────────────────────────────────
function renderDashReminders() {
  var card = document.getElementById('dash-rem-card');
  var list = document.getElementById('dash-rem-list');
  if (!card || !list) return;
  var today = _pcToday();
  var items = (state.propEvents || []).filter(_evNeedsAttention).sort(function(a,b){ return a.date < b.date ? -1 : 1; });
  if (!items.length) { card.style.display = 'none'; return; }
  card.style.display = '';
  list.innerHTML = items.slice(0, 8).map(function(e) {
    var prop = (state.properties || []).find(function(p){ return p.id === e.propId; });
    var t = _evType(e.type);
    var days = _pcDaysBetween(today, e.date);
    var when = days < 0 ? '<span style="color:var(--red);font-weight:700;">' + Math.abs(days) + ' day' + (Math.abs(days) === 1 ? '' : 's') + ' overdue</span>'
             : days === 0 ? '<span style="color:var(--yellow);font-weight:700;">Today</span>'
             : '<span style="color:var(--blue);font-weight:700;">' + _pcFmt(e.date) + ' (in ' + days + 'd)</span>';
    return '<div class="card-flat" style="margin-bottom:8px;">'
      + '<div style="font-size:13px;font-weight:700;">' + t.icon + ' ' + _pcEsc(e.title) + '</div>'
      + '<div style="font-size:12px;color:var(--text3);margin:2px 0 8px;">' + _pcEsc(prop ? prop.name : 'Unknown property') + ' · ' + when + '</div>'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap;">'
        + (!e.contactedAt && days >= 0 ? '<button class="btn-sm" onclick="evContacted(\'' + e.id + '\')" style="background:rgba(210,153,34,.15);color:var(--yellow);border:1px solid rgba(210,153,34,.3);">✓ Contacted</button>' : '')
        + '<button class="btn-sm btn-green" onclick="evMarkDone(\'' + e.id + '\')">✓ Done</button>'
        + '<button class="btn-sm" onclick="openEventSheet(\'' + e.propId + '\',\'' + e.id + '\')" style="background:rgba(96,165,250,.12);color:var(--blue);border:1px solid rgba(96,165,250,.3);">Reschedule</button>'
      + '</div></div>';
  }).join('') + (items.length > 8 ? '<div style="font-size:11px;color:var(--text4);text-align:center;">+ ' + (items.length - 8) + ' more — see Calendar</div>' : '');
}

// ═══════════════════════════════════════════════════════════════════════
// MASTER CALENDAR
// ═══════════════════════════════════════════════════════════════════════
var _calMonth = null; // 'yyyy-mm-01'
var _calSel = null;

function _isoFromDisplay(str) {
  if (!str) return '';
  var d = new Date(str);
  return isNaN(d.getTime()) ? '' : _pcIso(d);
}

// Completed iPhone cards read doc.done (boolean). doneAt is an ISO string when
// completed and '' when cleared — same empty-string clear as contactedAt.
function _extIsDone(e) { return !!(e && e.done === true); }

// Strict YYYY-MM-DD. Date-only ISO strings must round-trip through parseLocalDate
// so a value like 2026-02-31 (which Date rolls forward) is not treated as real.
function _isoDateOk(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return _pcIso(parseLocalDate(s)) === s;
}

// iCloud rewrites `date` every sync, so a manager move is stored separately.
// Everywhere an iPhone item is matched or shown, the day is movedTo || date.
function _extEffectiveDate(e) {
  if (!e) return '';
  if (_isoDateOk(e.movedTo)) return e.movedTo;
  return e.date || '';
}

// <input type="date"> wants YYYY-MM-DD. formatDateForInput (the route reschedule
// helper) parses other display formats; a date-only ISO string is already valid
// and must not go through new Date(str), which reads it as UTC.
function _dateInputValue(iso) {
  if (_isoDateOk(iso)) return iso;
  return formatDateForInput(iso || '');
}

function _calMoveBtn(kind, id) {
  if (state.role !== 'manager') return '';
  return '<button type="button" class="btn-sm" data-move-kind="' + _pcEsc(kind) + '" data-move-id="' + _pcEsc(id) + '" '
    + 'onclick="openCalItemMoveBtn(this, event)" aria-label="Move to another day" '
    + 'style="flex-shrink:0;background:rgba(96,165,250,.12);color:var(--blue);border:1px solid rgba(96,165,250,.3);">Move</button>';
}

function _extEventCard(it) {
  // Crew never receives these items (_calItemsForDate). Still refuse the controls
  // if role is not manager so a stale card cannot offer the write.
  if (state.role !== 'manager') {
    return '<div class="card-flat" style="margin-bottom:6px;border-left:3px solid var(--yellow);opacity:.92;">'
      + '<div style="font-size:13px;font-weight:700;">' + it.icon + ' ' + _pcEsc(it.title) + '</div>'
      + (it.sub ? '<div style="font-size:11px;color:var(--text3);margin-top:2px;">' + _pcEsc(it.sub) + '</div>' : '')
    + '</div>';
  }
  var done = !!it.done;
  var label = done ? 'Mark incomplete' : 'Mark complete';
  var movedNote = it.movedFrom
    ? '<div style="font-size:11px;color:var(--text3);margin-top:3px;">moved from ' + _pcEsc(_pcFmt(it.movedFrom)) + '</div>'
    : '';
  return '<div class="card-flat" style="margin-bottom:6px;border-left:3px solid var(--yellow);' + (done ? 'opacity:.5;' : 'opacity:.92;') + '">'
    + '<div style="display:flex;align-items:flex-start;gap:8px;">'
      + '<div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">'
        + '<button type="button" data-ext-id="' + _pcEsc(it.id) + '" onclick="extToggleDone(this, event)" aria-label="' + label + '" aria-pressed="' + (done ? 'true' : 'false') + '" '
          + 'style="flex-shrink:0;width:44px;height:44px;margin:-2px 0 -2px -4px;padding:0;border-radius:10px;cursor:pointer;font-size:22px;line-height:44px;text-align:center;'
          + 'border:1px solid ' + (done ? 'rgba(63,185,80,.55)' : 'rgba(210,153,34,.5)') + ';'
          + 'background:' + (done ? 'rgba(63,185,80,.16)' : 'rgba(210,153,34,.14)') + ';'
          + 'color:' + (done ? 'var(--green)' : 'var(--yellow)') + ';">' + (done ? '☑' : '☐') + '</button>'
        + _calMoveBtn('external', it.id)
      + '</div>'
      + '<div style="min-width:0;flex:1;padding-top:2px;">'
        + '<div style="font-size:13px;font-weight:700;' + (done ? 'text-decoration:line-through;color:var(--text3);' : '') + '">' + it.icon + ' ' + _pcEsc(it.title) + '</div>'
        + (it.sub ? '<div style="font-size:11px;color:var(--text3);margin-top:2px;' + (done ? 'text-decoration:line-through;' : '') + '">' + _pcEsc(it.sub) + '</div>' : '')
        + movedNote
      + '</div>'
    + '</div></div>';
}

// App-owned event cards. Crew keeps the original tap-to-edit card. Managers
// also get Move, which stops at the button so the card click still opens the editor.
function _propEventDayCard(it) {
  var title = '<div style="font-size:13px;font-weight:700;">' + it.icon + ' ' + _pcEsc(it.title) + '</div>';
  var sub = it.sub ? '<div style="font-size:11px;color:var(--text3);margin-top:2px;">' + _pcEsc(it.sub) + '</div>' : '';
  var shell = 'margin-bottom:6px;cursor:pointer;border-left:3px solid var(--' + it.color + ');';
  if (state.role !== 'manager') {
    return '<div class="card-flat" style="' + shell + '" onclick="' + it.onclick + '">' + title + sub + '</div>';
  }
  return '<div class="card-flat" style="' + shell + '" onclick="' + it.onclick + '">'
    + '<div style="display:flex;align-items:flex-start;gap:8px;">'
      + '<div style="min-width:0;flex:1;">' + title + sub + '</div>'
      + _calMoveBtn('event', it.id)
    + '</div></div>';
}

// Toggle done on an iCloud externalEvents doc. Payload is ONLY id + done + doneAt.
// gsSave writes with setDoc(..., {merge:true}), so title/date/source/movedTo and
// the rest of the sync-owned doc are left as they are on the server.
function extToggleDone(btn, domEv) {
  if (domEv && domEv.stopPropagation) domEv.stopPropagation();
  if (domEv && domEv.preventDefault) domEv.preventDefault();
  if (state.role !== 'manager' || !window._managerSessionUnlocked) return;
  var id = btn && btn.getAttribute ? btn.getAttribute('data-ext-id') : '';
  if (!id) return;
  var ev = (state.externalEvents || []).find(function(e) {
    return e && String(e.id) === String(id) && e.source === 'icloud';
  });
  if (!ev) return;
  var next = !_extIsDone(ev);
  ev.done = next;
  ev.doneAt = next ? new Date().toISOString() : '';
  gsSave('externalEvents', { id: ev.id, done: next, doneAt: ev.doneAt });
  save();
  try { if (state.currentTab === 'calendar') renderCalendar(); } catch (err) {}
}

function _calMoveTarget(kind, id) {
  if (kind === 'external') {
    return (state.externalEvents || []).find(function(e) {
      return e && String(e.id) === String(id) && e.source === 'icloud';
    }) || null;
  }
  if (kind === 'event') {
    return (state.propEvents || []).find(function(e) {
      return e && String(e.id) === String(id);
    }) || null;
  }
  return null;
}

// Manager-only, same gate as the iPhone tick (role + this page's unlock).
function openCalItemMoveBtn(btn, domEv) {
  if (domEv && domEv.stopPropagation) domEv.stopPropagation();
  if (domEv && domEv.preventDefault) domEv.preventDefault();
  if (state.role !== 'manager' || !window._managerSessionUnlocked) return;
  var kind = btn && btn.getAttribute ? btn.getAttribute('data-move-kind') : '';
  var id = btn && btn.getAttribute ? btn.getAttribute('data-move-id') : '';
  if (kind !== 'external' && kind !== 'event') return;
  if (!id) return;
  openCalItemMove(kind, id);
}

function openCalItemMove(kind, id) {
  if (state.role !== 'manager' || !window._managerSessionUnlocked) return;
  var ev = _calMoveTarget(kind, id);
  if (!ev) return;
  var ex = document.getElementById('cal-move-sheet'); if (ex) ex.remove();
  var current = kind === 'external' ? _extEffectiveDate(ev) : (ev.date || '');
  var overrideOn = kind === 'external' && _isoDateOk(ev.movedTo);
  var sheet = document.createElement('div');
  sheet.id = 'cal-move-sheet';
  sheet.className = 'overlay open';
  sheet.innerHTML = '<div class="sheet">'
    + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">'
      + '<div class="sheet-title" style="margin-bottom:0;">Move</div>'
      + '<button type="button" onclick="document.getElementById(\'cal-move-sheet\').remove()" style="background:none;border:none;color:var(--text3);font-size:24px;cursor:pointer;">✕</button>'
    + '</div>'
    + '<div style="font-size:13px;color:var(--text3);margin-bottom:12px;"><strong style="color:var(--text);">' + _pcEsc(ev.title || '(no title)') + '</strong></div>'
    + '<div style="font-size:12px;color:var(--text3);margin-bottom:14px;">' + (kind === 'external'
        ? 'Shows on the new day. The iCloud date is left alone, so sync will not put it back.'
        : 'Moves this event to the new day and re-arms its reminder.') + '</div>'
    + (overrideOn && _isoDateOk(ev.date) ? '<div style="font-size:12px;color:var(--text3);margin-bottom:14px;">Currently moved from ' + _pcEsc(_pcFmt(ev.date)) + '.</div>' : '')
    + '<div style="font-size:11px;font-weight:700;color:var(--text3);margin-bottom:4px;">NEW DATE</div>'
    + '<input type="date" class="inp" id="cal-move-date" value="' + _dateInputValue(current) + '" style="color-scheme:dark;margin-bottom:14px;"/>'
    + '<button type="button" class="btn btn-green" style="width:100%;" onclick="saveCalItemMove()">Move</button>'
    + (overrideOn ? '<button type="button" class="btn btn-outline" style="width:100%;margin-top:8px;" onclick="clearCalItemMove()">Back to original date</button>' : '')
    + '<button type="button" class="btn btn-outline" style="width:100%;margin-top:8px;" onclick="document.getElementById(\'cal-move-sheet\').remove()">Cancel</button>'
  + '</div>';
  window._calMove = { kind: kind, id: String(ev.id) };
  document.body.appendChild(sheet);
}

function _closeCalMoveSheet() {
  var sh = document.getElementById('cal-move-sheet'); if (sh) sh.remove();
  window._calMove = null;
}

function _readCalMoveDate() {
  var el = document.getElementById('cal-move-date');
  var raw = el ? String(el.value || '').trim() : '';
  if (!_isoDateOk(raw)) return '';
  var d = parseLocalDate(raw);
  return _pcIso(d) === raw ? raw : '';
}

function saveCalItemMove() {
  if (state.role !== 'manager' || !window._managerSessionUnlocked) return;
  var pending = window._calMove;
  if (!pending) return;
  var iso = _readCalMoveDate();
  if (!iso) { toast('Pick a date'); return; }
  var ev = _calMoveTarget(pending.kind, pending.id);
  if (!ev) { _closeCalMoveSheet(); return; }
  if (pending.kind === 'external') {
    if (iso === (ev.date || '')) {
      if (_isoDateOk(ev.movedTo)) { clearCalItemMove(); return; }
      toast('Already on that day');
      return;
    }
    if (iso === _extEffectiveDate(ev)) { toast('Already on that day'); return; }
    var movedAt = new Date().toISOString();
    ev.movedTo = iso;
    ev.movedAt = movedAt;
    // Payload is ONLY these fields. date, done, and doneAt are not written.
    gsSave('externalEvents', { id: ev.id, movedTo: iso, movedAt: movedAt });
    save();
    _closeCalMoveSheet();
    try { if (state.currentTab === 'calendar') renderCalendar(); } catch (err) {}
    toast('✓ Moved to ' + _pcFmt(iso));
    return;
  }
  if (pending.kind === 'event') {
    if ((ev.date || '') === iso) { toast('Already on that day'); return; }
    ev.date = iso;
    ev.contactedAt = '';
    gsSave('propEvents', { id: ev.id, date: iso, contactedAt: '' });
    save();
    _closeCalMoveSheet();
    _evRefresh(ev.propId);
    toast('✓ Moved to ' + _pcFmt(iso));
  }
}

// Clear an iPhone override. movedTo '' falls back to the synced date.
// done and doneAt are left exactly as they are.
function clearCalItemMove() {
  if (state.role !== 'manager' || !window._managerSessionUnlocked) return;
  var pending = window._calMove;
  if (!pending || pending.kind !== 'external') return;
  var ev = _calMoveTarget('external', pending.id);
  if (!ev) { _closeCalMoveSheet(); return; }
  var movedAt = new Date().toISOString();
  var orig = ev.date || '';
  ev.movedTo = '';
  ev.movedAt = movedAt;
  gsSave('externalEvents', { id: ev.id, movedTo: '', movedAt: movedAt });
  save();
  _closeCalMoveSheet();
  try { if (state.currentTab === 'calendar') renderCalendar(); } catch (err) {}
  toast('Back on ' + (_isoDateOk(orig) ? _pcFmt(orig) : 'its original day'));
}

function _calItemsForDate(iso) {
  var items = [];
  var today = _pcToday();
  var dayName = _pcParse(iso).toLocaleDateString('en-US', { weekday:'long' });

  (state.routes || []).forEach(function(r) {
    var match = r.date === iso || (!r.date && r.day === dayName && iso >= today);
    if (!match) return;
    var crew = (state.crew || []).find(function(c){ return c.id === r.crewId; });
    var stops = r.stops || [];
    var doneN = stops.filter(function(s){ return s.completed; }).length;
    items.push({ kind:'route', color:'blue', icon:'🗺️', title:r.name || 'Route',
      sub:(crew ? crew.name + ' · ' : '') + stops.length + ' stops' + (r.date && doneN ? ' · ' + doneN + ' done' : ''),
      onclick:"openRouteDetail('" + r.id + "')" });
  });

  // Callbacks stay on receptionistCalls. They are not copied into propEvents
  // (crew phones download that whole collection) or externalEvents (that
  // feed is iCloud → app, and the sync bot replaces the date). The in-app
  // calendar reads them here, manager only. See the Calls section comment.
  if (state.role === 'manager') {
    (state.receptionistCalls || []).forEach(function(c) {
      if (!c || c.kind !== 'callback') return;
      var parts = _callLocalParts(c.callbackAt);
      if (!parts || parts.date !== iso) return;
      var id = String(c.id || c.callSid || '');
      if (!id) return;
      var name = (c.callerName && String(c.callerName).trim()) || 'Unknown';
      var end = _callAddMinutes(parts.time, 15);
      var handled = (c.status || '') === 'handled';
      items.push({ kind:'callback', id:id, color:'rose', done:handled,
        title:'Callback: ' + name,
        sub:_pcFmtTime(parts.time) + ' – ' + _pcFmtTime(end) + (handled ? ' · Handled' : ''),
        onclick:"openCallDetail('" + id.replace(/\\/g,'\\\\').replace(/'/g,"\\'") + "')" });
    });
  }

  (state.propEvents || []).forEach(function(e) {
    if (!e || e.date !== iso) return;
    var prop = (state.properties || []).find(function(p){ return p.id === e.propId; });
    var t = _evType(e.type);
    items.push({ kind:'event', id:e.id, color: e.status === 'done' ? 'green' : 'orange', icon:t.icon,
      title:(e.status === 'done' ? '✓ ' : '') + e.title,
      sub:(prop ? prop.name : 'Property') + (e.time ? ' · ' + _pcFmtTime(e.time) : ''),
      onclick:"openEventSheet('" + e.propId + "','" + e.id + "')" });
  });

  (state.wetChecks || []).forEach(function(w) {
    if (!w.startedAt || _pcIso(new Date(w.startedAt)) !== iso) return;
    var prop = (state.properties || []).find(function(p){ return p.id === w.propId; });
    items.push({ kind:'wet', color:'teal', icon:'💧', title:'Wet check' + (w.status === 'inprogress' ? ' (in progress)' : ''),
      sub:(prop ? prop.name : 'Property') + (w.durationMin ? ' · ' + _wcDur(w.durationMin) : ''),
      onclick: w.status === 'inprogress' ? "wcOpenForm('" + w.id + "')" : "wcViewReport('" + w.id + "')" });
  });

  (state.treatments || []).forEach(function(t) {
    if (!t || !t.startedAt || _pcIso(new Date(t.startedAt)) !== iso) return;
    var prop = (state.properties || []).find(function(p){ return p.id === t.propId; });
    var svc = _txServiceLabel(t);
    items.push({ kind:'treat', color:'purple', icon:'🌿', title:'Pest & Fert' + (t.status === 'inprogress' ? ' (in progress)' : ''),
      sub:(prop ? prop.name : 'Property') + (svc ? ' · ' + svc : '') + (t.durationMin ? ' · ' + _wcDur(t.durationMin) : '') + _txBaitListBit(t),
      onclick: t.status === 'inprogress' ? "txOpenForm('" + t.id + "')" : "txViewReport('" + t.id + "')" });
  });

  if (state.role === 'manager') {
    (state.externalEvents || []).forEach(function(e) {
      // Effective day is the manager override when set; the synced date is not edited.
      if (!e || e.source !== 'icloud' || _extEffectiveDate(e) !== iso) return;
      // Single start-day display in this preview (multi-day spanning: see PATCH-SUMMARY)
      // done comes from the externalEvents doc so a listener re-render keeps the check.
      var movedFrom = (_isoDateOk(e.movedTo) && _isoDateOk(e.date) && e.movedTo !== e.date) ? e.date : '';
      items.push({ kind:'external', color:'yellow', icon:'📅', id:e.id, done:_extIsDone(e), movedFrom:movedFrom,
        title:e.title || '(no title)',
        sub:'iPhone · ' + (e.calendar || 'iCloud') + (e.allDay ? ' · All day' : (e.time ? ' · ' + _pcFmtTime(e.time) : '')) + (e.location ? ' · ' + e.location : ''),
        onclick:'' });
    });
  }

  (state.workOrders || []).forEach(function(w) {
    if (w.status !== 'completed') return;
    if (_isoFromDisplay(w.dateCompleted || w.completedOn) !== iso) return;
    items.push({ kind:'wo', color:'green', icon:'📋', title:'Work order done', sub:(w.community || '') + (w.address ? ' · ' + w.address : ''), onclick:"switchTab('workorders')" });
  });
  return items;
}

function calShift(n) {
  _calMonth = _pcAddMonths(_calMonth, n);
  renderCalendar();
}
function calToday() {
  _calSel = _pcToday();
  _calMonth = _calSel.slice(0, 8) + '01';
  renderCalendar();
}
function calSelect(iso) { _calSel = iso; renderCalendar(); }

function renderCalendar() {
  var root = document.getElementById('cal-root');
  if (!root) return;
  if (typeof _ensureExternalEventsListener === 'function') _ensureExternalEventsListener(); // manager-only lazy subscribe
  if (typeof _ensureReceptionistCallsListener === 'function') _ensureReceptionistCallsListener();
  var today = _pcToday();
  if (!_calSel) _calSel = today;
  if (!_calMonth) _calMonth = _calSel.slice(0, 8) + '01';

  var first = _pcParse(_calMonth);
  var label = first.toLocaleDateString('en-US', { month:'long', year:'numeric' });
  var startOffset = first.getDay();
  var daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();

  var cells = '';
  for (var i = 0; i < startOffset; i++) cells += '<div></div>';
  for (var d = 1; d <= daysInMonth; d++) {
    var iso = _calMonth.slice(0, 8) + (d < 10 ? '0' : '') + d;
    var items = _calItemsForDate(iso);
    var dots = '';
    var seen = {};
    items.forEach(function(it){ if (!seen[it.color] && Object.keys(seen).length < 5) { seen[it.color] = 1; dots += '<span style="width:6px;height:6px;border-radius:50%;background:var(--' + it.color + ');display:inline-block;"></span>'; } });
    var isSel = iso === _calSel, isToday = iso === today;
    cells += '<div onclick="calSelect(\'' + iso + '\')" style="cursor:pointer;min-height:48px;border-radius:10px;padding:5px 2px;text-align:center;'
      + 'background:' + (isSel ? 'rgba(63,185,80,.18)' : 'var(--bg2)') + ';'
      + 'border:1px solid ' + (isSel ? 'var(--green)' : (isToday ? 'var(--blue)' : 'var(--border)')) + ';">'
      + '<div style="font-size:13px;font-weight:' + (isToday ? '800' : '600') + ';color:' + (isToday ? 'var(--blue)' : 'var(--text)') + ';">' + d + '</div>'
      + '<div style="display:flex;gap:3px;justify-content:center;margin-top:4px;min-height:6px;">' + dots + '</div></div>';
  }

  var selItems = _calItemsForDate(_calSel);
  var order = { route:0, event:1, callback:2, wet:3, treat:4, wo:5, external:6 };
  selItems.sort(function(a,b){ return order[a.kind] - order[b.kind]; });

  var legend = [['blue','Routes'],['orange','Scheduled'],['green','Done'],['teal','Wet checks'],['purple','Pest & Fert']].concat(state.role === 'manager' ? [['rose','Callbacks'],['yellow','📅 iPhone (manager only)']] : []).map(function(l){
    return '<span style="display:inline-flex;align-items:center;gap:4px;margin-right:10px;"><span style="width:7px;height:7px;border-radius:50%;background:var(--' + l[0] + ');"></span>' + l[1] + '</span>';
  }).join('');

  root.innerHTML =
    '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">'
      + '<button class="btn-sm" onclick="calShift(-1)" style="background:var(--bg4);color:var(--text);border:1px solid var(--border2);">‹</button>'
      + '<div style="font-size:16px;font-weight:800;">' + label + '</div>'
      + '<div style="display:flex;gap:6px;"><button class="btn-sm" onclick="calToday()" style="background:var(--bg4);color:var(--text);border:1px solid var(--border2);">Today</button>'
      + '<button class="btn-sm" onclick="calShift(1)" style="background:var(--bg4);color:var(--text);border:1px solid var(--border2);">›</button></div>'
    + '</div>'
    + '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-bottom:6px;font-size:10px;color:var(--text4);text-align:center;font-weight:700;">'
      + ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(function(x){ return '<div>' + x + '</div>'; }).join('') + '</div>'
    + '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;">' + cells + '</div>'
    + '<div style="font-size:11px;color:var(--text4);margin:10px 0 14px;">' + legend + '</div>'
    + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">'
      + '<div style="font-size:14px;font-weight:800;">' + _pcFmt(_calSel) + '</div>'
      + '<button class="btn-sm btn-green" onclick="calAddEvent()">+ Add Event</button>'
    + '</div>'
    + (selItems.length ? selItems.map(function(it) {
        if (it.kind === 'external') return _extEventCard(it); // 📅 iPhone: tick + Move only — no openEventSheet, no edit/delete
        if (it.kind === 'callback') return _callbackDayCard(it); // Ara callback: tap opens the call, not the property editor
        if (it.kind === 'event') return _propEventDayCard(it); // app event: tap to edit, manager Move beside it
        return '<div class="card-flat" style="margin-bottom:6px;cursor:pointer;border-left:3px solid var(--' + it.color + ');" onclick="' + it.onclick + '">'
          + '<div style="font-size:13px;font-weight:700;">' + it.icon + ' ' + _pcEsc(it.title) + '</div>'
          + (it.sub ? '<div style="font-size:11px;color:var(--text3);margin-top:2px;">' + _pcEsc(it.sub) + '</div>' : '')
        + '</div>';
      }).join('') : '<div class="card" style="text-align:center;color:var(--text4);font-size:13px;">Nothing on this day</div>');
}

function calAddEvent() {
  var old = document.getElementById('cal-prop-sheet'); if (old) old.remove();
  var props = (state.properties || []).filter(function(p){ return isListedCustomer(p) && !p.archived; }).sort(function(a,b){ return (a.name||'').localeCompare(b.name||''); });
  var sheet = document.createElement('div');
  sheet.id = 'cal-prop-sheet';
  sheet.className = 'overlay open';
  sheet.innerHTML = '<div class="sheet"><div class="sheet-title">Which property?</div>'
    + '<div style="display:flex;flex-direction:column;gap:10px;">'
    + '<select class="inp" id="cal-prop-pick">' + props.map(function(p){ return '<option value="' + p.id + '">' + _pcEsc(p.name) + '</option>'; }).join('') + '</select>'
    + '<button class="btn btn-green" onclick="var v=document.getElementById(\'cal-prop-pick\').value;document.getElementById(\'cal-prop-sheet\').remove();openEventSheet(v,null,_calSel)">Continue</button>'
    + '<button class="btn btn-outline" onclick="document.getElementById(\'cal-prop-sheet\').remove()">Cancel</button>'
    + '</div></div>';
  document.body.appendChild(sheet);
}

// ═══════════════════════════════════════════════════════════════════════
