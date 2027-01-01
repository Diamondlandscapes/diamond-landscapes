/* Diamond Landscapes — properties-ui
   Classic script, shared globals, no build step. Loaded from index.html. */
// ─── PROPERTY MAP (manager) ─────────────────────────────────────────────
// Shows every property as a pin. Geocodes each address once and caches the
// lat/lng on the property record so subsequent visits don't re-geocode
// (keeps this fast and avoids burning Geocoding API quota unnecessarily).
var _propMapInstance = null;
var _propMapMarkers = [];

// Property card shown when a map pin is clicked. Uses the same
// custom-sheet-backdrop/custom-sheet pattern as the rest of the app
// (bottom sheet on mobile, centered dialog on desktop) rather than
// Google's default InfoWindow, which is hard to theme reliably.
function openPropMapCard(propId) {
  var prop = (state.properties||[]).find(function(p){ return p.id === propId; });
  if (!prop) return;
  var flags = (state.flags||[]).filter(function(f){ return f.propId===propId && !f.resolved; });
  var _mapRate = _rateFor(prop); // RATE SPLIT: 0 for non-managers
  var rateStr = _mapRate ? ('$' + _mapRate.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}) + '/mo') : 'No rate set';

  var ex = document.getElementById('propmap-card'); if (ex) ex.remove();
  var wrap = document.createElement('div');
  wrap.id = 'propmap-card';
  wrap.className = 'custom-sheet-backdrop';
  wrap.style.cssText = 'position:fixed;inset:0;z-index:5000;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center;';
  wrap.addEventListener('click', function(e) { if (e.target === wrap) wrap.remove(); });

  wrap.innerHTML = '<div class="custom-sheet" style="width:100%;max-width:340px;background:var(--bg2);border:1px solid var(--border);border-radius:20px 20px 0 0;overflow:hidden;box-shadow:0 -8px 30px rgba(0,0,0,.4);">'

    + '<div style="padding:16px 16px 14px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:flex-start;">'
      + '<div>'
        + '<div style="font-size:16px;font-weight:700;color:var(--text);line-height:1.3;">' + prop.name + '</div>'
        + '<div style="font-size:12px;color:var(--text2);margin-top:4px;display:flex;align-items:center;gap:5px;">'
          + '<i class="ti ti-map-pin" style="font-size:13px;color:var(--text3);"></i>' + (prop.address||'')
        + '</div>'
      + '</div>'
      + '<button onclick="document.getElementById(\'propmap-card\').remove()" style="background:var(--bg3);border:1px solid var(--border2);border-radius:7px;width:26px;height:26px;color:var(--text2);font-size:13px;flex-shrink:0;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;">'
        + '<i class="ti ti-x"></i>'
      + '</button>'
    + '</div>'

    + '<div style="padding:14px 16px;display:flex;gap:10px;">'
      + '<div style="flex:1;background:var(--bg3);border-radius:10px;padding:10px 12px;">'
        + '<div style="font-size:10px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:var(--text3);">Monthly rate</div>'
        + '<div style="font-size:15px;font-weight:700;color:' + (_mapRate ? 'var(--text)' : 'var(--yellow)') + ';margin-top:4px;">' + rateStr + '</div>'
      + '</div>'
      + '<div style="flex:1;background:var(--bg3);border-radius:10px;padding:10px 12px;">'
        + '<div style="font-size:10px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:var(--text3);">Frequency</div>'
        + '<div style="font-size:15px;font-weight:700;color:var(--text);margin-top:4px;">' + (prop.frequency || 'Not set') + '</div>'
      + '</div>'
    + '</div>'

    + (flags.length
      ? '<div style="margin:0 16px 14px;background:rgba(248,81,73,.1);border:1px solid rgba(248,81,73,.25);border-radius:10px;padding:9px 12px;display:flex;align-items:center;gap:8px;">'
        + '<i class="ti ti-flag-2" style="font-size:15px;color:var(--red);"></i>'
        + '<span style="font-size:12px;font-weight:700;color:var(--red);">' + flags.length + ' open flag' + (flags.length>1?'s':'') + ' on this property</span>'
      + '</div>'
      : '')

    + '<button onclick="viewPropertyFromMap(\'' + prop.id + '\')" style="width:calc(100% - 32px);margin:0 16px 16px;padding:11px;background:rgba(88,166,255,.12);border:1px solid rgba(88,166,255,.3);border-radius:10px;color:var(--blue);font-size:13px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:7px;cursor:pointer;">'
      + '<i class="ti ti-clipboard-list" style="font-size:15px;"></i> View property details'
    + '</button>'

  + '</div>';

  document.body.appendChild(wrap);
}

function viewPropertyFromMap(propId) {
  document.getElementById('propmap-card')?.remove();
  var prop = (state.properties||[]).find(function(p){ return p.id === propId; });
  switchTab('properties');
  setTimeout(function() {
    var search = document.getElementById('prop-search');
    if (search && prop) { search.value = prop.name; renderProperties(); }
  }, 50);
}

async function renderPropertyMap() {
  var statusEl = document.getElementById('propmap-status');
  var mapEl    = document.getElementById('propmap-canvas');
  if (!mapEl) return;

  var attempts = 0;
  while (typeof google === 'undefined' && attempts < 20) {
    await new Promise(function(res){ setTimeout(res, 500); });
    attempts++;
  }
  if (typeof google === 'undefined') {
    mapEl.innerHTML = '<div style="padding:20px;text-align:center;color:var(--red);font-size:13px;">Could not load Google Maps</div>';
    return;
  }

  _propMapMarkers.forEach(function(m){ m.setMap(null); });
  _propMapMarkers = [];

  if (!_propMapInstance) {
    _propMapInstance = new google.maps.Map(mapEl, {
      zoom: 11,
      center: {lat:26.4615, lng:-80.0728},
      mapTypeId: 'roadmap',
      styles:[
        {elementType:'geometry',stylers:[{color:'#1c2128'}]},
        {elementType:'labels.text.fill',stylers:[{color:'#adbac7'}]},
        {elementType:'labels.text.stroke',stylers:[{color:'#1c2128'}]},
        {featureType:'road',elementType:'geometry',stylers:[{color:'#22272e'}]},
        {featureType:'road',elementType:'geometry.stroke',stylers:[{color:'#2d333b'}]},
        {featureType:'water',elementType:'geometry',stylers:[{color:'#0d1117'}]},
        {featureType:'poi',stylers:[{visibility:'off'}]},
        {featureType:'transit',stylers:[{visibility:'off'}]}
      ],
      disableDefaultUI:false, zoomControl:true, streetViewControl:false, mapTypeControl:false
    });
  }

  var props = (state.properties||[]).filter(function(p){ return isListedCustomer(p) && p.address && !p.archived; });
  if (!props.length) {
    if (statusEl) statusEl.textContent = 'No properties with addresses yet';
    return;
  }

  var geocoder   = new google.maps.Geocoder();
  var bounds     = new google.maps.LatLngBounds();
  var placed     = 0;
  var toGeocode  = props.filter(function(p){ return p.lat == null || p.lng == null; });
  if (statusEl) statusEl.textContent = toGeocode.length
    ? 'Locating ' + toGeocode.length + ' of ' + props.length + ' properties…'
    : props.length + ' properties mapped';

  function placePin(prop, pos) {
    var flags = (state.flags||[]).filter(function(f){ return f.propId===prop.id && !f.resolved; });
    var color = flags.length ? '#f85149' : '#58a6ff';
    var pinSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="36" viewBox="0 0 28 36">'
      + '<path d="M14 0C6.268 0 0 6.268 0 14c0 10.5 14 22 14 22s14-11.5 14-22C28 6.268 21.732 0 14 0z" fill="' + color + '"/>'
      + '<circle cx="14" cy="14" r="8" fill="rgba(0,0,0,0.25)"/>'
      + '</svg>';
    var marker = new google.maps.Marker({
      position: pos, map: _propMapInstance, title: prop.name,
      icon: {
        url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(pinSvg),
        scaledSize: new google.maps.Size(28,36),
        anchor: new google.maps.Point(14,36)
      }
    });
    marker.addListener('click', function() { openPropMapCard(prop.id); });
    _propMapMarkers.push(marker);
    bounds.extend(pos);
    placed++;
    if (placed === props.length && !bounds.isEmpty()) {
      _propMapInstance.fitBounds(bounds);
    }
  }

  props.forEach(function(prop) {
    if (prop.lat != null && prop.lng != null) {
      placePin(prop, {lat: prop.lat, lng: prop.lng});
      return;
    }
    geocoder.geocode({address: prop.address + ', FL'}, function(results, status) {
      if (status === 'OK' && results[0]) {
        var loc = results[0].geometry.location;
        prop.lat = loc.lat();
        prop.lng = loc.lng();
        saveAndSync('properties', prop); // cache so we never re-geocode this one again
        placePin(prop, {lat: prop.lat, lng: prop.lng});
      } else {
        placed++;
      }
      if (statusEl) statusEl.textContent = placed + ' of ' + props.length + ' properties mapped';
    });
  });
}

// ── Route Map View ────────────────────────────────────────────────────────
var _routeMapInstance = null;
var _routeMapMarkers  = [];

function toggleRouteMap() {
  var pane  = document.getElementById('rp-map-pane');
  var panel = document.getElementById('route-panel');
  var btn   = document.getElementById('rp-map-btn');
  var isOpen = pane && pane.style.display !== 'none';
  if (isOpen) {
    pane.style.display = 'none';
    panel.classList.remove('map-open');
    if (btn) { btn.innerHTML = '<i class="ti ti-map"></i> Map'; btn.style.background='rgba(88,166,255,.12)'; btn.style.color='var(--blue)'; }
  } else {
    if (pane) pane.style.display = '';
    panel.classList.add('map-open');
    if (btn) { btn.innerHTML = '<i class="ti ti-list"></i> List'; btn.style.background='rgba(63,185,80,.12)'; btn.style.color='var(--green)'; }
    renderRouteMap(window._currentRouteMapId);
  }
}

async function renderRouteMap(routeId) {
  var r = (state.routes||[]).find(function(x){return x.id===routeId;});
  if (!r) return;
  var loadingEl = document.getElementById('rp-map-loading');
  var mapEl     = document.getElementById('rp-map');
  if (loadingEl) loadingEl.style.display = 'flex';

  // Wait for Google Maps API
  var attempts = 0;
  while (typeof google === 'undefined' && attempts < 20) {
    await new Promise(function(res){setTimeout(res,500);});
    attempts++;
  }
  if (typeof google === 'undefined') {
    if (loadingEl) loadingEl.innerHTML = '<div style="font-size:13px;color:var(--red);text-align:center;padding:20px;">Could not load Google Maps</div>';
    return;
  }

  // Clear old markers
  _routeMapMarkers.forEach(function(m){m.setMap(null);}); _routeMapMarkers = [];

  // Init or reuse map instance
  if (!_routeMapInstance || !mapEl.querySelector('canvas')) {
    _routeMapInstance = new google.maps.Map(mapEl, {
      zoom: 12,
      center: {lat:26.4615, lng:-80.0728},
      mapTypeId: 'roadmap',
      styles:[
        {elementType:'geometry',stylers:[{color:'#1c2128'}]},
        {elementType:'labels.text.fill',stylers:[{color:'#adbac7'}]},
        {elementType:'labels.text.stroke',stylers:[{color:'#1c2128'}]},
        {featureType:'road',elementType:'geometry',stylers:[{color:'#22272e'}]},
        {featureType:'road',elementType:'geometry.stroke',stylers:[{color:'#2d333b'}]},
        {featureType:'water',elementType:'geometry',stylers:[{color:'#0d1117'}]},
        {featureType:'poi',stylers:[{visibility:'off'}]},
        {featureType:'transit',stylers:[{visibility:'off'}]}
      ],
      disableDefaultUI:false, zoomControl:true, streetViewControl:false, mapTypeControl:false
    });
  }

  var geocoder   = new google.maps.Geocoder();
  var infoWindow = new google.maps.InfoWindow();
  var bounds     = new google.maps.LatLngBounds();
  var stops      = r.stops || [];
  var processed  = 0;

  if (!stops.length) {
    if (loadingEl) loadingEl.innerHTML = '<div style="font-size:13px;color:var(--text3);">No stops on this route</div>';
    return;
  }

  stops.forEach(function(s, i) {
    var prop = (state.properties||[]).find(function(p){return p.id===s.propId;});
    if (!prop || !prop.address) { processed++; checkDone(); return; }

    geocoder.geocode({address: prop.address + ', FL'}, function(results, status) {
      processed++;
      if (status === 'OK' && results[0]) {
        var pos   = results[0].geometry.location;
        var color = s.completed ? '#3fb950' : '#58a6ff';
        bounds.extend(pos);

        var pinSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="40" viewBox="0 0 32 40">'
          + '<path d="M16 0C7.163 0 0 7.163 0 16c0 12 16 24 16 24s16-12 16-24C32 7.163 24.837 0 16 0z" fill="' + color + '"/>'
          + '<circle cx="16" cy="16" r="10" fill="rgba(0,0,0,0.25)"/>'
          + '<text x="16" y="21" text-anchor="middle" font-family="Arial,sans-serif" font-size="12" font-weight="bold" fill="#fff">' + (i+1) + '</text>'
          + '</svg>';

        var marker = new google.maps.Marker({
          position: pos, map: _routeMapInstance, title: prop.name,
          icon: {
            url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(pinSvg),
            scaledSize: new google.maps.Size(32,40),
            anchor: new google.maps.Point(16,40)
          },
          zIndex: i+1
        });

        marker.addListener('click', function() {
          var flags = (state.flags||[]).filter(function(f){return f.propId===prop.id&&!f.resolved;});
          infoWindow.setContent(
            '<div style="font-family:-apple-system,sans-serif;min-width:180px;padding:4px;">'
            + '<div style="font-weight:700;font-size:14px;margin-bottom:4px;">' + (i+1) + '. ' + prop.name + '</div>'
            + '<div style="font-size:12px;color:#666;margin-bottom:6px;">' + (prop.address||'') + '</div>'
            + (s.completed
              ? '<div style="font-size:12px;color:#3fb950;font-weight:600;">✓ Done' + (s.completedBy?' · '+s.completedBy:'') + '</div>'
                + (s.completedServices&&s.completedServices.length?'<div style="font-size:11px;color:#666;">' + s.completedServices.join(', ') + '</div>':'')
              : '<div style="font-size:12px;color:#58a6ff;font-weight:600;">⏳ Pending</div>')
            + (flags.length?'<div style="font-size:12px;color:#f85149;margin-top:4px;">⚑ '+flags.length+' open flag'+(flags.length>1?'s':'')+'</div>':'')
            + '</div>'
          );
          infoWindow.open(_routeMapInstance, marker);
        });
        _routeMapMarkers.push(marker);
      }
      checkDone();
    });
  });

  function checkDone() {
    if (processed < stops.length) return;
    if (loadingEl) loadingEl.style.display = 'none';
    if (_routeMapMarkers.length) {
      _routeMapInstance.fitBounds(bounds);
      google.maps.event.addListenerOnce(_routeMapInstance, 'bounds_changed', function() {
        if (_routeMapInstance.getZoom() > 15) _routeMapInstance.setZoom(15);
      });
    }
  }
}



