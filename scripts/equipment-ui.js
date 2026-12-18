/* Diamond Landscapes — equipment-ui
   Classic script, shared globals, no build step. Loaded from index.html. */
// ─── EQUIPMENT ────────────────────────────────────────────────────────────
const EQ_CATS = ['All','Mower','Truck','Trailer','Handheld Tool','Blower','Trimmer','Edger','Chainsaw','Sprayer','Other'];
const EQ_ICONS = {Mower:'🌿',Truck:'🚛',Trailer:'🚜','Handheld Tool':'🔧',Blower:'💨',Trimmer:'✂️',Edger:'⚙️',Chainsaw:'🪚',Sprayer:'💦',Other:'📦'};

// Same flag properties already use. A missing field means active, so
// existing machines are left alone. 'true' is accepted the same way the
// property directory skips archived rows.
function eqIsArchived(e) {
  return !!(e && (e.archived === true || e.archived === 'true'));
}

function setEqView(view) {
  window._eqView = view === 'archived' ? 'archived' : 'active';
  renderEquipment();
}

function renderEquipment() {
  // category pills
  document.getElementById('eq-cat-pills').innerHTML = EQ_CATS.map(c =>
    `<button class="pill ${c===state.eqCategory?'active':''}" onclick="setEqCat('${c}')">${c}</button>`
  ).join('');

  var eqViewPills = document.getElementById('eq-view-pills');
  var eqView = state.role === 'manager' ? (window._eqView || 'active') : 'active';
  if (eqViewPills) eqViewPills.style.display = state.role === 'manager' ? '' : 'none';
  document.getElementById('eq-view-active')?.classList.toggle('active', eqView === 'active');
  document.getElementById('eq-view-archived')?.classList.toggle('active', eqView === 'archived');

  const allEq = state.equipment || [];
  const activeEq = allEq.filter(function(e) { return !eqIsArchived(e); });
  const inView = allEq.filter(function(e) { return eqView === 'archived' ? eqIsArchived(e) : !eqIsArchived(e); });
  const filtered = state.eqCategory === 'All' ? inView : inView.filter(e => e.category === state.eqCategory);

  // alert banner — archived machines are not service-due
  const today = new Date();
  const due = activeEq.filter(e => {
    if (e.nextService && new Date(e.nextService) <= new Date(today.getTime() + 7*24*60*60*1000)) return true;
    if (e.regExp && new Date(e.regExp) <= new Date(today.getTime() + 30*24*60*60*1000)) return true;
    if (e.insuranceExp && new Date(e.insuranceExp) <= new Date(today.getTime() + 30*24*60*60*1000)) return true;
    return false;
  });
  const banner = document.getElementById('eq-alert-banner');
  if (due.length) {
    banner.style.display = 'block';
    document.getElementById('eq-alert-list').innerHTML = due.map(e => {
      const reasons = [];
      if (e.nextService && new Date(e.nextService) <= new Date(today.getTime()+7*24*60*60*1000)) reasons.push('Service due ' + fmtDate(e.nextService));
      if (e.regExp && new Date(e.regExp) <= new Date(today.getTime()+30*24*60*60*1000)) reasons.push('Registration expires ' + fmtDate(e.regExp));
      if (e.insuranceExp && new Date(e.insuranceExp) <= new Date(today.getTime()+30*24*60*60*1000)) reasons.push('Insurance expires ' + fmtDate(e.insuranceExp));
      return `<div style="margin-bottom:4px;"><strong>${e.name}</strong> — ${reasons.join(' · ')}</div>`;
    }).join('');
  } else { banner.style.display = 'none'; }

  const el = document.getElementById('equipment-list');
  if (!filtered.length) {
    var emptyMsg = eqView === 'archived'
      ? (state.eqCategory === 'All' ? 'No archived equipment.' : 'No archived ' + state.eqCategory + ' equipment.')
      : (state.eqCategory === 'All' ? 'No equipment added yet. Tap + Add to start.' : 'No ' + state.eqCategory + ' equipment added.');
    el.innerHTML = `<div class="card" style="text-align:center;color:var(--text4);font-size:13px;">${emptyMsg}</div>`;
    return;
  }
  el.innerHTML = filtered.map(e => {
    const serviceStatus = getServiceStatus(e);
    const regStatus = getRegStatus(e);
    return `<div class="card" style="cursor:pointer;margin-bottom:10px;" onclick="openEqDetail('${e.id}')">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">
        <div style="display:flex;gap:10px;align-items:center;flex:1;">
          ${e.photo
            ? `<img src="${e.photo}" referrerpolicy="no-referrer" style="width:48px;height:48px;border-radius:10px;object-fit:cover;flex-shrink:0;" onclick="event.stopPropagation();window._showEqPhoto('${e.id}')" />`
            : `<div style="font-size:28px;">${EQ_ICONS[e.category]||'📦'}</div>`}
          <div style="flex:1;">
            <div style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;">${e.name}</div>
            <div style="font-size:12px;color:var(--text3);margin-top:2px;">${[e.year,e.make,e.model].filter(Boolean).join(' ')}</div>
            ${e.assignedCrew?`<div style="font-size:11px;color:var(--teal);margin-top:2px;">👷 ${e.assignedCrew}</div>`:''}
            ${eqIsArchived(e)?`<div style="font-size:11px;color:var(--yellow);margin-top:2px;">📦 Archived${e.archivedAt?' · '+e.archivedAt:''}</div>`:''}
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end;">
          <span class="badge badge-${serviceStatus.color}">${serviceStatus.label}</span>
          ${regStatus?`<span class="badge badge-${regStatus.color}">${regStatus.label}</span>`:''}
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;font-size:11px;">
        ${e.serial?`<div style="background:var(--bg4);border-radius:6px;padding:5px 8px;"><div style="color:var(--text4);">SERIAL</div><div style="color:var(--text2);font-family:'JetBrains Mono',monospace;">${e.serial}</div></div>`:''}
        ${e.hours?`<div style="background:var(--bg4);border-radius:6px;padding:5px 8px;"><div style="color:var(--text4);">HOURS</div><div style="color:var(--text2);font-weight:700;">${e.hours}h</div></div>`:''}
        ${e.nextService?`<div style="background:var(--bg4);border-radius:6px;padding:5px 8px;"><div style="color:var(--text4);">NEXT SVC</div><div style="color:${serviceStatus.color==='red'?'var(--red)':serviceStatus.color==='yellow'?'var(--yellow)':'var(--text2)'};">${fmtDate(e.nextService)}</div></div>`:''}
      </div>
    </div>`;
  }).join('');
}

