/* Diamond Landscapes — communities-ui
   Classic script, shared globals, no build step. Loaded from index.html. */
// MULTI-UNIT COMMUNITIES (Lexington Club, and later HOAs)
// ═══════════════════════════════════════════════════════════════════════
// One customer property holds the whole community. Villages and unit
// addresses live on that property as property.community — they are NOT
// extra properties, so they never appear in the customer list, route
// builder, property map, or customer portal.
//
// property.community = {
//   enabled: true,
//   importedAt, source,
//   villages: [{ name, sort, addresses: [{ id, streetNumber, unit, street,
//     fullAddress, parcelId, label }] }]
// }
// A pest visit or wet check stores villagesChecked: ["Village 1", ...]
// on the existing treatments / wetChecks document. Flagged issues reuse
// the current issue shape (note in desc, photo) and add village, unitId,
// address, and label. Every other address in a checked village is
// serviced. No new Firestore collection, so pay-rate and crewPrivate
// rules are unchanged.
// Keep buildCommunityFromCsvText in sync with scripts/community-model.mjs.

function isListedCustomer(p) {
  // Unit rows are never their own customers. A future mistake that stored
  // one (communityUnit or parentPropId) stays out of customer and route lists.
  return !!p && !p.communityUnit && !p.parentPropId;
}

function _cuProp(propId) {
  return (state.properties || []).find(function(p) { return p.id === propId; }) || null;
}

function _cuCommunity(prop) {
  var c = prop && prop.community;
  if (!c || c.enabled === false || !Array.isArray(c.villages) || !c.villages.length) return null;
  return c;
}

function _cuCounts(prop) {
  var c = _cuCommunity(prop);
  if (!c) return { villages: 0, addresses: 0 };
  var addresses = 0;
  c.villages.forEach(function(v) { addresses += (v.addresses || []).length; });
  return { villages: c.villages.length, addresses: addresses };
}

function _cuAddresses(prop, villageName) {
  var c = _cuCommunity(prop);
  if (!c) return [];
  var v = c.villages.find(function(x) { return x.name === villageName; });
  return v && Array.isArray(v.addresses) ? v.addresses : [];
}

function _cuAddressById(prop, unitId) {
  var c = _cuCommunity(prop);
  if (!c || !unitId) return null;
  for (var i = 0; i < c.villages.length; i++) {
    var list = c.villages[i].addresses || [];
    for (var j = 0; j < list.length; j++) if (list[j].id === unitId) return list[j];
  }
  return null;
}

function _cuReportVillages(prop, record) {
  var c = _cuCommunity(prop);
  if (!c || !record) return [];
  var names = (record.villagesChecked || []).slice();
  (record.issues || []).forEach(function(iss) {
    if (iss && iss.village && names.indexOf(iss.village) < 0) names.push(iss.village);
  });
  return c.villages.filter(function(v) { return names.indexOf(v.name) >= 0; });
}

function _cuIssuesForUnit(record, unitId) {
  return (record && record.issues || []).filter(function(iss) { return iss && iss.unitId === unitId; });
}

function cuEnsureVillage(rec, villageName) {
  if (!rec || !villageName) return;
  rec.villagesChecked = rec.villagesChecked || [];
  if (rec.villagesChecked.indexOf(villageName) < 0) rec.villagesChecked.push(villageName);
}

function cuParseCsvLine(line) {
  var result = [];
  var cur = '';
  var inQ = false;
  for (var i = 0; i < line.length; i++) {
    var ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
      else inQ = !inQ;
    } else if (ch === ',' && !inQ) { result.push(cur.trim()); cur = ''; }
    else cur += ch;
  }
  result.push(cur.trim());
  return result;
}

function buildCommunityFromCsvText(text) {
  var raw = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  var lines = raw.split('\n').filter(function(l) { return l.trim(); });
  if (lines.length < 2) return { enabled: true, source: '', villages: [], skipped: 0 };
  var headers = cuParseCsvLine(lines[0]).map(function(h) {
    return String(h || '').trim().toLowerCase().replace(/[\s\-]+/g, '_');
  });
  var rows = [];
  for (var i = 1; i < lines.length; i++) {
    var cols = cuParseCsvLine(lines[i]);
    if (!cols.some(function(c) { return String(c || '').trim(); })) continue;
    var row = {};
    headers.forEach(function(h, idx) { row[h] = String(cols[idx] == null ? '' : cols[idx]).trim(); });
    rows.push(row);
  }
  var byVillage = {};
  var order = [];
  var seen = {};
  var skipped = 0;
  rows.forEach(function(r) {
    var village = String(r.village || '').trim();
    if (!village) { skipped++; return; }
    var streetNumber = String(r.street_number || '').trim();
    var unit = String(r.unit || '').trim();
    var street = String(r.street || '').trim();
    var full = String(r.full_address || '').trim();
    var parcel = String(r.parcel_id || '').trim();
    var id = parcel || [village, streetNumber, unit, street].join('|');
    if (seen[id]) { skipped++; return; }
    seen[id] = 1;
    if (!byVillage[village]) { byVillage[village] = []; order.push(village); }
    var label = (streetNumber + (unit ? ' Unit ' + unit : '')).trim();
    byVillage[village].push({
      id: id,
      streetNumber: streetNumber,
      unit: unit,
      street: street,
      fullAddress: full || [streetNumber, street, unit ? 'Unit ' + unit : ''].filter(Boolean).join(' '),
      parcelId: parcel,
      label: label || full || id
    });
  });
  var source = '';
  rows.some(function(r) { if (r.source) { source = String(r.source).slice(0, 300); return true; } return false; });
  function sortKey(name) { var n = parseInt(String(name).replace(/\D/g, ''), 10); return isNaN(n) ? 9999 : n; }
  var villages = order.map(function(name) {
    var addresses = byVillage[name].slice().sort(function(a, b) {
      var dn = (parseInt(a.streetNumber, 10) || 0) - (parseInt(b.streetNumber, 10) || 0);
      if (dn) return dn;
      var street = String(a.street || '').localeCompare(String(b.street || ''));
      if (street) return street;
      return String(a.unit || '').localeCompare(String(b.unit || ''));
    });
    return { name: name, sort: sortKey(name), addresses: addresses };
  }).sort(function(a, b) { return a.sort - b.sort || a.name.localeCompare(b.name); });
  return { enabled: true, source: source, villages: villages, skipped: skipped, importedAt: new Date().toISOString() };
}