function getCrewStatusData() {
  var todayISO  = new Date().toISOString().slice(0,10);
  var todayName = new Date().toLocaleDateString('en-US',{weekday:'long'});
  var now       = new Date();

  return (state.crew||[]).map(function(c) {
    var route = (state.routes||[]).find(function(r) {
      return r.crewId === c.id && routeMatchesDate(r, todayISO, todayName);
    });
    if (!route) return { crew: c, route: null };

    var stops     = route.stops || [];
    var completed = stops.filter(function(s){ return s.completed; });
    var pending   = stops.filter(function(s){ return !s.completed; });
    var total     = stops.length;
    var doneCount = completed.length;
    var pct       = total ? Math.round((doneCount/total)*100) : 0;

    var lastStop = null, lastTime = null, minutesAgo = null;
    completed.forEach(function(s) {
      var t = s.completedAtISO ? new Date(s.completedAtISO) : (s.completedAt ? new Date(s.completedAt) : null);
      if (t && !isNaN(t) && (!lastTime || t > lastTime)) { lastTime = t; lastStop = s; }
    });
    if (lastTime) minutesAgo = Math.floor((now - lastTime) / 60000);

    var currentStop  = pending[0] || null;
    var currentProp  = currentStop ? (state.properties||[]).find(function(p){return p.id===currentStop.propId;}) : null;
    var lastProp     = lastStop    ? (state.properties||[]).find(function(p){return p.id===lastStop.propId;})    : null;
    var currentFlags = currentProp ? (state.flags||[]).filter(function(f){return f.propId===currentProp.id&&!f.resolved;}) : [];

    var status = 'gray';
    if (pct === 100) status = 'green';
    else if (doneCount > 0) {
      if      (minutesAgo === null || minutesAgo < 30) status = 'green';
      else if (minutesAgo < 90)                         status = 'yellow';
      else                                              status = 'red';
    }

    return { crew:c, route:route, total:total, doneCount:doneCount, pct:pct,
      lastStop:lastStop, lastProp:lastProp, lastTime:lastTime, minutesAgo:minutesAgo,
      currentStop:currentStop, currentProp:currentProp, currentFlags:currentFlags,
      status:status, truck:getTruckFromRoute(route.name) };
  }).filter(function(d){ return d.route; });
}

function formatMinutesAgo(min) {
  if (min === null || min === undefined || min < 1) return 'Just now';
  if (min < 60) return min + 'm ago';
  return Math.floor(min/60) + 'h ' + (min%60) + 'm ago';
}

function renderCrewStatusCard() {
  var card = document.getElementById('dash-crew-status-card');
  var el   = document.getElementById('dash-crew-status');
  if (!card || !el) return;
  var data = getCrewStatusData();
  if (!data.length || state.role !== 'manager') { card.style.display = 'none'; return; }
  card.style.display = '';
  var sColors = { green:'var(--green)', yellow:'var(--yellow)', red:'var(--red)', gray:'var(--text3)' };
  el.innerHTML = data.map(function(d) {
    var col = sColors[d.status];
    return '<div onclick="openDashCrewRoute(\'' + d.route.id + '\')" style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--border);cursor:pointer;transition:background .1s;" onmouseover="this.style.background=\'var(--bg3)\'" onmouseout="this.style.background=\'\'">'
      + '<div style="width:7px;height:7px;border-radius:50%;background:' + col + ';flex-shrink:0;' + (d.status==='green'?'animation:pulse 2s infinite;':'') + '"></div>'
      + '<div style="width:30px;height:30px;border-radius:8px;background:rgba(63,185,80,.1);display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;color:var(--green);flex-shrink:0;">' + (d.crew.name||'?')[0].toUpperCase() + '</div>'
      + '<div style="flex:1;min-width:0;">'
        + '<div style="font-size:13px;font-weight:600;color:var(--text);">' + d.crew.name + (d.truck?' <span style="color:var(--text3);font-weight:400;">'+d.truck+'</span>':'') + '</div>'
        + '<div style="font-size:11px;color:var(--text3);">' + (d.currentProp?'→ '+d.currentProp.name : d.pct===100?'✓ All done':'Not started') + (d.minutesAgo!==null?' · '+formatMinutesAgo(d.minutesAgo):'') + '</div>'
      + '</div>'
      + '<div style="text-align:right;flex-shrink:0;">'
        + '<div style="font-size:12px;font-weight:700;color:' + col + ';">' + d.doneCount + '/' + d.total + '</div>'
        + '<div style="width:48px;height:3px;background:var(--bg4);border-radius:3px;margin-top:4px;overflow:hidden;">'
          + '<div style="height:100%;width:' + d.pct + '%;background:' + col + ';border-radius:3px;"></div>'
        + '</div>'
      + '</div>'
    + '</div>';
  }).join('');
}

function openDashCrewRoute(routeId) {
  // Switch to routes tab, show the day for this route, open the detail panel
  switchTab('routes');
  var r = (state.routes||[]).find(function(x){return x.id===routeId;});
  if (!r) return;
  var dateISO = r.date || new Date().toISOString().slice(0,10);
  window._routesCalYear  = new Date(dateISO+'T12:00:00').getFullYear();
  window._routesCalMonth = new Date(dateISO+'T12:00:00').getMonth();
  routesShowDay(dateISO);
  setTimeout(function(){ openRouteDetail(routeId); }, 100);
}

function openDashStopsList(completedOnly) {
  var todayISO  = new Date().toISOString().slice(0,10);
  var todayName = new Date().toLocaleDateString('en-US',{weekday:'long'});
  var todayRoutes = (state.routes||[]).filter(function(r){
    return routeMatchesDate(r, todayISO, todayName);
  });

  var ex = document.getElementById('dash-stops-sheet'); if(ex) ex.remove();
  var sheet = document.createElement('div');
  sheet.id = 'dash-stops-sheet';
  sheet.style.cssText = 'position:fixed;inset:0;z-index:5000;background:var(--bg);overflow-y:auto;';

  var totalStops = 0, doneStops = 0;
  var html = '<div style="max-width:680px;margin:0 auto;padding:20px 16px 80px;">'
    + '<div style="display:flex;align-items:center;gap:12px;margin-bottom:20px;">'
      + '<button onclick="document.getElementById(\'dash-stops-sheet\').remove()" style="padding:8px 14px;background:var(--bg3);border:1px solid var(--border2);border-radius:8px;color:var(--text2);cursor:pointer;font-size:13px;font-weight:600;">← Back</button>'
      + '<div>'
        + '<div style="font-size:18px;font-weight:800;">' + (completedOnly ? '✓ Completed Stops' : 'All Stops Today') + '</div>'
        + '<div style="font-size:12px;color:var(--text3);margin-top:2px;">' + new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'}) + '</div>'
      + '</div>'
    + '</div>';

  if (!todayRoutes.length) {
    html += '<div class="card" style="text-align:center;color:var(--text4);padding:30px;">No routes scheduled today</div>';
  } else {
    todayRoutes.forEach(function(r) {
      var crew = (state.crew||[]).find(function(c){return c.id===r.crewId;});
      var stops = (r.stops||[]).filter(function(s){
        return completedOnly ? s.completed : true;
      });
      if (!stops.length) return;
      totalStops += stops.length;
      doneStops  += stops.filter(function(s){return s.completed;}).length;

      html += '<div style="margin-bottom:16px;">'
        + '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;padding:8px 12px;background:var(--bg2);border-radius:10px;border:1px solid var(--border);">'
          + '<div style="font-size:14px;font-weight:800;">' + r.name + '</div>'
          + (crew ? '<div style="font-size:12px;color:var(--text3);">· ' + crew.name + '</div>' : '')
          + '<div style="margin-left:auto;font-size:12px;color:var(--text3);">' + stops.filter(function(s){return s.completed;}).length + '/' + (r.stops||[]).length + ' done</div>'
        + '</div>';

      stops.forEach(function(s, i) {
        var prop = (state.properties||[]).find(function(p){return p.id===s.propId;});
        var stopId = r.id + '_' + s.propId;
        if (s.completed) {
          // Completed — expandable with photo
          html += '<div style="background:var(--bg2);border-radius:10px;margin-bottom:6px;border:1px solid var(--border);border-left:3px solid var(--green);overflow:hidden;">'
            + '<div onclick="document.getElementById(\'stop-exp-' + stopId + '\').style.display=document.getElementById(\'stop-exp-' + stopId + '\').style.display===\'none\'?\'block\':\'none\'" style="display:flex;align-items:center;gap:12px;padding:10px 14px;cursor:pointer;">'
              + '<div style="width:24px;height:24px;border-radius:50%;background:var(--green3);border:2px solid var(--green);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:#fff;flex-shrink:0;">✓</div>'
              + '<div style="flex:1;min-width:0;">'
                + '<div style="font-size:13px;font-weight:700;">' + (prop?prop.name:'Unknown') + '</div>'
                + '<div style="font-size:11px;color:var(--text3);">' + (prop?prop.address:'') + '</div>'
                + (s.completedBy ? '<div style="font-size:10px;color:var(--green);margin-top:2px;">✓ by ' + s.completedBy + (s.completedAt?' · '+s.completedAt:'') + '</div>' : '')
                + (s.completedServices&&s.completedServices.length ? '<div style="font-size:10px;color:var(--text3);">' + s.completedServices.join(', ') + '</div>' : '')
              + '</div>'
              + '<div style="display:flex;align-items:center;gap:8px;">'
                + ((s.completedPhoto || s.completedPhotoFront || s.completedPhotoBack) ? '<i class="ti ti-photo" style="font-size:14px;color:var(--text3);"></i>' : '')
                + '<span class="badge badge-green">Done</span>'
              + '</div>'
            + '</div>'
            // Expandable section with photo
            + '<div id="stop-exp-' + stopId + '" style="display:none;padding:0 14px 12px;">'
              + ((typeof StopYardPhotos !== 'undefined' && (s.completedPhoto || s.completedPhotoFront || s.completedPhotoBack))
                ? StopYardPhotos.stopPhotosHtml(s, { lang: 'en', name: prop ? prop.name : '' })
                : (s.completedPhoto
                ? '<img src="' + s.completedPhoto + '" referrerpolicy="no-referrer" onclick="openPhoto(\'' + s.completedPhoto + '\',\'' + (prop?prop.name:'') + ' — Completion Photo\')" style="width:100%;height:auto;border-radius:8px;cursor:zoom-in;display:block;margin-bottom:6px;" onerror="this.style.display=\'none\'"/>'
                : '<div style="font-size:12px;color:var(--text4);padding:8px 0;">No photo for this stop</div>'))
              + (s.completedNotes ? '<div style="font-size:12px;color:var(--text2);margin-top:4px;font-style:italic;">"' + s.completedNotes + '"</div>' : '')
            + '</div>'
          + '</div>';
        } else {
          // Pending — tap to go to route
          html += '<div onclick="openDashCrewRoute(\'' + r.id + '\')" style="display:flex;align-items:center;gap:12px;padding:10px 14px;background:var(--bg2);border-radius:10px;margin-bottom:6px;border:1px solid var(--border);border-left:3px solid var(--border2);cursor:pointer;">'
            + '<div style="width:24px;height:24px;border-radius:50%;background:var(--bg4);border:2px solid var(--border2);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:var(--text3);flex-shrink:0;">' + (i+1) + '</div>'
            + '<div style="flex:1;min-width:0;">'
              + '<div style="font-size:13px;font-weight:700;">' + (prop?prop.name:'Unknown') + '</div>'
              + '<div style="font-size:11px;color:var(--text3);">' + (prop?prop.address:'') + '</div>'
            + '</div>'
            + '<span class="badge badge-blue">Pending</span>'
          + '</div>';
        }
      });
      html += '</div>';
    });
  }
  html += '</div>';
  sheet.innerHTML = html;
  document.body.appendChild(sheet);
  setTimeout(function() { patchFirebaseImages(sheet); }, 150);
}

function openDispatchBoard() {
  var ex = document.getElementById('dispatch-board');
  if (ex) { clearInterval(ex._interval); ex.remove(); return; }
  var board = document.createElement('div');
  board.id = 'dispatch-board';
  board.style.cssText = 'position:fixed;inset:0;z-index:5000;background:var(--bg);overflow-y:auto;-webkit-overflow-scrolling:touch;';

  function render() {
    var data    = getCrewStatusData();
    var sColors = { green:'var(--green)', yellow:'var(--yellow)', red:'var(--red)', gray:'var(--border2)' };
    var sLabels = { green:'Active', yellow:'Idle', red:'Overdue', gray:'Not Started' };

    var html = '<div style="max-width:1100px;margin:0 auto;padding:20px 16px 60px;">'
      + '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:20px;">'
        + '<div><div style="font-size:20px;font-weight:700;color:var(--text);">Dispatch Board</div>'
          + '<div style="font-size:11px;color:var(--text3);margin-top:2px;">'
            + new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'})
            + ' <span style="display:inline-block;width:5px;height:5px;border-radius:50%;background:var(--green);animation:pulse 2s infinite;vertical-align:middle;margin:0 4px;"></span> Live'
          + '</div>'
        + '</div>'
        + '<button onclick="openDispatchBoard()" style="padding:8px 16px;background:var(--bg3);border:1px solid var(--border2);border-radius:8px;color:var(--text2);cursor:pointer;font-size:13px;font-weight:600;">✕ Close</button>'
      + '</div>';

    if (!data.length) {
      html += '<div style="text-align:center;color:var(--text4);padding:60px 20px;font-size:14px;">No routes assigned today. Routes will appear here when crew members are assigned.</div>';
    } else {
      html += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px;">';
      data.forEach(function(d) {
        var col = sColors[d.status];
        var lbl = sLabels[d.status];
        var badgeBg  = col.replace('var(--','').replace(')','');
        html += '<div style="background:var(--bg2);border-radius:12px;border:1px solid var(--border);border-top:3px solid ' + col + ';padding:16px;">'
          + '<div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;">'
            + '<div style="width:40px;height:40px;border-radius:10px;background:rgba(63,185,80,.1);display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:700;color:var(--green);">' + (d.crew.name||'?')[0].toUpperCase() + '</div>'
            + '<div style="flex:1;">'
              + '<div style="font-size:15px;font-weight:700;color:var(--text);">' + d.crew.name + '</div>'
              + '<div style="font-size:11px;color:var(--text3);">' + (d.route.name||'') + '</div>'
            + '</div>'
            + '<span style="font-size:10px;font-weight:700;padding:3px 9px;border-radius:20px;letter-spacing:.5px;background:' + col + '1a;color:' + col + ';border:1px solid ' + col + '40;">' + lbl + '</span>'
          + '</div>'
          + '<div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text3);margin-bottom:4px;">'
            + '<span>' + d.doneCount + ' of ' + d.total + ' stops</span>'
            + '<span style="color:' + col + ';font-weight:700;">' + d.pct + '%</span>'
          + '</div>'
          + '<div style="height:7px;background:var(--bg4);border-radius:7px;overflow:hidden;margin-bottom:14px;">'
            + '<div style="height:100%;width:' + d.pct + '%;background:' + col + ';border-radius:7px;transition:width .5s;"></div>'
          + '</div>'
          + '<div style="background:var(--bg3);border-radius:8px;padding:10px;margin-bottom:8px;">'
            + '<div style="font-size:9px;font-weight:700;color:var(--text3);letter-spacing:1.5px;text-transform:uppercase;margin-bottom:5px;">CURRENT STOP</div>'
            + (d.currentProp
              ? '<div style="font-size:13px;font-weight:600;color:var(--text);">' + d.currentProp.name + '</div>'
                + '<div style="font-size:11px;color:var(--text3);margin-top:2px;">' + (d.currentProp.address||'') + '</div>'
                + (d.currentFlags.length ? '<div style="margin-top:6px;font-size:11px;font-weight:700;color:var(--red);">⚑ ' + d.currentFlags.length + ' open flag' + (d.currentFlags.length>1?'s':'') + ' — ' + d.currentFlags.map(function(f){return f.service;}).join(', ') + '</div>' : '<div style="font-size:11px;color:var(--green);margin-top:4px;">✓ No open flags</div>')
              : '<div style="font-size:12px;color:var(--text4);">' + (d.pct===100?'✓ Route complete':'—') + '</div>')
          + '</div>'
          + '<div style="display:flex;justify-content:space-between;align-items:center;">'
            + '<div style="font-size:11px;color:var(--text3);">' + (d.lastProp ? '✓ Last: <strong style="color:var(--text2);">' + d.lastProp.name + '</strong>' : 'No stops completed yet') + '</div>'
            + '<div style="font-size:12px;font-weight:700;color:' + col + ';">' + (d.minutesAgo!==null ? formatMinutesAgo(d.minutesAgo) : d.pct===100?'Done ✓':'—') + '</div>'
          + '</div>'
        + '</div>';
      });
      html += '</div>';
    }
    html += '</div>';
    board.innerHTML = html;
  }

  render();
  document.body.appendChild(board);
  board._interval = setInterval(function() {
    if (!document.getElementById('dispatch-board')) { clearInterval(board._interval); return; }
    render();
  }, 30000);
}

