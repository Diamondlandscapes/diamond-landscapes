// Owner controls for Aspen Ridge resident requests. Loaded by index.html.
// Crew phones do not subscribe to these collections.

import {
  ASPEN_RESIDENT_EMAIL, ASPEN_ONSITE_EMAIL, ASPEN_FROM_EMAIL, ASPEN_COMMUNITY,
  REQUEST_TYPES, findAspenProperty, flattenCommunityAddresses, crewWorkOrder,
  completionEmail, gmailComposeUrl, escapeHtml, displayDate, statusLabel,
  requestType, hasMoney, useEmulator, newWorkOrderId, pendingResidentCount
} from './resident-portal-model.mjs?v=20261210wo';

var filter = 'pending';

function sdk() { return window._fbSDK; }
function db() { return window._db; }

function requests() { return state.residentRequests || []; }

window.aspenCommunityName = ASPEN_COMMUNITY;
window.aspenPendingCount = function() { return pendingResidentCount(requests()); };

function ownerRoot() {
  var panel = document.getElementById('wo-community-panel');
  if (panel) {
    var inside = panel.querySelector('[data-aspen-root]');
    if (inside) return inside;
  }
  return document.getElementById('aspen-owner-root');
}

function aspenPanelOpen() {
  return !!(document.getElementById('wo-community-panel') && document.querySelector('#wo-community-panel [data-aspen-root]'));
}

function safe(s) {
  if (hasMoney(s)) return '(removed)';
  return escapeHtml(s || '');
}

window._ensureResidentPortalListener = function() {
  if (state.role !== 'manager' || !window._managerSessionUnlocked) return;
  if (typeof _listenCollection !== 'function') return;
  _listenCollection('residentRequests');
  _listenCollection('residentPortalAddresses');
  loadPortalConfig();
};

async function loadPortalConfig() {
  if (!db() || !sdk() || !window._managerSessionUnlocked) return;
  try {
    var snap = await sdk().getDoc(sdk().doc(db(), 'residentPortal', 'aspen'));
    window._aspenPortalConfig = snap.exists() ? snap.data() : null;
    window._aspenPortalUnreadable = false;
  } catch (e) {
    window._aspenPortalUnreadable = true;
    window._aspenPortalConfig = null;
  }
  if (aspenPanelOpen() || state.currentTab === 'aspenrequests') renderAspenRequests();
}

window.renderAspenDashCard = function() {
  var card = document.getElementById('dash-aspen-card');
  if (!card || state.role !== 'manager') return;
  var pending = requests().filter(function(r) { return r.status === 'pending'; });
  if (!pending.length) { card.style.display = 'none'; return; }
  card.style.display = '';
  var el = document.getElementById('dash-aspen-alerts');
  if (!el) return;
  el.innerHTML = pending.slice(0, 5).map(function(r) {
    var type = requestType(r.requestType);
    return '<div class="card-flat" style="margin-bottom:6px;cursor:pointer;" onclick="switchTab(\'aspenrequests\')">'
      + '<div style="font-weight:700;font-size:13px;">' + safe(r.addressLabel) + '</div>'
      + '<div style="font-size:12px;color:var(--text3);margin-top:2px;">' + escapeHtml(type ? type.label : '') + ' · ' + safe(r.residentName) + '</div>'
      + '</div>';
  }).join('');
};

