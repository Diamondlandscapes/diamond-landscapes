// Week instances for undated repeating routes.
// Completions are written onto the route document (stops + completedWeekKey)
// so they sync with the existing routes rules, and onto routeWeeks/{weekKey}
// so the due-stop list is shared. routeWeeks rules are in
// firestore.rules.projects-full and are not live until the owner publishes them.
// Classic script. Depends on scripts/schedule-model.js (week keys, due checks).

function _routeWeekMap() {
  if (!state.routeWeeks || typeof state.routeWeeks !== 'object' || Array.isArray(state.routeWeeks)) {
    state.routeWeeks = {};
  }
  return state.routeWeeks;
}

function _blankWeekStop(propId) {
  return {
    propId: propId,
    completed: false,
    completedAt: '',
    completedServices: [],
    photos: [],
    notes: ''
  };
}

// Copy a this-week completion from the route template onto the instance stop.
// Returns true when the instance changed.
function overlayWeekCompletions(route, instance, date) {
  if (!route || !instance || route.date || typeof stopCompletedOn !== 'function') return false;
  var changed = false;
  (instance.stops || []).forEach(function(s) {
    if (!s || s.completed) return;
    var src = (route.stops || []).find(function(t) { return t && t.propId === s.propId; });
    if (!src || !stopCompletedOn(route, src, date)) return;
    s.completed = true;
    s.completedAt = src.completedAt || '';
    s.completedAtISO = src.completedAtISO || '';
    s.completedBy = src.completedBy || '';
    s.completedServices = src.completedServices || [];
    s.completedNotes = src.completedNotes || '';
    s.completedPhoto = src.completedPhoto || '';
    s.completedPhotoFront = src.completedPhotoFront || '';
    s.completedPhotoBack = src.completedPhotoBack || '';
    s.completedWeekKey = src.completedWeekKey || getWeekKey(route.id, date);
    if (src.navigateTappedAtISO) s.navigateTappedAtISO = src.navigateTappedAtISO;
    changed = true;
  });
  return changed;
}

function persistWeekInstance(instance) {
  if (!instance) return;
  var key = instance.weekKey || instance.id;
  if (!key) return;
  instance.id = key;
  instance.weekKey = key;
  _routeWeekMap()[key] = instance;
  save();
  try { gsSave('routeWeeks', instance); } catch (e) {}
}

function getOrCreateWeekInstance(route, date) {
  if (!route) return null;
  var when = date instanceof Date ? date : (date ? parseLocalDate(date) : new Date());
  var map = _routeWeekMap();
  var key = getWeekKey(route.id, when);
  var created = false;
  if (!map[key]) {
    var dueStops = (route.stops || []).filter(function(s) {
      var prop = (state.properties || []).find(function(p) { return p.id === s.propId; });
      return typeof stopDueOnDate === 'function'
        ? stopDueOnDate(prop, route.day, when)
        : true;
    }).map(function(s) { return _blankWeekStop(s.propId); });
    map[key] = {
      id: key,
      routeId: route.id,
      weekKey: key,
      weekMonday: getMondayOfWeek(when).toISOString().slice(0, 10),
      stops: dueStops,
      generatedAt: new Date().toISOString()
    };
    created = true;
  }
  var changed = overlayWeekCompletions(route, map[key], when);
  if (created || changed) persistWeekInstance(map[key]);
  return map[key];
}

function markWeekStopDone(routeId, propId, date) {
  var route = (state.routes || []).find(function(r) { return r.id === routeId; });
  if (!route) return;
  var when = date instanceof Date ? date : (date ? parseLocalDate(date) : new Date());
  var instance = getOrCreateWeekInstance(route, when);
  var stop = instance && (instance.stops || []).find(function(s) { return s.propId === propId; });
  if (!stop || !stop.completed) return;
  if (!confirm('Reopen this stop? It will be marked incomplete.')) return;
  _clearStopCompletion(stop);
  var template = (route.stops || []).find(function(t) { return t.propId === propId; });
  if (template && typeof stopCompletedOn === 'function' && stopCompletedOn(route, template, when)) {
    _clearStopCompletion(template);
    saveAndSync('routes', route);
  }
  persistWeekInstance(instance);
  if (document.getElementById('cw-route-content')) renderCwDayContent();
  if (document.getElementById('field-stops')) loadFieldView();
  toast('Stop reopened');
}

function _clearStopCompletion(stop) {
  stop.completed = false;
  stop.completedAt = '';
  stop.completedAtISO = '';
  stop.completedBy = '';
  stop.completedServices = [];
  stop.completedNotes = '';
  stop.completedPhoto = '';
  stop.completedPhotoFront = '';
  stop.completedPhotoBack = '';
  stop.completedWeekKey = '';
}