// ── Property Visit Checklist ─────────────────────────────────────────────
function openAddChecklistItem(propId) {
  var p = (state.properties||[]).find(function(x){return x.id===propId;});
  if (!p) return;
  var ex = document.getElementById('checklist-add-modal'); if(ex) ex.remove();

  var modal = document.createElement('div');
  modal.id = 'checklist-add-modal';
  modal.style.cssText = 'position:fixed;inset:0;z-index:99000;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px;';
  modal.innerHTML = '<div style="width:100%;max-width:400px;background:var(--bg2);border-radius:16px;padding:20px;">'
    + '<div style="font-size:16px;font-weight:800;margin-bottom:14px;">Add Checklist Item</div>'
    + '<div style="font-size:11px;color:var(--text3);margin-bottom:6px;font-weight:700;letter-spacing:1px;">INSTRUCTION TEXT</div>'
    + '<textarea id="cli-text" class="inp" rows="3" placeholder="e.g. Close the side gate before leaving — take a photo to confirm" style="margin-bottom:12px;"></textarea>'
    + '<div style="display:flex;align-items:center;gap:10px;margin-bottom:16px;padding:10px 12px;background:var(--bg3);border-radius:10px;">'
      + '<input type="checkbox" id="cli-photo" style="width:18px;height:18px;accent-color:var(--green);cursor:pointer;"/>'
      + '<label for="cli-photo" style="font-size:13px;font-weight:600;cursor:pointer;">Require a photo to confirm</label>'
    + '</div>'
    + '<div style="display:flex;gap:8px;">'
      + '<button onclick="saveChecklistItem(\'' + propId + '\')" class="btn btn-green" style="flex:1;font-size:13px;">Add Item</button>'
      + '<button onclick="document.getElementById(\'checklist-add-modal\').remove()" style="flex:1;padding:12px;background:var(--bg3);border:1px solid var(--border2);border-radius:10px;color:var(--text2);cursor:pointer;font-size:13px;font-weight:600;">Cancel</button>'
    + '</div>'
  + '</div>';
  modal.addEventListener('click', function(e){ if(e.target===modal) modal.remove(); });
  document.body.appendChild(modal);
  setTimeout(function(){ var t=document.getElementById('cli-text'); if(t) t.focus(); }, 100);
}

function saveChecklistItem(propId) {
  var text = (document.getElementById('cli-text')?.value||'').trim();
  if (!text) { toast('Enter an instruction'); return; }
  var requiresPhoto = document.getElementById('cli-photo')?.checked || false;
  var p = (state.properties||[]).find(function(x){return x.id===propId;});
  if (!p) return;
  if (!p.checklist) p.checklist = [];
  p.checklist.push({ id: uid(), text: text, requiresPhoto: requiresPhoto });
  saveAndSync('properties', p);
  save();
  document.getElementById('checklist-add-modal')?.remove();
  openPropDetail(propId); // refresh detail panel
  toast('Checklist item added ✓');
}

function removeChecklistItem(propId, idx) {
  var p = (state.properties||[]).find(function(x){return x.id===propId;});
  if (!p || !p.checklist) return;
  p.checklist.splice(idx, 1);
  saveAndSync('properties', p);
  save();
  openPropDetail(propId);
  toast('Removed ✓');
}


const PERIODIC_SERVICES = ['Trim Shrubs', 'Weed Control', 'Fertilize', 'Irrigation Check'];

// Check which periodic services have already been done this month for a property
function getPeriodicDoneThisMonth(propId) {
  var prop = (state.properties||[]).find(function(p){return p.id===propId;});
  if (!prop || !prop.serviceLog) return [];
  var now = new Date();
  var thisMonth = now.getMonth();
  var thisYear  = now.getFullYear();
  var done = new Set();
  (prop.serviceLog||[]).forEach(function(entry) {
    var d = new Date(entry.date);
    if (isNaN(d.getTime())) return;
    if (d.getMonth() === thisMonth && d.getFullYear() === thisYear) {
      (entry.services||[]).forEach(function(sv) { done.add(sv); });
    }
  });
  return Array.from(done);
}

// Determine if this is the last scheduled visit this month for a property
function isLastVisitThisMonth(routeId, propId) {
  var now = new Date();
  var thisMonth = now.getMonth();
  var thisYear  = now.getFullYear();
  var today     = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // Find all routes that include this property
  var routes = (state.routes||[]).filter(function(r) {
    return (r.stops||[]).some(function(s){return s.propId===propId;});
  });

  // Get the day name for each route
  var dayNames = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

  // Find all future dates this month where this property is scheduled
  var futureVisits = [];
  routes.forEach(function(r) {
    var routeDay = r.day; // e.g. "Monday"
    var dayIdx = dayNames.indexOf(routeDay);
    if (dayIdx === -1) return;
    // Walk through rest of month to find matching days
    var d = new Date(today.getTime() + 24*60*60*1000); // start from tomorrow
    while (d.getMonth() === thisMonth && d.getFullYear() === thisYear) {
      if (d.getDay() === dayIdx) futureVisits.push(new Date(d));
      d = new Date(d.getTime() + 24*60*60*1000);
    }
  });

  // If no future visits this month — this IS the last visit
  return futureVisits.length === 0;
}

// Returns list of periodic services that need to be flagged on this visit
// (periodic, assigned to this property, not done this month, last visit of month)
function getRequiredPeriodicServices(routeId, propId) {
  if (!isLastVisitThisMonth(routeId, propId)) return [];
  var prop = (state.properties||[]).find(function(p){return p.id===propId;});
  if (!prop) return [];
  var propServices = prop.services || [];
  var doneThisMonth = getPeriodicDoneThisMonth(propId);
  return PERIODIC_SERVICES.filter(function(svc) {
    return propServices.includes(svc) && !doneThisMonth.includes(svc);
  });
}

function toggleService(routeId, propId, svc, checked) {
  const r = state.routes.find(x => x.id === routeId);
  const s = r?.stops?.find(x => x.propId === propId);
  if (!s) return;
  if (!s.completedServices) s.completedServices = [];
  if (checked) { if(!s.completedServices.includes(svc)) s.completedServices.push(svc); }
  else { s.completedServices = s.completedServices.filter(x=>x!==svc); }
  save();
}

// ── Reschedule a route (e.g. moving a route to another day when a truck is
// down) ─────────────────────────────────────────────────────────────────
function openRescheduleRoute(routeId) {
  var r = state.routes.find(function(x){ return x.id === routeId; });
  if (!r) return;

  // If the route name follows the usual "M/D T#" convention, suggest an
  // updated name matching the new date — but this is just a suggestion,
  // fully editable, never forced.
  var nameMatch = /^(\d{1,2}\/\d{1,2})(\s+.*)$/.exec(r.name || '');
  var nameSuffix = nameMatch ? nameMatch[2] : '';

  var ex = document.getElementById('reschedule-sheet'); if (ex) ex.remove();
  var sheet = document.createElement('div');
  sheet.id = 'reschedule-sheet';
  sheet.className = 'overlay open';
  sheet.innerHTML = '<div class="sheet">'
    + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">'
      + '<div class="sheet-title" style="margin-bottom:0;">📅 Reschedule Route</div>'
      + '<button onclick="document.getElementById(\'reschedule-sheet\').remove()" style="background:none;border:none;color:var(--text3);font-size:24px;cursor:pointer;">✕</button>'
    + '</div>'
    + '<div style="font-size:13px;color:var(--text3);margin-bottom:16px;"><strong>' + r.name + '</strong>' + (r.crewId ? ' (' + ((state.crew||[]).find(function(c){return c.id===r.crewId;})?.name||'') + ')' : '') + '</div>'

    + '<div style="font-size:11px;font-weight:700;color:var(--text3);margin-bottom:6px;">ACTION</div>'
    + '<div style="display:flex;gap:8px;margin-bottom:16px;">'
      + '<button id="resched-mode-move" onclick="reschedSetMode(\'move\')" style="flex:1;padding:11px 8px;border-radius:10px;font-size:13px;font-weight:700;cursor:pointer;border:2px solid var(--blue);background:rgba(88,166,255,.12);color:var(--blue);">Move<div style="font-size:10px;font-weight:400;color:var(--text3);margin-top:2px;">Off the old day entirely</div></button>'
      + '<button id="resched-mode-dup" onclick="reschedSetMode(\'duplicate\')" style="flex:1;padding:11px 8px;border-radius:10px;font-size:13px;font-weight:700;cursor:pointer;border:2px solid var(--border2);background:var(--bg3);color:var(--text2);">Duplicate<div style="font-size:10px;font-weight:400;color:var(--text3);margin-top:2px;">Keep original, add a copy</div></button>'
    + '</div>'

    + '<div id="resched-explain" style="font-size:12px;color:var(--text3);margin-bottom:14px;">Stays off ' + (r.day||'its original day') + ' — stops and completion progress move with it, nothing left behind.</div>'
    + '<div style="font-size:11px;font-weight:700;color:var(--text3);margin-bottom:4px;">NEW DATE</div>'
    + '<input type="date" class="inp" id="resched-date" value="' + formatDateForInput(r.date || '') + '" style="color-scheme:dark;margin-bottom:14px;"/>'
    + '<div style="font-size:11px;font-weight:700;color:var(--text3);margin-bottom:4px;">ROUTE NAME</div>'
    + '<input type="text" class="inp" id="resched-name" value="' + r.name + '" style="margin-bottom:6px;"/>'
    + (nameSuffix ? '<div style="font-size:11px;color:var(--text4);margin-bottom:14px;">💡 <span onclick="document.getElementById(\'resched-name\').value=resched_suggestName();" style="color:var(--blue);cursor:pointer;text-decoration:underline;">Update name to match new date</span></div>' : '<div style="margin-bottom:14px;"></div>')
    + '<button class="btn btn-green" style="width:100%;" id="resched-save-btn" onclick="saveRescheduleRoute(\'' + routeId + '\')">Move Route</button>'
  + '</div>';
  document.body.appendChild(sheet);

  window._reschedMode = 'move';

  window.reschedSetMode = function(mode) {
    window._reschedMode = mode;
    var moveBtn = document.getElementById('resched-mode-move');
    var dupBtn  = document.getElementById('resched-mode-dup');
    var explain = document.getElementById('resched-explain');
    var saveBtn = document.getElementById('resched-save-btn');
    if (mode === 'move') {
      moveBtn.style.border = '2px solid var(--blue)'; moveBtn.style.background = 'rgba(88,166,255,.12)'; moveBtn.style.color = 'var(--blue)';
      dupBtn.style.border  = '2px solid var(--border2)'; dupBtn.style.background = 'var(--bg3)'; dupBtn.style.color = 'var(--text2)';
      explain.textContent = 'Stays off ' + (r.day||'its original day') + ' — stops and completion progress move with it, nothing left behind.';
      saveBtn.textContent = 'Move Route';
    } else {
      dupBtn.style.border  = '2px solid var(--blue)'; dupBtn.style.background = 'rgba(88,166,255,.12)'; dupBtn.style.color = 'var(--blue)';
      moveBtn.style.border = '2px solid var(--border2)'; moveBtn.style.background = 'var(--bg3)'; moveBtn.style.color = 'var(--text2)';
      explain.textContent = 'The original stays on ' + (r.day||'its day') + ' exactly as-is. A new copy is created for the new date, with its stops reset to not-yet-completed.';
      saveBtn.textContent = 'Duplicate Route';
    }
  };

  window.resched_suggestName = function() {
    var dateVal = document.getElementById('resched-date').value;
    if (!dateVal) return document.getElementById('resched-name').value;
    var d = parseLocalDate(dateVal);
    var md = (d.getMonth()+1) + '/' + d.getDate();
    return md + nameSuffix;
  };
}

function saveRescheduleRoute(routeId) {
  var r = state.routes.find(function(x){ return x.id === routeId; });
  if (!r) return;
  var dateVal = document.getElementById('resched-date').value;
  var newName = document.getElementById('resched-name').value.trim();
  if (!dateVal) { toast('Pick a date'); return; }
  var d = parseLocalDate(dateVal);
  var mode = window._reschedMode || 'move';

  if (mode === 'duplicate') {
    // Original stays untouched on its own day. New route is a fresh copy —
    // same stops/services/checklist, but reset to not-yet-completed since
    // this is a new, not-yet-run instance on a different date.
    var copy = JSON.parse(JSON.stringify(r));
    copy.id = uid();
    copy.date = dateVal;
    copy.day  = d.toLocaleDateString('en-US', { weekday: 'long' });
    copy.name = newName || r.name;
    (copy.stops||[]).forEach(function(s) {
      s.completed = false; s.completedAtISO = ''; s.completedPhoto = ''; s.completedPhotoFront = ''; s.completedPhotoBack = '';
      s.completedServices = []; s.navigateTappedAtISO = ''; s.estimatedDriveMinutes = null; s.estimatedArrivalAtISO = '';
    });
    state.routes.push(copy);
    saveAndSync('routes', copy);
    document.getElementById('reschedule-sheet')?.remove();
    openRouteDetail(copy.id);
    renderRoutes();
    renderDashboard();
    toast('✓ Duplicated to ' + d.toLocaleDateString('en-US',{month:'short',day:'numeric'}) + ' — original untouched');
    return;
  }

  r.date = dateVal; // yyyy-mm-dd, matches todayISO comparisons used throughout the app
  r.day  = d.toLocaleDateString('en-US', { weekday: 'long' }); // keep day name in sync with the actual date
  if (newName) r.name = newName;
  saveAndSync('routes', r);
  document.getElementById('reschedule-sheet')?.remove();
  openRouteDetail(routeId);
  renderRoutes();
  renderDashboard();
  toast('✓ Route moved to ' + d.toLocaleDateString('en-US',{month:'short',day:'numeric'}));
}

function deleteRoute(id) {
  if (!confirm('Delete this route?')) return;
  state.routes = state.routes.filter(r => r.id !== id);
  save();
  gsDelete('routes', id);
  closePanel('route-panel');
  renderRoutes();
  renderDashboard();
  toast('Route deleted');
}