function renderCommunityCard(propId) {
  var prop = _cuProp(propId);
  if (!prop) return '';
  var c = _cuCommunity(prop);
  var manager = state.role === 'manager';
  if (!c) {
    if (!manager) return '';
    return '<div class="card" id="cu-card-' + propId + '" style="margin-bottom:12px;">'
      + '<div class="sec-title">Villages &amp; unit addresses</div>'
      + '<div style="font-size:13px;color:var(--text2);line-height:1.45;margin-bottom:10px;">For an HOA or other multi-unit community, import every unit here. They stay under this property (village, then address) and are not added as customers or route stops.</div>'
      + '<button class="btn btn-outline" style="width:100%;min-height:44px;" onclick="openCommunityImport(\'' + propId + '\')">Import village CSV</button>'
      + '</div>';
  }
  var counts = _cuCounts(prop);
  return '<div class="card" id="cu-card-' + propId + '" style="margin-bottom:12px;">'
    + '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:8px;">'
      + '<div class="sec-title" style="margin-bottom:0;">Villages &amp; units</div>'
      + (manager ? '<button class="btn-sm" onclick="openCommunityImport(\'' + propId + '\')" style="background:rgba(96,165,250,.15);color:var(--blue);border:1px solid rgba(96,165,250,.3);flex-shrink:0;">Replace CSV</button>' : '')
    + '</div>'
    + '<div style="font-size:13px;font-weight:700;margin-bottom:4px;">' + counts.villages + ' villages · ' + counts.addresses + ' addresses</div>'
    + '<div style="font-size:12px;color:var(--text3);line-height:1.4;margin-bottom:10px;">Part of this property only. They do not show up as separate customers or route stops. Pest and wet checks run village by village.</div>'
    + '<div id="cu-browse-' + propId + '">' + cuBrowseHtml(propId) + '</div>'
    + '</div>';
}

function cuBrowseHtml(propId) {
  var prop = _cuProp(propId);
  var c = _cuCommunity(prop);
  if (!c) return '';
  var open = window._cuBrowse || '';
  return c.villages.map(function(v, index) {
    var key = propId + ':' + index;
    var isOpen = open === key;
    var n = (v.addresses || []).length;
    var rows = '';
    if (isOpen) {
      rows = '<div style="padding:0 4px 8px 8px;">'
        + '<input class="inp" placeholder="Filter addresses" oninput="cuFilterAddr(this)" style="margin:6px 0;"/>'
        + (v.addresses || []).map(function(a) {
            return '<div data-cu-addr="' + _pcEsc((a.label || '') + ' ' + (a.fullAddress || '') + ' ' + (a.street || '')) + '" style="padding:8px 0;border-bottom:1px solid var(--border);">'
              + '<div style="font-size:14px;font-weight:700;">' + _pcEsc(a.label || a.fullAddress) + '</div>'
              + '<div style="font-size:12px;color:var(--text3);margin-top:2px;">' + _pcEsc(a.fullAddress || a.street || '') + '</div>'
            + '</div>';
          }).join('')
        + '</div>';
    }
    return '<div data-cu-village="1" style="border:1px solid var(--border);border-radius:10px;margin-bottom:6px;background:' + (isOpen ? 'var(--bg3)' : 'transparent') + ';">'
      + '<button type="button" onclick="cuBrowseToggle(\'' + propId + '\',' + index + ')" style="width:100%;text-align:left;background:none;border:none;color:var(--text);padding:12px;min-height:48px;display:flex;justify-content:space-between;align-items:center;gap:8px;cursor:pointer;">'
        + '<span style="font-size:15px;font-weight:700;">' + (isOpen ? '▾' : '▸') + ' ' + _pcEsc(v.name) + '</span>'
        + '<span style="font-size:12px;color:var(--text3);flex-shrink:0;">' + n + ' address' + (n === 1 ? '' : 'es') + '</span>'
      + '</button>'
      + rows
    + '</div>';
  }).join('');
}

function cuBrowseToggle(propId, index) {
  var key = propId + ':' + index;
  window._cuBrowse = window._cuBrowse === key ? '' : key;
  var host = document.getElementById('cu-browse-' + propId);
  if (host) host.innerHTML = cuBrowseHtml(propId);
  else openPropDetail(propId);
}

function cuFilterAddr(input) {
  var q = String(input.value || '').toLowerCase();
  var box = input.closest('[data-cu-village]');
  if (!box) return;
  box.querySelectorAll('[data-cu-addr]').forEach(function(row) {
    var t = String(row.getAttribute('data-cu-addr') || '').toLowerCase();
    row.style.display = !q || t.indexOf(q) >= 0 ? '' : 'none';
  });
}

function openCommunityImport(propId) {
  if (state.role !== 'manager') { toast('Manager access only'); return; }
  var prop = _cuProp(propId);
  if (!prop) return;
  var old = document.getElementById('cu-import-sheet'); if (old) old.remove();
  window._cuImportDraft = null;
  var sheet = document.createElement('div');
  sheet.id = 'cu-import-sheet';
  sheet.className = 'overlay open';
  sheet.style.zIndex = '360';
  sheet.innerHTML = '<div class="sheet">'
    + '<div class="sheet-title">Import unit addresses</div>'
    + '<div style="font-size:13px;color:var(--text2);line-height:1.45;margin:-6px 0 12px;">These rows are saved under <b>' + _pcEsc(prop.name) + '</b>, grouped by village. They are not created as customers and they are not added to routes.</div>'
    + '<div style="font-size:12px;color:var(--text3);margin-bottom:10px;">CSV columns: village, street_number, unit, street, full_address, parcel_id, source.</div>'
    + '<input class="inp" id="cu-import-file" type="file" accept=".csv,text/csv" style="margin-bottom:10px;"/>'
    + '<div id="cu-import-preview" style="font-size:13px;color:var(--text2);margin-bottom:10px;"></div>'
    + '<button class="btn btn-green" id="cu-import-save" disabled onclick="commitCommunityImport(\'' + propId + '\')" style="min-height:48px;">Save under this property</button>'
    + '<button class="btn btn-outline" style="margin-top:8px;min-height:44px;" onclick="document.getElementById(\'cu-import-sheet\').remove()">Cancel</button>'
    + '</div>';
  document.body.appendChild(sheet);
  document.getElementById('cu-import-file').onchange = function() {
    var file = this.files && this.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function() {
      var built = buildCommunityFromCsvText(String(reader.result || ''));
      window._cuImportDraft = built;
      var addresses = 0;
      (built.villages || []).forEach(function(v) { addresses += (v.addresses || []).length; });
      var preview = document.getElementById('cu-import-preview');
      var btn = document.getElementById('cu-import-save');
      if (!built.villages.length) {
        if (preview) preview.textContent = 'No village rows found. Check the column headers.';
        if (btn) btn.disabled = true;
        return;
      }
      if (preview) {
        preview.innerHTML = '<b>' + built.villages.length + ' villages · ' + addresses + ' addresses</b>'
          + (built.skipped ? '<div style="color:var(--text3);margin-top:4px;">' + built.skipped + ' row' + (built.skipped === 1 ? '' : 's') + ' skipped (blank or duplicate).</div>' : '')
          + '<div style="margin-top:6px;color:var(--text3);">' + built.villages.map(function(v) {
              return _pcEsc(v.name) + ' (' + v.addresses.length + ')';
            }).join(' · ') + '</div>';
      }
      if (btn) btn.disabled = false;
    };
    reader.readAsText(file);
  };
}

