/* Diamond Landscapes — schedule-ui
   Classic script, shared globals, no build step. Loaded from index.html. */
// ─── SCHEDULE & AUTO-GENERATE ─────────────────────────────────────────────
const WEEK_DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

function renderSchedule() {
  // restore view pills active state
  ['week','month','due'].forEach(v => {
    const btn = document.getElementById('sv-'+v);
    if (btn) btn.className = 'pill'+(v===schedView?' active':'');
  });
  const routes = state.routes || [];
  const props  = state.properties || [];

  // ── pending drafts banner ────────────────────────────────────────────────
  const drafts = state.draftRoutes || [];
  const draftsBanner = document.getElementById('sched-drafts-banner');
  if (draftsBanner) {
    if (drafts.length) {
      draftsBanner.style.display = 'block';
      document.getElementById('sched-drafts-list').innerHTML = drafts.map(d => {
        const crew = state.crew.find(c => c.id === d.crewId);
        return `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border);">
          <div>
            <div style="font-size:13px;font-weight:700;">${d.name}</div>
            <div style="font-size:11px;color:var(--text3);">${d.day} · ${crew?.name||'Unassigned'} · ${d.stops.length} stops</div>
          </div>
          <button onclick="showDraftApproval(state.draftRoutes.find(x=>x.id==='${d.id}'))"
            style="font-size:11px;padding:6px 12px;border-radius:8px;background:rgba(250,204,21,.15);
            color:var(--yellow);border:1px solid rgba(250,204,21,.3);cursor:pointer;font-weight:700;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;">
            Review
          </button>
        </div>`;
      }).join('');
    } else {
      draftsBanner.style.display = 'none';
    }
  }

  // ── due-for-service banner ─────────────────────────────────────────────
  const dueProps = props.filter(p => isPropertyDue(p));
  const dueBanner = document.getElementById('sched-due-banner');
  if (dueBanner) {
    if (dueProps.length) {
      dueBanner.style.display = 'block';
      document.getElementById('sched-due-list').innerHTML = dueProps.map(p =>
        `<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid var(--border);">
          <div>
            <div style="font-size:13px;font-weight:700;">${p.name}</div>
            <div style="font-size:11px;color:var(--text3);">${p.frequency||'No frequency set'} · Last: ${p.lastServiceDate||'Never'}</div>
          </div>
          <span class="badge badge-orange">Due</span>
        </div>`
      ).join('');
    } else {
      dueBanner.style.display = 'none';
    }
  }

  // ── week grid ─────────────────────────────────────────────────────────
  const weekEl = document.getElementById('sched-week');
  if (weekEl) {
    weekEl.innerHTML = WEEK_DAYS.map(day => {
      // Find the actual date for this day name in the current week
      var now = new Date();
      var days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
      var diff = days.indexOf(day) - now.getDay();
      var d = new Date(now); d.setDate(now.getDate() + diff);
      var dateKey = d.toISOString().slice(0,10);
      // Match by specific date first, fall back to day name
      const dayRoutes = routes.filter(r => r.date ? r.date === dateKey : r.day === day);
      const stops = dayRoutes.reduce((a,r) => a+(r.stops?.length||0), 0);
      const done  = dayRoutes.reduce((a,r) => a+(r.stops?.filter(s=>s.completed).length||0), 0);
      const crews = dayRoutes.map(r => state.crew.find(c=>c.id===r.crewId)?.name?.split(' ')[0]||'').filter(Boolean);
      const isToday = new Date().toLocaleDateString('en-US',{weekday:'long'}) === day;
      return `<div onclick="setSchedDay('${day}')" style="display:flex;justify-content:space-between;align-items:center;
        padding:10px 12px;background:${isToday?'rgba(74,222,128,.1)':'var(--bg3)'};border-radius:10px;margin-bottom:6px;
        border:1px solid ${isToday?'rgba(74,222,128,.3)':'var(--border)'};cursor:pointer;">
        <div>
          <div style="font-weight:800;font-size:13px;color:${isToday?'var(--green)':'var(--text)'};">${day}</div>
          <div style="font-size:11px;color:var(--text3);margin-top:2px;">${dayRoutes.length} route${dayRoutes.length!==1?'s':''} · ${stops} stops${crews.length?` · ${crews.join(', ')}`:''}${stops?' · '+done+'/'+stops+' done':''}</div>
        </div>
        <span style="font-size:12px;color:var(--text4);">›</span>
      </div>`;
    }).join('');
  }

  // ── filtered route list ────────────────────────────────────────────────
  const pillsEl = document.getElementById('sched-day-pills');
  if (pillsEl) {
    pillsEl.innerHTML = ['All',...WEEK_DAYS].map(d =>
      `<button class="pill ${(state.schedDay||'All')===d?'active':''}" onclick="setSchedDay('${d}')">${d.slice(0,3)}</button>`
    ).join('');
  }

  const filtered = (state.schedDay && state.schedDay !== 'All')
    ? routes.filter(r => {
        if (r.date) {
          var d = new Date(r.date + 'T12:00:00');
          return d.toLocaleDateString('en-US',{weekday:'long'}) === state.schedDay;
        }
        return r.day === state.schedDay;
      })
    : routes;

  const listEl = document.getElementById('sched-routes-list');
  if (listEl) {
    if (!filtered.length) {
      listEl.innerHTML = `<div style="text-align:center;color:var(--text4);font-size:13px;padding:16px;">No routes yet. Tap + New Route to create one.</div>`;
    } else {
      listEl.innerHTML = filtered.map(r => {
        const crew  = state.crew.find(c => c.id === r.crewId);
        const stops = r.stops?.length || 0;
        const done  = r.stops?.filter(s=>s.completed).length || 0;
        const pct   = stops ? Math.round((done/stops)*100) : 0;
        return `<div class="card-flat" onclick="openRouteDetail('${r.id}')" style="cursor:pointer;margin-bottom:8px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:6px;">
            <div>
              <div style="font-weight:800;font-size:14px;">${r.name}</div>
              <div style="font-size:12px;color:var(--text3);margin-top:2px;">📅 ${r.day} · 👷 ${crew?.name||'Unassigned'} · ${stops} stops</div>
            </div>
            <span class="badge badge-${r.status==='Done'?'green':r.status==='In Progress'?'yellow':'blue'}">${r.status||'Scheduled'}</span>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text3);margin-bottom:4px;">
            <span>${done}/${stops} complete</span><span>${pct}%</span>
          </div>
          <div class="inv-bar"><div class="inv-fill" style="width:${pct}%;background:linear-gradient(90deg,var(--green3),var(--lime));"></div></div>
        </div>`;
      }).join('');
    }
  }
}

function setSchedDay(d) {
  state.schedDay = d;
  renderSchedule();
}


function generateSchedule() {
  const dueProps = (state.properties||[]).filter(p => isPropertyDue(p));
  if (!dueProps.length) { toast('No properties due for service right now'); return; }

  // build sheet for manager to review and assign
  const sheet = document.createElement('div');
  sheet.id = 'gen-sched-sheet';
  sheet.className = 'overlay open';

  const crewOptions = (state.crew||[]).map(c =>
    `<option value="${c.id}">${c.name}</option>`).join('');

  sheet.innerHTML = `<div class="sheet">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
      <div class="sheet-title" style="margin-bottom:0;">Generate Routes</div>
      <button onclick="document.getElementById('gen-sched-sheet').remove()" style="background:none;border:none;color:var(--text3);font-size:24px;cursor:pointer;">✕</button>
    </div>
    <div style="font-size:13px;color:var(--text3);margin-bottom:14px;">${dueProps.length} propert${dueProps.length!==1?'ies':'y'} due for service. Build a draft route:</div>

    <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:14px;">
      <input class="inp" id="gen-route-name" placeholder="Route name (e.g. North Zone Monday)"/>
      <select class="inp" id="gen-route-day">
        ${WEEK_DAYS.map(d=>`<option>${d}</option>`).join('')}
      </select>
      <select class="inp" id="gen-route-crew">
        <option value="">Assign crew member...</option>
        ${crewOptions}
      </select>
    </div>

    <div style="font-size:12px;color:var(--text3);font-weight:700;letter-spacing:1px;margin-bottom:8px;">SELECT PROPERTIES TO INCLUDE</div>
    <div style="max-height:240px;overflow-y:auto;margin-bottom:14px;">
      ${dueProps.map(p => `
        <label style="display:flex;align-items:flex-start;gap:10px;padding:10px 0;border-bottom:1px solid var(--border);cursor:pointer;">
          <input type="checkbox" value="${p.id}" checked style="width:18px;height:18px;accent-color:var(--green);cursor:pointer;margin-top:2px;flex-shrink:0;"/>
          <div>
            <div style="font-size:13px;font-weight:700;">${p.name}</div>
            <div style="font-size:11px;color:var(--text3);">${p.address||''}</div>
            <div style="font-size:11px;color:var(--orange);margin-top:2px;">
              ${p.frequency} · Last: ${p.lastServiceDate||'Never'}
            </div>
          </div>
        </label>`).join('')}
    </div>

    <button class="btn btn-green" onclick="confirmGenerateRoute()" style="margin-bottom:8px;">✓ Create Draft Route</button>
    <button class="btn btn-outline" onclick="document.getElementById('gen-sched-sheet').remove()">Cancel</button>
  </div>`;

  document.body.appendChild(sheet);
}

function confirmGenerateRoute() {
  const name   = document.getElementById('gen-route-name').value.trim();
  const day    = document.getElementById('gen-route-day').value;
  const crewId = document.getElementById('gen-route-crew').value;
  if (!name) { toast('Enter a route name'); return; }

  const checked = [...document.querySelectorAll('#gen-sched-sheet input[type="checkbox"]:checked')]
    .map(i => i.value);
  if (!checked.length) { toast('Select at least one property'); return; }

  // save as DRAFT — requires manager approval before going live
  const draft = {
    id: uid(), name, day, crewId,
    status: 'Draft', optimized: false, isDraft: true,
    createdAt: new Date().toLocaleDateString('en-US'),
    stops: checked.map(pid => ({
      propId: pid, completed: false, completedServices: [], photos: [], notes: ''
    }))
  };

  if (!state.draftRoutes) state.draftRoutes = [];
  state.draftRoutes.push(draft);
  save();

  document.getElementById('gen-sched-sheet')?.remove();
  showDraftApproval(draft);
}

