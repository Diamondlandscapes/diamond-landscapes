/* Diamond Landscapes — calls-search
   Classic script, shared globals, no build step. Loaded from index.html.
   Manager Calls screen search. Composes with the New / All pills. */

var _callsSearch = '';

function _callSearchNorm(value) {
  return String(value == null ? '' : value).replace(/\s+/g, ' ').trim().toLowerCase();
}

function _callSearchDigits(value) {
  return String(value == null ? '' : value).replace(/\D+/g, '');
}

function _callSearchPhoneDisplay(e164) {
  if (typeof _callPhoneDisplay === 'function') return _callPhoneDisplay(e164);
  var d = String(e164 || '').trim();
  var m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(d);
  if (m) return '(' + m[1] + ') ' + m[2] + '-' + m[3];
  return d;
}

function _callSearchKindLabel(kind) {
  if (typeof _callKindLabel === 'function') return _callKindLabel(kind);
  if (kind === 'callback') return 'Callback requested';
  if (kind === 'message') return 'Message';
  if (kind === 'no_message') return 'Hung up, no message';
  if (kind === 'outbound') return 'Outbound';
  return 'Call';
}

function _callSearchOutcomeLabel(outcome) {
  if (typeof _callOutcomeLabel === 'function') return _callOutcomeLabel(outcome);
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

function _callSearchPush(parts, value) {
  if (value == null || value === '') return;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    var text = String(value).replace(/\s+/g, ' ').trim();
    if (text) parts.push(text);
    return;
  }
  if (Array.isArray(value)) {
    for (var i = 0; i < value.length; i++) _callSearchPush(parts, value[i]);
    return;
  }
  if (typeof value !== 'object') return;
  if (typeof value === 'object' && typeof value.toDate === 'function') return;
  _callSearchPush(parts, value.text);
  _callSearchPush(parts, value.content);
  _callSearchPush(parts, value.body);
  _callSearchPush(parts, value.question);
  _callSearchPush(parts, value.answer);
  _callSearchPush(parts, value.name);
  _callSearchPush(parts, value.address);
}

function _callSearchHaystack(call) {
  if (!call || typeof call !== 'object') return '';
  var parts = [];
  var fields = [
    'callerName', 'from', 'to', 'reason', 'message', 'summary', 'note',
    'followUp', 'kind', 'status', 'outcome', 'direction', 'handledBy',
    'handledReason', 'propertyName', 'property', 'address', 'propName',
    'community', 'source'
  ];
  for (var i = 0; i < fields.length; i++) _callSearchPush(parts, call[fields[i]]);
  _callSearchPush(parts, _callSearchPhoneDisplay(call.from));
  if (call.to) _callSearchPush(parts, _callSearchPhoneDisplay(call.to));
  _callSearchPush(parts, _callSearchKindLabel(call.kind));
  _callSearchPush(parts, _callSearchOutcomeLabel(call.outcome));
  var status = String(call.status || 'new') === 'handled' ? 'handled' : 'new';
  parts.push(status === 'handled' ? 'Handled' : 'New');
  if (call.endedAt == null || call.endedAt === '') parts.push('In progress');
  if (call.kind === 'outbound' || call.direction === 'outbound') parts.push('Outbound');
  var urgentBlob = [call.reason, call.message, call.summary].join('\n');
  var transcript = call.transcript;
  if (typeof transcript === 'string') {
    var trimmedTranscript = transcript.replace(/\s+/g, ' ').trim();
    if (trimmedTranscript) {
      try {
        var parsedTranscript = JSON.parse(trimmedTranscript);
        if (Array.isArray(parsedTranscript)) transcript = parsedTranscript;
      } catch (eParse) {}
    }
  }
  _callSearchPush(parts, transcript);
  if (Array.isArray(transcript)) {
    transcript.forEach(function(line) {
      urgentBlob += '\n' + (line && (line.text || line.content || line.body) || line || '');
    });
  } else if (typeof transcript === 'string') {
    urgentBlob += '\n' + transcript;
  }
  if (/URGENT/i.test(urgentBlob)) parts.push('URGENT');
  _callSearchPush(parts, call.answers);
  return parts.join(' ').toLowerCase();
}

function _callTokenMatches(hay, call, token) {
  if (!token) return true;
  if (hay.indexOf(token) !== -1) return true;
  var digits = _callSearchDigits(token);
  if (digits.length >= 3) {
    var fromDigits = _callSearchDigits(call && call.from);
    var toDigits = _callSearchDigits(call && call.to);
    if (fromDigits && fromDigits.indexOf(digits) !== -1) return true;
    if (toDigits && toDigits.indexOf(digits) !== -1) return true;
  }
  return false;
}

function _callMatchesSearch(call, query) {
  var q = _callSearchNorm(query);
  if (!q) return true;
  if (!call || typeof call !== 'object') return false;
  var hay = _callSearchHaystack(call);
  if (hay.indexOf(q) !== -1) return true;
  var qDigits = _callSearchDigits(q);
  if (qDigits.length >= 3 && qDigits === _callSearchDigits(q)) {
    if (_callTokenMatches(hay, call, qDigits)) return true;
  } else if (qDigits.length >= 3) {
    var fromDigits = _callSearchDigits(call.from);
    var toDigits = _callSearchDigits(call.to);
    if (fromDigits && fromDigits.indexOf(qDigits) !== -1) return true;
    if (toDigits && toDigits.indexOf(qDigits) !== -1) return true;
  }
  var tokens = q.split(' ').filter(Boolean);
  if (tokens.length < 2) return false;
  return tokens.every(function(token) {
    return _callTokenMatches(hay, call, token);
  });
}