function commitCommunityImport(propId) {
  if (state.role !== 'manager') { toast('Manager access only'); return; }
  var prop = _cuProp(propId);
  var built = window._cuImportDraft;
  if (!prop || !built || !(built.villages || []).length) { toast('Choose a CSV first'); return; }
  var addresses = 0;
  built.villages.forEach(function(v) { addresses += (v.addresses || []).length; });
  var bytes = JSON.stringify(built).length;
  if (bytes > 700000) { toast('That list is too large to store on one property'); return; }
  if (!confirm('Save ' + addresses + ' addresses in ' + built.villages.length + ' villages under ' + prop.name + '?\n\nThey will not be added as customers or route stops.')) return;
  built.importedAt = new Date().toISOString();
  delete built.skipped;
  prop.community = built;
  saveAndSync('properties', prop);
  window._cuImportDraft = null;
  var sh = document.getElementById('cu-import-sheet'); if (sh) sh.remove();
  openPropDetail(propId);
  renderProperties();
  toast('Saved ' + built.villages.length + ' villages under ' + prop.name);
}

function communityFieldButtons(propId) {
  var prop = _cuProp(propId);
  var c = _cuCommunity(prop);
  if (!c) return '';
  var counts = _cuCounts(prop);
  var wcActive = (state.wetChecks || []).some(function(w) { return w.propId === propId && w.status === 'inprogress'; });
  var txActive = (state.treatments || []).some(function(t) { return t.propId === propId && t.status === 'inprogress'; });
  return '<div style="background:var(--bg3);border:1px solid var(--border2);border-radius:12px;padding:12px;margin-bottom:10px;">'
    + '<div style="font-size:13px;font-weight:800;margin-bottom:2px;">🏘️ ' + _pcEsc(prop.name) + '</div>'
    + '<div style="font-size:12px;color:var(--text3);margin-bottom:10px;">' + counts.villages + ' villages · ' + counts.addresses + ' addresses. Check a village, then flag any unit that has a problem.</div>'
    + '<div style="display:flex;gap:8px;">'
      + '<button type="button" onclick="event.stopPropagation();wcStart(\'' + propId + '\')" style="flex:1;min-height:48px;border-radius:10px;border:1px solid rgba(45,212,191,.4);background:rgba(45,212,191,.15);color:var(--teal);font-weight:800;font-size:14px;cursor:pointer;">' + (wcActive ? 'Resume wet check' : 'Wet check') + '</button>'
      + '<button type="button" onclick="event.stopPropagation();txStart(\'' + propId + '\')" style="flex:1;min-height:48px;border-radius:10px;border:1px solid rgba(192,132,252,.45);background:rgba(192,132,252,.15);color:var(--purple);font-weight:800;font-size:14px;cursor:pointer;">' + (txActive ? 'Resume pest check' : 'Pest check') + '</button>'
    + '</div></div>';
}