function showDraftApproval(draft) {
  const crew = state.crew.find(c => c.id === draft.crewId);
  const panel = document.createElement('div');
  panel.id = 'draft-approval-panel';
  panel.style.cssText = 'position:fixed;inset:0;z-index:500;background:var(--bg);display:flex;flex-direction:column;max-width:480px;margin:0 auto;';

  const stops = draft.stops.map(s => {
    const prop = state.properties.find(p => p.id === s.propId);
    return prop;
  }).filter(Boolean);

  panel.innerHTML = `
    <div style="background:var(--bg2);padding:calc(14px + var(--safe-top)) 16px 14px;
      border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;flex-shrink:0;">
      <div>
        <div style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;font-size:18px;font-weight:800;">Review Draft Route</div>
        <div style="font-size:12px;color:var(--yellow);margin-top:2px;">⏳ Awaiting your approval</div>
      </div>
      <button onclick="discardDraft('${draft.id}')"
        style="background:none;border:none;color:var(--text3);font-size:26px;cursor:pointer;">✕</button>
    </div>

    <div style="flex:1;overflow-y:auto;padding:16px;-webkit-overflow-scrolling:touch;">


      <div class="card" style="margin-bottom:14px;border:1px solid rgba(250,204,21,.3);">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
          <div><div style="font-size:11px;color:var(--text3);">ROUTE NAME</div>
            <div style="font-weight:800;font-size:14px;margin-top:3px;">${draft.name}</div></div>
          <div><div style="font-size:11px;color:var(--text3);">DAY</div>
            <div style="font-weight:800;font-size:14px;margin-top:3px;">${draft.day}</div></div>
          <div><div style="font-size:11px;color:var(--text3);">ASSIGNED TO</div>
            <div style="font-weight:800;font-size:14px;color:var(--green);margin-top:3px;">${crew?.name||'Unassigned'}</div></div>
          <div><div style="font-size:11px;color:var(--text3);">STOPS</div>
            <div style="font-weight:800;font-size:14px;margin-top:3px;">${stops.length}</div></div>
        </div>
      </div>


      <div class="card" style="margin-bottom:14px;">
        <div class="sec-title">Edit Before Approving</div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <input class="inp" id="draft-edit-name" value="${draft.name}" placeholder="Route name"/>
          <select class="inp" id="draft-edit-day">
            ${['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map(d =>
              `<option ${d===draft.day?'selected':''}>${d}</option>`).join('')}
          </select>
          <select class="inp" id="draft-edit-crew">
            <option value="">Unassigned</option>
            ${(state.crew||[]).map(c =>
              `<option value="${c.id}" ${c.id===draft.crewId?'selected':''}>${c.name}</option>`
            ).join('')}
          </select>
        </div>
      </div>


      <div class="card" style="margin-bottom:14px;">
        <div class="sec-title">Stops (${stops.length})</div>
        ${stops.map((p,i) => `
          <div style="display:flex;justify-content:space-between;align-items:center;
            padding:10px 12px;background:var(--bg3);border-radius:9px;margin-bottom:6px;">
            <div style="display:flex;gap:10px;align-items:center;">
              <div style="width:24px;height:24px;border-radius:50%;background:var(--green3);
                display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;color:#fff;">${i+1}</div>
              <div>
                <div style="font-weight:700;font-size:13px;">${p.name}</div>
                <div style="font-size:11px;color:var(--text3);">${p.address||''}</div>
                <div style="font-size:11px;color:var(--teal);margin-top:2px;">${p.frequency||''}</div>
              </div>
            </div>
          </div>`).join('')}
      </div>

    </div>


    <div style="padding:12px 16px;padding-bottom:calc(12px + var(--safe-bottom));
      border-top:1px solid var(--border);background:var(--bg2);display:flex;flex-direction:column;gap:8px;">
      <button class="btn btn-green" onclick="approveDraft('${draft.id}')" style="font-size:15px;font-weight:800;">
        ✓ Approve & Publish Route
      </button>
      <div style="display:flex;gap:8px;">
        <button class="btn btn-outline" onclick="saveDraftForLater('${draft.id}')" style="font-size:13px;">
          💾 Save Draft for Later
        </button>
        <button class="btn btn-red" onclick="discardDraft('${draft.id}')" style="font-size:13px;flex:0.5;">
          Discard
        </button>
      </div>
    </div>`;

  document.getElementById('app').appendChild(panel);
}

function approveDraft(draftId) {
  const draft = (state.draftRoutes||[]).find(d => d.id === draftId);
  if (!draft) return;

  // apply any edits made in the form
  const editedName  = document.getElementById('draft-edit-name')?.value || draft.name;
  const editedDay   = document.getElementById('draft-edit-day')?.value || draft.day;
  const editedCrew  = document.getElementById('draft-edit-crew')?.value || draft.crewId;

  const liveRoute = {
    ...draft,
    name: editedName,
    day: editedDay,
    crewId: editedCrew,
    status: 'Scheduled',
    isDraft: false,
    approvedAt: new Date().toLocaleString(),
  };
  delete liveRoute.isDraft;

  state.routes.push(liveRoute);
  state.draftRoutes = (state.draftRoutes||[]).filter(d => d.id !== draftId);
  saveAndSync('routes', liveRoute);
  save();

  document.getElementById('draft-approval-panel')?.remove();
  renderSchedule();
  renderDashboard();
  toast(`"${liveRoute.name}" is now live ✓`);
}

function saveDraftForLater(draftId) {
  // already saved in state.draftRoutes — just close and show pending drafts
  document.getElementById('draft-approval-panel')?.remove();
  renderSchedule();
  toast('Draft saved — review it anytime in Schedule');
}

function discardDraft(draftId) {
  state.draftRoutes = (state.draftRoutes||[]).filter(d => d.id !== draftId);
  save();
  document.getElementById('draft-approval-panel')?.remove();
  document.getElementById('gen-sched-sheet')?.remove();
  toast('Draft discarded');
}


// ─── CLICKABLE REPORT ITEMS ───────────────────────────────────────────────
function openReportFlag(flagId) {
  const f    = state.flags.find(x => x.id === flagId);
  if (!f) return;
  const prop = state.properties.find(p => p.id === f.propId);
  const pColor = {Urgent:'var(--red)',High:'var(--orange)',Medium:'var(--yellow)',Low:'var(--green)'}[f.priority]||'var(--yellow)';

  const panel = document.createElement('div');
  panel.id = 'report-flag-panel';
  panel.style.cssText = 'position:fixed;inset:0;z-index:400;background:var(--bg);display:flex;flex-direction:column;max-width:480px;margin:0 auto;';
  panel.innerHTML = `
    <div style="background:var(--bg2);padding:calc(14px + var(--safe-top)) 16px 14px;border-bottom:1px solid var(--border);
      display:flex;justify-content:space-between;align-items:center;flex-shrink:0;">
      <div style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;font-size:18px;font-weight:800;">Flag Detail</div>
      <button onclick="document.getElementById('report-flag-panel').remove()"
        style="background:none;border:none;color:var(--text3);font-size:26px;cursor:pointer;">✕</button>
    </div>
    <div style="flex:1;overflow-y:auto;padding:16px;-webkit-overflow-scrolling:touch;">


      <div style="display:flex;gap:8px;margin-bottom:16px;flex-wrap:wrap;">
        <span class="badge badge-${PCOLORS[f.priority]||'yellow'}">${f.priority}</span>
        <span class="badge badge-${f.resolved?'green':'red'}">${f.resolved?'✓ Resolved':'Open'}</span>
        <span class="badge badge-blue">${f.service}</span>
      </div>


      <div class="card" style="margin-bottom:12px;">
        <div class="sec-title">Property</div>
        <div style="font-weight:800;font-size:15px;">${prop?.name||'Unknown'}</div>
        <div style="font-size:12px;color:var(--text3);margin-top:4px;">📍 ${prop?.address||'No address'}</div>
        ${prop?.frequency ? `<div style="font-size:12px;color:var(--green);margin-top:4px;">🔄 ${prop.frequency}</div>` : ''}
      </div>


      <div class="card" style="margin-bottom:12px;border-left:3px solid ${pColor};">
        <div class="sec-title">Issue</div>
        <div id="flag-panel-note-text" style="font-size:14px;color:var(--text2);line-height:1.6;">${f.note}</div>
        <div style="font-size:12px;color:var(--text4);margin-top:6px;display:flex;align-items:center;gap:10px;">
          <span>Reported by <strong style="color:var(--text3);">${f.by||'—'}</strong> · ${f.date||''}</span>
          <button onclick="translateFlagPanelNote('${f.note.replace(/'/g,"\\'")}')" id="flag-panel-translate-btn" style="background:var(--bg4);border:1px solid var(--border2);border-radius:8px;padding:3px 10px;font-size:11px;font-weight:700;color:var(--blue);cursor:pointer;">🇲🇽 Español</button>
        </div>
        ${(getFlagPhoto(f) || f.photo) ? `<img src="${getFlagPhoto(f) || f.photo}" onclick="openPhoto('${getFlagPhoto(f) || f.photo}','Issue Photo — ${f.service}')" referrerpolicy="no-referrer" onerror="this.parentElement.querySelector('.photo-error')&&(this.style.display='none',this.parentElement.querySelector('.photo-error').style.display='block')" style="width:100%;height:auto;border-radius:10px;margin-top:10px;cursor:zoom-in;display:block;"/><div class="photo-error" style="display:none;font-size:12px;color:var(--text4);margin-top:8px;text-align:center;padding:12px;background:var(--bg3);border-radius:8px;">⚠ Photo unavailable</div>` : ''}
      </div>


      ${!f.resolved && state.role === 'manager' ? `
      <div class="card" style="margin-bottom:12px;">
        <div class="sec-title">Assign to Next Service</div>
        <div style="font-size:13px;color:var(--text3);margin-bottom:10px;">Schedule this fix on the next visit:</div>
        <select class="inp" id="flag-assign-route-${f.id}" style="margin-bottom:10px;">
          <option value="">— Select a route —</option>
          ${(state.routes||[]).map(r => `<option value="${r.id}">${r.name} (${r.day})</option>`).join('')}
        </select>
        <button class="btn btn-green" onclick="assignFlagToRoute('${f.id}')" style="font-size:13px;">
          📅 Assign to Route
        </button>
      </div>` : ''}


      ${f.resolved ? `
      <div class="card" style="margin-bottom:12px;border-left:3px solid var(--green);">
        <div class="sec-title">Resolution</div>
        ${f.resolveNote ? `<div style="font-size:13px;color:var(--text2);margin-bottom:8px;">"${f.resolveNote}"</div>` : ''}
        <div style="font-size:12px;color:var(--text4);">Resolved ${f.resolveDate||''}</div>
        ${f.resolvePhoto ? `<img src="${f.resolvePhoto}" onclick="openPhoto('${f.resolvePhoto}','Resolution Photo')" style="width:100%;border-radius:10px;margin-top:10px;max-height:180px;object-fit:cover;border:2px solid var(--green);cursor:zoom-in;"/>` : ''}
      </div>` : ''}

    </div>

    <div style="padding:12px 16px;padding-bottom:calc(12px + var(--safe-bottom));border-top:1px solid var(--border);background:var(--bg2);display:flex;gap:10px;">
      ${!f.resolved
        ? `<button class="btn btn-green" onclick="resolveFlag('${f.id}','${f.propId}');document.getElementById('report-flag-panel').remove();state.role==='manager'?renderReports():renderProperties();" style="font-size:14px;">✓ Mark Resolved</button>`
        : `<button class="btn btn-outline" style="font-size:14px;color:var(--text3);">Already Resolved</button>`
      }
      <button class="btn btn-outline" onclick="document.getElementById('report-flag-panel').remove()" style="font-size:14px;flex:0.4;">Back</button>
    </div>`;

  document.getElementById('app').appendChild(panel);
  setTimeout(function() { patchFirebaseImages(panel); }, 150);
}

