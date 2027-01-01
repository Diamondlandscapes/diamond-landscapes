/* Diamond Landscapes — field-ui
   Classic script, shared globals, no build step. Loaded from index.html. */
// ─── FIELD VIEW (crew) ────────────────────────────────────────────────────
function setFieldDay(day) {
  state.fieldDay = day;
  loadFieldView();
}

function renderFieldView() {
  // populate hidden select for JS compatibility
  const sel = document.getElementById('field-crew-select');
  sel.innerHTML = state.crew.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
  // lock to logged-in crew member
  if (state.loggedInCrewId) sel.value = state.loggedInCrewId;
  loadFieldView();
}


// Same exclusions as the crew Work Orders tab, plus the flags the archive
// action writes (status archived, archivedAt, or an archived boolean).
// A due list that only skips completed/placeholder still shows archived
// team work orders on every crew phone.
function woIsOffActiveList(w) {
  if (!w) return true;
  if (w.status === 'completed' || w.status === 'placeholder' || w.status === 'archived') return true;
  if (w.archived === true) return true;
  if (w.archivedAt) return true;
  return false;
}

function buildDueWOsHTML(crewId) {
  var todayISO = new Date().toISOString().slice(0,10);
  var today = new Date(); today.setHours(0,0,0,0);
  var crew = (state.crew||[]).find(function(c) { return c.id === crewId; });
  var dueWOs = (state.workOrders||[]).filter(function(w) {
    if (typeof LangDisplay !== 'undefined' && LangDisplay.isResidentialCommunity && LangDisplay.isResidentialCommunity(w.community)) return false;
    if (woIsOffActiveList(w)) return false;
    if (!w.dueDate) return false;
    // Match by crew ID OR crew name (in case WO was assigned by name)
    var assignedToMe = w.assignedTo === crewId || (crew && w.assignedTo === crew.name) || w.assignedTo === '__team__';
    if (!assignedToMe) return false;
    return new Date(w.dueDate + 'T00:00:00') <= today;
  });
  if (!dueWOs.length) return '';

  const rows = dueWOs.map(w =>
    `<div style="background:var(--bg3);border-radius:10px;padding:10px 12px;margin-bottom:8px;cursor:pointer;border-left:3px solid var(--orange);"
      onclick="openCrewWODetail('${w.id}')">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;">
        <div>
          <div style="font-weight:800;font-size:13px;">${w.type==='irrigation'?'💧':'🌿'} #${w.woNumber||''} · ${w.ownerName||''}</div>
          <div style="font-size:11px;color:var(--text3);">${w.address||''}</div>
          <div style="font-size:11px;color:var(--text2);margin-top:3px;">${(typeof LangDisplay!=='undefined'?LangDisplay.woField(w,'requestType','requestTypeEs'):(w.requestType||''))}</div>
        </div>
        <div style="text-align:right;flex-shrink:0;">
          <div style="font-size:10px;font-weight:800;color:var(--orange);">⏰ ${t('DUE')}</div>
          <div style="font-size:10px;color:var(--text3);">${w.dueDate}</div>
        </div>
      </div>
    </div>`
  ).join('');

  return `<div style="background:rgba(251,146,60,.08);border:1px solid rgba(251,146,60,.3);border-radius:14px;padding:14px;margin-bottom:12px;">
    <div style="font-size:11px;font-weight:800;color:var(--orange);letter-spacing:1px;margin-bottom:10px;">📋 ${t('WORK ORDERS DUE')}</div>
    ${rows}
  </div>`;
}


