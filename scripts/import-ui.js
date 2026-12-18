/* Diamond Landscapes — import-ui
   Classic script, shared globals, no build step. Loaded from index.html. */
// ─── IMPORT SYSTEM ────────────────────────────────────────────────────────
let importState = { type: 'properties', headers: [], rows: [], mapped: {} };

const IMPORT_TYPES = ['properties','crew','inventory','equipment'];

const FIELD_MAPS = {
  properties: {
    required: ['name'],
    fields: {
      name:     ['name','customer','client','customer name','property name','contact name'],
      address:  ['address','street','location','property address'],
      phone:    ['phone','phone number','cell','mobile','contact'],
      notes:    ['notes','note','gate code','special instructions','comments'],
      services: ['services','service','service type','services needed'],
    }
  },
  crew: {
    required: ['name'],
    fields: {
      name:  ['name','full name','employee','employee name','crew member'],
      phone: ['phone','phone number','cell','mobile'],
      role:  ['role','position','title','job title'],
    }
  },
  inventory: {
    required: ['name'],
    fields: {
      name:     ['name','item','item name','product','material'],
      category: ['category','type','category type'],
      qty:      ['qty','quantity','amount','stock','on hand','quantity on hand'],
      unit:     ['unit','units','uom','unit of measure'],
      lowAlert: ['low','low alert','reorder','reorder point','minimum','min qty'],
    }
  },
  equipment: {
    required: ['name'],
    fields: {
      name:     ['name','equipment','description','equipment name'],
      category: ['category','type','equipment type'],
      make:     ['make','brand','manufacturer'],
      model:    ['model','model number'],
      year:     ['year'],
      serial:   ['serial','serial number','serial #','s/n'],
      vin:      ['vin','vin number'],
      plate:    ['plate','license plate','tag'],
      hours:    ['hours','engine hours','meter hours'],
      notes:    ['notes','note','comments'],
    }
  }
};

const TEMPLATES = {
  properties: "Name,Address,Phone,Notes,Services\r\nJohnson Residence,142 Oak Lane,555-1234,Gate code 4821,Mow & Edge\r\nSmith Commercial,800 Business Blvd,555-5678,Park on east side,Mow & Edge",
  crew: "Name,Phone,Role\r\nCarlos Martinez,555-0101,Crew Lead\r\nDarius Johnson,555-0102,Crew Member\r\nMiguel Rodriguez,555-0103,Driver",
  inventory: "Name,Category,Qty,Unit,Low Alert\r\nMulch - Brown,Mulch,10,yards,4\r\nRiver Rock,Rock/Gravel,20,bags,6\r\nFertilizer 32-0-8,Fertilizer,8,bags,3",
  equipment: "Name,Category,Make,Model,Year,Serial,VIN,Hours,Notes\r\nScag 52 Zero Turn,Mower,Scag,Cheetah 52,2021,SCH52V-003921,,847,Mulch blade setup\r\nFord F-250,Truck,Ford,F-250,2020,,1FT7W2BT5LED12345,,"
};

function openImport(type) {
  importState.type = type;
  resetImport();
  document.getElementById('import-title').textContent = 'Import ' + type.charAt(0).toUpperCase() + type.slice(1);
  // type pills
  document.getElementById('import-type-pills').innerHTML = IMPORT_TYPES.map(t =>
    `<button class="pill ${t===importState.type?'active':''}" onclick="setImportType('${t}')">${t.charAt(0).toUpperCase()+t.slice(1)}</button>`
  ).join('');
  openOverlay('import-overlay');
}

function setImportType(type) {
  importState.type = type;
  resetImport();
  document.getElementById('import-title').textContent = 'Import ' + type.charAt(0).toUpperCase() + type.slice(1);
  document.getElementById('import-type-pills').innerHTML = IMPORT_TYPES.map(t =>
    `<button class="pill ${t===importState.type?'active':''}" onclick="setImportType('${t}')">${t.charAt(0).toUpperCase()+t.slice(1)}</button>`
  ).join('');
}

function resetImport() {
  importState.headers = []; importState.rows = []; importState.mapped = {};
  const preview = document.getElementById('import-preview');
  const success = document.getElementById('import-success');
  const dropzone = document.getElementById('import-drop-zone');
  const nameEl = document.getElementById('import-file-name');
  const fi = document.getElementById('import-file-input');
  if (preview) preview.style.display = 'none';
  if (success) success.style.display = 'none';
  if (dropzone) dropzone.style.display = 'block';
  if (nameEl) nameEl.style.display = 'none';
  if (fi) fi.value = '';
}