function assignFlagToRoute(flagId) {
  const routeId = document.getElementById('flag-assign-route-'+flagId)?.value;
  if (!routeId) { toast('Select a route first'); return; }
  const f     = state.flags.find(x => x.id === flagId);
  const route = state.routes.find(r => r.id === routeId);
  if (!f || !route) return;
  f.assignedRouteId   = routeId;
  f.assignedRouteName = route.name;
  f.assignedDate      = new Date().toLocaleDateString('en-US');
  saveAndSync('flags', f);
  document.getElementById('report-flag-panel')?.remove();
  renderReports();
  toast('Assigned to ' + route.name + ' ✓');
}

function openReportOutstanding(routeId, propId) {
  const route = state.routes.find(r => r.id === routeId);
  const prop  = state.properties.find(p => p.id === propId);
  if (!route || !prop) return;
  openRouteDetail(routeId);
}


// ─── FULL SIZE PHOTO VIEWER ───────────────────────────────────────────────
// Cache for blob URLs to avoid re-fetching
var _photoBlobCache = {};

async function loadFirebasePhoto(src) {
  if (!src) return src;
  if (src.startsWith('data:')) return src; // base64 — use directly
  if (!src.includes('firebasestorage.googleapis.com')) return src; // not Firebase Storage
  if (_photoBlobCache[src]) return _photoBlobCache[src]; // use cached blob URL

  try {
    var resp = await fetch(src);
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    var blob = await resp.blob();
    var blobUrl = URL.createObjectURL(blob);
    _photoBlobCache[src] = blobUrl;
    return blobUrl;
  } catch(e) {
    console.warn('Photo load failed, trying direct:', e);
    return src; // fall back to direct URL
  }
}

async function openPhoto(src, caption) {
  if (!src || (!src.startsWith('data:') && !src.startsWith('http'))) return;
  const viewer = document.getElementById('photo-viewer');
  const img    = document.getElementById('photo-viewer-img');
  const cap    = document.getElementById('photo-viewer-caption');
  if (!viewer || !img) return;

  // Show viewer immediately with loading state
  img.src = '';
  img.style.opacity = '0';
  if (cap) cap.textContent = caption || '';
  viewer.classList.add('open');
  document.body.style.overflow = 'hidden';

  // Load photo (fetch blob for Firebase Storage to bypass CORS)
  var displaySrc = await loadFirebasePhoto(src);
  img.src = displaySrc;
  img.onload = function() { img.style.opacity = '1'; img.style.transition = 'opacity .2s'; };
  img.onerror = function() {
    // If blob fetch also fails, show error
    img.src = '';
    img.style.opacity = '1';
    if (cap) cap.textContent = (caption||'') + ' (photo unavailable)';
  };
}

// Auto-fix Firebase Storage images that fail due to CORS
// Called via onerror on any img tag with a Firebase Storage URL
async function fixFirebaseImg(imgEl) {
  var src = imgEl.getAttribute('data-src') || imgEl.src;
  if (!src || !src.includes('firebasestorage')) return;
  imgEl.style.opacity = '0';
  try {
    var blobUrl = await loadFirebasePhoto(src);
    imgEl.setAttribute('data-src', src); // keep original
    imgEl.src = blobUrl;
    imgEl.style.opacity = '1';
    imgEl.onerror = null; // prevent loop
  } catch(e) {
    imgEl.style.display = 'none';
  }
}

// Patch all Firebase Storage img tags in a container to use blob URLs
async function patchFirebaseImages(container) {
  var imgs = (container||document).querySelectorAll('img[src*="firebasestorage"]');
  imgs.forEach(async function(img) {
    var blobUrl = await loadFirebasePhoto(img.src);
    if (blobUrl !== img.src) img.src = blobUrl;
  });
}

function closePhotoViewer() {
  const viewer = document.getElementById('photo-viewer');
  if (viewer) viewer.classList.remove('open');
  document.body.style.overflow = '';
}

// swipe to close on mobile
(function() {
  let startY = 0;
  document.addEventListener('touchstart', e => {
    if (document.getElementById('photo-viewer')?.classList.contains('open')) startY = e.touches[0].clientY;
  });
  document.addEventListener('touchend', e => {
    if (document.getElementById('photo-viewer')?.classList.contains('open')) {
      const diff = Math.abs(e.changedTouches[0].clientY - startY);
      if (diff > 80) closePhotoViewer();
    }
  });
})();


// ─── PROPERTY SELECTION ───────────────────────────────────────────────────
let propSelectMode = false;
let selectedPropIds = new Set();

function togglePropSelect() {
  propSelectMode = !propSelectMode;
  selectedPropIds.clear();
  const btn = document.getElementById('prop-select-btn');
  const bar = document.getElementById('prop-bulk-bar');
  if (btn) { btn.textContent = propSelectMode ? 'Cancel' : 'Select';
             btn.style.color = propSelectMode ? 'var(--red)' : 'var(--text3)';
             btn.style.borderColor = propSelectMode ? 'rgba(248,113,113,.4)' : 'var(--border2)'; }
  if (bar) bar.style.display = propSelectMode ? 'block' : 'none';
  renderProperties();
}

function togglePropCheckbox(id, checked) {
  if (checked) selectedPropIds.add(id);
  else selectedPropIds.delete(id);
  const countEl = document.getElementById('prop-select-count');
  if (countEl) countEl.textContent = selectedPropIds.size;
}

function selectAllProps() {
  const q = document.getElementById('prop-search')?.value?.toLowerCase() || '';
  const filtered = state.properties.filter(isListedCustomer).filter(p =>
    p.name.toLowerCase().includes(q) || (p.address||'').toLowerCase().includes(q)
  );
  const allSelected = filtered.every(p => selectedPropIds.has(p.id));
  filtered.forEach(p => allSelected ? selectedPropIds.delete(p.id) : selectedPropIds.add(p.id));
  const countEl = document.getElementById('prop-select-count');
  if (countEl) countEl.textContent = selectedPropIds.size;
  renderProperties();
}

function bulkArchiveProps() {
  if (!selectedPropIds.size) { toast('Select properties first'); return; }
  if (!confirm(`Archive ${selectedPropIds.size} propert${selectedPropIds.size>1?'ies':'y'}? Their records stay intact — just hidden from the active list.`)) return;
  const idsToArchive = [...selectedPropIds];
  const today = new Date().toLocaleDateString('en-US');
  idsToArchive.forEach(id => {
    const p = state.properties.find(x => x.id === id);
    if (!p) return;
    p.archived = true;
    p.archivedAt = today;
    saveAndSync('properties', p);
  });
  selectedPropIds.clear();
  togglePropSelect();
  renderProperties();
  renderDashboard();
  toast('📦 Properties archived');
}

function bulkAssignToRoute() {
  if (!selectedPropIds.size) { toast('Select properties first'); return; }
  const ids = [...selectedPropIds];

  const sheet = document.createElement('div');
  sheet.id = 'bulk-route-sheet';
  sheet.className = 'overlay open';
  const crewOptions = (state.crew||[]).map(c =>
    `<option value="${c.id}">${c.name}</option>`).join('');

  sheet.innerHTML = `<div class="sheet">
    <div class="sheet-hdr">
      <div class="sheet-title" style="margin-bottom:0;">Add to Route</div>
      <button onclick="document.getElementById('bulk-route-sheet').remove()" style="background:none;border:none;color:var(--text3);font-size:24px;cursor:pointer;">✕</button>
    </div>
    <div style="font-size:13px;color:var(--text3);margin-bottom:14px;">
      Adding <strong style="color:var(--green);">${ids.length} propert${ids.length>1?'ies':'y'}</strong> to a route.
    </div>
    <div style="display:flex;flex-direction:column;gap:10px;">
      <div style="font-size:12px;color:var(--text3);font-weight:700;letter-spacing:1px;">ADD TO EXISTING ROUTE</div>
      <select class="inp" id="bulk-existing-route">
        <option value="">— Select existing route —</option>
        ${(state.routes||[]).map(r => `<option value="${r.id}">${r.name} (${r.day})</option>`).join('')}
      </select>
      <button class="btn btn-green" onclick="bulkAddToExistingRoute(${JSON.stringify(ids).replace(/"/g,"'")})" style="font-size:13px;">Add to Selected Route</button>

      <div style="display:flex;align-items:center;gap:10px;margin:4px 0;">
        <div style="flex:1;height:1px;background:var(--border);"></div>
        <div style="font-size:12px;color:var(--text4);">OR</div>
        <div style="flex:1;height:1px;background:var(--border);"></div>
      </div>

      <div style="font-size:12px;color:var(--text3);font-weight:700;letter-spacing:1px;">CREATE NEW ROUTE</div>
      <input class="inp" id="bulk-new-route-name" placeholder="Route name"/>
      <select class="inp" id="bulk-new-route-day">
        ${['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map(d=>`<option>${d}</option>`).join('')}
      </select>
      <select class="inp" id="bulk-new-route-crew">
        <option value="">Unassigned</option>
        ${crewOptions}
      </select>
      <button class="btn" style="background:linear-gradient(135deg,var(--blue),var(--teal));color:#fff;font-size:13px;" onclick="bulkCreateRoute(${JSON.stringify(ids).replace(/"/g,"'")})">Create New Route</button>
      <button class="btn btn-outline" onclick="document.getElementById('bulk-route-sheet').remove()">Cancel</button>
    </div>
  </div>`;
  document.body.appendChild(sheet);
}