function openAddRoute() {
  // Populate crew select
  const sel = document.getElementById('nr-crew');
  sel.innerHTML = '<option value="">Assign crew member...</option>' +
    state.crew.map(c => `<option value="${c.id}">${c.name}</option>`).join('');

  // Selection state — persists across searches
  const _selectedIds = new Set();

  const sortedProps = [...state.properties].filter(isListedCustomer).sort((a,b) => (a.name||'').localeCompare(b.name||''));

  function renderChips() {
    const el = document.getElementById('nr-selected-chips');
    if (!_selectedIds.size) { el.innerHTML = ''; return; }
    el.innerHTML = '<div style="font-size:11px;font-weight:700;color:var(--green);margin-bottom:2px;width:100%;">✓ ' + _selectedIds.size + ' selected</div>'
      + [..._selectedIds].map(id => {
          const p = sortedProps.find(x => x.id === id);
          if (!p) return '';
          return '<div style="display:flex;align-items:center;gap:4px;background:rgba(74,222,128,.12);border:1px solid rgba(74,222,128,.3);border-radius:20px;padding:3px 10px;font-size:11px;font-weight:700;color:var(--green);">'
            + p.name
            + '<span onclick="window._nrDeselect(\'' + id + '\')" style="cursor:pointer;margin-left:4px;opacity:.7;">✕</span>'
            + '</div>';
        }).join('');
  }

  window._nrDeselect = function(id) {
    _selectedIds.delete(id);
    renderChips();
    renderList(document.getElementById('nr-prop-search').value);
  };

  function renderList(query) {
    const listEl = document.getElementById('nr-prop-list');
    if (!sortedProps.length) {
      listEl.innerHTML = '<div style="font-size:13px;color:var(--text4);padding:12px;">Add properties first</div>';
      return;
    }
    const q = (query || '').toLowerCase().trim();
    const filtered = q
      ? sortedProps.filter(p =>
          (p.name||'').toLowerCase().includes(q) ||
          (p.address||'').toLowerCase().includes(q))
      : sortedProps;

    if (!filtered.length) {
      listEl.innerHTML = '<div style="font-size:13px;color:var(--text4);padding:12px;text-align:center;">No properties match "' + query + '"</div>';
      return;
    }

    listEl.innerHTML = '';
    filtered.forEach(function(p) {
      const isSel = _selectedIds.has(p.id);
      const row = document.createElement('div');
      row.dataset.propId = p.id;
      row.style.cssText = 'display:flex;align-items:center;gap:12px;padding:10px 12px;border-bottom:1px solid var(--border);cursor:pointer;transition:background .1s;'
        + (isSel ? 'background:rgba(74,222,128,.06);' : '');
      row.innerHTML =
        '<div style="width:22px;height:22px;border-radius:6px;border:2px solid '+(isSel?'var(--green)':'var(--border2)')+';background:'+(isSel?'var(--green3)':'var(--bg4)')+';display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:13px;color:#fff;font-weight:800;">'
          + (isSel ? '✓' : '') +
        '</div>'
        + '<div style="flex:1;min-width:0;">'
          + '<div style="font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + p.name + '</div>'
          + '<div style="font-size:11px;color:var(--text3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + (p.address||'') + '</div>'
        + '</div>';
      row.onclick = function() {
        if (_selectedIds.has(p.id)) { _selectedIds.delete(p.id); }
        else { _selectedIds.add(p.id); }
        renderChips();
        renderList(document.getElementById('nr-prop-search').value);
        // Restore scroll position
        var scrollTop = listEl.scrollTop;
        requestAnimationFrame(function() { listEl.scrollTop = scrollTop; });
      };
      listEl.appendChild(row);
    });
  }

  // Wire search input
  const searchInp = document.getElementById('nr-prop-search');
  searchInp.value = '';
  searchInp.oninput = function() { renderList(this.value); };

  // Initial render
  renderChips();
  renderList('');

  // Store selected IDs reference so saveRoute can access it
  document.getElementById('add-route-overlay')._selectedIds = _selectedIds;

  // Pre-fill date with currently selected date or today
  var dateInp = document.getElementById('nr-date');
  if (dateInp) dateInp.value = state.routeDate || new Date().toISOString().slice(0,10);

  openOverlay('add-route-overlay');
}

function saveRoute() {
  const name = document.getElementById('nr-name').value.trim();
  if (!name) { toast('Enter a route name'); return; }

  const dateVal = document.getElementById('nr-date').value;
  if (!dateVal) { toast('Select a date for this route'); return; }
  const dayName = new Date(dateVal + 'T12:00:00').toLocaleDateString('en-US',{weekday:'long'});

  // Get selected IDs from the overlay's stored reference
  const overlay = document.getElementById('add-route-overlay');
  const selectedIds = overlay._selectedIds ? [...overlay._selectedIds] : [];

  const newRoute = {
    id: uid(), name, date: dateVal, day: dayName,
    crewId: document.getElementById('nr-crew').value,
    status: 'Scheduled', optimized: false,
    stops: selectedIds.map(pid => ({ propId: pid, completed: false, completedServices: [], photos: [], notes:'' }))
  };
  var crewCountRaw = parseInt((document.getElementById('nr-crew-count') || {}).value, 10);
  if (crewCountRaw > 0 && crewCountRaw <= 30) newRoute.crewCount = crewCountRaw;
  state.routes.push(newRoute);
  saveAndSync('routes', newRoute);
  save();
  closeOverlay('add-route-overlay');
  document.getElementById('nr-name').value = '';
  document.getElementById('nr-prop-search').value = '';
  state.routeDate = dateVal;
  // Update calendar month to show the new route's month
  var d = new Date(dateVal + 'T12:00:00');
  window._routesCalYear  = d.getFullYear();
  window._routesCalMonth = d.getMonth();
  if (state.currentTab === 'routes') routesShowDay(dateVal);
  renderDashboard();
  toast('Route created with ' + selectedIds.length + ' stop' + (selectedIds.length !== 1 ? 's' : '') + ' ✓');
}

// ─── PROPERTIES ───────────────────────────────────────────────────────────
function setPropView(view) {
  window._propView = view;
  renderProperties();
}

function escHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Crew property list. Reads propertyDirectory only — never state.properties —
// so phone, notes, gate codes, frequency, rates, and community units cannot
// show up here even if those fields are still on the properties doc.
function renderCrewPropertyDirectory() {
  var btns = document.getElementById('prop-header-btns');
  if (btns) btns.innerHTML = '';
  var bulk = document.getElementById('prop-bulk-bar');
  if (bulk) bulk.style.display = 'none';
  var pills = document.getElementById('prop-view-pills');
  if (pills) pills.style.display = 'none';
  var list = document.getElementById('properties-list');
  var countEl = document.getElementById('prop-count');
  if (!list) return;
  if (!crewCanViewPropertyList()) {
    list.innerHTML = '';
    if (countEl) countEl.textContent = '';
    return;
  }
  if (window._propertyDirectoryUnreadable) {
    list.innerHTML = '<div class="card" style="text-align:center;color:var(--text3);font-size:13px;line-height:1.5;padding:16px;">' + t('Property list is not available yet.') + '</div>';
    if (countEl) countEl.textContent = '';
    return;
  }
  var q = ((document.getElementById('prop-search') || {}).value || '').toLowerCase().trim();
  var rows = crewPropertyRows().filter(function(p) {
    if (!q) return true;
    return p.name.toLowerCase().indexOf(q) !== -1 || p.address.toLowerCase().indexOf(q) !== -1;
  }).sort(function(a, b) { return a.name.localeCompare(b.name); });
  if (!rows.length) {
    list.innerHTML = '<div class="card" style="text-align:center;color:var(--text4);font-size:13px;padding:16px;">' + t(q ? 'No matching properties.' : 'No properties on the list yet.') + '</div>';
    if (countEl) countEl.textContent = t('Name and address only');
    return;
  }
  if (countEl) countEl.textContent = rows.length + ' · ' + t('Name and address only');
  list.innerHTML = rows.map(function(p) {
    return '<div style="display:flex;align-items:center;gap:10px;border-radius:10px;background:var(--bg2);border:1px solid var(--border);margin-bottom:6px;padding:10px 12px;">'
      + '<div style="width:36px;height:36px;border-radius:8px;background:rgba(63,185,80,.1);display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:13px;font-weight:700;color:var(--green);">' + escHtml((p.name || '?').charAt(0).toUpperCase()) + '</div>'
      + '<div style="flex:1;min-width:0;">'
        + '<div style="font-size:13px;font-weight:600;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + escHtml(p.name || '—') + '</div>'
        + '<div style="font-size:11px;color:var(--text3);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + escHtml(p.address || '—') + '</div>'
      + '</div>'
      + '<button type="button" class="crew-prop-flag" data-prop-id="' + escHtml(p.id) + '" style="flex-shrink:0;background:rgba(240,136,62,.12);border:1px solid rgba(240,136,62,.35);border-radius:8px;color:var(--orange);font-size:12px;font-weight:700;padding:8px 10px;cursor:pointer;">' + t('Report an Issue') + '</button>'
      + '</div>';
  }).join('');
  list.querySelectorAll('.crew-prop-flag').forEach(function(btn) {
    btn.onclick = function() { openAddFlag(btn.getAttribute('data-prop-id')); };
  });
}

function renderProperties() {
  if (state.role === 'field') { renderCrewPropertyDirectory(); return; }
  var propPills = document.getElementById('prop-view-pills');
  if (propPills) propPills.style.display = '';
  // show/hide manager-only buttons
  const propBtns = document.getElementById('prop-header-btns');
  if (propBtns) {
    propBtns.innerHTML = state.role === 'manager' ? `
      <button class="btn-sm" id="prop-select-btn" onclick="togglePropSelect()" style="background:var(--bg4);color:var(--text3);border:1px solid var(--border2);">Select</button>
      <button class="btn-sm" onclick="exportPropertiesCSV()" style="background:rgba(63,185,80,.15);color:var(--green);border:1px solid rgba(63,185,80,.3);">⬇ Export</button>
      <button class="btn-sm" onclick="openImport('properties')" style="background:rgba(96,165,250,.15);color:var(--blue);border:1px solid rgba(96,165,250,.3);">⬆ Import</button>
      <button class="btn-sm btn-green" onclick="openAddProperty()">+ Add</button>` : '';
  }
  // hide bulk bar for crew
  const bulkBar = document.getElementById('prop-bulk-bar');
  if (bulkBar && state.role !== 'manager') bulkBar.style.display = 'none';
  const q = document.getElementById('prop-search')?.value?.toLowerCase() || '';
  const propView = window._propView || 'active';
  document.getElementById('prop-view-active')?.classList.toggle('active', propView==='active');
  document.getElementById('prop-view-archived')?.classList.toggle('active', propView==='archived');
  const filtered = state.properties
    .filter(isListedCustomer)
    .filter(p => propView==='archived' ? !!p.archived : !p.archived)
    .filter(p => p.name.toLowerCase().includes(q) || (p.address||'').toLowerCase().includes(q))
    .sort((a,b) => (a.name||'').localeCompare(b.name||''));
  const el = document.getElementById('properties-list');
  if (!filtered.length) {
    el.innerHTML = `<div class="card" style="text-align:center;color:var(--text4);font-size:13px;">${q?'No results found':(propView==='archived'?'No archived properties.':'No properties yet. Tap + Add to start.')}</div>`;
    return;
  }
  // Count display
  const countEl = document.getElementById('prop-count');
  const totalInView = state.properties.filter(isListedCustomer).filter(p => propView==='archived' ? !!p.archived : !p.archived).length;
  if (countEl) countEl.textContent = filtered.length + ' of ' + totalInView + ' properties' + (propView==='archived' ? ' (archived)' : '');
  el.innerHTML = filtered.map(p => {
    const flags = state.flags.filter(f => f.propId === p.id && !f.resolved);
    const lastVisit = state.routes.filter(r => r.stops?.some(s=>s.propId===p.id&&s.completed))
      .sort((a,b)=>b.id.localeCompare(a.id))[0];
    const isSelected = selectedPropIds.has(p.id);
    const isOverdue = p.nextServiceDate && new Date(p.nextServiceDate) < new Date();
    const isDueSoon = !isOverdue && p.nextServiceDate && (new Date(p.nextServiceDate) - new Date()) < 3*24*60*60*1000;
    const stripColor = flags.length ? 'var(--red)' : isOverdue ? 'var(--red)' : isDueSoon ? 'var(--yellow)' : 'var(--border)';
    return `<div style="display:flex;align-items:center;border-radius:10px;background:var(--bg2);border:1px solid var(--border);border-left:3px solid ${stripColor};margin-bottom:6px;cursor:pointer;transition:all .15s;overflow:hidden;"
      onclick="${propSelectMode ? `togglePropCheckbox('${p.id}',${!isSelected});renderProperties()` : `openPropDetail('${p.id}')`}">
      ${propSelectMode ? `<div style="padding:0 10px;flex-shrink:0;">
        <div style="width:18px;height:18px;border-radius:5px;border:1.5px solid ${isSelected?'var(--green)':'var(--border2)'};
          background:${isSelected?'var(--green)':'transparent'};display:flex;align-items:center;justify-content:center;">
          ${isSelected?'<i class="ti ti-check" style="font-size:11px;color:#fff;"></i>':''}
        </div>
      </div>` : ''}
      <div style="width:36px;height:36px;border-radius:8px;background:rgba(63,185,80,.1);display:flex;align-items:center;justify-content:center;margin:10px 0 10px 12px;flex-shrink:0;font-size:13px;font-weight:700;color:var(--green);">${(p.name||'?')[0].toUpperCase()}</div>
      <div style="flex:1;min-width:0;padding:10px 10px;">
        <div style="display:flex;align-items:center;gap:8px;">
          <div style="font-size:13px;font-weight:600;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${p.name}</div>
          ${_cuCommunity(p)?`<span class="badge badge-blue" style="flex-shrink:0;font-size:9px;">${_cuCounts(p).villages} villages</span>`:''}
          ${flags.length?`<span class="badge badge-red" style="flex-shrink:0;font-size:9px;">⚑ ${flags.length}</span>`:''}
        </div>
        <div style="font-size:11px;color:var(--text3);margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${p.address||'No address'}${p.frequency?` · <span style="color:var(--teal);">${p.frequency}</span>`:''}</div>
      </div>
      <div style="padding-right:12px;flex-shrink:0;display:flex;align-items:center;gap:8px;">
        <div style="text-align:right;">
          <div style="font-size:8px;color:var(--text4);text-transform:uppercase;letter-spacing:.3px;">Last Service</div>
          <div style="font-size:14px;font-weight:700;color:#fff;white-space:nowrap;">${p.lastServiceDate || 'Never'}</div>
        </div>
        <i class="ti ti-chevron-right" style="font-size:14px;color:var(--text3);"></i>
      </div>
    </div>`;
  }).join('');
}

