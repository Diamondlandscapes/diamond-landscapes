/* Diamond Landscapes — wetchecks-ui
   Classic script, shared globals, no build step. Loaded from index.html. */
// IRRIGATION WET CHECKS
// ═══════════════════════════════════════════════════════════════════════
var WC_ISSUE_TYPES = ['Broken Head','Broken Lateral Line','Broken Mainline','Valve Problem','Clogged Nozzle','Head Adjusted / Realigned','Controller / Timer','Rain Sensor','Backflow','Low Pressure','Leak','Other'];
var WC_ACTIONS = ['Repaired','Needs Follow-up','Recommended'];
var _wcPhotoCache = {};
var _wcTimer = null;

function _wcDur(min) {
  min = Math.max(0, Math.round(min || 0));
  if (min < 60) return min + ' min';
  return Math.floor(min / 60) + 'h ' + (min % 60) + 'm';
}
function _wcFmtDT(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-US', { month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit' });
}
function _wcFmtT(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('en-US', { hour:'numeric', minute:'2-digit' });
}
function _wcFind(id) { return (state.wetChecks || []).find(function(w){ return w.id === id; }); }
function _wcWho() {
  if (state.role === 'field') {
    var c = (state.crew || []).find(function(x){ return x.id === state.loggedInCrewId; });
    return c ? c.name : 'Crew';
  }
  return 'Manager';
}
function _wcPhoto(iss) { return iss.photo || _wcPhotoCache[iss.id] || ''; }

function renderWetCheckCard(propId) {
  var all = (state.wetChecks || []).filter(function(w){ return w.propId === propId; });
  var active = all.find(function(w){ return w.status === 'inprogress'; });
  var done = all.filter(function(w){ return w.status === 'done'; }).sort(function(a,b){ return a.startedAt < b.startedAt ? 1 : -1; });
  return '<div class="card" style="margin-bottom:12px;">'
    + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">'
      + '<div class="sec-title" style="margin-bottom:0;">💧 Wet Checks</div>'
      + '<button class="btn-sm" onclick="wcStart(\'' + propId + '\')" style="background:rgba(45,212,191,.15);color:var(--teal);border:1px solid rgba(45,212,191,.35);">' + (active ? '▶ Resume Wet Check' : '▶ Start Wet Check') + '</button>'
    + '</div>'
    + (done.length ? done.map(function(w) {
        return '<div class="card-flat" style="margin-bottom:6px;cursor:pointer;" onclick="wcViewReport(\'' + w.id + '\')">'
          + '<div style="display:flex;justify-content:space-between;align-items:center;">'
            + '<div><div style="font-size:13px;font-weight:700;">' + _pcFmt(_pcIso(new Date(w.startedAt))) + '</div>'
            + '<div style="font-size:11px;color:var(--text3);margin-top:2px;">' + _wcDur(w.durationMin) + ((w.villagesChecked || []).length ? ' · ' + w.villagesChecked.length + ' village' + (w.villagesChecked.length === 1 ? '' : 's') : '') + ' · ' + (w.issues || []).length + ' issue' + ((w.issues || []).length === 1 ? '' : 's') + ' · ' + _pcEsc(w.by || '') + '</div></div>'
            + '<span style="color:var(--text3);">›</span>'
          + '</div></div>';
      }).join('') : '<div style="font-size:13px;color:var(--text4);">No wet checks yet</div>')
  + '</div>';
}

function wcStart(propId) {
  state.wetChecks = state.wetChecks || [];
  var active = state.wetChecks.find(function(w){ return w.propId === propId && w.status === 'inprogress'; });
  if (active) { wcOpenForm(active.id); return; }
  var wc = { id: uid(), propId: propId, status: 'inprogress', startedAt: new Date().toISOString(), endedAt: '', durationMin: 0,
             by: _wcWho(), issues: [], notes: '', zonesChecked: '' };
  if (_cuCommunity(_cuProp(propId))) wc.villagesChecked = [];
  state.wetChecks.push(wc);
  saveAndSync('wetChecks', wc);
  wcOpenForm(wc.id);
}

function wcCloseForm() {
  if (_wcTimer) { clearInterval(_wcTimer); _wcTimer = null; }
  var f = document.getElementById('wc-form'); if (f) f.remove();
}