function bulkAddToExistingRoute(ids) {
  const routeId = document.getElementById('bulk-existing-route')?.value;
  if (!routeId) { toast('Select a route first'); return; }
  const route = state.routes.find(r => r.id === routeId);
  if (!route) return;
  let added = 0;
  ids.forEach(pid => {
    if (!route.stops?.find(s => s.propId === pid)) {
      if (!route.stops) route.stops = [];
      route.stops.push({ propId: pid, completed: false, completedServices: [], photos: [], notes: '' });
      added++;
    }
  });
  saveAndSync('routes', route);
  document.getElementById('bulk-route-sheet')?.remove();
  togglePropSelect();
  toast(`Added ${added} stop${added!==1?'s':''} to ${route.name}`);
}

function bulkCreateRoute(ids) {
  const name   = document.getElementById('bulk-new-route-name')?.value.trim();
  const day    = document.getElementById('bulk-new-route-day')?.value;
  const crewId = document.getElementById('bulk-new-route-crew')?.value;
  if (!name) { toast('Enter a route name'); return; }
  const newRoute = {
    id: uid(), name, day, crewId, status: 'Scheduled', optimized: false,
    stops: ids.map(pid => ({ propId: pid, completed: false, completedServices: [], photos: [], notes: '' }))
  };
  state.routes.push(newRoute);
  saveAndSync('routes', newRoute);
  document.getElementById('bulk-route-sheet')?.remove();
  togglePropSelect();
  renderDashboard();
  toast(`Route "${name}" created with ${ids.length} stops!`);
}




// ─── CREW PROFILE DAY SELECT ──────────────────────────────────────────────
function cpDayRouteHTML(route) {
  if (!route) return '<div style="font-size:13px;color:var(--text4);text-align:center;padding:10px;">No route this day</div>';
  const stops  = route.stops || [];
  const done   = stops.filter(s => s.completed).length;
  const total  = stops.length;
  const pct    = total ? Math.round((done/total)*100) : 0;
  const today  = new Date().toLocaleDateString('en-US',{weekday:'long'});
  const isToday = route.day === today;

  return `<div style="background:var(--bg3);border-radius:12px;padding:14px;border:1px solid var(--border);">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
      <div>
        <div style="font-weight:800;font-size:14px;">${route.name}</div>
        <div style="font-size:12px;color:var(--text3);margin-top:2px;">📅 ${route.day}${isToday?' <span style="color:var(--green);">● Today</span>':''}</div>
      </div>
      <span class="badge badge-${route.status==='Done'?'green':route.status==='In Progress'?'yellow':'blue'}">${route.status||'Scheduled'}</span>
    </div>
    <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text3);margin-bottom:6px;">
      <span>${done}/${total} stops complete</span><span>${pct}%</span>
    </div>
    <div class="inv-bar" style="margin-bottom:12px;">
      <div class="inv-fill" style="width:${pct}%;background:linear-gradient(90deg,var(--green3),var(--lime));"></div>
    </div>
    ${stops.map((s,i) => {
      const prop = (state.properties||[]).find(p => p.id === s.propId);
      const flags = (state.flags||[]).filter(f => f.propId === s.propId && !f.resolved);
      return `<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--border);">
        <div style="width:24px;height:24px;border-radius:50%;
          background:${s.completed?'var(--green3)':'var(--bg4)'};
          border:2px solid ${s.completed?'var(--green)':'var(--border2)'};
          display:flex;align-items:center;justify-content:center;
          font-size:11px;font-weight:800;color:${s.completed?'#fff':'var(--text3)'};flex-shrink:0;">${i+1}</div>
        <div style="flex:1;min-width:0;">
          <div style="font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${prop?.name||'Unknown'}</div>
          <div style="font-size:11px;color:var(--text3);">${prop?.address||''}</div>
          ${prop?.services?.length?`<div style="font-size:10px;color:var(--teal);margin-top:2px;">${prop.services.slice(0,2).join(' · ')}${prop.services.length>2?'...':''}</div>`:''}
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:3px;">
          ${s.completed?'<span class="badge badge-green" style="font-size:9px;">✓ Done</span>':''}
          ${flags.length?`<span class="badge badge-red" style="font-size:9px;">⚑ ${flags.length}</span>`:''}
        </div>
      </div>`;
    }).join('')}
    <button onclick="closePanel('crew-panel');openRouteDetail('${route.id}');"
      class="btn btn-outline" style="font-size:13px;margin-top:12px;">
      Open Full Route →
    </button>
  </div>`;
}

function cpSelectDay(crewId, day) {
  const allRoutes = (state.routes||[]).filter(r => r.crewId === crewId);
  const route     = allRoutes.find(r => r.day === day);
  const detailEl  = document.getElementById('cp-day-detail-' + crewId);
  if (!detailEl) return;

  // update pill styles
  const pillsEl = document.getElementById('cp-day-pills-' + crewId);
  if (pillsEl) {
    [...pillsEl.querySelectorAll('button')].forEach(btn => {
      const isActive = btn.textContent.trim().startsWith(day.slice(0,3));
      btn.style.background = isActive ? 'linear-gradient(135deg,var(--green3),var(--green2))' :
        allRoutes.some(r => r.day === btn.textContent.trim().slice(0,3) ||
          btn.textContent.includes(r.day.slice(0,3))) ? 'var(--bg3)' : 'var(--bg4)';
      btn.style.color = isActive ? '#fff' : '';
    });
  }

  if (!route) {
    detailEl.innerHTML = `<div style="font-size:13px;color:var(--text4);text-align:center;padding:16px;">
      No route assigned for ${day}
    </div>`;
  } else {
    detailEl.innerHTML = cpDayRouteHTML(route);
  }
}


// ─── CREW WEEK VIEW ───────────────────────────────────────────────────────
function renderCrewWeek() {
  const crewId = state.loggedInCrewId;
  const today  = new Date();
  if (!state.cwYear)  state.cwYear  = today.getFullYear();
  if (!state.cwMonth) state.cwMonth = today.getMonth();
  buildCwCalendar();
  if (!state.crewWeekDay) renderCwDayContent();
}

function cwPrevMonth() {
  if (state.cwMonth === 0) { state.cwMonth = 11; state.cwYear--; }
  else state.cwMonth--;
  state.crewWeekDay = null;
  buildCwCalendar();
  renderCwDayContent();
}

function cwNextMonth() {
  if (state.cwMonth === 11) { state.cwMonth = 0; state.cwYear++; }
  else state.cwMonth++;
  state.crewWeekDay = null;
  buildCwCalendar();
  renderCwDayContent();
}

function buildCwCalendar() {
  const crewId   = state.loggedInCrewId;
  const myRoutes = (state.routes||[]).filter(r => r.crewId === crewId);
  const year     = state.cwYear  || new Date().getFullYear();
  const month    = state.cwMonth !== undefined ? state.cwMonth : new Date().getMonth();
  const today    = new Date();
  const todayStr = today.toDateString();
  const ROUTE_DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const DOW = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

  const monthLabel = document.getElementById('cw-month-label');
  if (monthLabel) monthLabel.textContent = new Date(year, month, 1)
    .toLocaleDateString('en-US', { month:'long', year:'numeric' });

  const calEl = document.getElementById('cw-calendar');
  if (!calEl) return;

  const firstDay    = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month+1, 0).getDate();

  let html = '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;margin-bottom:4px;">';
  DOW.forEach(d => {
    html += '<div style="text-align:center;font-size:10px;font-weight:700;color:var(--text4);padding:4px 0;">' + d + '</div>';
  });
  html += '</div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;">';

  for (let i = 0; i < firstDay; i++) html += '<div></div>';

  for (let d = 1; d <= daysInMonth; d++) {
    const date     = new Date(year, month, d);
    const dayName  = ROUTE_DAYS[date.getDay()];
    const isToday  = date.toDateString() === todayStr;
    const dateStr  = year + '-' + String(month+1).padStart(2,'0') + '-' + String(d).padStart(2,'0');
    // Exact date match always wins. Falling back to day-name only applies to
    // routes that genuinely have no date of their own (recurring templates),
    // and only for today-or-future cells — an undated route showing up on
    // every matching weekday going forward is useful (you can see upcoming
    // work), but showing it on PAST weeks it never actually ran is misleading.
    const cellMidnight = new Date(year, month, d); cellMidnight.setHours(0,0,0,0);
    const todayMidnight = new Date(); todayMidnight.setHours(0,0,0,0);
    const isPastCell = cellMidnight < todayMidnight;
    const route    = myRoutes.find(r => r.date === dateStr)
      || (!isPastCell ? myRoutes.find(r => !r.date && r.day === dayName) : null);
    const hasRoute = !!route;
    const isSelected = state.crewWeekDay === dateStr;
    const weekSummary = hasRoute ? getWeekInstanceSummary(route, date) : {done:0, total:0};
    const done   = weekSummary.done;
    const total  = weekSummary.total;
    const allDone = hasRoute && total > 0 && done === total;

    let bg, color, border;
    if (isSelected)      { bg='var(--green3)'; color='#fff'; border='2px solid var(--green)'; }
    else if (isToday)    { bg='rgba(74,222,128,.15)'; color='var(--green)'; border='2px solid var(--green)'; }
    else if (hasRoute)   { bg='var(--bg3)'; color='var(--text)'; border='1px solid var(--border2)'; }
    else                 { bg='transparent'; color='var(--text4)'; border='1px solid transparent'; }

    html += '<div onclick="setCwDay(\'' + dateStr + '\',\'' + dayName + '\')" style="text-align:center;border-radius:8px;padding:5px 2px;cursor:' + (hasRoute?'pointer':'default') + ';background:' + bg + ';color:' + color + ';border:' + border + ';min-height:42px;display:flex;flex-direction:column;align-items:center;justify-content:center;">'
      + '<div style="font-size:13px;font-weight:' + (isToday||isSelected?'800':'600') + ';">' + d + '</div>'
      + (hasRoute ? '<div style="width:5px;height:5px;border-radius:50%;background:' + (allDone?'var(--green)':isSelected?'#fff':'var(--teal)') + ';margin-top:2px;"></div>' : '')
      + (hasRoute && total ? '<div style="font-size:9px;opacity:.75;margin-top:1px;">' + done + '/' + total + '</div>' : '')
      + '</div>';
  }
  html += '</div>';
  calEl.innerHTML = html;
}

function setCwDay(dateStr, dayName) {
  state.crewWeekDay     = dateStr;
  state.crewWeekDayName = dayName;
  buildCwCalendar();
  renderCwDayContent();
}