function getWeekInstanceSummary(route, date) {
  if (!route) return { done: 0, total: 0 };
  var when = date instanceof Date ? date : (date ? parseLocalDate(date) : new Date());
  var map = (state.routeWeeks && !Array.isArray(state.routeWeeks)) ? state.routeWeeks : {};
  var key = getWeekKey(route.id, when);
  var instance = map[key];
  if (!instance) {
    var total = (route.stops || []).filter(function(s) {
      var prop = (state.properties || []).find(function(p) { return p.id === s.propId; });
      return typeof stopDueOnDate === 'function' ? stopDueOnDate(prop, route.day, when) : true;
    }).length;
    var done = (route.stops || []).filter(function(s) {
      return typeof stopCompletedOn === 'function' && stopCompletedOn(route, s, when);
    }).length;
    return { done: done, total: total };
  }
  var done2 = (instance.stops || []).filter(function(s) {
    if (!s) return false;
    if (s.completed && (route.date || typeof stopCompletedOn !== 'function' || stopCompletedOn(route, s, when) || !s.completedWeekKey)) return true;
    var src = (route.stops || []).find(function(t) { return t.propId === s.propId; });
    return src && typeof stopCompletedOn === 'function' && stopCompletedOn(route, src, when);
  }).length;
  return { done: done2, total: instance.stops.length };
}

// Stops the office and the crew should count for this date.
// Dated routes use their own list. Undated routes use the week instance
// when one exists, with completions from the route document overlaid.
function stopsForToday(route, date) {
  if (!route) return [];
  var when = date instanceof Date ? date : (date ? parseLocalDate(date) : new Date());
  if (route.date) return route.stops || [];
  var map = (state.routeWeeks && !Array.isArray(state.routeWeeks)) ? state.routeWeeks : {};
  var inst = map[getWeekKey(route.id, when)];
  if (inst && inst.stops) {
    return inst.stops.map(function(s) {
      if (!s) return s;
      if (s.completed) return s;
      var src = (route.stops || []).find(function(t) { return t && t.propId === s.propId; });
      if (!src || typeof stopCompletedOn !== 'function' || !stopCompletedOn(route, src, when)) return s;
      return Object.assign({}, s, {
        completed: true,
        completedAt: src.completedAt || '',
        completedAtISO: src.completedAtISO || '',
        completedBy: src.completedBy || '',
        completedServices: src.completedServices || [],
        completedNotes: src.completedNotes || '',
        completedPhoto: src.completedPhoto || '',
        completedPhotoFront: src.completedPhotoFront || '',
        completedPhotoBack: src.completedPhotoBack || '',
        completedWeekKey: src.completedWeekKey || '',
        navigateTappedAtISO: src.navigateTappedAtISO || s.navigateTappedAtISO || ''
      });
    });
  }
  return (route.stops || []).filter(function(s) {
    var prop = (state.properties || []).find(function(p) { return p.id === s.propId; });
    return typeof stopDueOnDate === 'function' ? stopDueOnDate(prop, route.day, when) : true;
  });
}

function countDoneToday(route, date) {
  var when = date instanceof Date ? date : (date ? parseLocalDate(date) : new Date());
  return stopsForToday(route, when).filter(function(s) {
    if (typeof stopCompletedOn === 'function') return stopCompletedOn(route, s, when);
    return !!(s && s.completed);
  }).length;
}

function _mergeWeekStops(localStops, remoteStops) {
  var byId = {};
  var order = [];
  function take(s) {
    if (!s || !s.propId) return;
    if (!byId[s.propId]) order.push(s.propId);
    var prev = byId[s.propId];
    if (!prev) { byId[s.propId] = Object.assign({}, s); return; }
    if (s.completed && !prev.completed) byId[s.propId] = Object.assign({}, prev, s);
    else if (s.completed && prev.completed && ((s.completedPhoto && !prev.completedPhoto) || (s.completedPhotoFront && !prev.completedPhotoFront) || (s.completedPhotoBack && !prev.completedPhotoBack))) {
      byId[s.propId] = Object.assign({}, prev, s);
    }
  }
  (remoteStops || []).forEach(take);
  (localStops || []).forEach(take);
  return order.map(function(id) { return byId[id]; });
}

function _applyRouteWeekDocs(docs) {
  var prev = _routeWeekMap();
  var next = {};
  var heal = [];
  (docs || []).forEach(function(d) {
    if (!d) return;
    var key = d.weekKey || d.id;
    if (!key) return;
    var local = prev[key];
    var merged = d;
    if (local && local.stops) {
      var stops = _mergeWeekStops(local.stops, d.stops);
      var remoteDone = (d.stops || []).filter(function(s) { return s && s.completed; }).length;
      var mergedDone = stops.filter(function(s) { return s && s.completed; }).length;
      merged = Object.assign({}, d, { id: key, weekKey: key, stops: stops });
      if (mergedDone > remoteDone) heal.push(merged);
    } else {
      merged = Object.assign({}, d, { id: key, weekKey: key });
    }
    next[key] = merged;
  });
  Object.keys(prev).forEach(function(key) {
    if (next[key] || !prev[key] || !prev[key].generatedAt) return;
    var age = Date.now() - new Date(prev[key].generatedAt).getTime();
    if (age >= 0 && age < 120000) next[key] = prev[key];
  });
  state.routeWeeks = next;
  heal.forEach(function(d) { try { gsSave('routeWeeks', d); } catch (e) {} });
}

function _mergeUndatedRoutes(docs) {
  var incoming = (docs || []).slice();
  var ids = {};
  incoming.forEach(function(r) { if (r && r.id) ids[r.id] = true; });
  (state.routes || []).forEach(function(r) {
    if (r && !r.date && r.id && !ids[r.id]) incoming.push(r);
  });
  return incoming;
}