function wcField(id, field, val) {
  var wc = _wcFind(id); if (!wc) return;
  wc[field] = val;
  saveAndSync('wetChecks', wc);
}

function wcOpenForm(id) {
  var wc = _wcFind(id); if (!wc) return;
  var prop = (state.properties || []).find(function(p){ return p.id === wc.propId; });
  wcCloseForm();
  var f = document.createElement('div');
  f.id = 'wc-form';
  f.style.cssText = 'position:fixed;inset:0;z-index:320;background:var(--bg);overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px 14px calc(30px + var(--safe-bottom));';
  document.body.appendChild(f);
  wcRenderForm(id);
  _wcTimer = setInterval(function() {
    var el = document.getElementById('wc-timer'); var w = _wcFind(id);
    if (!el || !w || w.status !== 'inprogress') return;
    var s = Math.floor((Date.now() - new Date(w.startedAt).getTime()) / 1000);
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    el.textContent = (h ? h + ':' : '') + (m < 10 && h ? '0' : '') + m + ':' + (sec < 10 ? '0' : '') + sec;
  }, 1000);
}

function wcRenderForm(id) {
  var f = document.getElementById('wc-form'); var wc = _wcFind(id);
  if (!f || !wc) return;
  var prop = (state.properties || []).find(function(p){ return p.id === wc.propId; });
  f.innerHTML =
    '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:12px;">'
      + '<div><div style="font-size:18px;font-weight:800;">💧 Wet Check</div>'
      + '<div style="font-size:12px;color:var(--text3);margin-top:2px;">' + _pcEsc(prop ? prop.name : '') + (prop && prop.address ? ' · ' + _pcEsc(prop.address) : '') + '</div>'
      + '<div style="font-size:11px;color:var(--text4);margin-top:2px;">Started ' + _wcFmtT(wc.startedAt) + ' · ' + _pcEsc(wc.by || '') + '</div></div>'
      + '<button class="btn-sm" onclick="wcCloseForm()" style="background:var(--bg4);color:var(--text3);border:1px solid var(--border2);">Hide</button>'
    + '</div>'
    + '<div class="card" style="text-align:center;margin-bottom:12px;"><div style="font-size:11px;color:var(--text3);font-weight:700;">ELAPSED</div>'
      + '<div id="wc-timer" style="font-size:34px;font-weight:800;color:var(--teal);font-variant-numeric:tabular-nums;">0:00</div>'
      + '<div style="font-size:11px;color:var(--text4);">The timer keeps running if you hide this screen.</div></div>'
    + communityCheckHtml('wc', id, prop, wc)
    + '<div class="card" style="margin-bottom:12px;">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">'
        + '<div class="sec-title" style="margin-bottom:0;">Issues Found (' + wc.issues.length + ')</div>'
        + '<button class="btn-sm btn-green" onclick="wcIssueSheet(\'' + id + '\')">+ Add Issue</button></div>'
      + (wc.issues.length ? wc.issues.map(function(iss, i) {
          var ph = _wcPhoto(iss);
          return '<div class="card-flat" style="margin-bottom:8px;cursor:pointer;" onclick="wcIssueSheet(\'' + id + '\',\'' + iss.id + '\')">'
            + '<div style="display:flex;gap:10px;align-items:flex-start;">'
              + '<div style="flex:1;min-width:0;">'
                + '<div style="font-size:13px;font-weight:700;">' + (cuIssueHeading(iss) ? _pcEsc(cuIssueHeading(iss)) : ('Zone ' + _pcEsc(iss.zone || '?') + ' — ' + _pcEsc(iss.type))) + '</div>'
                + '<div style="font-size:11px;color:var(--teal);margin-top:2px;">' + _pcEsc(iss.action) + '</div>'
                + (iss.desc ? '<div style="font-size:12px;color:var(--text2);margin-top:4px;">' + _pcEsc(iss.desc) + '</div>' : '')
                + ((iss.parts || []).length ? '<div style="font-size:11px;color:var(--text3);margin-top:4px;">Parts: ' + iss.parts.map(function(p){ return _pcEsc(p.name) + ' ×' + p.qty; }).join(', ') + '</div>' : '')
              + '</div>'
              + (ph ? '<img src="' + ph + '" referrerpolicy="no-referrer" style="width:56px;height:56px;border-radius:8px;object-fit:cover;"/>' : '')
            + '</div></div>';
        }).join('') : '<div style="font-size:13px;color:var(--text4);">No issues logged yet. If everything checks out, just end the wet check.</div>')
    + '</div>'
    + '<div class="card" style="margin-bottom:12px;display:flex;flex-direction:column;gap:10px;">'
      + '<div><div style="font-size:11px;color:var(--text3);font-weight:700;margin-bottom:4px;">ZONES CHECKED (optional)</div>'
        + '<input class="inp" id="wc-zones" placeholder="e.g. 12" value="' + _pcEsc(wc.zonesChecked || '') + '" onchange="wcField(\'' + id + '\',\'zonesChecked\',this.value)"/></div>'
      + '<div><div style="font-size:11px;color:var(--text3);font-weight:700;margin-bottom:4px;">GENERAL NOTES</div>'
        + '<textarea class="inp" id="wc-notes" rows="3" placeholder="Controller settings, recommendations, anything the client should know…" onchange="wcField(\'' + id + '\',\'notes\',this.value)">' + _pcEsc(wc.notes || '') + '</textarea></div>'
    + '</div>'
    + '<button class="btn btn-green" style="width:100%;" onclick="wcEnd(\'' + id + '\')">■ End Wet Check</button>'
    + '<button class="btn btn-outline" style="width:100%;margin-top:8px;color:var(--red);" onclick="wcDiscard(\'' + id + '\')">Discard this wet check</button>';
  // restart timer text immediately
  var el = document.getElementById('wc-timer');
  if (el) {
    var s = Math.floor((Date.now() - new Date(wc.startedAt).getTime()) / 1000);
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    el.textContent = (h ? h + ':' : '') + (m < 10 && h ? '0' : '') + m + ':' + (sec < 10 ? '0' : '') + sec;
  }
}