function renderCwDayContent() {
  const crewId    = state.loggedInCrewId;
  const todayName = new Date().toLocaleDateString('en-US',{weekday:'long'});
  const dayName   = state.crewWeekDayName || todayName;
  const dateStr   = state.crewWeekDay;
  const myRoutes  = (state.routes||[]).filter(r => r.crewId === crewId);
  // Match by specific date first; fall back to day name only for routes that
  // genuinely have no date of their own, and only for today-or-future days —
  // matches the same logic buildCwCalendar uses, so what you see after
  // tapping a day always agrees with whether the calendar showed a dot there.
  var selectedMidnight = dateStr ? new Date(dateStr + 'T00:00:00') : null;
  var todayMidnightRCD = new Date(); todayMidnightRCD.setHours(0,0,0,0);
  var isPastSelected = selectedMidnight && selectedMidnight < todayMidnightRCD;
  const route = myRoutes.find(r => r.date === dateStr) || (!isPastSelected ? myRoutes.find(r => !r.date && r.day === dayName) : null);
  const el        = document.getElementById('cw-route-content');
  if (!el) return;

  if (!dateStr) {
    el.innerHTML = '<div class="card" style="text-align:center;padding:20px;color:var(--text4);font-size:13px;">Tap a day on the calendar to see your route</div>';
    return;
  }

  if (!route) {
    el.innerHTML = '<div class="card" style="text-align:center;padding:24px 20px;"><div style="font-size:32px;margin-bottom:8px;">🌿</div><div style="font-size:14px;font-weight:700;color:var(--text2);margin-bottom:4px;">Day off</div><div style="font-size:12px;color:var(--text4);">No route for ' + dayName + '</div></div>';
    return;
  }

  // Get or create the weekly instance for this specific date
  const selectedDate = new Date(dateStr + 'T12:00:00');
  // For date-specific routes, use stops directly — no frequency filtering
  // For legacy day-name routes, use week instance
  var stops, instance;
  if (route.date) {
    stops = route.stops || [];
  } else {
    instance = getOrCreateWeekInstance(route, selectedDate);
    stops    = instance ? instance.stops || [] : route.stops || [];
  }
  const done         = stops.filter(s => s.completed).length;
  const total        = stops.length;
  const pct          = total ? Math.round((done/total)*100) : 0;
  const isToday      = dayName === todayName && new Date().toDateString() === selectedDate.toDateString();
  const label        = selectedDate.toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'});
  const templateTotal = (route.stops||[]).length;
  const skipped = route.date ? 0 : templateTotal - total; // no skipping for date-specific routes

  let html = '<div style="background:' + (isToday?'linear-gradient(135deg,var(--green3),var(--green2))':'linear-gradient(135deg,var(--bg3),var(--bg2))') + ';border-radius:14px;padding:16px;margin-bottom:14px;' + (isToday?'color:#fff;':'border:1px solid var(--border);') + '">'
    + '<div style="font-size:11px;font-weight:700;letter-spacing:1px;opacity:.8;margin-bottom:4px;">' + label.toUpperCase() + (isToday?' — TODAY':'') + '</div>'
    + '<div style="font-size:20px;font-weight:800;">' + route.name + '</div>'
    + '<div style="font-size:13px;margin-top:4px;opacity:.85;">' + done + '/' + total + ' stops · ' + pct + '% complete' + (skipped?' · '+skipped+' skipped (not due)':'') + '</div>'
    + '<div style="background:rgba(255,255,255,.2);border-radius:6px;height:6px;overflow:hidden;margin-top:8px;">'
    + '<div style="height:100%;width:' + pct + '%;background:' + (isToday?'rgba(255,255,255,.9)':'var(--green)') + ';border-radius:6px;"></div></div>'
    + '</div>';

  if (!stops.length) {
    html += '<div class="card" style="text-align:center;padding:20px;color:var(--text4);font-size:13px;">' + t('No stops due this week') + '</div>';
  } else {
    stops.forEach(function(s, i) {
      const prop  = (state.properties||[]).find(p => p.id === s.propId);
      const flags = (state.flags||[]).filter(f => f.propId === s.propId && !f.resolved);
      html += '<div class="card" style="margin-bottom:10px;' + (s.completed?'opacity:.7;':'') + '">'
        + '<div style="display:flex;gap:10px;align-items:flex-start;">'
        + '<div style="width:28px;height:28px;border-radius:50%;flex-shrink:0;background:' + (s.completed?'var(--green3)':'var(--bg4)') + ';border:2px solid ' + (s.completed?'var(--green)':'var(--border2)') + ';display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;color:' + (s.completed?'#fff':'var(--text3)') + ';">' + (i+1) + '</div>'
        + '<div style="flex:1;min-width:0;cursor:pointer;" onclick="openCrewPropSnapshot(\'' + s.propId + '\',\'' + route.id + '\')">'
        + '<div style="font-weight:800;font-size:14px;color:var(--text);">' + (prop?.name||'Property') + ' <span style="font-size:11px;color:var(--text4);font-weight:400;">ⓘ</span>'
          + ((prop?.checklist||[]).length && !s.completed ? ' <span style="font-size:10px;font-weight:700;color:var(--yellow);background:rgba(250,204,21,.1);border:1px solid rgba(250,204,21,.25);border-radius:10px;padding:1px 6px;">⚠ ' + prop.checklist.length + '</span>' : '')
          + ((state.flags||[]).filter(f=>f.propId===s.propId&&!f.resolved).length ? ' <span style="font-size:10px;font-weight:700;color:var(--red);background:rgba(248,81,73,.12);border-radius:10px;padding:1px 6px;">⚑' + (state.flags||[]).filter(f=>f.propId===s.propId&&!f.resolved).length + '</span>' : '')
        + '</div>'
        + (prop?.frequency ? '<div style="font-size:11px;color:var(--text4);margin-top:2px;">' + prop.frequency + '</div>' : '')
        + (flags.length ? '<div data-propid="' + s.propId + '" onclick="event.stopPropagation();openCrewPropFlags(this.dataset.propid)" style="background:rgba(248,113,113,.1);border:1px solid rgba(248,113,113,.25);border-radius:8px;padding:6px 10px;margin-top:8px;font-size:12px;color:var(--red);font-weight:700;cursor:pointer;">⚑ ' + flags.length + ' ' + t(flags.length>1?'open flags':'open flag') + ' — ' + t('tap to view') + '</div>' : '')
        + '</div>'
        + '<div style="flex-shrink:0;display:flex;flex-direction:column;align-items:flex-end;gap:6px;">'
        + (s.completed
          ? '<span style="font-size:12px;font-weight:700;color:var(--green);">✓ ' + t('Done') + '</span>'
          : '<button onclick="openStopCompletion(\'' + route.id + '\',\'' + s.propId + '\')" style="padding:9px 14px;background:var(--green2);border:none;border-radius:8px;color:#fff;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap;min-height:38px;">📷 ' + t('Complete') + '</button>')
        + '</div>'
        + '</div></div>';
    });
  }

  el.innerHTML = html;
  if (isToday) maybeShowUpcomingStopHeadsUp(route, stops);
}