function setEqCat(c) { state.eqCategory = c; renderEquipment(); }

function fmtDate(d) {
  if (!d) return '—';
  const dt = new Date(d + 'T00:00:00');
  return dt.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
}

// Handles both ISO timestamps (2026-05-31T04:00:00.000Z) and plain date strings
function fmtWODate(d) {
  if (!d) return '';
  // Already a clean display date like "Jun 5, 2026" or "6/5/2026"
  if (!/T|Z/.test(d) && isNaN(Number(d))) return d;
  try {
    var dt = new Date(d);
    if (isNaN(dt.getTime())) return d;
    return dt.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
  } catch(e) { return d; }
}

// Parse a date string safely regardless of locale format
// Handles: MM/DD/YYYY, DD/MM/YYYY, ISO, "Jun 5, 2026", "6/25/2026" etc.
function parseSafeDate(d) {
  if (!d) return null;
  // ISO format — parse directly
  if (/^\d{4}-\d{2}-\d{2}/.test(d)) return new Date(d);
  // Text format like "Jun 5, 2026" — parse directly
  var dt = new Date(d);
  if (!isNaN(dt.getTime())) return dt;
  // Try swapping day/month for DD/MM/YYYY like "25/6/2026"
  var parts = d.split('/');
  if (parts.length === 3) {
    var swapped = new Date(parts[2] + '/' + parts[1] + '/' + parts[0]);
    if (!isNaN(swapped.getTime())) return swapped;
  }
  return null;
}

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const diff = new Date(dateStr + 'T00:00:00') - new Date();
  return Math.ceil(diff / (1000*60*60*24));
}

