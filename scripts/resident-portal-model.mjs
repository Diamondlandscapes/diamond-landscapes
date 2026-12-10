// Aspen Ridge resident requests. Pure helpers shared by the portal, the
// owner screen, and the tests. No Firebase imports.

export var ASPEN_RESIDENT_EMAIL = 'contact+aspen@yourdiamondlawn.com';
export var ASPEN_ONSITE_EMAIL = 'onsite@myaspenridge.com';
export var ASPEN_FROM_EMAIL = 'contact@yourdiamondlawn.com';
export var ASPEN_COMMUNITY = 'Aspen Ridge';

export var REQUEST_TYPES = [
  { id: 'weeds', label: 'Weeds', crew: 'Weeds', kind: 'maintenance' },
  { id: 'trimming', label: 'Trimming / pruning', crew: 'Trimming / pruning', kind: 'maintenance' },
  { id: 'irrigation', label: 'Irrigation', crew: 'Irrigation', kind: 'maintenance' },
  { id: 'plants', label: 'Plants / mulch', crew: 'Plants / mulch', kind: 'maintenance' },
  { id: 'other', label: 'Other', crew: 'Other maintenance', kind: 'maintenance' },
  { id: 'estimate', label: 'Request an estimate', crew: 'Additional work', kind: 'estimate' }
];

export var ADDR_SLOTS = ['1', '2'];
export var HOUR_SLOTS = ['1', '2', '3', '4'];

var TYPE_BY_ID = {};
REQUEST_TYPES.forEach(function(t) { TYPE_BY_ID[t.id] = t; });

export function requestType(id) {
  return TYPE_BY_ID[id] || null;
}

export function pad2(n) {
  n = Number(n);
  return (n < 10 ? '0' : '') + n;
}

export function utcParts(date) {
  var d = date instanceof Date ? date : new Date(date);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hours: d.getUTCHours()
  };
}

export function dayKey(date) {
  var p = utcParts(date);
  return String(p.year) + pad2(p.month) + pad2(p.day);
}

export function hourKey(date) {
  return dayKey(date) + pad2(utcParts(date).hours);
}

export function addrSlotId(date, addressId, slot) {
  return 'a_' + dayKey(date) + '_' + addressId + '_' + slot;
}

export function hourSlotId(date, slot) {
  return 'h_' + hourKey(date) + '_' + slot;
}

export function slotPlans(date, addressId) {
  var plans = [];
  ADDR_SLOTS.forEach(function(addrSlot) {
    HOUR_SLOTS.forEach(function(hourSlot) {
      plans.push({
        addrSlot: addrSlot,
        hourSlot: hourSlot,
        addrSlotId: addrSlotId(date, addressId, addrSlot),
        hourSlotId: hourSlotId(date, hourSlot)
      });
    });
  });
  return plans;
}

export function newRequestId(now) {
  var body = (Number(now || Date.now()).toString(36) + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)).replace(/[^a-z0-9]/g, '');
  return ('ar_' + body).slice(0, 23);
}

export function newWorkOrderId(now) {
  var body = (Number(now || Date.now()).toString(36) + Math.random().toString(36).slice(2)).replace(/[^a-z0-9]/g, '');
  return ('arwo_' + body).slice(0, 27);
}