// Escapes a value for safe inclusion in a CSV cell — wraps in quotes and
// doubles any internal quotes whenever the value contains a comma, quote,
// or line break (names/notes/addresses can easily contain any of these).
function csvCell(val) {
  var s = (val == null) ? '' : String(val);
  if (/[",\n\r]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function exportPropertiesCSV() {
  var props = (state.properties || []).filter(function(p){ return isListedCustomer(p) && !p.archived; }).sort(function(a,b){ return (a.name||'').localeCompare(b.name||''); });
  if (!props.length) { toast('No properties to export'); return; }

  var headers = ['Name','Address','Phone','Email','Frequency','Monthly Rate','Last Service','Next Service','Services','Route Assigned','Notes'];
  var rows = [headers.map(csvCell).join(',')];

  props.forEach(function(p) {
    var onRoutes = (state.routes||[]).filter(function(r){ return (r.stops||[]).some(function(s){ return s.propId === p.id; }); });
    var routeNames = onRoutes.map(function(r){ return r.name + (r.day?' ('+r.day+')':''); }).join('; ');
    rows.push([
      csvCell(p.name),
      csvCell(p.address),
      csvCell(p.phone),
      csvCell(p.email),
      csvCell(p.frequency || p.customFreq || ''),
      csvCell(_rateFor(p) || ''), // RATE SPLIT: merged manager rate (private first)
      csvCell(p.lastServiceDate),
      csvCell(p.nextServiceDate),
      csvCell((p.services||[]).join('; ')),
      csvCell(routeNames),
      csvCell(p.notes)
    ].join(','));
  });

  var csv = rows.join('\r\n');
  var blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }); // BOM so Excel reads UTF-8 correctly, not just plain browsers
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'properties_' + new Date().toISOString().slice(0,10) + '.csv';
  a.click();
  toast('✓ Exported ' + props.length + ' properties');
}

