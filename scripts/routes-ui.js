/* Diamond Landscapes — routes-ui
   Classic script, shared globals, no build step. Loaded from index.html. */
// ─── ROUTES ───────────────────────────────────────────────────────────────

// Track which month the routes calendar is showing
if (!window._routesCalYear)  window._routesCalYear  = new Date().getFullYear();
if (!window._routesCalMonth) window._routesCalMonth = new Date().getMonth();

function renderRoutes() {
  var newRouteBtn = document.getElementById('new-route-btn');
  if (newRouteBtn) newRouteBtn.style.display = state.role === 'manager' ? '' : 'none';

  // Default to calendar view
  routesShowCalendar();
}

function routesShowCalendar() {
  document.getElementById('routes-calendar-view').style.display = '';
  document.getElementById('routes-day-view').style.display = 'none';
  document.getElementById('routes-back-btn').style.display = 'none';
  document.getElementById('routes-header-title').textContent = 'Routes';
  document.getElementById('routes-header-sub').style.display = 'none';
  renderRoutesCalendar();
}

function routesShowDay(dateISO) {
  state.routeDate = dateISO;
  document.getElementById('routes-calendar-view').style.display = 'none';
  document.getElementById('routes-day-view').style.display = '';
  document.getElementById('routes-back-btn').style.display = '';

  var d = new Date(dateISO + 'T12:00:00');
  var label = d.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'});
  document.getElementById('routes-header-title').textContent = d.toLocaleDateString('en-US',{month:'short',day:'numeric'});
  var sub = document.getElementById('routes-header-sub');
  sub.textContent = label;
  sub.style.display = '';

  renderRouteDayList(dateISO);
}

function renderRoutesCalendar() {
  var year  = window._routesCalYear;
  var month = window._routesCalMonth;
  var today = new Date();
  var todayISO = today.toISOString().slice(0,10);

  var label = new Date(year, month, 1).toLocaleDateString('en-US',{month:'long',year:'numeric'});
  document.getElementById('routes-cal-label').textContent = label;

  var firstDay   = new Date(year, month, 1).getDay();
  var daysInMon  = new Date(year, month+1, 0).getDate();
  var DAY_SHORT  = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

  // Build date→routes map
  var routesByDate = {};
  (state.routes||[]).forEach(function(r) {
    var key = r.date || '';
    if (!key) return;
    if (!routesByDate[key]) routesByDate[key] = [];
    routesByDate[key].push(r);
  });

  var html = '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;margin-bottom:4px;">';
  DAY_SHORT.forEach(function(d) {
    html += '<div style="text-align:center;font-size:10px;font-weight:700;color:var(--text4);padding:4px 0;">' + d + '</div>';
  });
  html += '</div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px;">';

  for (var i = 0; i < firstDay; i++) html += '<div></div>';

  for (var day = 1; day <= daysInMon; day++) {
    var dateISO   = year + '-' + String(month+1).padStart(2,'0') + '-' + String(day).padStart(2,'0');
    var dayRoutes = routesByDate[dateISO] || [];
    var hasRoutes = dayRoutes.length > 0;
    var isToday   = dateISO === todayISO;
    var isPast    = dateISO < todayISO;
    var totalDone = dayRoutes.reduce(function(s,r){ return s+(r.stops||[]).filter(function(st){return st.completed;}).length; }, 0);
    var totalStop = dayRoutes.reduce(function(s,r){ return s+(r.stops||[]).length; }, 0);
    var allDone   = hasRoutes && totalStop > 0 && totalDone === totalStop;

    var bg, border, textColor;
    if (isToday && hasRoutes)       { bg='rgba(63,185,80,.15)'; border='2px solid var(--green)'; textColor='var(--green)'; }
    else if (isToday)               { bg='rgba(63,185,80,.08)'; border='1.5px solid rgba(63,185,80,.4)'; textColor='var(--green)'; }
    else if (hasRoutes && allDone)  { bg='rgba(63,185,80,.08)'; border='1px solid rgba(63,185,80,.2)'; textColor='var(--text)'; }
    else if (hasRoutes)             { bg='var(--bg2)'; border='1px solid var(--border2)'; textColor='var(--text)'; }
    else                            { bg='transparent'; border='1px solid transparent'; textColor=isPast?'var(--text4)':'var(--text3)'; }

    html += '<div onclick="' + (hasRoutes ? 'routesShowDay(\'' + dateISO + '\')' : '') + '" '
      + 'style="border-radius:9px;padding:6px 4px;min-height:56px;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;cursor:' + (hasRoutes?'pointer':'default') + ';background:' + bg + ';border:' + border + ';transition:all .15s;box-sizing:border-box;" '
      + (hasRoutes ? 'onmouseover="this.style.background=\'var(--bg3)\'" onmouseout="this.style.background=\'' + bg + '\'"' : '') + '>'
      + '<div style="font-size:13px;font-weight:' + (isToday?'800':'600') + ';color:' + textColor + ';margin-bottom:4px;">' + day + '</div>';

    if (hasRoutes) {
      // Show truck dots
      html += '<div style="display:flex;flex-wrap:wrap;gap:2px;justify-content:center;margin-bottom:3px;">';
      dayRoutes.slice(0,4).forEach(function(r) {
        var done = (r.stops||[]).filter(function(s){return s.completed;}).length;
        var tot  = (r.stops||[]).length;
        var dotColor = (done===tot && tot>0) ? 'var(--green)' : isToday ? 'var(--teal)' : 'var(--text3)';
        html += '<div style="width:5px;height:5px;border-radius:50%;background:' + dotColor + ';"></div>';
      });
      if (dayRoutes.length > 4) html += '<div style="font-size:8px;color:var(--text3);">+' + (dayRoutes.length-4) + '</div>';
      html += '</div>';
      html += '<div style="font-size:9px;color:var(--text3);">' + dayRoutes.length + ' route' + (dayRoutes.length>1?'s':'') + '</div>';
      if (totalStop > 0) html += '<div style="font-size:9px;color:' + (allDone?'var(--green)':'var(--text4)') + ';">' + totalDone + '/' + totalStop + '</div>';
    }

    html += '</div>';
  }
  html += '</div>';
  document.getElementById('routes-cal-grid').innerHTML = html;
}

function shiftRoutesCalMonth(dir) {
  window._routesCalMonth += dir;
  if (window._routesCalMonth > 11) { window._routesCalMonth = 0;  window._routesCalYear++; }
  if (window._routesCalMonth < 0)  { window._routesCalMonth = 11; window._routesCalYear--; }
  renderRoutesCalendar();
}

function renderRouteDayList(dateISO) {
  var filtered = (state.routes||[]).filter(function(r) {
    if (r.date) return r.date === dateISO;
    var d = new Date(dateISO + 'T12:00:00');
    return r.day === d.toLocaleDateString('en-US',{weekday:'long'});
  });

  var el = document.getElementById('routes-list');
  if (!el) return;
  if (!filtered.length) {
    el.innerHTML = '<div class="card" style="text-align:center;color:var(--text4);font-size:13px;padding:24px;">No routes for this day.</div>';
    return;
  }
  el.innerHTML = filtered.map(function(r) {
    var crew  = (state.crew||[]).find(function(c){ return c.id === r.crewId; });
    var stops = (r.stops||[]).length;
    var done  = (r.stops||[]).filter(function(s){ return s.completed; }).length;
    var pct   = stops ? Math.round((done/stops)*100) : 0;
    return '<div class="card" style="cursor:pointer;border-left:3px solid ' + (r.status==='Done'?'var(--green)':r.status==='In Progress'?'var(--yellow)':'var(--border2)') + ';" onclick="openRouteDetail(\'' + r.id + '\')">'
      + '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:10px;">'
        + '<div>'
          + '<div style="font-size:16px;font-weight:800;">' + r.name + '</div>'
          + '<div style="font-size:12px;color:var(--text3);margin-top:3px;"><i class="ti ti-user" style="font-size:12px;"></i> ' + (crew?.name||'Unassigned') + ' · ' + stops + ' stops</div>'
        + '</div>'
        + '<span class="badge badge-' + (r.status==='Done'?'green':r.status==='In Progress'?'yellow':'blue') + '">' + (r.status||'Scheduled') + '</span>'
      + '</div>'
      + '<div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text3);margin-bottom:6px;">'
        + '<span>' + done + '/' + stops + ' completed</span><span>' + pct + '%</span>'
      + '</div>'
      + '<div class="inv-bar"><div class="inv-fill" style="width:' + pct + '%;background:linear-gradient(90deg,var(--green3),var(--lime));"></div></div>'
    + '</div>';
  }).join('');
}

// Keep setRouteDate for legacy compat (called from dispatch board etc)
function setRouteDate(d) {
  state.routeDate = d;
  if (state.currentTab === 'routes') routesShowDay(d);
}



// ── One-time reset: wipe all route stop completion data ──────────────────
// Run from console: resetAllRoutes()
function resetAllRoutes() {
  if (!confirm('This will clear ALL completed stops on ALL routes. Are you sure?')) return;
  var count = 0;
  state.routes.forEach(function(r) {
    (r.stops||[]).forEach(function(s) {
      if (s.completed) {
        s.completed          = false;
        s.completedAt        = '';
        s.completedAtISO     = '';
        s.completedBy        = '';
        s.completedServices  = [];
        s.completedNotes     = '';
        s.completedPhoto     = '';
        s.completedPhotoFront = '';
        s.completedPhotoBack = '';
        count++;
      }
    });
    saveAndSync('routes', r);
  });
  save();
  toast('✓ Reset ' + count + ' completed stops across all routes');
  renderRoutes(); renderDashboard();
  return count + ' stops cleared';
}


// Run from console: migrateRouteDates()
function migrateRouteDates() {
  var year = new Date().getFullYear();
  var migrated = 0;
  state.routes.forEach(function(r) {
    if (r.date) return; // already has date
    // Parse "8/3 T1", "8/4 T2" etc
    var m = (r.name||'').match(/^(\d{1,2})\/(\d{1,2})/);
    if (m) {
      var month = m[1].padStart(2,'0');
      var day   = m[2].padStart(2,'0');
      r.date = year + '-' + month + '-' + day;
      // Keep day field for backward compat
      var d = new Date(r.date + 'T12:00:00');
      r.day = d.toLocaleDateString('en-US',{weekday:'long'});
      gsSave('routes', r);
      migrated++;
    }
  });
  save();
  toast('Migrated ' + migrated + ' routes with specific dates');
  renderRoutes();
  return migrated + ' routes migrated';
}

function setRouteDate(d) { state.routeDate = d; renderRoutes(); }
function shiftRouteWeek(dir) {
  var d = new Date(state.routeDate + 'T12:00:00');
  d.setDate(d.getDate() + (dir * 7));
  state.routeDate = d.toISOString().slice(0,10);
  renderRoutes();
}
function setRouteDay(d) { // legacy compat
  var today = new Date();
  var days  = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  var target = days.indexOf(d);
  if (target === -1) return;
  var curr = today.getDay();
  var diff = target - curr;
  var date = new Date(today);
  date.setDate(today.getDate() + diff);
  state.routeDate = date.toISOString().slice(0,10);
  renderRoutes();
}

function openRouteDetail(id) {
  const r = state.routes.find(x => x.id === id);
  if (!r) return;
  window._openRouteId = id;
  const crew = state.crew.find(c => c.id === r.crewId);
  // Build editable title
  const rpTitle = document.getElementById('rp-title');
  rpTitle.innerHTML = '';
  const nameInput = document.createElement('input');
  nameInput.value = r.name;
  nameInput.style.cssText = 'background:transparent;border:none;border-bottom:1px solid var(--border2);color:var(--text);font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif,sans-serif;font-size:18px;font-weight:800;width:100%;outline:none;padding:2px 0;';
  nameInput.onblur = () => {
    const val = nameInput.value.trim();
    if (val && val !== r.name) {
      r.name = val;
      saveAndSync('routes', r);
      renderRoutes();
      toast('Route renamed ✓');
    }
  };
  nameInput.onkeydown = (e) => { if (e.key === 'Enter') nameInput.blur(); };
  rpTitle.appendChild(nameInput);
  const stops = r.stops || [];

  let html = `
    <div class="card" style="margin-bottom:12px;">`;

  if (state.role === 'manager') {
    // Manager: editable grid + P&L
    var pnl = getRoutePnL(r);
    var pnlColor = pnl.margin > 0 ? 'var(--green)' : pnl.margin === 0 ? 'var(--yellow)' : 'var(--red)';
    html += `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;box-sizing:border-box;">
        <div>
          <div style="font-size:10px;color:var(--text3);font-weight:700;letter-spacing:1px;margin-bottom:4px;">DAY</div>
          <select onchange="updateRouteDay('${r.id}',this.value)" style="width:100%;background:var(--bg3);border:1px solid var(--border2);border-radius:8px;padding:6px 8px;color:var(--text);font-size:12px;box-sizing:border-box;">
            ${['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map(d=>`<option ${r.day===d?'selected':''}>${d}</option>`).join('')}
          </select>
        </div>
        <div>
          <div style="font-size:10px;color:var(--text3);font-weight:700;letter-spacing:1px;margin-bottom:4px;">CREW</div>
          <select onchange="updateRouteCrew('${r.id}',this.value)" style="width:100%;background:var(--bg3);border:1px solid var(--border2);border-radius:8px;padding:6px 8px;color:var(--text);font-size:12px;box-sizing:border-box;max-width:100%;">
            <option value="">Unassigned</option>
            ${(state.crew||[]).map(c=>`<option value="${c.id}" ${r.crewId===c.id?'selected':''}>${c.name}</option>`).join('')}
          </select>
        </div>
        <div>
          <div style="font-size:10px;color:var(--text3);font-weight:700;letter-spacing:1px;margin-bottom:4px;">STATUS</div>
          <select onchange="updateRouteStatus('${r.id}',this.value)" style="width:100%;background:var(--bg3);border:1px solid var(--border2);border-radius:8px;padding:6px 8px;color:var(--text);font-size:12px;box-sizing:border-box;">
            ${['Scheduled','In Progress','Done'].map(s=>`<option ${r.status===s?'selected':''}>${s}</option>`).join('')}
          </select>
        </div>
        <div>
          <div style="font-size:10px;color:var(--text3);font-weight:700;letter-spacing:1px;margin-bottom:4px;">STOPS</div>
          <div style="font-size:20px;font-weight:800;color:var(--text);padding:4px 0;">${stops.length}</div>
        </div>
      </div>
      <div style="margin-top:10px;">
        <div style="font-size:10px;color:var(--text3);font-weight:700;letter-spacing:1px;margin-bottom:4px;">PEOPLE ON THIS TRUCK</div>
        <input type="number" min="1" max="30" inputmode="numeric" placeholder="optional"
          value="${r.crewCount > 0 ? r.crewCount : ''}"
          onchange="updateRouteCrewCount('${r.id}', this.value)"
          style="width:120px;background:var(--bg3);border:1px solid var(--border2);border-radius:8px;padding:6px 8px;color:var(--text);font-size:13px;"/>
        <div style="font-size:10px;color:var(--text4);margin-top:4px;">Optional. Job costing uses this for man-hours. Pay is not stored on the route.</div>
      </div>
      ${pnl.revenue > 0 ? `
      <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border);">
        <div style="font-size:10px;font-weight:700;color:var(--text3);letter-spacing:1.5px;text-transform:uppercase;margin-bottom:8px;">Route P&L · ${pnl.truck||'Truck'}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;">
          <div style="background:var(--bg3);border-radius:8px;padding:8px;text-align:center;">
            <div style="font-size:15px;font-weight:700;color:var(--blue);">$${pnl.revenue.toFixed(0)}</div>
            <div style="font-size:9px;color:var(--text3);text-transform:uppercase;letter-spacing:.8px;margin-top:2px;">Revenue</div>
          </div>
          <div style="background:var(--bg3);border-radius:8px;padding:8px;text-align:center;">
            <div style="font-size:15px;font-weight:700;color:var(--text2);">$${pnl.cost.toFixed(0)}</div>
            <div style="font-size:9px;color:var(--text3);text-transform:uppercase;letter-spacing:.8px;margin-top:2px;">Cost</div>
          </div>
          <div style="background:var(--bg3);border-radius:8px;padding:8px;text-align:center;">
            <div style="font-size:15px;font-weight:700;color:${pnlColor};">$${pnl.margin.toFixed(0)}</div>
            <div style="font-size:9px;color:var(--text3);text-transform:uppercase;letter-spacing:.8px;margin-top:2px;">${pnl.marginPct.toFixed(0)}% Margin</div>
          </div>
        </div>
        <div style="font-size:10px;color:var(--text3);margin-top:6px;" title="${pnl.laborBasis}">${pnl.laborBasis}</div>
      </div>` : '<div style="font-size:11px;color:var(--text3);margin-top:8px;">Add monthly rates to properties to see P&L</div>'}
    `;
  } else {
    // Crew viewer: clean read-only summary
    const done = stops.filter(s=>s.completed).length;
    const pct  = stops.length ? Math.round((done/stops.length)*100) : 0;
    html += `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <div>
          <div style="font-size:16px;font-weight:800;">${r.name}</div>
          <div style="font-size:12px;color:var(--text3);margin-top:2px;">📅 ${r.day}${crew?' · 👷 '+crew.name:''}</div>
        </div>
        <span class="badge badge-${r.status==='Done'?'green':r.status==='In Progress'?'yellow':'blue'}">${r.status||'Scheduled'}</span>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text3);margin-bottom:6px;">
        <span>${done}/${stops.length} complete</span><span>${pct}%</span>
      </div>
      <div class="inv-bar"><div class="inv-fill" style="width:${pct}%;background:linear-gradient(90deg,var(--green3),var(--lime));"></div></div>`;
  }

  html += `</div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
      <div style="font-size:14px;font-weight:700;">STOPS (${stops.length})</div>
      ${state.role==='manager' && stops.length ? `<button class="btn-sm" onclick="openBulkMonthlyPattern('${r.id}')" style="background:rgba(163,230,53,.12);color:var(--lime);border:1px solid rgba(163,230,53,.3);">📅 Set Monthly Pattern</button>` : ''}
    </div>`;
    // Add Stop card — manager only
    if (state.role === 'manager') {
      html += '<div style="background:var(--bg3);border-radius:12px;padding:12px;margin-bottom:12px;border:1px solid var(--border);">';
      html += '<div style="font-size:11px;color:var(--text3);font-weight:700;letter-spacing:1px;margin-bottom:8px;">ADD STOP</div>';
      const existingIds = new Set((r.stops||[]).map(s=>s.propId));
      const addableProps = (state.properties||[]).filter(p=>!existingIds.has(p.id) && isListedCustomer(p));
      let optHtml = '<option value="">— Search & select property —</option>';
      addableProps.sort((a,b)=>(a.name||'').localeCompare(b.name||'')).forEach(p => {
        optHtml += '<option value="' + p.id + '">' + p.name + (p.address?' · '+p.address:'')+'</option>';
      });
      html += '<div style="display:flex;flex-direction:column;gap:8px;">';
      html += '<select id="add-stop-select-' + r.id + '" style="width:100%;background:var(--bg4);border:1px solid var(--border2);border-radius:8px;padding:8px;color:var(--text);font-size:13px;box-sizing:border-box;">' + optHtml + '</select>';
      html += '<button class="btn btn-green" onclick="addStopToRoute(\''+ r.id +'\')" style="width:100%;font-size:13px;padding:8px 14px;">+ Add Stop</button>';
      html += '</div></div>';
    }
  if (typeof sprayRouteLoadOutHtml === 'function') {
    html += sprayRouteLoadOutHtml(r, stops, r.date || state.routeDate);
  }
  if (!stops.length) {
    html += `<div style="font-size:13px;color:var(--text4);text-align:center;padding:16px;">No stops added yet</div>`;
  } else {
    stops.forEach((origStop,i) => {
      const s = (!r.date && origStop.completed && typeof stopCompletedOn === 'function' && !stopCompletedOn(r, origStop, new Date()))
        ? Object.assign({}, origStop, { completed: false, completedAt: '', completedAtISO: '', completedBy: '', completedServices: [], completedNotes: '', completedPhoto: '', completedPhotoFront: '', completedPhotoBack: '' })
        : origStop;
      const prop = state.properties.find(p => p.id === s.propId);
      const flags = state.flags.filter(f => f.propId === s.propId && !f.resolved);
      html += `<div class="stop-card" data-idx="${i}" data-prop="${s.propId}">
        <div class="stop-head" onclick="toggleStop('stop-${id}-${i}')">
          <div style="display:flex;gap:10px;align-items:center;flex:1;min-width:0;">
            <div style="width:26px;height:26px;border-radius:50%;background:${s.completed?'var(--green3)':'var(--bg4)'};
              border:2px solid ${s.completed?'var(--green)':'var(--border2)'};flex-shrink:0;
              display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:${s.completed?'#fff':'var(--text3)'};">${i+1}</div>
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <div style="font-weight:700;font-size:14px;">${prop?.name||'Unknown'}</div>
                ${s.completed?'<span style="font-size:10px;color:var(--green);font-weight:700;">✓</span>':''}
              </div>
              ${prop?.address ? `<a href="https://maps.google.com/?q=${encodeURIComponent(prop.address)}" target="_blank" onclick="event.stopPropagation();" style="font-size:11px;color:var(--blue);text-decoration:none;display:flex;align-items:center;gap:3px;"><i class="ti ti-map-pin" style="font-size:11px;"></i>${prop.address}</a>` : ''}
              ${_cuCommunity(prop) ? `<div style="font-size:11px;color:var(--teal);margin-top:2px;">${_cuCounts(prop).villages} villages · ${_cuCounts(prop).addresses} units</div>` : ''}
              ${flags.length ? `<button onclick="event.stopPropagation();openManagerFlagDetail('${s.propId}')" style="display:inline-flex;align-items:center;gap:4px;margin-top:4px;background:rgba(248,81,73,.12);border:1px solid rgba(248,81,73,.3);border-radius:20px;padding:2px 8px;color:var(--red);font-size:11px;font-weight:700;cursor:pointer;">⚑ ${flags.length} open flag${flags.length>1?'s':''} — tap to view</button>` : ''}
            </div>
          </div>
          <div style="display:flex;gap:5px;align-items:center;flex-shrink:0;">
            ${state.role==='manager'?`
              <button onclick="event.stopPropagation();moveStop('${r.id}','${s.propId}',-1)" ${i===0?'disabled':''} style="background:none;border:1px solid var(--border2);border-radius:6px;color:var(--text3);font-size:11px;width:24px;height:24px;cursor:pointer;padding:0;">↑</button>
              <button onclick="event.stopPropagation();moveStop('${r.id}','${s.propId}',1)" ${i===stops.length-1?'disabled':''} style="background:none;border:1px solid var(--border2);border-radius:6px;color:var(--text3);font-size:11px;width:24px;height:24px;cursor:pointer;padding:0;">↓</button>
              <button onclick="event.stopPropagation();removeStop('${r.id}','${s.propId}')" style="background:rgba(248,113,113,.1);border:1px solid rgba(248,113,113,.3);border-radius:6px;color:var(--red);font-size:11px;width:24px;height:24px;cursor:pointer;padding:0;">✕</button>
            `:''}
          </div>
        </div>
        <div class="stop-body" id="stop-${id}-${i}">
          <div style="margin-top:10px;">
            <div class="sec-title">Services</div>
            ${(prop?.services||[]).map(svc => `
              <div class="svc-item">
                <span style="font-size:13px;">${svc}</span>
                <input type="checkbox" ${s.completedServices?.includes(svc)?'checked':''} 
                  onchange="toggleService('${r.id}','${s.propId}','${svc}',this.checked)"
                  style="width:18px;height:18px;accent-color:var(--green);cursor:pointer;"/>
              </div>`).join('')}
            ${typeof healthReportStopHtml === 'function' ? healthReportStopHtml(s.propId, r) : ''}
            ${typeof routeStopExtrasHtml === 'function' ? routeStopExtrasHtml(s, r) : ''}
            ${typeof woStopWorkOrdersHtml === 'function' ? woStopWorkOrdersHtml(s.propId) : ''}
            ${prop?.notes?`<div style="background:rgba(250,204,21,.08);border:1px solid rgba(250,204,21,.2);border-radius:8px;padding:10px;margin-top:8px;font-size:12px;color:var(--yellow);">📝 ${prop.notes}</div>`:''}
            ${communityFieldButtons(s.propId)}
            ${s.completed
              ? `<div style="margin-top:10px;background:rgba(74,222,128,.08);border:1px solid rgba(74,222,128,.25);border-radius:10px;padding:10px;">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:6px;">
                    <div style="font-size:12px;font-weight:700;color:var(--green);">✓ Completed</div>
                    ${(()=>{
                      // Calculate duration from previous completed stop.
                      // First stop of the day prefers the real "left the shop"
                      // timestamp (logged when Navigate was tapped); falls back
                      // to an assumed 8:00 AM EST start if that's not available.
                      var allCompleted = stops.filter(st=>st.completed&&st.completedAtISO).sort((a,b)=>new Date(a.completedAtISO)-new Date(b.completedAtISO));
                      var myIdx = allCompleted.findIndex(st=>st.propId===s.propId);
                      var isFirstOfDay = myIdx === 0;
                      var usedAssumed = false;
                      var prevISO;
                      if (isFirstOfDay) {
                        if (s.navigateTappedAtISO) { prevISO = s.navigateTappedAtISO; }
                        else { prevISO = estWallTimeISO(s.completedAtISO, ASSUMED_ROUTE_START_HOUR, 0); usedAssumed = true; }
                      } else {
                        prevISO = allCompleted[myIdx-1].completedAtISO;
                      }
                      var dur = calcStopDuration(prevISO, s.completedAtISO);
                      var col = durationColor(dur);
                      window._lastStopBreakdown = getStopTimeBreakdown(allCompleted, myIdx); // stashed for the line below
                      return dur !== null
                        ? `<span style="font-size:11px;font-weight:700;color:${col};background:${col}1a;border:1px solid ${col}40;border-radius:20px;padding:2px 8px;">⏱ ${formatDuration(dur)}${usedAssumed?'*':''}</span>`
                        : '';
                    })()}
                  </div>
                  ${(()=>{
                    var b = window._lastStopBreakdown; window._lastStopBreakdown = null;
                    if (!b) return '';
                    var parts = [];
                    if (b.wrapUpMin !== null && b.wrapUpMin > 0) parts.push('⏸ ' + formatDuration(b.wrapUpMin) + ' wrap-up');
                    parts.push('🚗 ' + formatDuration(b.driveMin) + ' drive');
                    if (b.workMin !== null) parts.push('🔧 ' + formatDuration(b.workMin) + ' work');
                    return `<div style="font-size:10px;color:var(--text4);margin-bottom:4px;">${parts.join(' · ')}</div>`;
                  })()}
                  ${s.completedAt?`<div style="font-size:11px;color:var(--text3);">${s.completedAt}${s.completedAtISO?' · '+formatTimeEST(s.completedAtISO):''}</div>`:''}
                  ${jobCostArrivedControl(r.id, s)}
                  ${s.completedBy?`<div style="font-size:11px;color:var(--text3);">by ${s.completedBy}</div>`:''}
                  ${(s.completedServices||[]).length?`<div style="font-size:11px;color:var(--text3);margin-top:4px;">✓ ${s.completedServices.join(', ')}</div>`:''}
                  ${s.completedNotes?`<div style="font-size:11px;color:var(--text3);margin-top:4px;font-style:italic;">"${s.completedNotes}"</div>`:''}
                  ${typeof StopYardPhotos !== 'undefined' ? StopYardPhotos.stopPhotosHtml(s, { lang: (state.role !== 'manager' && getCrewLang() === 'es') ? 'es' : 'en', name: prop?.name || '' }) : (s.completedPhoto?`<img src="${s.completedPhoto}" referrerpolicy="no-referrer" onclick="openPhoto('${s.completedPhoto}','${prop?.name||''} — Completion Photo')" style="width:100%;border-radius:8px;max-height:180px;object-fit:cover;margin-top:8px;cursor:zoom-in;" />`:'')}
                  ${state.role==='manager'?`<button class="btn btn-outline" onclick="markStopDone('${r.id}','${s.propId}')" style="margin-top:8px;font-size:12px;color:var(--red);border-color:var(--red);">↩ Reopen</button>`:''}
                </div>`
              : `${jobCostArrivedControl(r.id, s)}${typeof healthReportLockNoteHtml === 'function' ? healthReportLockNoteHtml(s.propId) : ''}<button class="btn btn-green" onclick="openStopCompletion('${r.id}','${s.propId}')" ${typeof healthReportBlocksStop === 'function' && healthReportBlocksStop(s.propId) ? 'disabled' : ''} style="margin-top:10px;font-size:13px;${typeof healthReportBlocksStop === 'function' && healthReportBlocksStop(s.propId) ? 'opacity:.45;cursor:not-allowed;' : ''}">📷 ${t('Complete Job')}</button>`}
          </div>
          ${state.role==='manager' ? buildServiceDatesHTML(r.id, s.propId, prop) : ''}
        </div>
      </div>`;
    });
  }

  var canEdit = state.role === 'manager';
  html += canEdit ? `<div style="margin-top:12px;display:flex;gap:8px;">
    <button class="btn" onclick="openRescheduleRoute('${r.id}')" style="font-size:13px;flex:1;background:rgba(96,165,250,.12);color:var(--blue);border:1px solid rgba(96,165,250,.3);">📅 Reschedule</button>
    <button class="btn btn-red" onclick="deleteRoute('${r.id}')" style="font-size:13px;flex:1;">Delete Route</button>
  </div>` : '';
  document.getElementById('rp-body').innerHTML = html;
  openPanel('route-panel');
  setTimeout(function() { patchFirebaseImages(document.getElementById('rp-body')); }, 150);
  // Show map button for managers
  var mapBtn = document.getElementById('rp-map-btn');
  if (mapBtn) mapBtn.style.display = state.role === 'manager' ? '' : 'none';
  // Store current route id for map
  window._currentRouteMapId = id;
  // Reset map pane if open
  var mapPane = document.getElementById('rp-map-pane');
  if (mapPane && mapPane.style.display !== 'none') {
    mapPane.style.display = 'none';
    document.getElementById('route-panel').classList.remove('map-open');
    if (mapBtn) { mapBtn.innerHTML = '<i class="ti ti-map"></i> Map'; mapBtn.style.background = 'rgba(88,166,255,.12)'; mapBtn.style.color = 'var(--blue)'; }
  }
  if (canEdit) initRouteDragDrop(r.id);
}

function toggleStop(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.toggle('open');
  // Rotate chevron for field view stops
  var idx = id.replace('fs-','');
  var chevron = document.getElementById('fs-chevron-' + idx);
  if (chevron) chevron.style.transform = el.classList.contains('open') ? 'rotate(180deg)' : '';
}