export function sanitizeAddressId(raw) {
  var s = String(raw || '').replace(/[^A-Za-z0-9_-]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
  if (s.length > 80) s = s.slice(0, 80).replace(/_$/g, '');
  return s;
}

export function hasMoney(text) {
  var s = String(text || '');
  if (/[$€£]/.test(s)) return true;
  if (/\d+\.\d{2}/.test(s)) return true;
  if (/\b(invoice|estimate|quote)\b[^a-z0-9]{0,12}\d/i.test(s)) return true;
  if (/\b\d+\s*(dollars|usd)\b/i.test(s)) return true;
  return false;
}

export function validEmail(email) {
  var s = String(email || '').trim();
  if (!s) return true;
  if (s.length > 120) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

export function validResidentName(name) {
  var s = String(name || '').trim();
  return s.length >= 2 && s.length <= 80 && !hasMoney(s) && /^[A-Za-z0-9][A-Za-z0-9 .'-]*$/.test(s);
}

export function validDescription(text) {
  var s = String(text || '').trim();
  return s.length >= 8 && s.length <= 2000 && !hasMoney(s);
}

// One property holds the community. Villages (Lexington) or a flat
// addresses array (Aspen Ridge) both become one picker list.
export function flattenCommunityAddresses(property) {
  var c = property && property.community;
  if (!c || c.enabled === false) return [];
  var rows = [];
  if (Array.isArray(c.villages) && c.villages.length) {
    c.villages.forEach(function(v) {
      (v.addresses || []).forEach(function(a) { rows.push(a); });
    });
  } else if (Array.isArray(c.addresses)) {
    rows = c.addresses.slice();
  }
  var seen = {};
  var out = [];
  rows.forEach(function(a) {
    if (!a) return;
    var full = String(a.fullAddress || a.label || '').trim();
    if (!full) {
      full = [a.streetNumber, a.street, a.unit ? ('Unit ' + a.unit) : ''].filter(Boolean).join(' ').trim();
    }
    if (!full || hasMoney(full)) return;
    var base = sanitizeAddressId(a.id || a.parcelId || full) || 'addr';
    var id = base;
    var n = 2;
    while (seen[id]) { id = sanitizeAddressId(base + '_' + n); n++; }
    seen[id] = 1;
    var label = String(a.label || full).trim().slice(0, 200);
    if (!label || hasMoney(label)) label = full.slice(0, 200);
    out.push({ addressId: id, fullAddress: full.slice(0, 200), label: label });
  });
  return out;
}

export function findAspenProperty(properties) {
  var list = properties || [];
  var exact = list.filter(function(p) {
    return p && String(p.name || '').trim().toLowerCase() === 'aspen ridge';
  });
  if (exact.length === 1) return exact[0];
  var fuzzy = list.filter(function(p) {
    return p && /aspen\s*ridge/i.test(String(p.name || ''));
  });
  return fuzzy.length === 1 ? fuzzy[0] : (exact[0] || null);
}

export function isoDate(date) {
  var d = date instanceof Date ? date : new Date(date);
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

// Aspen is serviced on Fridays. A request made on Friday is due that day.
export function nextAspenFriday(date) {
  var d = date instanceof Date ? date : new Date(date);
  var local = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  var add = (5 - local.getDay() + 7) % 7;
  local.setDate(local.getDate() + add);
  return isoDate(local);
}

export function crewWorkOrder(request, photoUrls, now) {
  var type = requestType(request.requestType);
  if (!type) throw new Error('Unknown request type');
  var details = String(request.description || '').trim();
  var name = String(request.residentName || '').trim();
  var address = String(request.addressLabel || '').trim();
  if (!validDescription(details) || !validResidentName(name) || !address || hasMoney(address)) {
    throw new Error('Request text is not safe to show the crew');
  }
  var photos = (photoUrls || []).filter(function(u) {
    return typeof u === 'string' && u.indexOf('https://') === 0 && !hasMoney(u);
  }).slice(0, 4);
  var when = now instanceof Date ? now : new Date(now || Date.now());
  return {
    id: newWorkOrderId(when.getTime()),
    type: request.requestType === 'irrigation' ? 'irrigation' : 'landscape',
    community: ASPEN_COMMUNITY,
    date: isoDate(when),
    woNumber: '',
    address: address,
    village: '',
    ownerName: name,
    requestType: type.crew,
    details: details,
    assignedTo: '__team__',
    status: 'open',
    dueDate: nextAspenFriday(when),
    completedOn: '',
    completedPhoto: '',
    completedBy: '',
    residentRequestId: request.id,
    residentPhotos: photos,
    source: 'aspen-resident'
  };
}

export function completionEmail(request) {
  var to = String(request.notifyEmail || '').trim();
  if (!to || !validEmail(to)) return null;
  var type = requestType(request.requestType);
  var label = type ? type.label : 'maintenance';
  var when = request.completedOn || '';
  var photo = (typeof request.completedPhoto === 'string' && request.completedPhoto.indexOf('https://') === 0)
    ? request.completedPhoto : '';
  var lines = [
    'Hello ' + String(request.residentName || '').trim() + ',',
    '',
    'We completed your ' + label + ' request at ' + String(request.addressLabel || '').trim() + (when ? (' on ' + when) : '') + '.',
    '',
    String(request.description || '').trim(),
    ''
  ];
  if (photo) {
    lines.push('Photo of the completed work:');
    lines.push(photo);
    lines.push('');
  }
  lines.push('Thank you,');
  lines.push('Diamond Landscapes');
  lines.push(ASPEN_FROM_EMAIL);
  return {
    from: ASPEN_FROM_EMAIL,
    to: to,
    subject: 'Aspen Ridge request completed — ' + String(request.addressLabel || '').trim(),
    body: lines.join('\n')
  };
}

export function gmailComposeUrl(mail) {
  if (!mail) return '';
  return 'https://mail.google.com/mail/?view=cm&fs=1'
    + '&to=' + encodeURIComponent(mail.to)
    + '&su=' + encodeURIComponent(mail.subject)
    + '&body=' + encodeURIComponent(mail.body);
}

export function photoPath(requestId, index) {
  return 'residentRequests/' + requestId + '/' + index + '.jpg';
}

export function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function displayDate(value) {
  if (!value) return '';
  var d = null;
  if (value instanceof Date) d = value;
  else if (typeof value === 'number') d = new Date(value);
  else if (typeof value === 'string') d = new Date(value);
  else if (typeof value.toDate === 'function') d = value.toDate();
  else if (typeof value.seconds === 'number') d = new Date(value.seconds * 1000);
  if (!d || isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export var LIVE_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBYcBBQ2IFVgL4Oq0Oob54ttzxuntwdY2Q',
  authDomain: 'diamond-landscapes-f676b.firebaseapp.com',
  projectId: 'diamond-landscapes-f676b',
  storageBucket: 'diamond-landscapes-f676b.firebasestorage.app',
  messagingSenderId: '795500111307',
  appId: '1:795500111307:web:39379296ce4d91a509824e'
};

export function useEmulator() {
  if (typeof location === 'undefined') return false;
  try {
    if (/[?&]emulator=1(?:&|$)/.test(location.search || '')) {
      sessionStorage.setItem('dl_emulator', '1');
      return true;
    }
    return sessionStorage.getItem('dl_emulator') === '1';
  } catch (e) {
    return false;
  }
}

export function firebaseWebConfig() {
  if (useEmulator()) {
    return {
      apiKey: 'demo-aspen',
      authDomain: 'localhost',
      projectId: 'demo-aspen',
      storageBucket: 'demo-aspen.appspot.com',
      appId: 'demo-aspen'
    };
  }
  return LIVE_FIREBASE_CONFIG;
}

export function statusLabel(status) {
  if (status === 'pending') return 'Pending';
  if (status === 'approved') return 'Approved';
  if (status === 'declined') return 'Declined';
  if (status === 'completed') return 'Completed';
  return 'Pending';
}

// Pending homeowner requests, including estimates. Approved ones are work orders.
export function pendingResidentCount(rows) {
  var n = 0;
  (rows || []).forEach(function(r) {
    if (r && r.status === 'pending') n += 1;
  });
  return n;
}

// Community names from work orders, plus Aspen Ridge while requests are still pending.
export function workOrderCommunities(names, pendingCount) {
  var list = [];
  (names || []).forEach(function(name) {
    if (name && list.indexOf(name) === -1) list.push(name);
  });
  if (pendingCount > 0 && list.indexOf(ASPEN_COMMUNITY) === -1) list.push(ASPEN_COMMUNITY);
  return list;
}

// Street line shown in the resident picker: "5554 Aspen Ridge Cir".
export function streetLine(fullAddress, label) {
  var full = String(fullAddress || '').trim();
  var comma = full.indexOf(',');
  var line = (comma === -1 ? full : full.slice(0, comma)).trim();
  return line || String(label || '').trim() || full;
}

export function streetName(fullAddress) {
  var line = streetLine(fullAddress, '');
  var name = line.replace(/^\d+[A-Za-z]?\s+/, '').trim();
  return name || line || 'Address';
}

// Every street in the published address file, even when it has no requests.
export function catalogStreets(addresses) {
  var map = {};
  (addresses || []).forEach(function(a) {
    if (!a) return;
    var full = a.fullAddress || '';
    var name = streetName(full);
    if (!name || name === 'Address') return;
    if (!map[name]) map[name] = { label: name, homes: 0, count: 0 };
    map[name].homes += 1;
  });
  return Object.keys(map).map(function(k) { return map[k]; })
    .sort(function(a, b) { return a.label.localeCompare(b.label); });
}

export function streetsWithCounts(addresses, rows) {
  var streets = catalogStreets(addresses);
  var by = {};
  streets.forEach(function(s) { by[s.label] = s; });
  (rows || []).forEach(function(r) {
    if (!r) return;
    var name = streetName(r.addressLabel);
    if (!name || name === 'Address') return;
    if (!by[name]) {
      by[name] = { label: name, homes: 0, count: 0 };
      streets.push(by[name]);
    }
    by[name].count += 1;
  });
  streets.sort(function(a, b) { return a.label.localeCompare(b.label); });
  return streets;
}

export function matchCatalogAddresses(addresses, query) {
  var q = String(query || '').trim().toLowerCase();
  if (q.length < 2) return [];
  return (addresses || []).filter(function(a) {
    if (!a) return false;
    var full = String(a.fullAddress || '');
    var hay = (streetLine(full, a.label) + ' ' + streetName(full) + ' ' + String(a.label || '') + ' ' + full).toLowerCase();
    return hay.indexOf(q) !== -1;
  });
}

export function requestTime(value) {
  if (!value) return 0;
  if (value instanceof Date) return value.getTime();
  if (typeof value.toDate === 'function') {
    var d = value.toDate();
    return d && !isNaN(d.getTime()) ? d.getTime() : 0;
  }
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  var parsed = new Date(value);
  return isNaN(parsed.getTime()) ? 0 : parsed.getTime();
}

function sameMonth(ms, now) {
  if (!ms) return false;
  var a = new Date(ms);
  var b = now instanceof Date ? now : new Date(now || Date.now());
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

function inLastDays(ms, now, days) {
  if (!ms) return false;
  var end = now instanceof Date ? now.getTime() : new Date(now || Date.now()).getTime();
  return ms >= end - days * 86400000 && ms <= end + 86400000;
}

export function managerStatus(row) {
  var status = row && row.status;
  if (status === 'approved') return { key: 'approved', label: 'Approved' };
  if (status === 'completed') return { key: 'completed', label: 'Completed' };
  if (status === 'declined') return { key: 'declined', label: 'Declined' };
  return { key: 'pending', label: 'Pending' };
}

export function requestsByDay(rows, now, days) {
  var span = days || 14;
  var end = now instanceof Date ? new Date(now.getTime()) : new Date(now || Date.now());
  end.setHours(0, 0, 0, 0);
  var out = [];
  for (var i = span - 1; i >= 0; i--) {
    var day = new Date(end.getTime() - i * 86400000);
    var count = 0;
    (rows || []).forEach(function(r) {
      var t = requestTime(r && r.createdAt);
      if (!t) return;
      var rd = new Date(t);
      rd.setHours(0, 0, 0, 0);
      if (rd.getTime() === day.getTime()) count += 1;
    });
    out.push({
      at: day.getTime(),
      label: (day.getMonth() + 1) + '/' + day.getDate(),
      count: count
    });
  }
  return out;
}

export function managerBuckets(rows, now) {
  var open = [];
  var scheduled = [];
  var estimates = [];
  var completed = [];
  var completedMonth = [];
  (rows || []).forEach(function(r) {
    if (!r) return;
    if (r.kind === 'estimate' && r.status === 'pending') estimates.push(r);
    if (r.status === 'pending' && r.kind !== 'estimate') open.push(r);
    if (r.status === 'approved') scheduled.push(r);
    if (r.status === 'completed') {
      completed.push(r);
      var when = requestTime(r.completedAt) || requestTime(r.createdAt);
      if (sameMonth(when, now)) completedMonth.push(r);
    }
  });
  completed.sort(function(a, b) { return requestTime(b.completedAt) - requestTime(a.completedAt); });
  return { open: open, scheduled: scheduled, estimates: estimates, completed: completed, completedMonth: completedMonth };
}

export function countGroups(rows, labelOf) {
  var map = {};
  (rows || []).forEach(function(r) {
    var label = labelOf(r) || 'Other';
    if (!map[label]) map[label] = 0;
    map[label] += 1;
  });
  return Object.keys(map).map(function(label) {
    return { label: label, count: map[label] };
  }).sort(function(a, b) { return b.count - a.count || a.label.localeCompare(b.label); });
}

export function activityFeed(rows) {
  var events = [];
  (rows || []).forEach(function(r) {
    if (!r) return;
    var where = streetLine(r.addressLabel, '');
    var created = requestTime(r.createdAt);
    if (created) events.push({ at: created, id: r.id, kind: 'submitted', where: where, label: 'Request submitted' });
    var decided = requestTime(r.decidedAt);
    if (decided && (r.status === 'approved' || r.status === 'completed')) {
      events.push({ at: decided, id: r.id, kind: 'scheduled', where: where, label: 'Scheduled for the Friday visit' });
    }
    if (decided && r.status === 'declined') {
      events.push({ at: decided, id: r.id, kind: 'declined', where: where, label: 'Declined' });
    }
    if (r.status === 'completed') {
      var done = requestTime(r.completedAt) || decided;
      if (done) events.push({ at: done, id: r.id, kind: 'completed', where: where, label: 'Completed' });
    }
  });
  events.sort(function(a, b) { return b.at - a.at; });
  return events.slice(0, 8);
}

export function filterManagerRows(rows, filter, now) {
  var f = filter || {};
  var q = String(f.q || '').trim().toLowerCase();
  return (rows || []).filter(function(r) {
    if (!r) return false;
    if (f.status === 'pending' && r.status !== 'pending') return false;
    if (f.status === 'open' && !(r.status === 'pending' && r.kind !== 'estimate')) return false;
    if (f.status === 'approved' && r.status !== 'approved') return false;
    if (f.status === 'scheduled' && r.status !== 'approved') return false;
    if (f.status === 'completed' && r.status !== 'completed') return false;
    if (f.status === 'declined' && r.status !== 'declined') return false;
    if (f.status === 'estimates' && !(r.kind === 'estimate' && r.status === 'pending')) return false;
    if (f.status === 'active' && r.status !== 'pending' && r.status !== 'approved') return false;
    if (f.type && f.type !== 'all' && r.requestType !== f.type) return false;
    if (f.street && f.street !== 'all' && streetName(r.addressLabel) !== f.street) return false;
    var created = requestTime(r.createdAt);
    if (f.when === 'month' && !sameMonth(created, now)) return false;
    if (f.when === 'week' && !inLastDays(created, now, 7)) return false;
    if (q) {
      var hay = (streetLine(r.addressLabel, '') + ' ' + streetName(r.addressLabel) + ' ' + (r.residentName || '')).toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  });
}