function wcDiscard(id) {
  if (!confirm('Discard this wet check? Nothing will be saved.')) return;
  var wc = _wcFind(id); if (!wc) return;
  state.wetChecks = state.wetChecks.filter(function(w){ return w.id !== id; });
  save();
  try { gsDelete('wetChecks', id); } catch(e) {}
  wcCloseForm();
  _evRefresh(wc.propId);
}

// ── Add/edit one issue ──────────────────────────────────────────────────
function wcIssueSheet(wcId, issId, preset) {
  var wc = _wcFind(wcId); if (!wc) return;
  var iss = issId ? wc.issues.find(function(x){ return x.id === issId; }) : null;
  var prop = _cuProp(wc.propId);
  var old = document.getElementById('wc-issue-sheet'); if (old) old.remove();
  function opt(v, cur) { return '<option' + (v === cur ? ' selected' : '') + '>' + v + '</option>'; }
  var invNames = (state.inventory || []).map(function(i){ return i.name; }).filter(Boolean);
  var sheet = document.createElement('div');
  sheet.id = 'wc-issue-sheet';
  sheet.className = 'overlay open';
  sheet.style.zIndex = '340';
  sheet.innerHTML = '<div class="sheet">'
    + '<div class="sheet-title">' + (iss ? 'Edit Issue' : 'Add Issue') + '</div>'
    + '<datalist id="wc-parts-dl">' + invNames.map(function(n){ return '<option value="' + _pcEsc(n) + '">'; }).join('') + '</datalist>'
    + '<div style="display:flex;flex-direction:column;gap:10px;">'
      + cuIssueFieldsHtml('wci', prop, iss, preset)
      + '<input class="inp" id="wci-zone" placeholder="' + (_cuCommunity(prop) ? 'Zone # (optional when a unit address is selected)' : 'Zone # (e.g. 4)') + '" value="' + _pcEsc(iss ? iss.zone : '') + '"/>'
      + '<select class="inp" id="wci-type">' + WC_ISSUE_TYPES.map(function(t){ return opt(t, iss ? iss.type : ''); }).join('') + '</select>'
      + '<select class="inp" id="wci-action">' + WC_ACTIONS.map(function(t){ return opt(t, iss ? iss.action : 'Repaired'); }).join('') + '</select>'
      + '<textarea class="inp" id="wci-desc" rows="2" placeholder="What did you find / do?">' + _pcEsc(iss ? iss.desc : '') + '</textarea>'
      + '<div><div style="font-size:11px;color:var(--text3);font-weight:700;margin-bottom:6px;">PARTS USED</div>'
        + '<div id="wci-parts"></div>'
        + '<button type="button" class="btn-sm" onclick="wcAddPartRow()" style="background:var(--bg4);color:var(--text);border:1px solid var(--border2);">+ Part</button></div>'
      + '<div><div style="font-size:11px;color:var(--text3);font-weight:700;margin-bottom:6px;">PHOTO</div>'
        + '<label class="photo-zone" for="wci-photo-input" id="wci-photo-zone"><div style="font-size:26px;">📷</div><div style="font-size:13px;color:var(--text3);">Tap to take/choose photo</div>'
        + '<input type="file" id="wci-photo-input" accept="image/*" style="display:none;"/></label>'
        + '<img id="wci-photo-preview" style="display:none;width:100%;border-radius:10px;margin-top:8px;max-height:200px;object-fit:cover;"/></div>'
      + '<button class="btn btn-green" onclick="wcIssueSave(\'' + wcId + '\',' + (iss ? '\'' + iss.id + '\'' : 'null') + ')">' + (iss ? 'Save Issue' : 'Add Issue') + '</button>'
      + (iss ? '<button class="btn btn-outline" style="color:var(--red);" onclick="wcIssueDelete(\'' + wcId + '\',\'' + iss.id + '\')">🗑 Delete Issue</button>' : '')
      + '<button class="btn btn-outline" onclick="document.getElementById(\'wc-issue-sheet\').remove()">Cancel</button>'
    + '</div></div>';
  document.body.appendChild(sheet);

  var parts = iss && iss.parts && iss.parts.length ? iss.parts : [];
  parts.forEach(function(p){ wcAddPartRow(p.name, p.qty); });
  if (!parts.length) wcAddPartRow();

  var existingPhoto = iss ? _wcPhoto(iss) : '';
  var prev = document.getElementById('wci-photo-preview');
  if (existingPhoto) { prev.src = existingPhoto; prev.style.display = 'block'; }
  document.getElementById('wci-photo-input').onchange = function() {
    var file = this.files[0]; if (!file) return;
    var zone = document.getElementById('wci-photo-zone');
    if (zone) zone.querySelector('div:nth-child(2)').textContent = '⏳ Processing photo…';
    readFileAsDataUrl(file, function(dataUrl) {
      if (!dataUrl) { toast('Could not read photo'); return; }
      compressPhoto(dataUrl, 1000, 0.82, function(compressed) {
        prev.src = compressed; prev.style.display = 'block'; prev.dataset.compressed = compressed;
        if (zone) zone.style.display = 'none';
      });
    });
  };
}