function getServiceStatus(e) {
  if (!e.nextService) return {color:'blue',label:'No Schedule'};
  const d = daysUntil(e.nextService);
  if (d < 0)  return {color:'red',   label:'⚠ Overdue'};
  if (d <= 7)  return {color:'red',   label:'Due in '+d+'d'};
  if (d <= 30) return {color:'yellow',label:'Due in '+d+'d'};
  return {color:'green',label:'✓ Current'};
}

function getRegStatus(e) {
  if (!e.regExp && !e.insuranceExp) return null;
  const rd = e.regExp ? daysUntil(e.regExp) : null;
  const id = e.insuranceExp ? daysUntil(e.insuranceExp) : null;
  const worst = [rd,id].filter(x=>x!==null).sort((a,b)=>a-b)[0];
  if (worst === null) return null;
  if (worst < 0)  return {color:'red',   label:'Reg/Ins Expired'};
  if (worst <= 30) return {color:'orange',label:'Reg/Ins: '+worst+'d'};
  return null;
}

function openEqDetail(id) {
  const e = state.equipment.find(x => x.id === id);
  if (!e) return;
  document.getElementById('ep-title').textContent = (EQ_ICONS[e.category]||'') + ' ' + e.name;
  const svc = getServiceStatus(e);
  const reg = getRegStatus(e);

  const infoRow = (label, val, color) => val
    ? `<div><div style="font-size:10px;color:var(--text3);letter-spacing:1px;">${label}</div>
       <div style="font-size:13px;font-weight:700;color:${color||'var(--text)'};">${val}</div></div>`
    : '';

  let html = `
    <div style="display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap;">
      <span class="badge badge-${svc.color}">${svc.label}</span>
      ${reg?`<span class="badge badge-${reg.color}">${reg.label}</span>`:''}
      <span class="badge badge-blue">${e.category}</span>
    </div>

    ${e.photo ? `<div style="margin-bottom:14px;">
      <img src="${e.photo}" referrerpolicy="no-referrer" style="width:100%;max-height:200px;object-fit:cover;border-radius:12px;cursor:pointer;" onclick="window._showEqPhoto('${id}')" />
    </div>` : `<div style="margin-bottom:14px;">
      <label id="eq-add-photo-zone" style="display:flex;align-items:center;gap:10px;background:var(--bg3);border:1px dashed var(--border2);border-radius:10px;padding:12px 16px;cursor:pointer;">
        <span style="font-size:20px;">📷</span>
        <span id="eq-add-photo-label" style="font-size:13px;color:var(--text3);">Add equipment photo</span>
        <input type="file" id="eq-add-photo-input" accept="image/*" capture="environment" style="display:none;"/>
      </label>
      <img id="eq-add-photo-preview" style="display:none;width:100%;max-height:160px;object-fit:cover;border-radius:10px;margin-top:8px;"/>
    </div>`}


    <div class="card" style="margin-bottom:12px;">
      <div class="sec-title">Identity</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
        ${infoRow('MAKE',e.make)}
        ${infoRow('MODEL',e.model)}
        ${infoRow('YEAR',e.year)}
        ${infoRow('SERIAL #',e.serial,'var(--teal)')}
        ${infoRow('VIN',e.vin,'var(--teal)')}
        ${infoRow('LICENSE PLATE',e.plate)}
        ${infoRow('ASSIGNED TO',e.assignedCrew,'var(--green)')}
        ${infoRow('MILEAGE',e.mileage?e.mileage+' mi':null)}
      </div>
      ${e.notes?`<div style="background:rgba(250,204,21,.08);border:1px solid rgba(250,204,21,.2);border-radius:8px;padding:10px;font-size:12px;color:var(--yellow);margin-top:12px;">📝 ${e.notes}</div>`:''}
    </div>


    <div class="card" style="margin-bottom:12px;">
      <div class="sec-title">Service Schedule</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">
        ${infoRow('LAST SERVICED',fmtDate(e.lastService))}
        ${infoRow('NEXT SERVICE',fmtDate(e.nextService),svc.color==='red'?'var(--red)':svc.color==='yellow'?'var(--yellow)':'var(--green)')}
        ${infoRow('CURRENT HOURS',e.hours?e.hours+'h':null)}
        ${infoRow('SERVICE INTERVAL',e.serviceInterval?'Every '+e.serviceInterval+'h':null)}
        ${infoRow('TIRES CHANGED',fmtDate(e.tiresChanged))}
        ${infoRow('OIL LAST CHANGED',fmtDate(e.oilChanged))}
      </div>
      <button class="btn btn-green" onclick="openLogService('${id}')" style="font-size:13px;">+ Log Service</button>
    </div>


    ${(e.regExp||e.insuranceExp) ? `
    <div class="card" style="margin-bottom:12px;">
      <div class="sec-title">Registration & Insurance</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
        ${infoRow('REG. EXPIRES',fmtDate(e.regExp), daysUntil(e.regExp)<=30?'var(--red)':'var(--text)')}
        ${infoRow('INSURANCE EXP.',fmtDate(e.insuranceExp), daysUntil(e.insuranceExp)<=30?'var(--red)':'var(--text)')}
      </div>
    </div>` : ''}


    <div class="card" style="margin-bottom:12px;">
      <div class="sec-title">Service History</div>
      ${(e.serviceLog||[]).length
        ? [...(e.serviceLog)].reverse().map(l => `
          <div class="card-flat" style="margin-bottom:6px;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;">
              <div>
                <div style="font-size:13px;font-weight:700;">${l.type}</div>
                <div style="font-size:12px;color:var(--text3);margin-top:2px;">${l.note||''}</div>
                ${l.hours?`<div style="font-size:11px;color:var(--teal);">Hours: ${l.hours}</div>`:''}
              </div>
              <div style="text-align:right;">
                <div style="font-size:12px;color:var(--text3);">${l.date}</div>
                <div style="font-size:11px;color:var(--text4);">${l.by||''}</div>
              </div>
            </div>
            ${l.cost?`<div style="font-size:12px;color:var(--yellow);margin-top:4px;">💰 Cost: $${l.cost}</div>`:''}
          </div>`).join('')
        : '<div style="font-size:13px;color:var(--text4);">No service logged yet</div>'}
    </div>

    <div style="display:flex;gap:10px;margin-bottom:12px;">
      <button class="btn btn-outline" onclick="openEditEquipment('${id}')" style="font-size:13px;">✏️ Edit</button>
      <button class="btn btn-red" onclick="deleteEquipment('${id}')" style="font-size:13px;">Delete</button>
    </div>

    ${state.role === 'manager' ? (
      eqIsArchived(e)
        ? `<div style="background:rgba(210,153,34,.08);border:1px solid rgba(210,153,34,.25);border-radius:10px;padding:12px;margin-bottom:16px;">
            <div style="font-size:12px;font-weight:700;color:var(--yellow);margin-bottom:8px;">📦 Archived${e.archivedAt?' · '+e.archivedAt:''}</div>
            <button class="btn btn-green" onclick="unarchiveEquipment('${id}')" style="font-size:13px;">↩ Unarchive</button>
          </div>`
        : `<button class="btn" onclick="openArchiveEquipment('${id}')" style="font-size:13px;margin-bottom:16px;background:rgba(210,153,34,.1);border:1px solid rgba(210,153,34,.3);color:var(--yellow);">📦 Archive</button>`
    ) : ''}`;

  document.getElementById('ep-body').innerHTML = html;
  openPanel('eq-panel');

  // Wire add-photo input if no photo exists yet
  var eqPhotoInp = document.getElementById('eq-add-photo-input');
  if (eqPhotoInp) {
    eqPhotoInp.addEventListener('change', function() {
      var file=this.files[0]; if(!file) return;
      readFileAsDataUrl(file, function(dataUrl) {
        if(!dataUrl) return;
        compressPhoto(dataUrl, 1200, 0.90, function(compressed) {
          var prev=document.getElementById('eq-add-photo-preview');
          if(prev){prev.src=compressed;prev.style.display='block';}
          document.getElementById('eq-add-photo-label').textContent='Uploading...';
          var storagePath='photos/equipment/'+id+'_'+Date.now()+'.jpg';
          uploadPhotoToStorage(compressed, storagePath,
            function(url) {
              var eq=(state.equipment||[]).find(function(x){return x.id===id;});
              if(eq){eq.photo=url;saveAndSync('equipment',eq);}
              renderEquipment(); openEqDetail(id); toast('Photo saved ✓');
            },
            function() { toast('Photo upload failed'); }
          );
        });
      });
    });
  }
}