window.renderAspenRequests = function() {
  var root = ownerRoot();
  if (!root) return;
  if (window._aspenPortalUnreadable) {
    root.innerHTML = '<div class="card" style="color:var(--text2);line-height:1.5;">Aspen Ridge requests are not readable yet. Publish the resident-portal rules, then open Aspen Ridge under Work Orders again. Nothing else in the app is blocked.</div>';
    return;
  }
  var all = requests().slice().sort(function(a, b) {
    return String(b.createdAt && b.createdAt.toMillis ? b.createdAt.toMillis() : b.createdAt || '').localeCompare(String(a.createdAt && a.createdAt.toMillis ? a.createdAt.toMillis() : a.createdAt || ''));
  });
  var config = window._aspenPortalConfig || {};
  var pills = [
    ['pending', 'Needs approval', all.filter(function(r) { return r.status === 'pending' && r.kind !== 'estimate'; }).length],
    ['estimates', 'Estimates', all.filter(function(r) { return r.kind === 'estimate' && r.status === 'pending'; }).length],
    ['email', 'Completion emails', all.filter(needsEmail).length],
    ['all', 'All', all.length],
    ['settings', 'Controls', 0]
  ];
  var html = '';
  if (useEmulator()) {
    html += '<div style="background:#3d2a00;color:#f5c16c;border-radius:10px;padding:8px 10px;font-size:12px;margin-bottom:10px;">Test mode. Emulators only. Nothing here is written to the live project.</div>';
  }
  html += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;">';
  pills.forEach(function(p) {
    html += '<button class="pill' + (filter === p[0] ? ' active' : '') + '" data-aspen-filter="' + p[0] + '">' + p[1] + (p[0] === 'settings' ? '' : ' (' + p[2] + ')') + '</button>';
  });
  html += '</div>';
  if (filter === 'settings') html += settingsHtml(config);
  else html += all.filter(visible).map(cardHtml).join('') || '<div class="card" style="text-align:center;color:var(--text4);padding:28px;">Nothing in this list.</div>';
  root.innerHTML = html;
  root.querySelectorAll('[data-aspen-filter]').forEach(function(btn) {
    btn.onclick = function() { filter = btn.getAttribute('data-aspen-filter'); renderAspenRequests(); };
  });
  root.querySelectorAll('[data-approve]').forEach(function(btn) { btn.onclick = function() { approveAspen(btn.getAttribute('data-approve')); }; });
  root.querySelectorAll('[data-decline]').forEach(function(btn) { btn.onclick = function() { declineAspen(btn.getAttribute('data-decline')); }; });
  root.querySelectorAll('[data-send]').forEach(function(btn) { btn.onclick = function() { sendAspenMail(btn.getAttribute('data-send')); }; });
  var toggle = document.getElementById('aspen-toggle');
  if (toggle) toggle.onclick = toggleAspenForm;
  var publish = document.getElementById('aspen-publish');
  if (publish) publish.onclick = publishAspenAddresses;
  var download = document.getElementById('aspen-download');
  if (download) download.onclick = downloadAddressFile;
  var reset = document.getElementById('aspen-reset');
  if (reset) reset.onclick = sendResidentReset;
  var setPass = document.getElementById('aspen-set-pass');
  if (setPass) setPass.onclick = setResidentPassword;
  loadCardPhotos(all.filter(visible));
};

function visible(r) {
  if (filter === 'pending') return r.status === 'pending' && r.kind !== 'estimate';
  if (filter === 'estimates') return r.kind === 'estimate' && r.status === 'pending';
  if (filter === 'email') return needsEmail(r);
  return true;
}

function needsEmail(r) {
  return r.status === 'completed' && r.notifyEmail && r.notifyStatus !== 'sent';
}

function cardHtml(r) {
  var type = requestType(r.requestType);
  var actions = '';
  if (r.status === 'pending') {
    var verb = r.kind === 'estimate' ? 'Convert to work order' : 'Approve';
    actions = '<div style="display:flex;gap:8px;margin-top:10px;">'
      + '<button class="btn btn-green" data-approve="' + escapeHtml(r.id) + '" style="flex:1;">' + verb + '</button>'
      + '<button class="btn btn-outline" data-decline="' + escapeHtml(r.id) + '" style="flex:1;">Decline</button></div>';
  }
  if (needsEmail(r)) {
    actions += '<button class="btn btn-green" data-send="' + escapeHtml(r.id) + '" style="margin-top:10px;">Open completion email</button>';
  }
  var mail = '';
  if (filter === 'email' && needsEmail(r)) {
    var built = completionEmail(Object.assign({}, r, { completedOn: displayDate(r.completedAt) }));
    if (built) mail = '<pre style="white-space:pre-wrap;font-size:12px;color:var(--text2);background:var(--bg3);padding:10px;border-radius:8px;margin-top:8px;">From: ' + escapeHtml(built.from) + '\nTo: ' + escapeHtml(built.to) + '\nSubject: ' + escapeHtml(built.subject) + '\n\n' + escapeHtml(built.body) + '</pre>';
  }
  return '<div class="card" style="margin-bottom:10px;">'
    + '<div style="display:flex;justify-content:space-between;gap:8px;">'
    + '<div style="font-weight:800;">' + safe(r.addressLabel) + '</div>'
    + '<span class="badge badge-' + (r.status === 'pending' ? 'yellow' : r.status === 'completed' ? 'green' : r.status === 'declined' ? 'red' : 'blue') + '">' + escapeHtml(statusLabel(r.status)) + '</span></div>'
    + '<div style="font-size:12px;color:var(--text3);margin-top:4px;">' + safe(r.residentName) + ' · ' + escapeHtml(type ? type.label : '') + ' · ' + escapeHtml(displayDate(r.createdAt)) + '</div>'
    + '<div style="font-size:14px;margin-top:8px;line-height:1.45;">' + safe(r.description) + '</div>'
    + (r.notifyEmail ? '<div style="font-size:12px;color:var(--text3);margin-top:6px;">Notice: ' + safe(r.notifyEmail) + (r.notifyStatus === 'sent' ? ' · sent' : '') + '</div>' : '')
    + (r.declineReason ? '<div style="font-size:12px;color:var(--text3);margin-top:6px;">Declined: ' + safe(r.declineReason) + '</div>' : '')
    + '<div id="aspen-ph-' + escapeHtml(r.id) + '" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;"></div>'
    + (r.completedPhoto && String(r.completedPhoto).indexOf('https://') === 0 ? '<img alt="" src="' + escapeHtml(r.completedPhoto) + '" style="width:100%;max-height:180px;object-fit:cover;border-radius:8px;margin-top:8px;"/>' : '')
    + mail + actions + '</div>';
}

