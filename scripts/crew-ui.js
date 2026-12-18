/* Diamond Landscapes — crew-ui
   Classic script, shared globals, no build step. Loaded from index.html. */
// ─── CREW ─────────────────────────────────────────────────────────────────
function renderCrew() {
  const el = document.getElementById('crew-list');
  if (!state.crew.length) {
    el.innerHTML = `<div class="card" style="text-align:center;color:var(--text4);font-size:13px;">No crew members yet. Tap + Add Member.</div>`;
    return;
  }

  // Sort by sortOrder field if set
  const sorted = [...state.crew].sort((a,b) => (a.sortOrder||0) - (b.sortOrder||0));

  el.innerHTML = sorted.map((c,i) => {
    const todayISO = new Date().toISOString().slice(0,10);
    const todayDay = new Date().toLocaleDateString('en-US',{weekday:'long'});
    const route = state.routes.find(r => r.crewId === c.id && routeMatchesDate(r, todayISO, todayDay));
    const done  = route ? countDoneToday(route, new Date()) : 0;
    const total = route ? stopsForToday(route, new Date()).length : 0;
    return `<div class="crew-card" data-crew-id="${c.id}" draggable="true" style="cursor:pointer;position:relative;">
      <div style="display:flex;gap:12px;align-items:center;flex:1;" onclick="openCrewDetail('${c.id}')">
        <div style="display:flex;flex-direction:column;align-items:center;gap:2px;padding:0 4px;cursor:grab;color:var(--text4);" onclick="event.stopPropagation()">
          <i class="ti ti-grip-vertical" style="font-size:16px;opacity:.5;"></i>
        </div>
        <div class="crew-avatar">${c.name[0].toUpperCase()}</div>
        <div style="flex:1;">
          <div style="font-weight:800;font-size:15px;">${c.name}</div>
          <div style="font-size:12px;color:var(--text3);margin-top:2px;">${c.role} · ${crewPhone(c)||'No phone'}</div>
          ${route?`<div style="font-size:11px;color:var(--green);margin-top:4px;">Today: ${route.name} · ${done}/${total} stops</div>`:`<div style="font-size:11px;color:var(--text4);margin-top:4px;">No route today</div>`}
        </div>
      </div>
      <button onclick="event.stopPropagation();deleteCrew('${c.id}')" style="background:none;border:none;color:var(--text4);font-size:20px;cursor:pointer;">×</button>
    </div>`;
  }).join('');

  // Wire drag-to-reorder
  initCrewDragDrop();
}

function initCrewDragDrop() {
  const list = document.getElementById('crew-list');
  if (!list) return;
  let dragEl = null;

  list.querySelectorAll('.crew-card').forEach(card => {
    card.addEventListener('dragstart', function(e) {
      dragEl = card;
      card.style.opacity = '.4';
      e.dataTransfer.effectAllowed = 'move';
    });
    card.addEventListener('dragend', function() {
      card.style.opacity = '';
      dragEl = null;
      // Save new order
      const newOrder = [...list.querySelectorAll('.crew-card')].map(c => c.dataset.crewId);
      newOrder.forEach((id, idx) => {
        const crew = state.crew.find(c => c.id === id);
        if (crew) { crew.sortOrder = idx; saveAndSync('crew', crew); }
      });
      save();
    });
    card.addEventListener('dragover', function(e) {
      e.preventDefault();
      if (!dragEl || dragEl === card) return;
      const rect = card.getBoundingClientRect();
      const mid  = rect.top + rect.height / 2;
      if (e.clientY < mid) list.insertBefore(dragEl, card);
      else list.insertBefore(dragEl, card.nextSibling);
    });
  });
}

function openAddCrew() { openOverlay('add-crew-overlay'); }

function saveCrew() {
  const name = document.getElementById('nc-name').value.trim();
  if (!name) { toast('Enter a name'); return; }
  const pin = (document.getElementById('nc-pin')?.value||'').trim();
  if (pin && (pin.length!==4||!/^\d{4}$/.test(pin))) { toast('PIN must be 4 digits'); return; }
  const member = { id:uid(), name, role:document.getElementById('nc-role')?.value||'Crew Member', pinSet:false };
  const _ncPhone = document.getElementById('nc-phone')?.value||'';
  state.crew.push(member);
  saveAndSync('crew',member);
  if (_ncPhone) _setCrewPhone(member.id, _ncPhone);
  if (pin) _setCrewPin(member.id, pin).then(function() { member.pinSet = true; saveAndSync('crew', member); try { renderCrew(); } catch (eR) {} })
    .catch(function(eP) { console.warn('PIN save failed:', eP && (eP.code || eP.message)); toast('PIN not saved — set it again'); });
  closeOverlay('add-crew-overlay');
  ['nc-name','nc-phone','nc-pin'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
  renderCrew(); toast('Crew member added!');
}

function deleteCrew(id) {
  if (!confirm('Remove crew member?')) return;
  state.crew = state.crew.filter(c => c.id !== id);
  save();
  gsDelete('crew', id);
  if (state.role === 'manager') {
    delete _crewPrivateById[id];
    try { gsDelete('crewPrivate', id); } catch (e) {}
  }
  renderCrew(); toast('Removed');
}