function wcAddPartRow(name, qty) {
  var host = document.getElementById('wci-parts'); if (!host) return;
  var row = document.createElement('div');
  row.className = 'wci-part-row';
  row.style.cssText = 'display:flex;gap:6px;margin-bottom:6px;';
  row.innerHTML = '<input class="inp wci-pname" list="wc-parts-dl" placeholder="Part (e.g. Rainbird 1804 head)" style="flex:1;min-width:0;" value="' + _pcEsc(name || '') + '"/>'
    + '<input class="inp wci-pqty" type="number" min="1" inputmode="numeric" style="width:64px;" value="' + (qty || 1) + '"/>'
    + '<button type="button" class="btn-sm" onclick="this.parentNode.remove()" style="background:rgba(248,113,113,.15);color:var(--red);border:1px solid rgba(248,113,113,.3);">✕</button>';
  host.appendChild(row);
}

function wcIssueSave(wcId, issId) {
  var wc = _wcFind(wcId); if (!wc) return;
  var prop = _cuProp(wc.propId);
  var place = cuReadIssuePlace('wci', prop);
  var zone = (document.getElementById('wci-zone').value || '').trim();
  if (!zone && !(place && place.unitId)) { toast('Enter a zone, or pick the unit address'); return; }
  var parts = [];
  document.querySelectorAll('#wci-parts .wci-part-row').forEach(function(r) {
    var n = (r.querySelector('.wci-pname').value || '').trim();
    var q = parseInt(r.querySelector('.wci-pqty').value, 10) || 1;
    if (n) parts.push({ name: n, qty: q });
  });
  var iss = issId ? wc.issues.find(function(x){ return x.id === issId; }) : null;
  if (!iss) { iss = { id: uid(), photo: '' }; wc.issues.push(iss); }
  iss.zone = zone;
  iss.type = document.getElementById('wci-type').value;
  iss.action = document.getElementById('wci-action').value;
  iss.desc = (document.getElementById('wci-desc').value || '').trim();
  iss.parts = parts;
  cuApplyIssuePlace(iss, 'wci', prop, wc);

  var prev = document.getElementById('wci-photo-preview');
  var newPhoto = prev && prev.dataset.compressed;
  if (newPhoto) {
    _wcPhotoCache[iss.id] = newPhoto;
    iss.photo = '';
  }
  save();
  gsSave('wetChecks', wc);
  var sh = document.getElementById('wc-issue-sheet'); if (sh) sh.remove();
  wcRenderForm(wcId);
  if (newPhoto) {
    toast('📤 Uploading photo…');
    uploadPhotoToStorage(newPhoto, 'photos/wetchecks/' + wc.id + '_' + iss.id + '_' + Date.now() + '.jpg',
      function(url) { iss.photo = url; save(); gsSave('wetChecks', wc); toast('Photo uploaded ✓'); },
      function(err) { console.warn('wet check photo upload failed:', err); toast('Photo kept on this device only'); });
  } else toast('Issue saved ✓');
}