function loadFieldView() {
  const crewId = state.loggedInCrewId || document.getElementById('field-crew-select').value;
  const crew   = state.crew.find(c => c.id === crewId);

  renderClockWidget();

  // update header
  const nameEl   = document.getElementById('field-crew-name');
  const roleEl   = document.getElementById('field-crew-role');
  const avatarEl = document.getElementById('field-crew-avatar');
  if (nameEl)   nameEl.textContent   = crew?.name || 'Unknown';
  if (roleEl)   roleEl.textContent   = crew?.role ? t(crew.role) : '';
  if (avatarEl) avatarEl.textContent = crew?.name?.trim()[0]?.toUpperCase() || '?';
  var kicker = document.getElementById('field-route-kicker');
  if (kicker) kicker.textContent = t('YOUR ROUTE TODAY');

  const el = document.getElementById('field-stops');
  if (!crewId) { el.innerHTML = '<div class="card" style="text-align:center;color:var(--text4);font-size:13px;">' + t('Please sign in first') + '</div>'; return; }

  // build day pills — show days that have routes for this crew
  const today    = new Date().toLocaleDateString('en-US',{weekday:'long'});
  const todayISO = new Date().toISOString().slice(0,10);
  const myRoutes = state.routes.filter(r => r.crewId === crewId);

  // hide day pills — field view always shows today only
  const pillsEl = document.getElementById('field-day-pills');
  if (pillsEl) pillsEl.style.display = 'none';

  // Match by specific date first (new model), fall back to day name (legacy)
  const route = findRouteForDate(myRoutes, todayISO, today);
  if (!route) {
    const dueWOsHtml = buildDueWOsHTML(crewId);
    el.innerHTML = dueWOsHtml + (typeof projectsFieldBannerHtml === 'function' ? projectsFieldBannerHtml() : '') + (typeof healthFieldBannerHtml === 'function' ? healthFieldBannerHtml(null) : '') +
      `<div class="card" style="text-align:center;color:var(--text4);font-size:13px;padding:20px;">
        ${t('No route assigned for today')}
      </div>`;
    return;
  }

  // For date-specific routes (new model), use stops directly — no frequency filtering
  // For legacy day-name routes, use week instance (frequency-aware)
  const todayDate = new Date();
  var stops, instance;
  if (route.date) {
    // Date-specific route — use all stops as-is
    stops = route.stops || [];
  } else {
    // Legacy weekly route — use week instance with frequency filtering
    instance = getOrCreateWeekInstance(route, todayDate);
    stops    = instance ? instance.stops || [] : route.stops || [];
  }
  const done = stops.filter(s=>s.completed).length;
  el.innerHTML = `
    ${buildDueWOsHTML(crewId)}
    ${(typeof projectsFieldBannerHtml === 'function' ? projectsFieldBannerHtml() : '')}
    ${(typeof healthFieldBannerHtml === 'function' ? healthFieldBannerHtml(route) : '')}
    <div style="background:linear-gradient(135deg,var(--green3),var(--green2));border-radius:14px;padding:12px 14px;margin-bottom:10px;color:#fff;">
      <div style="font-size:11px;font-weight:700;opacity:.7;letter-spacing:1px;text-transform:uppercase;">${t('Your Route Today')}</div>
      <div style="font-size:22px;font-weight:800;margin-top:2px;">${route.name}</div>
      <div style="display:flex;align-items:center;justify-content:space-between;margin-top:6px;">
        <div style="font-size:13px;opacity:.85;">${done} ${t('of')} ${stops.length} ${t('stops done')}</div>
        <div style="background:rgba(255,255,255,.2);border-radius:20px;padding:3px 12px;font-size:12px;font-weight:700;">${stops.length?Math.round(done/stops.length*100):0}%</div>
      </div>
      <div style="height:4px;background:rgba(255,255,255,.2);border-radius:4px;margin-top:8px;overflow:hidden;">
        <div style="height:100%;width:${stops.length?Math.round(done/stops.length*100):0}%;background:#fff;border-radius:4px;transition:width .5s;"></div>
      </div>
    </div>
    ${typeof sprayRouteLoadOutHtml === 'function' ? sprayRouteLoadOutHtml(route, stops, route.date || todayISO) : ''}
    ${stops.map((s,i) => {
      const prop = state.properties.find(p => p.id === s.propId);
      const openFlags = (state.flags||[]).filter(f=>f.propId===s.propId&&!f.resolved);
      const hasChecklist = (prop?.checklist||[]).length > 0;
      const borderColor = s.completed ? 'var(--green)' : openFlags.length ? 'var(--red)' : hasChecklist ? 'var(--yellow)' : 'var(--border)';
      return `<div class="stop-card" style="margin-bottom:8px;border-left:3px solid ${borderColor};border-radius:0 12px 12px 0;overflow:hidden;">

        <div class="stop-head" onclick="toggleStop('fs-${i}')" style="padding:12px;">
          <div style="display:flex;gap:10px;align-items:center;flex:1;min-width:0;">
            <div style="width:28px;height:28px;border-radius:50%;flex-shrink:0;
              background:${s.completed?'var(--green3)':'var(--bg4)'};
              border:2px solid ${s.completed?'var(--green)':'var(--border2)'};
              display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;
              color:${s.completed?'#fff':'var(--text3)'};">${s.completed?'✓':i+1}</div>
            <div style="flex:1;min-width:0;">
              <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                <div style="font-weight:700;font-size:15px;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${prop?.name||'Property'}</div>
                ${openFlags.length?`<span style="background:rgba(248,81,73,.15);border-radius:20px;padding:1px 6px;font-size:10px;font-weight:700;color:var(--red);flex-shrink:0;">⚑${openFlags.length}</span>`:''}
                ${hasChecklist&&!s.completed?`<span style="background:rgba(250,204,21,.12);border-radius:20px;padding:1px 6px;font-size:10px;font-weight:700;color:var(--yellow);flex-shrink:0;">⚠</span>`:''}
              </div>
              ${s.completed?`<div style="font-size:11px;color:var(--green);margin-top:2px;">✓ ${t('Done')}${s.completedAt?' · '+s.completedAt:''}</div>`:''}
            </div>
            <i class="ti ti-chevron-down" style="font-size:14px;color:var(--text3);transition:transform .2s;flex-shrink:0;" id="fs-chevron-${i}"></i>
          </div>
        </div>

        <div class="stop-body" id="fs-${i}" style="padding:0 12px 12px;">
          ${s.completed ? `
          ${typeof healthReportStopHtml === 'function' ? healthReportStopHtml(s.propId, route) : ''}
          <div style="background:rgba(63,185,80,.08);border:1px solid rgba(63,185,80,.2);border-radius:10px;padding:12px;margin-bottom:10px;">
            <div style="font-size:13px;font-weight:700;color:var(--green);margin-bottom:4px;">${t('✓ Job Complete')}</div>
            ${s.completedBy?`<div style="font-size:12px;color:var(--text3);">${t('by')} ${s.completedBy}</div>`:''}
            ${jobCostArrivedControl(route.id, s)}
            ${(s.completedServices||[]).length?`<div style="font-size:12px;color:var(--text3);margin-top:3px;">${s.completedServices.join(' · ')}</div>`:''}
            ${typeof StopYardPhotos !== 'undefined' ? StopYardPhotos.stopPhotosHtml(s, { lang: (typeof getCrewLang === 'function' && getCrewLang() === 'es') ? 'es' : 'en', name: prop?.name || '' }) : (s.completedPhoto?`<img src="${s.completedPhoto}" referrerpolicy="no-referrer" onclick="openPhoto('${s.completedPhoto}','${prop?.name||''}')" style="width:100%;border-radius:8px;margin-top:8px;cursor:zoom-in;" onerror="this.style.display='none'"/>`:'')}
          </div>` : `

          ${hasChecklist ? `
          <div style="background:rgba(250,204,21,.08);border:1px solid rgba(250,204,21,.25);border-radius:10px;padding:12px;margin-bottom:10px;">
            <div style="font-size:10px;font-weight:800;color:var(--yellow);letter-spacing:1px;margin-bottom:8px;">⚠ ${t('PROPERTY INSTRUCTIONS')}</div>
            ${(prop.checklist||[]).map(item=>`<div style="display:flex;gap:8px;align-items:flex-start;padding:6px 0;border-bottom:1px solid rgba(250,204,21,.1);">
              <span style="font-size:14px;flex-shrink:0;color:var(--yellow);">${item.requiresPhoto?'📷':'✓'}</span>
              <div style="font-size:14px;color:var(--text);line-height:1.5;font-weight:500;">${typeof LangDisplay!=='undefined'?LangDisplay.noteHtml(item.text, item.textEs):tf(item.text)}</div>
            </div>`).join('')}
          </div>` : ''}

          ${openFlags.length ? `
          <button onclick="openCrewPropFlags('${s.propId}')" style="width:100%;padding:12px 14px;background:rgba(248,81,73,.08);border:1px solid rgba(248,81,73,.2);border-radius:10px;color:var(--red);font-size:14px;font-weight:700;cursor:pointer;display:flex;align-items:center;gap:8px;margin-bottom:10px;text-align:left;">
            <i class="ti ti-flag" style="font-size:18px;flex-shrink:0;"></i>
            <div style="flex:1;">
              <div>${openFlags.length} ${t(openFlags.length>1?'open flags':'open flag')} ${t('on this property')}</div>
              <div style="font-size:11px;font-weight:400;opacity:.7;margin-top:2px;">${t('Tap to view and resolve')}</div>
            </div>
            <i class="ti ti-chevron-right" style="font-size:14px;opacity:.5;flex-shrink:0;"></i>
          </button>` : ''}

          ${typeof healthStopTaskHtml === 'function' ? healthStopTaskHtml(s.propId) : ''}
          ${typeof healthReportStopHtml === 'function' ? healthReportStopHtml(s.propId, route) : ''}
          ${typeof routeStopExtrasHtml === 'function' ? routeStopExtrasHtml(s, route) : ''}
          ${typeof woStopWorkOrdersHtml === 'function' ? woStopWorkOrdersHtml(s.propId) : ''}

          ${prop?.notes||prop?.notesEs?`<div style="background:rgba(250,204,21,.06);border:1px solid rgba(250,204,21,.15);border-radius:8px;padding:10px;font-size:13px;color:var(--yellow);margin-bottom:10px;line-height:1.4;">📝 ${typeof LangDisplay!=='undefined'?LangDisplay.noteHtml(prop.notes, prop.notesEs):tf(prop.notes)}</div>`:''}

          ${prop?.address ? `
          <div style="display:flex;align-items:center;justify-content:space-between;background:var(--bg3);border-radius:10px;padding:10px 12px;margin-bottom:10px;gap:10px;">
            <div style="min-width:0;flex:1;">
              <div style="font-size:9px;font-weight:800;color:var(--text3);letter-spacing:1px;text-transform:uppercase;margin-bottom:3px;">${t('Address')}</div>
              <div style="font-size:13px;color:var(--text2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${prop.address}</div>
            </div>
            <a href="https://maps.google.com/?q=${encodeURIComponent(prop.address)}" target="_blank" onclick="event.stopPropagation();logStopNavigateTapped('${route.id}','${s.propId}');"
               style="flex-shrink:0;display:inline-flex;align-items:center;gap:5px;background:rgba(88,166,255,.15);border:1px solid rgba(88,166,255,.3);border-radius:8px;padding:10px 16px;color:var(--blue);text-decoration:none;font-size:14px;font-weight:700;min-height:42px;">
              <i class="ti ti-navigation" style="font-size:16px;"></i>${t('Go')}
            </a>
          </div>` : ''}

          ${(prop?.services||[]).length ? `
          <div style="margin-bottom:12px;">
            <div style="font-size:9px;font-weight:800;color:var(--text3);letter-spacing:1px;text-transform:uppercase;margin-bottom:6px;">${t('Services')}</div>
            ${(prop.services||[]).map(svc=>`
            <div style="display:flex;align-items:center;justify-content:space-between;padding:11px 12px;background:var(--bg3);border-radius:8px;margin-bottom:4px;">
              <span style="font-size:14px;color:var(--text);">${svc}</span>
              <input type="checkbox" ${(s.completedServices||[]).includes(svc)?'checked':''}
                onchange="toggleService('${route.id}','${s.propId}','${svc}',this.checked)"
                style="width:22px;height:22px;accent-color:var(--green);cursor:pointer;flex-shrink:0;"/>
            </div>`).join('')}
          </div>` : ''}

          ${communityFieldButtons(s.propId)}
          ${jobCostArrivedControl(route.id, s)}
          ${typeof healthReportLockNoteHtml === 'function' ? healthReportLockNoteHtml(s.propId) : ''}
          <button onclick="openStopCompletion('${route.id}','${s.propId}')"
            ${typeof healthReportBlocksStop === 'function' && healthReportBlocksStop(s.propId) ? 'disabled' : ''}
            style="width:100%;padding:16px;background:var(--green2);border:none;border-radius:12px;color:#fff;font-size:16px;font-weight:700;cursor:pointer;margin-bottom:8px;display:flex;align-items:center;justify-content:center;gap:8px;${typeof healthReportBlocksStop === 'function' && healthReportBlocksStop(s.propId) ? 'opacity:.45;cursor:not-allowed;' : ''}">
            <i class="ti ti-camera" style="font-size:20px;"></i> ${t('Complete Job')}
          </button>
          <button onclick="event.stopPropagation();openAddFlag('${s.propId}')"
            style="width:100%;padding:12px;background:rgba(240,136,62,.08);border:1px solid rgba(240,136,62,.25);border-radius:10px;color:var(--orange);font-size:13px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;">
            <i class="ti ti-flag-2" style="font-size:15px;"></i> ${t('Report an Issue')}
          </button>`}

        </div>
      </div>`;
    }).join('')}`;
  setTimeout(function() { patchFirebaseImages(el); }, 150);
  maybeShowUpcomingStopHeadsUp(route, stops);
}