// Equipment photo lightbox
window._showEqPhoto = function(id) {
  var e=(state.equipment||[]).find(function(x){return x.id===id;});
  if(!e||!e.photo)return;
  var ex=document.getElementById('eq-photo-lightbox'); if(ex)ex.remove();
  var lb=document.createElement('div'); lb.id='eq-photo-lightbox';
  lb.style.cssText='position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;';
  lb.innerHTML='<div style="font-size:15px;font-weight:700;color:#fff;margin-bottom:12px;">'+e.name+'</div>'
    +'<img src="'+e.photo+'" referrerpolicy="no-referrer" style="max-width:100%;max-height:70vh;border-radius:12px;object-fit:contain;"/>'
    +'<button style="margin-top:16px;padding:10px 28px;border-radius:10px;background:rgba(255,255,255,.15);border:1px solid rgba(255,255,255,.3);color:#fff;font-size:14px;font-weight:700;cursor:pointer;">Close</button>';
  lb.querySelector('button').addEventListener('click',function(){lb.remove();});
  lb.addEventListener('click',function(e){if(e.target===lb)lb.remove();});
  document.body.appendChild(lb);
};

function openLogService(eqId) {
  const sheet = document.createElement('div');
  sheet.id = 'log-svc-sheet';
  sheet.className = 'overlay open';
  sheet.innerHTML = `<div class="sheet">
    <div class="sheet-title">Log Service</div>
    <div style="display:flex;flex-direction:column;gap:10px;">
      <select class="inp" id="ls-type">
        <option>Oil Change</option><option>Blade Sharpening</option><option>Blade Replacement</option>
        <option>Air Filter</option><option>Spark Plug</option><option>Tire Change</option>
        <option>Belt Replacement</option><option>Full Service</option><option>Registration Renewal</option>
        <option>Insurance Renewal</option><option>Fluid Top-Off</option><option>Battery</option>
        <option>Inspection</option><option>Repair</option><option>Other</option>
      </select>
      <input class="inp" id="ls-date" type="date" value="${new Date().toISOString().slice(0,10)}"/>
      <input class="inp" id="ls-hours" type="number" placeholder="Hours at service (if applicable)"/>
      <input class="inp" id="ls-cost" type="number" placeholder="Cost ($)"/>
      <input class="inp" id="ls-by" placeholder="Serviced by"/>
      <input class="inp" id="ls-next" type="date" placeholder="Next service due date"/>
      <textarea class="inp" id="ls-note" placeholder="Notes (parts replaced, shop, etc.)" rows="2"></textarea>
      <button class="btn btn-green" onclick="submitLogService('${eqId}')">Save Service Log</button>
      <button class="btn btn-outline" onclick="document.getElementById('log-svc-sheet').remove()">Cancel</button>
    </div>
  </div>`;
  document.body.appendChild(sheet);
}