// ── Crew Property Snapshot ────────────────────────────────────────────────
// Read-only property info card shown when crew taps a property in My Week
function openCrewPropSnapshot(propId, routeId) {
  var prop  = (state.properties||[]).find(function(p){return p.id===propId;});
  if (!prop) return;
  var flags = (state.flags||[]).filter(function(f){return f.propId===propId&&!f.resolved;});
  var ex = document.getElementById('crew-prop-snapshot'); if(ex) ex.remove();

  var sheet = document.createElement('div');
  sheet.id  = 'crew-prop-snapshot';
  sheet.className = 'custom-sheet-backdrop';
  sheet.style.cssText = 'position:fixed;inset:0;z-index:4500;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center;';

  var html = '<div class="custom-sheet" style="width:100%;max-width:480px;background:var(--bg2);border-radius:20px 20px 0 0;padding:20px 16px calc(20px + var(--safe-bottom));max-height:85vh;overflow-y:auto;-webkit-overflow-scrolling:touch;">'

    // Header — name only; address/navigate moves further down, below instructions & flags
    + '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:14px;">'
      + '<div>'
        + '<div style="font-size:18px;font-weight:800;">' + (prop.name||'') + '</div>'
        + (prop.phone ? '<div style="font-size:12px;color:var(--text3);margin-top:2px;">📞 ' + prop.phone + '</div>' : '')
      + '</div>'
      + '<button onclick="document.getElementById(\'crew-prop-snapshot\').remove()" style="background:var(--bg3);border:1px solid var(--border2);border-radius:8px;padding:6px 12px;color:var(--text);cursor:pointer;font-size:13px;flex-shrink:0;">✕</button>'
    + '</div>'

    // Checklist items — highest priority, seen immediately on open
    + ((prop.checklist||[]).length
      ? '<div style="background:rgba(250,204,21,.08);border:1px solid rgba(250,204,21,.3);border-radius:10px;padding:12px 14px;margin-bottom:10px;">'
        + '<div style="font-size:10px;font-weight:700;color:var(--yellow);letter-spacing:1px;margin-bottom:8px;">⚠ ' + t('PROPERTY INSTRUCTIONS') + '</div>'
        + (prop.checklist||[]).map(function(item){
            return '<div style="display:flex;align-items:flex-start;gap:8px;padding:6px 0;border-bottom:1px solid rgba(250,204,21,.1);">'
              + '<span style="font-size:14px;flex-shrink:0;">' + (item.requiresPhoto?'📷':'✓') + '</span>'
              + '<div style="font-size:13px;color:var(--text2);line-height:1.4;">' + tf(item.text) + '</div>'
            + '</div>';
          }).join('')
      + '</div>'
      : '')

    // Open flags — second priority, right after instructions
    + (flags.length ? '<div style="margin-bottom:10px;">'
      + '<div style="font-size:10px;font-weight:700;color:var(--red);letter-spacing:1px;margin-bottom:8px;">⚑ ' + t('OPEN FLAGS') + ' (' + flags.length + ')</div>'
      + flags.map(function(f) {
          return '<div style="background:rgba(248,113,113,.07);border:1px solid rgba(248,113,113,.2);border-radius:10px;padding:10px 14px;margin-bottom:8px;">'
            + '<div style="font-size:13px;font-weight:700;color:var(--red);margin-bottom:3px;">' + tf(f.service||t('Issue')) + '</div>'
            + '<div style="font-size:12px;color:var(--text2);">' + tf(f.note||t('No description')) + '</div>'
            + '<div style="font-size:10px;color:var(--text4);margin-top:4px;">' + t('Reported by') + ' ' + (f.by||'') + ' · ' + (f.date||'') + '</div>'
            + (f.photo && f.photo.startsWith('http') ? '<img src="' + f.photo + '" referrerpolicy="no-referrer" style="width:100%;border-radius:8px;max-height:120px;object-fit:cover;margin-top:8px;"/>' : '')
          + '</div>';
        }).join('')
    + '</div>' : '')

    // Address / Navigate — now comes after instructions & flags
    + (prop.address ? '<a href="https://maps.google.com/?q=' + encodeURIComponent(prop.address) + '" target="_blank" style="display:flex;align-items:center;gap:5px;font-size:12px;color:var(--blue);margin-bottom:8px;text-decoration:none;" onclick="event.stopPropagation();">'
        + '<i class="ti ti-map-pin" style="font-size:13px;"></i> ' + prop.address + ' <i class="ti ti-external-link" style="font-size:11px;opacity:.7;"></i>'
      + '</a>' : '')
    + (prop.address ? '<a href="https://maps.google.com/?q=' + encodeURIComponent(prop.address) + '" target="_blank" onclick="' + (routeId ? "logStopNavigateTapped('" + routeId + "','" + propId + "');" : '') + '" style="display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:11px;background:rgba(88,166,255,.12);border:1px solid rgba(88,166,255,.25);border-radius:10px;color:var(--blue);font-size:14px;font-weight:600;text-decoration:none;margin-bottom:12px;">'
      + '<i class="ti ti-navigation" style="font-size:16px;"></i> ' + t('Navigate to Property')
    + '</a>' : '')

    + (prop.frequency ? '<div style="background:var(--bg3);border-radius:10px;padding:10px 14px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;">'
      + '<div>'
        + '<div style="font-size:10px;font-weight:700;color:var(--text3);letter-spacing:1px;">' + t('FREQUENCY') + '</div>'
        + '<div style="font-size:14px;font-weight:700;color:var(--green);margin-top:2px;">' + prop.frequency + '</div>'
      + '</div>'
      + (prop.nextServiceDate ? '<div style="text-align:right;">'
        + '<div style="font-size:10px;font-weight:700;color:var(--text3);letter-spacing:1px;">' + t('NEXT SERVICE') + '</div>'
        + '<div style="font-size:13px;font-weight:700;color:var(--text2);margin-top:2px;">' + prop.nextServiceDate + '</div>'
      + '</div>' : '')
    + '</div>' : '')

    // Services
    + (prop.services && prop.services.length ? '<div style="margin-bottom:10px;">'
      + '<div style="font-size:10px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:8px;">' + t('SERVICES') + '</div>'
      + '<div style="display:flex;flex-wrap:wrap;gap:6px;">'
        + prop.services.map(function(sv) {
            var isPeriodic = ['Trim Shrubs','Weed Control','Fertilize','Irrigation Check'].includes(sv);
            return '<span style="font-size:12px;font-weight:700;padding:4px 10px;border-radius:20px;background:' + (isPeriodic?'rgba(96,165,250,.12)':'rgba(74,222,128,.1)') + ';border:1px solid ' + (isPeriodic?'rgba(96,165,250,.3)':'rgba(74,222,128,.25)') + ';color:' + (isPeriodic?'var(--blue)':'var(--green)') + ';">'
              + sv + (isPeriodic?' <span style="font-size:9px;opacity:.7;">' + t('monthly') + '</span>':'')
            + '</span>';
          }).join('')
      + '</div>'
    + '</div>' : '')

    // Property notes
    + (prop.notes ? '<div style="background:rgba(250,204,21,.08);border:1px solid rgba(250,204,21,.2);border-radius:10px;padding:12px 14px;margin-bottom:10px;">'
      + '<div style="font-size:10px;font-weight:700;color:var(--yellow);letter-spacing:1px;margin-bottom:6px;">📝 ' + t('PROPERTY NOTES') + '</div>'
      + '<div style="font-size:13px;color:var(--text2);line-height:1.5;">' + tf(prop.notes) + '</div>'
    + '</div>' : '')

    + communityFieldButtons(propId)
    + (flags.length ? '' : '<div style="font-size:12px;color:var(--text4);text-align:center;padding:4px;">✓ ' + t('No open flags') + '</div>')

  + '</div>';

  sheet.innerHTML = html;
  // Tap backdrop to close
  sheet.addEventListener('click', function(e) { if(e.target===sheet) sheet.remove(); });
  document.body.appendChild(sheet);
  setTimeout(function() { patchFirebaseImages(sheet); }, 150);
}

// ─── SERVICE DATE HELPERS ─────────────────────────────────────────────────

// Tap-to-edit Next Service Date directly from the property info view — no
// need to enter Edit mode first. Overriding here is a deliberate one-off
// (e.g. pushing a date back for weather); the next time an actual service
// is logged, or Last Service Date changes, auto-calculation takes back over.
function showNextServiceEditor(id) {
  var p = state.properties.find(function(x){ return x.id === id; });
  var el = document.getElementById('prop-next-display-' + id);
  if (!el || !p) return;
  var currentVal = formatDateForInput(p.nextServiceDate) || calculateNextService(p);
  var input = document.createElement('input');
  input.type = 'date';
  input.id = 'prop-next-display-' + id;
  input.className = 'inp';
  input.value = currentVal;
  input.style.cssText = 'color-scheme:dark;font-size:13px;padding:5px 8px;margin-top:2px;width:auto;';
  input.onchange = function() { saveNextServiceOverride(id, this.value); };
  el.replaceWith(input);
  input.focus();
  if (input.showPicker) { try { input.showPicker(); } catch(e) {} }
}

function saveNextServiceOverride(id, value) {
  var p = state.properties.find(function(x){ return x.id === id; });
  if (!p || !value) { openPropDetail(id); return; }
  p.nextServiceDate = parseLocalDate(value).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
  saveAndSync('properties', p);
  openPropDetail(id);
  renderProperties();
  toast('✓ Next service date updated');
}


// ── Bulk monthly-pattern assignment (from Route detail) ─────────────────
// Lets a manager assign "1st & 3rd" or "2nd & 4th [weekday]" to several
// properties on a route at once, instead of one-by-one in each property's
// edit form. Weekday auto-fills from the route's own day since that's
// already established — the manager is really just confirming the week
// pattern, not re-entering everything.
function openBulkMonthlyPattern(routeId) {
  var r = state.routes.find(function(x){ return x.id === routeId; });
  if (!r) return;
  var stops = (r.stops || []).map(function(s) {
    return { s: s, prop: (state.properties||[]).find(function(p){ return p.id === s.propId; }) };
  }).filter(function(x){ return x.prop; });

  var monthlyStops = stops.filter(function(x){ return x.prop.frequency === '2x Per Month'; });
  var otherStops = stops.filter(function(x){ return x.prop.frequency !== '2x Per Month'; });

  var ex = document.getElementById('bulk-monthly-sheet'); if (ex) ex.remove();
  var sheet = document.createElement('div');
  sheet.id = 'bulk-monthly-sheet';
  sheet.className = 'custom-sheet-backdrop';
  sheet.style.cssText = 'position:fixed;inset:0;z-index:5500;background:rgba(0,0,0,.65);display:flex;align-items:flex-end;justify-content:center;';
  sheet.addEventListener('click', function(e){ if (e.target === sheet) sheet.remove(); });

  var html = '<div class="custom-sheet" style="width:100%;max-width:480px;background:var(--bg2);border:1px solid var(--border);border-radius:20px 20px 0 0;padding:20px 16px calc(20px + var(--safe-bottom));max-height:85vh;overflow-y:auto;">'
    + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">'
      + '<div style="font-size:16px;font-weight:800;">📅 Set Monthly Pattern</div>'
      + '<button onclick="document.getElementById(\'bulk-monthly-sheet\').remove()" style="background:var(--bg3);border:1px solid var(--border2);border-radius:8px;width:28px;height:28px;color:var(--text2);cursor:pointer;">✕</button>'
    + '</div>'
    + '<div style="font-size:12px;color:var(--text3);margin-bottom:16px;">For properties on <strong>' + r.name + '</strong> billed "2x Per Month" — assigns which two weeks they\'re actually serviced, so next-service dates stay accurate even in 5-' + (r.day||'week') + ' months.</div>';

  html += '<div style="display:flex;gap:8px;margin-bottom:16px;">'
    + '<div style="flex:1;">'
      + '<div style="font-size:10px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:6px;">WEEKDAY</div>'
      + '<select class="inp" id="bulk-monthly-weekday">'
        + ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map(function(d){
            return '<option value="' + d + '"' + (r.day===d?' selected':'') + '>' + d + '</option>';
          }).join('')
      + '</select>'
    + '</div>'
    + '<div style="flex:1;">'
      + '<div style="font-size:10px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:6px;">OCCURRENCES</div>'
      + '<select class="inp" id="bulk-monthly-occ">'
        + '<option value="1,3">1st &amp; 3rd</option>'
        + '<option value="2,4">2nd &amp; 4th</option>'
      + '</select>'
    + '</div>'
  + '</div>';

  if (monthlyStops.length) {
    html += '<div style="font-size:10px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:8px;">APPLY TO (2x Per Month properties on this route)</div>';
    monthlyStops.forEach(function(x) {
      var p = x.prop;
      var checked = true;
      html += '<label style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:var(--bg3);border:1px solid var(--border2);border-radius:10px;margin-bottom:6px;cursor:pointer;">'
        + '<input type="checkbox" class="bulk-monthly-prop" value="' + p.id + '" ' + (checked?'checked':'') + ' style="width:18px;height:18px;accent-color:var(--green);flex-shrink:0;"/>'
        + '<div style="min-width:0;">'
          + '<div style="font-size:13px;font-weight:700;">' + p.name + (p.monthlyWeekday ? ' <span style="font-size:10px;font-weight:400;color:var(--text4);">(currently: ' + p.monthlyWeekday + ' ' + (p.monthlyOccurrences||[]).join('/') + ')</span>' : '') + '</div>'
          + '<div style="font-size:11px;color:var(--text3);">' + (p.address||'') + '</div>'
        + '</div>'
      + '</label>';
    });
  } else {
    html += '<div style="font-size:12px;color:var(--text4);text-align:center;padding:16px 0;">No "2x Per Month" properties on this route.</div>';
  }

  if (otherStops.length) {
    html += '<div style="font-size:11px;color:var(--text4);margin-top:10px;">' + otherStops.length + ' other stop' + (otherStops.length>1?'s':'') + ' on this route (not billed 2x Per Month) not shown — this pattern only applies to that frequency.</div>';
  }

  html += '<button class="btn btn-green" style="width:100%;margin-top:16px;" onclick="applyBulkMonthlyPattern(\'' + routeId + '\')" ' + (!monthlyStops.length?'disabled style="opacity:.4;"':'') + '>Apply to Selected</button>';
  html += '</div>';

  sheet.innerHTML = html;
  document.body.appendChild(sheet);
}