function openPropDetail(id) {
  // Full property detail includes phone, notes, frequency, and rates.
  // Crew with the property-list permission never open this panel.
  if (state.role !== 'manager') return;
  const p = state.properties.find(x => x.id === id);
  if (!p) return;
  window._openPropId = id;
  if (typeof sprayEnsureListeners === 'function') sprayEnsureListeners();
  const flags     = state.flags.filter(f => f.propId === id);
  const openFlags = flags.filter(f => !f.resolved);
  document.getElementById('pp-title').textContent = p.name;

  const freqOptions = ['Weekly','2x Per Week','Bi-Weekly','Monthly','2x Per Month','Quarterly','As Needed','Custom'];

  // Next service is always force-recalculated from Last Service + Frequency
  // for display, rather than trusting whatever's stored — a stored value
  // can go stale (e.g. after a manual edit elsewhere) with nothing to
  // reconcile it. If it's out of sync, self-heal it once, silently.
  var calcNextInput = calculateNextService(p); // yyyy-mm-dd or ''
  var nextDisplay = 'Not scheduled';
  if (calcNextInput) {
    var calcDisplay = parseLocalDate(calcNextInput).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
    nextDisplay = calcDisplay;
    if (p.nextServiceDate !== calcDisplay) { p.nextServiceDate = calcDisplay; saveAndSync('properties', p); }
  } else if (p.nextServiceDate) {
    nextDisplay = p.nextServiceDate; // e.g. "As Needed" frequency — nothing to calculate, keep whatever's stored
  }

  let html = `

    <div class="card" style="margin-bottom:12px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <div class="sec-title" style="margin-bottom:0;">Property Info</div>
        ${state.role==='manager'?`<button class="btn-sm" onclick="togglePropEdit('${id}')" id="prop-edit-btn-${id}"
          style="background:rgba(96,165,250,.15);color:var(--blue);border:1px solid rgba(96,165,250,.3);">✏️ Edit</button>`:''}
      </div>


      <div id="prop-view-${id}">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">
          <div><div style="font-size:11px;color:var(--text3);letter-spacing:.5px;">ADDRESS</div>
               <div style="font-size:13px;font-weight:700;margin-top:2px;">${p.address||'—'}</div></div>
          <div><div style="font-size:11px;color:var(--text3);letter-spacing:.5px;">PHONE</div>
               <div style="font-size:13px;font-weight:700;margin-top:2px;">${p.phone||'—'}</div></div>
          <div><div style="font-size:11px;color:var(--text3);letter-spacing:.5px;">FREQUENCY</div>
               <div style="font-size:13px;font-weight:700;color:var(--green);margin-top:2px;">${p.frequency||p.customFreq||'Not set'}</div></div>
          <div><div style="font-size:11px;color:var(--text3);letter-spacing:.5px;">LAST SERVICE</div>
               <div style="font-size:13px;font-weight:700;margin-top:2px;">${p.lastServiceDate||'Never'}</div></div>
          <div><div style="font-size:11px;color:var(--text3);letter-spacing:.5px;">NEXT SERVICE</div>
               <div id="prop-next-display-${id}" ${state.role==='manager'?`onclick="showNextServiceEditor('${id}')"`:''} style="font-size:13px;font-weight:700;margin-top:2px;color:var(--blue);${state.role==='manager'?'cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px;':''}">${nextDisplay}${state.role==='manager'?' <i class="ti ti-pencil" style="font-size:10px;opacity:.6;"></i>':''}</div></div>
          <div><div style="font-size:11px;color:var(--text3);letter-spacing:.5px;">ROUTE ASSIGNED</div>
               <div>${(function(){
                 var onRoutes = (state.routes||[]).filter(function(r){ return (r.stops||[]).some(function(s){ return s.propId === p.id; }); });
                 if (!onRoutes.length) return '<span style="font-size:13px;color:var(--text4);margin-top:2px;display:inline-block;">Not on a route</span>';
                 return onRoutes.map(function(r){
                   return '<span onclick="openRouteDetail(\'' + r.id + '\')" style="font-size:13px;font-weight:700;margin-top:2px;color:var(--blue);cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px;display:inline-block;margin-right:8px;">' + r.name + (r.day?' ('+r.day+')':'') + '</span>';
                 }).join('');
               })()}</div></div>
        </div>
        ${p.notes?`<div style="background:rgba(250,204,21,.08);border:1px solid rgba(250,204,21,.2);border-radius:8px;padding:10px;font-size:12px;color:var(--yellow);">📝 ${p.notes}</div>`:''}
      </div>

    </div>

    ${managerNotesCard(p)}

    ${state.role === 'manager' ? getPropProfitabilityCard(p) : ''}


      <div id="prop-edit-${id}" style="display:none;flex-direction:column;gap:10px;">
        <input class="inp" id="pe-name-${id}" value="${p.name||''}" placeholder="Customer name"/>
        <input class="inp" id="pe-portal-name-${id}" value="${p.customerDisplayName||p.portalName||''}" placeholder="Customer display name (optional — shown on the portal)"/>
        <input class="inp" id="pe-address-${id}" value="${p.address||''}" placeholder="Address"/>
        <input class="inp" id="pe-phone-${id}" value="${p.phone||''}" placeholder="Phone" type="tel"/>
        <input class="inp" id="pe-email-${id}" value="${p.email||''}" placeholder="Email (enables customer portal access)" type="email"/>
        <textarea class="inp" id="pe-notes-${id}" rows="2" placeholder="Notes (gate code, dog, etc.)">${p.notes||''}</textarea>
        <div>
          <div style="font-size:10px;font-weight:700;color:var(--text3);letter-spacing:1.5px;text-transform:uppercase;margin-bottom:6px;">MONTHLY RATE ($)</div>
          <input class="inp" id="pe-rate-${id}" value="${_rateFor(p)||''}" placeholder="e.g. 180" type="number" min="0" step="0.01"/>
          <div style="font-size:11px;color:var(--text3);margin-top:4px;">What you charge this client per month</div>
        </div>
        ${state.role === 'manager' ? `<div>
          <div style="font-size:10px;font-weight:700;color:var(--text3);letter-spacing:1.5px;text-transform:uppercase;margin-bottom:6px;">BUDGET HOURS PER VISIT</div>
          <input class="inp" id="pe-budget-hrs-${id}" value="${(function(){ var b = _propPrivateById[id]; return b && b.budgetHoursPerVisit > 0 ? b.budgetHoursPerVisit : ''; })()}" placeholder="optional" type="number" min="0" step="0.25"/>
          <div style="font-size:11px;color:var(--text3);margin-top:4px;">Optional. Job costing compares this with on-site hours. Crew do not see it.</div>
        </div>
        <div>
          <div style="font-size:10px;font-weight:700;color:var(--text3);letter-spacing:1.5px;text-transform:uppercase;margin-bottom:6px;">BUDGET CREW SIZE</div>
          <input class="inp" id="pe-budget-crew-${id}" value="${(function(){ var b = _propPrivateById[id]; return b && b.budgetCrewSize > 0 ? b.budgetCrewSize : ''; })()}" placeholder="optional" type="number" min="1" max="30"/>
        </div>` : ''}
        <div style="font-size:11px;color:var(--text3);font-weight:700;letter-spacing:1px;">SERVICE FREQUENCY</div>
        <select class="inp" id="pe-freq-${id}" onchange="onPeFreqChange('${id}',this.value)">
          <option value="">— Not set —</option>
          ${freqOptions.map(f=>`<option value="${f}" ${p.frequency===f?'selected':''}>${f}</option>`).join('')}
        </select>
        <input class="inp" id="pe-custom-${id}" placeholder="Custom frequency (e.g. Every 10 days)"
          value="${p.customFreq||''}" style="display:${p.frequency==='Custom'?'block':'none'};"/>
        <div id="pe-days-${id}" style="display:${p.frequency==='2x Per Week'?'block':'none'};margin-bottom:8px;">
          <div style="font-size:11px;color:var(--text3);font-weight:700;letter-spacing:1px;margin-bottom:8px;">SERVICE DAYS — tap to select</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map(day => {
              const active = (p.serviceDays||[]).includes(day);
              return `<button type="button" onclick="togglePeDay('${id}',this,'${day}')"
                data-day="${day}" data-active="${active?'1':'0'}"
                style="padding:7px 12px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;border:2px solid;
                background:${active?'var(--green3)':'var(--bg4)'};color:${active?'#fff':'var(--text3)'};
                border-color:${active?'var(--green)':'var(--border2)'};">
                ${day.slice(0,3)}
              </button>`;
            }).join('')}
          </div>
        </div>
        <div id="pe-monthly-${id}" style="display:${p.frequency==='2x Per Month'?'block':'none'};margin-bottom:8px;background:var(--bg3);border:1px solid var(--border2);border-radius:10px;padding:10px;">
          <div style="font-size:11px;color:var(--text3);font-weight:700;letter-spacing:1px;margin-bottom:8px;">MONTHLY PATTERN <span style="font-weight:400;color:var(--text4);">(optional — leave off to just estimate every ~15 days)</span></div>
          <div style="display:flex;gap:8px;margin-bottom:8px;">
            <select class="inp" id="pe-monthly-weekday-${id}" style="flex:1;">
              <option value="">— No set day —</option>
              ${['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map(d=>`<option value="${d}" ${p.monthlyWeekday===d?'selected':''}>${d}</option>`).join('')}
            </select>
            <select class="inp" id="pe-monthly-occ-${id}" style="flex:1;">
              <option value="1,3" ${!p.monthlyOccurrences||(p.monthlyOccurrences.join(',')==='1,3')?'selected':''}>1st &amp; 3rd</option>
              <option value="2,4" ${p.monthlyOccurrences&&p.monthlyOccurrences.join(',')==='2,4'?'selected':''}>2nd &amp; 4th</option>
            </select>
          </div>
          <div style="font-size:11px;color:var(--text4);">e.g. "Monday, 1st &amp; 3rd" = serviced the 1st and 3rd Monday of every month — handles 5-Monday months correctly instead of drifting off a flat day-count.</div>
        </div>
        <div style="font-size:11px;color:var(--text3);font-weight:700;letter-spacing:1px;">LAST SERVICE DATE</div>
        <input type="date" class="inp" id="pe-last-${id}" value="${formatDateForInput(p.lastServiceDate)}" style="color-scheme:dark;background:var(--bg4);color:var(--text);border:1px solid var(--green);"/>
        <div style="font-size:11px;color:var(--text4);">&#x1F4A1; Next service date is calculated automatically from this and your frequency — tap it directly on the Property Info tab if you ever need to override it.</div>
        <button class="btn btn-green" onclick="savePropEdit('${id}')" style="font-size:13px;">Save Changes</button>
        <button class="btn btn-outline" onclick="togglePropEdit('${id}')" style="font-size:13px;">Cancel</button>

        <!-- Property Checklist Section -->
        <div style="border-top:1px solid var(--border);padding-top:16px;margin-top:4px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <div>
              <div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:1.5px;text-transform:uppercase;">Visit Checklist</div>
              <div style="font-size:11px;color:var(--text4);margin-top:2px;">Shown to crew on every visit — must confirm before completing</div>
            </div>
            <button onclick="openAddChecklistItem('${id}')" style="padding:5px 12px;background:rgba(63,185,80,.12);border:1px solid rgba(63,185,80,.25);border-radius:8px;color:var(--green);cursor:pointer;font-size:12px;font-weight:600;">+ Add</button>
          </div>
          <div id="pe-checklist-${id}">
            ${(p.checklist||[]).length === 0
              ? '<div style="font-size:12px;color:var(--text4);text-align:center;padding:12px;background:var(--bg3);border-radius:8px;">No checklist items. Tap + Add to create one.</div>'
              : (p.checklist||[]).map((item, idx) => `
                <div style="display:flex;align-items:flex-start;gap:10px;padding:10px 12px;background:var(--bg3);border-radius:10px;margin-bottom:6px;border:1px solid var(--border);">
                  <div style="flex:1;">
                    <div style="font-size:13px;font-weight:600;color:var(--text);">${item.text}</div>
                    <div style="display:flex;gap:6px;margin-top:4px;">
                      <span style="font-size:10px;font-weight:700;padding:2px 7px;border-radius:10px;background:${item.requiresPhoto?'rgba(88,166,255,.12)':'rgba(255,255,255,.06)'};color:${item.requiresPhoto?'var(--blue)':'var(--text3)'};">${item.requiresPhoto?'📷 Photo required':'✓ Confirm only'}</span>
                    </div>
                  </div>
                  <button onclick="removeChecklistItem('${id}',${idx})" style="background:rgba(248,81,73,.1);border:1px solid rgba(248,81,73,.25);border-radius:6px;color:var(--red);cursor:pointer;padding:4px 8px;font-size:12px;">✕</button>
                </div>`).join('')
            }
          </div>
        </div>
      </div>
    </div>


    <div class="card" style="margin-bottom:12px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <div class="sec-title" style="margin-bottom:0;">Services</div>
        ${state.role==='manager'?`<button class="btn-sm" onclick="toggleServicesEdit('${id}')" id="svc-edit-btn-${id}"
          style="background:rgba(96,165,250,.15);color:var(--blue);border:1px solid rgba(96,165,250,.3);">✏️ Edit</button>`:''}
      </div>

      <div id="svc-view-${id}">
        ${(p.services||[]).length
          ? (p.services||[]).map(s=>`<div class="card-flat" style="margin-bottom:6px;">${s}</div>`).join('')
          : '<div style="color:var(--text4);font-size:13px;">No services assigned — tap Edit to add</div>'}
      </div>

      <div id="svc-edit-${id}" style="display:none;">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
          ${SERVICES.map(s => {
            const on = (p.services||[]).includes(s);
            return `<button onclick="togglePropService('${id}','${s}',this)"
              data-on="${on}"
              style="padding:9px 8px;border-radius:10px;font-size:11px;font-weight:700;text-align:left;
              background:${on?'rgba(74,222,128,.15)':'var(--bg4)'};
              border:1px solid ${on?'var(--green)':'var(--border2)'};
              color:${on?'var(--green)':'var(--text3)'};cursor:pointer;
              font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;display:flex;align-items:center;gap:6px;">
              <span>${on?'✓':'○'}</span>${s}
            </button>`;
          }).join('')}
        </div>
        <button class="btn btn-green" onclick="savePropServices('${id}')" style="font-size:13px;">Save Services</button>
      </div>
    </div>


    <div class="card" style="margin-bottom:12px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <div class="sec-title" style="margin-bottom:0;">Flags & Issues (${openFlags.length} open)</div>
        <button class="btn-sm" onclick="openAddFlag('${id}')"
          style="background:rgba(251,146,60,.15);color:var(--orange);border:1px solid rgba(251,146,60,.3);">+ Flag</button>
      </div>
      ${flags.length ? flags.map(f => `
        <div class="card-flat" style="margin-bottom:8px;cursor:pointer;" onclick="openReportFlag('${f.id}')">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;">
            <div style="flex:1;">
              <div style="display:flex;gap:8px;align-items:center;margin-bottom:6px;flex-wrap:wrap;">
                <span class="badge badge-${PCOLORS[f.priority]||'yellow'}">${f.priority}</span>
                <span style="font-size:12px;color:var(--blue);">${f.service}</span>
                ${f.resolved?'<span class="badge badge-green">✓ Resolved</span>':'<span class="badge badge-red">Open</span>'}
              </div>
              <div style="font-size:13px;color:var(--text2);">${f.note}</div>
              <div style="font-size:11px;color:var(--text4);margin-top:4px;">
                By ${f.by||'—'} · ${f.date||''}
                ${f.assignedRouteName?`<span style="color:var(--teal);"> · 📅 ${f.assignedRouteName}</span>`:''}
              </div>
            </div>
            <div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end;margin-left:8px;">
              ${getFlagPhoto(f)?`<img src="${getFlagPhoto(f)}" onclick="event.stopPropagation();openPhoto('${getFlagPhoto(f)}','Issue')" referrerpolicy="no-referrer" onerror="this.style.display='none'" style="width:60px;height:60px;border-radius:8px;object-fit:cover;cursor:zoom-in;border:2px solid var(--border2);"/>`:'' }
              ${!f.resolved?`
                <div style="display:flex;gap:4px;margin-top:4px;">
                  <button onclick="event.stopPropagation();openEditFlag('${f.id}')"
                    class="btn-sm" style="background:rgba(96,165,250,.15);color:var(--blue);border:1px solid rgba(96,165,250,.3);font-size:11px;padding:4px 8px;">✏️</button>
                  <button onclick="event.stopPropagation();resolveFlag('${f.id}','${id}')"
                    class="btn-sm" style="background:rgba(74,222,128,.15);color:var(--green);border:1px solid rgba(74,222,128,.3);font-size:11px;padding:4px 8px;">✓</button>
                  <button onclick="event.stopPropagation();deleteFlag('${f.id}')"
                    class="btn-sm" style="background:rgba(248,113,113,.15);color:var(--red);border:1px solid rgba(248,113,113,.3);font-size:11px;padding:4px 8px;">🗑</button>
                </div>`:''}
            </div>
          </div>
        </div>`).join('')
        : '<div style="font-size:13px;color:var(--text4);">No flags yet</div>'}
    </div>


    ${renderCommunityCard(id)}
    ${state.role === 'manager' ? renderPropEventsCard(id) : ''}
    ${renderWetCheckCard(id)}
    ${renderTreatmentCard(id)}
    ${typeof renderPropSprayCard === 'function' ? renderPropSprayCard(id) : ''}
    ${typeof healthReportPropCardHtml === 'function' ? healthReportPropCardHtml(id) : ''}

    <div class="card" style="margin-bottom:12px;">
      <div class="sec-title">Service History</div>
      ${getPropertyHistory(id)}
    </div>

    ${state.role === 'manager' ? (
      p.archived
        ? `<div style="background:rgba(210,153,34,.08);border:1px solid rgba(210,153,34,.25);border-radius:10px;padding:12px;margin-bottom:16px;">
            <div style="font-size:12px;font-weight:700;color:var(--yellow);margin-bottom:8px;">📦 Archived${p.archivedAt?' · '+p.archivedAt:''}</div>
            <button class="btn btn-green" onclick="unarchiveProperty('${id}')" style="font-size:13px;">↩ Restore to Active</button>
          </div>`
        : `<button class="btn" onclick="archiveProperty('${id}')" style="font-size:13px;margin-bottom:16px;background:rgba(210,153,34,.1);border:1px solid rgba(210,153,34,.3);color:var(--yellow);">📦 Archive Property</button>`
    ) : ''}`;

  document.getElementById('pp-body').innerHTML = html;
  openPanel('prop-panel');
}

function togglePropEdit(id) {
  const view    = document.getElementById('prop-view-'+id);
  const edit    = document.getElementById('prop-edit-'+id);
  const btn     = document.getElementById('prop-edit-btn-'+id);
  const editing = edit.style.display !== 'none';
  view.style.display = editing ? 'block' : 'none';
  edit.style.display = editing ? 'none'  : 'flex';
  edit.style.flexDirection = 'column';
  edit.style.gap = '10px';
  if (btn) { btn.textContent = editing ? '✏️ Edit' : '✕ Cancel';
             btn.style.color = editing ? 'var(--blue)' : 'var(--red)'; }
}