function wcIssueDelete(wcId, issId) {
  var wc = _wcFind(wcId); if (!wc) return;
  if (!confirm('Delete this issue?')) return;
  wc.issues = wc.issues.filter(function(x){ return x.id !== issId; });
  save(); gsSave('wetChecks', wc);
  var sh = document.getElementById('wc-issue-sheet'); if (sh) sh.remove();
  wcRenderForm(wcId);
}

function wcEnd(id) {
  var wc = _wcFind(id); if (!wc) return;
  var z = document.getElementById('wc-zones'); var n = document.getElementById('wc-notes');
  if (z) wc.zonesChecked = z.value;
  if (n) wc.notes = n.value;
  if (!confirm('End this wet check now? The clock stops and the report is created.')) return;
  wc.endedAt = new Date().toISOString();
  wc.durationMin = Math.max(1, Math.round((new Date(wc.endedAt) - new Date(wc.startedAt)) / 60000));
  wc.status = 'done';
  saveAndSync('wetChecks', wc);
  wcCloseForm();
  toast('Wet check complete ✓');
  _evRefresh(wc.propId);
  wcViewReport(id);
}

// ── Report (print / save as PDF / email summary) ────────────────────────
function wcReportHtml(wc) {
  var prop = (state.properties || []).find(function(p){ return p.id === wc.propId; }) || {};
  var issues = wc.issues || [];
  var cuOn = communityReportOn(prop, wc);
  var otherIssues = cuOn ? issues.filter(function(i){ return !(i && (i.unitId || i.village)); }) : issues;
  var repaired = issues.filter(function(i){ return i.action === 'Repaired'; }).length;
  var followup = issues.length - repaired;
  var partTotals = {};
  issues.forEach(function(i){ (i.parts || []).forEach(function(p){ var k = p.name.trim(); partTotals[k] = (partTotals[k] || 0) + (parseInt(p.qty, 10) || 1); }); });
  var partKeys = Object.keys(partTotals).sort();
  var green = '#2f7d32';

  return '<div style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;color:#1a1a1a;max-width:760px;margin:0 auto;padding:24px 20px;">'
    + '<div style="border-bottom:3px solid ' + green + ';padding-bottom:10px;margin-bottom:16px;">'
      + '<div style="font-size:12px;letter-spacing:2px;color:' + green + ';font-weight:800;">DIAMOND LANDSCAPES</div>'
      + '<div style="font-size:24px;font-weight:800;margin-top:2px;">Irrigation Wet Check Report</div></div>'
    + '<table style="width:100%;font-size:13px;border-collapse:collapse;margin-bottom:16px;">'
      + '<tr><td style="padding:3px 0;color:#666;width:120px;">Property</td><td style="font-weight:700;">' + _pcEsc(prop.name || '') + '</td></tr>'
      + '<tr><td style="padding:3px 0;color:#666;">Address</td><td>' + _pcEsc(prop.address || '') + '</td></tr>'
      + '<tr><td style="padding:3px 0;color:#666;">Date</td><td>' + _pcFmt(_pcIso(new Date(wc.startedAt))) + '</td></tr>'
      + '<tr><td style="padding:3px 0;color:#666;">Time on site</td><td>' + _wcFmtT(wc.startedAt) + ' – ' + _wcFmtT(wc.endedAt) + ' (' + _wcDur(wc.durationMin) + ')</td></tr>'
      + '<tr><td style="padding:3px 0;color:#666;">Technician</td><td>' + _pcEsc(wc.by || '') + '</td></tr>'
      + (wc.zonesChecked ? '<tr><td style="padding:3px 0;color:#666;">Zones checked</td><td>' + _pcEsc(wc.zonesChecked) + '</td></tr>' : '')
    + '</table>'
    + communityReportHtml(prop, wc, _wcPhoto)
    + '<div style="display:flex;gap:10px;margin-bottom:18px;">'
      + [['Issues found', issues.length], ['Repaired', repaired], ['Follow-up / recommended', followup]].map(function(s){
          return '<div style="flex:1;background:#f3f7f3;border:1px solid #d6e4d6;border-radius:8px;padding:10px;text-align:center;"><div style="font-size:22px;font-weight:800;color:' + green + ';">' + s[1] + '</div><div style="font-size:11px;color:#555;">' + s[0] + '</div></div>';
        }).join('')
    + '</div>'
    + (cuOn && !otherIssues.length ? '' :
      '<div style="font-size:15px;font-weight:800;margin-bottom:8px;">Findings</div>'
      + (otherIssues.length ? otherIssues.map(function(i, n) {
        var ph = _wcPhoto(i);
        return '<div style="border:1px solid #ddd;border-radius:8px;padding:10px;margin-bottom:10px;page-break-inside:avoid;">'
          + '<div style="display:flex;gap:12px;">'
            + '<div style="flex:1;">'
              + '<div style="font-size:14px;font-weight:800;">' + (n + 1) + '. Zone ' + _pcEsc(i.zone) + ' — ' + _pcEsc(i.type) + '</div>'
              + '<div style="font-size:12px;font-weight:700;color:' + (i.action === 'Repaired' ? green : '#b45309') + ';margin:2px 0 4px;">' + _pcEsc(i.action) + '</div>'
              + (i.desc ? '<div style="font-size:13px;margin-bottom:4px;">' + _pcEsc(i.desc) + '</div>' : '')
              + ((i.parts || []).length ? '<div style="font-size:12px;color:#444;"><b>Parts used:</b> ' + i.parts.map(function(p){ return _pcEsc(p.name) + ' ×' + p.qty; }).join(', ') + '</div>' : '')
            + '</div>'
            + (ph ? '<img src="' + ph + '" style="width:150px;height:150px;object-fit:cover;border-radius:6px;"/>' : '')
          + '</div></div>';
      }).join('') : '<div style="font-size:13px;color:#555;margin-bottom:14px;">No issues found — system operating normally.</div>'))
    + (partKeys.length ? '<div style="font-size:15px;font-weight:800;margin:16px 0 6px;">Parts Used (Total)</div>'
        + '<table style="width:100%;font-size:13px;border-collapse:collapse;">' + partKeys.map(function(k){
            return '<tr><td style="padding:4px 0;border-bottom:1px solid #eee;">' + _pcEsc(k) + '</td><td style="padding:4px 0;border-bottom:1px solid #eee;text-align:right;font-weight:700;">' + partTotals[k] + '</td></tr>';
          }).join('') + '</table>' : '')
    + (wc.notes ? '<div style="font-size:15px;font-weight:800;margin:16px 0 6px;">Notes</div><div style="font-size:13px;white-space:pre-wrap;">' + _pcEsc(wc.notes) + '</div>' : '')
    + '<div style="margin-top:24px;font-size:11px;color:#888;border-top:1px solid #ddd;padding-top:8px;">Diamond Landscapes · Report generated ' + _wcFmtDT(wc.endedAt) + '</div>'
  + '</div>';
}

