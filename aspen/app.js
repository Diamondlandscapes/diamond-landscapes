import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js';
import {
  getFirestore, connectFirestoreEmulator, doc, getDoc, getDocs, collection,
  writeBatch, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import {
  getStorage, connectStorageEmulator, ref, uploadBytes, getDownloadURL
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js';
import {
  getAuth, connectAuthEmulator, signInWithEmailAndPassword, signOut,
  setPersistence, inMemoryPersistence
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js';
import {
  ASPEN_RESIDENT_EMAIL, ASPEN_ONSITE_EMAIL, REQUEST_TYPES, firebaseWebConfig,
  useEmulator, slotPlans, newRequestId, photoPath, validDescription, validResidentName,
  validEmail, hasMoney, escapeHtml, displayDate, requestType, streetLine, streetName,
  managerBuckets, managerStatus, countGroups, activityFeed, filterManagerRows, requestTime,
  requestsByDay, streetsWithCounts, matchCatalogAddresses
} from '../scripts/resident-portal-model.mjs?v=20261210c';

var emu = useEmulator();
var app = initializeApp(firebaseWebConfig());
var db = getFirestore(app);
var storage = getStorage(app);
var auth = getAuth(app);
if (emu) {
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectStorageEmulator(storage, '127.0.0.1', 9199);
}
setPersistence(auth, inMemoryPersistence).catch(function() {});

var addresses = [];
var portalPropertyId = 'prop_aspen';
var selectedAddress = null;
var selectedType = 'weeds';
var photoBlobs = [];
var draft = { name: '', desc: '', notify: '' };
var view = 'login';

function toast(msg) {
  var t = document.getElementById('toast');
  t.textContent = msg;
  t.style.display = 'block';
  setTimeout(function() { t.style.display = 'none'; }, 2800);
}

function banner() {
  return emu ? '<div class="banner">Test mode. This page is talking to the Firebase emulators, not the live Diamond Landscapes project.</div>' : '';
}

function shell(inner) {
  document.getElementById('app').innerHTML = banner() + inner;
}

function renderLogin(err) {
  view = 'login';
  document.body.classList.remove('is-dash');
  shell(
    '<div class="center-wrap">'
    + '<div style="text-align:center;margin-bottom:28px;">'
    + '<div style="width:64px;height:64px;margin:0 auto 14px;border-radius:18px;background:rgba(63,185,80,.12);border:1px solid rgba(63,185,80,.25);display:flex;align-items:center;justify-content:center;"><i class="ti ti-leaf" style="font-size:32px;color:#3fb950;"></i></div>'
    + '<div style="font-size:22px;font-weight:800;">Aspen Ridge</div>'
    + '<div style="font-size:13px;color:var(--text3);margin-top:6px;">Homeowner request form</div>'
    + '</div>'
    + '<input class="inp" id="email" type="email" autocomplete="username" placeholder="Email" style="margin-bottom:10px;"/>'
    + '<input class="inp" id="pass" type="password" autocomplete="current-password" placeholder="Password" style="margin-bottom:14px;"/>'
    + '<button class="btn btn-green" id="signin">Sign in</button>'
    + '<div class="err" id="login-err">' + escapeHtml(err || '') + '</div>'
    + '<div style="font-size:12px;color:var(--text4);text-align:center;line-height:1.5;">Use the shared Aspen Ridge login. After you sign in you only get this form. You cannot see anyone else\'s request.</div>'
    + '</div>'
  );
  document.getElementById('signin').onclick = doSignIn;
}

async function doSignIn() {
  var email = (document.getElementById('email').value || '').trim();
  var pass = document.getElementById('pass').value || '';
  var btn = document.getElementById('signin');
  btn.disabled = true;
  try {
    var cred = await signInWithEmailAndPassword(auth, email, pass);
    if (!cred.user.emailVerified) {
      renderLogin('This login is not verified yet. Ask the Diamond Landscapes office.');
      await signOut(auth);
      return;
    }
    var who = (cred.user.email || '').toLowerCase();
    if (who === ASPEN_ONSITE_EMAIL) renderManager();
    else if (who === ASPEN_RESIDENT_EMAIL) renderForm();
    else {
      await signOut(auth);
      renderLogin('That account cannot open the Aspen Ridge form.');
    }
  } catch (e) {
    renderLogin('Sign-in failed. Check the email and password.');
  }
}

async function loadAddresses() {
  var res = await fetch('addresses.json?v=20261210c');
  var json = await res.json();
  if (json.propertyId) portalPropertyId = json.propertyId;
  addresses = (json.addresses || []).map(function(a) {
    var full = a.fullAddress || a.label || '';
    return {
      addressId: a.id,
      label: a.label || full,
      fullAddress: full,
      street: streetLine(full, a.label)
    };
  });
}

function renderForm(err) {
  view = 'form';
  document.body.classList.remove('is-dash');
  var addrHtml = '';
  if (selectedAddress) {
    addrHtml = '<button type="button" class="addr on" id="addr-clear">' + escapeHtml(selectedAddress.street) + '</button>';
  }
  shell(
    '<div class="wrap">'
    + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">'
    + '<div><div style="font-size:12px;color:var(--text3);font-weight:800;letter-spacing:.5px;">ASPEN RIDGE</div>'
    + '<div style="font-size:20px;font-weight:800;">New request</div></div>'
    + '<button class="btn btn-outline" id="signout" style="width:auto;padding:8px 12px;font-size:13px;">Sign out</button>'
    + '</div>'
    + '<div class="card">'
    + '<div style="font-size:13px;color:var(--text2);line-height:1.45;">Tell the crew what you need. This form does not show other homeowners\' requests.</div>'
    + '<div class="lbl">Your address</div>'
    + (selectedAddress ? addrHtml : '<input class="inp" id="addr-q" placeholder="Search the Aspen Ridge list"/>'
      + '<div id="addr-list" style="margin-top:8px;max-height:220px;overflow:auto;"></div>')
    + '<div class="lbl">Your name</div>'
    + '<input class="inp" id="name" maxlength="80" autocomplete="name" placeholder="Name" value="' + escapeHtml(draft.name) + '"/>'
    + '<div class="lbl">Request type</div>'
    + '<div class="type-grid" id="types"></div>'
    + '<div class="lbl">What should the crew do?</div>'
    + '<textarea class="inp" id="desc" maxlength="2000" placeholder="Example: weeds along the back fence, by the air conditioner">' + escapeHtml(draft.desc) + '</textarea>'
    + '<div class="lbl">Photos, optional</div>'
    + '<input id="photos" type="file" accept="image/*" multiple style="display:none;"/>'
    + '<button type="button" class="btn btn-outline" id="add-photo">Take or choose photos</button>'
    + '<div class="photos" id="previews" style="margin-top:8px;"></div>'
    + '<div class="lbl">Email when the work is done, optional</div>'
    + '<input class="inp" id="notify" type="email" maxlength="120" placeholder="you@email.com" autocomplete="email" value="' + escapeHtml(draft.notify) + '"/>'
    + '<input class="hp" id="company" tabindex="-1" autocomplete="off"/>'
    + '<div class="err" id="form-err">' + escapeHtml(err || '') + '</div>'
    + '<button class="btn btn-green" id="submit">Submit request</button>'
    + '</div></div>'
  );
  document.getElementById('signout').onclick = function() { signOut(auth).then(function() { renderLogin(); }); };
  document.getElementById('types').innerHTML = REQUEST_TYPES.map(function(t) {
    return '<div class="type-pill' + (t.id === selectedType ? ' active' : '') + '" data-type="' + t.id + '">' + escapeHtml(t.label) + '</div>';
  }).join('');
  document.getElementById('types').onclick = function(e) {
    var pill = e.target.closest('[data-type]');
    if (!pill) return;
    rememberDraft();
    selectedType = pill.getAttribute('data-type');
    renderForm();
  };
  var q = document.getElementById('addr-q');
  if (q) {
    var paint = function() {
      var needle = q.value.trim().toLowerCase();
      var rows = addresses.filter(function(a) {
        if (!needle) return true;
        var hay = (a.street + ' ' + a.label + ' ' + a.fullAddress).toLowerCase();
        return hay.indexOf(needle) !== -1;
      }).slice(0, 30);
      document.getElementById('addr-list').innerHTML = rows.map(function(a) {
        return '<button type="button" class="addr" data-id="' + escapeHtml(a.addressId) + '">' + escapeHtml(a.street) + '</button>';
      }).join('') || '<div style="font-size:13px;color:var(--text4);padding:8px;">No matching Aspen Ridge address.</div>';
    };
    q.oninput = paint;
    paint();
    document.getElementById('addr-list').onclick = function(e) {
      var b = e.target.closest('[data-id]');
      if (!b) return;
      rememberDraft();
      selectedAddress = addresses.find(function(a) { return a.addressId === b.getAttribute('data-id'); }) || null;
      renderForm();
    };
  }
  var clear = document.getElementById('addr-clear');
  if (clear) clear.onclick = function() { selectedAddress = null; renderForm(); };
  document.getElementById('add-photo').onclick = function() { document.getElementById('photos').click(); };
  document.getElementById('photos').onchange = function() {
    var files = Array.prototype.slice.call(this.files || []).slice(0, 4 - photoBlobs.length);
    Promise.all(files.map(compressFile)).then(function(blobs) {
      blobs.forEach(function(b) { if (b && photoBlobs.length < 4) photoBlobs.push(b); });
      paintPreviews();
    });
    this.value = '';
  };
  paintPreviews();
  document.getElementById('submit').onclick = submitForm;
}

function paintPreviews() {
  var el = document.getElementById('previews');
  if (!el) return;
  el.innerHTML = photoBlobs.map(function(b, i) {
    return '<img alt="" src="' + URL.createObjectURL(b) + '" data-i="' + i + '"/>';
  }).join('');
}

function compressFile(file) {
  return new Promise(function(resolve) {
    var reader = new FileReader();
    reader.onerror = function() { resolve(null); };
    reader.onload = function() {
      var img = new Image();
      img.onload = function() {
        var max = 1280;
        var w = img.width, h = img.height;
        if (w > max || h > max) {
          if (w > h) { h = Math.round(h * max / w); w = max; }
          else { w = Math.round(w * max / h); h = max; }
        }
        var canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        canvas.toBlob(function(blob) { resolve(blob && blob.size < 1500000 ? blob : null); }, 'image/jpeg', 0.72);
      };
      img.onerror = function() { resolve(null); };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function rememberDraft() {
  var name = document.getElementById('name');
  var desc = document.getElementById('desc');
  var notify = document.getElementById('notify');
  if (name) draft.name = name.value;
  if (desc) draft.desc = desc.value;
  if (notify) draft.notify = notify.value;
}

function formValues() {
  return {
    name: (document.getElementById('name').value || '').trim(),
    desc: (document.getElementById('desc').value || '').trim(),
    notify: (document.getElementById('notify').value || '').trim(),
    company: (document.getElementById('company').value || '').trim()
  };
}

async function submitForm() {
  var v = formValues();
  var err = document.getElementById('form-err');
  var btn = document.getElementById('submit');
  err.textContent = '';
  if (v.company) { renderThanks(); return; }
  if (!selectedAddress) { err.textContent = 'Choose your address from the Aspen Ridge list.'; return; }
  if (!validResidentName(v.name)) { err.textContent = 'Enter your name, with no prices in it.'; return; }
  if (!validDescription(v.desc)) { err.textContent = 'Describe the work in a sentence. Leave out prices, invoices, and estimate numbers.'; return; }
  if (!validEmail(v.notify) || hasMoney(v.notify)) { err.textContent = 'That email does not look right.'; return; }
  if (hasMoney(selectedAddress.fullAddress)) { err.textContent = 'That address cannot be submitted.'; return; }
  btn.disabled = true;
  btn.textContent = 'Sending…';
  var when = new Date();
  var plans = slotPlans(when, selectedAddress.addressId);
  var type = requestType(selectedType);
  var sentId = '';
  var lastErr = null;
  for (var i = 0; i < plans.length; i++) {
    var id = newRequestId(Date.now() + i);
    var plan = plans[i];
    var paths = photoBlobs.map(function(_, n) { return photoPath(id, n); });
    var batch = writeBatch(db);
    batch.set(doc(db, 'residentRequests', id), {
      propertyId: portalPropertyId,
      addressId: selectedAddress.addressId,
      addressLabel: selectedAddress.fullAddress,
      residentName: v.name,
      requestType: type.id,
      kind: type.kind,
      description: v.desc,
      notifyEmail: v.notify,
      photoPaths: paths,
      photoCount: paths.length,
      status: 'pending',
      createdAt: serverTimestamp(),
      createdBy: auth.currentUser.uid,
      addrSlot: plan.addrSlot,
      hourSlot: plan.hourSlot,
      workOrderId: '',
      decidedAt: null,
      declineReason: '',
      completedAt: null,
      completedPhoto: '',
      completedBy: '',
      notifyStatus: 'none',
      notifySentAt: null
    });
    batch.set(doc(db, 'residentPortalSlots', plan.addrSlotId), { requestId: id, kind: 'addr' });
    batch.set(doc(db, 'residentPortalSlots', plan.hourSlotId), { requestId: id, kind: 'hour' });
    try {
      await batch.commit();
      sentId = id;
      break;
    } catch (e) {
      lastErr = e;
    }
  }
  if (!sentId) {
    btn.disabled = false;
    btn.textContent = 'Submit request';
    var msg = String(lastErr && (lastErr.code || lastErr.message) || '');
    err.textContent = /permission/i.test(msg)
      ? 'The form is turned off, this address is not on the published Aspen list, or the shared login has hit today\'s limit.'
      : 'Could not send that. Check the connection and try again.';
    return;
  }
  for (var n = 0; n < photoBlobs.length; n++) {
    try {
      await uploadBytes(ref(storage, photoPath(sentId, n)), photoBlobs[n], { contentType: 'image/jpeg' });
    } catch (e) {
      toast('Request saved. A photo did not upload.');
    }
  }
  selectedAddress = null;
  photoBlobs = [];
  draft = { name: '', desc: '', notify: '' };
  renderThanks();
}

function renderThanks() {
  view = 'thanks';
  document.body.classList.remove('is-dash');
  shell(
    '<div class="center-wrap" style="text-align:center;">'
    + '<div style="font-size:40px;margin-bottom:8px;">✓</div>'
    + '<div style="font-size:22px;font-weight:800;margin-bottom:8px;">Request sent</div>'
    + '<div style="font-size:14px;color:var(--text2);line-height:1.5;margin-bottom:18px;">Diamond Landscapes will review it. This screen does not list your request or anyone else\'s.</div>'
    + '<button class="btn btn-green" id="another">Send another</button>'
    + '<button class="btn btn-outline" id="signout" style="margin-top:8px;">Sign out</button>'
    + '</div>'
  );
  document.getElementById('another').onclick = function() { renderForm(); };
  document.getElementById('signout').onclick = function() { signOut(auth).then(function() { renderLogin(); }); };
}

function dashState() {
  if (!window._aspenDash) {
    window._aspenDash = { status: 'all', type: 'all', street: 'all', when: 'all', q: '', detail: '' };
  }
  return window._aspenDash;
}

var CHART_COLORS = ['#3fb950', '#58a6ff', '#d29922', '#f85149', '#bc8cff', '#79c0ff'];

function donutSvg(groups) {
  var total = groups.reduce(function(n, g) { return n + g.count; }, 0);
  var r = 46;
  var c = 2 * Math.PI * r;
  var acc = 0;
  var rings = total ? groups.map(function(g, i) {
    var len = (g.count / total) * c;
    var dash = len.toFixed(2) + ' ' + (c - len).toFixed(2);
    var node = '<circle cx="70" cy="70" r="46" fill="none" stroke="' + CHART_COLORS[i % CHART_COLORS.length] + '" stroke-width="14" stroke-linecap="butt" stroke-dasharray="' + dash + '" stroke-dashoffset="' + (-acc).toFixed(2) + '" transform="rotate(-90 70 70)"/>';
    acc += len;
    return node;
  }).join('') : '<circle cx="70" cy="70" r="46" fill="none" stroke="#243041" stroke-width="14"/>';
  return '<svg class="chart-svg" viewBox="0 0 140 140" role="img" aria-label="Requests by type">' + rings
    + '<text x="70" y="66" text-anchor="middle" fill="#e6edf3" font-size="26" font-weight="800">' + total + '</text>'
    + '<text x="70" y="84" text-anchor="middle" fill="#8b9aab" font-size="10" font-weight="700">REQUESTS</text></svg>';
}

function columnSvg(days) {
  var max = days.reduce(function(n, d) { return Math.max(n, d.count); }, 1);
  var w = 320;
  var h = 150;
  var n = days.length || 1;
  var gap = 6;
  var bw = Math.max(4, (w - 8 - gap * (n - 1)) / n);
  var bars = days.map(function(d, i) {
    var bh = d.count ? Math.max(6, (d.count / max) * 110) : 3;
    var x = 4 + i * (bw + gap);
    var y = 124 - bh;
    var fill = d.count ? '#3fb950' : '#1c2836';
    return '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="3" fill="' + fill + '"><title>' + escapeHtml(d.label) + ': ' + d.count + '</title></rect>';
  }).join('');
  return '<svg class="chart-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Requests over time">' + bars
    + '<text x="4" y="144" fill="#6d7c8d" font-size="10">' + escapeHtml(days[0] ? days[0].label : '') + '</text>'
    + '<text x="' + (w - 36) + '" y="144" fill="#6d7c8d" font-size="10">' + escapeHtml(days.length ? days[days.length - 1].label : '') + '</text></svg>';
}

function streetBars(groups) {
  var max = groups.reduce(function(n, g) { return Math.max(n, g.count); }, 1);
  if (!groups.length) return '<div style="color:#6d7c8d;font-size:13px;">No streets in the address list.</div>';
  return groups.map(function(g, i) {
    var width = g.count ? Math.max(8, Math.round(100 * g.count / max)) : 0;
    var homes = g.homes ? ' <span style="color:#6d7c8d;font-weight:600;">' + g.homes + ' homes</span>' : '';
    return '<div style="margin-bottom:10px;"><div style="display:flex;justify-content:space-between;gap:8px;font-size:13px;margin-bottom:4px;"><span>' + safeText(g.label) + homes + '</span><b>' + g.count + '</b></div>'
      + '<div style="height:8px;border-radius:99px;background:#1c2836;overflow:hidden;"><div style="height:8px;width:' + width + '%;border-radius:99px;background:' + CHART_COLORS[i % CHART_COLORS.length] + ';"></div></div></div>';
  }).join('');
}

function homeCard(a) {
  var line = streetLine(a.fullAddress, a.label);
  return '<button type="button" class="req-card" data-home="' + escapeHtml(line) + '">'
    + '<div class="thumb"><i class="ti ti-home"></i></div>'
    + '<div style="min-width:0;flex:1;"><div class="req-addr">' + safeText(line) + '</div>'
    + '<div class="req-meta">No requests</div></div></button>';
}

async function renderManager() {
  view = 'manager';
  shell('<div class="dash"><div style="padding:24px;color:var(--text3);">Loading Aspen Ridge…</div></div>');
  var snap;
  try {
    snap = await getDocs(collection(db, 'residentRequests'));
  } catch (e) {
    shell('<div class="dash"><div class="card">This login cannot read Aspen requests.</div></div>');
    return;
  }
  var rows = [];
  snap.forEach(function(d) { rows.push(Object.assign({ id: d.id }, d.data())); });
  rows.sort(function(a, b) { return requestTime(b.createdAt) - requestTime(a.createdAt); });
  window._aspenRows = rows;
  try { if (!addresses.length) await loadAddresses(); } catch (e) {}
  paintManager();
}

function safeText(s) {
  if (hasMoney(s)) return '(removed)';
  return escapeHtml(s || '');
}

function requestCard(r) {
  var type = requestType(r.requestType);
  var st = managerStatus(r);
  var when = r.status === 'completed'
    ? 'Completed ' + (displayDate(r.completedAt) || '—')
    : (r.status === 'approved' ? 'Approved ' + (displayDate(r.decidedAt) || '') : 'Submitted ' + (displayDate(r.createdAt) || ''));
  return '<button type="button" class="req-card" data-open="' + escapeHtml(r.id) + '">'
    + '<div class="thumb" id="thumb-' + escapeHtml(r.id) + '"><i class="ti ti-photo"></i></div>'
    + '<div style="min-width:0;flex:1;">'
    + '<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">'
    + '<div class="req-addr">' + safeText(streetLine(r.addressLabel, '')) + '</div>'
    + '<span class="badge b-' + escapeHtml(st.key) + '">' + escapeHtml(st.label) + '</span></div>'
    + '<div class="req-meta">' + safeText(r.residentName) + ' · ' + escapeHtml(type ? type.label : '') + '</div>'
    + '<div class="req-meta">' + escapeHtml(when) + '</div>'
    + '</div></button>';
}

function paintManager() {
  document.body.classList.add('is-dash');
  var rows = window._aspenRows || [];
  var ui = dashState();
  var now = new Date();
  var buckets = managerBuckets(rows, now);
  var counts = {
    pending: rows.filter(function(r) { return r.status === 'pending'; }).length,
    approved: rows.filter(function(r) { return r.status === 'approved'; }).length,
    completed: buckets.completedMonth.length,
    declined: rows.filter(function(r) { return r.status === 'declined'; }).length
  };
  var shown = filterManagerRows(rows, ui, now);
  var streets = streetsWithCounts(addresses, rows);
  var types = countGroups(rows, function(r) { return (requestType(r.requestType) || {}).label || 'Other'; });
  var feed = activityFeed(rows);
  var days = requestsByDay(rows, now, 14);
  var legend = types.map(function(g, i) {
    return '<span><i class="swatch" style="background:' + CHART_COLORS[i % CHART_COLORS.length] + '"></i>' + safeText(g.label) + ' ' + g.count + '</span>';
  }).join('');
  var streetOpts = '<option value="all">All streets</option>' + streets.map(function(s) {
    var homes = s.homes ? ' · ' + s.homes + ' homes' : '';
    return '<option value="' + escapeHtml(s.label) + '"' + (ui.street === s.label ? ' selected' : '') + '>' + safeText(s.label + homes) + '</option>';
  }).join('');
  var qtext = String(ui.q || '').trim();
  var seenHome = {};
  shown.forEach(function(r) { seenHome[streetLine(r.addressLabel, '').toLowerCase()] = 1; });
  var lookup = qtext.length >= 2 ? matchCatalogAddresses(addresses, qtext).filter(function(a) {
    return !seenHome[streetLine(a.fullAddress, a.label).toLowerCase()];
  }) : [];
  var lookupShown = lookup.slice(0, 12);
  var emptyCopy = 'No requests match these filters.';
  if (!shown.length && ui.street && ui.street !== 'all') {
    var picked = streets.filter(function(s) { return s.label === ui.street; })[0];
    emptyCopy = 'No requests on ' + ui.street + (picked && picked.homes ? ' · ' + picked.homes + ' homes' : '') + '.';
  }
  var typeOpts = '<option value="all">All types</option>' + REQUEST_TYPES.map(function(t) {
    return '<option value="' + t.id + '"' + (ui.type === t.id ? ' selected' : '') + '>' + escapeHtml(t.label) + '</option>';
  }).join('');
  function chip(id, label) {
    return '<button type="button" class="chip' + (ui.status === id ? ' on' : '') + '" data-chip="' + id + '">' + label + '</button>';
  }
  var tiles = [
    { id: 'pending', cls: 'stat-pending', icon: 'ti-clock', label: 'Pending', n: counts.pending, s: 'Waiting on review' },
    { id: 'approved', cls: 'stat-approved', icon: 'ti-calendar-check', label: 'Approved', n: counts.approved, s: 'On the Friday visit' },
    { id: 'completed', cls: 'stat-completed', icon: 'ti-circle-check', label: 'Completed', n: counts.completed, s: 'This month' },
    { id: 'declined', cls: 'stat-declined', icon: 'ti-circle-x', label: 'Declined', n: counts.declined, s: 'Not scheduled' }
  ];
  shell(
    '<div class="shell">'
    + '<aside class="side">'
    + '<div class="brand"><div class="brand-mark"><i class="ti ti-leaf"></i></div><div><div class="brand-k">Diamond Landscapes</div><div class="brand-n">Aspen Ridge</div></div></div>'
    + '<div class="side-label">Find a home</div>'
    + '<input class="inp" id="q" placeholder="Search address or street" value="' + escapeHtml(ui.q) + '"/>'
    + '<div class="side-label">Type</div><select class="inp" id="f-type">' + typeOpts + '</select>'
    + '<div class="side-label">Street</div><select class="inp" id="f-street">' + streetOpts + '</select>'
    + '<div class="side-label">Submitted</div><select class="inp" id="f-when">'
    + '<option value="all"' + (ui.when === 'all' ? ' selected' : '') + '>Any date</option>'
    + '<option value="week"' + (ui.when === 'week' ? ' selected' : '') + '>Last 7 days</option>'
    + '<option value="month"' + (ui.when === 'month' ? ' selected' : '') + '>This month</option></select>'
    + '<button class="btn btn-outline side-btn" id="signout">Sign out</button>'
    + '</aside>'
    + '<main class="main">'
    + '<div class="main-head"><div><div class="kicker">Onsite manager</div><h1>Community requests</h1>'
    + '<div class="sub">' + rows.length + ' request' + (rows.length === 1 ? '' : 's') + ' · ' + escapeHtml(now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })) + '</div></div></div>'
    + '<div class="stats">' + tiles.map(function(t) {
        return '<button type="button" class="stat ' + t.cls + (ui.status === t.id ? ' on' : '') + '" data-tile="' + t.id + '">'
          + '<div class="stat-top"><div class="stat-k">' + t.label + '</div><div class="stat-icon"><i class="ti ' + t.icon + '"></i></div></div>'
          + '<div class="stat-n">' + t.n + '</div><div class="stat-s">' + t.s + '</div></button>';
      }).join('') + '</div>'
    + '<div class="charts">'
    + '<section class="panel"><h2>Requests by type</h2><div style="display:flex;gap:12px;align-items:center;">' + donutSvg(types) + '<div class="legend">' + (legend || '<span>No requests yet</span>') + '</div></div></section>'
    + '<section class="panel"><h2>Requests by street</h2>' + streetBars(streets) + '</section>'
    + '<section class="panel"><h2>Last 14 days</h2>' + columnSvg(days) + '</section>'
    + '</div>'
    + '<div class="lower">'
    + '<section class="panel"><h2>Recent activity</h2><div class="tl">'
    + (feed.length ? feed.map(function(e) {
        return '<button type="button" class="tl-item" data-open="' + escapeHtml(e.id) + '"><span class="tl-dot tl-' + escapeHtml(e.kind === 'submitted' ? 'pending' : e.kind === 'scheduled' ? 'approved' : e.kind) + '"></span>'
          + '<div class="tl-title">' + escapeHtml(e.label) + '</div><div class="tl-meta">' + safeText(e.where) + ' · ' + escapeHtml(displayDate(e.at)) + '</div></button>';
      }).join('') : '<div style="color:#6d7c8d;font-size:13px;">No activity yet.</div>')
    + '</div></section>'
    + '<section>'
    + '<div class="toolbar">'
    + chip('all', 'All') + chip('pending', 'Pending') + chip('approved', 'Approved') + chip('completed', 'Completed') + chip('declined', 'Declined') + chip('estimates', 'Estimates')
    + '</div>'
    + '<div class="req-grid" id="cards">' + (shown.map(requestCard).join('') || '<div class="panel" style="grid-column:1/-1;color:#6d7c8d;">' + escapeHtml(emptyCopy) + '</div>')
    + lookupShown.map(homeCard).join('')
    + (lookup.length > lookupShown.length ? '<div class="panel" style="grid-column:1/-1;color:#8b9aab;font-size:13px;">Showing ' + lookupShown.length + ' of ' + lookup.length + ' homes. Add a house number to narrow the list.</div>' : '')
    + '</div>'
    + '</section></div></main></div>'
    + detailHtml(rows)
  );
  wireManager();
  fillThumbs(shown);
}

function detailHtml(rows) {
  var ui = dashState();
  if (!ui.detail) return '';
  var r = rows.find(function(x) { return x.id === ui.detail; });
  if (!r) return '';
  var type = requestType(r.requestType);
  var st = managerStatus(r);
  var photo = r.completedPhoto && /^https?:\/\//.test(String(r.completedPhoto)) && !hasMoney(r.completedPhoto)
    ? '<div class="tile-l" style="margin-top:14px;">Completion photo</div><img alt="Completed work" src="' + escapeHtml(r.completedPhoto) + '" style="width:100%;border-radius:12px;max-height:280px;object-fit:cover;margin-top:8px;"/>'
    : '';
  var report = r.status === 'completed'
    ? '<div class="card" style="margin-top:12px;"><div class="tile-l">Completion report</div>'
      + '<div style="font-size:14px;margin-top:8px;">Completed ' + escapeHtml(displayDate(r.completedAt) || '—')
      + (r.completedBy ? ' · ' + safeText(r.completedBy) : '') + '</div>'
      + '<div style="font-size:14px;color:var(--text2);margin-top:8px;line-height:1.45;">' + safeText(r.description) + '</div></div>'
    : '';
  return '<div class="drawer-back" id="detail-back"></div><aside class="drawer" id="detail-sheet">'
    + '<button type="button" class="btn btn-outline" id="detail-close" style="width:auto;padding:8px 12px;font-size:13px;margin-bottom:16px;">Close</button>'
    + '<div class="kicker">' + escapeHtml(type ? type.label : 'Request') + '</div>'
    + '<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;margin-top:6px;">'
    + '<div style="font-size:24px;font-weight:800;letter-spacing:-.4px;">' + safeText(streetLine(r.addressLabel, '')) + '</div>'
    + '<span class="badge b-' + escapeHtml(st.key) + '">' + escapeHtml(st.label) + '</span></div>'
    + '<div style="font-size:13px;color:#8b9aab;margin-top:4px;">' + safeText(streetName(r.addressLabel)) + '</div>'
    + '<div style="font-size:15px;margin-top:14px;font-weight:700;">' + safeText(r.residentName) + '</div>'
    + '<div style="font-size:12px;color:#8b9aab;margin-top:6px;">Submitted ' + escapeHtml(displayDate(r.createdAt) || '—')
    + (r.decidedAt && (r.status === 'approved' || r.status === 'completed') ? ' · Approved ' + escapeHtml(displayDate(r.decidedAt)) : '')
    + (r.status === 'declined' && r.decidedAt ? ' · Declined ' + escapeHtml(displayDate(r.decidedAt)) : '')
    + (r.status === 'completed' ? ' · Completed ' + escapeHtml(displayDate(r.completedAt) || '—') : '')
    + '</div>'
    + '<div style="font-size:15px;line-height:1.55;margin-top:14px;">' + safeText(r.description) + '</div>'
    + (r.declineReason ? '<div style="font-size:13px;color:#e3b341;margin-top:8px;">' + safeText(r.declineReason) + '</div>' : '')
    + (r.notifyEmail ? '<div style="font-size:12px;color:#8b9aab;margin-top:8px;">Completion notice: ' + safeText(r.notifyEmail) + '</div>' : '')
    + '<div class="side-label">Resident photos</div><div class="photos" id="detail-photos"></div>'
    + photo
    + report
    + '</aside>';
}

function wireManager() {
  var ui = dashState();
  document.getElementById('signout').onclick = function() { signOut(auth).then(function() { renderLogin(); }); };
  document.querySelectorAll('[data-tile]').forEach(function(btn) {
    btn.onclick = function() {
      var id = btn.getAttribute('data-tile');
      ui.status = ui.status === id ? 'all' : id;
      ui.detail = '';
      paintManager();
    };
  });
  document.querySelectorAll('[data-chip]').forEach(function(btn) {
    btn.onclick = function() {
      ui.status = btn.getAttribute('data-chip');
      ui.detail = '';
      paintManager();
    };
  });
  document.querySelectorAll('[data-open]').forEach(function(btn) {
    btn.onclick = function() {
      ui.detail = btn.getAttribute('data-open');
      paintManager();
    };
  });
  document.querySelectorAll('[data-home]').forEach(function(btn) {
    btn.onclick = function() {
      ui.q = btn.getAttribute('data-home') || '';
      ui.detail = '';
      paintManager();
    };
  });
  var q = document.getElementById('q');
  if (q) {
    q.oninput = function() {
      ui.q = q.value;
      var pos = q.selectionStart;
      paintManager();
      var box = document.getElementById('q');
      if (box) { box.focus(); try { box.setSelectionRange(pos, pos); } catch (e) {} }
    };
  }
  function bind(id, key) {
    var el = document.getElementById(id);
    if (!el) return;
    el.onchange = function() { ui[key] = el.value; ui.detail = ''; paintManager(); };
  }
  bind('f-status', 'status');
  bind('f-type', 'type');
  bind('f-street', 'street');
  bind('f-when', 'when');
  var back = document.getElementById('detail-back');
  if (back) {
    back.onclick = function(e) { if (e.target === back) { ui.detail = ''; paintManager(); } };
  }
  var close = document.getElementById('detail-close');
  if (close) close.onclick = function() { ui.detail = ''; paintManager(); };
  if (ui.detail) loadDetailPhotos();
}

function fillThumbs(rows) {
  (rows || []).forEach(function(r) {
    var el = document.getElementById('thumb-' + r.id);
    if (!el) return;
    var direct = r.completedPhoto && /^https?:\/\//.test(String(r.completedPhoto)) && !hasMoney(r.completedPhoto) ? r.completedPhoto : '';
    var path = (r.photoPaths || [])[0];
    function paint(url) {
      if (!url || hasMoney(url) || !document.getElementById('thumb-' + r.id)) return;
      var node = document.getElementById('thumb-' + r.id);
      node.style.backgroundImage = 'url(' + JSON.stringify(url) + ')';
      node.innerHTML = '';
    }
    if (path) getDownloadURL(ref(storage, path)).then(paint).catch(function() { if (direct) paint(direct); });
    else if (direct) paint(direct);
  });
}

function loadDetailPhotos() {
  var ui = dashState();
  var r = (window._aspenRows || []).find(function(x) { return x.id === ui.detail; });
  var box = document.getElementById('detail-photos');
  if (!r || !box || box.dataset.loaded === '1') return;
  box.dataset.loaded = '1';
  (r.photoPaths || []).forEach(function(p) {
    getDownloadURL(ref(storage, p)).then(function(url) {
      if (!document.getElementById('detail-photos') || hasMoney(url)) return;
      var img = document.createElement('img');
      img.src = url;
      img.alt = 'Resident photo';
      document.getElementById('detail-photos').appendChild(img);
    }).catch(function() {});
  });
}

loadAddresses().catch(function() { addresses = []; });
renderLogin();