function communityCheckHtml(kind, id, prop, rec) {
  var c = _cuCommunity(prop);
  if (!c || !rec || !Array.isArray(rec.villagesChecked)) return '';
  var checked = rec.villagesChecked || [];
  var chips = c.villages.map(function(v, index) {
    var on = checked.indexOf(v.name) >= 0;
    var n = (v.addresses || []).length;
    return '<button type="button" onclick="cuToggleVillage(\'' + kind + '\',\'' + id + '\',' + index + ')" style="min-height:44px;padding:8px 12px;border-radius:10px;font-size:14px;font-weight:700;cursor:pointer;text-align:left;'
      + 'background:' + (on ? 'rgba(63,185,80,.18)' : 'var(--bg4)') + ';'
      + 'color:' + (on ? 'var(--green)' : 'var(--text2)') + ';'
      + 'border:1px solid ' + (on ? 'var(--green)' : 'var(--border2)') + ';">'
      + _pcEsc(v.name) + ' · ' + n + '</button>';
  }).join('');
  var openPrefix = kind + ':' + id + ':';
  if (window._cuOpenKey && window._cuOpenKey.indexOf(openPrefix) !== 0) window._cuOpenKey = null;
  if (checked.length === 1 && window._cuOpenKey == null) window._cuOpenKey = openPrefix + checked[0];
  var sections = c.villages.filter(function(v) { return checked.indexOf(v.name) >= 0; }).map(function(v) {
    var index = c.villages.indexOf(v);
    var key = openPrefix + v.name;
    var isOpen = window._cuOpenKey === key;
    var flagged = 0;
    (v.addresses || []).forEach(function(a) { if (_cuIssuesForUnit(rec, a.id).length) flagged++; });
    var body = '';
    if (isOpen) {
      body = '<div style="padding:0 10px 10px;">'
        + '<input class="inp" placeholder="Filter this village" oninput="cuFilterAddr(this)" style="margin-bottom:8px;"/>'
        + (v.addresses || []).map(function(a) {
            var hits = _cuIssuesForUnit(rec, a.id);
            var note = hits.length ? (hits[0].desc || hits[0].type || 'Flagged') : '';
            return '<div data-cu-addr="' + _pcEsc((a.label || '') + ' ' + (a.fullAddress || '')) + '" style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--border);min-height:52px;">'
              + '<div style="flex:1;min-width:0;">'
                + '<div style="font-size:15px;font-weight:700;">' + _pcEsc(a.label) + '</div>'
                + '<div style="font-size:12px;color:' + (hits.length ? 'var(--red)' : 'var(--text3)') + ';margin-top:2px;">' + (hits.length ? ('⚑ ' + _pcEsc(note)) : 'Will be marked serviced') + '</div>'
              + '</div>'
              + '<button type="button" onclick="cuFlagAddress(\'' + kind + '\',\'' + id + '\',' + index + ',\'' + _pcEsc(a.id) + '\')" style="flex-shrink:0;min-height:44px;padding:8px 12px;border-radius:8px;font-weight:800;font-size:13px;cursor:pointer;border:1px solid ' + (hits.length ? 'rgba(248,81,73,.45)' : 'var(--border2)') + ';background:' + (hits.length ? 'rgba(248,81,73,.15)' : 'var(--bg4)') + ';color:' + (hits.length ? 'var(--red)' : 'var(--text)') + ';">' + (hits.length ? 'Edit' : 'Flag') + '</button>'
            + '</div>';
          }).join('')
        + '</div>';
    }
    return '<div data-cu-village="1" style="border:1px solid var(--border);border-radius:10px;margin-top:8px;background:var(--bg3);">'
      + '<button type="button" onclick="cuToggleOpen(\'' + kind + '\',\'' + id + '\',' + index + ')" style="width:100%;text-align:left;background:none;border:none;color:var(--text);padding:12px;min-height:48px;display:flex;justify-content:space-between;gap:8px;cursor:pointer;">'
        + '<span style="font-size:14px;font-weight:800;">' + (isOpen ? '▾' : '▸') + ' ' + _pcEsc(v.name) + '</span>'
        + '<span style="font-size:12px;color:var(--text3);">' + (v.addresses || []).length + (flagged ? ' · ' + flagged + ' flagged' : '') + '</span>'
      + '</button>'
      + body
    + '</div>';
  }).join('');
  return '<div class="card" style="margin-bottom:12px;">'
    + '<div class="sec-title">Villages on this check</div>'
    + '<div style="font-size:12px;color:var(--text3);line-height:1.4;margin-bottom:8px;">Tap a village to include it. Every address in that village is marked serviced unless you flag an issue (note and photo).</div>'
    + '<div style="display:flex;flex-wrap:wrap;gap:6px;">' + chips + '</div>'
    + sections
    + '</div>';
}

function cuToggleVillage(kind, id, index) {
  var rec = kind === 'wc' ? _wcFind(id) : _txFind(id);
  if (!rec) return;
  if (kind === 'tx') txReadForm(id); else wcCaptureFields(id);
  var prop = _cuProp(rec.propId);
  var c = _cuCommunity(prop);
  if (!c || !c.villages[index]) return;
  var name = c.villages[index].name;
  var key = kind + ':' + id + ':' + name;
  rec.villagesChecked = rec.villagesChecked || [];
  var at = rec.villagesChecked.indexOf(name);
  if (at >= 0) {
    rec.villagesChecked.splice(at, 1);
    if (window._cuOpenKey === key) window._cuOpenKey = '';
  } else {
    rec.villagesChecked.push(name);
    window._cuOpenKey = key;
  }
  saveAndSync(kind === 'wc' ? 'wetChecks' : 'treatments', rec);
  if (kind === 'wc') wcRenderForm(id); else txRenderForm(id);
}

function cuToggleOpen(kind, id, index) {
  var rec = kind === 'wc' ? _wcFind(id) : _txFind(id);
  if (!rec) return;
  if (kind === 'tx') txReadForm(id); else wcCaptureFields(id);
  var prop = _cuProp(rec.propId);
  var c = _cuCommunity(prop);
  if (!c || !c.villages[index]) return;
  var key = kind + ':' + id + ':' + c.villages[index].name;
  window._cuOpenKey = window._cuOpenKey === key ? '' : key;
  if (kind === 'wc') wcRenderForm(id); else txRenderForm(id);
}

function cuFlagAddress(kind, id, villageIndex, unitId) {
  var rec = kind === 'wc' ? _wcFind(id) : _txFind(id);
  if (!rec) return;
  var prop = _cuProp(rec.propId);
  var c = _cuCommunity(prop);
  var village = c && c.villages[villageIndex] ? c.villages[villageIndex].name : '';
  var existing = (rec.issues || []).filter(function(iss) { return iss.unitId === unitId; })[0];
  var preset = { village: village, unitId: unitId };
  if (kind === 'wc') wcIssueSheet(id, existing ? existing.id : null, preset);
  else txIssueSheet(id, existing ? existing.id : null, preset);
}

function wcCaptureFields(id) {
  var wc = _wcFind(id); if (!wc) return;
  var z = document.getElementById('wc-zones');
  var n = document.getElementById('wc-notes');
  if (z) wc.zonesChecked = z.value;
  if (n) wc.notes = n.value;
}

function cuIssueFieldsHtml(prefix, prop, iss, preset) {
  var c = _cuCommunity(prop);
  if (!c) return '';
  var village = (preset && preset.village) || (iss && iss.village) || (c.villages[0] && c.villages[0].name) || '';
  var unitId = (preset && preset.unitId) || (iss && iss.unitId) || '';
  var vOpts = c.villages.map(function(v) {
    return '<option value="' + _pcEsc(v.name) + '"' + (v.name === village ? ' selected' : '') + '>' + _pcEsc(v.name) + ' (' + (v.addresses || []).length + ')</option>';
  }).join('');
  var addrs = _cuAddresses(prop, village);
  if (unitId && !addrs.some(function(a) { return a.id === unitId; })) unitId = '';
  var aOpts = (unitId ? '' : '<option value="">Select an address</option>') + addrs.map(function(a) {
    return '<option value="' + _pcEsc(a.id) + '"' + (a.id === unitId ? ' selected' : '') + '>' + _pcEsc(a.label) + '</option>';
  }).join('');
  return '<div><div style="font-size:11px;color:var(--text3);font-weight:700;margin-bottom:4px;">VILLAGE</div>'
    + '<select class="inp" id="' + prefix + '-village" onchange="cuIssueVillageChange(\'' + prefix + '\',\'' + prop.id + '\')">' + vOpts + '</select></div>'
    + '<div><div style="font-size:11px;color:var(--text3);font-weight:700;margin-bottom:4px;">ADDRESS</div>'
    + '<select class="inp" id="' + prefix + '-unit">' + aOpts + '</select></div>';
}