function wcViewReport(id) {
  var wc = _wcFind(id); if (!wc) return;
  var old = document.getElementById('wc-report-overlay'); if (old) old.remove();
  var o = document.createElement('div');
  o.id = 'wc-report-overlay';
  o.style.cssText = 'position:fixed;inset:0;z-index:330;background:#fff;overflow-y:auto;-webkit-overflow-scrolling:touch;';
  o.innerHTML =
    '<div class="no-print" style="position:sticky;top:0;z-index:5;background:#16181d;padding:10px 12px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;">'
      + '<button class="btn-sm btn-green" onclick="wcPrint()">⬇ Download PDF</button>'
      + '<button class="btn-sm" onclick="wcEmailSummary(\'' + id + '\')" style="background:rgba(96,165,250,.15);color:#60a5fa;border:1px solid rgba(96,165,250,.3);">✉ Email summary</button>'
      + (state.role === 'manager' ? '<button class="btn-sm" onclick="wcDeleteReport(\'' + id + '\')" style="background:rgba(248,113,113,.15);color:#f87171;border:1px solid rgba(248,113,113,.3);">🗑</button>' : '')
      + '<button class="btn-sm" onclick="document.getElementById(\'wc-report-overlay\').remove()" style="margin-left:auto;background:#2a2d35;color:#ccc;border:1px solid #444;">Close</button>'
    + '</div>'
    + wcReportHtml(wc);
  document.body.appendChild(o);
}