function savePropEdit(id) {
  const p = state.properties.find(x => x.id === id);
  if (!p) return;
  p.name       = document.getElementById('pe-name-'+id)?.value.trim()    || p.name;
  p.customerDisplayName = (document.getElementById('pe-portal-name-'+id)?.value || '').trim();
  p.address    = document.getElementById('pe-address-'+id)?.value.trim() || '';
  p.phone      = document.getElementById('pe-phone-'+id)?.value.trim()   || '';
  p.email      = (document.getElementById('pe-email-'+id)?.value || '').trim().toLowerCase();
  p.notes      = document.getElementById('pe-notes-'+id)?.value          || '';
  p.monthlyRate= parseFloat(document.getElementById('pe-rate-'+id)?.value) || 0; // in-memory (manager display) only — gsSave strips it from properties; persisted below to propertyPrivate
  p.frequency  = document.getElementById('pe-freq-'+id)?.value           || '';
  p.customFreq = document.getElementById('pe-custom-'+id)?.value         || '';
  // Save service days for 2x Per Week
  if (p.frequency === '2x Per Week') {
    const btns = document.querySelectorAll('#pe-days-'+id+' button[data-active="1"]');
    p.serviceDays = Array.from(btns).map(b => b.dataset.day);
  } else {
    p.serviceDays = [];
  }

  // Monthly weekday pattern (e.g. "1st & 3rd Monday") — only applies to 2x
  // Per Month, and only when a day is actually chosen; cleared otherwise so
  // switching frequency away doesn't leave a stale pattern quietly affecting
  // the calculation later.
  if (p.frequency === '2x Per Month') {
    const monthlyWeekday = document.getElementById('pe-monthly-weekday-'+id)?.value || '';
    const monthlyOccRaw  = document.getElementById('pe-monthly-occ-'+id)?.value || '';
    p.monthlyWeekday = monthlyWeekday || '';
    p.monthlyOccurrences = monthlyWeekday && monthlyOccRaw ? monthlyOccRaw.split(',').map(Number) : [];
  } else {
    p.monthlyWeekday = '';
    p.monthlyOccurrences = [];
  }

  // Last service date — Next Service is deliberately NOT read from a
  // parallel edit field anymore (that's what caused stale values to get
  // silently re-saved). It's always force-recalculated here from whatever
  // Last Service Date + Frequency (+ monthly pattern, if set) end up being
  // after this save. Manual overrides happen only via the tap-to-edit on
  // the Property Info view tab.
  const lastRaw = document.getElementById('pe-last-'+id)?.value;
  if (lastRaw) {
    p.lastServiceDate = parseLocalDate(lastRaw).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
  }
  const calcNext = calculateNextService(p); // yyyy-mm-dd, or '' — handles both the weekday pattern and the flat-day fallback
  if (calcNext) {
    p.nextServiceDate = parseLocalDate(calcNext).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
  }

  saveAndSync('properties', p); // RATE SPLIT: gsSave strips monthlyRate from this write
  _savePropertyRate(p);         // RATE SPLIT: rate persisted ONLY to propertyPrivate/{id} (manager)
  openPropDetail(id);
  renderProperties();
  toast('Property saved ✓');
}

function toggleServicesEdit(id) {
  const view = document.getElementById('svc-view-'+id);
  const edit = document.getElementById('svc-edit-'+id);
  const btn  = document.getElementById('svc-edit-btn-'+id);
  const editing = edit.style.display !== 'none';
  view.style.display = editing ? 'block' : 'none';
  edit.style.display = editing ? 'none'  : 'block';
  if (btn) { btn.textContent = editing ? '✏️ Edit' : '✕ Cancel';
             btn.style.color = editing ? 'var(--blue)' : 'var(--red)'; }
}

function togglePropService(id, svc, btn) {
  const on = btn.dataset.on === 'true';
  btn.dataset.on          = !on;
  btn.style.background    = !on ? 'rgba(74,222,128,.15)' : 'var(--bg4)';
  btn.style.borderColor   = !on ? 'var(--green)'         : 'var(--border2)';
  btn.style.color         = !on ? 'var(--green)'         : 'var(--text3)';
  btn.querySelector('span').textContent = !on ? '✓' : '○';
}

function savePropServices(id) {
  const p = state.properties.find(x => x.id === id);
  if (!p) return;
  const btns = document.querySelectorAll(`#svc-edit-${id} button[data-on]`);
  p.services = [...btns].filter(b => b.dataset.on === 'true').map(b => {
    const txt = b.textContent.trim();
    return txt.startsWith('✓') ? txt.slice(1).trim() : txt.startsWith('○') ? txt.slice(1).trim() : txt;
  });
  saveAndSync('properties', p);
  openPropDetail(id);
  toast('Services saved ✓');
}


function _managerNotesText(propId) {
  if (!propId || state.role !== 'manager') return '';
  var priv = _propPrivateById[propId];
  return priv && priv.managerNotes ? String(priv.managerNotes) : '';
}
function managerNotesCard(p) {
  if (!p || state.role !== 'manager') return '';
  var text = _managerNotesText(p.id);
  var shown = text
    ? '<div id="mgr-notes-text" style="white-space:pre-wrap;word-break:break-word;font-size:15px;line-height:1.45;color:var(--text);">' + escHtml(text) + '</div>'
    : '<div id="mgr-notes-text" style="font-size:14px;color:var(--text4);">No private notes yet.</div>';
  return '<div class="card" id="mgr-notes-card" style="margin-bottom:12px;">'
    + '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">'
    + '<div class="sec-title" style="margin-bottom:0;">Manager Notes (private)</div>'
    + '<button type="button" id="mgr-notes-edit" onclick="toggleManagerNotesEdit()" style="min-height:44px;padding:10px 14px;background:rgba(96,165,250,.15);color:var(--blue);border:1px solid rgba(96,165,250,.3);border-radius:8px;font-weight:700;">Edit</button>'
    + '</div>'
    + '<div id="mgr-notes-view">' + shown + '</div>'
    + '<div id="mgr-notes-edit-box" style="display:none;">'
    + '<textarea id="mgr-notes-input" class="inp" rows="5" style="font-size:16px;line-height:1.4;width:100%;box-sizing:border-box;">' + escHtml(text) + '</textarea>'
    + '<div style="display:flex;gap:8px;margin-top:10px;">'
    + '<button type="button" class="btn btn-green" id="mgr-notes-save" style="flex:1;min-height:44px;" onclick="saveManagerNotes(\'' + p.id + '\')">Save</button>'
    + '<button type="button" class="btn btn-outline" id="mgr-notes-cancel" style="min-height:44px;" onclick="toggleManagerNotesEdit()">Cancel</button>'
    + '</div>'
    + '<div style="font-size:12px;color:var(--text4);margin-top:8px;">Only managers can see this. It is not on the crew phone.</div>'
    + '</div></div>';
}
function toggleManagerNotesEdit() {
  if (state.role !== 'manager') return;
  var box = document.getElementById('mgr-notes-edit-box');
  var view = document.getElementById('mgr-notes-view');
  if (!box || !view) return;
  var open = box.style.display === 'none';
  box.style.display = open ? 'block' : 'none';
  view.style.display = open ? 'none' : 'block';
}
function saveManagerNotes(propId) {
  if (state.role !== 'manager' || !propId) return;
  var el = document.getElementById('mgr-notes-input');
  var text = el ? String(el.value || '').slice(0, 8000) : '';
  var prev = _propPrivateById[propId] || { id: propId };
  var doc = Object.assign({}, prev, {
    id: propId,
    managerNotes: text,
    updatedAt: new Date().toISOString(),
    updatedBy: window._managerAuthEmail || ''
  });
  _propPrivateById[propId] = doc;
  if (!window._dlFixture && _fbReady && _db) {
    try {
      gsSave('propertyPrivate', {
        id: propId,
        managerNotes: text,
        updatedAt: doc.updatedAt,
        updatedBy: doc.updatedBy
      });
    } catch (e) { console.warn('manager notes save failed', e); }
  }
  toast('Private notes saved');
  openPropDetail(propId);
}
function getPropProfitabilityCard(prop) {
  var rate    = _rateFor(prop); // RATE SPLIT
  var visits  = getVisitsPerMonth(prop.frequency);
  var revPerVisit = rate > 0 ? rate / visits : 0;

  // Find routes this property appears on to get cost per stop
  var propRoutes = (state.routes||[]).filter(function(r){
    return (r.stops||[]).some(function(s){return s.propId===prop.id;});
  });
  var avgCostPerStop = 0;
  if (propRoutes.length) {
    avgCostPerStop = propRoutes.reduce(function(sum, r){ return sum + getCostPerStop(r); }, 0) / propRoutes.length;
  }

  var margin    = revPerVisit - avgCostPerStop;
  var marginPct = revPerVisit > 0 ? (margin / revPerVisit) * 100 : 0;
  var monthlyMargin = margin * visits;
  var marginColor = margin > 0 ? 'var(--green)' : margin === 0 ? 'var(--yellow)' : 'var(--red)';
  var laborNote = _crewRatesLoaded()
    ? 'Labor: driver + 2 helpers (avg), split equally per stop'
    : 'Flat truck-day (labor + fuel) until daily rates are entered, split equally per stop';

  if (!rate) {
    return `<div class="card" style="margin-bottom:12px;border-left:3px solid var(--border2);">
      <div class="sec-title">Profitability</div>
      <div style="font-size:13px;color:var(--text3);">Set a monthly rate to see margin analysis.</div>
      <button onclick="togglePropEdit('${prop.id}')" style="margin-top:8px;font-size:12px;background:rgba(96,165,250,.12);border:1px solid rgba(96,165,250,.25);border-radius:7px;padding:5px 12px;color:var(--blue);cursor:pointer;">+ Add Monthly Rate</button>
    </div>`;
  }

  return `<div class="card" style="margin-bottom:12px;border-left:3px solid ${marginColor};">
    <div class="sec-title">Profitability <span style="font-size:9px;opacity:.5;font-weight:400;text-transform:none;letter-spacing:0;">(manager only)</span></div>
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:10px;">
      <div style="background:var(--bg3);border-radius:8px;padding:10px;text-align:center;">
        <div style="font-size:18px;font-weight:700;color:var(--blue);">$${rate.toFixed(0)}</div>
        <div style="font-size:9px;font-weight:700;color:var(--text3);letter-spacing:1px;text-transform:uppercase;margin-top:2px;">Monthly Rate</div>
      </div>
      <div style="background:var(--bg3);border-radius:8px;padding:10px;text-align:center;">
        <div style="font-size:18px;font-weight:700;color:var(--text);">$${revPerVisit.toFixed(0)}</div>
        <div style="font-size:9px;font-weight:700;color:var(--text3);letter-spacing:1px;text-transform:uppercase;margin-top:2px;">Per Visit</div>
      </div>
      <div style="background:var(--bg3);border-radius:8px;padding:10px;text-align:center;">
        <div style="font-size:18px;font-weight:700;color:${marginColor};">$${avgCostPerStop.toFixed(0)}</div>
        <div style="font-size:9px;font-weight:700;color:var(--text3);letter-spacing:1px;text-transform:uppercase;margin-top:2px;">Cost/Stop</div>
      </div>
    </div>
    <div style="background:var(--bg3);border-radius:8px;padding:10px;display:flex;justify-content:space-between;align-items:center;">
      <div>
        <div style="font-size:11px;color:var(--text3);letter-spacing:.5px;text-transform:uppercase;">Visit Margin</div>
        <div style="font-size:20px;font-weight:700;color:${marginColor};margin-top:2px;">$${margin.toFixed(0)} <span style="font-size:13px;opacity:.7;">(${marginPct.toFixed(0)}%)</span></div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:11px;color:var(--text3);letter-spacing:.5px;text-transform:uppercase;">Monthly Margin</div>
        <div style="font-size:20px;font-weight:700;color:${marginColor};margin-top:2px;">$${monthlyMargin.toFixed(0)}</div>
      </div>
    </div>
    <div style="font-size:10px;color:var(--text3);margin-top:6px;">${laborNote}</div>
    ${propRoutes.length === 0 ? '<div style="font-size:11px;color:var(--text3);margin-top:6px;">⚠ Add to a route to see accurate cost per stop</div>' : ''}
  </div>`;
}

