/* Diamond Landscapes — requests-ui
   Classic script, shared globals, no build step. Loaded from index.html. */
// ─── CUSTOMER REQUESTS (manager) ─────────────────────────────────────────
// Requests submitted by clients through the customer portal (separate page,
// portal/index.html). This is the manager-side review/action screen.
var _creqFilter = 'new'; // 'new' | 'reviewed' | 'resolved' | 'all'

function renderCustomerRequests() {
  var pillsEl = document.getElementById('creq-filter-pills');
  var listEl  = document.getElementById('creq-list');
  if (!listEl) return;

  var all = state.customerRequests || [];
  var counts = {
    new: all.filter(function(r){return r.status==='new';}).length,
    reviewed: all.filter(function(r){return r.status==='reviewed';}).length,
    resolved: all.filter(function(r){return r.status==='resolved';}).length,
  };

  if (pillsEl) {
    var pills = [
      {key:'new', label:'New', count:counts.new},
      {key:'reviewed', label:'Reviewed', count:counts.reviewed},
      {key:'resolved', label:'Resolved', count:counts.resolved},
      {key:'all', label:'All', count:all.length},
    ];
    pillsEl.innerHTML = pills.map(function(p){
      return '<button class="pill' + (_creqFilter===p.key?' active':'') + '" onclick="_creqFilter=\'' + p.key + '\';renderCustomerRequests()">' + p.label + ' (' + p.count + ')</button>';
    }).join('');
  }

  var filtered = _creqFilter==='all' ? all.slice() : all.filter(function(r){return r.status===_creqFilter;});
  filtered.sort(function(a,b){ return new Date(b.createdAt||0) - new Date(a.createdAt||0); });

  if (!filtered.length) {
    listEl.innerHTML = '<div class="card" style="text-align:center;padding:32px;color:var(--text4);font-size:13px;">No ' + (_creqFilter==='all'?'':_creqFilter+' ') + 'requests</div>';
    return;
  }

  var typeIcons = { issue:'🚩', estimate:'💰', other:'💬', feedback:'⭐' };
  var typeLabels = { issue:'Issue Report', estimate:'Estimate Request', other:'Other' };

  function starsHtml(n) {
    n = parseInt(n) || 0;
    var out = '';
    for (var i = 1; i <= 5; i++) out += (i <= n ? '★' : '☆');
    return out;
  }

  listEl.innerHTML = filtered.map(function(r) {
    var prop = (state.properties||[]).find(function(p){ return p.id === r.propId; });
    var statusColor = r.status==='new' ? 'red' : (r.status==='reviewed' ? 'yellow' : 'green');
    var isFeedback = r.type === 'feedback';
    var titleHtml = isFeedback
      ? '<span style="color:var(--yellow);letter-spacing:1px;">' + starsHtml(r.rating) + '</span> <span style="font-size:12px;color:var(--text3);font-weight:600;">(' + (r.rating||0) + '/5 rating)</span>'
      : (typeIcons[r.type]||'💬') + ' ' + (typeLabels[r.type]||'Request');
    var bodyText = r.description && r.description.trim()
      ? r.description
      : (isFeedback ? '<span style="color:var(--text4);font-style:italic;">No additional comments left.</span>' : '');
    return '<div class="card" style="margin-bottom:10px;border-left:3px solid var(--' + statusColor + ');">'
      + '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">'
        + '<div>'
          + '<div style="font-weight:800;font-size:14px;">' + titleHtml + '</div>'
          + '<div style="font-size:12px;color:var(--text3);margin-top:2px;">' + (prop?prop.name:'Unknown property') + (prop&&prop.address?' · '+prop.address:'') + '</div>'
        + '</div>'
        + '<span class="badge badge-' + statusColor + '">' + r.status.toUpperCase() + '</span>'
      + '</div>'
      + (bodyText ? '<div style="font-size:13px;color:var(--text2);margin-bottom:8px;line-height:1.5;">' + bodyText + '</div>' : '')
      + (r.photo ? '<img src="' + r.photo + '" referrerpolicy="no-referrer" style="width:100%;border-radius:8px;max-height:220px;object-fit:cover;margin-bottom:8px;cursor:zoom-in;" onclick="openPhoto(\'' + r.photo + '\',\'Customer Request\')"/>' : '')
      + '<div style="font-size:11px;color:var(--text4);margin-bottom:10px;">' + (r.customerEmail||'') + ' · ' + fmtWODate(r.createdAt||'') + '</div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;">'
        + (r.status==='new' ? '<button class="btn-sm" onclick="markCreqStatus(\''+r.id+'\',\'reviewed\')" style="background:rgba(210,153,34,.15);color:var(--yellow);border:1px solid rgba(210,153,34,.3);">Mark Reviewed</button>' : '')
        + (r.status!=='resolved' ? '<button class="btn-sm btn-green" onclick="markCreqStatus(\''+r.id+'\',\'resolved\')">✓ Mark Resolved</button>' : '<button class="btn-sm" onclick="markCreqStatus(\''+r.id+'\',\'new\')" style="background:var(--bg4);color:var(--text3);border:1px solid var(--border2);">↩ Reopen</button>')
        + (prop ? (r.flagId && (state.flags||[]).some(function(f){return f.id===r.flagId;})
            ? '<span class="btn-sm" style="background:rgba(63,185,80,.12);color:var(--green);border:1px solid rgba(63,185,80,.3);cursor:default;">🚩 Flagged</span>'
            : '<button class="btn-sm" onclick="creqToFlag(\''+r.id+'\')" style="background:rgba(248,81,73,.12);color:var(--red);border:1px solid rgba(248,81,73,.3);">🚩 Create Flag</button>') : '')
        + (prop ? '<button class="btn-sm" onclick="switchTab(\'properties\');setTimeout(function(){var s=document.getElementById(\'prop-search\');if(s){s.value=\''+(prop.name||'').replace(/'/g,"\\'")+'\';renderProperties();}},50);" style="background:rgba(96,165,250,.12);color:var(--blue);border:1px solid rgba(96,165,250,.3);">View Property</button>' : '')
      + '</div>'
    + '</div>';
  }).join('');
}

// Turn a customer portal request into a property flag so it shows up for the
// crew on the next visit. Opens a small confirm sheet (service/priority/note
// prefilled) rather than creating blindly.
function creqToFlag(id) {
  var r = (state.customerRequests||[]).find(function(x){ return x.id === id; });
  if (!r) return;
  var prop = (state.properties||[]).find(function(p){ return p.id === r.propId; });
  if (!prop) { toast('Property not found for this request'); return; }
  var desc = (r.description||'').trim();
  var guess = 'Trim Shrubs';
  var low = desc.toLowerCase();
  if (/weed/.test(low)) guess = 'Weed Control';
  else if (/mulch/.test(low)) guess = 'Mulch Refresh';
  else if (/irrigat|sprinkler/.test(low)) guess = 'Irrigation Check';
  else if (/leaf|leaves|blow|clean/.test(low)) guess = 'Blow & Clean';
  else if (/trim|hedge|shrub|prune/.test(low)) guess = 'Trim Shrubs';
  else if (/mow|grass|edge/.test(low)) guess = 'Mow & Edge';
  var old = document.getElementById('creq-flag-sheet'); if (old) old.remove();
  var sheet = document.createElement('div');
  sheet.id = 'creq-flag-sheet';
  sheet.className = 'overlay open';
  sheet.innerHTML = '<div class="sheet">'
    + '<div class="sheet-title">Create Flag from Request</div>'
    + '<div style="font-size:12px;color:var(--text3);margin-bottom:10px;">' + (prop.name||'') + (prop.address?' · '+prop.address:'') + '</div>'
    + '<div style="display:flex;flex-direction:column;gap:10px;">'
      + '<select class="inp" id="creq-flag-service">' + flagServiceOptions(guess) + '</select>'
      + '<select class="inp" id="creq-flag-priority">' + PRIORITIES.map(function(p){return '<option'+(p==='Medium'?' selected':'')+'>'+p+'</option>';}).join('') + '</select>'
      + '<textarea class="inp" id="creq-flag-note" rows="5"></textarea>'
      + (r.photo ? '<div style="font-size:11px;color:var(--text4);">The customer\'s photo will be attached to the flag.</div>' : '')
      + '<label style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text3);"><input type="checkbox" id="creq-flag-markrev" checked style="-webkit-appearance:checkbox;appearance:auto;width:18px;height:18px;accent-color:var(--green);flex-shrink:0;"/> Also mark request as Reviewed</label>'
      + '<button class="btn btn-green" onclick="creqFlagSubmit(\''+id+'\')">Create Flag</button>'
      + '<button class="btn btn-outline" onclick="document.getElementById(\'creq-flag-sheet\').remove()">Cancel</button>'
    + '</div></div>';
  document.body.appendChild(sheet);
  document.getElementById('creq-flag-note').value = desc || 'Customer request';
}

function creqFlagSubmit(id) {
  var r = (state.customerRequests||[]).find(function(x){ return x.id === id; });
  if (!r) return;
  var note = (document.getElementById('creq-flag-note').value||'').trim();
  if (!note) { toast('Please add a description'); return; }
  var flag = {
    id: uid(), propId: r.propId,
    service: document.getElementById('creq-flag-service').value,
    priority: document.getElementById('creq-flag-priority').value,
    note: note,
    photo: r.photo || '',
    by: 'Customer Request' + (r.customerEmail ? ' (' + r.customerEmail + ')' : ''),
    date: new Date().toLocaleDateString('en-US'),
    resolved: false,
    fromRequestId: r.id
  };
  state.flags.push(flag);
  save();
  gsSave('flags', flag);
  r.flagId = flag.id;
  if (document.getElementById('creq-flag-markrev').checked && r.status === 'new') {
    r.status = 'reviewed';
    r.reviewedAt = new Date().toISOString();
  }
  saveAndSync('customerRequests', r);
  document.getElementById('creq-flag-sheet').remove();
  toast('🚩 Flag created — crew will see it on the next visit');
  renderCustomerRequests();
  renderDashboard();
  renderProperties();
}

// ═══════════════════════════════════════════════════════════════════════
// RECEPTIONIST CALLS (Ara) — manager only
// ═══════════════════════════════════════════════════════════════════════
// Collection: receptionistCalls. Doc id is the Twilio CallSid.
// The receptionist server creates each doc. This app sets
// status / handledAt / handledBy / handledReason / note, or deletes a doc.
// A call with no message is marked handled on arrival (handledBy 'auto',
// handledReason 'no message'). It stays in history and is left out of the
// New queue and the badge. There is no push, ntfy, FCM, or email sender
// for calls in this repo — those badges and the New queue are the notification.
// endedAt and durationSec are null while the call is still in progress.
// Crew never subscribes. The listener error is ignored so the app still
// works before the owner publishes rules.
//
// iPhone calendar: app-owned events live in propEvents, which every crew
// device downloads. externalEvents is the opposite direction (iCloud →
// app). Copying a callback into either one would either leak the caller
// onto crew phones or be overwritten by the iCloud sync. Callbacks are
// drawn on the manager calendar from this collection instead. A bot that
// only reads propEvents will not see them; isBot() is not given read here.

var _callsFilter = 'new';

/* NO_MESSAGE_CALLS_START */
// What counts as "no message" for an Ara receptionistCalls doc:
//   - not an outbound call (Ara placed it; outcome voicemail means Ara left one)
//   - not a callback (kind callback, or any callbackAt)
//   - no message body after trimming whitespace
//   - no caller transcript text (Ara / agent lines do not count)
//   - no recording, voicemail URL, or outcome voicemail
//   - and either kind is no_message (Ara's hangup summary does not count as a message)
//     or the call has ended and kind is message or blank, with no summary, reason, or follow-up
// In-progress no_message calls are hidden from the open queue immediately.
// They are written handled only after endedAt is set, so a transcript that
// arrives before hangup is not locked in as handled.
function _callNonEmptyString(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim();
}

function _callHasEnded(call) {
  if (!call) return false;
  var v = call.endedAt;
  if (v == null || v === '') return false;
  if (typeof v === 'number') return isFinite(v);
  if (Object.prototype.toString.call(v) === '[object Date]') return !isNaN(v.getTime());
  if (typeof v === 'object') {
    if (typeof v.toDate === 'function') return true;
    if (v.seconds != null && isFinite(Number(v.seconds))) return true;
    return false;
  }
  if (typeof v === 'string') {
    var d = new Date(v);
    return !isNaN(d.getTime());
  }
  return false;
}

function _callCallerText(call) {
  var raw = call && call.transcript;
  var lines = [];
  var nonCaller = { ara: 1, assistant: 1, agent: 1, receptionist: 1, system: 1, bot: 1 };
  if (Array.isArray(raw)) lines = raw;
  else if (typeof raw === 'string') {
    var trimmed = raw.replace(/\s+/g, ' ').trim();
    if (!trimmed) return '';
    try {
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) lines = parsed;
      else return trimmed;
    } catch (e) {
      return trimmed;
    }
  } else return '';

  var parts = [];
  for (var i = 0; i < lines.length; i++) {
    var line = lines[i];
    if (line == null) continue;
    if (typeof line === 'string') {
      var asText = line.replace(/\s+/g, ' ').trim();
      if (asText) parts.push(asText);
      continue;
    }
    if (typeof line !== 'object') continue;
    var role = String(line.role || line.speaker || '').toLowerCase().trim();
    if (nonCaller[role]) continue;
    var text = line.text != null ? line.text : (line.content != null ? line.content : line.body);
    if (typeof text !== 'string') continue;
    var spoken = text.replace(/\s+/g, ' ').trim();
    if (spoken) parts.push(spoken);
  }
  return parts.join('\n').trim();
}

function _callHasRecording(call) {
  if (!call || typeof call !== 'object') return false;
  var fields = ['recording', 'recordingUrl', 'recordingSid', 'voicemail', 'voicemailUrl', 'audioUrl', 'mediaUrl'];
  for (var i = 0; i < fields.length; i++) {
    if (_callNonEmptyString(call[fields[i]])) return true;
  }
  return _callNonEmptyString(call.outcome) === 'voicemail';
}

// Placeholder text that is NOT a caller message. Treated as empty:
//   - "AFTER HOURS | No message left." (receptionist writes this into message
//     for after-hours hang-ups; summary gets "AFTER HOURS - No message left.")
//   - "No message left." / "Caller hung up before leaving a message." / similar
//   - "Backfilled from Twilio log ..." (Dec 21 backfill of Twilio-only calls;
//     the caller name, message, and transcript were never saved)
function _callRealText(value) {
  var s = _callNonEmptyString(value);
  if (!s) return '';
  var body = s.replace(/^after hours\s*[|\-\u2013:]\s*/i, '').trim();
  if (!body) return '';
  if (/^no message( left| taken)?\.?$/i.test(body)) return '';
  if (/^caller (hung up|did not leave a message)\b/i.test(body) && /no message|before leaving/i.test(body)) return '';
  if (/^backfilled from twilio log\b/i.test(body)) return '';
  return s;
}

function _callLeftNoMessage(call) {
  if (!call || typeof call !== 'object') return false;
  var kind = call.kind == null ? '' : String(call.kind);
  var direction = call.direction == null ? '' : String(call.direction);
  if (kind === 'outbound' || direction === 'outbound') return false;
  if (kind === 'callback') return false;
  if (call.callbackAt != null && call.callbackAt !== '') return false;
  if (_callRealText(call.message)) return false;
  if (_callCallerText(call)) return false;
  if (_callHasRecording(call)) return false;
  if (kind === 'no_message') return true;
  if (!_callHasEnded(call)) return false;
  if (_callRealText(call.summary) || _callRealText(call.reason) || _callRealText(call.followUp)) return false;
  return kind === 'message' || kind === '';
}

function _callIsOpenQueue(call) {
  if (!call || typeof call !== 'object') return false;
  if (String(call.status || 'new') === 'handled') return false;
  if (_callLeftNoMessage(call)) return false;
  return String(call.status || 'new') === 'new';
}

function _noMessageHandlePatch(call, nowIso) {
  if (!call || typeof call !== 'object') return null;
  if (String(call.status || 'new') === 'handled') return null;
  if (!_callLeftNoMessage(call)) return null;
  if (!_callHasEnded(call)) return null;
  return {
    status: 'handled',
    handledAt: nowIso || new Date().toISOString(),
    handledBy: 'auto',
    handledReason: 'no message'
  };
}
/* NO_MESSAGE_CALLS_END */

// Badge + New queue. No-message calls are excluded even when Firestore still
// says status new (existing rows, or a write that has not landed yet).
function callsNewCount() {
  if (state.role !== 'manager') return 0;
  return (state.receptionistCalls || []).filter(function(c) {
    return _callIsOpenQueue(c);
  }).length;
}

function autoHandleNoMessageCalls() {
  var list = state.receptionistCalls || [];
  var now = new Date().toISOString();
  list.forEach(function(c) {
    if (!c) return;
    var patch = _noMessageHandlePatch(c, now);
    if (!patch) return;
    Object.keys(patch).forEach(function(k) { c[k] = patch[k]; });
    var id = c.id || c.callSid;
    if (!id) return;
    _writeCallFields(String(id), patch);
  });
}

function updateCallsNavBadge() {
  var n = callsNewCount();
  var text = n ? String(n) : '';
  ['nav-calls-count', 'drawer-calls-count'].forEach(function(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.textContent = text;
    el.style.display = n ? 'inline-block' : 'none';
  });
  var ham = document.getElementById('hamburger-calls-count');
  if (ham) {
    ham.textContent = text;
    ham.style.display = (n && state.role === 'manager') ? 'inline-block' : 'none';
  }
}

function _callToDate(v) {
  if (v == null || v === '') return null;
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  if (typeof v.toDate === 'function') {
    try {
      var td = v.toDate();
      if (td && !isNaN(td.getTime())) return td;
    } catch (e) {}
  }
  if (typeof v === 'object' && v.seconds != null) {
    var ms = Number(v.seconds) * 1000 + Math.floor((Number(v.nanoseconds) || 0) / 1e6);
    var ds = new Date(ms);
    return isNaN(ds.getTime()) ? null : ds;
  }
  var d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

function _callEsc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function _callHtml(s) {
  return _callEsc(s).replace(/URGENT/gi, function(m) {
    return '<span class="call-urgent">' + m + '</span>';
  });
}

function _callTranscript(c) {
  var t = c && c.transcript;
  if (!t) return [];
  if (Array.isArray(t)) return t;
  if (typeof t === 'string') {
    try { var p = JSON.parse(t); if (Array.isArray(p)) return p; } catch (e) {}
  }
  return [];
}

function _callIsUrgent(c) {
  if (!c) return false;
  var blob = [c.reason, c.message, c.summary].join('\n');
  _callTranscript(c).forEach(function(line) { blob += '\n' + (line && line.text || ''); });
  return /URGENT/i.test(blob);
}

function _callInProgress(c) {
  return !c || _callToDate(c.endedAt) == null;
}

function _callDurLabel(c) {
  if (_callInProgress(c)) return 'In progress';
  if (c.durationSec == null || c.durationSec === '') return '—';
  var s = Math.round(Number(c.durationSec));
  if (!isFinite(s) || s < 0) return '—';
  if (s < 60) return s + 's';
  var m = Math.floor(s / 60), r = s % 60;
  return r ? (m + 'm ' + r + 's') : (m + 'm');
}

function _callIsOutbound(c) {
  return !!(c && c.kind === 'outbound');
}

function _callKindLabel(k) {
  if (k === 'callback') return 'Callback requested';
  if (k === 'message') return 'Message';
  if (k === 'no_message') return 'Hung up, no message';
  if (k === 'outbound') return 'Outbound';
  return 'Call';
}

function _callOutcomeLabel(outcome) {
  var labels = {
    person: 'Reached a person',
    voicemail: 'Voicemail',
    ivr_dead_end: 'IVR dead end',
    wrong_number: 'Wrong number',
    refused: 'Refused',
    no_answer: 'No answer',
    busy: 'Busy',
    failed: 'Failed',
    canceled: 'Canceled'
  };
  if (outcome == null || outcome === '') return '';
  var key = String(outcome);
  return labels[key] || key;
}

function _callOutboundMark(c) {
  if (!_callIsOutbound(c)) return '';
  var outcome = _callOutcomeLabel(c.outcome);
  return '<span class="badge badge-blue">↗ Outbound</span>'
    + (outcome ? '<span style="font-size:12px;font-weight:700;color:var(--text2);">' + _callEsc(outcome) + '</span>' : '');
}

function _callAnswersHtml(c) {
  var list = c && c.answers;
  if (!Array.isArray(list) || !list.length) return '';
  var items = list.slice(0, 10).map(function(item) {
    if (item == null) return '';
    if (typeof item === 'string') {
      return '<div style="font-size:14px;line-height:1.45;margin-bottom:8px;">' + _callHtml(item) + '</div>';
    }
    if (typeof item === 'object') {
      var q = item.question != null ? String(item.question) : '';
      var a = item.answer != null ? String(item.answer) : '';
      if (!q && !a) return '';
      return '<div style="margin-bottom:10px;">'
        + (q ? '<div style="font-size:13px;font-weight:700;">' + _callHtml(q) + '</div>' : '')
        + (a ? '<div style="font-size:14px;line-height:1.45;color:var(--text2);margin-top:2px;">' + _callHtml(a) + '</div>' : '')
      + '</div>';
    }
    return '';
  }).join('');
  if (!items) return '';
  return '<div style="margin-bottom:12px;"><div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:.4px;margin-bottom:4px;">ANSWERS</div>' + items + '</div>';
}

function _callName(c) {
  var n = c && c.callerName != null ? String(c.callerName).trim() : '';
  return n || 'Unknown caller';
}

function _callPhoneDisplay(e164) {
  var d = String(e164 || '').trim();
  var m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(d);
  if (m) return '(' + m[1] + ') ' + m[2] + '-' + m[3];
  var ten = _callDigits10(d);
  if (ten) return '(' + ten.slice(0, 3) + ') ' + ten.slice(3, 6) + '-' + ten.slice(6);
  return d;
}

function _callDigits10(value) {
  var d = String(value || '').replace(/\D+/g, '');
  if (d.length === 11 && d.charAt(0) === '1') d = d.slice(1);
  return d.length === 10 ? d : '';
}

function _callFindPhones(text) {
  var s = String(text || '');
  var re = /(?:\+?1[\s.\-]*)?(?:\(?\d{3}\)?[\s.\-]*)\d{3}[\s.\-]*\d{4}/g;
  var out = [];
  var m;
  while ((m = re.exec(s))) {
    var d = _callDigits10(m[0]);
    if (d && out.indexOf(d) === -1) out.push(d);
  }
  return out;
}

// Callback number lives in the summary / message / reason text. There is no
// separate Firestore field. Prefer a number that is not the caller ID.
function _callCallbackDigits(c) {
  if (!c) return '';
  var from = _callDigits10(c.from);
  var blobs = [c.summary, c.message, c.reason];
  var preferred = '';
  var any = '';
  var hint = /(call\s*back|callback|call at|best (?:call\s*)?back|return call|reach (?:me|us) at)/i;
  for (var i = 0; i < blobs.length; i++) {
    var text = String(blobs[i] || '');
    var phones = _callFindPhones(text);
    for (var j = 0; j < phones.length; j++) {
      var d = phones[j];
      if (!d || d === from) continue;
      if (!any) any = d;
      if (!preferred && hint.test(text)) preferred = d;
    }
  }
  return preferred || any;
}

function _callTelHref(digitsOrRaw) {
  var d = _callDigits10(digitsOrRaw);
  if (d) return '+1' + d;
  return String(digitsOrRaw || '').trim();
}

function _callPhoneButtonsHtml(c) {
  var fromRaw = String(c && c.from || '').trim();
  var fromDigits = _callDigits10(fromRaw);
  var cbDigits = _callCallbackDigits(c);
  var btn = 'display:flex;align-items:center;justify-content:center;min-height:48px;border-radius:12px;font-weight:800;font-size:16px;text-decoration:none;';
  if (cbDigits && cbDigits !== fromDigits) {
    var html = '<a href="tel:' + _callEsc(_callTelHref(cbDigits)) + '" style="' + btn + 'margin-bottom:8px;background:rgba(88,166,255,.12);border:1px solid rgba(88,166,255,.35);color:var(--blue);flex-direction:column;gap:2px;padding:8px 12px;">'
      + '<span style="font-size:11px;font-weight:800;letter-spacing:.4px;opacity:.85;">CALL BACK</span>'
      + '<span>' + _callEsc(_callPhoneDisplay(cbDigits)) + '</span></a>';
    if (fromRaw) {
      html += '<a href="tel:' + _callEsc(_callTelHref(fromRaw)) + '" style="' + btn + 'margin-bottom:12px;background:var(--bg3);border:1px solid var(--border);color:var(--text2);flex-direction:column;gap:2px;padding:8px 12px;font-size:15px;">'
        + '<span style="font-size:11px;font-weight:800;letter-spacing:.4px;color:var(--text3);">CALLER ID</span>'
        + '<span>' + _callEsc(_callPhoneDisplay(fromRaw)) + '</span></a>';
    } else {
      html += '<div style="margin-bottom:12px;"></div>';
    }
    return html;
  }
  if (!fromRaw) return '';
  return '<a href="tel:' + _callEsc(_callTelHref(fromRaw)) + '" style="' + btn + 'margin-bottom:12px;background:rgba(88,166,255,.12);border:1px solid rgba(88,166,255,.35);color:var(--blue);">' + _callEsc(_callPhoneDisplay(fromRaw)) + '</a>';
}

function _callWhenLabel(v) {
  var d = _callToDate(v);
  if (!d) return '';
  var day = _pcIso(d);
  var today = _pcToday();
  var time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  if (day === today) return 'Today, ' + time;
  var y = new Date(); y.setDate(y.getDate() - 1);
  if (day === _pcIso(y)) return 'Yesterday, ' + time;
  return _pcFmt(day) + ', ' + time;
}

function _callLocalParts(v) {
  var d = _callToDate(v);
  if (!d) return null;
  var hh = d.getHours(), mm = d.getMinutes();
  return {
    date: _pcIso(d),
    time: (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm
  };
}

function _callAddMinutes(hhmm, mins) {
  var p = String(hhmm || '0:0').split(':');
  var t = (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0) + mins;
  t = ((t % 1440) + 1440) % 1440;
  var h = Math.floor(t / 60), m = t % 60;
  return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
}

function _callClockMinutes(h, min, ap, startMins) {
  h = parseInt(h, 10);
  min = min ? parseInt(min, 10) : 0;
  if (isNaN(h) || isNaN(min) || min > 59) return null;
  if (ap) {
    if (h < 1 || h > 12) return null;
    if (/^p/i.test(ap) && h !== 12) h += 12;
    if (/^a/i.test(ap) && h === 12) h = 0;
    return h * 60 + min;
  }
  if (h > 23 || h < 0) return null;
  var mins = h * 60 + min;
  if (startMins != null && mins <= startMins && h <= 12) mins += 12 * 60;
  if (mins >= 24 * 60) return null;
  return mins;
}

// callbackAt is the window start. The server puts the window end in reason
// ("ends 12:00 PM", "10am–12pm", "10am to 12pm"). Same-day only.
function _callWindowEndDate(start, reason) {
  if (!start || reason == null || reason === '') return null;
  var text = String(reason);
  var startMins = start.getHours() * 60 + start.getMinutes();
  function toDate(mins) {
    if (mins == null || mins <= startMins || mins >= 24 * 60) return null;
    var end = new Date(start.getTime());
    end.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
    return end;
  }
  var explicit = /(?:\buntil\b|\btill\b|\bthrough\b|\bending\b|\bends(?:\s+at)?\b|\bby\b)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i.exec(text);
  if (explicit) {
    var found = toDate(_callClockMinutes(explicit[1], explicit[2], explicit[3], startMins));
    if (found) return found;
  }
  var range = /(\d{1,2}(?::\d{2})?\s*(?:am|pm))\s*(?:–|—|-|to)\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm))/i.exec(text);
  if (range) {
    var token = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i.exec(range[2].replace(/\s+/g, ' ').trim());
    if (token) {
      var ranged = toDate(_callClockMinutes(token[1], token[2], token[3], startMins));
      if (ranged) return ranged;
    }
  }
  var re = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/ig;
  var last = null;
  var m;
  while ((m = re.exec(text))) {
    var mins = _callClockMinutes(m[1], m[2], m[3], startMins);
    if (mins != null && mins > startMins) last = mins;
  }
  return toDate(last);
}

function _callCompactClock(d) {
  var h = d.getHours(), m = d.getMinutes();
  var ap = h >= 12 ? 'pm' : 'am';
  var h12 = h % 12 || 12;
  if (!m) return h12 + ap;
  return h12 + ':' + (m < 10 ? '0' : '') + m + ap;
}

function _callRangeLabel(callbackAt, reason) {
  var start = _callToDate(callbackAt);
  if (!start) return '';
  var end = _callWindowEndDate(start, reason);
  if (end) {
    var wd = start.toLocaleDateString('en-US', { weekday: 'short' });
    return wd + ' ' + _callCompactClock(start) + '–' + _callCompactClock(end);
  }
  var parts = _callLocalParts(callbackAt);
  if (!parts) return '';
  return _pcFmt(parts.date) + ', ' + _pcFmtTime(parts.time) + ' – ' + _pcFmtTime(_callAddMinutes(parts.time, 15));
}

function _callDashTitle(c) {
  var n = c && c.callerName != null ? String(c.callerName).trim() : '';
  if (n) return n;
  var phone = _callPhoneDisplay(c && c.from);
  return phone || 'Unknown caller';
}

function _callBlurb(c) {
  var s = '';
  if (c && c.summary != null && String(c.summary).trim()) s = String(c.summary);
  else if (c && c.reason != null && String(c.reason).trim()) s = String(c.reason);
  else if (c && c.message != null && String(c.message).trim()) s = String(c.message);
  return s.replace(/\s+/g, ' ').trim();
}

function openDashCall(id) {
  if (state.role !== 'manager') return;
  switchTab('calls');
  openCallDetail(id);
}

function renderDashCalls() {
  var card = document.getElementById('dash-calls-card');
  var list = document.getElementById('dash-calls-list');
  if (!card || !list) return;
  if (state.role !== 'manager') {
    card.style.display = 'none';
    list.innerHTML = '';
    var hiddenCount = document.getElementById('dash-calls-count');
    if (hiddenCount) hiddenCount.textContent = '';
    return;
  }
  if (window._callsUnreadable && !(state.receptionistCalls || []).length) {
    card.style.display = 'none';
    list.innerHTML = '';
    return;
  }
  updateCallsNavBadge();
  var n = callsNewCount();
  var countEl = document.getElementById('dash-calls-count');
  if (countEl) countEl.textContent = n ? '(' + n + ')' : '';
  card.style.display = '';
  var rows = (state.receptionistCalls || []).filter(function(c) {
    return _callIsOpenQueue(c);
  }).sort(function(a, b) {
    return _callSortKey(b) - _callSortKey(a);
  });
  if (!rows.length) {
    list.innerHTML = '<div style="font-size:13px;color:var(--text4);text-align:center;padding:8px 0;">No new calls</div>';
    return;
  }
  var shown = rows.slice(0, 5);
  list.innerHTML = shown.map(function(c) {
    var id = String(c.id || c.callSid || '');
    var range = (!_callIsOutbound(c) && (c.kind === 'callback' || c.callbackAt)) ? _callRangeLabel(c.callbackAt, c.reason) : '';
    var blurb = _callBlurb(c);
    var urgent = _callIsUrgent(c);
    var kindLine = _callIsOutbound(c)
      ? '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:4px;">' + _callOutboundMark(c) + '</div>'
      : '<div style="font-size:12px;color:var(--text2);margin-top:2px;">' + _callEsc(_callKindLabel(c.kind)) + (range ? ' · ' + _callEsc(range) : '') + '</div>';
    return '<div class="card-flat" role="button" style="margin-bottom:6px;cursor:pointer;" onclick="openDashCall(\'' + _callEsc(id) + '\')">'
      + '<div style="font-weight:700;font-size:14px;">' + _callHtml(_callDashTitle(c)) + (urgent ? ' <span class="call-urgent">URGENT</span>' : '') + '</div>'
      + kindLine
      + (blurb ? '<div style="font-size:12px;color:var(--text3);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + _callHtml(blurb) + '</div>' : '')
    + '</div>';
  }).join('') + (rows.length > 5 ? '<div style="font-size:11px;color:var(--text4);text-align:center;margin-top:4px;">+' + (rows.length - 5) + ' more</div>' : '');
}

function _callById(id) {
  return (state.receptionistCalls || []).find(function(c) {
    return c && (String(c.id) === String(id) || String(c.callSid) === String(id));
  }) || null;
}

function _callSortKey(c) {
  var d = _callToDate(c && c.startedAt) || _callToDate(c && c.createdAt);
  return d ? d.getTime() : 0;
}

function _callbackDayCard(it) {
  var done = !!it.done;
  return '<div class="card-flat" role="button" style="margin-bottom:6px;cursor:pointer;border-left:3px solid var(--rose);' + (done ? 'opacity:.45;' : '') + '" onclick="' + it.onclick + '">'
    + '<div style="font-size:13px;font-weight:700;' + (done ? 'text-decoration:line-through;color:var(--text3);' : '') + '">📞 ' + _callEsc(it.title) + '</div>'
    + (it.sub ? '<div style="font-size:11px;color:var(--text3);margin-top:2px;' + (done ? 'text-decoration:line-through;' : '') + '">' + _callEsc(it.sub) + '</div>' : '')
  + '</div>';
}

function renderReceptionistCalls() {
  if (state.role !== 'manager') return;
  var pillsEl = document.getElementById('calls-filter-pills');
  var listEl = document.getElementById('calls-list');
  if (!listEl) return;
  if (typeof ensureCallsSearchBar === 'function') ensureCallsSearchBar();
  updateCallsNavBadge();

  var all = (state.receptionistCalls || []).slice().sort(function(a, b) {
    return _callSortKey(b) - _callSortKey(a);
  });
  var nNew = all.filter(function(c) { return _callIsOpenQueue(c); }).length;

  if (pillsEl) {
    var pills = [
      { key: 'new', label: 'New', count: nNew },
      { key: 'all', label: 'All', count: all.length }
    ];
    pillsEl.innerHTML = pills.map(function(p) {
      return '<button class="pill' + (_callsFilter === p.key ? ' active' : '') + '" onclick="_callsFilter=\'' + p.key + '\';renderReceptionistCalls()">' + p.label + ' (' + p.count + ')</button>';
    }).join('');
  }

  if (window._callsUnreadable && !all.length) {
    listEl.innerHTML = '<div class="card" style="text-align:center;padding:28px 16px;color:var(--text3);font-size:13px;line-height:1.5;">Calls will show up here after receptionist access is turned on. The rest of the app keeps working.</div>';
    return;
  }

  var filtered = _callsFilter === 'all' ? all : all.filter(function(c) { return _callIsOpenQueue(c); });
  var searchQ = typeof _callsSearchQuery === 'function' ? _callsSearchQuery() : '';
  var searched = typeof _callMatchesSearch === 'function'
    ? filtered.filter(function(c) { return _callMatchesSearch(c, searchQ); })
    : filtered;
  if (typeof updateCallsSearchMeta === 'function') updateCallsSearchMeta(searched.length, filtered.length, _callsFilter);
  if (!searched.length) {
    var searchOn = typeof _callSearchNorm === 'function' ? !!_callSearchNorm(searchQ) : !!String(searchQ || '').trim();
    var emptyMsg = searchOn
      ? ('No calls match “' + _callEsc(String(searchQ).trim()) + '”.')
      : (_callsFilter === 'new' ? 'No new calls' : 'No calls yet');
    listEl.innerHTML = '<div class="card" style="text-align:center;padding:32px;color:' + (searchOn ? 'var(--text2)' : 'var(--text4)') + ';font-size:13px;">' + emptyMsg + '</div>';
    return;
  }

  listEl.innerHTML = searched.map(function(c) {
    var id = String(c.id || c.callSid || '');
    var status = (c.status || 'new') === 'handled' ? 'handled' : 'new';
    var phone = _callPhoneDisplay(c.from);
    var tel = String(c.from || '').trim();
    var cbDigits = _callCallbackDigits(c);
    var when = _callWhenLabel(c.startedAt || c.createdAt);
    var dur = _callDurLabel(c);
    var urgent = _callIsUrgent(c);
    var outbound = _callIsOutbound(c);
    var phoneHtml = (cbDigits && cbDigits !== _callDigits10(tel))
      ? '<a href="tel:' + _callEsc(_callTelHref(cbDigits)) + '" onclick="event.stopPropagation();" style="color:var(--blue);font-weight:700;font-size:14px;text-decoration:none;">Call back ' + _callEsc(_callPhoneDisplay(cbDigits)) + '</a>'
        + (tel ? '<div style="font-size:12px;color:var(--text3);margin-top:2px;">Caller ID ' + _callEsc(phone) + '</div>' : '')
      : (tel
        ? '<a href="tel:' + _callEsc(tel) + '" onclick="event.stopPropagation();" style="color:var(--blue);font-weight:700;font-size:14px;text-decoration:none;">' + _callEsc(phone) + '</a>'
        : '<span style="color:var(--text4);font-size:13px;">No number</span>');
    return '<div class="card" role="button" style="margin-bottom:10px;cursor:pointer;border-left:3px solid ' + (status === 'handled' ? 'var(--green)' : 'var(--rose)') + ';" onclick="openCallDetail(\'' + _callEsc(id) + '\')">'
      + '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">'
        + '<div style="min-width:0;">'
          + '<div style="font-weight:800;font-size:15px;">' + _callHtml(_callName(c)) + (urgent ? ' <span class="call-urgent">URGENT</span>' : '') + '</div>'
          + '<div style="margin-top:4px;">' + phoneHtml + '</div>'
        + '</div>'
        + '<span class="badge badge-' + (status === 'handled' ? 'green' : 'red') + '">' + (status === 'handled' ? 'Handled' : 'New') + '</span>'
      + '</div>'
      + '<div style="font-size:12px;color:var(--text3);margin-top:8px;">' + _callEsc(when) + (when ? ' · ' : '') + (dur === 'In progress' ? '<span style="color:var(--yellow);font-weight:700;">In progress</span>' : _callEsc(dur)) + '</div>'
      + (outbound
          ? '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:6px;">' + _callOutboundMark(c) + '</div>'
          : '<div style="font-size:12px;color:var(--text2);margin-top:4px;">' + _callEsc(_callKindLabel(c.kind)) + '</div>')
    + '</div>';
  }).join('');
}

function openCallDetail(id) {
  if (state.role !== 'manager') return;
  var c = _callById(id);
  window._openCallId = c ? String(c.id || c.callSid) : null;
  var old = document.getElementById('call-sheet'); if (old) old.remove();
  if (!c) return;
  var status = (c.status || 'new') === 'handled' ? 'handled' : 'new';
  var lines = _callTranscript(c);
  var transcriptHtml = lines.length
    ? lines.map(function(line) {
        var role = line && line.role === 'ara' ? 'ara' : 'caller';
        var label = role === 'ara' ? 'Ara' : 'Caller';
        var align = role === 'ara' ? 'flex-end' : 'flex-start';
        var bg = role === 'ara' ? 'rgba(63,185,80,.12)' : 'var(--bg4)';
        return '<div style="display:flex;justify-content:' + align + ';margin-bottom:8px;">'
          + '<div style="max-width:85%;background:' + bg + ';border:1px solid var(--border);border-radius:12px;padding:8px 10px;">'
            + '<div style="font-size:10px;font-weight:800;letter-spacing:.6px;color:var(--text3);margin-bottom:2px;">' + label + '</div>'
            + '<div style="font-size:13px;line-height:1.45;color:var(--text);">' + _callHtml(line && line.text || '') + '</div>'
          + '</div></div>';
      }).join('')
    : '<div style="font-size:13px;color:var(--text4);">' + (_callInProgress(c) ? 'Transcript will show here as the call continues.' : 'No transcript.') + '</div>';

  function block(label, value, raw) {
    if (value == null || value === '') return '';
    return '<div style="margin-bottom:12px;"><div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:.4px;margin-bottom:4px;">' + label + '</div>'
      + '<div style="font-size:14px;line-height:1.5;color:var(--text);">' + (raw ? value : _callHtml(value)) + '</div></div>';
  }

  var when = _callWhenLabel(c.startedAt || c.createdAt);
  var ended = _callToDate(c.endedAt) ? _callWhenLabel(c.endedAt) : '';
  var summary = c.summary ? String(c.summary) : (_callInProgress(c) ? '' : '');
  var summaryBlock = c.summary
    ? block('SUMMARY', c.summary)
    : '<div style="margin-bottom:12px;"><div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:.4px;margin-bottom:4px;">SUMMARY</div>'
      + '<div style="font-size:13px;color:var(--text4);">' + (_callInProgress(c) ? 'Summary will show here when the call finishes.' : 'No summary.') + '</div></div>';
  var outbound = _callIsOutbound(c);
  var callbackBlock = '';
  if (!outbound && (c.kind === 'callback' || c.callbackAt)) {
    var range = _callRangeLabel(c.callbackAt, c.reason);
    callbackBlock = block('CALLBACK TIME', range || 'No time requested.');
  }
  var answersBlock = outbound ? _callAnswersHtml(c) : '';
  var followBlock = outbound ? block('FOLLOW-UP', c.followUp) : '';
  var handledLine = '';
  if (status === 'handled') {
    handledLine = '<div style="font-size:12px;color:var(--text3);margin-bottom:10px;">Handled'
      + (_callWhenLabel(c.handledAt) ? ' · ' + _callEsc(_callWhenLabel(c.handledAt)) : '')
      + (c.handledBy ? ' · ' + _callEsc(c.handledBy) : '')
      + (c.handledReason ? ' · ' + _callEsc(c.handledReason) : '')
      + '</div>';
  }
  var safeId = _callEsc(window._openCallId);

  var sheet = document.createElement('div');
  sheet.id = 'call-sheet';
  sheet.className = 'overlay open';
  sheet.style.zIndex = '12050';
  sheet.innerHTML = '<div class="sheet">'
    + '<div class="sheet-hdr">'
      + '<div class="sheet-title" style="padding-right:8px;">' + _callHtml(_callName(c)) + '</div>'
      + '<button type="button" class="sheet-close" onclick="document.getElementById(\'call-sheet\').remove()" aria-label="Close">✕</button>'
    + '</div>'
    + '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">'
      + '<span class="badge badge-' + (status === 'handled' ? 'green' : 'red') + '">' + (status === 'handled' ? 'Handled' : 'New') + '</span>'
      + (outbound ? _callOutboundMark(c) : '')
      + (_callInProgress(c) ? '<span class="badge badge-yellow">In progress</span>' : '')
      + (_callIsUrgent(c) ? '<span class="call-urgent">URGENT</span>' : '')
    + '</div>'
    + _callPhoneButtonsHtml(c)
    + '<div style="font-size:13px;color:var(--text2);margin-bottom:12px;">'
      + [
          outbound ? '' : _callEsc(_callKindLabel(c.kind)),
          when ? _callEsc(when) : '',
          _callInProgress(c) ? '<span style="color:var(--yellow);font-weight:700;">In progress</span>' : _callEsc(_callDurLabel(c)),
          ended ? ('ended ' + _callEsc(ended)) : ''
        ].filter(Boolean).join(' · ')
      + '</div>'
    + summaryBlock
    + answersBlock
    + followBlock
    + block('REASON', c.reason)
    + callbackBlock
    + (c.kind === 'message' || c.message ? block('MESSAGE', c.message || 'No message text.') : '')
    + handledLine
    + '<div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:.4px;margin-bottom:4px;">NOTE</div>'
    + '<textarea class="inp" id="call-note" rows="3" placeholder="Note for yourself" style="margin-bottom:10px;">' + _callEsc(c.note || '') + '</textarea>'
    + '<div style="display:flex;flex-direction:column;gap:8px;">'
      + (status !== 'handled' ? '<button type="button" class="btn btn-green" onclick="markCallHandled(\'' + safeId + '\')">Mark Handled</button>' : '')
      + '<button type="button" class="btn btn-outline" onclick="saveCallNote(\'' + safeId + '\')">Save note</button>'
      + '<button type="button" class="btn btn-outline" style="color:var(--red);" onclick="deleteReceptionistCall(\'' + safeId + '\')">Delete call</button>'
    + '</div>'
    + ((!outbound || lines.length)
      ? ('<details class="call-transcript" style="margin-top:14px;border-top:1px solid var(--border);">'
        + '<summary style="cursor:pointer;font-size:13px;font-weight:800;padding:12px 0;color:var(--text);">Transcript (' + lines.length + ')</summary>'
        + transcriptHtml
      + '</details>')
      : '')
  + '</div>';
  sheet.addEventListener('click', function(e) { if (e.target === sheet) sheet.remove(); });
  document.body.appendChild(sheet);
}

function _writeCallFields(id, fields) {
  var rec = { id: id };
  Object.keys(fields).forEach(function(k) { rec[k] = fields[k]; });
  try { gsSave('receptionistCalls', rec); } catch (e) { console.warn('call save failed', e); }
}

function saveCallNote(id) {
  if (state.role !== 'manager') return;
  var c = _callById(id);
  if (!c) return;
  var noteEl = document.getElementById('call-note');
  var note = noteEl ? noteEl.value : (c.note || '');
  c.note = note;
  _writeCallFields(c.id || c.callSid, { note: note });
  toast('Note saved');
}

function markCallHandled(id) {
  if (state.role !== 'manager') return;
  var c = _callById(id);
  if (!c) return;
  var noteEl = document.getElementById('call-note');
  var note = noteEl ? noteEl.value : (c.note || '');
  c.note = note;
  if ((c.status || 'new') !== 'handled') {
    c.status = 'handled';
    c.handledAt = new Date().toISOString();
    c.handledBy = window._managerAuthEmail || 'Manager';
  }
  _writeCallFields(c.id || c.callSid, {
    status: 'handled',
    handledAt: c.handledAt,
    handledBy: c.handledBy,
    note: note
  });
  toast('Marked handled');
  openCallDetail(c.id || c.callSid);
  renderReceptionistCalls();
  try { renderDashCalls(); } catch (eDash) {}
  try { if (state.currentTab === 'calendar') renderCalendar(); } catch (e) {}
}

function deleteReceptionistCall(id) {
  if (state.role !== 'manager') return;
  var c = _callById(id);
  if (!c) return;
  var who = _callName(c);
  if (!confirm('Delete this call from ' + who + '? This cannot be undone.')) return;
  var docId = String(c.id || c.callSid || id);
  state.receptionistCalls = (state.receptionistCalls || []).filter(function(x) {
    return String(x.id || x.callSid) !== docId;
  });
  window._openCallId = null;
  var sh = document.getElementById('call-sheet'); if (sh) sh.remove();
  try { gsDelete('receptionistCalls', docId); } catch (e) {}
  save();
  renderReceptionistCalls();
  try { renderDashCalls(); } catch (eDash) {}
  try { if (state.currentTab === 'calendar') renderCalendar(); } catch (e2) {}
  toast('Call deleted');
}

// ═══════════════════════════════════════════════════════════════════════