function submitLogService(eqId) {
  const e = state.equipment.find(x => x.id === eqId);
  if (!e) return;
  if (!e.serviceLog) e.serviceLog = [];
  const type = document.getElementById('ls-type').value;
  const logEntry = {
    id: uid(), type,
    date: fmtDate(document.getElementById('ls-date').value),
    hours: document.getElementById('ls-hours').value,
    cost: document.getElementById('ls-cost').value,
    by: document.getElementById('ls-by').value,
    note: document.getElementById('ls-note').value,
  };
  e.serviceLog.push(logEntry);
  // update main fields based on type
  const svcDate = document.getElementById('ls-date').value;
  if (['Oil Change','Full Service','Blade Replacement','Inspection','Repair'].includes(type)) e.lastService = svcDate;
  if (type === 'Tire Change') e.tiresChanged = svcDate;
  if (type === 'Oil Change') e.oilChanged = svcDate;
  if (document.getElementById('ls-next').value) e.nextService = document.getElementById('ls-next').value;
  if (document.getElementById('ls-hours').value) e.hours = document.getElementById('ls-hours').value;
  if (type === 'Registration Renewal') e.regExp = document.getElementById('ls-next').value;
  if (type === 'Insurance Renewal') e.insuranceExp = document.getElementById('ls-next').value;
  saveAndSync('equipment', e);
  document.getElementById('log-svc-sheet')?.remove();
  openEqDetail(eqId);
  renderEquipment();
  toast('Service logged ✓');
}