function getPropertyHistory(propId) {
  var prop = (state.properties||[]).find(function(p){return p.id===propId;});
  var log  = prop && prop.serviceLog ? prop.serviceLog.slice().reverse() : [];

  // Also pull from completed route stops as fallback for older data
  var stopVisits = [];
  (state.routes||[]).forEach(function(r) {
    var s = (r.stops||[]).find(function(x){return x.propId===propId&&x.completed;});
    if (s && s.completedAt) {
      // Only include if not already in serviceLog
      var alreadyLogged = log.some(function(l){return l.routeId===r.id&&l.date===s.completedAt;});
      if (!alreadyLogged) stopVisits.push({
        id: r.id+'_stop', date: s.completedAt, crewName: s.completedBy||'Crew',
        services: s.completedServices||[], notes: s.completedNotes||'',
        photo: s.completedPhoto||'', photoFront: s.completedPhotoFront||'', photoBack: s.completedPhotoBack||'', routeId: r.id, _fromStop: true
      });
    }
  });

  var allVisits = log.concat(stopVisits).sort(function(a,b){
    return new Date(b.date||0) - new Date(a.date||0);
  });

  if (!allVisits.length) return '<div style="font-size:13px;color:var(--text4);">No completed visits yet</div>';

  var showAll = window._propHistoryShowAll && window._propHistoryShowAll[propId];
  var visible = showAll ? allVisits : allVisits.slice(0,4);
  var hasMore = allVisits.length > 4;

  var html = visible.map(function(v) {
    return '<div style="background:var(--bg3);border-radius:10px;padding:12px;margin-bottom:8px;">'
      + '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:6px;">'
        + '<div>'
          + '<div style="font-size:13px;font-weight:700;">' + (v.date||'') + '</div>'
          + '<div style="font-size:11px;color:var(--text3);">by ' + (v.crewName||'Crew') + '</div>'
        + '</div>'
        + '<span class="badge badge-green">✓ Done</span>'
      + '</div>'
      + (v.services&&v.services.length
        ? '<div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px;">'
          + v.services.map(function(sv){
              return '<span style="font-size:10px;background:rgba(74,222,128,.12);border:1px solid rgba(74,222,128,.25);border-radius:12px;padding:2px 8px;color:var(--green);font-weight:700;">' + sv + '</span>';
            }).join('')
          + '</div>'
        : '')
      + (v.notes ? '<div style="font-size:11px;color:var(--text3);margin-bottom:6px;">' + v.notes + '</div>' : '')
      + ((typeof StopYardPhotos !== 'undefined' && (v.photoFront || v.photoBack || v.photo))
        ? StopYardPhotos.logPhotosHtml(v, { lang: 'en', title: 'Service Photo — ' + (v.date || '') })
        : (v.photo && (v.photo.startsWith('http') || v.photo.startsWith('data:'))
        ? '<div style="margin-top:8px;cursor:zoom-in;" onclick="openPhoto(\'' + v.photo.replace(/'/g,"\\'") + '\',\'Service Photo — ' + v.date + '\')">'
            + '<img src="' + v.photo + '" referrerpolicy="no-referrer" style="width:100%;height:auto;border-radius:8px;display:block;" />'
            + '<div style="font-size:10px;color:var(--text3);text-align:center;padding:3px 0;">Tap to view full size</div>'
          + '</div>'
        : ''))
      + (v.flags&&v.flags.length
        ? '<div style="font-size:11px;color:var(--red);margin-top:6px;">⚑ ' + v.flags.join(', ') + '</div>'
        : '')
    + '</div>';
  }).join('');

  if (hasMore) {
    html += '<button onclick="window._propHistoryShowAll=window._propHistoryShowAll||{};window._propHistoryShowAll[\'' + propId + '\']=' + (!showAll) + ';openPropDetail(\'' + propId + '\')" '
      + 'style="width:100%;padding:8px;background:var(--bg3);border:1px solid var(--border2);border-radius:8px;color:var(--text3);cursor:pointer;font-size:12px;">'
      + (showAll ? '▲ Show less' : '▼ Show all ' + allVisits.length + ' visits')
    + '</button>';
  }

  return html;
}

// flag sheet
let flagTargetPropId = null;
function openAddFlag(propId) {
  flagTargetPropId = propId;
  // build inline flag sheet
  const sheet = document.createElement('div');
  sheet.id = 'flag-sheet';
  sheet.className = 'overlay open';
  sheet.innerHTML = `<div class="sheet">
    <div class="sheet-title">Add Flag / Issue</div>
    <div style="display:flex;flex-direction:column;gap:10px;">
      <select class="inp" id="flag-service">${flagServiceOptions()}</select>
      <select class="inp" id="flag-priority">${PRIORITIES.map(p=>`<option>${p}</option>`).join('')}</select>
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <div style="font-size:12px;color:var(--text3);font-weight:700;">DESCRIPTION</div>
          <button id="flag-lang-btn" onclick="toggleFlagLang()" style="background:var(--bg3);border:1px solid var(--border2);border-radius:8px;padding:4px 10px;font-size:11px;font-weight:700;color:var(--blue);cursor:pointer;">🇲🇽 Escribir en Español</button>
        </div>
        <textarea class="inp" id="flag-note" placeholder="Describe the issue..." rows="3"></textarea>
        <div id="flag-translate-status" style="display:none;font-size:11px;color:var(--text3);margin-top:4px;"></div>
      </div>
      ${state.role === 'manager' ? flagPhotoSettingsHtml(null) : ''}
      <div>
        <div style="font-size:12px;color:var(--text3);margin-bottom:6px;font-weight:700;">ATTACH PHOTO (optional)</div>
        <label class="photo-zone" for="flag-photo-input">
          <div style="font-size:28px;margin-bottom:6px;">📷</div>
          <div style="font-size:13px;color:var(--text3);">Tap to take/choose photo</div>
          <input type="file" id="flag-photo-input" accept="image/*" style="display:none;"/>
        </label>
        <img id="flag-photo-preview" style="display:none;width:100%;border-radius:10px;margin-top:8px;max-height:200px;object-fit:cover;"/>
      </div>
      <input class="inp" id="flag-by" placeholder="Your name (who's reporting)"/>
      <button class="btn btn-green" onclick="saveFlagWithTranslation()">Submit Flag</button>
      <button class="btn btn-outline" onclick="document.getElementById('flag-sheet').remove()">Cancel</button>
    </div>
  </div>`;
  document.body.appendChild(sheet);
  wireFlagPhotoSettings();

  // Crew flags are attributed to the signed-in employee. Same flag shape
  // managers already review; the name is not a free-typed field on a crew phone.
  var byEl = document.getElementById('flag-by');
  if (byEl && state.role === 'field') {
    var who = loggedInCrewMember();
    if (who && who.name) {
      byEl.value = who.name;
      byEl.readOnly = true;
    }
  }

  // Wire photo input AFTER DOM is ready - same single-pass pattern as
  // completion photos (readFileAsDataUrl -> compressPhoto -> done, no
  // re-compression later). Preview only appears once compression finishes,
  // so there's no race where Submit could fire before the photo is ready.
  var flagPhotoInput = document.getElementById('flag-photo-input');
  if (flagPhotoInput) {
    flagPhotoInput.onchange = function() {
      var file = this.files[0];
      if (!file) return;
      var preview = document.getElementById('flag-photo-preview');
      var zone = document.getElementById('flag-photo-zone');
      if (zone) zone.innerHTML = '<div style="font-size:12px;color:var(--text3);">⏳ Processing photo…</div>';
      readFileAsDataUrl(file, function(dataUrl) {
        if (!dataUrl) { toast('Could not read photo'); if (zone) zone.innerHTML = '<div style="font-size:28px;margin-bottom:6px;">📷</div><div style="font-size:13px;color:var(--text3);">Tap to take/choose photo</div>'; return; }
        compressPhoto(dataUrl, 800, 0.82, function(compressed) {
          if (preview) { preview.src = compressed; preview.style.display = 'block'; preview.dataset.compressed = compressed; }
          if (zone) { zone.style.display = 'none'; }
        });
      });
    };
  }
}







// uploadFlagPhotoToSheets removed — photos now go to Firebase Storage

function saveFlagPhoto(flagId, photoData) {
  try {
    var photos = JSON.parse(localStorage.getItem('dlphotos') || '{}');
    photos['flag_' + flagId] = photoData;
    localStorage.setItem('dlphotos', JSON.stringify(photos));
    return true;
  } catch(e) {
    try { localStorage.setItem('dlphoto_flag_' + flagId, photoData); return true; } catch(e2) { return false; }
  }
}

function getFlagPhoto(flag) {
  if (!flag) return null;
  // Firebase Storage URL — canonical
  if (flag.photo && flag.photo.startsWith('https://')) return flag.photo;
  // Base64 data URL
  if (flag.photo && flag.photo.startsWith('data:')) return flag.photo;
  // Fall back to local cache
  try {
    var photos = JSON.parse(localStorage.getItem('dlphotos') || '{}');
    var lp = photos['flag_' + flag.id];
    if (lp && lp.length > 10) return lp;
  } catch(e) {}
  var local = localStorage.getItem('dlphoto_flag_' + flag.id);
  if (local && local.length > 10) return local;
  return null;
}

function getFlagResolvePhoto(flag) {
  if (!flag) return null;
  // Firebase Storage URL is canonical
  if (flag.resolvePhoto && flag.resolvePhoto.startsWith('https://')) return flag.resolvePhoto;
  try {
    var photos = JSON.parse(localStorage.getItem('dlphotos') || '{}');
    var rp = photos['flagresolve_' + flag.id];
    if (rp && rp.length > 10) return rp;
  } catch(e) {}
  return null;
}

function saveFlag() {
  var note = document.getElementById('flag-note').value.trim();
  if (!note) { toast('Add a description'); return; }
  var previewEl = document.getElementById('flag-photo-preview');
  var photoSelected = previewEl && previewEl.style.display !== 'none';
  // Photo capture is single-pass now (compressed at selection time) — if a
  // photo was picked but compression hasn't finished yet, don't submit with
  // incomplete data; ask the crew member to wait a beat instead.
  if (photoSelected && !previewEl.dataset.compressed) {
    toast('⏳ Still processing photo — try again in a second');
    return;
  }
  var rawPhoto = photoSelected ? (previewEl.dataset.compressed || '') : '';
  var hasPhoto = rawPhoto.length > 0;
  var newFlag = {
    id: uid(), propId: flagTargetPropId,
    service: document.getElementById('flag-service').value,
    priority: document.getElementById('flag-priority').value,
    note: note, photo: '',
    by: document.getElementById('flag-by').value || 'Team',
    date: new Date().toLocaleDateString('en-US'), resolved: false
  };
  applyFlagPhotoSettings(newFlag);

  if (!hasPhoto) {
    // No photo - just save and go
    state.flags.push(newFlag);
    save();
    gsSave('flags', newFlag);
    document.getElementById('flag-sheet')?.remove();
    showFlagConfirmation(newFlag);
    renderDashboard();
    renderProperties();
    return;
  }

  // Photo was already compressed once at selection time — no need to
  // re-compress here (each extra canvas decode/redraw is another chance
  // for a blank-HEIC-decode to slip through, however unlikely now).
  var compressed = rawPhoto;
  // 1. Keep a local copy for immediate display while upload runs
  saveFlagPhoto(newFlag.id, compressed);
  newFlag.photo = compressed; // local only initially

  // 2. Save flag to state and close sheet immediately (no photo in Firestore yet)
  state.flags.push(newFlag);
  save();
  gsSave('flags', Object.assign({}, newFlag, { photo: '' })); // empty until upload completes

  // 3. Close sheet and show UI right away
  document.getElementById('flag-sheet')?.remove();
  showFlagConfirmation(newFlag);
  renderDashboard();
  renderProperties();

  // 4. Upload to Firebase Storage — permanent URL, visible on all devices
  var storagePath = 'photos/flags/' + newFlag.id + '_' + Date.now() + '.jpg';
  uploadPhotoToStorage(compressed, storagePath,
    function(storageUrl) {
      newFlag.photo = storageUrl;
      try {
        var photos = JSON.parse(localStorage.getItem('dlphotos') || '{}');
        photos['flag_' + newFlag.id] = storageUrl;
        localStorage.setItem('dlphotos', JSON.stringify(photos));
      } catch(e) {}
      save();
      gsSave('flags', newFlag);
      renderDashboard();
      renderProperties();
      toast('✓ Photo synced to all devices');
    },
    function(err) {
      console.warn('Flag photo upload failed — will retry on next view:', err);
      toast('Photo saved. Will sync when connection improves.');
      // Schedule retry in 30 seconds
      setTimeout(function() { retryFlagPhotoUpload(newFlag.id, compressed, storagePath); }, 30000);
    }
  );
}




function retryFlagPhotoUpload(flagId, compressed, storagePath) {
  var flag = (state.flags||[]).find(function(f){return f.id===flagId;});
  if (!flag || (flag.photo && flag.photo.startsWith('https://'))) return; // already uploaded
  uploadPhotoToStorage(compressed, storagePath,
    function(storageUrl) {
      flag.photo = storageUrl;
      save(); gsSave('flags', flag);
      toast('✓ Flag photo synced to all devices');
    },
    function() { /* still failed, leave local copy */ }
  );
}

// Fix any existing flags stored with '[uploading]' placeholder — run once on load
function fixStuckFlagPhotos() {
  var dlphotos = {};
  try { dlphotos = JSON.parse(localStorage.getItem('dlphotos') || '{}'); } catch(e) {}
  (state.flags||[]).forEach(function(f) {
    if (f.photo === '[uploading]' || f.photo === '') {
      // Check if we have a local copy to re-upload
      var local = dlphotos['flag_' + f.id];
      if (local && local.startsWith('data:')) {
        var path = 'photos/flags/' + f.id + '_' + Date.now() + '.jpg';
        uploadPhotoToStorage(local, path,
          function(url) { f.photo = url; save(); gsSave('flags', f); },
          function() {}
        );
      } else if (f.photo === '[uploading]') {
        f.photo = ''; save(); gsSave('flags', f); // clear bad placeholder
      }
    }
  });
}

function debugFlagPhotos() {
  console.log('=== FLAG PHOTO DEBUG ===');
  var dlphotos = {};
  try { dlphotos = JSON.parse(localStorage.getItem('dlphotos') || '{}'); } catch(e) {}
  
  (state.flags||[]).slice(0,5).forEach(function(f) {
    var localPhoto = dlphotos['flag_' + f.id];
    console.log('Flag', f.id.slice(-6), '|', f.service, '|',
      'flag.photo:', f.photo ? (f.photo.slice(0,40) + '...') : 'EMPTY',
      '| dlphotos:', localPhoto ? (localPhoto.slice(0,40) + '...') : 'NONE',
      '| getFlagPhoto:', getFlagPhoto(f) ? 'HAS PHOTO' : 'NULL'
    );
  });
  
  // Check ImgBB API key
  console.log('ImgBB key set:', IMGBB_API_KEY !== 'YOUR_IMGBB_KEY_HERE');
  console.log('=== END DEBUG ===');
  toast('Check console for debug info');
}

function deleteFlag(flagId) {
  if (!confirm('Delete this flag? This cannot be undone.')) return;
  state.flags = (state.flags||[]).filter(function(f) { return f.id !== flagId; });
  // Remove photo from local storage
  try {
    var photos = JSON.parse(localStorage.getItem('dlphotos') || '{}');
    delete photos['flag_' + flagId];
    delete photos['flagresolve_' + flagId];
    localStorage.setItem('dlphotos', JSON.stringify(photos));
  } catch(e) {}
  localStorage.removeItem('dlphoto_flag_' + flagId);
  save();
  gsDelete('flags', flagId);
  // Refresh all views
  renderDashboard();
  renderReports();
  renderProperties();
  // Close any open flag panels
  document.getElementById('dash-flags-panel')?.remove();
  document.getElementById('report-flag-panel')?.remove();
  toast('Flag deleted');
}

function editFlagClose() { var s=document.getElementById('edit-flag-sheet'); if(s)s.remove(); }

function openEditFlag(flagId) {
  var f = (state.flags||[]).find(function(x) { return x.id === flagId; });
  if (!f) return;
  var prop = (state.properties||[]).find(function(p) { return p.id === f.propId; });

  var existing = document.getElementById('edit-flag-sheet');
  if (existing) existing.remove();

  var sheet = document.createElement('div');
  sheet.id = 'edit-flag-sheet';
  sheet.className = 'overlay open';
  sheet.style.zIndex = '9000'; // above dash-flags-panel (z-index:400)
  document.body.appendChild(sheet);

  var inner = document.createElement('div');
  inner.className = 'sheet';
  sheet.appendChild(inner);

  var editServices = FLAG_SERVICES.slice();
  if (f.service && editServices.indexOf(f.service) === -1) editServices.push(f.service);
  var PRIORITIES = ['Low','Medium','High','Urgent'];
  function escOpt(s) {
    return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  inner.innerHTML =
    '<div class="sheet-hdr">' +
        '<div class="sheet-title">Edit Flag</div>' +
        '<button onclick="editFlagClose()" class="sheet-close">&#x2715;</button>' +
      '</div>' +
    '<div style="font-size:12px;font-weight:700;color:var(--text3);margin-bottom:4px;">PROPERTY</div>' +
    '<div style="font-size:14px;font-weight:700;margin-bottom:12px;">' + (prop ? prop.name : 'Unknown') + '</div>' +
    '<div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:6px;">SERVICE</div>' +
    '<select id="ef-service" class="inp" style="margin-bottom:10px;">' +
      editServices.map(function(s) { return '<option value="'+escOpt(s)+'"'+(f.service===s?' selected':'')+'>'+escOpt(t(s))+'</option>'; }).join('') +
    '</select>' +
    '<div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:6px;">PRIORITY</div>' +
    '<select id="ef-priority" class="inp" style="margin-bottom:10px;">' +
      PRIORITIES.map(function(p) { return '<option value="'+p+'"'+(f.priority===p?' selected':'')+'>'+p+'</option>'; }).join('') +
    '</select>' +
    '<div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:6px;">DESCRIPTION</div>' +
    '<textarea id="ef-note" class="inp" rows="3" style="margin-bottom:12px;">' + (f.note||'') + '</textarea>' +
    flagPhotoSettingsHtml(f) +
    '<div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:8px;">PHOTO</div>' +
    (getFlagPhoto(f) ? '<img src="'+getFlagPhoto(f)+'" referrerpolicy="no-referrer" style="width:100%;border-radius:10px;object-fit:contain;max-height:300px;margin-bottom:8px;cursor:zoom-in;" onclick="openPhoto(\''+getFlagPhoto(f)+'\',\'Flag Photo\')" />' : '') +
    '<label style="display:flex;align-items:center;gap:8px;background:var(--bg3);border:1px solid var(--border2);border-radius:10px;padding:10px 14px;cursor:pointer;margin-bottom:12px;">' +
      '<span style="font-size:20px;">📷</span>' +
      '<span style="font-size:13px;font-weight:700;">'+( getFlagPhoto(f) ? 'Replace Photo' : 'Add Photo' )+'</span>' +
      '<input type="file" accept="image/*" style="display:none;" data-flagid="' + flagId + '" onchange="editFlagPhotoPreview(this)"/>' +
    '</label>' +
    '<img id="ef-photo-preview" style="display:none;width:100%;border-radius:10px;max-height:180px;object-fit:cover;margin-bottom:12px;"/>' +
    '<button class="btn btn-green" data-flagid="' + flagId + '" onclick="saveEditFlag(this.dataset.flagid)" style="margin-bottom:8px;">Save Changes</button>' +
    '<button class="btn btn-red" data-flagid="' + flagId + '" onclick="deleteFlag(this.dataset.flagid);editFlagClose()" style="font-size:13px;">🗑 Delete Flag</button>';
  wireFlagPhotoSettings();
}

function editFlagPhotoPreview(input) {
  var flagId = input.dataset.flagid;
  var file = input.files[0];
  if (!file) return;
  var reader = new FileReader();
  reader.onload = function(e) {
    compressPhoto(e.target.result, 400, 0.5, function(compressed) {
      var prev = document.getElementById('ef-photo-preview');
      if (prev) { prev.src = compressed; prev.style.display = 'block'; }
    });
  };
  reader.readAsDataURL(file);
}

function saveEditFlag(flagId) {
  var f = (state.flags||[]).find(function(x) { return x.id === flagId; });
  if (!f) return;
  f.service  = document.getElementById('ef-service')?.value || f.service;
  f.priority = document.getElementById('ef-priority')?.value || f.priority;
  f.note     = document.getElementById('ef-note')?.value || f.note;
  applyFlagPhotoSettings(f);
  // Save new photo if captured
  var prev = document.getElementById('ef-photo-preview');
  if (prev && prev.src && prev.src.startsWith('data:')) {
    saveFlagPhoto(flagId, prev.src);
    f.photo = 'local:flag';
  }
  save();
  // Sync thumbnail to Sheets
  if (prev && prev.src && prev.src.startsWith('data:')) {
    compressPhoto(prev.src, 120, 0.4, function(thumbnail) {
      var flagForSheets = Object.assign({}, f, { photo: thumbnail });
      gsSave('flags', flagForSheets);
    });
  } else {
    gsSave('flags', f);
  }
  editFlagClose();
  // Refresh whatever panel is open
  renderDashboard();
  renderReports();
  var propPanel = document.getElementById('prop-panel');
  if (propPanel && propPanel.classList.contains('open')) openPropDetail(f.propId);
  toast('Flag updated ✓');
}

function resolveFlag(flagId, propId) {
  const f = state.flags.find(x => x.id === flagId);
  if (!f) return;

  // Close any existing flag panels so resolve sheet appears on top
  document.getElementById('dash-flags-panel')?.remove();
  document.getElementById('report-flag-panel')?.remove();
  document.getElementById('crew-prop-flags-sheet')?.remove();

  const sheet = document.createElement('div');
  sheet.id = 'manager-resolve-sheet';
  sheet.className = 'overlay open';
  sheet.style.zIndex = '600';

  // Build sheet using DOM to avoid template literal escaping issues
  const sheetDiv = document.createElement('div');
  sheetDiv.className = 'sheet';
  // drag handle
  const handle = document.createElement('div');
  handle.style.cssText = 'width:36px;height:4px;background:var(--border2);border-radius:2px;margin:0 auto 16px;';
  sheetDiv.insertBefore(handle, sheetDiv.firstChild);

  sheetDiv.innerHTML =
    '<div class="sheet-hdr">' +
      '<div class="sheet-title" style="margin-bottom:0;">Resolve Flag</div>' +
      '<button id="mgr-resolve-close" style="background:none;border:none;color:var(--text3);font-size:24px;cursor:pointer;">✕</button>' +
    '</div>' +
    '<div style="background:var(--bg3);border-radius:12px;padding:12px;margin-bottom:14px;border:1px solid var(--border);">' +
      '<div style="font-size:13px;font-weight:700;color:var(--orange);">' + f.service + ' — ' + f.priority + ' Priority</div>' +
      '<div style="font-size:13px;color:var(--text2);margin-top:4px;">' + f.note + '</div>' +
    '</div>' +
    '<textarea class="inp" id="mgr-resolve-note" placeholder="Resolution notes..." rows="2" style="margin-bottom:12px;"></textarea>' +
    '<div id="flag-photo-required-msg" style="font-size:13px;font-weight:700;color:var(--red);margin-bottom:8px;">' + t('Take a photo to close this flag') + '</div>' +
    '<label class="photo-zone" for="mgr-resolve-input" id="mgr-resolve-zone" style="margin-bottom:12px;padding:16px;cursor:pointer;">' +
      '<div style="font-size:28px;margin-bottom:6px;">📷</div>' +
      '<div style="font-size:13px;color:var(--text3);">Tap to take or choose a photo</div>' +
      '<input type="file" id="mgr-resolve-input" accept="image/*" style="display:none;"/>' +
    '</label>' +
    (state.role==='manager' && !(window.matchMedia && window.matchMedia('(max-width: 767px)').matches)
      ? '<label style="display:flex;gap:8px;align-items:flex-start;margin-bottom:12px;font-size:13px;color:var(--text2);"><input type="checkbox" id="mgr-resolve-override" style="margin-top:3px;"> <span>Resolve without a photo. A note is required. Use this only when the flag is closed without a visit.</span></label>'
      : '') +
    '<button id="mgr-resolve-submit-btn" class="btn btn-green" style="margin-bottom:8px;opacity:.4;cursor:not-allowed;" disabled>' + t('Take a photo to close this flag') + '</button>' +
    '<button id="mgr-resolve-cancel-btn" class="btn btn-outline">Cancel</button>';

  sheet.appendChild(sheetDiv);
  document.body.appendChild(sheet);

  // Wire up events after DOM insertion
  document.getElementById('mgr-resolve-close').onclick   = () => sheet.remove();
  document.getElementById('mgr-resolve-cancel-btn').onclick = () => sheet.remove();

  // Add preview img to sheet
  window._mgrResolveBusy = false;
  var resolvePreviewImg = document.createElement('img');
  resolvePreviewImg.id = 'mgr-resolve-preview';
  resolvePreviewImg.style.cssText = 'display:none;width:100%;border-radius:10px;margin-bottom:12px;max-height:200px;object-fit:cover;';
  var resolveBtn = document.getElementById('mgr-resolve-submit-btn');
  sheetDiv.insertBefore(resolvePreviewImg, resolveBtn);

  // File input change - use readFileAsDataUrl for HEIC support
  document.getElementById('mgr-resolve-input').onchange = function() {
    const file = this.files[0];
    if (!file) return;
    window._mgrResolveBusy = true;   // photo picked but not processed yet
    const zoneEl = document.getElementById('mgr-resolve-zone');
    const zoneTxt = zoneEl && zoneEl.querySelector('div:nth-child(2)');
    if (zoneTxt) zoneTxt.textContent = '⏳ Processing photo…';
    readFileAsDataUrl(file, function(dataUrl) {
      if (!dataUrl) { window._mgrResolveBusy = false; toast('Could not read photo — try again'); if (zoneTxt) zoneTxt.textContent = 'Could not read photo — tap to retry'; return; }
      compressPhoto(dataUrl, 800, 0.82, function(compressed) {
        window._mgrResolveBusy = false;
        const preview = document.getElementById('mgr-resolve-preview');
        const zone    = document.getElementById('mgr-resolve-zone');
        const btn     = document.getElementById('mgr-resolve-submit-btn');
        if (preview) { preview.src = compressed; preview.dataset.compressed = compressed; preview.style.display = 'block'; }
        if (zone)    zone.style.display = 'none';
        var reqMsg = document.getElementById('flag-photo-required-msg');
        if (reqMsg) reqMsg.style.display = 'none';
        if (btn)     { btn.textContent = '✓ Mark Resolved'; btn.disabled = false; btn.style.opacity = '1'; btn.style.cursor = 'pointer'; }
        refreshMgrResolveBtn();
      });
    });
  };

  function refreshMgrResolveBtn() {
    var preview = document.getElementById('mgr-resolve-preview');
    var photo = preview && preview.dataset.compressed;
    var override = document.getElementById('mgr-resolve-override');
    var note = (document.getElementById('mgr-resolve-note')?.value || '').trim();
    var btn = document.getElementById('mgr-resolve-submit-btn');
    if (!btn || window._mgrResolveBusy) return;
    var ok = !!photo || !!(override && override.checked && note);
    btn.disabled = !ok;
    btn.style.opacity = ok ? '1' : '.4';
    btn.style.cursor = ok ? 'pointer' : 'not-allowed';
    if (!photo) btn.textContent = ok ? '✓ Resolve without a photo' : t('Take a photo to close this flag');
  }
  var noteEl = document.getElementById('mgr-resolve-note');
  if (noteEl) noteEl.addEventListener('input', refreshMgrResolveBtn);
  var overrideEl = document.getElementById('mgr-resolve-override');
  if (overrideEl) overrideEl.addEventListener('change', refreshMgrResolveBtn);

  // Submit button
  document.getElementById('mgr-resolve-submit-btn').onclick = function() {
    const preview = document.getElementById('mgr-resolve-preview');
    const photo   = preview && preview.dataset.compressed;
    const override = document.getElementById('mgr-resolve-override');
    const note = (document.getElementById('mgr-resolve-note')?.value || '').trim();
    // A photo was picked but is still being processed — submitting now would
    // close the flag before the picture is attached.
    if (window._mgrResolveBusy) { toast('⏳ Photo still processing — one second'); return; }
    // A photo is required. A manager on a wide screen can close without a
    // visit only by checking the override and writing a note.
    if (!photo && !(state.role === 'manager' && override && override.checked && note)) {
      toast(override && override.checked ? t('Add a note to close this flag without a photo') : t('Take a photo to close this flag'));
      return;
    }

    f.resolveNote = document.getElementById('mgr-resolve-note')?.value || '';
    f.resolveDate = new Date().toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
    f.resolved    = true;
    if (photo) f.resolvePhoto = photo; // local copy immediately, if one was taken

    // Save locally and close sheet right away
    save();
    sheet.remove();
    document.getElementById('report-flag-panel')?.remove();
    document.getElementById('dash-flags-panel')?.remove();
    if (propId) openPropDetail(propId);
    renderDashboard();
    renderReports();

    if (!photo) {
      // No photo to upload — just sync the resolution as-is
      gsSave('flags', f);
      toast('Flag resolved ✓');
      return;
    }

    toast('📤 Uploading resolve photo...');

    // Upload to Firebase Storage for cross-device access
    var storagePath = 'photos/resolves/' + f.id + '_' + Date.now() + '.jpg';
    uploadPhotoToStorage(photo, storagePath,
      function(url) {
        f.resolvePhoto = url;
        try {
          var photos = JSON.parse(localStorage.getItem('dlphotos') || '{}');
          photos['flagresolve_' + f.id] = url;
          localStorage.setItem('dlphotos', JSON.stringify(photos));
        } catch(e) {}
        save();
        gsSave('flags', f);
        renderDashboard();
        renderReports();
        toast('Flag resolved ✓');
      },
      function(err) {
        console.warn('Resolve photo upload failed:', err);
        f.resolvePhoto = '';
        gsSave('flags', f);
        queuePendingPhoto({ kind:'flag', dataUrl:photo, path:storagePath, recordId:f.id, field:'resolvePhoto' });
      }
    );
  };
}


function previewMgrResolve(input) {
  const file = input.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const img = document.getElementById('mgr-resolve-preview');
    img.src = e.target.result; img.style.display = 'block';
    document.getElementById('mgr-resolve-zone').style.display = 'none';
    document.getElementById('mgr-resolve-actions').style.display = 'flex';
  };
  reader.readAsDataURL(file);
}

function submitMgrResolve(flagId, propId) {
  const previewEl = document.getElementById('mgr-resolve-preview');
  const photo = previewEl?.src?.startsWith('data:') ? previewEl.src : null;
  if (!photo) { toast(t('Take a photo to close this flag')); return; }
  const f = state.flags.find(x => x.id === flagId);
  if (f) {
    f.resolveNote = document.getElementById('mgr-resolve-note')?.value || '';
    f.resolveDate = new Date().toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
    f.resolved = true;
    if (photo) {
      // Keep local copy immediately, then upload to Firebase Storage
      f.resolvePhoto = photo;
      save();
      var storagePath2 = 'photos/resolves/' + f.id + '_' + Date.now() + '.jpg';
      uploadPhotoToStorage(photo, storagePath2,
        function(url) {
          f.resolvePhoto = url;
          try {
            var photos = JSON.parse(localStorage.getItem('dlphotos') || '{}');
            photos['flagresolve_' + f.id] = url;
            localStorage.setItem('dlphotos', JSON.stringify(photos));
          } catch(e) {}
          save();
          gsSave('flags', f);
        },
        function(err) {
          console.warn('Manager resolve photo upload failed:', err);
          f.resolvePhoto = '';
          gsSave('flags', f);
          queuePendingPhoto({ kind:'flag', dataUrl:photo, path:storagePath2, recordId:f.id, field:'resolvePhoto' });
        }
      );
    } else {
      gsSave('flags', f);
    }
  }
  save(); document.getElementById('manager-resolve-sheet')?.remove();
  openPropDetail(propId); renderDashboard(); toast('Flag resolved ✓');
}

function openAddProperty() {
  // build service checkboxes
  document.getElementById('np-services').innerHTML = SERVICES.map(s =>
    `<label style="display:flex;align-items:center;gap:8px;cursor:pointer;padding:6px 10px;background:var(--bg4);border-radius:8px;border:1px solid var(--border2);transition:background .15s,border-color .15s;">
      <input type="checkbox" value="${s}" style="width:16px;height:16px;accent-color:var(--green);cursor:pointer;" onchange="updateServiceCheckLabel(this)"/>
      <span style="font-size:12px;font-weight:600;">${s}</span>
    </label>`
  ).join('');
  openOverlay('add-prop-overlay');
}

// Toggles the visible highlight on a service checkbox's label — checkboxes
// alone gave no visual feedback that a service had actually been selected.
function updateServiceCheckLabel(input) {
  var label = input.parentElement;
  if (input.checked) {
    label.style.background = 'rgba(63,185,80,.14)';
    label.style.borderColor = 'var(--green)';
  } else {
    label.style.background = 'var(--bg4)';
    label.style.borderColor = 'var(--border2)';
  }
}

function saveProperty() {
  const name = document.getElementById('np-name').value.trim();
  const address = document.getElementById('np-address').value.trim();
  if (!name) { toast('Enter customer name'); return; }
  const services = [...document.querySelectorAll('#np-services input:checked')].map(i => i.value);
  const newProp = { id: uid(), name, address,
    phone: document.getElementById('np-phone').value,
    email: (document.getElementById('np-email').value || '').trim().toLowerCase(),
    notes: document.getElementById('np-notes').value, services };
  state.properties.push(newProp);
  saveAndSync('properties', newProp); closeOverlay('add-prop-overlay');
  ['np-name','np-address','np-phone','np-notes'].forEach(id => document.getElementById(id).value='');
  renderProperties(); toast('Property saved!');
}

// Archiving instead of deleting — keeps the property record, its full
// service history, and its links to past routes/flags/work orders fully
// intact. It just gets excluded from the active Properties list, Property
// Map, and route-assignment tools, without erasing anything.
function archiveProperty(id) {
  var p = state.properties.find(x => x.id === id);
  if (!p) return;
  if (state.role !== 'manager') { toast('Manager access only'); return; }
  p.archived = true;
  p.archivedAt = new Date().toLocaleDateString('en-US');
  saveAndSync('properties', p);
  openPropDetail(id);
  renderProperties();
  renderDashboard();
  toast('📦 Property archived');
}

function unarchiveProperty(id) {
  var p = state.properties.find(x => x.id === id);
  if (!p) return;
  if (state.role !== 'manager') { toast('Manager access only'); return; }
  p.archived = false;
  p.archivedAt = '';
  saveAndSync('properties', p);
  openPropDetail(id);
  renderProperties();
  renderDashboard();
  toast('✓ Property restored to active');
}

function deleteProperty(id) {
  if (state.role !== 'manager') { toast('Manager access only'); return; }
  if (!confirm('Delete this property? This will also remove it from routes.')) return;
  state.properties = state.properties.filter(p => p.id !== id);
  state.routes.forEach(r => { r.stops = r.stops?.filter(s => s.propId !== id) || []; });
  save();
  // delete from Firestore
  gsDelete('properties', id);
  if (typeof gsDelete === 'function') gsDelete('propertyPrivate', id); // RATE SPLIT: remove orphaned rate doc (manager only; rules deny others)
  state.routes.forEach(r => gsSave('routes', r));
  closePanel('prop-panel'); renderProperties(); renderDashboard(); toast('Property deleted');
}