function openCrewDetail(id) {
  const c = state.crew.find(x => x.id === id);
  if (!c) return;
  document.getElementById('cp-title').textContent = c.name;

  const today      = new Date().toLocaleDateString('en-US',{weekday:'long'});
  const todayISO2  = new Date().toISOString().slice(0,10);
  const allRoutes  = (state.routes||[]).filter(r => r.crewId === id);
  const todayRoute = findRouteForDate(allRoutes, todayISO2, today);
  const todayStops = todayRoute ? stopsForToday(todayRoute, new Date()).length : 0;
  const todayDone  = todayRoute ? countDoneToday(todayRoute, new Date()) : 0;
  const totalDone  = allRoutes.reduce((a,r)=>a+(r.stops?.filter(s=>s.completed).length||0),0);
  const totalStops = allRoutes.reduce((a,r)=>a+(r.stops?.length||0),0);
  const openFlags  = (state.flags||[]).filter(f => f.by === c.name && !f.resolved);
  var crewRateAttr = '';
  if (state.role === 'manager') {
    var crewRateNum = _crewDailyRate(id);
    if (crewRateNum != null) crewRateAttr = String(crewRateNum);
  }

  let html = `

    <div style="background:linear-gradient(135deg,var(--bg3),var(--bg2));border-radius:16px;padding:20px;
      border:1px solid var(--border);margin-bottom:14px;display:flex;gap:16px;align-items:center;">
      <div style="width:60px;height:60px;border-radius:50%;background:linear-gradient(135deg,var(--green3),var(--teal));
        display:flex;align-items:center;justify-content:center;font-weight:800;font-size:26px;color:#fff;flex-shrink:0;">
        ${c.name.trim()[0].toUpperCase()}
      </div>
      <div style="flex:1;">
        <div style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;font-size:20px;font-weight:800;">${c.name}</div>
        <div style="font-size:13px;color:var(--green);font-weight:700;margin-top:2px;">${c.role}</div>
        ${crewPhone(c) ? `<div style="font-size:13px;color:var(--text3);margin-top:4px;">📞 <a href="tel:${crewPhone(c)}" style="color:var(--blue);text-decoration:none;">${crewPhone(c)}</a></div>` : ''}
      </div>
    </div>


    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-bottom:14px;">
      <div class="stat-c">
        <div class="stat-v" style="color:var(--green);font-size:22px;">${todayDone}/${todayStops}</div>
        <div class="stat-l">Today</div>
      </div>
      <div class="stat-c">
        <div class="stat-v" style="color:var(--blue);font-size:22px;">${allRoutes.length}</div>
        <div class="stat-l">Routes</div>
      </div>
      <div class="stat-c">
        <div class="stat-v" style="color:${openFlags.length?'var(--red)':'var(--text4)'};font-size:22px;">${openFlags.length}</div>
        <div class="stat-l">Open Flags</div>
      </div>
    </div>


    <div class="card" style="margin-bottom:14px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <div class="sec-title" style="margin-bottom:0;">Info</div>
        <button class="btn-sm" onclick="toggleCrewEdit('${id}')" id="crew-edit-btn-${id}"
          style="background:rgba(96,165,250,.15);color:var(--blue);border:1px solid rgba(96,165,250,.3);">✏️ Edit</button>
      </div>
      <div id="crew-view-${id}">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div><div style="font-size:11px;color:var(--text3);">PHONE</div><div style="font-size:13px;font-weight:700;margin-top:2px;">${crewPhone(c)||'—'}</div></div>
          <div><div style="font-size:11px;color:var(--text3);">ROLE</div><div style="font-size:13px;font-weight:700;margin-top:2px;">${c.role}</div></div>
        </div>
      </div>
      <div id="crew-edit-${id}" style="display:none;flex-direction:column;gap:10px;">
        <input class="inp" id="ce-name-${id}" value="${c.name}" placeholder="Full name"/>
        <input class="inp" id="ce-phone-${id}" value="${crewPhone(c)||''}" placeholder="Phone" type="tel"/>
        <select class="inp" id="ce-role-${id}">
          ${['Crew Lead','Crew Member','Driver'].map(r=>`<option ${c.role===r?'selected':''}>${r}</option>`).join('')}
        </select>
        ${state.role==='manager'?`
        <div>
          <div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:4px;">DAILY RATE <span style="font-weight:600;letter-spacing:0;color:var(--text4);">(manager only)</span></div>
          <input class="inp" id="ce-rate-${id}" value="${crewRateAttr}" placeholder="Daily rate" type="number" min="0" step="0.01" inputmode="decimal"/>
          <div style="font-size:11px;color:var(--text3);margin-top:4px;">Saved only to private crew pay. Crew cannot see this.</div>
        </div>`:''}
        <div>
          <div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:4px;">LOGIN PIN ${(c.pinSet||c.pin)?'<span style="color:var(--green);">● Set</span>':'<span style="color:var(--red);">● Not set</span>'}</div>
          <input class="inp" id="ce-pin-${id}" placeholder="New 4-digit PIN" type="tel" maxlength="4" inputmode="numeric" style="letter-spacing:6px;font-weight:800;font-size:18px;"/>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;">
            <div style="font-size:11px;color:var(--text3);">${(c.pinSet||c.pin)?'Leave blank to keep current PIN.':'Leave blank for no PIN.'}</div>
            ${(c.pinSet||c.pin)?`<button onclick="removeCrewPin('${id}')" style="font-size:11px;padding:3px 10px;background:rgba(248,81,73,.12);border:1px solid rgba(248,81,73,.25);border-radius:7px;color:var(--red);cursor:pointer;font-weight:600;">Remove PIN</button>`:''}
          </div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;background:var(--bg3);border-radius:10px;padding:12px 14px;">
          <div style="flex:1;">
            <div style="font-size:13px;font-weight:700;">🗺️ View All Routes</div>
            <div style="font-size:11px;color:var(--text3);margin-top:2px;">Allow this crew member to view all routes (read-only)</div>
          </div>
          <label for="ce-viewroutes-${id}" style="position:relative;display:inline-block;width:44px;height:26px;flex-shrink:0;cursor:pointer;">
            <input type="checkbox" id="ce-viewroutes-${id}" ${c.canViewRoutes?"checked":""} style="position:absolute;opacity:0;width:0;height:0;"/>
            <span style="position:absolute;cursor:pointer;top:0;left:0;right:0;bottom:0;background:${c.canViewRoutes?"var(--green3)":"var(--bg4)"};border-radius:26px;border:1px solid var(--border2);transition:.2s;" id="ce-viewroutes-track-${id}"></span>
            <span style="position:absolute;height:18px;width:18px;left:${c.canViewRoutes?"21px":"3px"};bottom:3px;background:#fff;border-radius:50%;transition:.2s;box-shadow:0 1px 3px rgba(0,0,0,.3);" id="ce-viewroutes-thumb-${id}"></span>
          </label>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;background:var(--bg3);border-radius:10px;padding:12px 14px;">
          <div style="flex:1;">
            <div style="font-size:13px;font-weight:700;">🏡 Property list</div>
            <div style="font-size:11px;color:var(--text3);margin-top:2px;">Name and address only, plus reporting a flag. No rates, notes, gate codes, or customer contact.</div>
          </div>
          <label for="ce-proplist-${id}" style="position:relative;display:inline-block;width:44px;height:26px;flex-shrink:0;cursor:pointer;">
            <input type="checkbox" id="ce-proplist-${id}" ${c.canViewPropertyList?"checked":""} onchange="paintCrewToggle('${id}','ce-proplist',this.checked)" style="position:absolute;opacity:0;width:0;height:0;"/>
            <span style="position:absolute;cursor:pointer;top:0;left:0;right:0;bottom:0;background:${c.canViewPropertyList?"var(--green3)":"var(--bg4)"};border-radius:26px;border:1px solid var(--border2);transition:.2s;" id="ce-proplist-track-${id}"></span>
            <span style="position:absolute;height:18px;width:18px;left:${c.canViewPropertyList?"21px":"3px"};bottom:3px;background:#fff;border-radius:50%;transition:.2s;box-shadow:0 1px 3px rgba(0,0,0,.3);" id="ce-proplist-thumb-${id}"></span>
          </label>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;background:var(--bg3);border-radius:10px;padding:12px 14px;">
          <div style="flex:1;">
            <div style="font-size:13px;font-weight:700;">📅 Supervisor — View Attendance</div>
            <div style="font-size:11px;color:var(--text3);margin-top:2px;">Allow this crew member to view and manage attendance</div>
          </div>
          <label for="ce-viewatt-${id}" style="position:relative;display:inline-block;width:44px;height:26px;flex-shrink:0;cursor:pointer;">
            <input type="checkbox" id="ce-viewatt-${id}" ${c.canViewAttendance?"checked":""} style="position:absolute;opacity:0;width:0;height:0;"/>
            <span style="position:absolute;cursor:pointer;top:0;left:0;right:0;bottom:0;background:${c.canViewAttendance?"var(--green3)":"var(--bg4)"};border-radius:26px;border:1px solid var(--border2);transition:.2s;" id="ce-viewatt-track-${id}"></span>
            <span style="position:absolute;height:18px;width:18px;left:${c.canViewAttendance?"21px":"3px"};bottom:3px;background:#fff;border-radius:50%;transition:.2s;box-shadow:0 1px 3px rgba(0,0,0,.3);" id="ce-viewatt-thumb-${id}"></span>
          </label>
        </div>
        <button class="btn btn-green" onclick="saveCrewEdit('${id}')" style="font-size:13px;">Save Changes</button>
        <button class="btn btn-outline" onclick="toggleCrewEdit('${id}')" style="font-size:13px;">Cancel</button>
      </div>
    </div>


    <div class="card" style="margin-bottom:14px;">
      <div class="sec-title">Assigned Routes (${allRoutes.length})</div>
      ${!allRoutes.length
        ? '<div style="font-size:13px;color:var(--text4);">No routes assigned yet</div>'
        : allRoutes.map(r => {
            const stops = r.stops?.length || 0;
            const done  = r.stops?.filter(s=>s.completed).length || 0;
            const pct   = stops ? Math.round((done/stops)*100) : 0;
            const isToday = routeMatchesDate(r, todayISO2, today);
            return `<div class="card-flat" onclick="closePanel('crew-panel');openRouteDetail('${r.id}')"
              style="margin-bottom:8px;cursor:pointer;${isToday?'border-color:rgba(74,222,128,.4);':''}">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                <div>
                  <div style="font-weight:800;font-size:13px;">${r.name} ${isToday?'<span style="color:var(--green);font-size:11px;">● Today</span>':''}</div>
                  <div style="font-size:11px;color:var(--text3);margin-top:2px;">📅 ${r.day} · ${stops} stops</div>
                </div>
                <span class="badge badge-${r.status==='Done'?'green':r.status==='In Progress'?'yellow':'blue'}">${r.status||'Scheduled'}</span>
              </div>
              <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text3);margin-bottom:4px;">
                <span>${done}/${stops} complete</span><span>${pct}%</span>
              </div>
              <div class="inv-bar"><div class="inv-fill" style="width:${pct}%;background:linear-gradient(90deg,var(--green3),var(--lime));"></div></div>
            </div>`;
          }).join('')}
    </div>


    ${openFlags.length ? `
    <div class="card" style="margin-bottom:14px;">
      <div class="sec-title">Open Flags Reported (${openFlags.length})</div>
      ${openFlags.map(f => {
        const prop = state.properties.find(p => p.id === f.propId);
        return `<div class="card-flat" onclick="openReportFlag('${f.id}')" style="cursor:pointer;margin-bottom:6px;border-left:3px solid var(--orange);">
          <div style="display:flex;gap:8px;align-items:center;margin-bottom:4px;">
            <span class="badge badge-${PCOLORS[f.priority]||'yellow'}">${f.priority}</span>
            <span style="font-size:12px;color:var(--blue);">${f.service}</span>
          </div>
          <div style="font-size:13px;font-weight:700;">${prop?.name||'Unknown'}</div>
          <div style="font-size:12px;color:var(--text3);margin-top:2px;">${f.note}</div>
        </div>`;
      }).join('')}
    </div>` : ''}


    <div class="card" style="margin-bottom:14px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <div class="sec-title" style="margin-bottom:0;">Monthly Schedule</div>
        <div style="display:flex;align-items:center;gap:6px;">
          <button onclick="mgr_cwPrev('${id}')" style="background:var(--bg4);border:1px solid var(--border2);border-radius:6px;width:26px;height:26px;cursor:pointer;font-size:14px;color:var(--text2);display:flex;align-items:center;justify-content:center;line-height:1;">‹</button>
          <div id="mgr-cal-label-${id}" style="font-size:12px;font-weight:700;min-width:100px;text-align:center;"></div>
          <button onclick="mgr_cwNext('${id}')" style="background:var(--bg4);border:1px solid var(--border2);border-radius:6px;width:26px;height:26px;cursor:pointer;font-size:14px;color:var(--text2);display:flex;align-items:center;justify-content:center;line-height:1;">›</button>
        </div>
      </div>
      <div id="mgr-cal-${id}"></div>
      <div id="mgr-cal-detail-${id}" style="margin-top:12px;"></div>
    </div>

    <div class="card" style="margin-bottom:14px;">
      <div class="sec-title">Assign to Route</div>
      <select class="inp" id="crew-assign-route-${id}" style="margin-bottom:10px;">
        <option value="">— Select a route —</option>
        ${(state.routes||[]).filter(r=>!r.crewId||r.crewId!==id).map(r=>
          `<option value="${r.id}">${r.name} (${r.day})</option>`).join('')}
      </select>
      <button class="btn btn-green" onclick="assignCrewToRoute('${id}')" style="font-size:13px;">Assign to Route</button>
    </div>

    <button class="btn btn-red" onclick="deleteCrew('${id}');closePanel('crew-panel');" style="font-size:13px;margin-bottom:16px;">Remove Crew Member</button>`;

  document.getElementById('cp-body').innerHTML = html;
  openPanel('crew-panel');
  // init crew calendar for manager view
  if (!state._mgrCal) state._mgrCal = {};
  if (!state._mgrCal[id]) state._mgrCal[id] = { year: new Date().getFullYear(), month: new Date().getMonth() };
  buildMgrCrewCal(id);
}

function paintCrewToggle(id, prefix, on) {
  var track = document.getElementById(prefix + '-track-' + id);
  var thumb = document.getElementById(prefix + '-thumb-' + id);
  if (track) track.style.background = on ? 'var(--green3)' : 'var(--bg4)';
  if (thumb) thumb.style.left = on ? '21px' : '3px';
}

function toggleCrewEdit(id) {
  const view = document.getElementById('crew-view-'+id);
  const edit = document.getElementById('crew-edit-'+id);
  const btn  = document.getElementById('crew-edit-btn-'+id);
  const editing = edit.style.display !== 'none';
  view.style.display = editing ? 'block' : 'none';
  edit.style.display = editing ? 'none'  : 'flex';
  edit.style.flexDirection = 'column';
  edit.style.gap = '10px';
  if (btn) { btn.textContent = editing ? '✏️ Edit' : '✕ Cancel';
             btn.style.color = editing ? 'var(--blue)' : 'var(--red)'; }
}

function saveCrewEdit(id) {
  const c = state.crew.find(x => x.id === id);
  if (!c) return;
  c.name  = document.getElementById('ce-name-'+id)?.value.trim()  || c.name;
  _setCrewPhone(id, document.getElementById('ce-phone-'+id)?.value.trim() || ''); delete crewPhone(c); // phone lives in crewPrivate (manager-only)
  c.role  = document.getElementById('ce-role-'+id)?.value         || c.role;
  c.canViewRoutes    = document.getElementById('ce-viewroutes-'+id)?.checked || false;
  c.canViewAttendance = document.getElementById('ce-viewatt-'+id)?.checked || false;
  c.canViewPropertyList = document.getElementById('ce-proplist-'+id)?.checked || false;
  const pinVal = (document.getElementById('ce-pin-'+id)?.value||'').trim();
  if (pinVal) {
    if (pinVal.length!==4||!/^\d{4}$/.test(pinVal)) { toast('PIN must be 4 digits'); return; }
    // PINs are stored only as crewPins/{crewId}_{hash}; crew/ never holds the PIN.
    _setCrewPin(id, pinVal).then(function() {
      c.pinSet = true; delete c.pin; saveAndSync('crew', c); try { openCrewDetail(id); renderCrew(); } catch (eR) {}
      toast('PIN saved ✓');
    }).catch(function(eP) { console.warn('PIN save failed:', eP && (eP.code || eP.message)); toast('PIN not saved — try again'); });
  }
  var rateEl = document.getElementById('ce-rate-'+id);
  var rateNum = null;
  if (rateEl && state.role === 'manager') {
    var rawRate = (rateEl.value || '').trim();
    if (rawRate !== '') {
      rateNum = parseFloat(rawRate);
      if (isNaN(rateNum) || rateNum < 0) { toast('Daily rate must be a positive number, or leave it blank'); return; }
    }
  }
  delete c.dailyRate; // PAY SPLIT: crew docs are crew-readable — pay never rides along
  saveAndSync('crew',c);
  if (rateEl && state.role === 'manager') _saveCrewDailyRate(id, rateNum);
  // If this is the currently logged-in crew member, rebuild their menu live
  if (state.loggedInCrewId === id && state.role === 'field') {
    rebuildCrewNav(state.currentTab || 'field');
    if (typeof _syncPropertyDirectoryAccess === 'function') _syncPropertyDirectoryAccess();
  }
  openCrewDetail(id); renderCrew(); toast('Saved ✓');
}


function assignCrewToRoute(crewId) {
  const routeId = document.getElementById('crew-assign-route-'+crewId)?.value;
  if (!routeId) { toast('Select a route first'); return; }
  const r = state.routes.find(x => x.id === routeId);
  if (!r) return;
  r.crewId = crewId;
  saveAndSync('routes', r);
  openCrewDetail(crewId);
  renderCrew();
  toast('Assigned ✓');
}

function removeCrewPin(id) {
  if (!confirm('Remove PIN for this crew member? They will be able to log in without a PIN.')) return;
  const c = state.crew.find(x => x.id === id);
  if (!c) return;
  c.pinSet = false; delete c.pin;
  saveAndSync('crew', c);
  _clearCrewPins(id).catch(function(eC) { console.warn('PIN clear failed:', eC && (eC.code || eC.message)); });
  openCrewDetail(id);
  renderCrew();
  toast('PIN removed ✓');
}
document.addEventListener('change', function(e) {
  if (!e.target || !e.target.id) return;
  if (e.target.id.startsWith('ce-viewroutes-')) {
    var cid = e.target.id.replace('ce-viewroutes-', '');
    var t = document.getElementById('ce-viewroutes-track-' + cid);
    var th = document.getElementById('ce-viewroutes-thumb-' + cid);
    if (t) t.style.background = e.target.checked ? 'var(--green3)' : 'var(--bg4)';
    if (th) th.style.left = e.target.checked ? '21px' : '3px';
  }
  if (e.target.id.startsWith('ce-viewatt-')) {
    var cid2 = e.target.id.replace('ce-viewatt-', '');
    var t2 = document.getElementById('ce-viewatt-track-' + cid2);
    var th2 = document.getElementById('ce-viewatt-thumb-' + cid2);
    if (t2) t2.style.background = e.target.checked ? 'var(--green3)' : 'var(--bg4)';
    if (th2) th2.style.left = e.target.checked ? '21px' : '3px';
  }
});

function updateRouteCrew(routeId, crewId) {
  const r = state.routes.find(x => x.id === routeId);
  if (!r) return;
  r.crewId = crewId;
  saveAndSync('routes', r);
  renderRoutes();
  renderDashboard();
  toast('Crew assigned ✓');
}

function updateRouteDay(routeId, day) {
  const r = state.routes.find(x => x.id === routeId);
  if (!r) return;
  r.day = day;
  saveAndSync('routes', r);
  renderRoutes();
  toast('Day updated ✓');
}

function updateRouteStatus(rid, status) {
  const r = state.routes.find(x => x.id === rid);
  if (r) { r.status = status; saveAndSync('routes', r); renderDashboard(); }
}

// ── Stop Duration Engine ─────────────────────────────────────────────────

// Convert UTC ISO timestamp to EST/EDT Date object
function toEST(isoStr) {
  if (!isoStr) return null;
  try {
    var d = new Date(isoStr);
    if (isNaN(d)) return null;
    return d; // JavaScript Date handles timezone display via Intl
  } catch(e) { return null; }
}

// Format a Date to EST time string e.g. "9:42 AM"
function formatTimeEST(isoStr) {
  if (!isoStr) return '';
  var d = toEST(isoStr);
  if (!d) return '';
  return d.toLocaleTimeString('en-US', {
    hour: 'numeric', minute: '2-digit', hour12: true,
    timeZone: 'America/New_York'
  });
}

// Get hour+minute in EST as decimal (e.g. 12:30 → 12.5)
function getESTDecimalHour(isoStr) {
  if (!isoStr) return null;
  var d = new Date(isoStr);
  if (isNaN(d)) return null;
  var parts = d.toLocaleTimeString('en-US', {
    hour: '2-digit', minute: '2-digit', hour12: false,
    timeZone: 'America/New_York'
  }).split(':');
  return parseInt(parts[0]) + parseInt(parts[1]) / 60;
}

// Calculate lunch overlap (12:00–13:00 EST) in minutes for a time window
function lunchOverlapMinutes(startISO, endISO) {
  var s = getESTDecimalHour(startISO);
  var e = getESTDecimalHour(endISO);
  if (s === null || e === null) return 0;
  var LUNCH_START = 12.0, LUNCH_END = 13.0;
  var overlapStart = Math.max(s, LUNCH_START);
  var overlapEnd   = Math.min(e, LUNCH_END);
  if (overlapEnd <= overlapStart) return 0;
  return Math.round((overlapEnd - overlapStart) * 60);
}

// Get the UTC offset (in minutes) of an IANA time zone at a given instant.
// Handles DST automatically (no hardcoded EST/EDT offset).
function getTZOffsetMinutes(timeZone, date) {
  var dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: timeZone, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  });
  var parts = dtf.formatToParts(date).reduce(function(acc, p) { acc[p.type] = p.value; return acc; }, {});
  var asUTC = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return (asUTC - date.getTime()) / 60000;
}

// Builds an ISO timestamp for a specific wall-clock hour:minute in
// America/New_York, on the same calendar date (in that zone) as referenceISO.
// Used to assume an 8:00 AM EST start time for a route's first stop.
function estWallTimeISO(referenceISO, hour, minute) {
  var ref = new Date(referenceISO);
  if (isNaN(ref)) return null;
  var dateStr = ref.toLocaleDateString('en-CA', { timeZone: 'America/New_York' }); // "YYYY-MM-DD"
  var guess = new Date(dateStr + 'T' + String(hour).padStart(2,'0') + ':' + String(minute).padStart(2,'0') + ':00Z');
  var offsetMin = getTZOffsetMinutes('America/New_York', guess);
  return new Date(guess.getTime() - offsetMin * 60000).toISOString();
}

// Assumed crew arrival time at the first stop of any route, used ONLY as a
// fallback when we don't have a real "left the shop" timestamp for that day
// (see logStopNavigateTapped below, which captures the real one when available).
var ASSUMED_ROUTE_START_HOUR = 8; // 8:00 AM EST

// Shop / yard address — the starting point for the first stop of each route.
var SHOP_ADDRESS = '14810 Hagen Ranch Rd, Delray Beach, FL';

// Estimates driving minutes between two addresses using Google's Directions
// API, with live traffic where available. Calls back with a number of
// minutes, or null if no estimate could be obtained (API not ready, no
// route found, offline, etc). Never throws — always calls back.
function estimateDriveMinutes(originAddress, destAddress, callback) {
  try {
    if (typeof google === 'undefined' || !google.maps || !originAddress || !destAddress) { callback(null); return; }
    var svc = new google.maps.DirectionsService();
    svc.route({
      origin: originAddress,
      destination: destAddress,
      travelMode: google.maps.TravelMode.DRIVING,
      drivingOptions: { departureTime: new Date(), trafficModel: 'bestguess' }
    }, function(result, status) {
      try {
        if (status !== 'OK' || !result || !result.routes || !result.routes[0] || !result.routes[0].legs || !result.routes[0].legs[0]) {
          callback(null); return;
        }
        var leg = result.routes[0].legs[0];
        var seconds = leg.duration_in_traffic ? leg.duration_in_traffic.value : leg.duration.value;
        callback(Math.round(seconds / 60));
      } catch(e) { callback(null); }
    });
  } catch(e) { callback(null); }
}

// Logs the moment a crew member taps "Navigate/Go" for a stop — this is the
// real "departure" timestamp for that leg of the day (leaving the shop for
// stop 1, or leaving the previous property for stop 2+). Non-blocking: never
// prevents the actual navigation from opening, just records when it happened.
// Also kicks off a best-effort Directions API drive-time estimate so we can
// later split each stop's total time into drive time vs. actual work time.
function logStopNavigateTapped(routeId, propId) {
  try {
    var r = (state.routes||[]).find(function(x){ return x.id === routeId; });
    if (!r) return;
    var stops = r.stops || [];
    var idx = stops.findIndex(function(x){ return x.propId === propId; });
    if (idx === -1) return;
    var s = stops[idx];
    var nowISO = new Date().toISOString();
    s.navigateTappedAtISO = nowISO;
    saveAndSync('routes', r);

    // Best-effort drive-time estimate — origin is the shop for stop 1,
    // or the previous stop's address for every stop after that.
    var destProp = (state.properties||[]).find(function(p){ return p.id === propId; });
    if (!destProp || !destProp.address) return;
    var originAddress;
    if (idx === 0) {
      originAddress = SHOP_ADDRESS;
    } else {
      var prevProp = (state.properties||[]).find(function(p){ return p.id === stops[idx-1].propId; });
      originAddress = prevProp ? prevProp.address : null;
    }
    if (!originAddress) return;

    estimateDriveMinutes(originAddress, destProp.address, function(minutes) {
      if (minutes === null) return;
      // Re-fetch fresh in case state moved on while the API call was in flight;
      // bail if a newer Navigate tap has since superseded this one.
      var r2 = (state.routes||[]).find(function(x){ return x.id === routeId; });
      if (!r2) return;
      var s2 = (r2.stops||[]).find(function(x){ return x.propId === propId; });
      if (!s2 || s2.navigateTappedAtISO !== nowISO) return;
      s2.estimatedDriveMinutes = minutes;
      s2.estimatedArrivalAtISO = new Date(new Date(nowISO).getTime() + minutes * 60000).toISOString();
      saveAndSync('routes', r2);
    });
  } catch(e) { /* never block navigation over this */ }
}

// Calculate stop duration in minutes between prev and current completion
// Deducts lunch overlap if window crosses 12-1pm EST
function calcStopDuration(prevISO, currISO) {
  if (!prevISO || !currISO) return null;
  var prev = new Date(prevISO);
  var curr = new Date(currISO);
  if (isNaN(prev) || isNaN(curr)) return null;
  var rawMin = Math.round((curr - prev) / 60000);
  if (rawMin < 0) return null;
  var lunch = lunchOverlapMinutes(prevISO, currISO);
  return Math.max(0, rawMin - lunch);
}

// Format minutes as "Xh Ym" or "Y min"
function formatDuration(minutes) {
  if (minutes === null || minutes === undefined) return '—';
  if (minutes === 0) return '< 1 min';
  if (minutes < 60) return minutes + ' min';
  var h = Math.floor(minutes / 60);
  var m = minutes % 60;
  return h + 'h ' + (m > 0 ? m + 'm' : '');
}

// Get duration color based on minutes
function durationColor(minutes) {
  if (minutes === null) return 'var(--text4)';
  if (minutes <= 20) return 'var(--green)';
  if (minutes <= 40) return 'var(--yellow)';
  return 'var(--red)';
}

// Splits a stop's time into wrap-up (finishing previous job to tapping
// Navigate), estimated drive (from Directions API), and actual work time
// (estimated arrival to completion). Returns null if we don't have enough
// real data for this stop (no Navigate tap logged, or the drive estimate
// never came back — e.g. offline, or Directions API not yet enabled).
function getStopTimeBreakdown(stops, i) {
  var s = stops[i];
  if (!s.navigateTappedAtISO || s.estimatedDriveMinutes == null || !s.estimatedArrivalAtISO) return null;
  var prevCompletedISO = i > 0 ? stops[i-1].completedAtISO : null;
  var wrapUpMin = prevCompletedISO ? calcStopDuration(prevCompletedISO, s.navigateTappedAtISO) : null;
  var workMin = calcStopDuration(s.estimatedArrivalAtISO, s.completedAtISO);
  return { wrapUpMin: wrapUpMin, driveMin: s.estimatedDriveMinutes, workMin: workMin };
}

// Get all stop durations for a route (sorted by completion time)
function getRouteDurations(route) {
  var stops = (route.stops||[]).filter(function(s){
    return s.completed && s.completedAtISO;
  }).sort(function(a,b){
    return new Date(a.completedAtISO) - new Date(b.completedAtISO);
  });

  return stops.map(function(s, i) {
    // First stop of the day: prefer the REAL "left the shop" timestamp
    // captured when the crew tapped Navigate (logStopNavigateTapped). Only
    // fall back to the flat 8:00 AM assumption if that data isn't available
    // (e.g. they didn't use the in-app Navigate button that day).
    var prevISO, usedAssumedStart = false, leftShopAt = null;
    if (i === 0) {
      if (s.navigateTappedAtISO) {
        prevISO = s.navigateTappedAtISO;
        leftShopAt = formatTimeEST(s.navigateTappedAtISO);
      } else {
        prevISO = estWallTimeISO(s.completedAtISO, ASSUMED_ROUTE_START_HOUR, 0);
        usedAssumedStart = true;
      }
    } else {
      prevISO = stops[i-1].completedAtISO;
    }
    var dur = calcStopDuration(prevISO, s.completedAtISO);
    var prop = (state.properties||[]).find(function(p){return p.id===s.propId;});
    return {
      stop: s, prop: prop,
      duration: dur,
      completedAt: formatTimeEST(s.completedAtISO),
      isFirst: i === 0,
      assumedStart: usedAssumedStart,
      leftShopAt: leftShopAt,
      breakdown: getStopTimeBreakdown(stops, i)
    };
  });
}



// ── Job costing (manager only) ───────────────────────────────────────────
// On-site time follows the read-only prototype: Navigate + ETA when that tap
// is after the previous completion, otherwise the gap minus drive (15 min if
// the route has no Directions estimate). Lunch uses lunchOverlapMinutes
// (12:00–1:00 PM Eastern, taken off whichever property spans it). An Arrived
// tap, when the crew used it, replaces the estimate. Employee pay is never
// read here. Rates come from the manager-only propertyPrivate records.
var JOBCOST_DEFAULT_OVERHEAD = 5000;
var JOBCOST_DEFAULT_TRUCKS = 3;
var JOBCOST_DEFAULT_DRIVE = 15;
var JOBCOST_BATCH_MIN = 5;
var _jobCostSettings = { dailyOverhead: JOBCOST_DEFAULT_OVERHEAD, truckCount: JOBCOST_DEFAULT_TRUCKS };
var _jobCostSiteDays = [];
var _jobCostSort = { key: 'perHr', dir: 1 };

function jobCostTodayEt() {
  try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }); }
  catch (e) { return new Date().toISOString().slice(0, 10); }
}
function jobCostAddDays(iso, days) {
  var p = String(iso || '').split('-');
  if (p.length < 3) return iso;
  var dt = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}
function jobCostEnsureRange() {
  if (!window._jobCostStart || !window._jobCostEnd) {
    var end = jobCostTodayEt();
    window._jobCostEnd = end;
    window._jobCostStart = jobCostAddDays(end, -27);
  }
  if (window._jobCostStart > window._jobCostEnd) {
    var swap = window._jobCostStart;
    window._jobCostStart = window._jobCostEnd;
    window._jobCostEnd = swap;
  }
}
function jobCostEtDate(iso) {
  var d = new Date(iso);
  if (isNaN(d)) return '';
  try { return d.toLocaleDateString('en-CA', { timeZone: 'America/New_York' }); }
  catch (e2) { return ''; }
}
function jobCostMinutes(a, b) {
  var ms = new Date(b) - new Date(a);
  if (isNaN(ms)) return null;
  return ms / 60000;
}
function jobCostVisitsPerMonth(frequency) {
  var key = String(frequency || '').trim().toLowerCase();
  var map = {
    'weekly': 4, '2x per week': 8, 'bi-weekly': 2, 'biweekly': 2,
    'monthly': 1, '2x per month': 2, 'quarterly': 0.33, 'as needed': 1
  };
  if (map[key] != null) return map[key];
  if (typeof getVisitsPerMonth === 'function') return getVisitsPerMonth(frequency);
  return 1;
}
function jobCostMoney(n) {
  if (n == null || isNaN(n)) return '—';
  var neg = n < 0;
  var abs = Math.abs(n);
  var rounded = Math.round(abs * 100) / 100;
  var cents = Math.round(rounded * 100) % 100 !== 0;
  var s = rounded.toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: 2 });
  return (neg ? '-$' : '$') + s;
}
function jobCostHrsFromMin(min) {
  if (min == null || isNaN(min)) return '—';
  return (Math.round(min) / 60).toFixed(1);
}
function jobCostPerTruck(settings) {
  var s = settings || _jobCostSettings || {};
  var overhead = parseFloat(s.dailyOverhead);
  var trucks = parseInt(s.truckCount, 10);
  if (!(overhead > 0)) overhead = JOBCOST_DEFAULT_OVERHEAD;
  if (!(trucks > 0)) trucks = JOBCOST_DEFAULT_TRUCKS;
  return { overhead: overhead, trucks: trucks, perTruck: overhead / trucks };
}
function jobCostFiniteNum(v) {
  if (v == null || v === '') return null;
  var n = Number(v);
  return isFinite(n) ? n : null;
}

// One route's completed stops → visit rows. Mirrors the prototype's order:
// window filter, then Arrived, then nav+eta, then gap, with batch and
// missing-start flags. ctx.lunch is lunchOverlapMinutes.
function jobCostVisitsFromRoute(route, ctx) {
  var gaps = ctx.gaps;
  var lunchFn = ctx.lunch;
  var stops = route.stops || [];
  gaps.stops += stops.length;
  stops.forEach(function(s) {
    if (!s || !s.completed) gaps.notCompleted++;
    else if (!s.completedAtISO) gaps.noCompletedAt++;
  });
  var done = stops.filter(function(s) {
    return s && s.completed && s.completedAtISO;
  }).filter(function(s) {
    var hr = getESTDecimalHour(s.completedAtISO);
    var ok = jobCostEtDate(s.completedAtISO) === route.date && hr != null && hr >= 6 && hr <= 19;
    if (!ok) gaps.offDayCompletion++;
    return ok;
  }).sort(function(a, b) {
    return new Date(a.completedAtISO) - new Date(b.completedAtISO);
  });
  var visits = [];
  var crewCount = jobCostFiniteNum(route.crewCount);
  if (!(crewCount > 0)) crewCount = null;
  done.forEach(function(s, i) {
    var method = null, work = null, drive = null, lunchMin = 0;
    var batchFlag = false, noStart = false;
    if (!s.navigateTappedAtISO) gaps.noNav++;
    var nav = s.navigateTappedAtISO && !isNaN(new Date(s.navigateTappedAtISO)) ? s.navigateTappedAtISO : null;
    var prev = null;
    if (i > 0) prev = done[i - 1].completedAtISO;
    else if (nav && jobCostEtDate(nav) === route.date && new Date(nav) < new Date(s.completedAtISO)) prev = nav;
    var cyc = prev ? jobCostMinutes(prev, s.completedAtISO) : null;
    if (i > 0 && cyc != null && cyc < JOBCOST_BATCH_MIN) {
      gaps.batchMarked++;
      batchFlag = true;
    }
    var arrivedOk = false;
    if (s.arrivedAtISO && !isNaN(new Date(s.arrivedAtISO)) && jobCostEtDate(s.arrivedAtISO) === route.date && new Date(s.arrivedAtISO) < new Date(s.completedAtISO) && (!prev || new Date(s.arrivedAtISO) >= new Date(prev))) {
      arrivedOk = true;
    }
    if (arrivedOk) {
      lunchMin = lunchFn(s.arrivedAtISO, s.completedAtISO);
      var rawA = jobCostMinutes(s.arrivedAtISO, s.completedAtISO);
      work = rawA == null ? null : Math.max(0, rawA - lunchMin);
      var estA = jobCostFiniteNum(s.estimatedDriveMinutes);
      if (estA != null) drive = estA;
      else if (i > 0 && prev) {
        var gapToArrived = jobCostMinutes(prev, s.arrivedAtISO);
        drive = gapToArrived == null ? null : Math.max(0, Math.min(JOBCOST_DEFAULT_DRIVE, gapToArrived));
      }
      method = 'arrived';
    } else if (!prev) {
      gaps.firstStopNoStart++;
      noStart = true;
      method = 'no start';
    } else if (batchFlag) {
      method = 'batch-marked';
    } else {
      var est = jobCostFiniteNum(s.estimatedDriveMinutes);
      var etaOk = !!(s.estimatedArrivalAtISO && nav && jobCostEtDate(nav) === jobCostEtDate(s.completedAtISO) && new Date(nav) >= new Date(prev) && new Date(s.estimatedArrivalAtISO) < new Date(s.completedAtISO));
      if (etaOk) {
        lunchMin = lunchFn(s.estimatedArrivalAtISO, s.completedAtISO);
        var rawW = jobCostMinutes(s.estimatedArrivalAtISO, s.completedAtISO);
        work = rawW == null ? null : Math.max(0, rawW - lunchMin);
        drive = est != null ? est : s.estimatedDriveMinutes;
        method = 'nav+eta';
      } else {
        lunchMin = lunchFn(prev, s.completedAtISO);
        var driveCap = Math.max(0, cyc - lunchMin);
        drive = Math.min(est != null ? est : JOBCOST_DEFAULT_DRIVE, driveCap);
        work = Math.max(0, cyc - lunchMin - drive);
        method = est != null ? 'gap-estDrive' : 'gap-15minDrive';
      }
    }
    if (work != null && work > 240) gaps.over4h++;
    if (work == null) gaps.untimed++;
    visits.push({
      date: route.date,
      routeId: route.id,
      route: route.name || 'Route',
      crewId: route.crewId || '',
      propId: s.propId,
      propKey: s.propId || '',
      workMin: work == null ? null : Math.round(work),
      driveMin: drive == null || isNaN(drive) ? null : drive,
      lunchMin: lunchMin || 0,
      method: method,
      batchFlag: batchFlag,
      noStart: noStart,
      crewCount: crewCount,
      siteDay: false,
      dayTrucks: 1
    });
  });
  var day = null;
    if (done.length) {
    var startISO = null;
    done.forEach(function(s) {
      var candidate = null;
      if (s.arrivedAtISO && jobCostEtDate(s.arrivedAtISO) === route.date && new Date(s.arrivedAtISO) < new Date(s.completedAtISO)) candidate = s.arrivedAtISO;
      else if (s.navigateTappedAtISO && !isNaN(new Date(s.navigateTappedAtISO)) && new Date(s.navigateTappedAtISO) < new Date(s.completedAtISO) && jobCostEtDate(s.navigateTappedAtISO) === route.date) {
        var navHr = getESTDecimalHour(s.navigateTappedAtISO);
        if (navHr != null && navHr >= 5) candidate = s.navigateTappedAtISO;
      }
      if (candidate && (!startISO || new Date(candidate) < new Date(startISO))) startISO = candidate;
    });
    day = {
      key: 'route:' + route.id,
      date: route.date,
      route: route.name || 'Route',
      crewId: route.crewId || '',
      stops: done.length,
      startISO: startISO,
      endISO: done[done.length - 1].completedAtISO,
      siteDay: false,
      trucks: 1,
      crewCount: crewCount,
      propName: ''
    };
  }
  return { visits: visits, day: day };
}