function applyBulkMonthlyPattern(routeId) {
  var weekday = document.getElementById('bulk-monthly-weekday').value;
  var occ = document.getElementById('bulk-monthly-occ').value.split(',').map(Number);
  var checked = Array.from(document.querySelectorAll('.bulk-monthly-prop:checked')).map(function(el){ return el.value; });
  if (!checked.length) { toast('Select at least one property'); return; }

  checked.forEach(function(propId) {
    var p = (state.properties||[]).find(function(x){ return x.id === propId; });
    if (!p) return;
    p.monthlyWeekday = weekday;
    p.monthlyOccurrences = occ;
    var calcNext = calculateNextService(p);
    if (calcNext) p.nextServiceDate = parseLocalDate(calcNext).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
    saveAndSync('properties', p);
  });

  document.getElementById('bulk-monthly-sheet')?.remove();
  renderProperties();
  toast('✓ Pattern applied to ' + checked.length + ' propert' + (checked.length>1?'ies':'y'));
}


function updateStopServiceDate(routeId, propId, type, value) {
  const prop = (state.properties||[]).find(p => p.id === propId);
  if (!prop) return;
  // Parse as local date to avoid timezone shift
  const formatted = value ? parseLocalDate(value).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}) : '';
  if (type === 'last') {
    prop.lastServiceDate = formatted;
    if (value && typeof applyNextServiceDate === 'function') applyNextServiceDate(prop);
    const nextInput = document.getElementById('ns-'+propId);
    if (nextInput && prop.nextServiceDate) nextInput.value = formatDateForInput(prop.nextServiceDate);
  } else {
    prop.nextServiceDate = formatted;
  }
  saveAndSync('properties', prop);
  toast(type === 'last' ? 'Last service date saved ✓' : 'Next service date saved ✓');
  openRouteDetail(routeId);
}


// ─── MONTHLY SCHEDULE CALENDAR ────────────────────────────────────────────
let schedView  = 'week';
let calMonth   = new Date().getMonth();
let calYear    = new Date().getFullYear();

function setSchedView(view) {
  schedView = view;
  ['week','month','due'].forEach(v => {
    const btn = document.getElementById('sv-'+v);
    if (btn) btn.className = 'pill' + (v===view?' active':'');
  });
  const monthNav  = document.getElementById('sched-month-nav');
  const monthGrid = document.getElementById('sched-month-grid');
  const weekEl    = document.getElementById('sched-week');
  const dayPills  = document.getElementById('sched-day-pills');
  const routeList = document.getElementById('sched-routes-list');
  const dueBanner = document.getElementById('sched-due-banner');
  const draftBanner = document.getElementById('sched-drafts-banner');
  const dayDetail = document.getElementById('sched-day-detail');

  if (view === 'month') {
    if (monthNav)  monthNav.style.display  = 'flex';
    if (monthGrid) monthGrid.style.display = 'block';
    if (weekEl)    weekEl.style.display    = 'none';
    if (dayPills)  dayPills.style.display  = 'none';
    if (routeList) routeList.style.display = 'none';
    if (dueBanner) dueBanner.style.display = 'none';
    if (draftBanner) draftBanner.style.display = 'none';
    renderMonthCalendar();
  } else if (view === 'due') {
    if (monthNav)  monthNav.style.display  = 'none';
    if (monthGrid) monthGrid.style.display = 'none';
    if (dayDetail) { dayDetail.style.display = 'none'; dayDetail.innerHTML = ''; }
    if (weekEl)    weekEl.style.display    = 'none';
    if (dayPills)  dayPills.style.display  = 'none';
    if (routeList) routeList.style.display = 'none';
    if (dueBanner) dueBanner.style.display = 'block';
    if (draftBanner) draftBanner.style.display = 'block';
  } else {
    if (monthNav)  monthNav.style.display  = 'none';
    if (monthGrid) monthGrid.style.display = 'none';
    if (dayDetail) { dayDetail.style.display = 'none'; dayDetail.innerHTML = ''; }
    if (weekEl)    weekEl.style.display    = 'block';
    if (dayPills)  dayPills.style.display  = 'flex';
    if (routeList) routeList.style.display = 'block';
    if (dueBanner) dueBanner.style.display = 'block';
    if (draftBanner) draftBanner.style.display = 'block';
  }
}

function changeMonth(delta) {
  calMonth += delta;
  if (calMonth > 11) { calMonth = 0; calYear++; }
  if (calMonth < 0)  { calMonth = 11; calYear--; }
  renderMonthCalendar();
}

function renderMonthCalendar() {
  const label = document.getElementById('sched-month-label');
  if (label) label.textContent = new Date(calYear, calMonth, 1)
    .toLocaleDateString('en-US',{month:'long',year:'numeric'});

  const grid  = document.getElementById('sched-month-grid');
  if (!grid) return;

  const today     = new Date();
  const firstDay  = new Date(calYear, calMonth, 1).getDay(); // 0=Sun
  const daysInMon = new Date(calYear, calMonth+1, 0).getDate();
  const routes    = state.routes || [];
  const props     = state.properties || [];
  const DAYS_SHORT = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const DAY_NAMES  = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

  // Build a map of which properties are due each date
  const dueByDate = {};
  props.forEach(p => {
    if (p.nextServiceDate) {
      const d = new Date(p.nextServiceDate);
      if (d.getMonth() === calMonth && d.getFullYear() === calYear) {
        const key = d.getDate();
        if (!dueByDate[key]) dueByDate[key] = [];
        dueByDate[key].push(p);
      }
    }
  });

  // Map routes by specific date (new) AND by day name (legacy fallback)
  const routesByDate = {};
  const routesByDay  = {};
  routes.forEach(r => {
    if (r.date) {
      // New model: specific date
      if (!routesByDate[r.date]) routesByDate[r.date] = [];
      routesByDate[r.date].push(r);
    } else if (r.day) {
      // Legacy: day of week repeating
      if (!routesByDay[r.day]) routesByDay[r.day] = [];
      routesByDay[r.day].push(r);
    }
  });

  let html = '<div style="background:var(--bg2);border-radius:16px;border:1px solid var(--border);overflow:hidden;">';

  // Day headers
  html += '<div style="display:grid;grid-template-columns:repeat(7,1fr);border-bottom:1px solid var(--border);">';
  DAYS_SHORT.forEach(d => {
    html += `<div style="padding:8px 4px;text-align:center;font-size:11px;font-weight:700;color:var(--text3);font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;">${d}</div>`;
  });
  html += '</div>';

  // Calendar grid
  html += '<div style="display:grid;grid-template-columns:repeat(7,1fr);">';

  // Empty cells before first day
  for (let i = 0; i < firstDay; i++) {
    html += '<div style="min-height:64px;border-right:1px solid var(--border);border-bottom:1px solid var(--border);opacity:.3;"></div>';
  }

  for (let day = 1; day <= daysInMon; day++) {
    const isToday   = day===today.getDate() && calMonth===today.getMonth() && calYear===today.getFullYear();
    const dayOfWeek = new Date(calYear, calMonth, day).getDay();
    const dayName   = DAY_NAMES[dayOfWeek];
    const dateKey   = calYear + '-' + String(calMonth+1).padStart(2,'0') + '-' + String(day).padStart(2,'0');
    // Use specific-date routes first, fall back to day-name routes for legacy data
    const dayRoutes = (routesByDate[dateKey] || []).concat(routesByDay[dayName] || []);
    const dueProp   = dueByDate[day] || [];
    const col       = (firstDay + day - 1) % 7;
    const isLastCol = col === 6;

    const todayBg = isToday ? 'rgba(74,222,128,.08)' : 'transparent';
    html += `<div onclick="showCalendarDay(${day},'${dayName}')"
      style="min-height:64px;padding:4px;cursor:pointer;border-right:${isLastCol?'none':'1px solid var(--border)'};border-bottom:1px solid var(--border);background:${todayBg};transition:background .15s;">
      <div style="pointer-events:none;">
      <div style="font-size:12px;font-weight:${isToday?'800':'600'};
        color:${isToday?'var(--green)':'var(--text3)'};margin-bottom:3px;
        font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;">${day}</div>
      ${dayRoutes.slice(0,2).map(r => {
        const crew = (state.crew||[]).find(c=>c.id===r.crewId);
        return `<div style="font-size:9px;background:rgba(74,222,128,.15);border-radius:4px;
          padding:2px 4px;margin-bottom:2px;color:var(--green);font-weight:700;
          white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"
          title="${r.name}">${r.name.slice(0,12)}${r.name.length>12?'...':''}</div>`;
      }).join('')}
      ${dayRoutes.length>2?`<div style="font-size:9px;color:var(--text4);">+${dayRoutes.length-2} more</div>`:''}
      ${dueProp.length?`<div style="font-size:9px;background:rgba(251,146,60,.15);border-radius:4px;
        padding:2px 4px;margin-top:2px;color:var(--orange);font-weight:700;">
        📅 ${dueProp.length} due</div>`:''}
      ${(()=>{ const cf=(state.flags||[]).filter(f=>dueProp.some(p=>p.id===f.propId)&&!f.resolved).length; return cf?`<div style="font-size:9px;background:rgba(248,113,113,.15);border-radius:4px;padding:2px 4px;margin-top:2px;color:var(--red);font-weight:700;">⚑ ${cf}</div>`:''; })()}
      </div></div>`;
  }

  // Fill remaining cells
  const totalCells = firstDay + daysInMon;
  const remaining  = (7 - (totalCells % 7)) % 7;
  for (let i = 0; i < remaining; i++) {
    html += '<div style="min-height:64px;border-right:1px solid var(--border);border-bottom:1px solid var(--border);opacity:.3;"></div>';
  }

  html += '</div></div>';
  grid.innerHTML = html;
}

