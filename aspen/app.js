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
  validEmail, hasMoney, escapeHtml, displayDate, statusLabel, requestType
} from '../scripts/resident-portal-model.mjs';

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

function streetLine(fullAddress, label) {
  var full = String(fullAddress || '').trim();
  var comma = full.indexOf(',');
  var line = (comma === -1 ? full : full.slice(0, comma)).trim();
  return line || String(label || '').trim() || full;
}

async function loadAddresses() {
  var res = await fetch('addresses.json');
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

async function renderManager() {
  view = 'manager';
  shell('<div class="wrap"><div style="padding:24px;color:var(--text3);">Loading Aspen Ridge requests…</div></div>');
  var snap;
  try {
    snap = await getDocs(collection(db, 'residentRequests'));
  } catch (e) {
    shell('<div class="wrap"><div class="card">This login cannot read Aspen requests.</div></div>');
    return;
  }
  var rows = [];
  snap.forEach(function(d) { rows.push(Object.assign({ id: d.id }, d.data())); });
  rows.sort(function(a, b) {
    var am = a.createdAt && a.createdAt.toMillis ? a.createdAt.toMillis() : 0;
    var bm = b.createdAt && b.createdAt.toMillis ? b.createdAt.toMillis() : 0;
    return bm - am;
  });
  window._aspenRows = rows;
  window._aspenFilter = window._aspenFilter || 'open';
  paintManager();
}

function safeText(s) {
  if (hasMoney(s)) return '(removed)';
  return escapeHtml(s || '');
}

async function paintManager() {
  var rows = window._aspenRows || [];
  var filter = window._aspenFilter || 'open';
  var q = (window._aspenQ || '').toLowerCase();
  var shown = rows.filter(function(r) {
    if (filter === 'open' && !(r.status === 'pending' || r.status === 'approved')) return false;
    if (filter === 'completed' && r.status !== 'completed') return false;
    if (filter === 'declined' && r.status !== 'declined') return false;
    var blob = (r.addressLabel || '') + ' ' + (r.residentName || '');
    return !q || blob.toLowerCase().indexOf(q) !== -1;
  });
  var pills = [
    ['open', 'Open'], ['completed', 'Completed'], ['declined', 'Declined'], ['all', 'All']
  ].map(function(p) {
    return '<button class="type-pill' + (filter === p[0] ? ' active' : '') + '" data-f="' + p[0] + '" style="padding:8px;">' + p[1] + '</button>';
  }).join('');
  shell(
    '<div class="wrap">'
    + '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;">'
    + '<div><div style="font-size:12px;color:var(--text3);font-weight:800;">ONSITE</div>'
    + '<div style="font-size:20px;font-weight:800;">Aspen Ridge requests</div></div>'
    + '<button class="btn btn-outline" id="signout" style="width:auto;padding:8px 12px;font-size:13px;">Sign out</button>'
    + '</div>'
    + '<input class="inp" id="q" placeholder="Search by address" value="' + escapeHtml(window._aspenQ || '') + '" style="margin-bottom:10px;"/>'
    + '<div class="type-grid" id="filters" style="margin-bottom:12px;">' + pills + '</div>'
    + '<div id="cards"></div></div>'
  );
  document.getElementById('signout').onclick = function() { signOut(auth).then(function() { renderLogin(); }); };
  document.getElementById('filters').onclick = function(e) {
    var b = e.target.closest('[data-f]');
    if (!b) return;
    window._aspenFilter = b.getAttribute('data-f');
    paintManager();
  };
  document.getElementById('q').oninput = function() {
    window._aspenQ = this.value;
    paintManager();
    var box = document.getElementById('q');
    if (box) { box.focus(); box.setSelectionRange(box.value.length, box.value.length); }
  };
  var html = shown.map(function(r) {
    var type = requestType(r.requestType);
    return '<div class="card" data-id="' + escapeHtml(r.id) + '">'
      + '<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">'
      + '<div style="font-weight:800;">' + safeText(r.addressLabel) + '</div>'
      + '<span class="badge b-' + escapeHtml(r.status || 'pending') + '">' + escapeHtml(statusLabel(r.status)) + '</span></div>'
      + '<div style="font-size:13px;color:var(--text2);margin-top:4px;">' + safeText(r.residentName) + ' · ' + escapeHtml(type ? type.label : '') + '</div>'
      + '<div style="font-size:12px;color:var(--text4);margin-top:4px;">Submitted ' + escapeHtml(displayDate(r.createdAt))
      + (r.status === 'completed' ? ' · Done ' + escapeHtml(displayDate(r.completedAt)) : '') + '</div>'
      + '<div style="font-size:14px;margin-top:8px;line-height:1.45;">' + safeText(r.description) + '</div>'
      + (r.notifyEmail ? '<div style="font-size:12px;color:var(--text3);margin-top:6px;">Completion notice: ' + safeText(r.notifyEmail) + '</div>' : '')
      + '<div class="photos" id="ph-' + escapeHtml(r.id) + '" style="margin-top:8px;"></div>'
      + (r.completedPhoto && String(r.completedPhoto).indexOf('https://') === 0
        ? '<div style="font-size:11px;color:var(--text3);margin-top:8px;">After photo</div><img alt="" src="' + escapeHtml(r.completedPhoto) + '" style="width:100%;border-radius:10px;margin-top:6px;max-height:220px;object-fit:cover;"/>'
        : '')
      + '</div>';
  }).join('');
  document.getElementById('cards').innerHTML = html || '<div class="card" style="text-align:center;color:var(--text4);">No requests in this list.</div>';
  shown.forEach(function(r) {
    (r.photoPaths || []).forEach(function(p) {
      getDownloadURL(ref(storage, p)).then(function(url) {
        var box = document.getElementById('ph-' + r.id);
        if (!box || hasMoney(url)) return;
        var img = document.createElement('img');
        img.src = url;
        img.alt = '';
        box.appendChild(img);
      }).catch(function() {});
    });
  });
}

loadAddresses().catch(function() { addresses = []; });
renderLogin();