function computeJobCostReport(ctx) {
  ctx = ctx || {};
  var routes = ctx.routes || state.routes || [];
  var properties = ctx.properties || state.properties || [];
  var crewList = ctx.crew || state.crew || [];
  var siteDays = ctx.siteDays || _jobCostSiteDays || [];
  var role = ctx.role || state.role;
  var privateById = ctx.privateById || _propPrivateById || {};
  var start = ctx.start;
  var end = ctx.end;
  var lunchFn = ctx.lunch || lunchOverlapMinutes;
  var byId = {};
  properties.forEach(function(p) { if (p && p.id) byId[p.id] = p; });
  function crewName(id) {
    var c = crewList.find(function(x) { return x && x.id === id; });
    return (c && c.name) || 'Unassigned';
  }
  function propByName(name) {
    var n = String(name || '').trim().toLowerCase();
    if (!n) return null;
    return properties.find(function(p) { return p && String(p.name || '').trim().toLowerCase() === n; }) || null;
  }
  function rateOf(prop) {
    if (role !== 'manager' || !prop) return 0;
    var priv = privateById[prop.id];
    if (priv && priv.monthlyRate != null && priv.monthlyRate !== '') return parseFloat(priv.monthlyRate) || 0;
    return parseFloat(prop.monthlyRate) || 0;
  }
  function revPerVisit(prop) {
    if (!prop) return 0;
    var rate = rateOf(prop);
    var visits = jobCostVisitsPerMonth(prop.frequency);
    if (!visits) return 0;
    return Math.round((rate / visits) * 100) / 100;
  }
  function labelOf(prop, fallback) {
    if (!prop) return fallback || 'Unknown property';
    var street = String(prop.address || '').split(',')[0];
    var name = prop.name || fallback || 'Property';
    return street ? (name + ' (' + street + ')') : name;
  }
  var gaps = { stops: 0, notCompleted: 0, noCompletedAt: 0, offDayCompletion: 0, noNav: 0, firstStopNoStart: 0, batchMarked: 0, over4h: 0, untimed: 0 };
  var visits = [];
  var days = {};
  (routes || []).forEach(function(r) {
    if (!r || !r.date || r.date < start || r.date > end) return;
    var built = jobCostVisitsFromRoute(r, { gaps: gaps, lunch: lunchFn });
    built.visits.forEach(function(v) {
      var prop = byId[v.propId] || null;
      v.name = labelOf(prop, 'Unknown property');
      v.frequency = prop ? (prop.frequency || '') : '';
      v.rev = revPerVisit(prop);
      v.hasProp = !!prop;
      v.missingProp = !prop;
      visits.push(v);
    });
    if (built.day) {
      built.day.crew = crewName(built.day.crewId);
      days[built.day.key] = built.day;
    }
  });
  (siteDays || []).forEach(function(sd) {
    if (!sd || !sd.date || sd.date < start || sd.date > end) return;
    var hours = parseFloat(sd.hours);
    if (!(hours > 0)) return;
    var prop = sd.propId ? (byId[sd.propId] || null) : null;
    if (!prop && sd.propertyName) prop = propByName(sd.propertyName);
    var fallback = sd.propertyName || 'Site day';
    var propKey = prop ? prop.id : ('name:' + String(fallback).trim().toLowerCase());
    var people = jobCostFiniteNum(sd.people);
    if (!(people > 0)) people = null;
    var trucks = parseInt(sd.trucks, 10);
    if (!(trucks > 0)) trucks = 1;
    var dayKey = 'site:' + (sd.id || (sd.date + propKey));
    visits.push({
      date: sd.date,
      routeId: dayKey,
      route: 'Site day',
      crewId: sd.crewId || '',
      propId: prop ? prop.id : '',
      propKey: propKey,
      name: labelOf(prop, fallback),
      frequency: prop ? (prop.frequency || '') : '',
      workMin: Math.round(hours * 60),
      driveMin: null,
      lunchMin: 0,
      method: 'site-day',
      batchFlag: false,
      noStart: false,
      crewCount: people,
      siteDay: true,
      dayTrucks: trucks,
      rev: revPerVisit(prop),
      hasProp: !!prop,
      missingProp: !prop
    });
    days[dayKey] = {
      key: dayKey,
      date: sd.date,
      route: 'Site day',
      crewId: sd.crewId || '',
      crew: crewName(sd.crewId),
      stops: 0,
      startISO: null,
      endISO: null,
      siteDay: true,
      trucks: trucks,
      crewCount: people,
      propName: labelOf(prop, fallback),
      siteDayId: sd.id || ''
    };
  });
  var cnt = {};
  visits.forEach(function(v) {
    var k = v.date + '|' + v.propKey;
    cnt[k] = (cnt[k] || 0) + 1;
  });
  visits.forEach(function(v) {
    var n = cnt[v.date + '|' + v.propKey] || 1;
    v.rev = Math.round((v.rev / n) * 100) / 100;
  });
  Object.keys(days).forEach(function(k) {
    days[k].rev = 0;
    days[k].onSiteMin = 0;
    days[k].driveMin = 0;
    days[k].manMin = 0;
    days[k].manKnown = false;
    days[k].batch = 0;
    days[k].noStart = 0;
    days[k].untimed = 0;
    days[k].timed = 0;
  });
  visits.forEach(function(v) {
    var d = days[v.siteDay ? v.routeId : ('route:' + v.routeId)];
    if (!d) return;
    d.rev += v.rev;
    if (v.workMin != null) {
      d.onSiteMin += v.workMin;
      d.timed++;
      if (v.crewCount > 0) { d.manMin += v.workMin * v.crewCount; d.manKnown = true; }
    } else if (!v.batchFlag && !v.noStart) d.untimed++;
    if (v.driveMin != null) d.driveMin += v.driveMin;
    if (v.batchFlag) d.batch++;
    if (v.noStart) d.noStart++;
  });
  var byP = {};
  visits.forEach(function(v) {
    var b = byP[v.propKey] || (byP[v.propKey] = {
      propKey: v.propKey,
      propId: v.propId || '',
      name: v.name,
      frequency: v.frequency || '',
      missingProp: v.missingProp,
      visits: 0, timed: 0, onSiteMin: 0, driveMin: 0, driveKnown: 0,
      rev: 0, lunchMin: 0, manMin: 0, manKnown: false,
      batch: 0, noStart: 0, untimed: 0, bareUntimed: 0,
      methods: {}
    });
    b.visits++;
    b.rev += v.rev;
    b.lunchMin += v.lunchMin || 0;
    b.methods[v.method || 'none'] = (b.methods[v.method || 'none'] || 0) + 1;
    if (v.missingProp) b.missingProp = true;
    if (v.workMin != null) {
      b.timed++;
      b.onSiteMin += v.workMin;
      if (v.crewCount > 0) { b.manMin += v.workMin * v.crewCount; b.manKnown = true; }
    } else {
      b.untimed++;
      if (!v.batchFlag && !v.noStart) b.bareUntimed++;
    }
    if (v.driveMin != null) { b.driveMin += v.driveMin; b.driveKnown++; }
    if (v.batchFlag) b.batch++;
    if (v.noStart) b.noStart++;
  });
  var rows = Object.keys(byP).map(function(k) {
    var b = byP[k];
    var prop = b.propId ? byId[b.propId] : null;
    var priv = (role === 'manager' && b.propId && privateById[b.propId]) ? privateById[b.propId] : null;
    var rate = prop ? rateOf(prop) : 0;
    var budgetPer = priv ? parseFloat(priv.budgetHoursPerVisit) : NaN;
    var budgetCrew = priv ? parseInt(priv.budgetCrewSize, 10) : NaN;
    b.hasRate = rate > 0;
    b.monthlyRate = role === 'manager' ? rate : 0;
    b.budgetPerVisit = budgetPer > 0 ? budgetPer : null;
    b.budgetCrewSize = budgetCrew > 0 ? budgetCrew : null;
    b.budgetHours = b.budgetPerVisit != null ? b.budgetPerVisit * b.visits : null;
    b.onSiteHrs = b.onSiteMin / 60;
    b.perHr = b.onSiteMin > 0 ? b.rev / (b.onSiteMin / 60) : null;
    b.varianceHrs = b.budgetHours != null ? (b.onSiteHrs - b.budgetHours) : null;
    return b;
  });
  var methods = {};
  visits.forEach(function(v) { methods[v.method || 'none'] = (methods[v.method || 'none'] || 0) + 1; });
  return {
    rows: rows,
    days: days,
    visits: visits,
    gaps: gaps,
    methods: methods,
    lunchMin: visits.reduce(function(a, v) { return a + (v.lunchMin || 0); }, 0),
    start: start,
    end: end,
    role: role
  };
}

function jobCostSortRows(rows) {
  var key = (_jobCostSort && _jobCostSort.key) || 'perHr';
  var dir = (_jobCostSort && _jobCostSort.dir) || 1;
  var numeric = { perHr: 'perHr', onSiteMin: 'onSiteMin', rev: 'rev', visits: 'visits', driveMin: 'driveMin' };
  return rows.slice().sort(function(a, b) {
    if (key === 'name') return dir * String(a.name || '').localeCompare(String(b.name || ''));
    var field = numeric[key] || 'perHr';
    var av = a[field], bv = b[field];
    if (av == null && bv == null) return String(a.name || '').localeCompare(String(b.name || ''));
    if (av == null) return 1;
    if (bv == null) return -1;
    if (av === bv) return String(a.name || '').localeCompare(String(b.name || ''));
    return av < bv ? -dir : dir;
  });
}
function jobCostTone(perHr, hasRate) {
  if (!hasRate) return 'yellow';
  if (perHr == null) return 'muted';
  if (perHr < 80) return 'red';
  if (perHr < 150) return 'yellow';
  return 'green';
}
function jobCostToneColor(tone) {
  if (tone === 'red') return 'var(--red)';
  if (tone === 'yellow') return 'var(--yellow)';
  if (tone === 'green') return 'var(--green)';
  return 'var(--text3)';
}

function _ensureJobCostListener() {
  if (!window._managerSessionUnlocked) return;
  if (state.role !== 'manager' || !_db || _listeners['jobCosting']) return;
  var u = window._fbAuth && window._fbAuth.currentUser;
  if (!u || u.isAnonymous || !u.emailVerified) return;
  _listenCollection('jobCosting');
}
function _clearJobCost() {
  try { if (_listeners['jobCosting']) { _listeners['jobCosting'](); delete _listeners['jobCosting']; } } catch (e) {}
  _jobCostSiteDays = [];
  _jobCostSettings = { dailyOverhead: JOBCOST_DEFAULT_OVERHEAD, truckCount: JOBCOST_DEFAULT_TRUCKS };
  state.jobCosting = [];
  window._jobCostUnreadable = false;
  var root = document.getElementById('jobcost-root');
  if (root) root.innerHTML = '';
}
function _applyJobCostDocs(docs) {
  var days = [];
  var settings = null;
  (docs || []).forEach(function(d) {
    if (!d) return;
    if (d.id === 'settings' || d.kind === 'settings') settings = d;
    else if (d.kind === 'siteDay' || d.date) days.push(d);
  });
  _jobCostSiteDays = days;
  if (settings) {
    var overhead = parseFloat(settings.dailyOverhead);
    var trucks = parseInt(settings.truckCount, 10);
    _jobCostSettings = {
      dailyOverhead: overhead > 0 ? overhead : JOBCOST_DEFAULT_OVERHEAD,
      truckCount: trucks > 0 ? trucks : JOBCOST_DEFAULT_TRUCKS
    };
  }
  state.jobCosting = [];
  window._jobCostUnreadable = false;
}

function jobCostSaveSettings() {
  if (state.role !== 'manager') return;
  var oEl = document.getElementById('jc-overhead');
  var tEl = document.getElementById('jc-trucks');
  var overhead = oEl ? parseFloat(oEl.value) : NaN;
  var trucks = tEl ? parseInt(tEl.value, 10) : NaN;
  if (!(overhead > 0) || !(trucks > 0)) { toast('Enter overhead and truck count'); return; }
  _jobCostSettings = { dailyOverhead: overhead, truckCount: trucks };
  var doc = {
    id: 'settings',
    kind: 'settings',
    dailyOverhead: overhead,
    truckCount: trucks,
    updatedAt: new Date().toISOString(),
    updatedBy: window._managerAuthEmail || ''
  };
  if (!window._dlFixture) {
    try { gsSave('jobCosting', doc); } catch (e) { console.warn('jobCosting settings save failed', e); }
  }
  renderJobCost();
  toast('Break-even saved');
}
function jobCostFillSite(name) {
  var sel = document.getElementById('jc-site-prop');
  var nameEl = document.getElementById('jc-site-name');
  var wrap = document.getElementById('jc-site-name-wrap');
  var match = (state.properties || []).find(function(p) {
    return p && String(p.name || '').trim().toLowerCase() === String(name || '').trim().toLowerCase();
  });
  if (sel) sel.value = match ? match.id : '';
  if (nameEl) nameEl.value = match ? '' : name;
  if (wrap) wrap.style.display = match ? 'none' : 'block';
}
function jobCostSitePropChanged() {
  var sel = document.getElementById('jc-site-prop');
  var wrap = document.getElementById('jc-site-name-wrap');
  if (!sel || !wrap) return;
  wrap.style.display = sel.value ? 'none' : 'block';
}
function jobCostSaveSiteDay() {
  if (state.role !== 'manager') return;
  var sel = document.getElementById('jc-site-prop');
  var nameEl = document.getElementById('jc-site-name');
  var dateEl = document.getElementById('jc-site-date');
  var crewEl = document.getElementById('jc-site-crew');
  var hoursEl = document.getElementById('jc-site-hours');
  var peopleEl = document.getElementById('jc-site-people');
  var trucksEl = document.getElementById('jc-site-trucks');
  var propId = sel ? sel.value : '';
  var propertyName = nameEl ? nameEl.value.trim() : '';
  if (!propId && !propertyName) { toast('Choose a property or type a name'); return; }
  var date = dateEl ? dateEl.value : '';
  if (!date) { toast('Pick a date'); return; }
  var hours = hoursEl ? parseFloat(hoursEl.value) : NaN;
  if (!(hours > 0) || hours > 16) { toast('Enter hours between 0 and 16'); return; }
  var people = peopleEl ? parseInt(peopleEl.value, 10) : 0;
  var trucks = trucksEl ? parseInt(trucksEl.value, 10) : 1;
  if (!(trucks > 0)) trucks = 1;
  if (propId) {
    var known = (state.properties || []).find(function(p) { return p.id === propId; });
    if (known) propertyName = known.name || propertyName;
  }
  var doc = {
    id: 'sd_' + uid(),
    kind: 'siteDay',
    propId: propId || '',
    propertyName: propertyName || '',
    date: date,
    crewId: crewEl ? crewEl.value : '',
    hours: hours,
    people: people > 0 ? people : null,
    trucks: trucks,
    createdAt: new Date().toISOString(),
    updatedBy: window._managerAuthEmail || ''
  };
  _jobCostSiteDays = _jobCostSiteDays.concat([doc]);
  if (!window._dlFixture) {
    try { gsSave('jobCosting', doc); } catch (e2) { console.warn('site day save failed', e2); }
  }
  renderJobCost();
  toast(window._jobCostUnreadable ? 'Site day added on this screen only' : 'Site day added');
}
function jobCostDeleteSiteDay(id) {
  if (state.role !== 'manager' || !id) return;
  if (!confirm('Remove this site day?')) return;
  _jobCostSiteDays = _jobCostSiteDays.filter(function(d) { return d.id !== id; });
  if (!window._dlFixture) {
    try { gsDelete('jobCosting', id); } catch (e) { console.warn('site day delete failed', e); }
  }
  renderJobCost();
  toast('Site day removed');
}
function jobCostSaveBudget(propId, idx) {
  if (state.role !== 'manager' || !propId) return;
  var hEl = document.getElementById('jc-bh-' + idx);
  var cEl = document.getElementById('jc-bc-' + idx);
  var hours = hEl && hEl.value !== '' ? parseFloat(hEl.value) : NaN;
  var crewN = cEl && cEl.value !== '' ? parseInt(cEl.value, 10) : NaN;
  var prev = _propPrivateById[propId] || { id: propId };
  var doc = {
    id: propId,
    updatedAt: new Date().toISOString(),
    updatedBy: window._managerAuthEmail || ''
  };
  if (prev.monthlyRate != null && prev.monthlyRate !== '') doc.monthlyRate = prev.monthlyRate;
  doc.budgetHoursPerVisit = hours > 0 ? hours : null;
  doc.budgetCrewSize = crewN > 0 ? crewN : null;
  _propPrivateById[propId] = Object.assign({}, prev, doc);
  if (!window._dlFixture) {
    try { gsSave('propertyPrivate', doc); } catch (e) { console.warn('budget save failed', e); }
  }
  renderJobCost();
  toast('Budget saved');
}
function jobCostSetSort(key) {
  var cur = _jobCostSort || { key: 'perHr', dir: 1 };
  if (cur.key === key) cur = { key: key, dir: -cur.dir };
  else cur = { key: key, dir: (key === 'perHr' || key === 'name') ? 1 : -1 };
  _jobCostSort = cur;
  renderJobCost();
}
function jobCostSetPreset(preset) {
  var end = jobCostTodayEt();
  var start = end;
  if (preset === '7') start = jobCostAddDays(end, -6);
  else if (preset === '28') start = jobCostAddDays(end, -27);
  else if (preset === 'month') start = end.slice(0, 8) + '01';
  window._jobCostStart = start;
  window._jobCostEnd = end;
  renderJobCost();
}
function jobCostApplyCustomRange() {
  var a = document.getElementById('jc-start');
  var b = document.getElementById('jc-end');
  if (!a || !b || !a.value || !b.value) return;
  window._jobCostStart = a.value;
  window._jobCostEnd = b.value;
  jobCostEnsureRange();
  renderJobCost();
}