function downloadTemplate() {
  const csv = TEMPLATES[importState.type] || '';
  const blob = new Blob([csv], {type:'text/csv'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `diamond_${importState.type}_template.csv`;
  a.click();
}

function handleImportFile(input) {
  const file = input.files && input.files[0];
  if (!file) { console.warn('No file selected'); return; }

  // show file name immediately
  const nameEl = document.getElementById('import-file-name');
  if (nameEl) {
    nameEl.style.display = 'block';
    nameEl.textContent = '📄 ' + file.name + ' (' + (file.size/1024).toFixed(1) + ' KB)';
  }

  const ext = file.name.split('.').pop().toLowerCase();
  const isCSV = ext === 'csv';

  if (!isCSV && typeof XLSX === 'undefined') {
    alert('Excel support is loading — please wait a moment and try again, or use a CSV file.');
    return;
  }

  const reader = new FileReader();

  reader.onerror = () => {
    alert('Could not read the file. Please try again or use a different file.');
  };

  reader.onload = function(e) {
    try {
      let headers = [], rows = [];

      if (isCSV) {
        const raw = (e.target.result || '').replace(/\r\n/g,'\n').replace(/\r/g,'\n');
        const lines = raw.split('\n').filter(l => l.trim());
        if (lines.length < 2) { alert('File appears empty or has only headers. Please check your file.'); return; }
        headers = parseCSVLine(lines[0]);
        rows = lines.slice(1).map(l => parseCSVLine(l)).filter(r => r.some(c => String(c||'').trim()));
      } else {
        const wb = XLSX.read(e.target.result, { type: 'array' });
        if (!wb.SheetNames.length) { alert('Could not read the Excel file. Try saving as CSV and importing that.'); return; }
        const ws = wb.Sheets[wb.SheetNames[0]];
        const data = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
        headers = (data[0] || []).map(h => String(h || '').trim()).filter(Boolean);
        rows = data.slice(1).filter(r => Array.isArray(r) && r.some(c => String(c||'').trim()));
      }

      if (!headers.length) { alert('No column headers found. Make sure row 1 has column names.'); return; }
      if (!rows.length) { alert('No data rows found. Make sure the file has data below the header row.'); return; }

      importState.headers = headers;
      importState.rows = rows;
      autoMapColumns();
      renderImportPreview();

    } catch(err) {
      console.error('Import parse error:', err);
      alert('Error reading file: ' + err.message + '\n\nTry saving as CSV and importing that instead.');
    }
  };

  if (isCSV) reader.readAsText(file, 'UTF-8');
  else reader.readAsArrayBuffer(file);
}

function parseCSVLine(line) {
  const result = []; let cur = ''; let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { inQ = !inQ; }
    else if (ch === ',' && !inQ) { result.push(cur.trim()); cur = ''; }
    else { cur += ch; }
  }
  result.push(cur.trim());
  return result;
}

function autoMapColumns() {
  const fieldMap = FIELD_MAPS[importState.type].fields;
  const mapped = {};
  Object.entries(fieldMap).forEach(([field, aliases]) => {
    const idx = importState.headers.findIndex(h =>
      aliases.some(a => h.toLowerCase().trim() === a.toLowerCase())
    );
    if (idx >= 0) mapped[field] = idx;
  });
  importState.mapped = mapped;
}

function renderImportPreview() {
  document.getElementById('import-drop-zone').style.display = 'none';
  document.getElementById('import-preview').style.display = 'block';
  document.getElementById('import-count').textContent = importState.rows.length + ' rows found';

  // mapping display
  const fieldMap = FIELD_MAPS[importState.type].fields;
  const required = FIELD_MAPS[importState.type].required;
  let mapHtml = '';
  Object.entries(fieldMap).forEach(([field, aliases]) => {
    const isReq = required.includes(field);
    const mappedIdx = importState.mapped[field];
    const mappedCol = mappedIdx !== undefined ? importState.headers[mappedIdx] : null;
    mapHtml += `<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 10px;background:var(--bg3);border-radius:8px;margin-bottom:5px;">
      <div style="font-size:12px;font-weight:700;color:${mappedCol?'var(--text)':'var(--text4)'};">
        ${field.charAt(0).toUpperCase()+field.slice(1)}${isReq?' <span style="color:var(--red);">*</span>':''}
      </div>
      <select onchange="remapColumn('${field}',this.value)" style="background:var(--bg4);border:1px solid var(--border2);border-radius:8px;padding:4px 8px;color:var(--text);font-size:12px;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;max-width:160px;">
        <option value="">— not mapped —</option>
        ${importState.headers.map((h,i) =>
          `<option value="${i}" ${mappedIdx===i?'selected':''}>${h}</option>`
        ).join('')}
      </select>
    </div>`;
  });
  document.getElementById('import-mapping').innerHTML = mapHtml;

  // preview rows (first 5)
  const preview = importState.rows.slice(0,5);
  const nameIdx = importState.mapped['name'];
  const addrIdx = importState.mapped['address'] ?? importState.mapped['role'] ?? importState.mapped['category'];
  document.getElementById('import-preview-rows').innerHTML = preview.map((r,i) => {
    const name = nameIdx !== undefined ? (r[nameIdx]||'') : r[0]||'';
    const sub  = addrIdx !== undefined ? (r[addrIdx]||'') : '';
    return `<div style="display:flex;gap:10px;align-items:center;padding:8px 10px;background:var(--bg3);border-radius:8px;margin-bottom:5px;">
      <div style="width:22px;height:22px;border-radius:50%;background:var(--green3);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;color:#fff;flex-shrink:0;">${i+1}</div>
      <div><div style="font-size:13px;font-weight:700;">${name||'—'}</div>${sub?`<div style="font-size:11px;color:var(--text3);">${sub}</div>`:''}</div>
    </div>`;
  }).join('') + (importState.rows.length > 5 ? `<div style="font-size:12px;color:var(--text4);text-align:center;padding:6px 0;">+${importState.rows.length-5} more rows</div>` : '');
}

function remapColumn(field, idxStr) {
  if (idxStr === '') delete importState.mapped[field];
  else importState.mapped[field] = parseInt(idxStr);
  renderImportPreview();
}

function confirmImport() {
  const { type, rows, mapped } = importState;
  const nameIdx = mapped['name'];
  if (nameIdx === undefined) { toast('Map the Name column first'); return; }

  const get = (row, field) => {
    const idx = mapped[field];
    return idx !== undefined ? String(row[idx]||'').trim() : '';
  };

  // Separate into new vs duplicate records
  const newRecords = [];
  const duplicates = [];

  rows.forEach(row => {
    const name = get(row, 'name');
    if (!name) return;
    let isDup = false;
    let record = null;

    if (type === 'properties') {
      const addr = get(row,'address');
      // Check by address — same client can have multiple properties
      isDup = addr
        ? state.properties.some(p => (p.address||'').toLowerCase().trim() === addr.toLowerCase().trim())
        : state.properties.some(p => p.name.toLowerCase() === name.toLowerCase());
      record = { id:uid(), name, address:addr,
        phone:get(row,'phone'), notes:get(row,'notes'),
        services:[], frequency:'', customFreq:'', lastServiceDate:'' };
    } else if (type === 'crew') {
      isDup = state.crew.some(c => c.name.toLowerCase() === name.toLowerCase());
      record = { id:uid(), name, phone:get(row,'phone'), role:get(row,'role')||'Crew Member' };
    } else if (type === 'inventory') {
      isDup = state.inventory.some(i => i.name.toLowerCase() === name.toLowerCase());
      record = { id:uid(), name, category:get(row,'category')||'Other',
        qty:get(row,'qty')||'0', unit:get(row,'unit')||'units', lowAlert:get(row,'lowAlert')||'5' };
    } else if (type === 'equipment') {
      isDup = state.equipment.some(e => e.name.toLowerCase() === name.toLowerCase());
      record = { id:uid(), name, category:get(row,'category')||'Other',
        make:get(row,'make'), model:get(row,'model'), year:get(row,'year'),
        serial:get(row,'serial'), vin:get(row,'vin'), hours:get(row,'hours'),
        notes:get(row,'notes'), serviceLog:[] };
    }

    if (record) {
      if (isDup) duplicates.push(record);
      else newRecords.push(record);
    }
  });

  // If there are duplicates, show review screen first
  if (duplicates.length > 0) {
    showDuplicateReview(newRecords, duplicates, type);
    return;
  }

  // No duplicates — proceed directly
  proceedWithImport(newRecords, type, 0);
}

function dupReviewClose() {
  var o = document.getElementById('dup-review-overlay');
  if (o) o.remove();
}

function showDuplicateReview(newRecords, duplicates, type) {
  dupReviewClose();

  // Track checked state in a plain array - no native checkboxes
  var checked = duplicates.map(function() { return true; });

  var overlay = document.createElement('div');
  overlay.id = 'dup-review-overlay';
  overlay.className = 'overlay open';

  var sheet = document.createElement('div');
  sheet.className = 'sheet';
  overlay.appendChild(sheet);
  document.body.appendChild(overlay);

  function renderSheet() {
    sheet.innerHTML = '';

    // Header
    var hdr = document.createElement('div');
    hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;';
    var title = document.createElement('div');
    title.className = 'sheet-title';
    title.style.marginBottom = '0';
    title.textContent = 'Review Duplicates';
    var xBtn = document.createElement('button');
    xBtn.style.cssText = 'background:none;border:none;font-size:24px;cursor:pointer;color:var(--text3);padding:0;line-height:1;';
    xBtn.textContent = '✕';
    xBtn.onclick = dupReviewClose;
    hdr.appendChild(title);
    hdr.appendChild(xBtn);
    sheet.appendChild(hdr);

    // Subtitle
    var sub = document.createElement('div');
    sub.style.cssText = 'font-size:13px;color:var(--text3);margin-bottom:14px;line-height:1.4;';
    sub.textContent = duplicates.length + ' records already exist. Tap any row to skip it (turns red = will be skipped):';
    sheet.appendChild(sub);

    // Deselect all / Select all row
    var selRow = document.createElement('div');
    selRow.style.cssText = 'display:flex;gap:8px;margin-bottom:10px;';
    var selAll = document.createElement('button');
    selAll.className = 'btn-sm';
    selAll.style.cssText = 'background:rgba(74,222,128,.15);color:var(--green);border:1px solid rgba(74,222,128,.3);';
    selAll.textContent = 'Select All';
    selAll.onclick = function() { checked = checked.map(function(){return true;}); renderSheet(); };
    var deselAll = document.createElement('button');
    deselAll.className = 'btn-sm';
    deselAll.style.cssText = 'background:rgba(248,113,113,.15);color:var(--red);border:1px solid rgba(248,113,113,.3);';
    deselAll.textContent = 'Skip All';
    deselAll.onclick = function() { checked = checked.map(function(){return false;}); renderSheet(); };
    selRow.appendChild(selAll);
    selRow.appendChild(deselAll);
    sheet.appendChild(selRow);

    // Duplicate rows
    duplicates.forEach(function(r, i) {
      var row = document.createElement('div');
      var isChecked = checked[i];
      row.style.cssText = 'display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;margin-bottom:8px;cursor:pointer;' +
        (isChecked
          ? 'background:var(--bg3);border:2px solid var(--border2);'
          : 'background:rgba(248,113,113,.08);border:2px solid rgba(248,113,113,.4);');

      // Toggle indicator (replaces checkbox)
      var toggle = document.createElement('div');
      toggle.style.cssText = 'width:24px;height:24px;min-width:24px;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:800;flex-shrink:0;' +
        (isChecked
          ? 'background:var(--green);color:#fff;'
          : 'background:rgba(248,113,113,.3);color:var(--red);');
      toggle.textContent = isChecked ? '✓' : '✕';

      var info = document.createElement('div');
      info.style.flex = '1';
      var name = document.createElement('div');
      name.style.cssText = 'font-size:13px;font-weight:700;' + (isChecked ? '' : 'color:var(--text3);text-decoration:line-through;');
      name.textContent = r.name;
      info.appendChild(name);
      if (r.address) {
        var addr = document.createElement('div');
        addr.style.cssText = 'font-size:11px;color:var(--text3);margin-top:2px;';
        addr.textContent = r.address;
        info.appendChild(addr);
      }

      var label = document.createElement('div');
      label.style.cssText = 'font-size:10px;font-weight:700;letter-spacing:.5px;flex-shrink:0;' +
        (isChecked ? 'color:var(--green);' : 'color:var(--red);');
      label.textContent = isChecked ? 'IMPORT' : 'SKIP';

      row.appendChild(toggle);
      row.appendChild(info);
      row.appendChild(label);

      row.onclick = (function(idx) {
        return function() { checked[idx] = !checked[idx]; renderSheet(); };
      })(i);

      sheet.appendChild(row);
    });

    // New records section
    if (newRecords.length) {
      var newHdr = document.createElement('div');
      newHdr.style.cssText = 'font-size:11px;font-weight:800;color:var(--green);letter-spacing:1px;margin:14px 0 8px;';
      newHdr.textContent = '✓ NEW (' + newRecords.length + ') — always imported';
      sheet.appendChild(newHdr);
      newRecords.slice(0, 5).forEach(function(r) {
        var d = document.createElement('div');
        d.style.cssText = 'font-size:12px;color:var(--text2);padding:3px 0 3px 4px;';
        d.textContent = r.name;
        sheet.appendChild(d);
      });
      if (newRecords.length > 5) {
        var more = document.createElement('div');
        more.style.cssText = 'font-size:11px;color:var(--text4);';
        more.textContent = '+' + (newRecords.length - 5) + ' more';
        sheet.appendChild(more);
      }
    }

    // Footer
    var footer = document.createElement('div');
    footer.style.cssText = 'display:flex;gap:8px;margin-top:16px;';

    var selectedCount = checked.filter(Boolean).length;
    var importBtn = document.createElement('button');
    importBtn.className = 'btn btn-green';
    importBtn.style.flex = '1';
    importBtn.textContent = 'Import ' + (newRecords.length + selectedCount) + ' Records';
    importBtn.onclick = function() {
      var selectedDups = duplicates.filter(function(r, i) { return checked[i]; });
      var allToImport = newRecords.concat(selectedDups);
      dupReviewClose();
      if (!allToImport.length) { toast('Nothing selected to import'); return; }
      proceedWithImport(allToImport, type, duplicates.length - selectedDups.length);
    };

    var cancelBtn = document.createElement('button');
    cancelBtn.className = 'btn btn-outline';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.onclick = dupReviewClose;

    footer.appendChild(importBtn);
    footer.appendChild(cancelBtn);
    sheet.appendChild(footer);
  }

  renderSheet();
}


function proceedWithImport(pending, type, skippedCount) {
  if (!pending.length) { toast('No records to import'); return; }

  if (type === 'properties') {
    closeOverlay('import-overlay');
    openPostImportWizard(pending, skippedCount);
  } else {
    if (type === 'crew')      { state.crew      = [...state.crew,      ...pending]; gsPushAll('crew', state.crew); }
    if (type === 'inventory') { state.inventory = [...state.inventory, ...pending]; gsPushAll('inventory', state.inventory); }
    if (type === 'equipment') { state.equipment = [...state.equipment, ...pending]; gsPushAll('equipment', state.equipment); }
    save();
    closeOverlay('import-overlay');
    document.getElementById('import-preview').style.display = 'none';
    document.getElementById('import-success').style.display = 'block';
    document.getElementById('import-success-msg').textContent =
      '✓ ' + pending.length + ' ' + type + ' imported!' + (skippedCount ? ' (' + skippedCount + ' duplicates skipped)' : '');
    const refreshes = { crew:renderCrew, inventory:renderInventory, equipment:renderEquipment };
    refreshes[type]?.();
    renderDashboard();
    resetImport();
  }
}

// ─── POST-IMPORT PROPERTY WIZARD ──────────────────────────────────────────
let wizardProps   = [];   // properties being configured
let wizardIdx     = 0;    // current property index
let wizardSkipped = 0;    // duplicates skipped

function openPostImportWizard(props, skipped) {
  wizardProps   = props.map(p => ({ ...p })); // clone
  wizardIdx     = 0;
  wizardSkipped = skipped;
  showWizardStep();
}

function showWizardStep() {
  document.getElementById('import-wizard')?.remove();
  if (wizardIdx >= wizardProps.length) { finishWizard(); return; }

  const p     = wizardProps[wizardIdx];
  const total = wizardProps.length;
  const pct   = Math.round((wizardIdx / total) * 100);

  const panel = document.createElement('div');
  panel.id    = 'import-wizard';
  panel.style.cssText = 'position:fixed;inset:0;z-index:600;background:var(--bg);display:flex;flex-direction:column;max-width:480px;margin:0 auto;';

  // ── header ──────────────────────────────────────────────────────────────
  const header = document.createElement('div');
  header.style.cssText = 'background:var(--bg2);padding:calc(14px + var(--safe-top)) 16px 14px;border-bottom:1px solid var(--border);flex-shrink:0;';
  const hRow = document.createElement('div');
  hRow.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;';
  hRow.innerHTML = '<div style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif,sans-serif;font-size:16px;font-weight:800;">Setup Properties</div>' +
    '<div style="font-size:12px;color:var(--text3);font-weight:700;">' + (wizardIdx+1) + ' of ' + total + '</div>';
  const progBar = document.createElement('div');
  progBar.style.cssText = 'background:var(--bg4);border-radius:6px;height:6px;overflow:hidden;';
  progBar.innerHTML = '<div style="height:100%;width:' + pct + '%;background:linear-gradient(90deg,var(--green3),var(--lime));transition:width .4s;"></div>';
  header.appendChild(hRow);
  header.appendChild(progBar);
  panel.appendChild(header);

  // ── scrollable content ───────────────────────────────────────────────────
  const body = document.createElement('div');
  body.style.cssText = 'flex:1;overflow-y:auto;padding:16px;-webkit-overflow-scrolling:touch;';

  // property card
  const propCard = document.createElement('div');
  propCard.style.cssText = 'background:linear-gradient(135deg,var(--bg3),var(--bg2));border-radius:16px;padding:16px;border:1px solid var(--border);margin-bottom:16px;';
  propCard.innerHTML =
    '<div style="font-size:11px;color:var(--text3);letter-spacing:1px;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif,sans-serif;margin-bottom:4px;">PROPERTY</div>' +
    '<div style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif,sans-serif;font-size:18px;font-weight:800;">' + (p.name||'') + '</div>' +
    (p.address ? '<div style="font-size:12px;color:var(--text3);margin-top:4px;">📍 ' + p.address + '</div>' : '') +
    (p.phone   ? '<div style="font-size:12px;color:var(--text3);margin-top:2px;">📞 ' + p.phone   + '</div>' : '');
  body.appendChild(propCard);

  // frequency card
  const freqCard = document.createElement('div');
  freqCard.className = 'card';
  freqCard.style.marginBottom = '14px';
  const freqTitle = document.createElement('div');
  freqTitle.className = 'sec-title';
  freqTitle.textContent = 'Service Frequency';
  freqCard.appendChild(freqTitle);
  const freqGrid = document.createElement('div');
  freqGrid.id = 'wiz-freq-grid';
  freqGrid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;';
  ['Weekly','2x Per Week','Bi-Weekly','Monthly','2x Per Month','Quarterly','As Needed','Custom'].forEach(function(f) {
    const btn = document.createElement('button');
    btn.style.cssText = 'padding:10px 8px;border-radius:10px;font-size:12px;font-weight:700;background:var(--bg4);border:1px solid var(--border2);color:var(--text3);cursor:pointer;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif,sans-serif;transition:all .15s;';
    btn.dataset.freq = f;
    btn.textContent = f;
    btn.onclick = function() { wizSelectFreq(f, btn); };
    freqGrid.appendChild(btn);
  });
  freqCard.appendChild(freqGrid);
  const customWrap = document.createElement('div');
  customWrap.id = 'wiz-custom-freq';
  customWrap.style.display = 'none';
  customWrap.style.marginTop = '10px';
  const customInput = document.createElement('input');
  customInput.className = 'inp';
  customInput.id = 'wiz-custom-freq-input';
  customInput.placeholder = 'e.g. Every 10 days, Twice yearly...';
  customWrap.appendChild(customInput);
  freqCard.appendChild(customWrap);
  body.appendChild(freqCard);

  // services card
  const svcCard = document.createElement('div');
  svcCard.className = 'card';
  svcCard.style.marginBottom = '14px';
  const svcTitle = document.createElement('div');
  svcTitle.className = 'sec-title';
  svcTitle.textContent = 'Services';
  svcCard.appendChild(svcTitle);
  const svcGrid = document.createElement('div');
  svcGrid.id = 'wiz-services-grid';
  svcGrid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;';
  (SERVICES||[]).forEach(function(s) {
    const btn = document.createElement('button');
    btn.style.cssText = 'padding:9px 8px;border-radius:10px;font-size:11px;font-weight:700;text-align:left;background:var(--bg4);border:1px solid var(--border2);color:var(--text3);cursor:pointer;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif,sans-serif;display:flex;align-items:center;gap:6px;';
    btn.dataset.svc = s;
    btn.innerHTML = '<span>○</span>' + s;
    btn.onclick = function() { wizToggleService(s, btn); };
    svcGrid.appendChild(btn);
  });
  svcCard.appendChild(svcGrid);
  body.appendChild(svcCard);

  // notes card
  const notesCard = document.createElement('div');
  notesCard.className = 'card';
  notesCard.style.marginBottom = '14px';
  notesCard.innerHTML = '<div class="sec-title">Notes <span style="font-weight:400;color:var(--text4);">(optional)</span></div>';
  const notesTA = document.createElement('textarea');
  notesTA.className = 'inp';
  notesTA.id = 'wiz-notes';
  notesTA.rows = 2;
  notesTA.placeholder = 'Gate code, dog in yard, special instructions...';
  notesTA.value = p.notes || '';
  notesCard.appendChild(notesTA);
  body.appendChild(notesCard);
  panel.appendChild(body);

  // ── footer ───────────────────────────────────────────────────────────────
  const footer = document.createElement('div');
  footer.style.cssText = 'padding:12px 16px;padding-bottom:calc(12px + var(--safe-bottom));border-top:1px solid var(--border);background:var(--bg2);display:flex;flex-direction:column;gap:8px;';

  const nextBtn = document.createElement('button');
  nextBtn.className = 'btn btn-green';
  nextBtn.style.fontSize = '15px';
  nextBtn.style.fontWeight = '800';
  nextBtn.textContent = wizardIdx < total - 1 ? 'Save & Next →' : '✓ Finish & Import All';
  nextBtn.onclick = wizNext;

  const rowDiv = document.createElement('div');
  rowDiv.style.cssText = 'display:flex;gap:8px;';
  const skipBtn = document.createElement('button');
  skipBtn.className = 'btn btn-outline';
  skipBtn.style.fontSize = '13px';
  skipBtn.textContent = 'Skip this one';
  skipBtn.onclick = wizSkipOne;
  rowDiv.appendChild(skipBtn);
  if (wizardIdx > 0) {
    const backBtn = document.createElement('button');
    backBtn.className = 'btn btn-outline';
    backBtn.style.cssText = 'font-size:13px;flex:0.5;';
    backBtn.textContent = '← Back';
    backBtn.onclick = wizBack;
    rowDiv.appendChild(backBtn);
  }
  const countDiv = document.createElement('div');
  countDiv.style.cssText = 'text-align:center;font-size:11px;color:var(--text4);';
  countDiv.textContent = (total - wizardIdx - 1) + ' more to configure after this';

  footer.appendChild(nextBtn);
  footer.appendChild(rowDiv);
  footer.appendChild(countDiv);
  panel.appendChild(footer);

  document.getElementById('app').appendChild(panel);

  // restore previously selected values if user went back
  if (p.frequency) {
    const freqBtn = panel.querySelector('[data-freq="' + p.frequency + '"]');
    if (freqBtn) wizSelectFreq(p.frequency, freqBtn);
    if (p.frequency === 'Custom' && p.customFreq) {
      const ci = document.getElementById('wiz-custom-freq-input');
      if (ci) ci.value = p.customFreq;
    }
  }
  if (p.services && p.services.length) {
    p.services.forEach(function(svc) {
      const btn = panel.querySelector('[data-svc="' + svc + '"]');
      if (btn) wizToggleService(svc, btn, true);
    });
  }
}


function wizSelectFreq(freq, btn) {
  // deselect all
  document.querySelectorAll('#wiz-freq-grid button').forEach(b => {
    b.style.background  = 'var(--bg4)';
    b.style.borderColor = 'var(--border2)';
    b.style.color       = 'var(--text3)';
  });
  // select clicked
  btn.style.background  = 'linear-gradient(135deg,var(--green3),var(--green2))';
  btn.style.borderColor = 'var(--green)';
  btn.style.color       = '#fff';
  wizardProps[wizardIdx].frequency = freq;
  // show/hide custom input
  const customWrap = document.getElementById('wiz-custom-freq');
  if (customWrap) customWrap.style.display = freq === 'Custom' ? 'block' : 'none';
}

function wizToggleService(svc, btn, forceOn) {
  const isOn = forceOn !== undefined ? forceOn : !btn.dataset.selected;
  btn.dataset.selected = isOn ? '1' : '';
  btn.style.background  = isOn ? 'rgba(74,222,128,.15)' : 'var(--bg4)';
  btn.style.borderColor = isOn ? 'var(--green)' : 'var(--border2)';
  btn.style.color       = isOn ? 'var(--green)' : 'var(--text3)';
  btn.querySelector('span').textContent = isOn ? '✓' : '○';
  // update wizardProps
  const prop = wizardProps[wizardIdx];
  if (!prop.services) prop.services = [];
  if (isOn) { if (!prop.services.includes(svc)) prop.services.push(svc); }
  else { prop.services = prop.services.filter(s => s !== svc); }
}

function wizSaveCurrent() {
  const prop = wizardProps[wizardIdx];
  prop.notes     = document.getElementById('wiz-notes')?.value || '';
  prop.frequency = document.querySelector('#wiz-freq-grid button[style*="green3"]')?.dataset?.freq ||
                   document.querySelector('#wiz-freq-grid button[style*="green2"]')?.dataset?.freq ||
                   prop.frequency || '';
  if (prop.frequency === 'Custom') {
    prop.customFreq = document.getElementById('wiz-custom-freq-input')?.value || '';
  }
  // services already saved via wizToggleService
}

function wizNext() {
  wizSaveCurrent();
  wizardIdx++;
  showWizardStep();
}

function wizBack() {
  wizSaveCurrent();
  wizardIdx = Math.max(0, wizardIdx - 1);
  showWizardStep();
}

function wizSkipOne() {
  wizardProps.splice(wizardIdx, 1);
  if (wizardIdx >= wizardProps.length) {
    if (wizardProps.length === 0) { document.getElementById('import-wizard')?.remove(); return; }
    wizardIdx = wizardProps.length - 1;
  }
  showWizardStep();
}

function finishWizard() {
  document.getElementById('import-wizard')?.remove();
  if (!wizardProps.length) { toast('No properties to import'); return; }

  // Add all to state
  state.properties = [...state.properties, ...wizardProps];
  save();
  renderProperties();
  renderDashboard();

  // Show saving indicator
  const saving = document.createElement('div');
  saving.id = 'saving-indicator';
  saving.style.cssText = 'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);' +
    'background:var(--bg2);border:1px solid var(--border);border-radius:20px;' +
    'padding:10px 20px;font-size:13px;font-weight:700;color:var(--blue);z-index:999;white-space:nowrap;';
  saving.textContent = '⟳ Saving to Firebase...';
  document.getElementById('app').appendChild(saving);

  // Save all new properties to Firestore in batches
  (async () => {
    const BATCH = 20;
    for (let i = 0; i < wizardProps.length; i += BATCH) {
      const chunk = wizardProps.slice(i, i + BATCH);
      saving.textContent = '⟳ Saving ' + Math.min(i + BATCH, wizardProps.length) + ' of ' + wizardProps.length + '...';
      // Write each in chunk using gsSave (handles auth queue automatically)
      chunk.forEach(function(prop) { gsSave('properties', prop); });
      // Small delay between batches to avoid rate limits
      if (i + BATCH < wizardProps.length) await new Promise(r => setTimeout(r, 400));
    }
    saving.textContent = '✓ All ' + wizardProps.length + ' properties saved!';
    saving.style.color = 'var(--green)';
    saving.style.borderColor = 'rgba(74,222,128,.3)';
    setTimeout(() => saving.remove(), 3000);
  })();

  // show success message
  const successPanel = document.createElement('div');
  successPanel.style.cssText = 'position:fixed;inset:0;z-index:600;background:var(--bg);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:32px 24px;max-width:480px;margin:0 auto;text-align:center;';
  successPanel.innerHTML = `
    <div style="font-size:64px;margin-bottom:16px;">🎉</div>
    <div style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;font-size:22px;font-weight:800;margin-bottom:8px;">Import Complete!</div>
    <div style="font-size:14px;color:var(--text3);line-height:1.6;margin-bottom:8px;">
      <strong style="color:var(--green);">${wizardProps.length} properties</strong> added successfully.
      ${wizardSkipped ? `<br/>${wizardSkipped} skipped (duplicates).` : ''}
    </div>
    <div style="font-size:13px;color:var(--text3);margin-bottom:24px;">
      All services and frequencies have been saved. You can edit any property individually at any time.
    </div>
    <button class="btn btn-green" onclick="this.parentElement.remove();switchTab('properties');"
      style="max-width:300px;width:100%;font-size:15px;">View Properties →</button>`;
  document.getElementById('app').appendChild(successPanel);
}