function toggleEqFields() {
  const cat = document.getElementById('ne-category').value;
  const vehicleCats = ['Truck','Trailer'];
  document.getElementById('ne-vehicle-fields').style.display = vehicleCats.includes(cat) ? 'flex' : 'none';
}

function openAddEquipment() {
  document.getElementById('add-eq-title').textContent = 'Add Equipment';
  document.getElementById('add-eq-overlay').classList.add('open');
  toggleEqFields();
}

function openEditEquipment(id) {
  const e = state.equipment.find(x => x.id === id);
  if (!e) return;
  closePanel('eq-panel');
  document.getElementById('add-eq-title').textContent = 'Edit Equipment';
  document.getElementById('ne-category').value = e.category || 'Mower';
  document.getElementById('ne-name').value = e.name || '';
  document.getElementById('ne-make').value = e.make || '';
  document.getElementById('ne-model').value = e.model || '';
  document.getElementById('ne-year').value = e.year || '';
  document.getElementById('ne-serial').value = e.serial || '';
  document.getElementById('ne-vin').value = e.vin || '';
  document.getElementById('ne-plate').value = e.plate || '';
  document.getElementById('ne-reg-exp').value = e.regExp || '';
  document.getElementById('ne-insurance-exp').value = e.insuranceExp || '';
  document.getElementById('ne-mileage').value = e.mileage || '';
  document.getElementById('ne-tires-changed').value = e.tiresChanged || '';
  document.getElementById('ne-last-service').value = e.lastService || '';
  document.getElementById('ne-next-service').value = e.nextService || '';
  document.getElementById('ne-hours').value = e.hours || '';
  document.getElementById('ne-service-interval').value = e.serviceInterval || '';
  document.getElementById('ne-assigned-crew').value = e.assignedCrew || '';
  document.getElementById('ne-notes').value = e.notes || '';
  toggleEqFields();
  // store editing id
  document.getElementById('add-eq-overlay')._editId = id;
  openOverlay('add-eq-overlay');
}

function saveEquipment() {
  const name = document.getElementById('ne-name').value.trim();
  if (!name) { toast('Enter equipment name'); return; }
  const editId = document.getElementById('add-eq-overlay')._editId;
  const data = {
    category: document.getElementById('ne-category').value,
    name,
    make: document.getElementById('ne-make').value,
    model: document.getElementById('ne-model').value,
    year: document.getElementById('ne-year').value,
    serial: document.getElementById('ne-serial').value,
    vin: document.getElementById('ne-vin').value,
    plate: document.getElementById('ne-plate').value,
    regExp: document.getElementById('ne-reg-exp').value,
    insuranceExp: document.getElementById('ne-insurance-exp').value,
    mileage: document.getElementById('ne-mileage').value,
    tiresChanged: document.getElementById('ne-tires-changed').value,
    lastService: document.getElementById('ne-last-service').value,
    nextService: document.getElementById('ne-next-service').value,
    hours: document.getElementById('ne-hours').value,
    serviceInterval: document.getElementById('ne-service-interval').value,
    assignedCrew: document.getElementById('ne-assigned-crew').value,
    notes: document.getElementById('ne-notes').value,
  };
  if (editId) {
    const idx = state.equipment.findIndex(e => e.id === editId);
    if (idx > -1) {
      state.equipment[idx] = { ...state.equipment[idx], ...data, photo: state.equipment[idx].photo || '' };
      saveAndSync('equipment', state.equipment[idx]);
    }
    document.getElementById('add-eq-overlay')._editId = null;
  } else {
    const newEq = { id: uid(), serviceLog: [], ...data };
    state.equipment.push(newEq);
    saveAndSync('equipment', newEq);
  }
  closeOverlay('add-eq-overlay');
  ['ne-name','ne-make','ne-model','ne-year','ne-serial','ne-vin','ne-plate','ne-mileage','ne-hours','ne-service-interval','ne-assigned-crew','ne-notes'].forEach(i => { const el=document.getElementById(i); if(el) el.value=''; });
  ['ne-reg-exp','ne-insurance-exp','ne-tires-changed','ne-last-service','ne-next-service'].forEach(i => { const el=document.getElementById(i); if(el) el.value=''; });
  renderEquipment();
  toast('Equipment saved!');
}
function deleteEquipment(id) {
  if (!confirm('Delete this equipment?')) return;
  state.equipment = state.equipment.filter(e => e.id !== id);
  save();
  gsDelete('equipment', id);
  closePanel('eq-panel'); renderEquipment(); toast('Deleted');
}