function settingsHtml(config) {
  var on = !!(config && config.enabled);
  var count = (state.residentPortalAddresses || []).filter(function(a) { return a.active !== false; }).length;
  return '<div class="card">'
    + '<div style="font-weight:800;margin-bottom:6px;">Request form</div>'
    + '<div style="font-size:13px;color:var(--text2);margin-bottom:10px;">The form is ' + (on ? 'on' : 'off') + '. Homeowners can submit only while it is on. Turning it off does not delete requests.</div>'
    + '<button class="btn ' + (on ? 'btn-outline' : 'btn-green') + '" id="aspen-toggle">' + (on ? 'Turn the form off' : 'Turn the form on') + '</button>'
    + '</div>'
    + '<div class="card">'
    + '<div style="font-weight:800;margin-bottom:6px;">Addresses</div>'
    + '<div style="font-size:13px;color:var(--text2);margin-bottom:10px;">' + count + ' addresses are published for the form. Publishing reads the Aspen Ridge property and writes only the street list, not rates or notes.</div>'
    + '<button class="btn btn-green" id="aspen-publish">Publish from the Aspen Ridge property</button>'
    + '<button class="btn btn-outline" id="aspen-download" style="margin-top:8px;">Download addresses.json</button>'
    + '</div>'
    + '<div class="card">'
    + '<div style="font-weight:800;margin-bottom:6px;">Shared resident login</div>'
    + '<div style="font-size:13px;color:var(--text2);line-height:1.5;margin-bottom:10px;">Every homeowner uses <b>' + escapeHtml(ASPEN_RESIDENT_EMAIL) + '</b>. The onsite manager is a different account, <b>' + escapeHtml(ASPEN_ONSITE_EMAIL) + '</b>, and she never sees prices. A reset email goes to the shared inbox, which the office must control.</div>'
    + (useEmulator()
      ? '<input class="inp" id="aspen-new-pass" type="text" placeholder="New shared password" style="margin-bottom:8px;"/>'
        + '<button class="btn btn-green" id="aspen-set-pass">Set password on the emulator</button>'
      : '<button class="btn btn-green" id="aspen-reset">Email a password reset</button>'
        + '<div style="font-size:12px;color:var(--text4);margin-top:8px;">To type a new password yourself, open Firebase Authentication, select that user, and reset the password. A direct change from this page needs a Cloud Function, which is not deployed.</div>')
    + '</div>';
}

var photoGen = 0;
function loadCardPhotos(rows) {
  if (!sdk() || !window._storage) return;
  var gen = ++photoGen;
  rows.forEach(function(r) {
    (r.photoPaths || []).forEach(function(p) {
      sdk().getDownloadURL(sdk().ref(window._storage, p)).then(function(url) {
        if (gen !== photoGen) return;
        var box = document.getElementById('aspen-ph-' + r.id);
        if (!box || hasMoney(url)) return;
        var img = document.createElement('img');
        img.src = url;
        img.alt = '';
        img.style.cssText = 'width:72px;height:72px;object-fit:cover;border-radius:8px;';
        box.appendChild(img);
      }).catch(function() {});
    });
  });
}

function refreshAspenWorkOrders() {
  if (state.role === 'manager' && window._woCommunity === ASPEN_COMMUNITY && document.getElementById('wo-community-panel') && typeof openCommunityWO === 'function') {
    openCommunityWO(ASPEN_COMMUNITY);
    return;
  }
  renderAspenRequests();
  if (state.currentTab === 'workorders' && typeof renderWorkOrders === 'function') renderWorkOrders();
}