function cuIssueVillageChange(prefix, propId) {
  var prop = _cuProp(propId);
  var vEl = document.getElementById(prefix + '-village');
  var sel = document.getElementById(prefix + '-unit');
  if (!vEl || !sel || !prop) return;
  var addrs = _cuAddresses(prop, vEl.value);
  sel.innerHTML = addrs.map(function(a) {
    return '<option value="' + _pcEsc(a.id) + '">' + _pcEsc(a.label) + '</option>';
  }).join('');
}

function cuReadIssuePlace(prefix, prop) {
  var vEl = document.getElementById(prefix + '-village');
  var uEl = document.getElementById(prefix + '-unit');
  if (!vEl || !uEl) return null;
  var addr = _cuAddressById(prop, uEl.value);
  return {
    village: vEl.value,
    unitId: uEl.value,
    address: addr ? addr.fullAddress : '',
    label: addr ? (addr.label || '') : ''
  };
}

function cuApplyIssuePlace(iss, prefix, prop, rec) {
  var place = cuReadIssuePlace(prefix, prop);
  // A blank address means this is a normal zone/area note, not a unit flag.
  if (!place || !place.unitId) return;
  iss.village = place.village;
  iss.unitId = place.unitId;
  iss.address = place.address;
  iss.label = place.label;
  cuEnsureVillage(rec, place.village);
}

function cuIssueHeading(iss) {
  if (!iss) return '';
  if (iss.village || iss.label || iss.address) {
    return (iss.village ? iss.village : '') + ((iss.label || iss.address) ? ((iss.village ? ' — ' : '') + (iss.label || iss.address)) : '');
  }
  return '';
}

function communityReportOn(prop, record) {
  if (!_cuCommunity(prop) || !record) return false;
  if ((record.villagesChecked || []).length) return true;
  return (record.issues || []).some(function(i) { return i && (i.unitId || i.village); });
}

function communityReportHtml(prop, record, photoFn) {
  if (!communityReportOn(prop, record)) return '';
  var villages = _cuReportVillages(prop, record);
  var issues = (record.issues || []).filter(function(i) { return i && (i.unitId || i.village); });
  var green = '#2f7d32';
  var top = '';
  if (issues.length) {
    top = '<div style="background:#fff5f5;border:2px solid #f85149;border-radius:10px;padding:12px;margin:0 0 16px;">'
      + '<div style="font-size:16px;font-weight:800;color:#b42318;margin-bottom:8px;">Flagged issues (' + issues.length + ')</div>'
      + issues.map(function(i, n) {
          var ph = photoFn ? photoFn(i) : '';
          return '<div style="background:#fff;border:1px solid #f3c0bd;border-radius:8px;padding:10px;margin-bottom:8px;page-break-inside:avoid;">'
            + '<div style="display:flex;gap:10px;">'
              + '<div style="flex:1;">'
                + '<div style="font-size:14px;font-weight:800;">' + (n + 1) + '. ' + _pcEsc(cuIssueHeading(i) || 'Issue') + '</div>'
                + (i.address ? '<div style="font-size:12px;color:#555;margin-top:2px;">' + _pcEsc(i.address) + '</div>' : '')
                + (i.type ? '<div style="font-size:12px;font-weight:700;color:#b45309;margin-top:4px;">' + _pcEsc(i.type) + (i.action ? ' · ' + _pcEsc(i.action) : '') + '</div>' : '')
                + (i.desc ? '<div style="font-size:13px;margin-top:4px;">' + _pcEsc(i.desc) + '</div>' : '')
              + '</div>'
              + (ph ? '<img src="' + ph + '" style="width:96px;height:96px;object-fit:cover;border-radius:6px;"/>' : '')
            + '</div></div>';
        }).join('')
      + '</div>';
  } else {
    top = '<div style="background:#f3f7f3;border:1px solid #d6e4d6;border-radius:10px;padding:12px;margin:0 0 16px;font-size:13px;color:#1a1a1a;">No issues flagged. Every address in the villages below was serviced.</div>';
  }
  var body = '<div style="font-size:16px;font-weight:800;margin:4px 0 8px;">Villages checked</div>';
  if (!villages.length) {
    body += '<div style="font-size:13px;color:#555;margin-bottom:14px;">No village was selected on this visit.</div>';
  }
  villages.forEach(function(v) {
    var addrs = v.addresses || [];
    body += '<div style="font-size:14px;font-weight:800;margin:12px 0 4px;">' + _pcEsc(v.name) + ' · ' + addrs.length + ' address' + (addrs.length === 1 ? '' : 'es') + '</div>';
    body += addrs.map(function(a) {
      var hit = _cuIssuesForUnit(record, a.id).length > 0;
      return '<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;padding:5px 0;border-bottom:1px solid #eee;font-size:12px;page-break-inside:avoid;">'
        + '<div style="min-width:0;"><div style="font-weight:700;">' + _pcEsc(a.label) + '</div>'
          + '<div style="color:#666;">' + _pcEsc(a.fullAddress || '') + '</div></div>'
        + '<div style="flex-shrink:0;font-weight:800;color:' + (hit ? '#b42318' : green) + ';">' + (hit ? 'Issue' : 'Serviced') + '</div>'
      + '</div>';
    }).join('');
  });
  return top + body;
}

function communityReportText(prop, record) {
  if (!communityReportOn(prop, record)) return [];
  var lines = [];
  var issues = (record.issues || []).filter(function(i) { return i && (i.unitId || i.village); });
  if (issues.length) {
    lines.push('FLAGGED ISSUES:');
    issues.forEach(function(i, n) {
      lines.push((n + 1) + '. ' + (cuIssueHeading(i) || 'Issue') + (i.address ? ' — ' + i.address : '') + (i.desc ? ': ' + i.desc : '') + (i.type ? ' (' + i.type + (i.action ? ', ' + i.action : '') + ')' : ''));
    });
  } else lines.push('No issues flagged.');
  lines.push('');
  lines.push('Villages checked:');
  _cuReportVillages(prop, record).forEach(function(v) {
    var flagged = (v.addresses || []).filter(function(a) { return _cuIssuesForUnit(record, a.id).length; }).length;
    lines.push(v.name + ': ' + (v.addresses || []).length + ' addresses serviced' + (flagged ? ' (' + flagged + ' flagged — see above)' : ''));
  });
  lines.push('Every address is listed on the PDF report.');
  return lines;
}