function renderJobCost() {
  var root = document.getElementById('jobcost-root');
  if (!root) return;
  if (state.role !== 'manager') { root.innerHTML = ''; return; }
  jobCostEnsureRange();
  var report = computeJobCostReport({
    start: window._jobCostStart,
    end: window._jobCostEnd,
    role: 'manager'
  });
  var rows = jobCostSortRows(report.rows);
  var be = jobCostPerTruck(_jobCostSettings);
  var rated = rows.filter(function(r) { return r.hasRate && r.perHr != null; }).slice().sort(function(a, b) { return a.perHr - b.perHr; });
  var lowest = rated[0] || null;
  var noRate = rows.filter(function(r) { return !r.hasRate; });
  var totalRev = rows.reduce(function(a, r) { return a + r.rev; }, 0);
  var totalMin = rows.reduce(function(a, r) { return a + r.onSiteMin; }, 0);
  var dayList = Object.keys(report.days).map(function(k) { return report.days[k]; }).sort(function(a, b) {
    if (a.date === b.date) return String(a.route).localeCompare(String(b.route));
    return a.date < b.date ? -1 : 1;
  });
  function sortBtn(key, label) {
    var on = _jobCostSort.key === key;
    var arrow = on ? (_jobCostSort.dir > 0 ? ' ↑' : ' ↓') : '';
    return '<button type="button" class="pill' + (on ? ' active' : '') + '" onclick="jobCostSetSort(\'' + key + '\')">' + label + arrow + '</button>';
  }
  var html = '';
  if (window._dlFixtureName === 'jobcost') {
    html += '<div style="font-size:12px;color:var(--text2);background:rgba(88,166,255,.08);border:1px solid rgba(88,166,255,.25);border-radius:10px;padding:10px 12px;margin-bottom:12px;">Sample week on this computer only. Same costing method as live routes. Nothing is written to Firebase.</div>';
  }
  html += '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:12px;">';
  html += '<div><div style="font-size:20px;font-weight:800;">Job costing</div>';
  html += '<div style="font-size:12px;color:var(--text3);margin-top:2px;">On-site hours, revenue per visit, and truck break-even.</div></div>';
  html += '</div>';
  html += '<div class="pills" style="margin-bottom:8px;">';
  html += '<button type="button" class="pill" onclick="jobCostSetPreset(\'7\')">7 days</button>';
  html += '<button type="button" class="pill" onclick="jobCostSetPreset(\'28\')">Last 4 weeks</button>';
  html += '<button type="button" class="pill" onclick="jobCostSetPreset(\'month\')">This month</button>';
  html += '</div>';
  html += '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">';
  html += '<input type="date" class="inp" id="jc-start" value="' + escHtml(window._jobCostStart) + '" onchange="jobCostApplyCustomRange()" style="width:auto;color-scheme:dark;"/>';
  html += '<input type="date" class="inp" id="jc-end" value="' + escHtml(window._jobCostEnd) + '" onchange="jobCostApplyCustomRange()" style="width:auto;color-scheme:dark;"/>';
  html += '</div>';
  html += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin-bottom:12px;">';
  html += jobCostStat('Properties', String(rows.length));
  html += jobCostStat('On-site hours', totalMin ? (totalMin / 60).toFixed(1) : '0');
  html += jobCostStat('Revenue', jobCostMoney(totalRev));
  html += jobCostStat('Break-even / truck', jobCostMoney(be.perTruck));
  html += '</div>';
  if (lowest) {
    var lowTone = jobCostTone(lowest.perHr, true);
    html += '<div class="card" style="border-color:' + jobCostToneColor(lowTone) + ';margin-bottom:12px;">';
    html += '<div class="sec-title" style="margin-bottom:4px;">Lowest $/hr</div>';
    html += '<div style="font-size:28px;font-weight:800;color:' + jobCostToneColor(lowTone) + ';">$' + lowest.perHr.toFixed(1) + '<span style="font-size:14px;font-weight:600;color:var(--text3);"> /hr</span></div>';
    html += '<div style="font-size:13px;margin-top:4px;">' + escHtml(lowest.name) + '</div>';
    html += '<div style="font-size:12px;color:var(--text3);margin-top:2px;">' + jobCostHrsFromMin(lowest.onSiteMin) + ' on-site hrs · ' + jobCostMoney(lowest.rev) + ' · ' + lowest.visits + ' visit' + (lowest.visits === 1 ? '' : 's') + (lowTone === 'red' ? ' · under $80/hr' : '') + '</div>';
    html += '</div>';
  }
  if (noRate.length) {
    html += '<div class="card" style="border-color:var(--yellow);margin-bottom:12px;">';
    html += '<div class="sec-title" style="color:var(--yellow);">No rate</div>';
    html += '<div style="font-size:13px;line-height:1.45;">' + noRate.map(function(r) { return escHtml(r.name); }).join(' · ') + '</div>';
    html += '<div style="font-size:11px;color:var(--text3);margin-top:4px;">These visits are in the hours. Revenue is $0 until a manager rate is saved.</div>';
    html += '</div>';
  }
  var g = report.gaps;
  html += '<div style="font-size:12px;color:var(--text2);margin-bottom:12px;line-height:1.45;">';
  html += 'Batch-marked ' + g.batchMarked + ' · No start ' + g.firstStopNoStart + ' · Untimed ' + g.untimed;
  html += ' · Lunch ' + report.lunchMin + ' min subtracted';
  if (g.offDayCompletion) html += ' · ' + g.offDayCompletion + ' completion' + (g.offDayCompletion === 1 ? '' : 's') + ' outside 6:00 AM–7:00 PM on the route date';
  if (g.over4h) html += ' · ' + g.over4h + ' over 4h';
  html += '</div>';
  html += '<div class="pills" style="margin-bottom:10px;">' + sortBtn('perHr', '$/hr') + sortBtn('onSiteMin', 'On-site') + sortBtn('rev', 'Revenue') + sortBtn('visits', 'Visits') + sortBtn('name', 'Name') + '</div>';
  html += '<div style="font-size:11px;color:var(--text3);margin:-4px 0 10px;">Under $80/hr is red, $80–$150 yellow, above that green. $/hr uses on-site truck-hours. Untimed visits stay in the revenue.</div>';
  if (!rows.length) {
    html += '<div class="card" style="text-align:center;color:var(--text3);font-size:13px;">No completed stops or site days in this range.</div>';
  } else {
    html += '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px;margin-bottom:16px;">';
    rows.forEach(function(r, idx) {
      var tone = jobCostTone(r.perHr, r.hasRate);
      var col = jobCostToneColor(tone);
      html += '<div class="card" style="margin:0;border-left:3px solid ' + col + ';" data-jobcost-prop="' + escHtml(r.propKey) + '">';
      html += '<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">';
      html += '<div style="min-width:0;"><div style="font-size:14px;font-weight:800;line-height:1.3;">' + escHtml(r.name) + '</div>';
      html += '<div style="font-size:11px;color:var(--text3);margin-top:2px;">' + escHtml(r.frequency || 'Frequency not set');
      if (r.missingProp) html += ' · not in the property list';
      html += '</div></div>';
      html += '<div style="text-align:right;flex-shrink:0;"><div style="font-size:20px;font-weight:800;color:' + col + ';">' + (r.perHr == null ? '—' : ('$' + r.perHr.toFixed(1))) + '</div>';
      html += '<div style="font-size:10px;color:var(--text3);">$/hr</div></div></div>';
      html += '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-top:10px;">';
      html += jobCostMini('Visits', r.visits + (r.timed !== r.visits ? (' · ' + r.timed + ' timed') : ''));
      html += jobCostMini('On-site', jobCostHrsFromMin(r.onSiteMin) + 'h');
      html += jobCostMini('Drive', r.driveKnown ? (jobCostHrsFromMin(r.driveMin) + 'h') : '—');
      html += '</div>';
      html += '<div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:8px;gap:8px;">';
      html += '<div style="font-size:13px;font-weight:700;">' + jobCostMoney(r.rev) + '</div>';
      html += '<div style="font-size:11px;color:var(--text3);">' + (r.manKnown ? ((r.manMin / 60).toFixed(1) + ' man-hrs') : 'Man-hrs —') + '</div></div>';
      var flags = [];
      if (!r.hasRate) flags.push('No rate');
      if (r.batch) flags.push(r.batch + ' batch-marked');
      if (r.noStart) flags.push(r.noStart + ' no start');
      if (r.bareUntimed) flags.push(r.bareUntimed + ' untimed');
      if (flags.length) html += '<div style="font-size:11px;color:var(--yellow);margin-top:6px;">' + escHtml(flags.join(' · ')) + '</div>';
      if (r.budgetHours != null) {
        var over = r.varianceHrs > 0.05;
        var under = r.varianceHrs < -0.05;
        var vcol = over ? 'var(--red)' : 'var(--green)';
        var vtxt = over ? (r.varianceHrs.toFixed(1) + 'h over budget') : under ? (Math.abs(r.varianceHrs).toFixed(1) + 'h under budget') : 'On budget';
        html += '<div style="font-size:12px;margin-top:6px;color:' + vcol + ';">Budget ' + r.budgetHours.toFixed(1) + 'h · actual ' + r.onSiteHrs.toFixed(1) + 'h · ' + vtxt + '</div>';
        if (r.budgetCrewSize) html += '<div style="font-size:11px;color:var(--text3);">Budget crew size ' + r.budgetCrewSize + '</div>';
      }
      if (r.propId) {
        html += '<div style="display:flex;gap:6px;margin-top:8px;">';
        html += '<input class="inp" id="jc-bh-' + idx + '" type="number" min="0" step="0.25" placeholder="Hrs / visit" value="' + (r.budgetPerVisit != null ? escHtml(String(r.budgetPerVisit)) : '') + '" style="flex:1;min-width:0;padding:8px;"/>';
        html += '<input class="inp" id="jc-bc-' + idx + '" type="number" min="1" max="30" placeholder="People" value="' + (r.budgetCrewSize != null ? escHtml(String(r.budgetCrewSize)) : '') + '" style="width:96px;padding:8px;"/>';
        html += '<button type="button" class="btn-sm" onclick="jobCostSaveBudget(\'' + String(r.propId).replace(/'/g, '') + '\',' + idx + ')" style="background:rgba(96,165,250,.15);color:var(--blue);border:1px solid rgba(96,165,250,.3);">Save</button>';
        html += '</div>';
      }
      html += '</div>';
    });
    html += '</div>';
  }

  html += '<div style="font-size:16px;font-weight:800;margin:6px 0 4px;">Daily board</div>';
  html += '<div style="font-size:12px;color:var(--text3);margin-bottom:10px;">Each truck is measured against ' + jobCostMoney(be.perTruck) + ' (' + jobCostMoney(be.overhead) + ' ÷ ' + be.trucks + ' trucks). A site day uses the trucks entered on that row.</div>';
  if (!dayList.length) {
    html += '<div class="card" style="color:var(--text3);font-size:13px;">No truck-days in this range.</div>';
  } else {
    var lastDate = '';
    dayList.forEach(function(d) {
      if (d.date !== lastDate) {
        lastDate = d.date;
        html += '<div style="font-size:12px;font-weight:800;color:var(--text2);margin:10px 0 6px;">' + escHtml(jobCostPrettyDate(d.date)) + '</div>';
      }
      var target = be.perTruck * (d.trucks > 0 ? d.trucks : 1);
      var delta = d.rev - target;
      var dcol = delta >= 0 ? 'var(--green)' : 'var(--red)';
      var flags = [];
      if (d.batch) flags.push(d.batch + ' batch-marked');
      if (d.noStart) flags.push(d.noStart + ' no start');
      if (d.untimed) flags.push(d.untimed + ' untimed');
      html += '<div class="card" style="margin-bottom:8px;" data-jobcost-day="' + escHtml(d.key) + '">';
      html += '<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">';
      html += '<div><div style="font-size:14px;font-weight:800;">' + escHtml(d.route) + (d.siteDay && d.propName ? (' · ' + escHtml(d.propName)) : '') + '</div>';
      html += '<div style="font-size:12px;color:var(--text3);margin-top:2px;">' + escHtml(d.crew || 'Unassigned');
      if (d.crewCount > 0) html += ' · ' + d.crewCount + ' people';
      if (d.trucks > 1) html += ' · ' + d.trucks + ' trucks';
      html += '</div></div>';
      html += '<div style="text-align:right;"><div style="font-size:16px;font-weight:800;color:' + dcol + ';">' + (delta >= 0 ? '+' : '') + jobCostMoney(delta) + '</div>';
      html += '<div style="font-size:10px;color:var(--text3);">vs ' + jobCostMoney(target) + '</div></div></div>';
      html += '<div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:8px;font-size:12px;">';
      html += '<span>Revenue <b>' + jobCostMoney(d.rev) + '</b></span>';
      html += '<span>On-site <b>' + jobCostHrsFromMin(d.onSiteMin) + 'h</b></span>';
      html += '<span>Drive <b>' + (d.siteDay ? '—' : (jobCostHrsFromMin(d.driveMin) + 'h')) + '</b></span>';
      if (d.manKnown) html += '<span>Man-hrs <b>' + (d.manMin / 60).toFixed(1) + '</b></span>';
      if (!d.siteDay) html += '<span>' + d.stops + ' stops</span>';
      html += '</div>';
      if (!d.siteDay) {
        html += '<div style="font-size:11px;color:var(--text3);margin-top:4px;">';
        html += d.startISO ? ('Start ' + formatTimeEST(d.startISO)) : 'Start —';
        html += d.endISO ? (' · End ' + formatTimeEST(d.endISO)) : '';
        html += '</div>';
      }
      if (flags.length) html += '<div style="font-size:11px;color:var(--yellow);margin-top:4px;">' + escHtml(flags.join(' · ')) + '</div>';
      html += '</div>';
    });
  }

  html += jobCostSiteDayForm(report);
  html += jobCostSettingsForm(be);
  html += jobCostMethodNote(report);
  root.innerHTML = html;
}
function jobCostStat(label, value) {
  return '<div class="card" style="margin:0;padding:10px 12px;"><div style="font-size:10px;font-weight:700;color:var(--text3);letter-spacing:.8px;text-transform:uppercase;">' + escHtml(label) + '</div><div style="font-size:18px;font-weight:800;margin-top:2px;">' + escHtml(value) + '</div></div>';
}
function jobCostMini(label, value) {
  return '<div style="background:var(--bg3);border-radius:8px;padding:6px 8px;"><div style="font-size:9px;font-weight:700;color:var(--text3);letter-spacing:.6px;text-transform:uppercase;">' + escHtml(label) + '</div><div style="font-size:13px;font-weight:700;margin-top:1px;">' + escHtml(value) + '</div></div>';
}
function jobCostPrettyDate(iso) {
  var p = String(iso || '').split('-');
  if (p.length < 3) return iso || '';
  var dt = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 16));
  try {
    return dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'America/New_York' });
  } catch (e) { return iso; }
}
function jobCostSiteDayForm(report) {
  var props = (state.properties || []).slice().filter(function(p) { return p && p.name && !p.archived; }).sort(function(a, b) {
    return String(a.name).localeCompare(String(b.name));
  });
  var crews = state.crew || [];
  var html = '<div class="card" style="margin-top:16px;">';
  html += '<div class="sec-title">Site day</div>';
  html += '<div style="font-size:12px;color:var(--text3);margin:-4px 0 10px;line-height:1.45;">Lexington Club (Wed/Thu) and Aspen (Fri) are whole-crew days with no route stops. Log one row per truck. Aspen has no property record — type the name and it still counts.</div>';
  if (window._jobCostUnreadable) {
    html += '<div style="font-size:12px;color:var(--yellow);margin-bottom:8px;">These rows stay on this screen until job-costing rules are published. Route hours already calculate without them.</div>';
  }
  html += '<div style="display:flex;gap:6px;margin-bottom:8px;">';
  html += '<button type="button" class="btn-sm" onclick="jobCostFillSite(\'Lexington Club\')" style="background:rgba(63,185,80,.12);color:var(--green);border:1px solid rgba(63,185,80,.3);">Lexington Club</button>';
  html += '<button type="button" class="btn-sm" onclick="jobCostFillSite(\'Aspen\')" style="background:rgba(63,185,80,.12);color:var(--green);border:1px solid rgba(63,185,80,.3);">Aspen</button>';
  html += '</div>';
  html += '<div style="display:flex;flex-direction:column;gap:8px;">';
  html += '<select class="inp" id="jc-site-prop" onchange="jobCostSitePropChanged()"><option value="">Not in the property list</option>';
  props.forEach(function(p) {
    html += '<option value="' + escHtml(p.id) + '">' + escHtml(p.name) + '</option>';
  });
  html += '</select>';
  html += '<div id="jc-site-name-wrap"><input class="inp" id="jc-site-name" placeholder="Property name (Aspen)"/></div>';
  html += '<div style="display:flex;gap:8px;flex-wrap:wrap;">';
  html += '<input type="date" class="inp" id="jc-site-date" style="flex:1;min-width:140px;color-scheme:dark;"/>';
  html += '<select class="inp" id="jc-site-crew" style="flex:1;min-width:140px;"><option value="">Crew / truck</option>';
  crews.forEach(function(c) { html += '<option value="' + escHtml(c.id) + '">' + escHtml(c.name || '') + '</option>'; });
  html += '</select></div>';
  html += '<div style="display:flex;gap:8px;">';
  html += '<input class="inp" id="jc-site-hours" type="number" min="0.25" max="16" step="0.25" placeholder="Hours" style="flex:1;"/>';
  html += '<input class="inp" id="jc-site-people" type="number" min="1" max="30" placeholder="People" style="width:90px;"/>';
  html += '<input class="inp" id="jc-site-trucks" type="number" min="1" max="6" value="1" placeholder="Trucks" style="width:80px;"/>';
  html += '</div>';
  html += '<button type="button" class="btn btn-green" onclick="jobCostSaveSiteDay()" style="font-size:13px;">Add site day</button>';
  html += '</div>';
  var listed = _jobCostSiteDays.filter(function(sd) {
    return sd && sd.date && sd.date >= window._jobCostStart && sd.date <= window._jobCostEnd;
  }).slice().sort(function(a, b) { return a.date < b.date ? -1 : 1; });
  if (listed.length) {
    html += '<div style="margin-top:12px;">';
    listed.forEach(function(sd) {
      var crew = (state.crew || []).find(function(c) { return c.id === sd.crewId; });
      var who = crew ? crew.name : 'Unassigned';
      var title = sd.propertyName || sd.propId || 'Site day';
      html += '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;padding:8px 0;border-top:1px solid var(--border);">';
      html += '<div style="font-size:12px;"><b>' + escHtml(jobCostPrettyDate(sd.date)) + '</b> · ' + escHtml(title) + ' · ' + escHtml(who) + ' · ' + escHtml(String(sd.hours)) + 'h</div>';
      html += '<button type="button" onclick="jobCostDeleteSiteDay(\'' + String(sd.id || '').replace(/'/g, '') + '\')" style="background:none;border:none;color:var(--red);font-size:12px;cursor:pointer;">Remove</button>';
      html += '</div>';
    });
    html += '</div>';
  }
  html += '</div>';
  return html;
}
function jobCostSettingsForm(be) {
  var html = '<div class="card">';
  html += '<div class="sec-title">Daily break-even</div>';
  html += '<div style="font-size:12px;color:var(--text3);margin:-4px 0 10px;">Overhead split across the trucks. Default $5,000 and 3 trucks.</div>';
  html += '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">';
  html += '<input class="inp" id="jc-overhead" type="number" min="1" step="1" value="' + escHtml(String(be.overhead)) + '" style="width:140px;" placeholder="Daily overhead"/>';
  html += '<input class="inp" id="jc-trucks" type="number" min="1" max="12" value="' + escHtml(String(be.trucks)) + '" style="width:80px;" placeholder="Trucks"/>';
  html += '<button type="button" class="btn-sm" onclick="jobCostSaveSettings()" style="background:rgba(96,165,250,.15);color:var(--blue);border:1px solid rgba(96,165,250,.3);">Save</button>';
  html += '</div>';
  html += '<div style="font-size:12px;color:var(--text2);margin-top:8px;">Per truck ' + jobCostMoney(be.perTruck) + '</div>';
  html += '</div>';
  return html;
}
function jobCostMethodNote(report) {
  var m = report.methods || {};
  var parts = Object.keys(m).map(function(k) { return k + ' ' + m[k]; });
  var html = '<details class="card" style="margin-bottom:24px;"><summary style="cursor:pointer;font-size:13px;font-weight:700;">How these numbers are calculated</summary>';
  html += '<div style="font-size:12px;color:var(--text2);line-height:1.5;margin-top:8px;">';
  html += '<p style="margin-bottom:8px;">Completed stops count only on the route date, from 6:00 AM to 7:00 PM Eastern. On-site time uses an Arrived tap when the crew recorded one. Otherwise it uses Navigate plus the Directions arrival when that tap is after the previous completion and before this one. Otherwise it uses the gap from the previous completion, minus the estimated drive, or 15 minutes when there is no estimate.</p>';
  html += '<p style="margin-bottom:8px;">Lunch is 12:00–1:00 PM Eastern. The overlap is subtracted from whichever stop spans it, using the same lunch calculation as the rest of the app. The first stop with no Navigate tap and no Arrived tap is flagged and is not given an 8:00 AM start. Stops completed less than 5 minutes apart are batch-marked: the visit still earns its revenue, and it adds hours only when Arrived was tapped.</p>';
  html += '<p style="margin-bottom:8px;">Revenue for a visit is the monthly rate divided by that frequency’s visits per month (weekly 4, twice a week 8, bi-weekly 2, monthly 1, twice a month 2, quarterly 0.33, as needed 1). The rate is the manager-only record. When more than one truck is at the same property the same day, including a site day, that revenue is split so it is not counted twice. $/hr is that revenue divided by on-site truck-hours.</p>';
  html += '<p>Budget hours per visit and budget crew size live on the same private rate record. Man-hours show only when a route or site day has a people count. The daily board compares each truck’s revenue with overhead divided by the truck count.</p>';
  if (parts.length) html += '<p>This range: ' + escHtml(parts.join(' · ')) + '.</p>';
  html += '</div></details>';
  return html;
}

function jobCostArrivedControl(routeId, stop) {
  if (!stop) return '';
  if (stop.completed) {
    if (!stop.arrivedAtISO) return '';
    return '<div style="font-size:11px;color:var(--text3);margin-top:4px;">Arrived ' + formatTimeEST(stop.arrivedAtISO) + '</div>';
  }
  if (state.role === 'manager') return '';
  var label = stop.arrivedAtISO ? ('✓ ' + t('Arrived') + ' · ' + formatTimeEST(stop.arrivedAtISO)) : t('Arrived');
  var pid = String(stop.propId || '').replace(/'/g, '');
  var rid = String(routeId || '').replace(/'/g, '');
  return '<button type="button" data-arrived-for="' + escHtml(stop.propId || '') + '" onclick="event.stopPropagation();logStopArrived(\'' + rid + '\',\'' + pid + '\')" style="width:100%;padding:10px;margin-top:8px;background:transparent;border:1px solid var(--border2);border-radius:10px;color:var(--text2);font-size:13px;font-weight:600;cursor:pointer;">' + label + '</button>';
}
function logStopArrived(routeId, propId) {
  try {
    var r = (state.routes || []).find(function(x) { return x.id === routeId; });
    if (!r) return;
    var s = (r.stops || []).find(function(x) { return x.propId === propId; });
    if (!s || s.completed) return;
    s.arrivedAtISO = new Date().toISOString();
    saveAndSync('routes', r);
    var label = '✓ ' + t('Arrived') + ' · ' + formatTimeEST(s.arrivedAtISO);
    document.querySelectorAll('[data-arrived-for]').forEach(function(btn) {
      if (btn.getAttribute('data-arrived-for') === propId) btn.textContent = label;
    });
    toast(t('Arrived') + ' · ' + formatTimeEST(s.arrivedAtISO));
  } catch (e) { /* never block the crew screen */ }
}
function updateRouteCrewCount(routeId, raw) {
  if (state.role !== 'manager') return;
  var r = (state.routes || []).find(function(x) { return x.id === routeId; });
  if (!r) return;
  var n = parseInt(raw, 10);
  if (n > 0 && n <= 30) r.crewCount = n;
  else delete r.crewCount;
  saveAndSync('routes', r);
  toast('People on truck saved');
}

function jobCostSelfCheck() {
  var failures = [];
  function eq(name, actual, expected) {
    if (actual !== expected) failures.push(name + ' expected ' + expected + ' got ' + actual);
  }
  function near(name, actual, expected, tol) {
    if (actual == null || Math.abs(actual - expected) > (tol || 0.02)) failures.push(name + ' expected ' + expected + ' got ' + actual);
  }
  var day = '2026-10-06';
  function at(h, m) { return estWallTimeISO(day + 'T16:00:00.000Z', h, m); }
  var priv = {
    pLunch: { monthlyRate: 400 },
    pGap: { monthlyRate: 200 },
    pDef: { monthlyRate: 100 },
    pBatch: { monthlyRate: 80 },
    pNone: { monthlyRate: 50 },
    pArr: { monthlyRate: 160 },
    pJoint: { monthlyRate: 400 },
    pSite: { monthlyRate: 400, budgetHoursPerVisit: 1, budgetCrewSize: 3 },
    pEarlyNav: { monthlyRate: 100 }
  };
  var props = [
    { id: 'pLunch', name: 'Lunch Yard', address: '1 Oak', frequency: 'Weekly' },
    { id: 'pGap', name: 'Gap House', address: '2 Oak', frequency: 'Weekly' },
    { id: 'pDef', name: 'Default Drive', address: '3 Oak', frequency: 'Weekly' },
    { id: 'pBatch', name: 'Batch House', address: '4 Oak', frequency: 'Weekly' },
    { id: 'pNone', name: 'No Start', address: '5 Oak', frequency: 'Weekly' },
    { id: 'pArr', name: 'Arrived House', address: '6 Oak', frequency: 'Weekly' },
    { id: 'pJoint', name: 'Joint', address: '7 Oak', frequency: 'Weekly' },
    { id: 'pSite', name: 'Lexington Club', address: '8 Oak', frequency: 'Weekly' },
    { id: 'pEarlyNav', name: 'Early Nav', address: '9 Oak', frequency: 'Weekly' },
    { id: 'pOff', name: 'Off Hours', address: '10 Oak', frequency: 'Weekly' }
  ];
  priv.pOff = { monthlyRate: 100 };
  var routes = [
    { id: 'lunch', date: day, name: 'Lunch', crewId: 'c1', crewCount: 2, stops: [
      { propId: 'pLunch', completed: true, completedAtISO: at(13, 30), navigateTappedAtISO: at(11, 0), estimatedDriveMinutes: 20, estimatedArrivalAtISO: at(11, 20) }
    ]},
    { id: 'gap', date: day, name: 'Gap', crewId: 'c1', stops: [
      { propId: 'pGap', completed: true, completedAtISO: at(11, 30), navigateTappedAtISO: at(10, 0), estimatedDriveMinutes: 10, estimatedArrivalAtISO: at(10, 10) },
      { propId: 'pGap', completed: true, completedAtISO: at(13, 30), estimatedDriveMinutes: 15 }
    ]},
    { id: 'def', date: day, name: 'Def', crewId: 'c1', stops: [
      { propId: 'pDef', completed: true, completedAtISO: at(9, 0), navigateTappedAtISO: at(8, 30), estimatedDriveMinutes: 10, estimatedArrivalAtISO: at(8, 40) },
      { propId: 'pDef', completed: true, completedAtISO: at(9, 40) }
    ]},
    { id: 'batch', date: day, name: 'Batch', crewId: 'c1', stops: [
      { propId: 'pBatch', completed: true, completedAtISO: at(10, 0), navigateTappedAtISO: at(9, 30), estimatedDriveMinutes: 10, estimatedArrivalAtISO: at(9, 40) },
      { propId: 'pBatch', completed: true, completedAtISO: at(10, 3) },
      { propId: 'pBatch', completed: true, completedAtISO: at(10, 6), arrivedAtISO: at(10, 4) }
    ]},
    { id: 'none', date: day, name: 'None', crewId: 'c1', stops: [
      { propId: 'pNone', completed: true, completedAtISO: at(15, 0) }
    ]},
    { id: 'arr', date: day, name: 'Arr', crewId: 'c1', stops: [
      { propId: 'pArr', completed: true, completedAtISO: at(10, 0), arrivedAtISO: at(9, 0) }
    ]},
    { id: 'j1', date: day, name: 'T1', crewId: 'c1', stops: [
      { propId: 'pJoint', completed: true, completedAtISO: at(10, 0), navigateTappedAtISO: at(9, 0), estimatedDriveMinutes: 20, estimatedArrivalAtISO: at(9, 20) }
    ]},
    { id: 'j2', date: day, name: 'T2', crewId: 'c2', stops: [
      { propId: 'pJoint', completed: true, completedAtISO: at(11, 0), navigateTappedAtISO: at(10, 0), estimatedDriveMinutes: 15, estimatedArrivalAtISO: at(10, 15) }
    ]},
    { id: 'early', date: day, name: 'Early', crewId: 'c1', stops: [
      { propId: 'pEarlyNav', completed: true, completedAtISO: at(10, 0), navigateTappedAtISO: at(9, 0), estimatedDriveMinutes: 10, estimatedArrivalAtISO: at(9, 10) },
      { propId: 'pEarlyNav', completed: true, completedAtISO: at(11, 0), navigateTappedAtISO: at(9, 30), estimatedDriveMinutes: 15, estimatedArrivalAtISO: at(9, 45) }
    ]},
    { id: 'off', date: day, name: 'Off', crewId: 'c1', stops: [
      { propId: 'pOff', completed: true, completedAtISO: at(20, 30), navigateTappedAtISO: at(20, 0), estimatedDriveMinutes: 10, estimatedArrivalAtISO: at(20, 10) }
    ]},
    { id: 'five', date: day, name: 'Five', crewId: 'c1', stops: [
      { propId: 'pDef', completed: true, completedAtISO: at(16, 0), navigateTappedAtISO: at(15, 30), estimatedDriveMinutes: 10, estimatedArrivalAtISO: at(15, 40) },
      { propId: 'pDef', completed: true, completedAtISO: at(16, 5), estimatedDriveMinutes: 15 }
    ]}
  ];
  var siteDays = [{ id: 'sd1', kind: 'siteDay', propId: 'pSite', propertyName: 'Lexington Club', date: day, crewId: 'c1', hours: 8, people: 4, trucks: 1 }];
  var aspen = [{ id: 'sd2', kind: 'siteDay', propId: '', propertyName: 'Aspen', date: day, crewId: 'c2', hours: 7, trucks: 1 }];
  var crew = [{ id: 'c1', name: 'Efrain' }, { id: 'c2', name: 'Rudy' }];
  var report = computeJobCostReport({
    routes: routes, properties: props, crew: crew, siteDays: siteDays.concat(aspen),
    privateById: priv, start: '2026-10-01', end: '2026-10-28', role: 'manager'
  });
  function findVisit(routeId, index) {
    var list = report.visits.filter(function(v) { return v.routeId === routeId && !v.siteDay; });
    return list[index];
  }
  var lunchV = findVisit('lunch', 0);
  eq('lunch method', lunchV && lunchV.method, 'nav+eta');
  eq('lunch work', lunchV && lunchV.workMin, 70);
  eq('lunch drive', lunchV && lunchV.driveMin, 20);
  eq('lunch overlap', lunchV && lunchV.lunchMin, 60);
  eq('lunch man min', lunchV && lunchV.workMin * lunchV.crewCount, 140);
  var gapV = findVisit('gap', 1);
  eq('gap method', gapV && gapV.method, 'gap-estDrive');
  eq('gap work', gapV && gapV.workMin, 45);
  eq('gap lunch', gapV && gapV.lunchMin, 60);
  var defV = findVisit('def', 1);
  eq('default method', defV && defV.method, 'gap-15minDrive');
  eq('default work', defV && defV.workMin, 25);
  eq('default drive', defV && defV.driveMin, 15);
  var batchPlain = findVisit('batch', 1);
  eq('batch method', batchPlain && batchPlain.method, 'batch-marked');
  eq('batch work', batchPlain && batchPlain.workMin, null);
  eq('batch still earns', batchPlain && batchPlain.rev > 0, true);
  var batchArr = findVisit('batch', 2);
  eq('arrived beats batch method', batchArr && batchArr.method, 'arrived');
  eq('arrived beats batch work', batchArr && batchArr.workMin, 2);
  eq('arrived beats batch flag', batchArr && batchArr.batchFlag, true);
  var noneV = findVisit('none', 0);
  eq('no start method', noneV && noneV.method, 'no start');
  eq('no start work', noneV && noneV.workMin, null);
  var arrV = findVisit('arr', 0);
  eq('arrived method', arrV && arrV.method, 'arrived');
  eq('arrived work', arrV && arrV.workMin, 60);
  var j1 = findVisit('j1', 0);
  var j2 = findVisit('j2', 0);
  near('joint a', j1 && j1.rev, 50, 0.001);
  near('joint b', j2 && j2.rev, 50, 0.001);
  var early = findVisit('early', 1);
  eq('nav before prev falls back', early && early.method, 'gap-estDrive');
  eq('nav before prev work', early && early.workMin, 45);
  eq('off day excluded', report.visits.some(function(v) { return v.propId === 'pOff'; }), false);
  eq('off day gap', report.gaps.offDayCompletion >= 1, true);
  var five = findVisit('five', 1);
  eq('five min is not batch', five && five.method, 'gap-estDrive');
  eq('five min work', five && five.workMin, 0);
  var site = report.rows.find(function(r) { return r.propId === 'pSite'; });
  eq('site hours', site && site.onSiteMin, 480);
  near('site rev', site && site.rev, 100, 0.001);
  near('site budget', site && site.budgetHours, 1, 0.001);
  eq('site crew budget', site && site.budgetCrewSize, 3);
  var aspenRow = report.rows.find(function(r) { return r.name.indexOf('Aspen') === 0; });
  eq('aspen missing', aspenRow && aspenRow.missingProp, true);
  eq('aspen no rate', aspenRow && aspenRow.hasRate, false);
  eq('aspen rev', aspenRow && aspenRow.rev, 0);
  eq('aspen hours', aspenRow && aspenRow.onSiteMin, 420);
  var crewReport = computeJobCostReport({
    routes: routes.slice(0, 1), properties: props, crew: crew, siteDays: [],
    privateById: priv, start: '2026-10-01', end: '2026-10-28', role: 'field'
  });
  eq('crew revenue hidden', crewReport.rows.every(function(r) { return r.rev === 0 && r.monthlyRate === 0; }), true);
  eq('per truck default', Math.round(jobCostPerTruck({ dailyOverhead: 5000, truckCount: 3 }).perTruck), 1667);
  var lexDay = report.days['site:sd1'];
  eq('site day crew', lexDay && lexDay.crew, 'Efrain');
  return { ok: failures.length === 0, failures: failures };
}

function startJobCostFixture() {
  if (window._dlFixtureName !== 'jobcost') return;
  var check = { ok: false, failures: ['not run'] };
  try { check = jobCostSelfCheck(); } catch (e) { check = { ok: false, failures: [String(e && e.message || e)] }; }
  window._jobCostSelfCheck = check;
  if (!check.ok) console.warn('job cost self-check failed', check.failures);
  else console.log('job cost self-check ok');
  function at(date, h, m) { return estWallTimeISO(date + 'T16:00:00.000Z', h, m); }
  var d5 = '2026-10-05', d6 = '2026-10-06', d7 = '2026-10-07', d8 = '2026-10-08', d9 = '2026-10-09';
  state.properties = [
    { id: 'lauro', name: 'Lauro', address: '1160 W Magnolia Cir, Delray Beach, FL', frequency: 'Weekly', services: ['Mow'] },
    { id: 'dwight', name: 'Dwight', address: '23 NW 17th St, Delray Beach, FL', frequency: 'Weekly', services: ['Mow'] },
    { id: 'walter', name: 'Walter', address: '3740 Beachwood Dr, Delray Beach, FL', frequency: 'Weekly', services: ['Mow'] },
    { id: 'ana', name: 'Ana', address: '1001 NW 3rd Ave, Delray Beach, FL', frequency: 'Weekly', services: ['Mow'] },
    { id: 'heritage', name: 'Heritage POA', address: '1025 W. Heritage Club Circle, Delray Beach, FL', frequency: 'Monthly', services: ['Full service'] },
    { id: 'lavers', name: 'Lavers Circle Property (JOINT JOB)', address: '1915 Lavers Cir, Delray Beach, FL', frequency: 'Weekly', services: ['Full service'] },
    { id: 'lexington', name: 'Lexington Club', address: '7799 Lexington Club Blvd, Delray Beach, FL', frequency: 'Weekly', services: ['Full service'] },
    { id: 'mark', name: 'Mark', address: '600 Gardenia Terrace, Delray Beach, FL', frequency: 'Weekly', services: ['Mow'] },
    { id: 'robbie', name: 'Robbie', address: '1095 E Lancewood Pl, Delray Beach, FL', frequency: 'Weekly', services: ['Mow'] }
  ];
  state.crew = [
    { id: 'efrain', name: 'Efrain', role: 'Crew Lead' },
    { id: 'jeremias', name: 'Jeremias Mendez', role: 'Crew Lead' },
    { id: 'rudy', name: 'Rudy', role: 'Crew Lead' }
  ];
  state.flags = [];
  state.routes = [
    { id: 't1', name: '10/5 T1', date: d5, day: 'Monday', crewId: 'efrain', status: 'Done', stops: [
      { propId: 'ana', completed: true, completedServices: ['Mow'], completedAtISO: at(d5, 10, 10), arrivedAtISO: at(d5, 9, 0), completedBy: 'Efrain' },
      { propId: 'heritage', completed: true, completedServices: ['Full service'], completedAtISO: at(d5, 15, 30), navigateTappedAtISO: at(d5, 10, 30), estimatedDriveMinutes: 30, estimatedArrivalAtISO: at(d5, 11, 0), completedBy: 'Efrain' }
    ]},
    { id: 't2', name: '10/5 T2', date: d5, day: 'Monday', crewId: 'jeremias', crewCount: 5, status: 'Done', stops: [
      { propId: 'lavers', completed: true, completedServices: ['Full service'], completedAtISO: at(d5, 12, 30), navigateTappedAtISO: at(d5, 10, 0), estimatedDriveMinutes: 20, estimatedArrivalAtISO: at(d5, 10, 20), completedBy: 'Jeremias Mendez' }
    ]},
    { id: 't3', name: '10/5 T3', date: d5, day: 'Monday', crewId: 'rudy', crewCount: 5, status: 'Done', stops: [
      { propId: 'lavers', completed: true, completedServices: ['Full service'], completedAtISO: at(d5, 13, 0), navigateTappedAtISO: at(d5, 11, 0), estimatedDriveMinutes: 15, estimatedArrivalAtISO: at(d5, 11, 15), completedBy: 'Rudy' },
      { propId: 'walter', completed: true, completedServices: ['Mow'], completedAtISO: at(d5, 14, 0), estimatedDriveMinutes: 15, completedBy: 'Rudy' }
    ]},
    { id: 't4', name: '10/6 T1', date: d6, day: 'Tuesday', crewId: 'rudy', crewCount: 2, status: 'Done', stops: [
      { propId: 'mark', completed: true, completedServices: ['Mow'], completedAtISO: at(d6, 9, 30), completedBy: 'Rudy' },
      { propId: 'dwight', completed: true, completedServices: ['Mow'], completedAtISO: at(d6, 11, 30), navigateTappedAtISO: at(d6, 9, 40), estimatedDriveMinutes: 15, estimatedArrivalAtISO: at(d6, 10, 0), completedBy: 'Rudy' },
      { propId: 'lauro', completed: true, completedServices: ['Mow'], completedAtISO: at(d6, 15, 0), estimatedDriveMinutes: 12, completedBy: 'Rudy' },
      { propId: 'robbie', completed: true, completedServices: ['Mow'], completedAtISO: at(d6, 15, 2), completedBy: 'Rudy' }
    ]},
    { id: 'today-route', name: 'Today', date: new Date().toISOString().slice(0, 10), day: 'Thursday', crewId: 'efrain', status: 'In Progress', stops: [
      { propId: 'ana', completed: false, completedServices: [] },
      { propId: 'dwight', completed: true, completedServices: ['Mow'], completedAtISO: at(new Date().toISOString().slice(0, 10), 9, 40), arrivedAtISO: at(new Date().toISOString().slice(0, 10), 9, 10), completedBy: 'Efrain' }
    ]}
  ];
  // Dwight is 10:00–11:30 (90 min) from Navigate. Lauro is the 11:30–3:00 gap
  // minus a 12 min drive and the noon lunch. Robbie is 2 min later, so batch-marked.
  _propPrivateById = {
    lauro: { id: 'lauro', monthlyRate: 60 },
    dwight: { id: 'dwight', monthlyRate: 160, budgetHoursPerVisit: 1 },
    ana: { id: 'ana', monthlyRate: 800 },
    heritage: { id: 'heritage', monthlyRate: 3750 },
    lavers: { id: 'lavers', monthlyRate: 2625 },
    lexington: { id: 'lexington', monthlyRate: 3200 },
    mark: { id: 'mark', monthlyRate: 200 },
    robbie: { id: 'robbie', monthlyRate: 150 }
  };
  _jobCostSettings = { dailyOverhead: 5000, truckCount: 3 };
  _jobCostSiteDays = [
    { id: 'sd_lex_wed', kind: 'siteDay', propId: 'lexington', propertyName: 'Lexington Club', date: d7, crewId: 'efrain', hours: 8, people: 4, trucks: 1 },
    { id: 'sd_lex_thu', kind: 'siteDay', propId: 'lexington', propertyName: 'Lexington Club', date: d8, crewId: 'rudy', hours: 8, people: 4, trucks: 1 },
    { id: 'sd_aspen', kind: 'siteDay', propId: '', propertyName: 'Aspen', date: d9, crewId: 'jeremias', hours: 8, people: 4, trucks: 1 }
  ];
  state.workOrders = [];
  state.equipment = [];
  state.inventory = [];
  window._jobCostSort = { key: 'perHr', dir: 1 };
  window._jobCostStart = '2026-10-01';
  window._jobCostEnd = '2026-10-09';
  try { dismissLoginScreen('manager'); } catch (e2) { console.warn(e2); }
  setTimeout(function() {
    switchTab('jobcost');
    window._jobCostFixtureReady = true;
  }, 500);
}
window.computeJobCostReport = computeJobCostReport;
window.jobCostSelfCheck = jobCostSelfCheck;


// ── Bills & Expenses (manager only) ──────────────────────────────────────
// Bank boxes, fixed bills, running expense budgets, and invoices.
// A missing amount stays an em dash. Budgets are not marked paid.
// Transaction imports are files, not a live bank connection.
var _financeBalances = null;
var _billsTemplates = [];
var _billPayments = [];
var _financeInvoices = [];
var _financeTransactions = [];
var _financeAccounts = [];
var _financeImportMeta = null;

function _billsPrivateTable(table) {
  return table === 'finance' || table === 'bills' || table === 'billPayments' || table === 'financeInvoices'
    || table === 'financeTransactions' || table === 'financeAccounts';
}
function _financeImportTable(table) {
  return table === 'financeTransactions' || table === 'financeAccounts';
}
function _billsApi() { return window.Bills || null; }

function _ensureBillsListener() {
  if (!window._managerSessionUnlocked) return;
  if (state.role !== 'manager' || !_db) return;
  var u = window._fbAuth && window._fbAuth.currentUser;
  if (!u || u.isAnonymous || !u.emailVerified) return;
  ['finance', 'bills', 'billPayments', 'financeInvoices', 'financeTransactions', 'financeAccounts'].forEach(function(name) {
    if (!_listeners[name]) _listenCollection(name);
  });
}
function _clearBills() {
  ['finance', 'bills', 'billPayments', 'financeInvoices', 'financeTransactions', 'financeAccounts'].forEach(function(name) {
    try { if (_listeners[name]) { _listeners[name](); delete _listeners[name]; } } catch (e) {}
  });
  _financeBalances = null;
  _billsTemplates = [];
  _billPayments = [];
  _financeInvoices = [];
  _financeTransactions = [];
  _financeAccounts = [];
  _financeImportMeta = null;
  state.finance = [];
  state.bills = [];
  state.billPayments = [];
  state.financeInvoices = [];
  state.financeTransactions = [];
  state.financeAccounts = [];
  window._billsUnreadable = false;
  var root = document.getElementById('bills-root');
  if (root) root.innerHTML = '';
  var sheet = document.getElementById('bills-sheet');
  if (sheet) sheet.remove();
}
function _applyBillsDocs(name, docs) {
  docs = docs || [];
  if (name === 'finance') {
    var bal = null;
    docs.forEach(function(d) { if (d && (d.id === 'balances' || d.kind === 'balances')) bal = d; });
    _financeBalances = bal;
  } else if (name === 'bills') _billsTemplates = docs;
  else if (name === 'billPayments') _billPayments = docs;
  else if (name === 'financeInvoices') _financeInvoices = docs;
  else if (name === 'financeTransactions') _financeTransactions = docs;
  else if (name === 'financeAccounts') _financeAccounts = docs;
  if (name === 'financeTransactions' || name === 'financeAccounts') window._financeImportUnreadable = false;
  window._billsUnreadable = false;
}

function billsCloseSheet() {
  var sheet = document.getElementById('bills-sheet');
  if (sheet) sheet.remove();
}
function billsOpenSheet(inner) {
  billsCloseSheet();
  var sheet = document.createElement('div');
  sheet.id = 'bills-sheet';
  sheet.className = 'overlay open';
  sheet.innerHTML = '<div class="sheet" style="max-height:92vh;overflow:auto;">' + inner + '</div>';
  document.body.appendChild(sheet);
}
function billsField(id) {
  var el = document.getElementById(id);
  return el ? el.value : '';
}
function billsShift(delta) {
  var B = _billsApi();
  if (!B || state.role !== 'manager') return;
  if (!window._billsMonth) window._billsMonth = B.monthKeyOf(new Date());
  window._billsMonth = B.addMonths(window._billsMonth, delta);
  renderBills();
}
function billsSetFilter(f) {
  window._billsFilter = f || 'all';
  renderBills();
}
function billsScrollInvoices() {
  var el = document.getElementById('bills-invoices');
  if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function billsCurrentInstances() {
  var B = _billsApi();
  if (!B) return [];
  var today = B.todayISO(new Date());
  var ym = window._billsMonth || B.monthKeyOf(new Date());
  return B.sortInstances(B.instancesForMonth(_billsTemplates, _billPayments, ym, today));
}
function billsFindInstance(billId) {
  var rows = billsCurrentInstances();
  for (var i = 0; i < rows.length; i++) if (rows[i].billId === billId) return rows[i];
  return null;
}
function billsStatusPill(status) {
  var map = {
    overdue: ['badge-red', 'Overdue'],
    partial: ['badge-yellow', 'Partial'],
    due_soon: ['badge-yellow', 'Due soon'],
    upcoming: ['badge-blue', 'Upcoming'],
    paid: ['badge-green', 'Paid']
  };
  var pair = map[status] || ['badge-blue', status || ''];
  return '<div style="margin-top:4px;"><span class="badge ' + pair[0] + '">' + pair[1] + '</span></div>';
}
function billsFlag(badge) {
  if (badge === 'unverified') return '<div class="bills-flag bills-flag-warn">Unverified</div>';
  if (badge === 'not_connected') return '<div class="bills-flag bills-flag-off">Not connected</div>';
  return '';
}
function billsCommitPayment(inst, amount, paidAt) {
  if (state.role !== 'manager' || !inst) return;
  var B = _billsApi();
  var who = window._managerAuthEmail || (window._dlFixtureName === 'bills' ? 'sample-manager' : '');
  var pay = B.buildPayment(inst, amount, paidAt, who);
  if (!pay) { toast('Enter the amount paid'); return; }
  var doomed = _billPayments.filter(function(p) {
    return p && p.billId === inst.billId && p.month === inst.month && p.id !== pay.id;
  });
  _billPayments = _billPayments.filter(function(p) {
    return !(p && p.billId === inst.billId && p.month === inst.month);
  }).concat([pay]);
  if (!window._dlFixture) {
    try { gsSave('billPayments', pay); } catch (e) { console.warn('bill payment save failed', e); }
    doomed.forEach(function(p) { if (p.id) { try { gsDelete('billPayments', p.id); } catch (e2) {} } });
  }
  billsCloseSheet();
  renderBills();
  toast(window._billsUnreadable ? 'Saved on this screen only' : 'Payment saved');
}
function billsMarkPaid(billId) {
  if (state.role !== 'manager') return;
  var inst = billsFindInstance(billId);
  if (!inst || inst.paid) return;
  if (inst.variableAmount) { billsOpenPay(billId, false); return; }
  var B = _billsApi();
  var soFar = inst.amountPaid || 0;
  var target = B.cents(soFar + (inst.remaining != null ? inst.remaining : inst.amount));
  billsCommitPayment(inst, target, B.todayISO(new Date()));
}
function billsOpenPay(billId, editing) {
  if (state.role !== 'manager') return;
  var B = _billsApi();
  var inst = billsFindInstance(billId);
  if (!inst || !B) return;
  window._billsPayId = billId;
  var prefill = (editing && inst.amountPaid != null) ? inst.amountPaid : inst.amount;
  var date = (editing && inst.paidAt) ? inst.paidAt : B.todayISO(new Date());
  var title = editing ? 'Edit payment' : 'Card payment';
  var copy = inst.variableAmount
    ? 'Enter the total paid this month. The minimum is prefilled. A smaller amount stays open as a partial payment. Next month the bill shows unpaid again.'
    : 'Enter the total paid so far this month. A smaller amount stays open as a partial payment. Undo clears this month.';
  var html = '<div class="sheet-title">' + escHtml(title) + '</div>';
  html += '<div style="font-size:13px;font-weight:700;margin-bottom:4px;">' + escHtml(inst.name) + '</div>';
  html += '<div style="font-size:12px;color:var(--text3);margin-bottom:12px;line-height:1.45;">' + escHtml(copy) + '</div>';
  html += '<div class="sec-title">Amount paid</div>';
  html += '<input class="inp" id="bills-pay-amount" type="number" min="0" step="0.01" inputmode="decimal" value="' + escHtml(String(prefill)) + '"/>';
  html += '<div class="sec-title">Date paid</div>';
  html += '<input class="inp" id="bills-pay-date" type="date" value="' + escHtml(date) + '" style="color-scheme:dark;"/>';
  html += '<button type="button" class="btn btn-green" onclick="billsConfirmPay()">Save</button>';
  if (editing) html += '<button type="button" class="btn btn-outline" style="margin-top:8px;" onclick="billsUndoPaid(\'' + escHtml(billId) + '\')">Undo paid</button>';
  html += '<button type="button" class="btn btn-outline" style="margin-top:8px;" onclick="billsCloseSheet()">Cancel</button>';
  billsOpenSheet(html);
  var input = document.getElementById('bills-pay-amount');
  if (input) { input.focus(); input.select(); }
}
function billsConfirmPay() {
  if (state.role !== 'manager') return;
  var inst = billsFindInstance(window._billsPayId);
  if (!inst) return;
  billsCommitPayment(inst, billsField('bills-pay-amount'), billsField('bills-pay-date'));
}
function billsUndoPaid(billId) {
  if (state.role !== 'manager') return;
  var inst = billsFindInstance(billId);
  if (!inst) return;
  var id = inst.paymentId;
  _billPayments = _billPayments.filter(function(p) {
    return !(p && p.billId === billId && p.month === inst.month);
  });
  if (!window._dlFixture && id) {
    try { gsDelete('billPayments', id); } catch (e) { console.warn('bill payment delete failed', e); }
  }
  billsCloseSheet();
  renderBills();
  toast('Marked unpaid');
}
function billsEditRecurrenceChanged() {
  var v = billsField('bills-edit-recurrence');
  var day = document.getElementById('bills-edit-day-wrap');
  var date = document.getElementById('bills-edit-date-wrap');
  if (day) day.style.display = v === 'monthly' ? '' : 'none';
  if (date) date.style.display = v === 'once' ? '' : 'none';
}
function billsOpenEdit(billId) {
  if (state.role !== 'manager') return;
  var B = _billsApi();
  if (!B) return;
  var bill = null;
  if (billId) _billsTemplates.forEach(function(b) { if (b && b.id === billId) bill = b; });
  window._billsEditId = bill ? bill.id : '';
  var html = '<div class="sheet-title">' + (bill ? 'Edit bill' : 'Add bill') + '</div>';
  html += '<div class="sec-title">Name</div><input class="inp" id="bills-edit-name" value="' + escHtml(bill ? bill.name : '') + '" placeholder="Shop rent"/>';
  html += '<div class="sec-title">Category</div><select class="inp" id="bills-edit-category">';
  B.CATEGORIES.forEach(function(c) {
    html += '<option value="' + escHtml(c) + '"' + (bill && bill.category === c ? ' selected' : '') + '>' + escHtml(c) + '</option>';
  });
  html += '</select>';
  html += '<div class="sec-title">Amount</div><input class="inp" id="bills-edit-amount" type="number" min="0" step="0.01" inputmode="decimal" value="' + (bill ? escHtml(String(bill.amount)) : '') + '" placeholder="0"/>';
  html += '<div style="display:flex;gap:8px;">';
  html += '<div style="flex:1;"><div class="sec-title">Repeats</div><select class="inp" id="bills-edit-recurrence" onchange="billsEditRecurrenceChanged()">';
  html += '<option value="monthly"' + (!bill || bill.recurrence !== 'once' ? ' selected' : '') + '>Monthly</option>';
  html += '<option value="once"' + (bill && bill.recurrence === 'once' ? ' selected' : '') + '>One time</option></select></div>';
  html += '<div style="flex:1;"><div class="sec-title">Type</div><select class="inp" id="bills-edit-type">';
  html += '<option value="fixed"' + (!bill || bill.type !== 'credit_card' ? ' selected' : '') + '>Fixed amount</option>';
  html += '<option value="credit_card"' + (bill && bill.type === 'credit_card' ? ' selected' : '') + '>Credit card</option></select></div></div>';
  var showDay = !bill || bill.recurrence !== 'once';
  html += '<div id="bills-edit-day-wrap" style="' + (showDay ? '' : 'display:none;') + '"><div class="sec-title">Due day</div>';
  html += '<input class="inp" id="bills-edit-day" type="number" min="1" max="31" value="' + escHtml(bill && bill.dueDay ? String(bill.dueDay) : '1') + '"/></div>';
  html += '<div id="bills-edit-date-wrap" style="' + (showDay ? 'display:none;' : '') + '"><div class="sec-title">Due date</div>';
  html += '<input class="inp" id="bills-edit-date" type="date" value="' + escHtml(bill && bill.dueDate ? bill.dueDate : '') + '" style="color-scheme:dark;"/></div>';
  html += '<div class="sec-title">Notes</div><textarea class="inp" id="bills-edit-notes" rows="2" placeholder="Optional">' + escHtml(bill ? (bill.notes || '') : '') + '</textarea>';
  html += '<div style="font-size:11px;color:var(--text3);margin:-4px 0 10px;line-height:1.4;">A monthly bill shows up again next month, unpaid, until that month is marked paid. Credit card asks for the amount you actually paid.</div>';
  html += '<button type="button" class="btn btn-green" onclick="billsSaveEdit()">Save</button>';
  if (bill) html += '<button type="button" class="btn btn-outline" style="margin-top:8px;color:var(--red);border-color:rgba(248,81,73,.4);" onclick="billsDeleteEditing()">Delete bill</button>';
  html += '<button type="button" class="btn btn-outline" style="margin-top:8px;" onclick="billsCloseSheet()">Cancel</button>';
  billsOpenSheet(html);
}
function billsSaveEdit() {
  if (state.role !== 'manager') return;
  var B = _billsApi();
  if (!B) return;
  var id = window._billsEditId || ('bill_' + uid());
  var prev = null;
  _billsTemplates.forEach(function(b) { if (b && b.id === id) prev = b; });
  var prepared = B.prepareTemplate({
    id: id,
    name: billsField('bills-edit-name'),
    category: billsField('bills-edit-category'),
    amount: billsField('bills-edit-amount'),
    recurrence: billsField('bills-edit-recurrence'),
    dueDay: billsField('bills-edit-day'),
    dueDate: billsField('bills-edit-date'),
    type: billsField('bills-edit-type'),
    notes: billsField('bills-edit-notes'),
    active: true,
    createdAt: prev && prev.createdAt,
    updatedBy: window._managerAuthEmail || ''
  });
  if (!prepared.ok) { toast(prepared.error); return; }
  var clean = prepared.bill;
  var bill = JSON.parse(JSON.stringify(clean));
  if (prev) {
    if (prev.funding) bill.funding = prev.funding;
    if (prev.fundingAccountId) bill.fundingAccountId = prev.fundingAccountId;
    if (prev.settlementAccountId) bill.settlementAccountId = prev.settlementAccountId;
    if (prev.kind) bill.kind = prev.kind;
    if (prev.classification) bill.classification = prev.classification;
  }
  if (prev) _billsTemplates = _billsTemplates.map(function(b) { return b && b.id === id ? bill : b; });
  else _billsTemplates = _billsTemplates.concat([bill]);
  if (!window._dlFixture) {
    try { gsSave('bills', clean); } catch (e) { console.warn('bill save failed', e); }
  }
  billsCloseSheet();
  renderBills();
  toast(window._billsUnreadable ? 'Saved on this screen only' : 'Bill saved');
}
function billsDeleteEditing() {
  if (state.role !== 'manager') return;
  var id = window._billsEditId;
  if (!id) return;
  if (!confirm('Delete this bill? It leaves every month, and its payment history is removed too.')) return;
  var doomed = _billPayments.filter(function(p) { return p && p.billId === id; });
  _billsTemplates = _billsTemplates.filter(function(b) { return !b || b.id !== id; });
  _billPayments = _billPayments.filter(function(p) { return !p || p.billId !== id; });
  if (!window._dlFixture) {
    try { gsDelete('bills', id); } catch (e) {}
    doomed.forEach(function(p) { if (p.id) { try { gsDelete('billPayments', p.id); } catch (e2) {} } });
  }
  billsCloseSheet();
  renderBills();
  toast('Bill deleted');
}
function billsOpenBalance(key) {
  if (state.role !== 'manager') return;
  if (key !== 'chase0714' && key !== 'boa1003') return;
  var B = _billsApi();
  var slot = (_financeBalances && _financeBalances[key]) || {};
  window._billsBalanceKey = key;
  var label = key === 'boa1003' ? 'Bank of America ···1003' : 'Chase checking ···0714';
  var amt = slot.amount == null || slot.amount === '' ? '' : String(slot.amount);
  var asOf = slot.asOf || (B ? B.todayISO(new Date()) : '');
  var html = '<div class="sheet-title">Update balance</div>';
  html += '<div style="font-size:12px;color:var(--text3);margin-bottom:12px;line-height:1.45;">' + escHtml(label) + '. This is a manual snapshot, not a bank connection. Leave the amount blank to clear it. It stays unverified until a live connection exists.</div>';
  html += '<div class="sec-title">Amount</div><input class="inp" id="bills-bal-amount" type="number" min="0" step="0.01" inputmode="decimal" value="' + escHtml(amt) + '" placeholder="—"/>';
  html += '<div class="sec-title">As of</div><input class="inp" id="bills-bal-asof" type="date" value="' + escHtml(asOf || '') + '" style="color-scheme:dark;"/>';
  html += '<button type="button" class="btn btn-green" onclick="billsSaveBalance()">Save</button>';
  html += '<button type="button" class="btn btn-outline" style="margin-top:8px;" onclick="billsCloseSheet()">Cancel</button>';
  billsOpenSheet(html);
}
function billsSaveBalance() {
  if (state.role !== 'manager') return;
  var B = _billsApi();
  var key = window._billsBalanceKey;
  if (!B || (key !== 'chase0714' && key !== 'boa1003')) return;
  var raw = billsField('bills-bal-amount').trim();
  var asOf = billsField('bills-bal-asof');
  var amount = raw === '' ? null : Number(raw);
  if (amount != null && (!isFinite(amount) || amount < 0)) { toast('Enter an amount'); return; }
  if (amount != null && !B.isISODate(asOf)) { toast('Pick an as-of date'); return; }
  var base = B.normalizeBalances(_financeBalances || {}, window._managerAuthEmail || '');
  base[key] = {
    amount: amount == null ? null : B.cents(amount),
    asOf: amount == null ? null : asOf,
    source: amount == null ? '' : 'manual'
  };
  base.updatedAt = new Date().toISOString();
  base.updatedBy = window._managerAuthEmail || '';
  _financeBalances = base;
  if (!window._dlFixture) {
    try { gsSave('finance', base); } catch (e) { console.warn('balance save failed', e); }
  }
  billsCloseSheet();
  renderBills();
  toast(window._billsUnreadable ? 'Saved on this screen only' : 'Balance saved');
}
function billsOpenInvoice(invoiceId) {
  if (state.role !== 'manager') return;
  var inv = null;
  if (invoiceId) _financeInvoices.forEach(function(row) { if (row && row.id === invoiceId) inv = row; });
  window._billsInvoiceId = inv ? inv.id : '';
  var html = '<div class="sheet-title">' + (inv ? 'Edit invoice' : 'Add invoice') + '</div>';
  html += '<div style="font-size:12px;color:var(--text3);margin-bottom:10px;">Hand-entered until QuickBooks is connected. Open invoices show in the list above.</div>';
  html += '<div class="sec-title">Customer</div><input class="inp" id="bills-inv-customer" value="' + escHtml(inv ? inv.customer : '') + '"/>';
  html += '<div class="sec-title">Invoice #</div><input class="inp" id="bills-inv-number" value="' + escHtml(inv ? inv.invoiceNumber : '') + '"/>';
  html += '<div class="sec-title">Amount</div><input class="inp" id="bills-inv-amount" type="number" min="0" step="0.01" inputmode="decimal" value="' + (inv ? escHtml(String(inv.amount)) : '') + '"/>';
  html += '<div class="sec-title">Due date</div><input class="inp" id="bills-inv-due" type="date" value="' + escHtml(inv ? (inv.dueDate || '') : '') + '" style="color-scheme:dark;"/>';
  html += '<button type="button" class="btn btn-green" onclick="billsSaveInvoice()">Save</button>';
  if (inv) html += '<button type="button" class="btn btn-outline" style="margin-top:8px;color:var(--red);border-color:rgba(248,81,73,.4);" onclick="billsDeleteInvoice()">Delete</button>';
  html += '<button type="button" class="btn btn-outline" style="margin-top:8px;" onclick="billsCloseSheet()">Cancel</button>';
  billsOpenSheet(html);
}
function billsSaveInvoice() {
  if (state.role !== 'manager') return;
  var B = _billsApi();
  if (!B) return;
  var id = window._billsInvoiceId || ('inv_' + uid());
  var prev = null;
  _financeInvoices.forEach(function(row) { if (row && row.id === id) prev = row; });
  var prepared = B.prepareInvoice({
    id: id,
    customer: billsField('bills-inv-customer'),
    invoiceNumber: billsField('bills-inv-number'),
    amount: billsField('bills-inv-amount'),
    dueDate: billsField('bills-inv-due'),
    status: prev && prev.status === 'paid' ? 'paid' : 'open',
    source: prev && prev.source === 'quickbooks' ? 'quickbooks' : 'manual',
    notes: prev ? (prev.notes || '') : 'Entered by hand.',
    createdAt: prev && prev.createdAt,
    updatedBy: window._managerAuthEmail || ''
  });
  if (!prepared.ok) { toast(prepared.error); return; }
  if (prev) _financeInvoices = _financeInvoices.map(function(row) { return row && row.id === id ? prepared.invoice : row; });
  else _financeInvoices = _financeInvoices.concat([prepared.invoice]);
  if (!window._dlFixture) {
    try { gsSave('financeInvoices', prepared.invoice); } catch (e) { console.warn('invoice save failed', e); }
  }
  var base = B.normalizeBalances(_financeBalances || {}, window._managerAuthEmail || '');
  if (!base.quickbooks.asOf) {
    base.quickbooks.asOf = B.todayISO(new Date());
    if (!base.quickbooks.source) base.quickbooks.source = 'manual';
    base.quickbooks.connected = false;
    base.updatedAt = new Date().toISOString();
    base.updatedBy = window._managerAuthEmail || '';
    _financeBalances = base;
    if (!window._dlFixture) { try { gsSave('finance', base); } catch (e2) {} }
  }
  billsCloseSheet();
  renderBills();
  toast(window._billsUnreadable ? 'Saved on this screen only' : 'Invoice saved');
}
function billsDeleteInvoice() {
  if (state.role !== 'manager') return;
  var id = window._billsInvoiceId;
  if (!id) return;
  if (!confirm('Remove this invoice from the list?')) return;
  _financeInvoices = _financeInvoices.filter(function(row) { return !row || row.id !== id; });
  if (!window._dlFixture) { try { gsDelete('financeInvoices', id); } catch (e) {} }
  billsCloseSheet();
  renderBills();
  toast('Invoice removed');
}
function billsStat(label, value, sub) {
  return '<div class="card bills-stat"><div style="font-size:10px;font-weight:700;color:var(--text3);letter-spacing:.6px;text-transform:uppercase;">' + escHtml(label) + '</div><div style="font-size:16px;font-weight:800;margin-top:2px;">' + escHtml(value) + '</div>' + (sub ? '<div style="font-size:10px;color:var(--text3);margin-top:1px;">' + escHtml(sub) + '</div>' : '') + '</div>';
}
function billsDonut(catMap) {
  var B = _billsApi();
  var parts = [];
  B.CATEGORIES.forEach(function(c) {
    if (catMap[c] > 0) parts.push({ amount: catMap[c], color: B.CATEGORY_COLORS[c] || '#8b949e' });
  });
  Object.keys(catMap).forEach(function(c) {
    if (B.CATEGORIES.indexOf(c) < 0 && catMap[c] > 0) parts.push({ amount: catMap[c], color: '#8b949e' });
  });
  var total = 0;
  parts.forEach(function(p) { total += p.amount; });
  total = B.cents(total);
  if (!total) {
    return '<div style="width:132px;height:132px;margin:0 auto;border-radius:50%;border:14px solid var(--bg4);"></div>';
  }
  var r = 52;
  var circ = 2 * Math.PI * r;
  var offset = 0;
  var circles = parts.map(function(p) {
    var len = (p.amount / total) * circ;
    var el = '<circle cx="70" cy="70" r="' + r + '" fill="none" stroke="' + p.color + '" stroke-width="14" stroke-dasharray="' + len.toFixed(3) + ' ' + (circ - len).toFixed(3) + '" stroke-dashoffset="' + (-offset).toFixed(3) + '" transform="rotate(-90 70 70)"/>';
    offset += len;
    return el;
  }).join('');
  return '<svg viewBox="0 0 140 140" width="148" height="148" style="display:block;margin:0 auto;" role="img" aria-label="Budget by category">' + circles
    + '<text x="70" y="66" text-anchor="middle" fill="#e6edf3" font-size="12" font-weight="700" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif">' + escHtml(B.money(total)) + '</text>'
    + '<text x="70" y="82" text-anchor="middle" fill="#545d68" font-size="9" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif">budget</text></svg>';
}
function billsBars(catMap) {
  var B = _billsApi();
  var entries = B.CATEGORIES.map(function(c) {
    return { name: c, amount: catMap[c] || 0, color: B.CATEGORY_COLORS[c] || '#8b949e' };
  });
  Object.keys(catMap).forEach(function(c) {
    if (B.CATEGORIES.indexOf(c) < 0) entries.push({ name: c, amount: catMap[c] || 0, color: '#8b949e' });
  });
  var max = 1;
  entries.forEach(function(e) { if (e.amount > max) max = e.amount; });
  return entries.map(function(e) {
    var w = Math.max(0, Math.round((e.amount / max) * 100));
    return '<div style="margin-bottom:7px;">'
      + '<div style="display:flex;justify-content:space-between;gap:8px;font-size:11px;margin-bottom:3px;"><span style="color:var(--text2);min-width:0;">' + escHtml(e.name) + '</span><b>' + escHtml(B.money(e.amount)) + '</b></div>'
      + '<div style="background:var(--bg4);border-radius:6px;height:7px;overflow:hidden;"><div style="width:' + w + '%;height:100%;background:' + e.color + ';border-radius:6px;"></div></div>'
      + '</div>';
  }).join('');
}
function billsBalanceInner(key, title) {
  var B = _billsApi();
  var slot = (_financeBalances && _financeBalances[key]) || null;
  var view = B.balanceView(slot, B.todayISO(new Date()));
  var html = '<div class="bills-bal-label">' + escHtml(title) + '</div>';
  html += '<div class="bills-bal-amt" id="bills-amt-' + key + '">' + escHtml(B.money(view.amount)) + '</div>';
  html += '<div class="bills-bal-meta">as of ' + (view.asOf ? escHtml(B.prettyDate(view.asOf)) : '—') + '</div>';
  html += billsFlag(view.badge);
  html += '<button type="button" onclick="billsOpenBalance(\'' + key + '\')" style="margin-top:6px;background:transparent;color:var(--text3);border:1px solid var(--border);border-radius:7px;padding:3px 6px;font-size:10px;cursor:pointer;">Update</button>';
  return html;
}
function billsQbInner() {
  var B = _billsApi();
  var meta = (_financeBalances && _financeBalances.quickbooks) || {};
  var sum = B.invoiceSummary(_financeInvoices, B.todayISO(new Date()), meta);
  var html = '<div class="bills-bal-label">QuickBooks invoices</div>';
  html += '<div class="bills-bal-amt" id="bills-amt-qb">' + escHtml(B.money(sum.total)) + '</div>';
  html += '<div class="bills-bal-meta" id="bills-qb-counts">';
  if (sum.empty) html += 'no invoices';
  else html += escHtml(String(sum.count)) + ' open · ' + escHtml(String(sum.overdue)) + ' overdue';
  html += '<br>as of ' + (sum.asOf ? escHtml(B.prettyDate(sum.asOf)) : '—');
  html += '</div>';
  html += billsFlag(sum.badge);
  html += '<div class="bills-bal-meta">Tap for invoices</div>';
  return html;
}

function billsPicture() {
  var B = _billsApi();
  if (!B) return null;
  var today = B.todayISO(new Date());
  if (!window._billsMonth) window._billsMonth = B.monthKeyOf(new Date());
  return B.monthPicture({
    today: today,
    month: window._billsMonth,
    bills: _billsTemplates,
    payments: _billPayments,
    transactions: _financeTransactions,
    accounts: _financeAccounts,
    balances: _financeBalances,
    invoices: _financeInvoices,
    importMeta: _financeImportMeta
  });
}
function billsWhen(iso) {
  if (!iso) return '';
  var d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  try {
    return d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
  } catch (e) { return String(iso); }
}
function billsTxLines(rows, B) {
  if (!rows || !rows.length) return '<div class="bills-note">No confirmed transactions in this month.</div>';
  return rows.map(function(tx) {
    var when = 'Purchased ' + B.prettyDate(tx.purchaseDate);
    if (tx.effectiveDate && tx.effectiveDate !== tx.purchaseDate) when += ' · bank date ' + B.prettyDate(tx.effectiveDate);
    var signed = tx.signed != null ? tx.signed : tx.amount;
    var amt = signed < 0 ? ('−' + B.money(Math.abs(signed))) : B.money(signed);
    var stateLabel = tx.status === 'pending' ? 'Pending' : 'Posted';
    var acct = tx.accountName || tx.accountId || '';
    if (tx.mask && acct.indexOf(tx.mask) < 0) acct += ' ···' + tx.mask;
    return '<div class="bills-acct"><div style="min-width:0;"><b>' + escHtml(tx.merchant || 'Transaction') + '</b><div class="bills-note">' + escHtml(when) + '<br>' + escHtml(acct) + ' · ' + stateLabel + '</div></div><b>' + escHtml(amt) + '</b></div>';
  }).join('');
}
function billsOpenBudget(budgetId) {
  if (state.role !== 'manager') return;
  var B = _billsApi();
  var picture = billsPicture();
  if (!B || !picture) return;
  var budget = null;
  picture.budgets.forEach(function(b) { if (b.id === budgetId) budget = b; });
  if (!budget) return;
  var html = '<div class="sheet-title">' + escHtml(budget.name) + '</div>';
  html += '<div class="bills-note" style="margin-bottom:10px;">Running expense · ' + escHtml(budget.category) + '. This is a monthly budget, not a bill. There is no Mark paid.</div>';
  if (budget.actual.state === 'unknown') {
    html += '<div style="font-size:18px;font-weight:800;color:var(--yellow);">Actual unknown</div>';
    html += '<div class="bills-note" style="margin:6px 0 10px;">' + escHtml(budget.actual.reason || 'Not $0.') + ' Budget estimate ' + escHtml(B.money(budget.budget)) + '.</div>';
  } else {
    html += '<div style="font-size:18px;font-weight:800;">' + escHtml(B.money(budget.actual.amount)) + ' <span style="font-size:13px;color:var(--text3);font-weight:700;">of ' + escHtml(B.money(budget.budget)) + '</span></div>';
    html += '<div class="bills-note" style="margin:6px 0 10px;">' + (budget.actual.amount === 0 ? 'Confirmed actual is $0. No confirmed charges this month.' : ('Remaining ' + escHtml(B.money(budget.remaining)) + '.')) + ' ' + escHtml(budget.pace.text) + '.</div>';
  }
  if (budget.notes) html += '<div class="bills-note" style="margin-bottom:10px;">' + escHtml(budget.notes) + '</div>';
  html += '<div class="sec-title">Transactions</div>';
  html += billsTxLines(budget.transactions, B);
  html += '<button type="button" class="btn btn-outline" style="margin-top:12px;" onclick="billsOpenEdit(\'' + escHtml(budgetId) + '\')">Edit budget</button>';
  html += '<button type="button" class="btn btn-outline" style="margin-top:8px;" onclick="billsCloseSheet()">Close</button>';
  billsOpenSheet(html);
}
function billsOpenAssign(txId) {
  if (state.role !== 'manager') return;
  var B = _billsApi();
  var picture = billsPicture();
  var tx = null;
  (picture ? picture.unmatched : []).forEach(function(row) { if (row.id === txId) tx = row; });
  if (!tx || !B) return;
  window._billsAssignId = txId;
  var html = '<div class="sheet-title">Assign charge</div>';
  html += '<div style="font-weight:800;margin-bottom:4px;">' + escHtml(tx.merchant) + '</div>';
  html += '<div class="bills-note" style="margin-bottom:10px;">' + escHtml(B.money(tx.amount)) + ' · purchased ' + escHtml(B.prettyDate(tx.purchaseDate)) + (tx.effectiveDate && tx.effectiveDate !== tx.purchaseDate ? (' · bank date ' + escHtml(B.prettyDate(tx.effectiveDate))) : '') + '<br>' + escHtml(tx.accountName) + ' · ' + (tx.status === 'pending' ? 'Pending' : 'Posted') + '</div>';
  if (tx.suggestion && (tx.suggestion.category || tx.suggestion.budgetId)) {
    html += '<div class="bills-flag bills-flag-warn">Suggested ' + escHtml(tx.suggestion.category || tx.suggestion.target || '') + ' · not confirmed</div>';
  }
  html += '<div class="sec-title">Assign to</div><select class="inp" id="bills-assign-target">';
  html += '<option value="unmatched">Leave unmatched</option>';
  html += '<option value="personal">Personal</option>';
  html += '<option value="transfer">Transfer</option>';
  (picture.budgets || []).forEach(function(b) {
    html += '<option value="budget:' + escHtml(b.id) + '">Budget · ' + escHtml(b.name) + '</option>';
  });
  (picture.instances || []).forEach(function(inst) {
    html += '<option value="bill:' + escHtml(inst.billId) + '">Bill · ' + escHtml(inst.name) + '</option>';
  });
  html += '</select>';
  html += '<div class="bills-note" style="margin-bottom:10px;">A manual assignment is the only one that counts. A suggestion stays visible until you confirm it.</div>';
  html += '<button type="button" class="btn btn-green" onclick="billsSaveAssign()">Save assignment</button>';
  html += '<button type="button" class="btn btn-outline" style="margin-top:8px;" onclick="billsCloseSheet()">Cancel</button>';
  billsOpenSheet(html);
}
function billsSaveAssign() {
  if (state.role !== 'manager') return;
  var id = window._billsAssignId;
  var target = billsField('bills-assign-target');
  var tx = null;
  _financeTransactions.forEach(function(row) { if (row && row.id === id) tx = row; });
  if (!tx) return;
  var assignment = { target: 'unmatched', category: '', budgetId: '', billId: '', confidence: 'none', confirmed: false };
  if (target === 'personal' || target === 'transfer') {
    assignment = { target: target, category: '', budgetId: '', billId: '', confidence: 'manual', confirmed: true };
  } else if (target.indexOf('budget:') === 0) {
    var budgetId = target.slice(7);
    var budget = null;
    _billsTemplates.forEach(function(b) { if (b && b.id === budgetId) budget = b; });
    assignment = { target: 'budget', category: budget ? budget.category : '', budgetId: budgetId, billId: '', confidence: 'manual', confirmed: true };
  } else if (target.indexOf('bill:') === 0) {
    assignment = { target: 'bill', category: '', budgetId: '', billId: target.slice(5), confidence: 'manual', confirmed: true };
  }
  tx.assignment = assignment;
  tx.suggestion = assignment.confirmed ? null : tx.suggestion;
  if (!window._dlFixture) {
    try { gsSave('financeTransactions', JSON.parse(JSON.stringify(tx))); } catch (e) {}
    toast('Saved on this screen. Publishing transaction rules is still required.');
  } else toast('Assignment saved in this preview');
  billsCloseSheet();
  renderBills();
}
function billsBudgetCard(budget, B) {
  var html = '<button type="button" class="card bills-budget" data-budget="' + escHtml(budget.id) + '" onclick="billsOpenBudget(\'' + escHtml(budget.id) + '\')">';
  html += '<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">';
  html += '<div style="min-width:0;font-size:14px;font-weight:800;">' + escHtml(budget.name) + '</div>';
  html += '<div style="text-align:right;flex-shrink:0;">';
  if (budget.actual.state === 'unknown') {
    html += '<div style="font-size:16px;font-weight:800;color:var(--yellow);">Actual unknown</div>';
    html += '<div class="bills-note">not $0</div>';
  } else if (budget.actual.amount === 0) {
    html += '<div style="font-size:16px;font-weight:800;">$0 actual</div>';
    html += '<div class="bills-note">of ' + escHtml(B.money(budget.budget)) + ' budget</div>';
  } else {
    html += '<div style="font-size:16px;font-weight:800;">' + escHtml(B.money(budget.actual.amount)) + '</div>';
    html += '<div class="bills-note">of ' + escHtml(B.money(budget.budget)) + ' budget</div>';
  }
  html += '</div></div>';
  html += '<div class="bills-note">Running expense · ' + escHtml(budget.category) + ' · not a bill</div>';
  if (budget.actual.state === 'unknown') {
    html += '<div class="bills-track" aria-hidden="true"><span class="bills-fill unknown"></span></div>';
    html += '<div class="bills-note">' + escHtml(budget.actual.reason || 'No import yet.') + '</div>';
    html += '<div class="bills-note">Remaining unknown · ' + escHtml(budget.pace.text) + '</div>';
    html += '<div class="bills-note">Budget estimate ' + escHtml(B.money(budget.budget)) + '</div>';
  } else {
    var width = budget.percent == null ? 0 : budget.percent;
    var over = budget.over > 0;
    html += '<div class="bills-track" aria-label="' + escHtml(String(width)) + ' percent of budget"><span class="bills-fill' + (over ? ' over' : '') + '" style="width:' + width + '%;"></span></div>';
    html += '<div class="bills-note">Remaining ' + escHtml(B.money(budget.remaining)) + ' · ' + escHtml(budget.pace.text) + '</div>';
    if (budget.actual.state === 'incomplete') {
      html += '<div class="bills-note">Confirmed only. Unmatched charges on this account are not in this actual.</div>';
    } else if (budget.actual.amount === 0) {
      html += '<div class="bills-note">No confirmed charges this month. This $0 is a real actual, not a missing import.</div>';
    }
    if (over) html += '<div class="bills-note" style="color:var(--red);">Over the budget by ' + escHtml(B.money(budget.over)) + '</div>';
  }
  html += '<div class="bills-flag bills-flag-warn">Budget estimate</div>';
  html += '</button>';
  return html;
}

function renderBills() {
  var root = document.getElementById('bills-root');
  if (!root) return;
  if (state.role !== 'manager') { root.innerHTML = ''; return; }
  var B = _billsApi();
  if (!B) {
    root.innerHTML = '<div class="card">Bills could not load. Refresh and try again.</div>';
    return;
  }
  if (!window._billsMonth) window._billsMonth = B.monthKeyOf(new Date());
  if (!window._billsFilter) window._billsFilter = 'all';
  var picture = billsPicture();
  var ym = picture.month;
  var rows = picture.instances;
  var summary = picture.summary;
  var filter = window._billsFilter;
  var shown = rows.filter(function(r) {
    if (filter === 'all') return true;
    if (filter === 'overdue') return r.status === 'overdue' || (r.status === 'partial' && r.daysOverdue > 0);
    return r.status === filter;
  });
  var html = '';
  if (window._dlFixtureName === 'bills') {
    html += '<div id="bills-sample-banner" style="font-size:12px;color:var(--text);background:rgba(227,179,65,.12);border:1px solid rgba(227,179,65,.45);border-radius:10px;padding:10px 12px;margin-bottom:12px;"><b>SAMPLE DATA</b> — fixture numbers on this computer only. Not the company books. Not a live bank connection. Nothing is written to Firebase.</div>';
  }
  if (window._billsUnreadable) {
    html += '<div style="font-size:12px;color:var(--yellow);background:rgba(227,179,65,.08);border:1px solid rgba(227,179,65,.3);border-radius:10px;padding:10px 12px;margin-bottom:12px;">Bills stay on this screen until the manager rules are published. They are not saved to the shared phone cache.</div>';
  }
  html += '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:10px;">';
  html += '<div><div style="font-size:20px;font-weight:800;">Bills &amp; Expenses</div>';
  html += '<div style="font-size:12px;color:var(--text3);margin-top:2px;">Manager only. Fixed bills keep due dates. Running expenses show spend against the budget.</div></div>';
  html += '<button type="button" class="btn-sm btn-green" onclick="billsOpenEdit(\'\')" style="flex-shrink:0;">+ Bill</button></div>';

  html += '<div id="bills-import-label" class="bills-note" style="margin:-4px 0 10px;">';
  if (picture.importMeta.present) {
    html += 'Latest actual import: ' + escHtml(billsWhen(picture.importMeta.importedAt)) + ' ET · ' + escHtml(picture.importMeta.label) + '.';
  } else {
    html += 'No transaction import yet. Actual spend is unknown, not $0. This is not a live bank connection.';
  }
  html += '</div>';
  if (window._financeImportUnreadable) {
    html += '<div class="bills-note" style="margin-bottom:10px;">Transaction rules are not published, so imported charges cannot load. Fixed bills on this screen still work.</div>';
  }

  html += '<div class="bills-balance-row">';
  html += '<div class="card bills-bal" id="bills-box-chase">' + billsBalanceInner('chase0714', 'Chase checking ···0714') + '</div>';
  html += '<div class="card bills-bal" id="bills-box-boa">' + billsBalanceInner('boa1003', 'Bank of America ···1003') + '</div>';
  html += '<button type="button" class="card bills-bal" id="bills-box-qb" onclick="billsScrollInvoices()">' + billsQbInner() + '</button>';
  html += '</div>';

  html += '<div class="card" id="bills-accounts"><div class="sec-title">Accounts</div>';
  if (!picture.accounts.length) {
    html += '<div class="bills-note">No account list yet. Chase ···0714, Bank of America ···1003, and the Capital One cards stay blank until an import file arrives.</div>';
  } else {
    picture.accounts.forEach(function(a) {
      html += '<div class="bills-acct"><div style="min-width:0;"><b>' + escHtml(a.name) + '</b>';
      html += '<div class="bills-note">' + (a.kind === 'credit' ? 'Credit card' : 'Bank') + ' · ';
      if (!a.imported) html += 'No import yet';
      else html += 'Through ' + escHtml(a.throughDate ? B.prettyDate(a.throughDate) : '—') + ' · ' + a.posted + ' posted · ' + a.pending + ' pending';
      html += '</div></div>';
      html += '<div class="bills-note" style="text-align:right;">' + (a.importedAt ? escHtml(billsWhen(a.importedAt)) : '—') + '</div></div>';
    });
  }
  html += '</div>';

  var forecast = picture.forecast;
  html += '<div class="card" id="bills-forecast"><div class="sec-title">Cash still to leave the bank</div>';
  html += '<div style="font-size:18px;font-weight:800;">' + escHtml(B.money(forecast.cashAfter)) + '</div>';
  html += '<div class="bills-note" style="margin-bottom:6px;">' + (forecast.incomplete ? 'Cash after known items. Incomplete until the lines below are resolved.' : 'Today’s bank balances minus the lines below.') + '</div>';
  forecast.lines.forEach(function(line) {
    html += '<div class="bills-line"><span>' + escHtml(line.label) + (line.estimate ? ' · estimate' : '') + '</span><b>' + escHtml(B.money(line.amount)) + '</b></div>';
    html += '<div class="bills-note" style="margin:-2px 0 6px;">' + escHtml(line.note) + '</div>';
  });
  (forecast.excluded || []).forEach(function(item) {
    html += '<div class="bills-line"><span>' + escHtml(item.label) + ' · not in the total</span><b>' + escHtml(B.money(item.amount)) + '</b></div>';
    html += '<div class="bills-note" style="margin:-2px 0 6px;">' + escHtml(item.note) + '</div>';
  });
  html += '</div>';

  html += '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:12px 0 10px;">';
  html += '<button type="button" class="btn-sm" onclick="billsShift(-1)" aria-label="Previous month" style="background:var(--bg3);color:var(--text);border:1px solid var(--border);min-width:36px;min-height:36px;">‹</button>';
  html += '<div id="bills-month-label" style="font-size:16px;font-weight:800;">' + escHtml(B.monthLabel(ym)) + '</div>';
  html += '<button type="button" class="btn-sm" onclick="billsShift(1)" aria-label="Next month" style="background:var(--bg3);color:var(--text);border:1px solid var(--border);min-width:36px;min-height:36px;">›</button>';
  html += '</div>';

  html += '<div class="bills-stats" id="bills-summary">';
  html += billsStat('Obligations', B.money(summary.budget), summary.count + ' fixed bill' + (summary.count === 1 ? '' : 's'));
  html += billsStat('Paid', B.money(summary.paid), '');
  html += billsStat('Still to pay', B.money(summary.unpaid), '');
  html += billsStat('Overdue', B.money(summary.overdue), summary.overdueCount ? (summary.overdueCount + ' bill' + (summary.overdueCount === 1 ? '' : 's')) : 'None');
  html += billsStat('Due next 7 days', B.money(summary.dueSoon), summary.dueSoonCount ? (summary.dueSoonCount + ' bill' + (summary.dueSoonCount === 1 ? '' : 's')) : 'None');
  html += '</div>';

  html += '<div class="card" id="bills-categories"><div class="sec-title">Fixed bills by category</div><div class="bills-split">';
  html += '<div class="bills-donut">' + billsDonut(picture.categories) + '</div>';
  html += '<div class="bills-bars">' + billsBars(picture.categories) + '</div>';
  html += '</div></div>';

  html += '<div class="bills-section" style="font-size:16px;font-weight:800;margin:4px 0 8px;">Running expenses</div>';
  html += '<div id="bills-budgets">';
  if (!picture.budgets.length) {
    html += '<div class="card bills-note">No running expense budgets this month.</div>';
  } else {
    picture.budgets.forEach(function(budget) { html += billsBudgetCard(budget, B); });
  }
  html += '</div>';

  html += '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin:14px 0 8px;"><div style="font-size:16px;font-weight:800;">Fixed bills</div></div>';
  var filters = [['all', 'All'], ['overdue', 'Overdue'], ['partial', 'Partial'], ['due_soon', 'Due soon'], ['upcoming', 'Upcoming'], ['paid', 'Paid']];
  html += '<div class="pills" id="bills-filters">';
  filters.forEach(function(pair) {
    html += '<button type="button" class="pill' + (filter === pair[0] ? ' active' : '') + '" onclick="billsSetFilter(\'' + pair[0] + '\')">' + pair[1] + '</button>';
  });
  html += '</div>';
  if (!shown.length) {
    html += '<div class="card" style="text-align:center;color:var(--text3);font-size:13px;">' + (rows.length ? 'Nothing in this filter.' : 'No fixed bills this month.') + '</div>';
  } else {
    shown.forEach(function(inst) {
      var safeId = String(inst.billId || '').replace(/[^a-zA-Z0-9_-]/g, '');
      html += '<div class="card" style="margin-bottom:8px;" data-bill="' + escHtml(safeId) + '" data-status="' + escHtml(inst.status) + '">';
      html += '<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">';
      html += '<div style="min-width:0;"><div style="font-size:14px;font-weight:800;">' + escHtml(inst.name) + '</div>';
      var dueBit = inst.estimateDue ? ('Estimated due date · ' + B.prettyDate(inst.dueDate)) : ('due ' + B.prettyDate(inst.dueDate));
      html += '<div class="bills-note">' + escHtml(inst.category) + ' · ' + escHtml(dueBit) + '</div>';
      if (inst.notes) html += '<div class="bills-note" style="color:var(--text2);margin-top:4px;">' + escHtml(inst.notes) + '</div>';
      if (inst.review) html += '<div class="bills-flag bills-flag-warn">Needs review</div>';
      if (inst.paid) html += '<div class="bills-note" style="margin-top:3px;">Paid ' + escHtml(B.prettyDate(inst.paidAt)) + (inst.paidBy ? (' · ' + escHtml(inst.paidBy)) : '') + '</div>';
      else if (inst.partial) html += '<div class="bills-note" style="margin-top:3px;">Partial · ' + escHtml(B.money(inst.amountPaid)) + ' paid · ' + escHtml(B.money(inst.remaining)) + ' still open</div>';
      html += '</div><div style="text-align:right;flex-shrink:0;">';
      html += '<div style="font-size:16px;font-weight:800;">' + escHtml(inst.paid || inst.partial ? B.money(inst.amountPaid) : B.money(inst.amount)) + '</div>';
      if ((inst.paid || inst.partial) && inst.amountPaid !== inst.amount) html += '<div class="bills-note">of ' + escHtml(B.money(inst.amount)) + '</div>';
      if (inst.estimateAmount) html += '<div class="bills-flag bills-flag-warn">Estimate</div>';
      html += billsStatusPill(inst.status);
      html += '</div></div>';
      html += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">';
      if (!inst.paid) {
        var payLabel = inst.partial ? 'Mark remainder paid' : 'Mark paid';
        html += '<button type="button" class="btn-sm" style="background:var(--green2);color:#fff;min-height:36px;" onclick="billsMarkPaid(\'' + safeId + '\')">' + payLabel + '</button>';
      } else {
        html += '<button type="button" class="btn-sm" style="background:rgba(88,166,255,.15);color:var(--blue);border:1px solid rgba(88,166,255,.3);min-height:36px;" onclick="billsOpenPay(\'' + safeId + '\', true)">Edit payment</button>';
        html += '<button type="button" class="btn-sm" style="background:transparent;color:var(--text2);border:1px solid var(--border);min-height:36px;" onclick="billsUndoPaid(\'' + safeId + '\')">Undo</button>';
      }
      html += '<button type="button" class="btn-sm" style="background:transparent;color:var(--text2);border:1px solid var(--border);min-height:36px;" onclick="billsOpenEdit(\'' + safeId + '\')">Edit</button>';
      html += '</div></div>';
    });
  }

  html += '<div style="font-size:16px;font-weight:800;margin:14px 0 8px;">Needs a decision</div>';
  html += '<div id="bills-unmatched">';
  if (!picture.unmatched.length) {
    html += '<div class="card bills-note">No unmatched charges in this import.</div>';
  } else {
    picture.unmatched.forEach(function(tx) {
      var safe = String(tx.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
      html += '<div class="card" data-unmatched="' + escHtml(safe) + '">';
      html += '<div style="display:flex;justify-content:space-between;gap:8px;"><div style="min-width:0;"><b>' + escHtml(tx.merchant) + '</b>';
      html += '<div class="bills-note">Purchased ' + escHtml(B.prettyDate(tx.purchaseDate));
      if (tx.effectiveDate && tx.effectiveDate !== tx.purchaseDate) html += ' · bank date ' + escHtml(B.prettyDate(tx.effectiveDate));
      html += '<br>' + escHtml(tx.accountName) + ' · ' + (tx.status === 'pending' ? 'Pending' : 'Posted') + ' · not confirmed</div>';
      if (tx.suggestion && (tx.suggestion.category || tx.suggestion.budgetId)) {
        html += '<div class="bills-flag bills-flag-warn">Suggested ' + escHtml(tx.suggestion.category || 'category') + ' · not confirmed</div>';
      }
      html += '</div><b>' + escHtml(B.money(tx.amount)) + '</b></div>';
      html += '<button type="button" class="btn-sm" style="margin-top:8px;background:transparent;color:var(--text);border:1px solid var(--border);min-height:36px;" onclick="billsOpenAssign(\'' + safe + '\')">Assign</button>';
      html += '</div>';
    });
  }
  html += '</div>';

  var openInvoices = (_financeInvoices || []).filter(function(inv) { return inv && inv.status !== 'paid'; })
    .slice().sort(function(a, b) { return String(a.dueDate || '') < String(b.dueDate || '') ? -1 : 1; });
  html += '<div id="bills-invoices" style="margin-top:16px;">';
  html += '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">';
  html += '<div style="font-size:16px;font-weight:800;">Outstanding invoices</div>';
  html += '<button type="button" class="btn-sm" onclick="billsOpenInvoice(\'\')" style="background:rgba(88,166,255,.15);color:var(--blue);border:1px solid rgba(88,166,255,.3);">+ Invoice</button></div>';
  var today = B.todayISO(new Date());
  if (!openInvoices.length) {
    html += '<div class="card" id="bills-qb-empty" style="text-align:center;">';
    html += '<div style="font-size:16px;font-weight:800;margin-bottom:6px;">' + escHtml(B.EMPTY_INVOICES_TITLE) + '</div>';
    html += '<div style="font-size:12px;color:var(--text3);line-height:1.45;">No invoices on file. A QuickBooks connection will list what customers owe. You can add one by hand until then.</div>';
    html += '</div>';
  } else {
    openInvoices.forEach(function(inv) {
      var late = B.invoiceDaysOverdue(inv, today);
      var safe = String(inv.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
      html += '<div class="card" style="margin-bottom:8px;" data-invoice="' + escHtml(safe) + '">';
      html += '<div style="display:flex;justify-content:space-between;gap:8px;">';
      html += '<div style="min-width:0;"><div style="font-size:14px;font-weight:800;">' + escHtml(inv.customer || '') + '</div>';
      html += '<div class="bills-note">' + escHtml(inv.invoiceNumber || '') + ' · due ' + escHtml(B.prettyDate(inv.dueDate)) + '</div></div>';
      html += '<div style="text-align:right;"><div style="font-weight:800;">' + escHtml(B.money(inv.amount)) + '</div>';
      html += '<div class="bills-note" style="color:' + (late ? 'var(--red)' : 'var(--text3)') + ';">' + (late ? (late + ' day' + (late === 1 ? '' : 's') + ' overdue') : 'Not overdue') + '</div></div></div>';
      html += '<button type="button" class="btn-sm" style="margin-top:8px;background:transparent;color:var(--text2);border:1px solid var(--border);" onclick="billsOpenInvoice(\'' + safe + '\')">Edit</button>';
      html += '</div>';
    });
  }
  html += '</div>';
  root.innerHTML = html;
}

// SALES CRM fixture: localhost ?fixture=sales only. Uses TEST rows (or a
// local, uncommitted sales-seed.local.json). &as=crew checks the crew guard.
function startSalesFixture() {
  if (window._dlFixtureName !== 'sales') return;
  var asCrew = false;
  try { asCrew = new URLSearchParams(location.search).get('as') === 'crew'; } catch (e) {}
  try { dismissLoginScreen(asCrew ? 'field' : 'manager'); } catch (e2) { console.warn(e2); }
  if (asCrew) applyRole('field');
  setTimeout(function() { switchTab('sales'); window._salesFixtureReady = true; }, 400);
}

// Local-only crew flag flow. Two labeled resolution photos. Never starts Firebase.
function startFlagsFixture() {
  if (window._dlFixtureName !== 'flags') return;
  var asCrew = true;
  try { asCrew = new URLSearchParams(location.search).get('as') !== 'manager'; } catch (e) {}
  state.crew = [{ id: 'yulieth', name: 'Yulieth', role: 'Crew' }];
  state.loggedInCrewId = 'yulieth';
  state.properties = [{ id: 'prop_test', name: 'TEST Property', address: '1 Test St', checklist: [] }];
  state.routes = [{ id: 'route_test', date: '2026-12-15', crewId: 'yulieth', stops: [{ propId: 'prop_test', completed: false }] }];
  state.flags = [{
    id: 'flag_test', propId: 'prop_test', service: 'Irrigation', note: 'Clock is blank',
    by: 'Office', date: '12/15/2026', resolved: false, priority: 'High',
    photosRequired: 2,
    photoLabels: [
      { en: 'Irrigation clock', es: 'Reloj de riego' },
      { en: 'New plants front', es: 'Plantas nuevas al frente' }
    ]
  }];
  state.attendance = [{ id: 'att_yulieth_20261214', crewId: 'yulieth', name: 'Yulieth', date: '2026-12-14', status: 'absent', role: 'Crew' }];
  try { dismissLoginScreen(asCrew ? 'field' : 'manager'); } catch (e2) { console.warn(e2); }
  if (!asCrew) applyRole('manager');
  setTimeout(function() {
    openStopCompletion('route_test', 'prop_test');
    window._flagsFixtureReady = true;
  }, 300);
}

// Local-only manager notes. The private text lives in _propPrivateById.
// Crew sessions still get that map filled, so a leak would show up in the test.
function startNotesFixture() {
  if (window._dlFixtureName !== 'notes') return;
  var asCrew = true;
  try { asCrew = new URLSearchParams(location.search).get('as') !== 'manager'; } catch (e) {}
  var day = new Date().toISOString().slice(0, 10);
  state.crew = [{ id: 'yulieth', name: 'Yulieth', role: 'Crew' }];
  state.loggedInCrewId = 'yulieth';
  state.properties = [{
    id: 'prop_notes', name: 'TEST Notes Property', address: '1 Test St',
    phone: '555-0100', frequency: 'Weekly', notes: 'Gate code 4821',
    services: ['Mow & Edge'], checklist: [], managerNotes: 'PRIVATENOTE-DOG-IN-BACK'
  }];
  state.routes = [{
    id: 'route_notes', name: 'Test route', date: day, crewId: 'yulieth',
    stops: [{ propId: 'prop_notes', completed: false }]
  }];
  state.flags = [];
  try { dismissLoginScreen(asCrew ? 'field' : 'manager'); } catch (e2) { console.warn(e2); }
  if (!asCrew) applyRole('manager');
  // After role apply: crew role clears this map. Put it back so the test
  // can see whether any crew screen renders a note that is in memory.
  _propPrivateById = {
    prop_notes: { id: 'prop_notes', monthlyRate: 180, managerNotes: 'Owner only\nPRIVATENOTE-DOG-IN-BACK' }
  };
  setTimeout(function() {
    _propPrivateById = {
      prop_notes: { id: 'prop_notes', monthlyRate: 180, managerNotes: 'Owner only\nPRIVATENOTE-DOG-IN-BACK' }
    };
    if (asCrew) {
      switchTab('field');
      loadFieldView();
      openCrewPropSnapshot('prop_notes', 'route_notes');
    } else {
      switchTab('properties');
      openPropDetail('prop_notes');
    }
    window._notesFixtureReady = true;
  }, 300);
}

function startBillsFixture() {
  if (window._dlFixtureName !== 'bills') return;
  var B = _billsApi();
  if (!B) { setTimeout(startBillsFixture, 40); return; }
  var today = B.todayISO(new Date());
  var data = B.sampleData(today);
  try {
    if (new URLSearchParams(location.search).get('qb') === 'empty') {
      data.invoices = [];
      data.balances.quickbooks = { asOf: null, source: '', connected: false };
    }
  } catch (eQ) {}
  _financeBalances = data.balances;
  _billsTemplates = data.bills;
  _billPayments = data.payments;
  _financeInvoices = data.invoices;
  _financeTransactions = data.transactions || [];
  _financeAccounts = data.accounts || [];
  _financeImportMeta = data.importMeta || null;
  window._billsMonth = B.monthKeyFromDate(today);
  window._billsFilter = 'all';
  try { dismissLoginScreen('manager'); } catch (e2) { console.warn(e2); }
  setTimeout(function() {
    switchTab('bills');
    window._billsFixtureReady = true;
  }, 400);
}

// Flag review, then the property checklist when there is one, then the
// property photo. Back and Continue already use this list. The last flag
// must use it too, or the checklist only appears after Back.
function escFlagText(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function resolutionPhotos(res) {
  var list = (res && Array.isArray(res.resolvePhotos)) ? res.resolvePhotos.slice() : [];
  if (!list[0] && res && res.resolvePhoto) list[0] = res.resolvePhoto;
  return list;
}
function flagPhotosReady(flag, res) {
  var photos = resolutionPhotos(res);
  if (window.FlagResolve) return FlagResolve.ready(flag, photos);
  return !!photos[0];
}
function flagResolveSlotsHtml(flag, res) {
  var photos = resolutionPhotos(res);
  var lang = (typeof getCrewLang === 'function' && getCrewLang() === 'es') ? 'es' : 'en';
  var slots = window.FlagResolve ? FlagResolve.photoSlots(flag) : [{ index: 0, en: '', es: '' }];
  var html = '';
  var missing = false;
  slots.forEach(function(slot) {
    var shot = photos[slot.index];
    var named = window.FlagResolve ? FlagResolve.slotLabel(slot, lang) : '';
    var label = named || (t('Photo') + ' ' + (slot.index + 1));
    if (!shot) missing = true;
    html += '<label style="display:flex;align-items:center;gap:10px;background:var(--bg3);border:1px dashed var(--border2);border-radius:10px;padding:10px 14px;cursor:pointer;margin-bottom:4px;">'
      + '<span style="font-size:20px;">' + (shot ? '✅' : '📷') + '</span>'
      + '<span style="font-size:12px;color:var(--text3);">' + escFlagText(label) + (shot ? ' ✓' : '') + '</span>'
      + '<input type="file" class="flag-resolve-photo-input" data-slot="' + slot.index + '" accept="image/*" capture="environment" style="display:none;"/>'
      + '</label>'
      + (shot ? '<img src="' + shot + '" style="width:100%;border-radius:8px;max-height:140px;object-fit:cover;margin:6px 0 10px;"/>' : '');
  });
  if (missing) html += '<div id="flag-photo-required-msg" style="font-size:13px;font-weight:700;color:var(--red);margin-top:8px;">' + t('Take a photo to close this flag') + '</div>';
  return html;
}
function flagPhotoSettingsHtml(flag) {
  if (!state || state.role !== 'manager' || !window.FlagResolve) return '';
  var n = FlagResolve.photosRequired(flag || {});
  var rows = '';
  for (var i = 0; i < 5; i++) {
    var lab = (flag && flag.photoLabels && flag.photoLabels[i]) || {};
    rows += '<div class="flag-photo-label-row" data-i="' + i + '" style="' + (i < n ? '' : 'display:none;') + 'margin-bottom:8px;">'
      + '<div style="font-size:11px;color:var(--text3);margin-bottom:4px;">Photo ' + (i + 1) + ' label (optional)</div>'
      + '<input class="inp flag-photo-en" data-i="' + i + '" placeholder="English, e.g. Irrigation clock" value="' + escFlagText(lab.en || '') + '" style="margin-bottom:4px;"/>'
      + '<input class="inp flag-photo-es" data-i="' + i + '" placeholder="Español, ej. Reloj de riego" value="' + escFlagText(lab.es || '') + '"/>'
      + '</div>';
  }
  return '<div id="flag-photo-settings" style="margin-bottom:8px;">'
    + '<div style="font-size:12px;color:var(--text3);font-weight:700;margin-bottom:6px;">PHOTOS REQUIRED</div>'
    + '<input class="inp" id="flag-photos-required" type="number" min="1" max="5" value="' + n + '" style="margin-bottom:8px;"/>'
    + rows + '</div>';
}
function wireFlagPhotoSettings() {
  var req = document.getElementById('flag-photos-required');
  if (!req) return;
  req.oninput = function() {
    var n = window.FlagResolve ? FlagResolve.photosRequired({ photosRequired: req.value }) : 1;
    document.querySelectorAll('.flag-photo-label-row').forEach(function(row) {
      row.style.display = Number(row.dataset.i) < n ? '' : 'none';
    });
  };
}
function readFlagPhotoSettings() {
  var el = document.getElementById('flag-photos-required');
  if (!el || !window.FlagResolve || !state || state.role !== 'manager') return null;
  var n = FlagResolve.photosRequired({ photosRequired: el.value });
  var labels = [];
  for (var i = 0; i < n; i++) {
    var enEl = document.querySelector('.flag-photo-en[data-i="' + i + '"]');
    var esEl = document.querySelector('.flag-photo-es[data-i="' + i + '"]');
    labels.push({
      en: String(enEl && enEl.value || '').trim().slice(0, 80),
      es: String(esEl && esEl.value || '').trim().slice(0, 80)
    });
  }
  return { photosRequired: n, photoLabels: labels };
}
function applyFlagPhotoSettings(flag) {
  var settings = readFlagPhotoSettings();
  if (!settings || !flag) return;
  flag.photosRequired = settings.photosRequired;
  flag.photoLabels = settings.photoLabels;
}

function stopCompletionSteps(c) {
  var steps = [];
  if (c.flags && c.flags.length > 0) steps.push('flags');
  if (c.checklist && c.checklist.length > 0) steps.push('checklist');
  steps.push('photo', 'services', 'notes', 'submit');
  return steps;
}

// Multi-step: Flag review → checklist (when the property has one) → photo → services → notes → submit
function openStopCompletion(routeId, propId) {
  var r    = (state.routes||[]).find(x => x.id === routeId);
  var prop = (state.properties||[]).find(x => x.id === propId);
  if (!r || !prop) return;
  if (typeof healthReportBlocksStop === 'function' && healthReportBlocksStop(propId)) {
    toast((typeof LangDisplay !== 'undefined' && LangDisplay.uiMsg) ? LangDisplay.uiMsg('Complete Monthly Health Report first', 'Completa el reporte mensual primero') : 'Complete Monthly Health Report first');
    if (typeof openHealthReportSheet === 'function') openHealthReportSheet(propId, routeId);
    return;
  }
  var s = (r.stops||[]).find(x => x.propId === propId);
  if (!s) return;

  var crew = (state.crew||[]).find(c => c.id === state.loggedInCrewId);

  // Open flags on this property
  var openFlags = (state.flags||[]).filter(function(f) {
    return f.propId === propId && !f.resolved;
  });

  // Completion state object — builds up through the flow
  var _comp = {
    routeId:    routeId,
    propId:     propId,
    prop:       prop,
    stop:       s,
    crew:       crew,
    flags:      openFlags,
    flagIdx:    0,
    flagResolutions: [],
    photo:      null,
    photoFront: null,
    photoBack:  null,
    services:   [],
    notes:      '',
    newFlags:   [],
    checklist:  prop.checklist || [],
    checklistDone: {}, // {itemId: {confirmed:true, photo:null}}
    requiredPeriodic: getRequiredPeriodicServices(routeId, propId),
    skippedPeriodic:  {},
    step: openFlags.length > 0 ? 'flags' : (prop.checklist && prop.checklist.length > 0 ? 'checklist' : 'photo')
  };

  renderStopCompletionSheet(_comp);
}

function renderStopCompletionSheet(c) {
  // Store completion state globally FIRST — before any rendering
  window._stopCompletionState = c;

  var ex = document.getElementById('stop-completion-sheet');
  if (ex) ex.remove();

  var sheet = document.createElement('div');
  sheet.id = 'stop-completion-sheet';
  sheet.style.cssText = 'position:fixed;inset:0;z-index:4000;background:var(--bg);overflow-y:auto;-webkit-overflow-scrolling:touch;';

  var stepLabels = {
    flags:     'Review Flags',
    checklist: 'Property Checklist',
    photo:     'Property Photo',
    services:  'Services Done',
    notes:     'Notes & Issues',
    submit:    'Review & Submit'
  };
  var steps = stopCompletionSteps(c);
  var stepIdx  = steps.indexOf(c.step);
  var stepPct  = Math.round(((stepIdx+1)/steps.length)*100);
  var stepLabel = t(stepLabels[c.step] || '');

  var html = '<div style="max-width:480px;margin:0 auto;padding:0 0 80px;">'
    // Header
    + '<div style="background:var(--bg2);border-bottom:1px solid var(--border);padding:16px 16px 12px;position:sticky;top:0;z-index:10;">'
      + '<div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">'
        + '<button onclick="closeStopCompletion()" style="background:var(--bg3);border:1px solid var(--border2);border-radius:8px;padding:6px 12px;color:var(--text);cursor:pointer;font-size:13px;">✕</button>'
        + '<div style="flex:1;">'
          + '<div style="font-size:15px;font-weight:800;">' + (c.prop.name||'') + '</div>'
          + '<div style="font-size:11px;color:var(--text3);">' + (c.prop.address||'') + '</div>'
        + '</div>'
        + '<div style="font-size:11px;color:var(--text3);text-align:right;">' + (stepIdx+1) + ' ' + t('of') + ' ' + steps.length + '</div>'
      + '</div>'
      + '<div style="background:var(--bg4);border-radius:6px;height:4px;overflow:hidden;">'
        + '<div style="height:100%;width:' + stepPct + '%;background:linear-gradient(90deg,var(--green3),var(--lime));transition:width .3s;"></div>'
      + '</div>'
      + '<div style="font-size:12px;font-weight:700;color:var(--green);margin-top:6px;letter-spacing:.5px;">' + stepLabel.toUpperCase() + '</div>'
    + '</div>'
    + '<div style="padding:16px;">';

  // ── STEP: FLAG REVIEW ────────────────────────────────────────────────────
  if (c.step === 'flags') {
    var f = c.flags[c.flagIdx];
    var res = c.flagResolutions.find(function(r){return r.flagId===f.id;}) || {};
    var flagReady = res.resolved === false || (res.resolved === true && flagPhotosReady(f, res));
    html += '<div style="background:rgba(248,113,113,.08);border:1px solid rgba(248,113,113,.3);border-radius:12px;padding:14px;margin-bottom:16px;">'
      + '<div style="font-size:11px;font-weight:700;color:var(--red);letter-spacing:1px;margin-bottom:6px;">⚑ ' + t('OPEN FLAG') + ' ' + (c.flagIdx+1) + ' ' + t('OF') + ' ' + c.flags.length + '</div>'
      + '<div style="font-size:15px;font-weight:700;margin-bottom:4px;">' + tf(f.service||t('General')) + '</div>'
      + '<div style="font-size:13px;color:var(--text2);margin-bottom:8px;">' + tf(f.note||t('No description')) + '</div>'
      + '<div style="font-size:11px;color:var(--text4);">' + t('Reported by') + ' ' + (f.by||'') + ' · ' + (f.date||'') + '</div>'
      + (f.photo && f.photo.startsWith('http') ? '<img src="' + f.photo + '" style="width:100%;border-radius:8px;max-height:160px;object-fit:cover;margin-top:10px;" referrerpolicy="no-referrer"/>' : '')
    + '</div>'

    + '<div style="font-size:13px;font-weight:700;color:var(--text);margin-bottom:10px;">' + t('Was this issue addressed today?') + '</div>'
    + '<div style="display:flex;gap:8px;margin-bottom:14px;">'
      + '<button id="flag-yes-btn" onclick="sca_flagYes()" style="flex:1;padding:12px;border-radius:10px;font-weight:700;font-size:14px;cursor:pointer;border:2px solid ' + (res.resolved===true?'var(--green)':'var(--border2)') + ';background:' + (res.resolved===true?'rgba(74,222,128,.12)':'var(--bg3)') + ';color:' + (res.resolved===true?'var(--green)':'var(--text2)') + ';">✓ ' + t('Yes, Fixed') + '</button>'
      + '<button id="flag-no-btn" onclick="sca_flagNo()" style="flex:1;padding:12px;border-radius:10px;font-weight:700;font-size:14px;cursor:pointer;border:2px solid ' + (res.resolved===false?'var(--yellow)':'var(--border2)') + ';background:' + (res.resolved===false?'rgba(250,204,21,.1)':'var(--bg3)') + ';color:' + (res.resolved===false?'var(--yellow)':'var(--text2)') + ';">⚠ ' + t('Still Open') + '</button>'
    + '</div>'

    + (res.resolved === true ? ''
      + '<div id="flag-resolve-section">'
        + '<div style="font-size:12px;color:var(--text3);margin-bottom:6px;">' + t('Resolution notes (optional)') + '</div>'
        + '<textarea id="flag-resolve-note" class="inp" rows="2" placeholder="' + t('What was done to fix it...') + '" style="margin-bottom:10px;">' + (res.resolveNote||'') + '</textarea>'
        + flagResolveSlotsHtml(f, res)
      + '</div>' : '')

    + '<button id="flag-next-btn" onclick="sca_flagNext()" ' + (flagReady ? '' : 'disabled ') + 'class="btn btn-green" style="width:100%;margin-top:4px;' + (flagReady ? '' : 'opacity:.4;cursor:not-allowed;') + '">'
      + (c.flagIdx < c.flags.length-1 ? t('Next Flag →') : t('Continue →'))
    + '</button>';
  }

  // ── STEP: CHECKLIST ─────────────────────────────────────────────────────
  else if (c.step === 'checklist') {
    var allDone = c.checklist.every(function(item) {
      return c.checklistDone[item.id] && c.checklistDone[item.id].confirmed;
    });

    html += '<div style="font-size:13px;color:var(--text2);margin-bottom:16px;line-height:1.6;">'
      + t('Please confirm the following before starting work on this property.')
    + '</div>';

    c.checklist.forEach(function(item) {
      var done   = c.checklistDone[item.id] || {};
      var isDone = done.confirmed;
      html += '<div style="background:' + (isDone?'rgba(63,185,80,.06)':'var(--bg3)') + ';border:1px solid ' + (isDone?'rgba(63,185,80,.25)':'var(--border2)') + ';border-radius:12px;padding:14px;margin-bottom:10px;">'
        + '<div style="font-size:14px;font-weight:600;color:var(--text);margin-bottom:10px;line-height:1.5;">' + tf(item.text) + '</div>'
        + (item.requiresPhoto
          ? '<div>'
              + (done.photo
                ? '<img src="' + done.photo + '" style="width:100%;border-radius:8px;max-height:160px;object-fit:cover;margin-bottom:8px;"/>'
                : '')
              + '<label style="display:flex;align-items:center;gap:10px;background:var(--bg2);border:1px dashed var(--border2);border-radius:8px;padding:8px 12px;cursor:pointer;margin-bottom:8px;">'
                + '<span style="font-size:18px;">' + (done.photo?'✅':'📷') + '</span>'
                + '<span style="font-size:12px;color:var(--text3);">' + (done.photo?t('Photo taken — tap to retake'):t('Take photo to confirm')) + '</span>'
                + '<input type="file" accept="image/*" capture="environment" data-item-id="' + item.id + '" class="cli-photo-inp" style="display:none;"/>'
              + '</label>'
            + '</div>'
          : '')
        + '<button data-item-id="' + item.id + '" onclick="sca_confirmChecklist(this.dataset.itemId)" '
          + 'style="width:100%;padding:11px;border-radius:10px;font-weight:700;font-size:13px;cursor:pointer;'
          + 'background:' + (isDone?'rgba(63,185,80,.15)':'var(--bg4)') + ';'
          + 'border:2px solid ' + (isDone?'var(--green)':'var(--border2)') + ';'
          + 'color:' + (isDone?'var(--green)':'var(--text2)') + ';">'
          + (isDone ? t('✓ Confirmed') : ((item.requiresPhoto && state.role !== 'manager') ? t('Confirm with photo above') : t('Tap to confirm')))
        + '</button>'
      + '</div>';
    });

    html += '<button onclick="sca_nextStep()" ' + (!allDone?'disabled style="opacity:.4;cursor:not-allowed;"':'') + ' class="btn btn-green" style="width:100%;margin-top:4px;">' + t('Continue →') + '</button>';
  }
  else if (c.step === 'photo') {
    var photoRequired = state.role !== 'manager'; // photo requirement only applies to crew
    var twoYard = typeof StopYardPhotos !== 'undefined' && StopYardPhotos.isResidentialStop(c.prop);
    var photosReady = typeof StopYardPhotos !== 'undefined'
      ? StopYardPhotos.completionPhotosReady(c, state.role)
      : (!photoRequired || !!c.photo);
    if (twoYard) {
      var yardLang = (state.role !== 'manager' && typeof getCrewLang === 'function' && getCrewLang() === 'es') ? 'es' : 'en';
      html += '<div style="font-size:13px;color:var(--text2);margin-bottom:16px;line-height:1.6;">'
        + (photoRequired
          ? t('Take 2 photos: one of the front yard and one of the backyard. Both are required to complete the job.')
          : t('Take 2 photos: one of the front yard and one of the backyard.') + ' (Optional for managers)')
        + '</div>';
      StopYardPhotos.SLOTS.forEach(function(slot) {
        var shot = slot.key === 'front' ? c.photoFront : c.photoBack;
        var label = StopYardPhotos.slotLabel(slot, yardLang);
        html += '<div style="font-size:13px;font-weight:800;margin:0 0 8px;">' + label + '</div>'
          + '<label class="sca-yard-photo-zone" data-slot="' + slot.key + '" style="display:flex;flex-direction:column;align-items:center;justify-content:center;background:var(--bg3);border:2px dashed var(--border2);border-radius:14px;padding:22px 16px;cursor:pointer;margin-bottom:10px;text-align:center;">'
            + '<div style="font-size:36px;margin-bottom:8px;">' + (shot ? '✅' : '📷') + '</div>'
            + '<div style="font-size:14px;font-weight:700;color:' + (shot ? 'var(--green)' : 'var(--text2)') + ';">' + (shot ? t('Photo taken! Tap to retake') : t('Tap to take this photo')) + '</div>'
            + '<input type="file" class="sca-yard-photo-input" data-slot="' + slot.key + '" accept="image/*" capture="environment" style="display:none;"/>'
          + '</label>'
          + (shot ? '<img src="' + shot + '" style="width:100%;border-radius:10px;max-height:180px;object-fit:cover;margin-bottom:14px;"/>' : '');
      });
      if (photoRequired && !photosReady) {
        html += '<div id="sca-yard-photo-required" style="font-size:13px;font-weight:700;color:var(--red);margin-bottom:12px;">'
          + t('Add the front yard photo and the backyard photo to complete.') + '</div>';
      }
      html += '<button onclick="sca_nextStep()" ' + (!photosReady ? 'disabled style="opacity:.4;cursor:not-allowed;"' : '') + ' class="btn btn-green" style="width:100%;">' + t('Continue →') + '</button>';
    } else {
      html += '<div style="font-size:13px;color:var(--text2);margin-bottom:16px;line-height:1.6;">' + (photoRequired ? t('Take a photo of the property before starting work. This is required to complete the job.') : t('Take a photo of the property before starting work.') + ' (Optional for managers)') + '</div>'
        + '<label id="sca-photo-zone" style="display:flex;flex-direction:column;align-items:center;justify-content:center;background:var(--bg3);border:2px dashed var(--border2);border-radius:14px;padding:32px 20px;cursor:pointer;margin-bottom:16px;text-align:center;">'
          + '<div id="sca-photo-icon" style="font-size:48px;margin-bottom:10px;">' + (c.photo?'✅':'📷') + '</div>'
          + '<div id="sca-photo-label" style="font-size:14px;font-weight:700;color:' + (c.photo?'var(--green)':'var(--text2)') + ';">' + (c.photo?t('Photo taken! Tap to retake'):t('Tap to take property photo')) + '</div>'
          + '<input type="file" id="sca-photo-input" accept="image/*" capture="environment" style="display:none;"/>'
        + '</label>'
        + (c.photo ? '<img src="' + c.photo + '" style="width:100%;border-radius:10px;max-height:220px;object-fit:cover;margin-bottom:16px;"/>' : '')
        + '<button onclick="sca_nextStep()" ' + (!c.photo && photoRequired?'disabled style="opacity:.4;cursor:not-allowed;"':'') + ' class="btn btn-green" style="width:100%;">' + t('Continue →') + '</button>';
    }
  }

  // ── STEP: SERVICES ──────────────────────────────────────────────────────
  else if (c.step === 'services') {
    var propServices = c.prop.services || [];

    // Periodic services due this visit but not yet selected or skipped
    var pendingPeriodic = (c.requiredPeriodic||[]).filter(function(svc) {
      return !c.services.includes(svc) && !c.skippedPeriodic[svc];
    });
    var skippedKeys = Object.keys(c.skippedPeriodic||{});

    // Warning banner if periodic services are still pending
    if (pendingPeriodic.length > 0) {
      html += '<div style="background:rgba(250,204,21,.1);border:1px solid rgba(250,204,21,.4);border-radius:12px;padding:12px 14px;margin-bottom:14px;">'
        + '<div style="font-size:12px;font-weight:700;color:var(--yellow);margin-bottom:4px;">⚠ ' + t('LAST VISIT THIS MONTH') + '</div>'
        + '<div style="font-size:12px;color:var(--text2);line-height:1.5;">' + (getCrewLang()==='es'
            ? 'El siguiente servicio no se ha realizado este mes. Selecciónalo abajo o toca Omitir para confirmar.'
            : 'The following service' + (pendingPeriodic.length>1?'s have':'has') + ' not been done this month. Select ' + (pendingPeriodic.length>1?'them':'it') + ' below or tap Skip to acknowledge.') + '</div>'
        + '<div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px;">'
        + pendingPeriodic.map(function(svc) {
            return '<span style="background:rgba(250,204,21,.15);border:1px solid rgba(250,204,21,.4);border-radius:20px;padding:3px 10px;font-size:12px;font-weight:700;color:var(--yellow);">⚠ ' + svc + '</span>';
          }).join('')
        + '</div>'
      + '</div>';
    }

    html += '<div style="font-size:13px;color:var(--text2);margin-bottom:14px;">' + t('Select all services performed today. At least one is required.') + '</div>';

    if (propServices.length) {
      html += '<div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:8px;">' + t('ASSIGNED SERVICES') + '</div>';
      propServices.forEach(function(svc) {
        var checked = c.services.includes(svc);
        var isPeriodic = (c.requiredPeriodic||[]).includes(svc);
        var isSkipped  = c.skippedPeriodic && c.skippedPeriodic[svc];
        var borderColor = checked ? 'var(--green)' : (isPeriodic && !isSkipped ? 'rgba(250,204,21,.5)' : 'var(--border2)');
        var bgColor     = checked ? 'rgba(74,222,128,.08)' : (isPeriodic && !isSkipped ? 'rgba(250,204,21,.05)' : 'var(--bg3)');
        html += '<div onclick="sca_toggleService(\'' + svc.replace(/'/g,"\\'") + '\')" class="sca-service-row' + (checked?' selected':'') + '" style="border-color:' + (checked?'var(--green)':(isPeriodic&&!isSkipped?'rgba(250,204,21,.5)':'var(--border2)')) + ';background:' + (checked?'rgba(63,185,80,.08)':(isPeriodic&&!isSkipped?'rgba(250,204,21,.05)':'var(--bg3)')) + ';">'
          + '<div style="width:24px;height:24px;border-radius:7px;border:2px solid ' + (checked?'var(--green)':'var(--border2)') + ';background:' + (checked?'var(--green3)':'transparent') + ';display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:14px;color:#fff;font-weight:800;">' + (checked?'✓':'') + '</div>'
          + '<div style="flex:1;">'
            + '<div style="font-size:15px;font-weight:600;color:var(--text);">' + svc + '</div>'
            + (isPeriodic && !checked && !isSkipped ? '<div style="font-size:11px;color:var(--yellow);margin-top:2px;">⚠ ' + t('Due this month') + '</div>' : '')
            + (isSkipped ? '<div style="font-size:11px;color:var(--text4);margin-top:2px;">' + t('Skipped —') + ' ' + isSkipped + '</div>' : '')
          + '</div>'
          + (isPeriodic && !checked && !isSkipped
            ? '<button onclick="event.stopPropagation();sca_showSkipReason(\'' + svc.replace(/'/g,"\\'") + '\')" class="sca-skip-btn" style="background:var(--bg4);border:1px solid var(--border2);color:var(--text3);cursor:pointer;">' + t('Skip →') + '</button>'
            : (isSkipped ? '<button onclick="event.stopPropagation();sca_unskipService(\'' + svc.replace(/'/g,"\\'") + '\')" class="sca-skip-btn" style="background:transparent;border:1px solid var(--border2);color:var(--text4);cursor:pointer;">' + t('Undo') + '</button>' : ''))
        + '</div>';
      });
    }

    // Other / additional
    html += '<div style="margin-top:12px;">'
      + '<div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:8px;">' + t('OTHER / ADDITIONAL') + '</div>'
      + '<div style="display:flex;gap:8px;">'
        + '<input type="text" id="sca-other-svc" placeholder="' + t('e.g. Fixed irrigation head...') + '" class="inp" style="flex:1;"/>'
        + '<button onclick="sca_addOtherService()" style="padding:10px 14px;background:var(--bg3);border:1px solid var(--border2);border-radius:10px;color:var(--text2);cursor:pointer;font-weight:700;">' + t('+ Add') + '</button>'
      + '</div>'
      + (c.services.filter(function(sv){return !(c.prop.services||[]).includes(sv);}).length
        ? '<div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px;">'
          + c.services.filter(function(sv){return !(c.prop.services||[]).includes(sv);}).map(function(sv){
              return '<div style="display:flex;align-items:center;gap:6px;background:rgba(96,165,250,.12);border:1px solid rgba(96,165,250,.3);border-radius:20px;padding:4px 10px;font-size:12px;font-weight:700;color:var(--blue);">'
                + sv + '<span onclick="sca_removeService(\'' + sv.replace(/'/g,"\\'") + '\')" style="cursor:pointer;opacity:.7;">✕</span>'
              + '</div>';
            }).join('') + '</div>'
        : '')
    + '</div>';

    // Skip reason modal (inline)
    if (c._showSkipFor) {
      html += '<div class="custom-sheet-backdrop" style="position:fixed;inset:0;z-index:5000;background:rgba(0,0,0,.7);display:flex;align-items:flex-end;justify-content:center;">'
        + '<div class="custom-sheet" style="width:100%;max-width:480px;margin:0 auto;background:var(--bg2);border-radius:20px 20px 0 0;padding:20px 16px;">'
          + '<div style="font-size:14px;font-weight:800;margin-bottom:6px;">' + t('Skip') + ' "' + c._showSkipFor + '"?</div>'
          + '<div style="font-size:12px;color:var(--text3);margin-bottom:12px;">' + t('This service hasn\'t been done this month. Please provide a reason for skipping.') + '</div>'
          + '<textarea id="skip-reason-input" class="inp" rows="2" placeholder="' + t('Reason (e.g. Not needed, will do next visit...)') + '"></textarea>'
          + '<div style="display:flex;gap:8px;margin-top:10px;">'
            + '<button onclick="sca_confirmSkip()" class="btn btn-green" style="flex:1;">' + t('Confirm Skip') + '</button>'
            + '<button onclick="sca_cancelSkip()" style="flex:1;padding:12px;background:var(--bg3);border:1px solid var(--border2);border-radius:10px;color:var(--text2);cursor:pointer;font-weight:700;">' + t('Cancel') + '</button>'
          + '</div>'
        + '</div>'
      + '</div>';
    }

    // Continue disabled if: no services selected AND there are pending periodic services with no skip acknowledgment
    var canContinue = c.services.length > 0 && pendingPeriodic.length === 0;
    html += '<button onclick="sca_nextStep()" ' + (!canContinue?'disabled style="opacity:.4;cursor:not-allowed;"':'') + ' class="btn btn-green" style="width:100%;margin-top:16px;">' + t('Continue →') + '</button>';
  }

  // ── STEP: NOTES & NEW FLAGS ──────────────────────────────────────────────
  else if (c.step === 'notes') {
    html += '<div style="margin-bottom:16px;">'
      + '<div style="font-size:12px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:8px;">' + t('COMPLETION NOTES') + '</div>'
      + '<textarea id="sca-notes" class="inp" rows="3" placeholder="' + t('Any observations about the property today...') + '">' + (c.notes||'') + '</textarea>'
    + '</div>';

    // Existing new flags added this session
    if (c.newFlags.length) {
      html += '<div style="margin-bottom:14px;">'
        + '<div style="font-size:12px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:8px;">' + t('FLAGS CREATED') + '</div>';
      c.newFlags.forEach(function(nf, i) {
        html += '<div style="display:flex;align-items:center;justify-content:space-between;background:rgba(248,113,113,.08);border:1px solid rgba(248,113,113,.25);border-radius:10px;padding:10px 14px;margin-bottom:8px;">'
          + '<div><div style="font-size:13px;font-weight:700;">⚑ ' + t(nf.service) + '</div>'
          + '<div style="font-size:11px;color:var(--text3);">' + nf.note + '</div></div>'
          + '<button onclick="sca_removeNewFlag(' + i + ')" style="background:transparent;border:none;color:var(--text4);cursor:pointer;font-size:16px;">✕</button>'
        + '</div>';
      });
      html += '</div>';
    }

    // Add new flag section
    html += '<div id="sca-flag-section" style="background:var(--bg3);border-radius:12px;padding:14px;margin-bottom:16px;border:1px solid var(--border);">'
      + '<div style="font-size:12px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:10px;">🚩 ' + t('REPORT AN ISSUE') + '</div>'
      + '<select class="inp" id="sca-flag-svc" style="margin-bottom:8px;">' + flagServiceOptions() + '</select>'
      + '<textarea id="sca-flag-note" class="inp" rows="2" placeholder="' + t('Describe the issue...') + '" style="margin-bottom:8px;"></textarea>'
      + '<label id="sca-flag-photo-zone" style="display:flex;align-items:center;gap:10px;background:var(--bg2);border:1px dashed var(--border2);border-radius:8px;padding:8px 12px;cursor:pointer;margin-bottom:8px;">'
        + '<span id="sca-flag-photo-icon" style="font-size:18px;">📷</span>'
        + '<span id="sca-flag-photo-label" style="font-size:12px;color:var(--text3);">' + t('Add photo — camera or library') + '</span>'
        + '<input type="file" id="sca-flag-photo-input" accept="image/*" style="display:none;"/>'
      + '</label>'
      + '<img id="sca-flag-preview" style="display:none;width:100%;border-radius:8px;max-height:120px;object-fit:cover;margin-bottom:8px;"/>'
      + '<button onclick="sca_addFlag()" class="btn" style="width:100%;background:rgba(248,113,113,.12);border:1px solid rgba(248,113,113,.3);color:var(--red);">' + t('+ Add Flag') + '</button>'
    + '</div>'
    + '<button onclick="sca_nextStep()" class="btn btn-green" style="width:100%;">' + t('Continue →') + '</button>';
  }

  // ── STEP: SUBMIT ────────────────────────────────────────────────────────
  else if (c.step === 'submit') {
    html += '<div style="font-size:13px;color:var(--text2);margin-bottom:16px;">' + t('Review and confirm everything looks correct before submitting.') + '</div>';

    // Photo preview
    if (typeof StopYardPhotos !== 'undefined' && StopYardPhotos.isResidentialStop(c.prop) && (c.photoFront || c.photoBack)) {
      var previewLang = (state.role !== 'manager' && typeof getCrewLang === 'function' && getCrewLang() === 'es') ? 'es' : 'en';
      if (c.photoFront) {
        html += '<div style="font-size:11px;font-weight:700;color:var(--text3);margin-bottom:4px;">' + StopYardPhotos.slotLabel(StopYardPhotos.SLOTS[0], previewLang) + '</div>'
          + '<img src="' + c.photoFront + '" style="width:100%;border-radius:12px;max-height:180px;object-fit:cover;margin-bottom:10px;"/>';
      }
      if (c.photoBack) {
        html += '<div style="font-size:11px;font-weight:700;color:var(--text3);margin-bottom:4px;">' + StopYardPhotos.slotLabel(StopYardPhotos.SLOTS[1], previewLang) + '</div>'
          + '<img src="' + c.photoBack + '" style="width:100%;border-radius:12px;max-height:180px;object-fit:cover;margin-bottom:14px;"/>';
      }
    } else if (c.photo) {
      html += '<img src="' + c.photo + '" style="width:100%;border-radius:12px;max-height:180px;object-fit:cover;margin-bottom:14px;"/>';
    }

    // Checklist confirmations
    if (c.checklist && c.checklist.length) {
      html += '<div style="background:var(--bg3);border-radius:10px;padding:12px 14px;margin-bottom:10px;">'
        + '<div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:6px;">' + t('CHECKLIST') + '</div>'
        + c.checklist.map(function(item){
            var done = c.checklistDone[item.id];
            return '<div style="font-size:12px;color:' + (done&&done.confirmed?'var(--green)':'var(--red)') + ';margin-bottom:3px;">'
              + (done&&done.confirmed?'✓ ':'✕ ') + tf(item.text)
            + '</div>';
          }).join('')
      + '</div>';
    }

    // Services summary
    html += '<div style="background:var(--bg3);border-radius:10px;padding:12px 14px;margin-bottom:10px;">'
      + '<div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:6px;">' + t('SERVICES PERFORMED') + '</div>'
      + c.services.map(function(sv) { return '<div style="font-size:13px;color:var(--green);margin-bottom:3px;">✓ ' + sv + '</div>'; }).join('')
    + '</div>';

    // Skipped periodic services
    var skippedKeys2 = Object.keys(c.skippedPeriodic||{});
    if (skippedKeys2.length) {
      html += '<div style="background:rgba(250,204,21,.08);border:1px solid rgba(250,204,21,.25);border-radius:10px;padding:12px 14px;margin-bottom:10px;">'
        + '<div style="font-size:11px;font-weight:700;color:var(--yellow);letter-spacing:1px;margin-bottom:6px;">' + t('SKIPPED THIS VISIT') + '</div>'
        + skippedKeys2.map(function(svc){
            return '<div style="font-size:12px;color:var(--text2);margin-bottom:3px;">⚠ ' + svc + ' — <span style="color:var(--text3);">' + tf(c.skippedPeriodic[svc]) + '</span></div>';
          }).join('')
      + '</div>';
    }

    // Notes
    if (c.notes) {
      html += '<div style="background:var(--bg3);border-radius:10px;padding:12px 14px;margin-bottom:10px;">'
        + '<div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:6px;">' + t('NOTES') + '</div>'
        + '<div style="font-size:13px;color:var(--text2);">' + tf(c.notes) + '</div>'
      + '</div>';
    }

    // Flags resolved
    var resolved = c.flagResolutions.filter(function(fr){return fr.resolved;});
    var stillOpen = c.flagResolutions.filter(function(fr){return !fr.resolved;});
    if (resolved.length || stillOpen.length) {
      html += '<div style="background:var(--bg3);border-radius:10px;padding:12px 14px;margin-bottom:10px;">'
        + '<div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:6px;">' + t('FLAGS REVIEWED') + '</div>'
        + resolved.map(function(fr){
            var f=c.flags.find(function(x){return x.id===fr.flagId;});
            return '<div style="font-size:12px;color:var(--green);margin-bottom:3px;">✓ ' + t('Resolved:') + ' '+(f?t(f.service):'flag')+'</div>';
          }).join('')
        + stillOpen.map(function(fr){
            var f=c.flags.find(function(x){return x.id===fr.flagId;});
            return '<div style="font-size:12px;color:var(--yellow);margin-bottom:3px;">⚠ ' + t('Still open:') + ' '+(f?t(f.service):'flag')+'</div>';
          }).join('')
      + '</div>';
    }

    // New flags
    if (c.newFlags.length) {
      html += '<div style="background:rgba(248,113,113,.08);border:1px solid rgba(248,113,113,.25);border-radius:10px;padding:12px 14px;margin-bottom:10px;">'
        + '<div style="font-size:11px;font-weight:700;color:var(--red);letter-spacing:1px;margin-bottom:6px;">' + t('NEW FLAGS TO CREATE') + '</div>'
        + c.newFlags.map(function(nf){return '<div style="font-size:12px;color:var(--text2);margin-bottom:3px;">⚑ '+t(nf.service)+'</div>';}).join('')
      + '</div>';
    }

    html += '<button id="sca-submit-btn" onclick="sca_submit()" class="btn btn-green" style="width:100%;font-size:15px;padding:16px;margin-top:4px;">' + t('✓ Complete Job') + '</button>'
      + '<button onclick="sca_goBack()" style="width:100%;margin-top:8px;padding:12px;background:transparent;border:none;color:var(--text3);cursor:pointer;font-size:13px;">' + t('← Back') + '</button>';
  }

  html += '</div></div>';
  sheet.innerHTML = html;
  document.body.appendChild(sheet);
  setTimeout(function() { patchFirebaseImages(sheet); }, 150);

  // Wire checklist photo inputs
  if (c.step === 'checklist') {
    document.querySelectorAll('.cli-photo-inp').forEach(function(inp) {
      inp.addEventListener('change', function() {
        var itemId = inp.dataset.itemId;
        var file = this.files[0]; if (!file) return;
        readFileAsDataUrl(file, function(dataUrl) {
          if (!dataUrl) return;
          compressPhoto(dataUrl, 1000, 0.88, function(compressed) {
            var c = _getComp(); if (!c) return;
            if (!c.checklistDone[itemId]) c.checklistDone[itemId] = {};
            c.checklistDone[itemId].photo = compressed;
            renderStopCompletionSheet(c);
          });
        });
      });
    });
  }

  // Wire photo inputs after render
  if (c.step === 'photo') {
    var inp = document.getElementById('sca-photo-input');
    if (inp) inp.addEventListener('change', function() {
      var file = this.files[0]; if (!file) return;
      readFileAsDataUrl(file, function(dataUrl) {
        if (!dataUrl) return;
        compressPhoto(dataUrl, 1200, 0.90, function(compressed) {
          c.photo = compressed;
          renderStopCompletionSheet(c);
        });
      });
    });
    document.querySelectorAll('.sca-yard-photo-input').forEach(function(yardInp) {
      yardInp.addEventListener('change', function() {
        var file = this.files[0]; if (!file) return;
        var slot = yardInp.dataset.slot === 'back' ? 'back' : 'front';
        readFileAsDataUrl(file, function(dataUrl) {
          if (!dataUrl) return;
          compressPhoto(dataUrl, 1200, 0.90, function(compressed) {
            var live = _getComp(); if (!live) return;
            if (slot === 'back') live.photoBack = compressed;
            else live.photoFront = compressed;
            live.photo = live.photoFront || live.photo;
            renderStopCompletionSheet(live);
          });
        });
      });
    });
  }

  if (c.step === 'flags') {
    document.querySelectorAll('.flag-resolve-photo-input').forEach(function(inp) {
      inp.addEventListener('change', function() {
        var file = this.files[0]; if (!file) return;
        var slot = Number(inp.dataset.slot);
        if (!(slot >= 0)) slot = 0;
        readFileAsDataUrl(file, function(dataUrl) {
          if (!dataUrl) return;
          compressPhoto(dataUrl, 1000, 0.88, function(compressed) {
            var f = c.flags[c.flagIdx];
            var res = c.flagResolutions.find(function(r){return r.flagId===f.id;});
            if (!res) return;
            if (!Array.isArray(res.resolvePhotos)) res.resolvePhotos = resolutionPhotos(res);
            res.resolvePhotos[slot] = compressed;
            res.resolvePhoto = res.resolvePhotos[0] || null;
            renderStopCompletionSheet(c);
          });
        });
      });
    });
  }

  if (c.step === 'notes') {
    var flagPhotoInp2 = document.getElementById('sca-flag-photo-input');
    if (flagPhotoInp2) flagPhotoInp2.addEventListener('change', function() {
      var file = this.files[0]; if (!file) return;
      readFileAsDataUrl(file, function(dataUrl) {
        if (!dataUrl) return;
        compressPhoto(dataUrl, 1000, 0.88, function(compressed) {
          window._scaFlagPhoto = compressed;
          var icon  = document.getElementById('sca-flag-photo-icon');
          var label = document.getElementById('sca-flag-photo-label');
          var prev  = document.getElementById('sca-flag-preview');
          if (icon)  icon.textContent  = '✅';
          if (label) label.textContent = 'Photo taken ✓';
          if (prev)  { prev.src = compressed; prev.style.display = 'block'; }
        });
      });
    });
  }
}

function closeStopCompletion() {
  var sheet = document.getElementById('stop-completion-sheet');
  if (sheet) sheet.remove();
  window._stopCompletionState = null;
  window._scaFlagPhoto = null;
}

function _getComp() {
  return window._stopCompletionState || null;
}

window.sca_confirmChecklist = function(itemId) {
  var c = _getComp(); if (!c) return;
  var item = c.checklist.find(function(i){return i.id===itemId;});
  if (!item) return;
  // Photo requirement only applies to crew — a manager completing a job
  // themselves (filling in, fixing a mistake, closing something out
  // administratively) shouldn't be blocked by it.
  if (state.role !== 'manager' && item.requiresPhoto && !(c.checklistDone[itemId] && c.checklistDone[itemId].photo)) {
    toast('Please take a photo first'); return;
  }
  if (!c.checklistDone[itemId]) c.checklistDone[itemId] = {};
  c.checklistDone[itemId].confirmed = true;
  renderStopCompletionSheet(c);
};

// Flag review handlers
window.sca_flagYes = function() {
  var c = _getComp(); if (!c) return;
  var f = c.flags[c.flagIdx];
  var existing = c.flagResolutions.find(function(r){return r.flagId===f.id;});
  if (existing) { existing.resolved = true; if (!Array.isArray(existing.resolvePhotos)) existing.resolvePhotos = resolutionPhotos(existing); }
  else { c.flagResolutions.push({flagId:f.id, resolved:true, resolveNote:'', resolvePhoto:null, resolvePhotos:[]}); }
  renderStopCompletionSheet(c);
};

window.sca_flagNo = function() {
  var c = _getComp(); if (!c) return;
  var f = c.flags[c.flagIdx];
  var existing = c.flagResolutions.find(function(r){return r.flagId===f.id;});
  if (existing) { existing.resolved = false; }
  else { c.flagResolutions.push({flagId:f.id, resolved:false, resolveNote:'', resolvePhoto:null}); }
  renderStopCompletionSheet(c);
};

window.sca_flagNext = function() {
  var c = _getComp(); if (!c) return;
  // Save resolve note if resolving
  var f = c.flags[c.flagIdx];
  var res = c.flagResolutions.find(function(r){return r.flagId===f.id;});
  if (res && res.resolved) {
    var noteEl = document.getElementById('flag-resolve-note');
    if (noteEl) res.resolveNote = noteEl.value.trim();
    if (!flagPhotosReady(f, res)) { toast(t('Take a photo to close this flag')); return; }
  }
  if (c.flagIdx < c.flags.length - 1) {
    c.flagIdx++;
    renderStopCompletionSheet(c);
  } else {
    var steps = stopCompletionSteps(c);
    var idx = steps.indexOf(c.step);
    c.step = (idx >= 0 && idx < steps.length - 1) ? steps[idx + 1] : 'photo';
    renderStopCompletionSheet(c);
  }
};

// Photo step
window.sca_nextStep = function() {
  var c = _getComp(); if (!c) return;
  if (c.step === 'notes') {
    var notesEl = document.getElementById('sca-notes');
    if (notesEl) c.notes = notesEl.value.trim();
  }
  if (c.step === 'photo' && typeof StopYardPhotos !== 'undefined' && !StopYardPhotos.completionPhotosReady(c, state.role)) {
    toast(StopYardPhotos.needsTwoYardPhotos(c.prop, state.role)
      ? t('Add the front yard photo and the backyard photo to complete.')
      : t('Take a photo of the property before starting work. This is required to complete the job.'));
    return;
  }
  var steps = stopCompletionSteps(c);
  var idx = steps.indexOf(c.step);
  if (idx < steps.length - 1) { c.step = steps[idx + 1]; renderStopCompletionSheet(c); }
};

window.sca_goBack = function() {
  var c = _getComp(); if (!c) return;
  var steps = stopCompletionSteps(c);
  var idx = steps.indexOf(c.step);
  if (idx > 0) { c.step = steps[idx-1]; renderStopCompletionSheet(c); }
};

// Services step
window.sca_toggleService = function(svc) {
  var c = _getComp(); if (!c) return;
  var idx = c.services.indexOf(svc);
  if (idx > -1) { c.services.splice(idx, 1); }
  else { c.services.push(svc); }
  renderStopCompletionSheet(c);
};

window.sca_addOtherService = function() {
  var c = _getComp(); if (!c) return;
  var inp = document.getElementById('sca-other-svc');
  if (!inp || !inp.value.trim()) { toast('Enter a service name'); return; }
  var val = inp.value.trim();
  if (!c.services.includes(val)) c.services.push(val);
  inp.value = '';
  renderStopCompletionSheet(c);
};

window.sca_removeService = function(svc) {
  var c = _getComp(); if (!c) return;
  c.services = c.services.filter(function(s){return s!==svc;});
  renderStopCompletionSheet(c);
};

window.sca_showSkipReason = function(svc) {
  var c = _getComp(); if (!c) return;
  c._showSkipFor = svc;
  renderStopCompletionSheet(c);
};

window.sca_cancelSkip = function() {
  var c = _getComp(); if (!c) return;
  c._showSkipFor = null;
  renderStopCompletionSheet(c);
};

window.sca_confirmSkip = function() {
  var c = _getComp(); if (!c) return;
  var svc    = c._showSkipFor;
  var reason = (document.getElementById('skip-reason-input')?.value||'').trim() || 'Not needed this visit';
  if (!c.skippedPeriodic) c.skippedPeriodic = {};
  c.skippedPeriodic[svc] = reason;
  c._showSkipFor = null;
  renderStopCompletionSheet(c);
};

window.sca_unskipService = function(svc) {
  var c = _getComp(); if (!c) return;
  if (c.skippedPeriodic) delete c.skippedPeriodic[svc];
  renderStopCompletionSheet(c);
};

// New flag handlers
window.sca_addFlag = function() {
  var c = _getComp(); if (!c) return;
  var svcEl  = document.getElementById('sca-flag-svc');
  var noteEl = document.getElementById('sca-flag-note');
  if (!svcEl || !svcEl.value) { toast('Pick an issue type'); return; }
  c.newFlags.push({
    service: svcEl.value,
    note:    noteEl ? noteEl.value.trim() : '',
    photo:   window._scaFlagPhoto || null
  });
  window._scaFlagPhoto = null;
  renderStopCompletionSheet(c);
};

window.sca_removeNewFlag = function(idx) {
  var c = _getComp(); if (!c) return;
  c.newFlags.splice(idx, 1);
  renderStopCompletionSheet(c);
};

// ── Final Submit ─────────────────────────────────────────────────────────
function uploadStopPhotoWithTimeout(dataUrl, path) {
  if (!dataUrl) return Promise.resolve('');
  return Promise.race([
    new Promise(function(resolve) {
      uploadPhotoToStorage(dataUrl, path, resolve, function(){ resolve(''); });
    }),
    new Promise(function(resolve) { setTimeout(function(){ resolve(''); }, 15000); })
  ]).catch(function() { return ''; });
}

window.sca_submit = async function() {
  var c = _getComp();
  if (!c) { toast('Error: lost completion state — please try again'); return; }
  if (typeof StopYardPhotos !== 'undefined' && !StopYardPhotos.completionPhotosReady(c, state.role)) {
    toast(StopYardPhotos.needsTwoYardPhotos(c.prop, state.role)
      ? t('Add the front yard photo and the backyard photo to complete.')
      : t('Take a photo of the property before starting work. This is required to complete the job.'));
    return;
  }
  var btn = document.getElementById('sca-submit-btn');
  if (btn) { btn.disabled = true; btn.textContent = t('Saving...'); }

  var crew = c.crew;
  var crewName = crew ? crew.name : 'Crew';
  var today = new Date().toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
  var now   = new Date().toLocaleString('en-US');
  var twoYard = typeof StopYardPhotos !== 'undefined' && StopYardPhotos.isResidentialStop(c.prop);
  var stamp = Date.now();

  // 1. Upload property photo(s) to Firebase Storage (with 15s timeout)
  var photoUrl = '';
  var photoFrontUrl = '';
  var photoBackUrl = '';
  if (twoYard) {
    photoFrontUrl = await uploadStopPhotoWithTimeout(c.photoFront, 'photos/stops/' + c.propId + '_front_' + stamp + '.jpg');
    photoBackUrl = await uploadStopPhotoWithTimeout(c.photoBack, 'photos/stops/' + c.propId + '_back_' + stamp + '.jpg');
    photoUrl = photoFrontUrl;
  } else if (c.photo) {
    photoUrl = await uploadStopPhotoWithTimeout(c.photo, 'photos/stops/' + c.propId + '_' + stamp + '.jpg');
  }

  // 2. Build service log entry for the property
  var logEntry = {
    id:              uid(),
    date:            today,
    timestamp:       now,
    crewId:          crew ? crew.id : '',
    crewName:        crewName,
    routeId:         c.routeId,
    services:        c.services,
    skippedServices: c.skippedPeriodic || {},
    notes:           c.notes,
    photo:           photoUrl || '', // never a data: URL in Firestore; the queued upload fills it in
    photoFront:      twoYard ? (photoFrontUrl || '') : '',
    photoBack:       twoYard ? (photoBackUrl || '') : '',
    flags:           c.newFlags.map(function(nf){return nf.service;}),
    checklist:       Object.keys(c.checklistDone||{}).map(function(id){
      var item = (c.checklist||[]).find(function(i){return i.id===id;});
      return { id:id, text:item?item.text:'', confirmed:true };
    })
  };

  // 3. Update property record
  var prop = c.prop;
  if (!prop.serviceLog) prop.serviceLog = [];
  prop.serviceLog.push(logEntry);
  prop.lastServiceDate  = today;
  prop.lastServiceBy    = crewName;
  // Pattern (1st & 3rd Monday) or the flat interval — same helper as the property screen.
  if (typeof applyNextServiceDate === 'function') applyNextServiceDate(prop);
  saveAndSync('properties', prop);

  // 4. Mark route stop complete. Dated routes store it on the route.
  // Undated repeating routes store it on the route too (completedWeekKey =
  // this ISO week) so the office sees it, and on the week instance.
  var r = (state.routes||[]).find(function(x){return x.id===c.routeId;});
  var s = null;
  var doneAt = new Date().toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
  var doneISO = new Date().toISOString();
  function _markStop(target, weekKey) {
    if (!target) return;
    target.completed = true;
    target.completedAt = doneAt;
    target.completedAtISO = doneISO;
    target.completedBy = crewName;
    target.completedServices = c.services;
    target.completedNotes = c.notes;
    target.completedPhoto = photoUrl || (twoYard ? (c.photoFront || '') : (c.photo || ''));
    target.completedPhotoFront = twoYard ? (photoFrontUrl || c.photoFront || '') : '';
    target.completedPhotoBack = twoYard ? (photoBackUrl || c.photoBack || '') : '';
    if (weekKey) target.completedWeekKey = weekKey;
  }
  if (r) {
    if (r.date) {
      s = (r.stops||[]).find(function(x){return x.propId===c.propId;});
      _markStop(s, '');
      if (s) saveAndSync('routes', r);
    } else {
      var weekInst = getOrCreateWeekInstance(r, new Date());
      s = weekInst ? (weekInst.stops||[]).find(function(x){return x.propId===c.propId;}) : null;
      if (!s && weekInst) {
        s = { propId: c.propId, completed: false, completedServices: [], photos: [], notes: '' };
        weekInst.stops.push(s);
      }
      var weekKey = getWeekKey(r.id, new Date());
      _markStop(s, weekKey);
      var template = (r.stops||[]).find(function(x){return x.propId===c.propId;});
      _markStop(template, weekKey);
      if (template) saveAndSync('routes', r);
      if (weekInst) persistWeekInstance(weekInst);
    }
  }
  // Photo didn't upload in time — keep it and keep retrying instead of losing it
  var pendingWeek = (r && !r.date && typeof getWeekKey === 'function') ? getWeekKey(r.id, new Date()) : '';
  if (twoYard) {
    if (c.photoFront && !photoFrontUrl) {
      await queuePendingPhoto({ kind:'stop', field:'completedPhotoFront', dataUrl:c.photoFront,
        path:'photos/stops/' + c.propId + '_front_' + Date.now() + '.jpg',
        recordId:c.routeId, propId:c.propId, logEntryId:logEntry.id, weekKey: pendingWeek });
    }
    if (c.photoBack && !photoBackUrl) {
      await queuePendingPhoto({ kind:'stop', field:'completedPhotoBack', dataUrl:c.photoBack,
        path:'photos/stops/' + c.propId + '_back_' + Date.now() + '.jpg',
        recordId:c.routeId, propId:c.propId, logEntryId:logEntry.id, weekKey: pendingWeek });
    }
  } else if (c.photo && !photoUrl) {
    await queuePendingPhoto({ kind:'stop', dataUrl:c.photo, path:'photos/stops/' + c.propId + '_' + Date.now() + '.jpg',
      recordId:c.routeId, propId:c.propId, logEntryId:logEntry.id,
      weekKey: pendingWeek });
  }

  // 5. Process flag resolutions
  c.flagResolutions.forEach(function(res) {
    var flag = (state.flags||[]).find(function(f){return f.id===res.flagId;});
    if (!flag) return;
    if (res.resolved && !flagPhotosReady(flag, res)) {
      toast(t('Take a photo to close this flag'));
      return;
    }
    if (res.resolved) {
      flag.resolved      = true;
      flag.resolveNote   = res.resolveNote || '';
      flag.resolveDate   = today;
      flag.resolvedBy    = crewName;
      var slotPhotos = resolutionPhotos(res).filter(function(p) { return !!p; });
      // Save the resolution right away (so it syncs even if the upload is
      // slow or the app is closed), then attach each photo when it lands.
      // A data URL already counted as attached. The queue uploads it later.
      saveAndSync('flags', flag);
      // One photo at a time so a later save cannot drop an earlier URL.
      (function uploadSlot(i) {
        if (i >= slotPhotos.length) return;
        var rdata = slotPhotos[i];
        var rpath = 'photos/resolves/' + flag.id + '_' + i + '_' + Date.now() + '.jpg';
        uploadPhotoToStorage(rdata, rpath,
          function(url) {
            if (!Array.isArray(flag.resolvePhotos)) flag.resolvePhotos = [];
            flag.resolvePhotos[i] = url;
            if (i === 0) flag.resolvePhoto = url;
            saveAndSync('flags', flag);
            uploadSlot(i + 1);
          },
          function() {
            queuePendingPhoto({ kind:'flag', dataUrl:rdata, path:rpath, recordId:flag.id, field:'resolvePhotos', index:i });
            uploadSlot(i + 1);
          }
        );
      })(0);
    }
    // If still open — flag stays, no changes needed
  });

  // 6. Create new flags
  c.newFlags.forEach(function(nf) {
    var newFlag = {
      id:       uid(),
      propId:   c.propId,
      service:  nf.service,
      note:     nf.note,
      by:       crewName,
      date:     today,
      priority: 'Medium',
      resolved: false,
      photo:    '',
      resolvePhoto: '',
      resolveNote: '',
      resolveDate: ''
    };
    state.flags.push(newFlag);
    // Upload flag photo if taken
    if (nf.photo) {
      var fpath = 'photos/flags/' + newFlag.id + '_' + Date.now() + '.jpg';
      var fdata = nf.photo;
      saveAndSync('flags', newFlag);
      uploadPhotoToStorage(fdata, fpath,
        function(url) { newFlag.photo=url; saveAndSync('flags',newFlag); },
        function()    { queuePendingPhoto({ kind:'flag', dataUrl:fdata, path:fpath, recordId:newFlag.id, field:'photo' }); }
      );
    } else {
      saveAndSync('flags', newFlag);
    }
  });

  save();
  closeStopCompletion();

  // The route re-render would otherwise also try to announce the upcoming
  // stop. The completion popup below is the one that should show.
  window._skipUpcomingHeadsUp = true;
  window._upcomingHeadsUpToken = (window._upcomingHeadsUpToken || 0) + 1;

  // Refresh whichever route view is open
  if (document.getElementById('route-panel')?.classList.contains('open')) {
    openRouteDetail(c.routeId);
  }
  if (document.getElementById('cw-route-content')) renderCwDayContent();
  if (document.getElementById('field-stops')) loadFieldView();

  var summary = c.services.length + ' service' + (c.services.length!==1?'s':'') + ' logged';
  if (c.newFlags.length) summary += ', ' + c.newFlags.length + ' flag' + (c.newFlags.length!==1?'s':'') + ' created';
  toast('✓ Job complete — ' + summary);

  // Local state is already updated, including when the photo upload or
  // Firestore write is still pending (offline). The heads-up does not wait
  // on the network.
  setTimeout(function() {
    showNextStopInstructions(c.routeId, c.propId);
    window._skipUpcomingHeadsUp = false;
  }, 600);
};

// Stops the crew is actually working today. Date routes store that list on
// the route. Older weekday templates keep today's due stops (and their
// completed flags) on the week instance — properties that are not due are
// already left out, which is what the route screen calls "skipped".
function stopsOnCrewRoute(route) {
  if (!route) return [];
  if (route.date) return route.stops || [];
  var inst = state.routeWeeks && state.routeWeeks[getWeekKey(route.id, new Date())];
  if (inst && inst.stops) return inst.stops;
  return route.stops || [];
}

function checklistTexts(prop) {
  if (!prop || !Array.isArray(prop.checklist)) return [];
  return prop.checklist.map(function(item) {
    if (item == null) return '';
    if (typeof item === 'string') return item.trim();
    return String(item.text || '').trim();
  }).filter(Boolean);
}

function streetLine(address) {
  var raw = String(address || '').trim();
  if (!raw) return '';
  var street = raw.split(',')[0].trim();
  return street || raw;
}

// The next stop the crew has not finished, after the one they just completed.
// Stops already marked done are skipped. A stop that is not on today's list
// cannot come back as "next".
function findNextChecklistStop(stops, properties, justCompletedPropId) {
  if (!stops || !stops.length) return null;
  var currentIdx = -1;
  for (var i = 0; i < stops.length; i++) {
    if (stops[i] && stops[i].propId === justCompletedPropId) { currentIdx = i; break; }
  }
  if (currentIdx === -1) return null;
  for (var j = currentIdx + 1; j < stops.length; j++) {
    if (stops[j] && !stops[j].completed) {
      var prop = (properties || []).find(function(p) { return p && p.id === stops[j].propId; });
      var notes = checklistTexts(prop);
      if (!notes.length) return null;
      return { stop: stops[j], prop: prop, notes: notes };
    }
  }
  return null;
}

function headsUpSentence(prop, kind) {
  var notes = checklistTexts(prop);
  var name = (prop && prop.name) ? String(prop.name) : 'this property';
  var street = streetLine(prop && prop.address);
  var place = street ? (name + ' (' + street + ')') : name;
  var lead = kind === 'first'
    ? ('Heads up: your first stop is ' + place + '.')
    : ('Heads up: next stop is ' + place + '.');
  if (!notes.length) return lead;
  return lead + ' ' + notes.join(' ');
}

function headsUpLead(prop, kind) {
  var name = (prop && prop.name) ? String(prop.name) : t('this property');
  var street = streetLine(prop && prop.address);
  var place = street ? (name + ' (' + street + ')') : name;
  var prefix = kind === 'first' ? t('Heads up: your first stop is') : t('Heads up: next stop is');
  return prefix + ' ' + place + '.';
}

function headsUpAckKey(routeId, propId) {
  return 'dl_headsup_' + routeId + '_' + propId + '_' + new Date().toISOString().slice(0, 10);
}

function headsUpAlreadyAcked(routeId, propId) {
  try { return sessionStorage.getItem(headsUpAckKey(routeId, propId)) === '1'; }
  catch (e) { return false; }
}

function ackHeadsUp(routeId, propId) {
  if (!routeId || !propId) return;
  try { sessionStorage.setItem(headsUpAckKey(routeId, propId), '1'); } catch (e) {}
}

function dismissHeadsUp() {
  var modal = document.getElementById('next-stop-instructions');
  if (!modal) return;
  ackHeadsUp(modal.dataset.routeId, modal.dataset.propId);
  modal.remove();
}

// Notification only. OK dismisses it. It does not record that the crew
// followed the instruction — that still happens in the completion checklist.
function showPropertyHeadsUp(prop, opts) {
  opts = opts || {};
  if (state.role === 'manager') return;
  if (!prop) return;
  var notes = checklistTexts(prop);
  if (!notes.length) return;
  if (opts.once && headsUpAlreadyAcked(opts.routeId, prop.id)) return;
  var existing = document.getElementById('next-stop-instructions');
  if (existing && !opts.replace && existing.dataset.propId === String(prop.id) && existing.dataset.routeId === String(opts.routeId || '')) return;
  if (existing) existing.remove();

  var kind = opts.kind === 'first' ? 'first' : 'next';
  var lead = headsUpLead(prop, kind);
  var noteHtml = notes.map(function(text) {
    return '<div style="font-size:16px;font-weight:800;line-height:1.45;color:var(--text);padding:8px 0;border-bottom:1px solid rgba(250,204,21,.18);">' + escHtml(tf(text)) + '</div>';
  }).join('');

  var modal = document.createElement('div');
  modal.id = 'next-stop-instructions';
  modal.className = 'custom-sheet-backdrop';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.dataset.routeId = String(opts.routeId || '');
  modal.dataset.propId = String(prop.id || '');
  modal.dataset.kind = kind;
  modal.style.cssText = 'position:fixed;inset:0;z-index:10050;background:rgba(0,0,0,.72);display:flex;align-items:flex-end;justify-content:center;';
  modal.innerHTML = '<div class="custom-sheet" style="width:100%;max-width:480px;background:var(--bg2);border-radius:20px 20px 0 0;padding:20px 16px calc(20px + env(safe-area-inset-bottom));border-top:4px solid var(--yellow);max-height:85vh;overflow-y:auto;">'
    + '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:8px;">'
      + '<div style="font-size:12px;font-weight:800;letter-spacing:.6px;color:var(--yellow);">⚠ HEADS UP</div>'
      + '<button type="button" onclick="dismissHeadsUp()" aria-label="' + t('OK') + '" style="background:var(--bg3);border:1px solid var(--border2);border-radius:8px;width:32px;height:32px;color:var(--text);cursor:pointer;font-size:16px;">✕</button>'
    + '</div>'
    + '<div id="heads-up-text" style="font-size:18px;font-weight:800;line-height:1.35;color:var(--text);">' + escHtml(lead) + '</div>'
    + '<div style="background:rgba(250,204,21,.1);border:1px solid rgba(250,204,21,.4);border-radius:12px;padding:4px 14px;margin-top:12px;">' + noteHtml + '</div>'
    + '<div style="font-size:12px;color:var(--text3);line-height:1.4;margin:12px 0 14px;">' + t('Reminder only. You will still confirm this when you complete that stop.') + '</div>'
    + '<button type="button" id="heads-up-ok" onclick="dismissHeadsUp()" class="btn btn-green" style="width:100%;font-size:16px;padding:14px;">' + t('OK') + '</button>'
  + '</div>';
  modal.addEventListener('click', function(e) { if (e.target === modal) dismissHeadsUp(); });
  document.body.appendChild(modal);
  var ok = document.getElementById('heads-up-ok');
  if (ok) { try { ok.focus(); } catch (e2) {} }
}

function showNextStopInstructions(routeId, justCompletedPropId) {
  if (state.role === 'manager') return;
  var route = (state.routes || []).find(function(r) { return r.id === routeId; });
  if (!route) return;
  var found = findNextChecklistStop(stopsOnCrewRoute(route), state.properties, justCompletedPropId);
  if (!found) return;
  showPropertyHeadsUp(found.prop, { routeId: routeId, kind: 'next', replace: true });
}

// When today's route is opened and the stop they would work next already
// has instructions. Covers the first stop of the day (nothing was just
// completed) and a phone that did not complete the previous stop itself.
// Once they tap OK it stays dismissed for this tab, for this route and day.
function maybeShowUpcomingStopHeadsUp(route, stops) {
  if (state.role === 'manager') return;
  if (window._skipUpcomingHeadsUp) return;
  if (!route || !stops || !stops.length) return;
  var idx = -1;
  for (var i = 0; i < stops.length; i++) {
    if (stops[i] && !stops[i].completed) { idx = i; break; }
  }
  if (idx === -1) return;
  var prop = (state.properties || []).find(function(p) { return p && p.id === stops[idx].propId; });
  if (!checklistTexts(prop).length) return;
  if (headsUpAlreadyAcked(route.id, prop.id)) return;
  var token = (window._upcomingHeadsUpToken = (window._upcomingHeadsUpToken || 0) + 1);
  var routeId = route.id;
  var propId = prop.id;
  var kind = idx === 0 ? 'first' : 'next';
  function showWhenReady(attempt) {
    if (token !== window._upcomingHeadsUpToken) return;
    if (window._skipUpcomingHeadsUp) return;
    if (state.role === 'manager') return;
    if (headsUpAlreadyAcked(routeId, propId)) return;
    if (document.getElementById('stop-completion-sheet')) return;
    var screen = document.getElementById('login-screen');
    if (screen && screen.style.display !== 'none' && attempt < 4) {
      setTimeout(function() { showWhenReady(attempt + 1); }, 300);
      return;
    }
    var liveProp = (state.properties || []).find(function(p) { return p && p.id === propId; });
    showPropertyHeadsUp(liveProp, { routeId: routeId, kind: kind, once: true });
  }
  setTimeout(function() { showWhenReady(0); }, 450);
}

function headsUpSelfCheck() {
  var failures = [];
  function eq(name, actual, expected) {
    var a = JSON.stringify(actual);
    var e = JSON.stringify(expected);
    if (a !== e) failures.push(name + ' expected ' + e + ' got ' + a);
  }
  var savedRoutes = state.routes;
  var savedProps = state.properties;
  var savedWeeks = state.routeWeeks;
  var savedRole = state.role;
  var savedLang = getCrewLang();
  try {
    setCrewLang('en');
    var mike = { id: '177688211756715u2x', name: 'Mike', address: '4875 Sanctuary Ln, Boca Raton, FL', checklist: [{ id: '1796220000000mkcl01', text: 'Do not trim the Clusia. This applies every visit until March 2, 2027.', requiresPhoto: false }] };
    var jean = { id: '17768766143303emsp', name: 'Jean-Marie', address: '611 Eldorado Ln, Delray Beach, FL', checklist: [{ id: '1796220000000jmnc01', text: 'Do not cut the grass this week.', requiresPhoto: false }] };
    var palm = { id: 'palm', name: 'Palm', address: '100 Palm Ave, Boca Raton', checklist: [] };
    var plain = { id: 'plain', name: 'Plain', address: '1 Plain St', checklist: [] };
    var joint = { id: 'joint', name: 'Joint', address: '1915 Lavers Cir, Delray Beach', checklist: [{ id: 'j1', text: 'Stay off the new sod.', requiresPhoto: false }] };
    state.properties = [palm, mike, jean, plain, joint, { id: 'skipme', name: 'Not Due', address: '9 Skip Rd', checklist: [{ id: 's1', text: 'Should not warn', requiresPhoto: false }] }];

    var afterPalm = findNextChecklistStop([
      { propId: 'palm', completed: true },
      { propId: '177688211756715u2x', completed: false },
      { propId: 'plain', completed: false },
      { propId: '17768766143303emsp', completed: false }
    ], state.properties, 'palm');
    eq('after palm is mike', afterPalm && afterPalm.prop.name, 'Mike');
    eq('mike text', afterPalm && afterPalm.notes[0], 'Do not trim the Clusia. This applies every visit until March 2, 2027.');

    var plainNext = findNextChecklistStop([
      { propId: 'palm', completed: true },
      { propId: 'plain', completed: false },
      { propId: '17768766143303emsp', completed: false }
    ], state.properties, 'palm');
    eq('no warning when next has no checklist', plainNext, null);

    var skippedDone = findNextChecklistStop([
      { propId: 'palm', completed: true },
      { propId: 'plain', completed: true },
      { propId: '17768766143303emsp', completed: false }
    ], state.properties, 'palm');
    eq('skip already completed', skippedDone && skippedDone.prop.name, 'Jean-Marie');

    eq('last stop has no next', findNextChecklistStop([
      { propId: 'palm', completed: true },
      { propId: '177688211756715u2x', completed: true }
    ], state.properties, '177688211756715u2x'), null);

    eq('blank checklist text', findNextChecklistStop([
      { propId: 'palm', completed: true },
      { propId: 'emptyc', completed: false }
    ], [palm, { id: 'emptyc', name: 'E', checklist: [{ id: 'x', text: '   ', requiresPhoto: false }] }], 'palm'), null);

    state.routes = [{ id: 'legacy', day: 'Wednesday', stops: [
      { propId: 'palm', completed: false },
      { propId: 'skipme', completed: false },
      { propId: '177688211756715u2x', completed: false }
    ]}];
    state.routeWeeks = {};
    state.routeWeeks[getWeekKey('legacy', new Date())] = { stops: [
      { propId: 'palm', completed: true },
      { propId: '177688211756715u2x', completed: false }
    ]};
    var legacyStops = stopsOnCrewRoute(state.routes[0]);
    eq('legacy day list drops not-due stop', legacyStops.map(function(s) { return s.propId; }), ['palm', '177688211756715u2x']);
    eq('legacy next is mike', findNextChecklistStop(legacyStops, state.properties, 'palm').prop.id, '177688211756715u2x');

    state.routes = [
      { id: 'crewA', date: '2026-12-02', stops: [
        { propId: 'plain', completed: true },
        { propId: 'joint', completed: false }
      ]},
      { id: 'crewB', date: '2026-12-02', stops: [
        { propId: 'palm', completed: false },
        { propId: 'joint', completed: false }
      ]}
    ];
    state.routeWeeks = {};
    eq('joint warns the crew that just finished', findNextChecklistStop(stopsOnCrewRoute(state.routes[0]), state.properties, 'plain').prop.id, 'joint');
    state.routes[0].stops[1].completed = true;
    eq('other crew joint stays open', state.routes[1].stops[1].completed, false);
    eq('other crew still warned from their own order', findNextChecklistStop(stopsOnCrewRoute(state.routes[1]), state.properties, 'palm').prop.id, 'joint');

    eq('mike sentence', headsUpSentence(mike, 'next'), 'Heads up: next stop is Mike (4875 Sanctuary Ln). Do not trim the Clusia. This applies every visit until March 2, 2027.');
    eq('first sentence', headsUpSentence(mike, 'first'), 'Heads up: your first stop is Mike (4875 Sanctuary Ln). Do not trim the Clusia. This applies every visit until March 2, 2027.');
    eq('jean sentence', headsUpSentence(jean, 'next'), 'Heads up: next stop is Jean-Marie (611 Eldorado Ln). Do not cut the grass this week.');

    state.role = 'manager';
    state.properties = [plain, joint];
    state.routes = [{ id: 'crewA', date: '2026-12-02', stops: [
      { propId: 'plain', completed: true },
      { propId: 'joint', completed: false }
    ]}];
    var prior = document.getElementById('next-stop-instructions');
    if (prior) prior.remove();
    showNextStopInstructions('crewA', 'plain');
    eq('manager gets no popup', !!document.getElementById('next-stop-instructions'), false);

    state.role = 'field';
    showNextStopInstructions('crewA', 'plain');
    var modal = document.getElementById('next-stop-instructions');
    eq('crew popup names the instruction', !!(modal && modal.textContent.indexOf('Stay off the new sod.') !== -1), true);
    eq('crew popup is OK not a work confirm', !!(modal && modal.textContent.indexOf('OK') !== -1 && modal.textContent.indexOf('Tap to confirm') === -1), true);
    if (modal) modal.remove();
  } catch (err) {
    failures.push(String(err && err.message || err));
  } finally {
    state.routes = savedRoutes;
    state.properties = savedProps;
    state.routeWeeks = savedWeeks;
    state.role = savedRole;
    setCrewLang(savedLang);
    var leftover = document.getElementById('next-stop-instructions');
    if (leftover) leftover.remove();
  }
  return { ok: failures.length === 0, failures: failures };
}
window.headsUpSelfCheck = headsUpSelfCheck;

// Localhost-only stand-in for the live Mike and Jean-Marie instructions.
// gsSave is a no-op while a fixture is on, so this cannot write Firestore.
function startHeadsUpFixture() {
  if (window._dlFixtureName !== 'headsup') return;
  var check = { ok: false, failures: ['not run'] };
  try { check = headsUpSelfCheck(); } catch (e) { check = { ok: false, failures: [String(e && e.message || e)] }; }
  window._headsUpSelfCheck = check;
  if (!check.ok) console.warn('heads-up self-check failed', check.failures);
  else console.log('heads-up self-check ok');

  var todayISO = new Date().toISOString().slice(0, 10);
  var dayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  state.flags = [];
  state.workOrders = [];
  state.equipment = [];
  state.inventory = [];
  state.routeWeeks = {};
  state.properties = [
    { id: 'palm', name: 'Palm House', address: '100 Palm Ave, Boca Raton, FL', frequency: 'Weekly', services: ['Mow'], checklist: [] },
    { id: '177688211756715u2x', name: 'Mike', address: '4875 Sanctuary Ln, Boca Raton, FL', frequency: 'Weekly', services: ['Mow'], checklist: [{ id: '1796220000000mkcl01', text: 'Do not trim the Clusia. This applies every visit until March 2, 2027.', requiresPhoto: false }] },
    { id: 'other', name: 'Other House', address: '200 Oak St, Delray Beach, FL', frequency: 'Weekly', services: ['Mow'], checklist: [] },
    { id: '17768766143303emsp', name: 'Jean-Marie', address: '611 Eldorado Ln, Delray Beach, FL', frequency: 'Weekly', services: ['Mow'], checklist: [{ id: '1796220000000jmnc01', text: 'Do not cut the grass this week.', requiresPhoto: false }] },
    { id: 'shop', name: 'Shop Stop', address: '10 First St, Delray Beach, FL', frequency: 'Weekly', services: ['Mow'], checklist: [] },
    { id: 'yard', name: 'Yard Stop', address: '20 Second St, Delray Beach, FL', frequency: 'Weekly', services: ['Mow'], checklist: [] },
    { id: 'joint', name: 'Lavers Circle', address: '1915 Lavers Cir, Delray Beach, FL', frequency: 'Weekly', services: ['Mow'], checklist: [{ id: 'joint01', text: 'Both crews: stay off the new sod.', requiresPhoto: false }] }
  ];
  state.crew = [
    { id: 'efrain', name: 'Efrain', role: 'Crew Lead' },
    { id: 'rudy', name: 'Rudy', role: 'Crew Lead' },
    { id: 'luis', name: 'Luis', role: 'Crew Lead' },
    { id: 'ana', name: 'Ana', role: 'Crew Lead' }
  ];
  state.routes = [
    { id: 'route-efrain', name: 'Efrain Today', date: todayISO, day: dayName, crewId: 'efrain', status: 'In Progress', stops: [
      { propId: 'palm', completed: false },
      { propId: '177688211756715u2x', completed: false },
      { propId: 'other', completed: false },
      { propId: '17768766143303emsp', completed: false }
    ]},
    { id: 'route-rudy', name: 'Rudy Today', date: todayISO, day: dayName, crewId: 'rudy', status: 'Scheduled', stops: [
      { propId: '177688211756715u2x', completed: false },
      { propId: 'palm', completed: false }
    ]},
    { id: 'route-luis', name: 'Luis Today', date: todayISO, day: dayName, crewId: 'luis', status: 'Scheduled', stops: [
      { propId: 'shop', completed: false },
      { propId: 'joint', completed: false }
    ]},
    { id: 'route-ana', name: 'Ana Today', date: todayISO, day: dayName, crewId: 'ana', status: 'Scheduled', stops: [
      { propId: 'yard', completed: false },
      { propId: 'joint', completed: false }
    ]}
  ];
  state.loggedInCrewId = 'efrain';
  try { dismissLoginScreen('field'); } catch (e2) { console.warn(e2); }
  window._headsUpFixtureReady = true;
}

function markStopDone(routeId, propId) {
  // Simple reopen toggle — used when crew taps Reopen on a completed stop
  var r = (state.routes||[]).find(x => x.id === routeId);
  if (!r) return;
  var s = r.stops?.find(x => x.propId === propId);
  if (!s || s.completed === false) return;
  if (!confirm('Reopen this stop? This will mark it as incomplete.')) return;
  s.completed   = false;
  s.completedAt = '';
  s.completedAtISO = '';
  s.completedBy = '';
  s.completedServices = [];
  s.completedNotes    = '';
  s.completedPhoto    = '';
  s.completedPhotoFront = '';
  s.completedPhotoBack = '';
  s.completedWeekKey  = '';
  saveAndSync('routes', r);
  if (!r.date && typeof getWeekKey === 'function' && state.routeWeeks && !Array.isArray(state.routeWeeks)) {
    var wk = state.routeWeeks[getWeekKey(r.id, new Date())];
    var ws = wk && (wk.stops || []).find(function(x) { return x.propId === propId; });
    if (ws) {
      ws.completed = false; ws.completedAt = ''; ws.completedAtISO = ''; ws.completedBy = '';
      ws.completedServices = []; ws.completedNotes = ''; ws.completedPhoto = ''; ws.completedPhotoFront = ''; ws.completedPhotoBack = ''; ws.completedWeekKey = '';
      if (typeof persistWeekInstance === 'function') persistWeekInstance(wk);
    }
  }
  if (document.getElementById('route-panel')?.classList.contains('open')) openRouteDetail(routeId);
  else loadFieldView();
  toast('Stop reopened');
}


// ── Profitability Engine ─────────────────────────────────────────────────
// Flat truck-day is the FALLBACK only, used when no crew daily rates are
// loaded. It is not a person's pay. Real labor is driver + 2 helpers
// (see getRouteLaborDetail). Do not put actual crew rates in this file.
const TRUCK_DAILY_COST = { T1: 610, T2: 610, T3: 610, T4: 400 };
const TRUCK_DEFAULT_COST = 610;
const HELPERS_PER_TRUCK = 2;
// Usual helper is resolved by first name from state.crew at runtime.
// Rudy has no usual helper. Missing names are tolerated.
var USUAL_HELPER_FIRST = { efrain: 'sergio', jeremias: 'miguel' };
// PAY SPLIT: manager memory only. Never assigned onto state, crew docs,
// routes, attendance, or localStorage / IndexedDB.
var _crewPrivateById = {};

// Extract truck number from route name e.g. "8/3 T1" → "T1"
function getTruckFromRoute(routeName) {
  var m = (routeName||'').match(/\bT(\d)\b/i);
  return m ? 'T' + m[1] : null;
}

function getRouteFlatDailyCost(route) {
  var truck = getTruckFromRoute(route && route.name || '');
  return truck && TRUCK_DAILY_COST[truck] ? TRUCK_DAILY_COST[truck] : TRUCK_DEFAULT_COST;
}

function _normCrewName(name) {
  var s = String(name || '').toLowerCase();
  try { s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) {}
  return s.replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

// Named leads: Efrain, Jeremias Mendez (or the only Jeremias), Rudy.
// Matched from the live crew list — ids are never hard-coded.
function _driverKey(crew) {
  if (!crew) return null;
  var n = _normCrewName(crew.name);
  if (!n) return null;
  var first = n.split(' ')[0];
  if (first === 'efrain') return 'efrain';
  if (first === 'rudy') return 'rudy';
  if (first === 'jeremias' && n.indexOf('mendez') !== -1) return 'jeremias';
  if (first === 'jeremias') {
    var peers = (state.crew || []).filter(function(c) {
      return c && c.id !== crew.id && _normCrewName(c.name).split(' ')[0] === 'jeremias';
    });
    if (!peers.length) return 'jeremias';
  }
  return null;
}

function _crewByFirstName(token) {
  if (!token) return null;
  var list = state.crew || [];
  for (var i = 0; i < list.length; i++) {
    if (list[i] && _normCrewName(list[i].name).split(' ')[0] === token) return list[i];
  }
  return null;
}

// Positive daily rate from manager memory only. Never reads crew docs.
function _crewDailyRate(crewId) {
  if (!crewId || state.role !== 'manager') return null;
  var priv = _crewPrivateById[crewId];
  if (!priv || priv.dailyRate == null || priv.dailyRate === '') return null;
  var n = parseFloat(priv.dailyRate);
  if (!(n > 0)) return null;
  return n;
}

function _crewRatesLoaded() {
  if (state.role !== 'manager') return false;
  var ids = Object.keys(_crewPrivateById || {});
  for (var i = 0; i < ids.length; i++) {
    if (_crewDailyRate(ids[i]) != null) return true;
  }
  return false;
}

// routeDayLabor = driverRate + usualHelperRate (if that person has a rate)
//   + avgHelperRate * remainingSlots
// remainingSlots = 2 minus 1 when a usual helper was counted.
// Helper-pool average = crew with a rate who are not the 3 named drivers,
// not this route's lead, and not the usual helper already counted.
function getRouteLaborDetail(route) {
  if (!route || !_crewRatesLoaded()) {
    return {
      cost: getRouteFlatDailyCost(route || {}),
      basis: 'Flat truck-day (labor + fuel) until daily rates are entered',
      fallback: true
    };
  }
  var driver = (state.crew || []).find(function(c) { return c && route.crewId && c.id === route.crewId; }) || null;
  var driverRate = driver ? (_crewDailyRate(driver.id) || 0) : 0;
  var key = _driverKey(driver);
  var usual = null;
  var usualRate = null;
  if (key && USUAL_HELPER_FIRST[key]) {
    usual = _crewByFirstName(USUAL_HELPER_FIRST[key]);
    if (usual && driver && usual.id === driver.id) usual = null;
    if (usual) usualRate = _crewDailyRate(usual.id);
  }
  var usualCounted = !!(usual && usualRate != null);
  var namedDriver = {};
  (state.crew || []).forEach(function(c) { if (c && _driverKey(c)) namedDriver[c.id] = true; });
  var pool = [];
  (state.crew || []).forEach(function(c) {
    if (!c) return;
    if (namedDriver[c.id]) return;
    if (driver && c.id === driver.id) return;
    if (usualCounted && usual && c.id === usual.id) return;
    var rate = _crewDailyRate(c.id);
    if (rate == null) return;
    pool.push(rate);
  });
  var avg = pool.length ? pool.reduce(function(sum, n) { return sum + n; }, 0) / pool.length : 0;
  var remaining = HELPERS_PER_TRUCK - (usualCounted ? 1 : 0);
  var cost = driverRate + (usualCounted ? usualRate : 0) + avg * remaining;
  var basis;
  if (!pool.length && remaining > 0) {
    basis = usualCounted
      ? 'Labor: driver + usual helper + ' + remaining + ' helper (no helper rates)'
      : 'Labor: driver + 2 helpers (no helper rates)';
  } else if (usualCounted) {
    basis = 'Labor: driver + usual helper + ' + remaining + ' helper (avg)';
  } else {
    basis = 'Labor: driver + 2 helpers (avg)';
  }
  return { cost: cost, basis: basis, fallback: false };
}

// Daily labor for a route. Falls back to the old flat truck-day when no
// crew rates are loaded, so P&L still renders before rates are entered.
function getRouteDailyCost(route) {
  return getRouteLaborDetail(route).cost;
}

// Get cost per stop for a route (daily cost ÷ number of stops)
function getCostPerStop(route) {
  var stops = (route.stops||[]).length;
  if (!stops) return 0;
  return getRouteDailyCost(route) / stops;
}

// Get visits per month for a property based on frequency
function getVisitsPerMonth(frequency) {
  var map = {
    'Weekly': 4, '2x Per Week': 8, 'Bi-Weekly': 2,
    'Monthly': 1, '2x Per Month': 2, 'Quarterly': 0.33,
    'As Needed': 1
  };
  return map[frequency] || 1;
}

// Get revenue per visit for a property
function getRevenuePerVisit(prop) {
  var rate = _rateFor(prop); // RATE SPLIT
  var visits = getVisitsPerMonth(prop.frequency);
  return visits ? rate / visits : 0;
}

// Get parts cost for a property in a given month from work orders
function getPartsCostForProp(propId, month, year) {
  var total = 0;
  (state.workOrders||[]).forEach(function(wo) {
    if (wo.status !== 'completed') return;
    var d = new Date(wo.completedOn || wo.dateCompleted || '');
    if (isNaN(d.getTime())) return;
    if (d.getMonth() !== month || d.getFullYear() !== year) return;
    (wo.partsUsed||[]).forEach(function(p) {
      total += p.totalCost || ((+(p.unitPrice)||0) * p.qty);
    });
  });
  return total;
}

// Get profitability for a property on a specific route stop
function getPropStopMargin(prop, route) {
  var revenuePerVisit = getRevenuePerVisit(prop);
  var costPerStop = getCostPerStop(route);
  var margin = revenuePerVisit - costPerStop;
  var marginPct = revenuePerVisit > 0 ? (margin / revenuePerVisit) * 100 : 0;
  return {
    revenue:    revenuePerVisit,
    cost:       costPerStop,
    margin:     margin,
    marginPct:  marginPct,
    truck:      getTruckFromRoute(route.name),
    dailyCost:  getRouteDailyCost(route)
  };
}

// Get full route P&L for a given date
function getRoutePnL(route) {
  var stops = route.stops || [];
  var labor = getRouteLaborDetail(route);
  var dailyCost = labor.cost;
  var totalRevenue = 0;
  stops.forEach(function(s) {
    var prop = (state.properties||[]).find(function(p){return p.id===s.propId;});
    if (prop) totalRevenue += getRevenuePerVisit(prop);
  });
  var margin = totalRevenue - dailyCost;
  return {
    revenue:   totalRevenue,
    cost:      dailyCost,
    margin:    margin,
    marginPct: totalRevenue > 0 ? (margin/totalRevenue)*100 : 0,
    truck:     getTruckFromRoute(route.name),
    stops:     stops.length,
    laborBasis: labor.basis,
    laborFallback: labor.fallback
  };
}


// These services are required once per month. On the last scheduled visit
// of the month for a property, any not yet done this month are flagged.
// Simple Spanish word map for common landscaping terms (instant, no API needed)
var _esWordMap = {
  'trim':'podar', 'trimmed':'podado', 'trimming':'poda',
  'shrubs':'arbustos', 'shrub':'arbusto',
  'trees':'árboles', 'tree':'árbol',
  'mow':'cortar el césped', 'mowed':'cortado',
  'weed':'maleza', 'weeds':'malezas', 'weed control':'control de maleza',
  'fertilize':'fertilizar', 'fertilizer':'fertilizante',
  'irrigation':'irrigación', 'sprinkler':'aspersor', 'sprinklers':'aspersores',
  'dead':'muerto', 'broken':'roto', 'damaged':'dañado',
  'grow':'crecer', 'growing':'creciendo', 'growth':'crecimiento',
  'center':'centro', 'island':'isla', 'back':'atrás',
  'do not':'no', 'needs':'necesita', 'need':'necesitar',
  'round':'redondo', 'three':'tres', 'two':'dos', 'one':'uno',
  'plant':'planta', 'plants':'plantas',
  'grass':'césped', 'lawn':'jardín',
  'blow':'soplar', 'clean':'limpiar', 'edge':'bordear',
  'customer':'cliente', 'reported':'reportado', 'issue':'problema',
  'high':'alto', 'medium':'medio', 'low':'bajo',
  'open':'abierto', 'resolved':'resuelto',
  'other':'otro',
  'front yard at each home':'jardín delantero en cada casa',
  'front yard install':'instalación del jardín delantero',
  'front yard':'jardín delantero',
  'each area needs its own before and after':'cada área necesita su propio antes y después',
  'side fence':'cerca lateral',
  'side yard':'patio lateral',
  'low-maintenance bed':'cama de bajo mantenimiento',
  'rock walkway':'sendero de roca',
  'by the equipment pad':'junto al equipo',
  'hedge':'seto', 'fence':'cerca', 'bed':'cama',
  'walkway':'sendero', 'install':'instalar',
  'yard':'patio', 'front':'delantero', 'side':'lado',
  'before':'antes', 'after':'después',
  'photo':'foto', 'photos':'fotos',
  'each home':'cada casa',
  'section':'sección', 'sections':'secciones',
  'area':'área',
  'equipment':'equipo', 'maintenance':'mantenimiento',
};

function translateTextToSpanish(text) {
  if (!text) return text;
  var result = text;
  // Longer phrases first so "front yard" is not split into separate words.
  Object.keys(_esWordMap).sort(function(a, b) { return b.length - a.length; }).forEach(function(en) {
    var re = new RegExp('\\b' + en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'gi');
    result = result.replace(re, function(match) {
      var t = _esWordMap[en];
      return match[0] === match[0].toUpperCase() ? t.charAt(0).toUpperCase() + t.slice(1) : t;
    });
  });
  return result;
}

// ── Global crew language preference ─────────────────────────────────────
// A single persistent per-device toggle (stored in localStorage) so crew
// only has to switch language once instead of on every screen. Existing
// screens each had their own local toggle before — those still work
// independently, but new screens read/write this shared preference.
function getCrewLang() {
  try { return localStorage.getItem('dl_crew_lang') || 'es'; } catch(e) { return 'es'; }
}
function setCrewLang(lang) {
  try { localStorage.setItem('dl_crew_lang', lang); } catch(e) {}
}
function toggleCrewLang() {
  setCrewLang(getCrewLang() === 'es' ? 'en' : 'es');
  // Close any open popups (they were rendered in the old language) and
  // re-render the current screen + nav so the change is reflected everywhere.
  document.querySelectorAll('.custom-sheet-backdrop, .overlay.open').forEach(function(el){ el.remove(); });
  if (typeof rebuildCrewNav === 'function') rebuildCrewNav(state.currentTab);
  switchTab(state.currentTab || 'field');
  toast(getCrewLang() === 'es' ? '🇪🇸 Cambiado a Español' : '🇺🇸 Switched to English');
}

// Fixed UI labels (buttons, headers) — not covered by the word-map translator
// above, which is meant for freeform text like notes and instructions.
var UI_ES = {
  'Navigate to Property':        'Navegar a la Propiedad',
  'PROPERTY INSTRUCTIONS':       'INSTRUCCIONES DE LA PROPIEDAD',
  'OPEN FLAGS':                  'BANDERAS ABIERTAS',
  'No open flags':               'Sin banderas abiertas',
  'FREQUENCY':                   'FRECUENCIA',
  'NEXT SERVICE':                'PRÓXIMO SERVICIO',
  'SERVICES':                    'SERVICIOS',
  'Reported by':                 'Reportado por',
  'monthly':                     'mensual',
  'Review Flags':                'Revisar Banderas',
  'Property Checklist':          'Lista de la Propiedad',
  'Property Photo':              'Foto de la Propiedad',
  'Services Done':               'Servicios Realizados',
  'Notes & Issues':               'Notas y Problemas',
  'Review & Submit':             'Revisar y Enviar',
  'Complete':                    'Completar',
  'Fertilizing & Spraying':      'Fertilización y rocío',
  'PROPERTY NOTES':              'NOTAS DE LA PROPIEDAD',
  'No description':              'Sin descripción',
  'Issue':                       'Problema',
  'Next Stop Instructions':      'Instrucciones de la Próxima Parada',
  'read before you arrive':      'lee antes de llegar',
  'Got it ✓':                    'Entendido ✓',
  'Heads up: next stop is':      'Aviso: la próxima parada es',
  'Heads up: your first stop is':'Aviso: tu primera parada es',
  'this property':               'esta propiedad',
  'Reminder only. You will still confirm this when you complete that stop.': 'Solo un aviso. Igual lo confirmarás cuando completes esa parada.',
  'OK':                          'OK',
  // Stop completion flow
  'OPEN FLAG':                    'BANDERA ABIERTA',
  'OF':                           'DE',
  'of':                           'de',
  'General':                      'General',
  'Other':                        'Otro',
  'Was this issue addressed today?': '¿Se solucionó este problema hoy?',
  'Yes, Fixed':                   'Sí, Solucionado',
  'Still Open':                   'Aún Abierto',
  'Resolution notes (optional)':  'Notas de resolución (opcional)',
  'What was done to fix it...':   'Qué se hizo para solucionarlo...',
  'Photo taken ✓':                'Foto tomada ✓',
  'Add photo — camera or library':'Agregar foto — cámara o galería',
  'Take a photo to close this flag': 'Tome una foto para cerrar esta bandera',
  'Add a note to close this flag without a photo': 'Agregue una nota para cerrar esta bandera sin foto',
  'Next Flag →':                  'Siguiente Bandera →',
  'Continue →':                   'Continuar →',
  'Please confirm the following before starting work on this property.': 'Confirme lo siguiente antes de comenzar a trabajar en esta propiedad.',
  'Photo taken — tap to retake':  'Foto tomada — toca para repetir',
  'Take photo to confirm':        'Toma una foto para confirmar',
  'Confirm with photo above':     'Confirmar con la foto de arriba',
  'Tap to confirm':               'Toca para confirmar',
  '✓ Confirmed':                  '✓ Confirmado',
  'Take a photo of the property before starting work. This is required to complete the job.': 'Toma una foto de la propiedad antes de comenzar a trabajar. Esto es obligatorio para completar el trabajo.',
  'Photo taken! Tap to retake':   '¡Foto tomada! Toca para repetir',
  'Tap to take property photo':   'Toca para tomar la foto de la propiedad',
  'Take 2 photos: one of the front yard and one of the backyard. Both are required to complete the job.': 'Toma 2 fotos: una del jardín delantero y una del patio trasero. Las dos son obligatorias para completar el trabajo.',
  'Take 2 photos: one of the front yard and one of the backyard.': 'Toma 2 fotos: una del jardín delantero y una del patio trasero.',
  'Tap to take this photo':       'Toca para tomar esta foto',
  'Add the front yard photo and the backyard photo to complete.': 'Agrega la foto del jardín delantero y la del patio trasero para completar.',
  'Front yard':                   'Jardín delantero',
  'Backyard':                     'Patio trasero',
  'Saving...':                    'Guardando...',
  'Select all services performed today. At least one is required.': 'Selecciona todos los servicios realizados hoy. Se requiere al menos uno.',
  'ASSIGNED SERVICES':            'SERVICIOS ASIGNADOS',
  'LAST VISIT THIS MONTH':        'ÚLTIMA VISITA ESTE MES',
  'Due this month':               'Vence este mes',
  'Skipped —':                    'Omitido —',
  'Skip →':                       'Omitir →',
  'Undo':                         'Deshacer',
  'OTHER / ADDITIONAL':           'OTRO / ADICIONAL',
  '+ Add':                        '+ Agregar',
  'e.g. Fixed irrigation head...':'ej. Reparé cabezal de riego...',
  'Skip':                         'Omitir',
  'This service hasn\'t been done this month. Please provide a reason for skipping.': 'Este servicio no se ha realizado este mes. Indica el motivo para omitirlo.',
  'Reason (e.g. Not needed, will do next visit...)': 'Motivo (ej. No fue necesario, se hará la próxima visita...)',
  'Confirm Skip':                 'Confirmar Omisión',
  'Cancel':                       'Cancelar',
  'COMPLETION NOTES':             'NOTAS DE FINALIZACIÓN',
  'Any observations about the property today...': 'Alguna observación sobre la propiedad hoy...',
  'FLAGS CREATED':                'BANDERAS CREADAS',
  'REPORT AN ISSUE':              'REPORTAR UN PROBLEMA',
  'Issue type (e.g. Dead plant, Irrigation leak...)': 'Tipo de problema (ej. Planta muerta, Fuga de riego...)',
  'Describe the issue...':        'Describe el problema...',
  '+ Add Flag':                   '+ Agregar Bandera',
  'Review and confirm everything looks correct before submitting.': 'Revisa y confirma que todo esté correcto antes de enviar.',
  'CHECKLIST':                    'LISTA DE VERIFICACIÓN',
  'SERVICES PERFORMED':           'SERVICIOS REALIZADOS',
  'SKIPPED THIS VISIT':           'OMITIDO EN ESTA VISITA',
  'NOTES':                        'NOTAS',
  'FLAGS REVIEWED':               'BANDERAS REVISADAS',
  'Resolved:':                    'Resuelto:',
  'Still open:':                  'Aún abierto:',
  'NEW FLAGS TO CREATE':          'NUEVAS BANDERAS A CREAR',
  '✓ Complete Job':               '✓ Completar Trabajo',
  '← Back':                       '← Atrás',
  'No stops due this week':       'No hay paradas esta semana',
  'Done':                         'Hecho',
  'Complete':                     'Completar',
  'Complete Job':                 'Completar Trabajo',
  'Spray / Stop Note (This Truck Only)': 'Fumigación / Nota de esta parada (Solo este camión)',
  'Stop Note (This Truck Only)':  'Nota de esta parada (Solo este camión)',
  'Spray (This Truck Only)':      'Fumigación (Solo este camión)',
  'Spray for this truck':         'Rocío de este camión',
  'Due today':                    'Vence hoy',
  'Log spray':                    'Registrar rocío',
  'Follow-up check due':          'Revisión de seguimiento pendiente',
  'Log Follow-Up Check':          'Registrar revisión',
  'Tap to log spray':             'Toca para registrar',
  'Tap to log follow-up':         'Toca para registrar revisión',
  'Follow-up photo check (no spray needed)': 'Revisión con foto (sin químico)',
  'Tap to open project & upload photos': 'Toca para abrir proyecto y subir fotos',
  'Tap to open flags & photos':   'Toca para abrir banderas y fotos',
  'open flag':                    'bandera abierta',
  'open flags':                   'banderas abiertas',
  'tap to view':                  'toca para ver',
  // My Jobs (field view)
  'Please sign in first':         'Por favor inicia sesión primero',
  'No route assigned for today':  'No hay ruta asignada para hoy',
  'Your Route Today':             'Tu Ruta de Hoy',
  'of':                           'de',
  'stops done':                   'paradas completadas',
  'on this property':             'en esta propiedad',
  'Tap to view and resolve':      'Toca para ver y resolver',
  'Address':                      'Dirección',
  'Go':                           'Ir',
  'Arrived':                      'Llegué',
  'Services':                     'Servicios',
  'Report an Issue':              'Reportar un Problema',
  '✓ Job Complete':               '✓ Trabajo Completado',
  'by':                           'por',
  'WORK ORDERS DUE':              'ÓRDENES DE TRABAJO PENDIENTES',
  'DUE':                          'VENCE',
  // Crew Work Orders tab
  'All caught up!':               '¡Todo al día!',
  'No work orders assigned to you': 'No tienes órdenes de trabajo asignadas',
  'All':                          'Todas',
  'Landscape':                    'Jardinería',
  'Irrigation':                   'Riego',
  'All Villages':                 'Todas las Villas',
  'Assigned to Me':               'Asignadas a Mí',
  'Village':                      'Villa',
  'In Progress':                  'En Progreso',
  'Open':                         'Abierto',
  'Team':                         'Equipo',
  'No open WOs for Village':      'No hay órdenes abiertas para la Villa',
  'Recently Completed':           'Completadas Recientemente',
  'Completed':                    'Completada',
  'Due:':                         'Vence:',
  'Complete with Photo':          'Completar con Foto',
  'Reference photos':             'Fotos de referencia',
  'Tap to enlarge':               'Toca para ampliar',
  'Select a community to see its work orders': 'Selecciona una comunidad para ver sus órdenes de trabajo',
  'All Communities':              'Todas las Comunidades',
  'Name and address only':        'Solo nombre y dirección',
  'No properties on the list yet.': 'Aún no hay propiedades en la lista.',
  'No matching properties.':      'Ninguna propiedad coincide.',
  'Property list is not available yet.': 'La lista de propiedades aún no está disponible.',
  'Projects':                     'Proyectos',
  'To do':                        'Por hacer',
  'Done':                         'Hecho',
  'All':                          'Todas',
  'No projects assigned right now.': 'No hay proyectos asignados ahora.',
  'Before and after photos':      'Fotos de antes y después',
  'PROJECTS TODAY':               'PROYECTOS DE HOY',
  'Camera':                       'Cámara',
  'Library':                      'Galería',
  'Mark this done':               'Marcar terminado',
  'Add a before and an after photo': 'Agrega una foto de antes y una de después',
  'Design drawing':              'Dibujo del diseño',
  'Checklist':                    'Lista',
  'Details':                      'Detalles',
  'Next home':                    'Siguiente casa',
  'Load sheet':                   'Hoja de carga',
  'Problem':                      'Problema',
  'Problems':                     'Problemas',
  'problem':                      'problema',
  'problems':                     'problemas',
  'Missing plant':                'Falta una planta',
  'Resident':                     'Residente',
  'Damage':                       'Daño',
  'Remove':                       'Quitar',
  'Plant':                        'Planta',
  'Mulch':                        'Mantillo',
  'Note':                         'Nota',
  'Add photo':                    'Agregar foto',
  'Send problem':                 'Enviar problema',
  'Problem sent':                 'Problema enviado',
  'Edit checklist':               'Editar lista',
  'No checklist yet.':            'Aún no hay lista.',
  'Some checklist items are not checked. Mark this section done anyway?': 'Hay cosas de la lista sin marcar. ¿Marcar esta sección como hecha de todos modos?',
  'Saved on this phone. The server did not take the check yet.': 'Guardado en este teléfono. El servidor aún no tomó la marca.',
  'Saved on this phone. The server did not take the load sheet yet.': 'Guardado en este teléfono. El servidor aún no tomó la hoja de carga.',
  'Remove any prices from the note.': 'Quita cualquier precio de la nota.',
  'Go':                           'Ir',
  'My Jobs':                      'Mis trabajos',
  'My Week':                      'Mi semana',
  'Work Orders':                  'Órdenes',
  'My Work Orders':               'Mis órdenes de trabajo',
  'Refresh':                      'Actualizar',
  'Orders':                       'Órdenes',
  'Sign Out':                     'Salir',
  'Install App':                  'Instalar la app',
  'Complete Work Order':          'Completar orden de trabajo',
  'EDIT COMPLETED WORK ORDER':    'EDITAR ORDEN COMPLETADA',
  'Add or edit notes...':         'Agregar o editar notas...',
  'Add Photo':                    'Agregar foto',
  'Save Notes':                   'Guardar notas',
  'Reopen':                       'Reabrir',
  'Completion notes (optional)...':'Notas de finalización (opcional)...',
  'PARTS USED':                   'PIEZAS USADAS',
  'optional':                     'opcional',
  'Search inventory...':          'Buscar inventario...',
  'Add photo to complete':        'Agregue una foto para completar',
  'Translating to Spanish...':    'Traduciendo al español...',
  'Spanish ready':                'Español listo',
  'YOUR ROUTE TODAY':             'TU RUTA DE HOY',
  'Clock In':                     'Marcar entrada',
  'Clock Out':                    'Marcar salida',
  'Clocked in':                   'Entrada marcada',
  'Optional — just lets the office know you\'re here': 'Opcional — solo avisa a la oficina que ya llegó',
  'Optional — tap when you head out for the day': 'Opcional — toque cuando salga por el día',
  'CREW':                         'EQUIPO',
  'Crew':                         'Cuadrilla',
  'Tap to take or choose a photo':'Toque para tomar o elegir una foto',
  'Preparing photo…':             'Preparando foto…',
  'PHOTO REQUIRED TO COMPLETE':   'FOTO OBLIGATORIA PARA COMPLETAR',
  'Menu':                         'Menú',
  'Properties':                   'Propiedades',
  'Attendance':                   'Asistencia',
  'Routes':                       'Rutas',
  'Retry upload':                 'Reintentar carga',
  'Uploading':                    'Subiendo',
  'Saving…':                      'Guardando…',
  'Photo saved':                  'Foto guardada',
  'Photo did not upload':         'La foto no se subió',
  'Tap to dismiss':               'Toca para cerrar',
  'Unknown error':                'Error desconocido',
  'None yet':                     'Aún ninguna',
  'No before':                    'Sin antes',
  'before':                       'antes',
  'no after':                     'sin después',
  'after':                        'después',
  'BEFORE':                       'ANTES',
  'AFTER':                        'DESPUÉS',
  'Before':                       'Antes',
  'After':                        'Después',
  'Section':                      'Sección',
  'Home':                         'Casa',
  'No sections yet':              'Aún no hay secciones',
  'home':                         'casa',
  'homes':                        'casas',
  'section':                      'sección',
  'sections':                     'secciones',
  'Back':                         'Atrás',
  '4 photos is the limit on this side.': 'El límite es 4 fotos de este lado.',
  'Take the photo again.':        'Toma la foto otra vez.',
  'Could not read that photo.':   'No se pudo leer esa foto.',
  'Could not compress that photo.':'No se pudo comprimir esa foto.',
  'That photo is still too large. Move closer and try again.': 'Esa foto sigue siendo muy grande. Acércate e inténtalo de nuevo.',
  'That file is not a photo the phone can use.': 'Ese archivo no es una foto que el teléfono pueda usar.',
  'Storage is still connecting. Retry in a moment.': 'El almacenamiento aún se está conectando. Reintenta en un momento.',
  'Upload failed.':               'La carga falló.',
  'That section is gone.':        'Esa sección ya no está.',
  'Photo is here, but the server did not mark it done. Check the signal and tap again.': 'La foto está aquí, pero el servidor no la marcó como hecha. Revisa la señal e inténtalo de nuevo.',
};
function t(str) {
  // Translation is only for the crew-facing daily workflow — the language
  // preference lives in localStorage (per device, not per role), so if
  // Spanish was ever turned on on this device (even by a crew member
  // testing on a shared device), it must not bleed into manager screens.
  if (state.role === 'manager' || getCrewLang() !== 'es') return str;
  return UI_ES[str] || str;
}
// Shorthand for freeform text (notes, instructions, flag descriptions) —
// routes through the word-map translator only when Spanish is active, and
// only for crew — same reasoning as t() above.
function tf(str) {
  var picked = str;
  if (typeof LangDisplay !== 'undefined' && LangDisplay.noteText) {
    picked = LangDisplay.noteText(str, '', LangDisplay.viewerLang());
    var pair = LangDisplay.pairFrom(str, '');
    if (state.role !== 'manager' && getCrewLang() === 'es' && pair.split && pair.es) return pair.es;
  }
  return (state.role !== 'manager' && getCrewLang() === 'es') ? translateTextToSpanish(picked) : picked;
}