function wcPrint() {
  document.body.classList.add('wc-printing');
  var cleanup = function() { document.body.classList.remove('wc-printing'); window.removeEventListener('afterprint', cleanup); };
  window.addEventListener('afterprint', cleanup);
  setTimeout(function() { window.print(); }, 100);
}

function wcEmailSummary(id) {
  var wc = _wcFind(id); if (!wc) return;
  var prop = (state.properties || []).find(function(p){ return p.id === wc.propId; }) || {};
  var lines = [];
  lines.push('Irrigation Wet Check Report — ' + (prop.name || ''));
  lines.push('Date: ' + _pcFmt(_pcIso(new Date(wc.startedAt))) + '   Time on site: ' + _wcFmtT(wc.startedAt) + ' – ' + _wcFmtT(wc.endedAt) + ' (' + _wcDur(wc.durationMin) + ')');
  lines.push('Technician: ' + (wc.by || ''));
  lines.push('');
  var cuLines = communityReportText(prop, wc);
  var otherIssues = cuLines.length ? (wc.issues || []).filter(function(i){ return !(i && (i.unitId || i.village)); }) : (wc.issues || []);
  if (cuLines.length) { cuLines.forEach(function(l){ lines.push(l); }); lines.push(''); }
  if (otherIssues.length) {
    lines.push(cuLines.length ? 'Other findings:' : 'Findings:');
    otherIssues.forEach(function(i, n) {
      lines.push((n + 1) + '. Zone ' + (i.zone || '') + ' — ' + i.type + ' (' + i.action + ')' + (i.desc ? ': ' + i.desc : '')
        + ((i.parts || []).length ? ' [Parts: ' + i.parts.map(function(p){ return p.name + ' x' + p.qty; }).join(', ') + ']' : ''));
    });
  } else if (!cuLines.length) lines.push('No issues found — system operating normally.');
  if (wc.notes) { lines.push(''); lines.push('Notes: ' + wc.notes); }
  lines.push('');
  lines.push('— Diamond Landscapes');
  var href = 'mailto:' + encodeURIComponent(prop.email || '') + '?subject=' + encodeURIComponent('Wet Check Report — ' + (prop.name || '')) + '&body=' + encodeURIComponent(lines.join('\n'));
  window.location.href = href;
}

function wcDeleteReport(id) {
  var wc = _wcFind(id); if (!wc) return;
  if (!confirm('Delete this wet check report permanently?')) return;
  state.wetChecks = state.wetChecks.filter(function(w){ return w.id !== id; });
  save();
  try { gsDelete('wetChecks', id); } catch(e) {}
  var o = document.getElementById('wc-report-overlay'); if (o) o.remove();
  _evRefresh(wc.propId);
}

// ═══════════════════════════════════════════════════════════════════════