function _callsSearchQuery() {
  if (typeof document !== 'undefined') {
    var el = document.getElementById('calls-search');
    if (el) return String(el.value || '');
  }
  return String(_callsSearch || '');
}

function callsSearchMetaText(shown, inFilter, query, filterKey) {
  if (!_callSearchNorm(query)) return '';
  var scope = filterKey === 'all' ? 'call' : 'new call';
  var plural = inFilter === 1 ? scope : scope + 's';
  if (!shown) return 'No matches in ' + (filterKey === 'all' ? 'calls' : 'new calls');
  if (shown === 1 && inFilter === 1) return '1 ' + scope + ' matches';
  return shown + ' of ' + inFilter + ' ' + plural + ' match';
}

function _ensureCallsSearchStyle() {
  if (typeof document === 'undefined') return;
  if (document.getElementById('calls-search-style')) return;
  var style = document.createElement('style');
  style.id = 'calls-search-style';
  style.textContent = ''
    + '#calls-search-wrap{margin-bottom:10px;}'
    + '#calls-search-field{position:relative;}'
    + '#calls-search{padding-right:44px !important;}'
    + '#calls-search-clear{position:absolute;right:4px;top:50%;transform:translateY(-50%);'
    + 'width:36px;height:36px;border:none;background:transparent;color:var(--text3);'
    + 'font-size:18px;line-height:1;cursor:pointer;display:none;align-items:center;'
    + 'justify-content:center;border-radius:8px;padding:0;}'
    + '#calls-search-clear:active{background:var(--bg4);}'
    + '#calls-search-meta{font-size:12px;color:var(--text2);margin:6px 2px 10px;}'
    + '@media (min-width:768px){#calls-search-clear{right:8px;width:40px;height:40px;}}';
  document.head.appendChild(style);
}

function _syncCallsSearchClear() {
  if (typeof document === 'undefined') return;
  var el = document.getElementById('calls-search');
  var btn = document.getElementById('calls-search-clear');
  if (!btn) return;
  var on = !!(el && String(el.value || '').length);
  btn.style.display = on ? 'flex' : 'none';
}

function _onCallsSearchInput() {
  var el = document.getElementById('calls-search');
  _callsSearch = el ? String(el.value || '') : '';
  _syncCallsSearchClear();
  if (typeof renderReceptionistCalls === 'function') renderReceptionistCalls();
}

function clearCallsSearch() {
  _callsSearch = '';
  if (typeof document !== 'undefined') {
    var el = document.getElementById('calls-search');
    if (el) el.value = '';
  }
  _syncCallsSearchClear();
  if (typeof renderReceptionistCalls === 'function') renderReceptionistCalls();
  if (typeof document !== 'undefined') {
    var again = document.getElementById('calls-search');
    if (again) again.focus();
  }
}

function ensureCallsSearchBar() {
  if (typeof document === 'undefined') return;
  if (typeof state !== 'undefined' && state && state.role && state.role !== 'manager') return;
  var screen = document.getElementById('screen-calls');
  if (!screen) return;
  _ensureCallsSearchStyle();
  var existing = document.getElementById('calls-search');
  if (existing) {
    if (existing.value !== _callsSearch && document.activeElement !== existing) {
      existing.value = _callsSearch;
    }
    _syncCallsSearchClear();
    return;
  }
  var wrap = document.createElement('div');
  wrap.id = 'calls-search-wrap';
  wrap.innerHTML = '<div id="calls-search-field">'
    + '<input class="inp" id="calls-search" type="text" inputmode="search" enterkeyhint="search"'
    + ' autocomplete="off" autocapitalize="off" spellcheck="false"'
    + ' placeholder="🔍  Search calls..." aria-label="Search calls"'
    + ' value="' + String(_callsSearch || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;') + '"/>'
    + '<button type="button" id="calls-search-clear" aria-label="Clear search">✕</button>'
    + '</div>'
    + '<div id="calls-search-meta" style="display:none;"></div>';
  var pills = document.getElementById('calls-filter-pills');
  if (pills && pills.parentNode === screen) screen.insertBefore(wrap, pills);
  else screen.appendChild(wrap);
  var input = document.getElementById('calls-search');
  var clearBtn = document.getElementById('calls-search-clear');
  if (input) {
    input.addEventListener('input', _onCallsSearchInput);
    input.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && input.value) {
        e.preventDefault();
        clearCallsSearch();
      }
    });
  }
  if (clearBtn) clearBtn.addEventListener('click', clearCallsSearch);
  _syncCallsSearchClear();
}

function updateCallsSearchMeta(shown, inFilter, filterKey) {
  if (typeof document === 'undefined') return;
  var metaEl = document.getElementById('calls-search-meta');
  if (!metaEl) return;
  var meta = callsSearchMetaText(shown, inFilter, _callsSearchQuery(), filterKey);
  metaEl.textContent = meta;
  metaEl.style.display = meta ? '' : 'none';
}