function showCalendarDay(day, dayName) {
  const detailEl = document.getElementById('sched-day-detail');
  if (!detailEl) return;

  const routes   = (state.routes||[]).filter(r => r.day === dayName);
  const props    = state.properties || [];
  const dueProps = props.filter(p => {
    if (!p.nextServiceDate) return false;
    const d = new Date(p.nextServiceDate);
    return d.getDate()===day && d.getMonth()===calMonth && d.getFullYear()===calYear;
  });
  const dateStr = new Date(calYear, calMonth, day)
    .toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});

  detailEl.style.display = 'block';
  detailEl.innerHTML = '';

  const card = document.createElement('div');
  card.className = 'card';
  card.style.borderColor = 'rgba(74,222,128,.3)';

  // header
  const hdr = document.createElement('div');
  hdr.className = 'sheet-hdr';
  const title = document.createElement('div');
  title.style.cssText = "font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;";
  title.textContent = dateStr;
  const closeBtn = document.createElement('button');
  closeBtn.style.cssText = 'background:none;border:none;color:var(--text3);font-size:20px;cursor:pointer;';
  closeBtn.textContent = '✕';
  closeBtn.onclick = function() { detailEl.style.display='none'; };
  hdr.appendChild(title); hdr.appendChild(closeBtn);
  card.appendChild(hdr);

  // routes section
  if (routes.length) {
    const rTitle = document.createElement('div');
    rTitle.className = 'sec-title';
    rTitle.textContent = 'Routes (' + routes.length + ')';
    card.appendChild(rTitle);

    routes.forEach(function(r) {
      const crew = (state.crew||[]).find(c=>c.id===r.crewId);
      const stops = r.stops?.length||0;
      const done  = r.stops?.filter(s=>s.completed).length||0;
      const routeFlags = (state.flags||[]).filter(f=>!f.resolved&&(r.stops||[]).some(s=>s.propId===f.propId));

      const rc = document.createElement('div');
      rc.className = 'card-flat';
      rc.style.cssText = 'cursor:pointer;margin-bottom:6px;border-left:3px solid ' + (routeFlags.length?'var(--red)':'var(--border2)') + ';';
      rc.onclick = function() { openRouteDetail(r.id); };

      const rRow = document.createElement('div');
      rRow.style.cssText = 'display:flex;justify-content:space-between;align-items:center;';

      const rInfo = document.createElement('div');
      rInfo.style.flex = '1';
      rInfo.innerHTML =
        '<div style="font-weight:700;font-size:13px;">' + r.name + '</div>' +
        '<div style="font-size:11px;color:var(--text3);">👷 ' + (crew?.name||'Unassigned') + ' · ' + stops + ' stops · ' + done + '/' + stops + ' done</div>' +
        (routeFlags.length ? '<div style="font-size:11px;color:var(--red);margin-top:3px;font-weight:700;">⚑ ' + routeFlags.length + ' open flag' + (routeFlags.length>1?'s':'') + '</div>' : '');

      const statusCls = r.status==='Done'?'badge-green':r.status==='In Progress'?'badge-yellow':'badge-blue';
      const badge = document.createElement('span');
      badge.className = 'badge ' + statusCls;
      badge.textContent = r.status||'Scheduled';

      rRow.appendChild(rInfo); rRow.appendChild(badge);
      rc.appendChild(rRow);
      card.appendChild(rc);
    });
  } else {
    const noRoute = document.createElement('div');
    noRoute.style.cssText = 'font-size:13px;color:var(--text4);margin-bottom:10px;';
    noRoute.textContent = 'No routes scheduled';
    card.appendChild(noRoute);
  }

  // due properties section
  if (dueProps.length) {
    const dTitle = document.createElement('div');
    dTitle.className = 'sec-title';
    dTitle.style.marginTop = '10px';
    dTitle.textContent = 'Properties Due (' + dueProps.length + ')';
    card.appendChild(dTitle);

    dueProps.forEach(function(p) {
      const pFlags   = (state.flags||[]).filter(f=>f.propId===p.id&&!f.resolved);
      const urgent   = pFlags.filter(f=>f.priority==='Urgent'||f.priority==='High');
      const borderColor = pFlags.length ? (urgent.length?'var(--red)':'var(--orange)') : 'var(--border2)';

      const pc = document.createElement('div');
      pc.className = 'card-flat';
      pc.style.cssText = 'cursor:pointer;margin-bottom:8px;border-left:3px solid ' + borderColor + ';';
      pc.onclick = function() { openPropDetail(p.id); };

      let html =
        '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">' +
          '<div style="flex:1;min-width:0;">' +
            '<div style="font-weight:800;font-size:13px;">' + p.name + '</div>' +
            '<div style="font-size:11px;color:var(--text3);margin-top:1px;">📍 ' + (p.address||'No address') + '</div>' +
            '<div style="font-size:11px;color:var(--orange);margin-top:2px;">🔄 ' + (p.frequency||'Service due') + '</div>' +
            (p.lastServiceDate ? '<div style="font-size:11px;color:var(--text3);">Last: ' + p.lastServiceDate + '</div>' : '');

      if (pFlags.length) {
        html += '<div style="margin-top:6px;background:rgba(248,113,113,.08);border:1px solid rgba(248,113,113,.2);border-radius:8px;padding:7px 9px;">' +
          '<div style="font-size:10px;font-weight:800;color:var(--red);margin-bottom:4px;">⚑ ' + pFlags.length + ' OPEN FLAG' + (pFlags.length>1?'S':'') + '</div>';
        pFlags.slice(0,3).forEach(function(f) {
          const col = PCOLORS[f.priority]||'yellow';
          html += '<div style="font-size:11px;color:var(--text2);padding:3px 0;border-bottom:1px solid rgba(248,113,113,.1);">' +
            '<span class="badge badge-' + col + '" style="font-size:9px;">' + f.priority + '</span> ' + f.service + '</div>' +
            '<div style="font-size:11px;color:var(--text3);">' + f.note + '</div>';
        });
        if (pFlags.length > 3) html += '<div style="font-size:10px;color:var(--text4);">+' + (pFlags.length-3) + ' more</div>';
        html += '</div>';
      }

      html += '</div>' + (pFlags.length ? '<span class="badge badge-red">⚑ ' + pFlags.length + '</span>' : '') + '</div>';
      pc.innerHTML = html;
      card.appendChild(pc);
    });

    const genBtn = document.createElement('button');
    genBtn.className = 'btn btn-green';
    genBtn.style.cssText = 'font-size:12px;margin-top:8px;';
    genBtn.textContent = '✦ Generate Route for These Properties';
    genBtn.onclick = generateSchedule;
    card.appendChild(genBtn);
  }

  detailEl.appendChild(card);
  setTimeout(function() { detailEl.scrollIntoView({behavior:'smooth',block:'nearest'}); }, 50);
}




function quickResolveFlag(flagId, propId) {
  // No silent close. The resolve sheet requires a photo (or a manager note).
  resolveFlag(flagId, propId);
}


// ─── SERVICE DATES HTML BUILDER ───────────────────────────────────────────
function buildServiceDatesHTML(routeId, propId, prop) {
  if (!prop) return '';
  const lastVal = formatDateForInput(prop.lastServiceDate);
  const nextVal = formatDateForInput(prop.nextServiceDate) || calculateNextService(prop);
  const freq    = prop.frequency || '';

  const div = document.createElement('div');
  div.style.cssText = 'margin-top:12px;background:var(--bg3);border-radius:10px;padding:12px;border:1px solid var(--border);';

  div.innerHTML =
    '<div style="font-size:10px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:10px;">📅 SERVICE DATES</div>' +
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">' +
      '<div>' +
        '<div style="font-size:10px;color:var(--text4);margin-bottom:5px;">LAST SERVICE</div>' +
        '<input type="date" id="ls-' + propId + '" value="' + lastVal + '"' +
          ' style="background:var(--bg4);border:1px solid var(--border2);border-radius:8px;padding:7px 8px;color:var(--text);font-size:14px;width:100%;cursor:pointer;"/>' +
      '</div>' +
      '<div>' +
        '<div style="font-size:10px;color:var(--text4);margin-bottom:5px;">NEXT SERVICE</div>' +
        '<input type="date" id="ns-' + propId + '" value="' + nextVal + '"' +
          ' style="background:var(--bg4);border:1px solid var(--border2);border-radius:8px;padding:7px 8px;color:var(--text);font-size:14px;width:100%;cursor:pointer;"/>' +
      '</div>' +
    '</div>' +
    (freq ? '<div style="font-size:11px;color:var(--teal);margin-top:8px;">🔄 Auto-calculated from: ' + freq + '</div>' : '');

  // Attach change listeners after a tick so DOM is ready
  setTimeout(function() {
    var lastInput = document.getElementById('ls-' + propId);
    var nextInput = document.getElementById('ns-' + propId);
    if (lastInput) {
      lastInput.addEventListener('change', function(e) {
        updateStopServiceDate(routeId, propId, 'last', e.target.value);
      });
    }
    if (nextInput) {
      nextInput.addEventListener('change', function(e) {
        updateStopServiceDate(routeId, propId, 'next', e.target.value);
      });
    }
  }, 100);

  return div.outerHTML;
}


// ─── ROUTE STOP MANAGEMENT ─────────────────────────────────────────────────
function removeStop(routeId, propId) {
  const r = state.routes.find(x => x.id === routeId);
  if (!r) return;
  r.stops = (r.stops||[]).filter(s => s.propId !== propId);
  saveAndSync('routes', r);
  openRouteDetail(routeId);
  renderRoutes();
  toast('Stop removed ✓');
}

function addStopToRoute(routeId) {
  const r = state.routes.find(x => x.id === routeId);
  if (!r) return;
  const sel = document.getElementById('add-stop-select-' + routeId);
  if (!sel || !sel.value) { toast('Select a property first'); return; }
  const propId = sel.value;
  if ((r.stops||[]).find(s => s.propId === propId)) { toast('Already on this route'); return; }
  r.stops = r.stops||[];
  r.stops.push({ propId, completed: false, completedServices: [] });
  saveAndSync('routes', r);
  openRouteDetail(routeId);
  renderRoutes();
  toast('Stop added ✓');
}

function moveStop(routeId, propId, dir) {
  const r = state.routes.find(x => x.id === routeId);
  if (!r || !r.stops) return;
  const idx = r.stops.findIndex(s => s.propId === propId);
  if (idx < 0) return;
  const newIdx = idx + dir;
  if (newIdx < 0 || newIdx >= r.stops.length) return;
  const tmp = r.stops[idx];
  r.stops[idx] = r.stops[newIdx];
  r.stops[newIdx] = tmp;
  saveAndSync('routes', r);
  openRouteDetail(routeId);
  toast('Stop reordered ✓');
}


// ─── WORK ORDERS ─────────────────────────────────────────────────────────────

// Work order structure:
// { id, type:'landscape'|'irrigation', community, date, woNumber,
//   address, village, ownerName, requestType, details,
//   assignedTo, status:'open'|'in_progress'|'completed',
//   completedOn, completedPhoto, completedBy }

const WO_TYPES = { landscape: '🌿 Landscaping', irrigation: '💧 Irrigation' };

// ── Manager: main Work Orders screen ─────────────────────────────────────────