// Confirmation first, then the same fields properties use: archived true
// and archivedAt as an en-US date (for example 10/30/2026). A reason, if
// the manager types one, is one more serviceLog row (for example "Retired").
function openArchiveEquipment(id) {
  if (state.role !== 'manager') { toast('Manager access only'); return; }
  var e = (state.equipment || []).find(function(x) { return x.id === id; });
  if (!e || eqIsArchived(e)) return;
  var existing = document.getElementById('eq-archive-sheet');
  if (existing) existing.remove();
  var sheet = document.createElement('div');
  sheet.id = 'eq-archive-sheet';
  sheet.className = 'overlay open';
  sheet.innerHTML = '<div class="sheet">'
    + '<div class="sheet-title">Archive equipment?</div>'
    + '<div style="font-size:13px;color:var(--text2);line-height:1.45;margin-bottom:12px;">This hides the machine from the equipment list, service-due alerts, and counts. The record stays.</div>'
    + '<input class="inp" id="eq-arch-reason" placeholder="Reason (optional) — e.g. Retired" maxlength="80"/>'
    + '<button class="btn" onclick="submitArchiveEquipment(\'' + id + '\')" style="font-size:13px;margin-bottom:8px;background:rgba(210,153,34,.1);border:1px solid rgba(210,153,34,.3);color:var(--yellow);">📦 Archive</button>'
    + '<button class="btn btn-outline" onclick="document.getElementById(\'eq-archive-sheet\').remove()">Cancel</button>'
    + '</div>';
  document.body.appendChild(sheet);
  var reasonInp = document.getElementById('eq-arch-reason');
  if (reasonInp) reasonInp.focus();
}

function submitArchiveEquipment(id) {
  if (state.role !== 'manager') { toast('Manager access only'); return; }
  var e = (state.equipment || []).find(function(x) { return x.id === id; });
  if (!e) return;
  var reasonEl = document.getElementById('eq-arch-reason');
  var reason = reasonEl ? reasonEl.value.trim() : '';
  e.archived = true;
  e.archivedAt = new Date().toLocaleDateString('en-US');
  if (reason) {
    if (!Array.isArray(e.serviceLog)) e.serviceLog = [];
    e.serviceLog.push({
      id: uid(),
      type: reason,
      date: fmtDate(new Date().toISOString().slice(0, 10)),
      by: 'Manager',
      note: ''
    });
  }
  saveAndSync('equipment', e);
  var sheet = document.getElementById('eq-archive-sheet');
  if (sheet) sheet.remove();
  openEqDetail(id);
  renderEquipment();
  renderDashboard();
  toast('📦 Equipment archived');
}

function unarchiveEquipment(id) {
  if (state.role !== 'manager') { toast('Manager access only'); return; }
  var e = (state.equipment || []).find(function(x) { return x.id === id; });
  if (!e) return;
  e.archived = false;
  e.archivedAt = '';
  saveAndSync('equipment', e);
  openEqDetail(id);
  renderEquipment();
  renderDashboard();
  toast('✓ Equipment restored to active');
}