// Local-only fixture (?fixture=calls on localhost). Fake Ara calls for preview.
// Never starts Firebase, so it cannot write production or publish a version.
// Times stay inside the server's callback window (Mon–Fri 8am–4pm,
// Sat 8am–2pm ET, no Sunday). The screen does not advertise those hours.
function _fixtureCallIso(daysBack, hour, minute) {
  var probe = new Date(Date.now() - daysBack * 86400000);
  var wd = probe.toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'short' });
  if (wd === 'Sun') probe = new Date(probe.getTime() - 86400000);
  wd = probe.toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'short' });
  var h = hour, m = minute;
  if (h < 8) { h = 8; m = 30; }
  if (wd === 'Sat' && h >= 14) { h = 13; m = 15; }
  if (wd !== 'Sat' && h >= 16) { h = 15; m = 0; }
  return estWallTimeISO(probe.toISOString(), h, m);
}
function _fixtureNextWeekdayAt(hour, minute) {
  for (var i = 0; i < 8; i++) {
    var probe = new Date(Date.now() + i * 86400000);
    var wd = probe.toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'short' });
    if (wd === 'Sat' || wd === 'Sun') continue;
    var iso = estWallTimeISO(probe.toISOString(), hour, minute);
    if (new Date(iso).getTime() > Date.now() + 60000) return iso;
  }
  return _fixtureCallIso(0, hour, minute);
}
function _fixturePlusSec(iso, sec) {
  return new Date(new Date(iso).getTime() + sec * 1000).toISOString();
}
function startCallsFixture() {
  if (window._dlFixtureName !== 'calls') return;
  var inStart = _fixtureCallIso(0, 13, 50);
  var cbToday = _fixtureCallIso(0, 10, 0);
  var cbHandled = _fixtureCallIso(0, 13, 15);
  var msgStart = _fixtureCallIso(1, 11, 15);
  var hungStart = _fixtureCallIso(0, 8, 5);
  var nextCb = _fixtureNextWeekdayAt(10, 0);
  var outStart = new Date(Date.now() - 8 * 60000).toISOString();
  var dayParts = _callLocalParts(cbToday);
  var day = dayParts ? dayParts.date : _pcToday();
  state.properties = [
    { id: 'fix-example-prop', name: 'Example Property', address: '100 Example Lane, Delray Beach, FL', phone: '555-0100', services: ['Trim Shrubs'] }
  ];
  state.crew = [{ id: 'fix-crew', name: 'Alex Example', role: 'Crew Lead', phone: '555-0199' }];
  state.routes = [{
    id: 'fix-route', name: 'Example route', date: day,
    day: new Date(day + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long' }),
    crewId: 'fix-crew', status: 'Scheduled',
    stops: [{ propId: 'fix-example-prop', completed: false, completedServices: [] }]
  }];
  state.propEvents = [{
    id: 'fix-ev', propId: 'fix-example-prop', title: 'Mulch', type: 'mulch',
    date: day, time: '09:00', status: 'scheduled', notes: 'Example event',
    customerVisible: false, remindDays: -1, repeatMonths: 0
  }];
  state.flags = [];
  state.wetChecks = [];
  state.treatments = [];
  state.workOrders = [];
  state.receptionistCalls = [
    {
      id: 'CA_example_outbound', callSid: 'CA_example_outbound',
      from: '+15555550177', callerName: 'Harbor Example HOA',
      startedAt: outStart, endedAt: _fixturePlusSec(outStart, 42), durationSec: 42,
      kind: 'outbound', direction: 'outbound', outcome: 'voicemail',
      callbackAt: nextCb,
      reason: null, message: null,
      summary: 'Ara called Harbor Example HOA and left a voicemail about the irrigation timer.',
      answers: [
        { question: 'Who is the property manager?', answer: 'No one picked up.' },
        'Gate code was not confirmed.'
      ],
      followUp: 'Try again Tuesday morning.',
      transcript: [],
      status: 'new', source: 'ara', createdAt: outStart
    },
    {
      id: 'CA_example_inprogress', callSid: 'CA_example_inprogress',
      from: '+15555550101', callerName: 'Sam Example',
      startedAt: inStart, endedAt: null, durationSec: null,
      kind: 'callback', callbackAt: nextCb,
      reason: 'URGENT — hedge blocking the driveway at 100 Example Lane. Spanish speaker. Alternate callback (555) 555-0199. Callback window ends 12:00 PM.',
      message: null, summary: null,
      transcript: [
        { role: 'ara', text: 'Diamond Landscapes, this is Ara. How can I help?' },
        { role: 'caller', text: 'This is Sam Example. The hedge is blocking the driveway at 100 Example Lane. It is URGENT.' },
        { role: 'ara', text: 'I can request a callback. I cannot book an onsite visit.' },
        { role: 'caller', text: 'Please call me back. I also speak Spanish.' }
      ],
      status: 'new', source: 'ara', createdAt: inStart
    },
    {
      id: 'CA_example_callback', callSid: 'CA_example_callback',
      from: '+15555550102', callerName: 'Riley Example',
      startedAt: cbToday, endedAt: _fixturePlusSec(cbToday, 95), durationSec: 95,
      kind: 'callback', callbackAt: cbToday,
      reason: 'Wants a return call about the front walk at 200 Example Blvd. Callback window ends 12:00 PM.',
      message: null,
      summary: 'Riley Example asked for a callback about the front walk. No visit was booked.',
      transcript: [
        { role: 'ara', text: 'Diamond Landscapes, this is Ara.' },
        { role: 'caller', text: 'Hi, it is Riley Example. Can someone call me about the front walk?' },
        { role: 'ara', text: 'I requested a callback. I did not schedule a visit.' }
      ],
      status: 'new', source: 'ara', createdAt: cbToday
    },
    {
      id: 'CA_example_message', callSid: 'CA_example_message',
      from: '+15555550103', callerName: 'Jordan Example',
      startedAt: msgStart, endedAt: _fixturePlusSec(msgStart, 78), durationSec: 78,
      kind: 'message', callbackAt: null,
      reason: null,
      message: 'Gate code is 0000 at 200 Example Blvd. Please use the side path next visit.',
      summary: 'Caller left a gate-code message for the next visit. No callback was requested.',
      transcript: [
        { role: 'ara', text: 'Diamond Landscapes, this is Ara. I can take a message.' },
        { role: 'caller', text: 'Please tell the crew the gate code is 0000 and to use the side path.' }
      ],
      status: 'new', source: 'ara', createdAt: msgStart
    },
    {
      id: 'CA_example_vendor', callSid: 'CA_example_vendor',
      from: '+15555550188', callerName: 'Kim Example',
      startedAt: msgStart, endedAt: _fixturePlusSec(msgStart, 64), durationSec: 64,
      kind: 'message', callbackAt: null,
      reason: null,
      message: 'Vendor from Example Supply calling about opening an account. Call back at 555-010-8899.',
      summary: 'Kim Example from Example Supply called. She wants to discuss setting up a vendor account. Best callback number is 555-010-8899. Normal urgency.',
      transcript: [
        { role: 'ara', text: 'Diamond Landscapes, this is Ara. I can take a message.' },
        { role: 'caller', text: 'Please call me back at 555-010-8899 about a vendor account.' }
      ],
      status: 'new', source: 'ara', createdAt: msgStart
    },
    {
      id: 'CA_example_hungup', callSid: 'CA_example_hungup',
      from: '+15555550104', callerName: null,
      startedAt: hungStart, endedAt: _fixturePlusSec(hungStart, 6), durationSec: 6,
      kind: 'no_message', callbackAt: null,
      reason: null, message: null, summary: 'Caller hung up before leaving a message.',
      transcript: [
        { role: 'ara', text: 'Diamond Landscapes, this is Ara. How can I help?' }
      ],
      status: 'new', source: 'ara', createdAt: hungStart
    },
    {
      id: 'CA_example_blank_message', callSid: 'CA_example_blank_message',
      from: '+15555550106', callerName: 'Blank Example',
      startedAt: hungStart, endedAt: _fixturePlusSec(hungStart, 12), durationSec: 12,
      kind: 'message', callbackAt: null,
      reason: null, message: '   ', summary: null,
      transcript: [
        { role: 'ara', text: 'I can take a message.' }
      ],
      status: 'new', source: 'ara', createdAt: hungStart
    },
    {
      id: 'CA_example_handled', callSid: 'CA_example_handled',
      from: '+15555550105', callerName: 'Pat Example',
      startedAt: cbHandled, endedAt: _fixturePlusSec(cbHandled, 64), durationSec: 64,
      kind: 'callback', callbackAt: cbHandled,
      reason: 'Question about last month\'s invoice for Example Property. Callback window ends 2:00 PM.',
      message: null,
      summary: 'Pat Example asked for a callback about an invoice. No visit was booked.',
      transcript: [
        { role: 'caller', text: 'This is Pat Example. I have a question about the invoice.' },
        { role: 'ara', text: 'I requested a callback.' }
      ],
      status: 'handled', source: 'ara', createdAt: cbHandled,
      handledAt: _fixturePlusSec(cbHandled, 3600),
      handledBy: 'manager@example.com',
      note: 'Called back. They only had a billing question.'
    }
  ];
  try { autoHandleNoMessageCalls(); } catch (eAuto) { console.warn(eAuto); }
  window._dlFixtureReady = true;
  _calSel = day;
  _calMonth = day.slice(0, 8) + '01';
  try { dismissLoginScreen('manager'); } catch (e) { console.warn(e); }
  setTimeout(function() { switchTab('dashboard'); updateCallsNavBadge(); }, 400);
}

// Local-only fixture (?fixture=projects on localhost). Sample TEST jobs for
// the projects screen. Never starts Firebase. Add &as=crew to open the
// crew phone. These are not Lexington or Jay's real jobs.
function startProjectsFixture() {
  if (window._dlFixtureName !== 'projects' || !window.Projects) return;
  function swatch(label, color) {
    var c = document.createElement('canvas');
    c.width = 640; c.height = 480;
    var g = c.getContext('2d');
    g.fillStyle = color; g.fillRect(0, 0, 640, 480);
    g.fillStyle = '#f0fdf4';
    g.font = 'bold 48px sans-serif';
    g.fillText(label, 40, 250);
    return c.toDataURL('image/jpeg', 0.8);
  }
  var now = new Date();
  var today = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
  var when = now.toISOString();
  state.properties = [
    { id: 'test-jay', name: 'TEST Hummingbird', address: '1317 Example Dr', services: [], serviceDays: [] },
    { id: 'test-lex', name: 'TEST Lexington Club', address: '7799 Example Blvd', services: [], serviceDays: [], community: { enabled: true, villages: [{ name: 'Village 1', sort: 1, addresses: [
      { id: 'u1', streetNumber: '100', unit: '', street: 'Example Lane', fullAddress: '100 Example Lane', label: '100' },
      { id: 'u2', streetNumber: '102', unit: '', street: 'Example Lane', fullAddress: '102 Example Lane', label: '102' },
      { id: 'u3', streetNumber: '104', unit: '', street: 'Example Lane', fullAddress: '104 Example Lane', label: '104' }
    ] }] } }
  ];
  state.crew = [{ id: 'test-crew', name: 'TEST Crew', role: 'Crew', phone: '' }];
  state.routes = [];
  state.workOrders = [];
  var jay = window.Projects.plan({
    name: 'TEST sectioned job',
    date: today,
    description: 'Each area needs its own before and after.',
    propertyId: 'test-jay',
    propertyName: 'TEST Hummingbird',
    addressLabel: '1317 Example Dr',
    sections: [
      { name: 'Podocarpus hedge', description: 'Side fence' },
      { name: 'Back fence', description: '' },
      { name: 'Low-maintenance bed', description: 'By the equipment pad' },
      { name: 'Rock walkway', description: 'Side yard' },
      { name: 'Irrigation', description: '' },
      { name: 'Front bed', description: '' }
    ],
    contractAmount: '4800',
    materialsCost: '900',
    otherCost: '150',
    laborCost: '600',
    laborCovered: true,
    privateNotes: 'TEST office note. Labor is already paid on the service day.',
    createdBy: 'TEST Manager',
    now: when
  });
  var batch = window.Projects.plan({
    name: 'TEST multi-home batch',
    date: today,
    description: 'Front yard at each home.',
    propertyId: 'test-lex',
    propertyName: 'TEST Lexington Club',
    mode: 'stops',
    sectionName: 'Front yard',
    paste: '100 Example Lane | Front yard install\n102 Example Lane | Front yard install\n104 Example Lane | Front yard install',
    addresses: [
      { id: 'u1', fullAddress: '100 Example Lane', label: '100' },
      { id: 'u2', fullAddress: '102 Example Lane', label: '102' },
      { id: 'u3', fullAddress: '104 Example Lane', label: '104' }
    ],
    contractAmount: '8700',
    materialsCost: '3200',
    otherCost: '400',
    laborCost: '2100',
    laborCovered: false,
    createdBy: 'TEST Manager',
    now: when
  });
  if (!jay.ok || !batch.ok) {
    window._dlFixtureError = 'projects fixture failed';
    return;
  }
  var hedge = jay.sections[0];
  var before = swatch('BEFORE', '#14532d');
  var after = swatch('AFTER', '#166534');
  hedge = window.Projects.appendPhoto(hedge, 'before', { url: before, path: 'fixture/before.jpg', at: when, by: 'TEST Crew' }).section;
  hedge = window.Projects.appendPhoto(hedge, 'after', { url: after, path: 'fixture/after.jpg', at: when, by: 'TEST Crew' }).section;
  hedge = window.Projects.completeSection(hedge, 'TEST Crew', when).section;
  jay.sections[0] = hedge;
  var bed = jay.sections[2];
  jay.sections[2] = window.Projects.appendPhoto(bed, 'before', { url: before, path: 'fixture/bed-before.jpg', at: when, by: 'TEST Crew' }).section;
  var home = batch.sections[0];
  home = window.Projects.appendPhoto(home, 'before', { url: before, path: 'fixture/home-before.jpg', at: when, by: 'TEST Crew' }).section;
  home = window.Projects.appendPhoto(home, 'after', { url: after, path: 'fixture/home-after.jpg', at: when, by: 'TEST Crew' }).section;
  batch.sections[0] = window.Projects.completeSection(home, 'TEST Crew', when).section;
  batch.sections.forEach(function (s, i) {
    s.checklist = [
      { id: 'ckplant' + i, kind: 'plant', text: 'Mammy Croton', textEs: 'Croton Mammy', qty: 2, size: '3 gal', plant: 'Mammy Croton', done: false, doneBy: '', doneAt: '' },
      { id: 'ckmulch' + i, kind: 'mulch', text: 'Brown mulch', textEs: 'Mantillo café', qty: 1, size: 'bag', plant: 'Brown mulch', done: i === 0, doneBy: i === 0 ? 'TEST Crew' : '', doneAt: i === 0 ? when : '' }
    ];
  });
  batch.project.loadSheetChecks = {};
  batch.project.nameEs = 'Instalación en Lexington, sábado 12/12';
  batch.project.descriptionEs = '29 paradas en el orden de instalación: entrada delantera, luego las plantas como están en la lista. Tome una foto de antes y una de después del jardín delantero.';
  var draw = batch.sections[1];
  draw.referenceImages = [{
    url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5e/Green_grass.jpg/320px-Green_grass.jpg',
    path: 'projects/' + batch.project.id + '/' + draw.id + '/ref_lawn1234.jpg',
    caption: 'Entrada delantera'
  }];
  state.projects = [batch.project, jay.project];
  state.projectSections = batch.sections.concat(jay.sections);
  window._projectPrivateById = {};
  window._projectPrivateById[jay.project.id] = jay.privateDoc;
  window._projectPrivateById[batch.project.id] = batch.privateDoc;
  var asCrew = false;
  try { asCrew = /(?:\?|&)as=crew(?:&|$)/.test(location.search || ''); } catch (eAs) {}
  if (asCrew) {
    state.loggedInCrewId = 'test-crew';
    try { dismissLoginScreen('field'); } catch (e) { console.warn(e); }
  } else {
    try { dismissLoginScreen('manager'); } catch (e2) { console.warn(e2); }
    window._projectPrivateById[jay.project.id] = jay.privateDoc;
    window._projectPrivateById[batch.project.id] = batch.privateDoc;
  }
  window._dlFixtureReady = true;
  setTimeout(function () { switchTab('projects'); }, 400);
}

// Local-only fixture (?fixture=lexington on localhost). Never starts Firebase,
// so a test cannot write the production project or the live app version.
function startLexingtonFixture() {
  if (!window._dlFixture) return;
  fetch('data/lexington-addresses.csv').then(function(r) { return r.text(); }).then(function(text) {
    var community = buildCommunityFromCsvText(text);
    delete community.skipped;
    var todayISO = new Date().toISOString().slice(0, 10);
    var dayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
    state.properties = [
      { id: 'fix-oak', name: 'Oak Lane Residence', address: '142 Oak Lane, Delray Beach, FL', phone: '555-0100', services: ['Mow & Edge'], frequency: 'Weekly' },
      { id: 'fix-smith', name: 'Smith Commercial', address: '800 Business Blvd, Delray Beach, FL', phone: '555-0101', services: ['Blow & Clean'] },
      { id: 'lexington-club', name: 'Lexington Club', address: '7799 Lexington Club Blvd, Delray Beach, FL 33446', phone: '', notes: 'Commercial HOA. Unit addresses are villages on this property.', services: ['Weed Control', 'Irrigation Check'], community: community }
    ];
    state.crew = [{ id: 'fix-crew', name: 'Alex Crew', role: 'Crew Lead', phone: '555-0199', canViewRoutes: true }];
    state.routes = [{
      id: 'fix-route', name: 'Saturday route', date: todayISO, day: dayName, crewId: 'fix-crew', status: 'Scheduled',
      stops: [
        { propId: 'lexington-club', completed: false, completedServices: [] },
        { propId: 'fix-oak', completed: false, completedServices: [] }
      ]
    }];
    state.wetChecks = [];
    state.treatments = [];
    state.flags = [];
    // Local stand-in for the manager publish step. Same { name, address }
    // projection the live app writes to propertyDirectory. No Firebase.
    state.propertyDirectory = (state.properties || []).map(function(p) { return _directoryDocFor(p); }).filter(Boolean);
    state.role = 'manager';
    window._dlFixtureReady = true;
    window._dlFixtureCounts = _cuCounts(_cuProp('lexington-club'));
    try { dismissLoginScreen('manager'); } catch (e) { console.warn(e); }
  }).catch(function(err) {
    console.error('Fixture CSV failed', err);
    window._dlFixtureError = String(err && err.message || err);
  });
}
// ═══════════════════════════════════════════════════════════════════════