async function writePortalConfig(extra) {
  var current = window._aspenPortalConfig || {};
  var prop = findAspenProperty(state.properties || []);
  var enabled = current.enabled !== false;
  var propertyId = current.propertyId || (prop && prop.id) || 'prop_aspen';
  if (extra && typeof extra.enabled === 'boolean') enabled = extra.enabled;
  if (extra && extra.propertyId) propertyId = extra.propertyId;
  await sdk().setDoc(sdk().doc(db(), 'residentPortal', 'aspen'), {
    enabled: enabled,
    propertyId: String(propertyId),
    communityName: 'Aspen Ridge',
    residentEmail: ASPEN_RESIDENT_EMAIL,
    updatedAt: sdk().serverTimestamp()
  });
  await loadPortalConfig();
}

async function toggleAspenForm() {
  var on = !!(window._aspenPortalConfig && window._aspenPortalConfig.enabled);
  try {
    await writePortalConfig({ enabled: !on });
    toast(on ? 'Aspen form turned off' : 'Aspen form turned on');
  } catch (e) {
    toast('Could not update the form. Publish the resident-portal rules first.');
  }
}

async function publishAspenAddresses() {
  var prop = findAspenProperty(state.properties || []);
  if (!prop) { toast('No property named Aspen Ridge'); return; }
  var list = flattenCommunityAddresses(prop);
  if (!list.length) { toast('That property has no unit addresses yet'); return; }
  try {
    await writePortalConfig({
      enabled: window._aspenPortalConfig ? window._aspenPortalConfig.enabled !== false : true,
      propertyId: String(prop.id)
    });
    var keep = {};
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      keep[a.addressId] = 1;
      await sdk().setDoc(sdk().doc(db(), 'residentPortalAddresses', a.addressId), {
        propertyId: String(prop.id),
        addressId: a.addressId,
        fullAddress: a.fullAddress,
        label: a.label,
        active: true
      });
    }
    (state.residentPortalAddresses || []).forEach(function(old) {
      if (old && old.id && !keep[old.id]) sdk().deleteDoc(sdk().doc(db(), 'residentPortalAddresses', old.id)).catch(function() {});
    });
    window._aspenPublished = { propertyId: String(prop.id), addresses: list };
    toast('Published ' + list.length + ' Aspen Ridge addresses');
    renderAspenRequests();
  } catch (e) {
    console.warn(e);
    toast('Publish failed. The address rules may not be live yet.');
  }
}

function downloadAddressFile() {
  var published = window._aspenPublished;
  var rows = published ? published.addresses : (state.residentPortalAddresses || []).map(function(a) {
    return { addressId: a.addressId || a.id, label: a.label, fullAddress: a.fullAddress };
  });
  if (!rows.length) { toast('Publish the address list first'); return; }
  var propId = (published && published.propertyId) || (window._aspenPortalConfig && window._aspenPortalConfig.propertyId) || '';
  var file = {
    propertyId: propId,
    propertyName: 'Aspen Ridge',
    note: 'Published from the Aspen Ridge property. Replace aspen/addresses.json and redeploy the site so the form can offer these addresses.',
    addresses: rows.map(function(a) {
      return { id: a.addressId, label: a.label, fullAddress: a.fullAddress };
    })
  };
  var blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
  var url = URL.createObjectURL(blob);
  var link = document.createElement('a');
  link.href = url;
  link.download = 'addresses.json';
  link.click();
  URL.revokeObjectURL(url);
}

async function approveAspen(id) {
  var req = requests().find(function(r) { return r.id === id; });
  if (!req) return;
  var urls = [];
  for (var i = 0; i < (req.photoPaths || []).length; i++) {
    try { urls.push(await sdk().getDownloadURL(sdk().ref(window._storage, req.photoPaths[i]))); }
    catch (e) {}
  }
  var wo;
  try {
    wo = crewWorkOrder(req, urls, new Date());
  } catch (e) {
    toast('That request has pricing in the text. Decline it.');
    return;
  }
  wo.id = newWorkOrderId();
  state.workOrders = state.workOrders || [];
  state.workOrders.push(wo);
  saveAndSync('workOrders', wo);
  try {
    await sdk().setDoc(sdk().doc(db(), 'residentRequests', id), {
      status: 'approved',
      workOrderId: wo.id,
      decidedAt: sdk().serverTimestamp()
    }, { merge: true });
    req.status = 'approved';
    req.workOrderId = wo.id;
    toast(req.kind === 'estimate' ? 'Estimate converted to a work order' : 'Approved. It is on the General Team for Friday.');
    refreshAspenWorkOrders();
  } catch (e) {
    console.warn('Aspen approve failed', wo && wo.id, e && e.code, e && e.message);
    state.workOrders = state.workOrders.filter(function(w) { return w.id !== wo.id; });
    try { gsDelete('workOrders', wo.id); } catch (err) {}
    toast('Could not approve. The rules may not be published.');
  }
}

async function declineAspen(id) {
  var reason = window.prompt('Reason for declining, optional. Do not include a price.') || '';
  if (hasMoney(reason)) { toast('Take the price out of the reason.'); return; }
  try {
    await sdk().setDoc(sdk().doc(db(), 'residentRequests', id), {
      status: 'declined',
      declineReason: reason.slice(0, 300),
      decidedAt: sdk().serverTimestamp()
    }, { merge: true });
    var declined = requests().find(function(r) { return r.id === id; });
    if (declined) {
      declined.status = 'declined';
      declined.declineReason = reason.slice(0, 300);
    }
    toast('Declined');
    refreshAspenWorkOrders();
  } catch (e) {
    toast('Could not decline that request.');
  }
}

async function sendAspenMail(id) {
  var req = requests().find(function(r) { return r.id === id; });
  if (!req) return;
  var mail = completionEmail(Object.assign({}, req, { completedOn: displayDate(req.completedAt) }));
  if (!mail) { toast('No email address on that request'); return; }
  window.open(gmailComposeUrl(mail), '_blank', 'noopener');
  try {
    await sdk().setDoc(sdk().doc(db(), 'residentRequests', id), {
      notifyStatus: 'sent',
      notifySentAt: sdk().serverTimestamp()
    }, { merge: true });
    req.notifyStatus = 'sent';
    toast('Draft opened. Send it from ' + ASPEN_FROM_EMAIL + '.');
    refreshAspenWorkOrders();
  } catch (e) {
    toast('Draft opened. Marking it sent failed.');
  }
}

async function sendResidentReset() {
  if (!window._fbAuth || !window._fbAuthMod || !window._fbAuthMod.sendPasswordResetEmail) {
    toast('Auth is not ready');
    return;
  }
  try {
    await window._fbAuthMod.sendPasswordResetEmail(window._fbAuth, ASPEN_RESIDENT_EMAIL);
    toast('Reset email sent to the shared inbox');
  } catch (e) {
    toast('Could not send the reset. Create that user in Authentication first.');
  }
}

async function setResidentPassword() {
  var pass = (document.getElementById('aspen-new-pass').value || '').trim();
  if (pass.length < 8) { toast('Use at least 8 characters'); return; }
  try {
    var res = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:update?key=demo-aspen', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
      body: JSON.stringify({ email: ASPEN_RESIDENT_EMAIL, password: pass })
    });
    if (!res.ok) throw new Error(await res.text());
    toast('Shared password updated on the emulator');
  } catch (e) {
    toast('Emulator password update failed');
  }
}

window.markAspenRequestCompleted = function(wo) {
  if (!wo || !wo.residentRequestId || !db() || !sdk()) return;
  var by = String(wo.completedBy || 'Crew').replace(/[$€£]/g, '').slice(0, 80) || 'Crew';
  sdk().setDoc(sdk().doc(db(), 'residentRequests', wo.residentRequestId), {
    status: 'completed',
    completedAt: sdk().serverTimestamp(),
    completedPhoto: '',
    completedBy: by
  }, { merge: true }).catch(function(e) {
    console.warn('Aspen request completion was not saved', e && e.message);
  });
};

window.markAspenRequestPhoto = function(wo, url) {
  if (!wo || !wo.residentRequestId || !url || String(url).indexOf('https://') !== 0) return;
  if (!db() || !sdk()) return;
  sdk().setDoc(sdk().doc(db(), 'residentRequests', wo.residentRequestId), {
    completedPhoto: String(url).slice(0, 2000)
  }, { merge: true }).catch(function(e) {
    console.warn('Aspen after-photo was not saved', e && e.message);
  });
};

window.residentRequestPhotoHtml = function(wo) {
  var urls = (wo && wo.residentPhotos) || [];
  if (!urls.length) return '';
  return '<div style="font-size:11px;font-weight:800;color:var(--text3);letter-spacing:.4px;margin:8px 0 6px;">RESIDENT PHOTOS</div>'
    + urls.filter(function(u) { return typeof u === 'string' && u.indexOf('https://') === 0 && !hasMoney(u); }).map(function(u) {
      return '<img src="' + escapeHtml(u) + '" alt="" style="width:100%;border-radius:8px;max-height:180px;object-fit:cover;margin-bottom:6px;"/>';
    }).join('');
};
