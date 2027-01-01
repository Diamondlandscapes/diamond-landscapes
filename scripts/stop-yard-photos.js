/* Residential route stops need two completion photos: front yard and backyard.
   Commercial community stops keep the single property photo. Work orders are
   unchanged. Classic script + CommonJS. */
(function (root) {
  'use strict';

  var SLOTS = [
    { key: 'front', field: 'photoFront', stopField: 'completedPhotoFront', en: 'Front yard', es: 'Foto del jardín delantero' },
    { key: 'back', field: 'photoBack', stopField: 'completedPhotoBack', en: 'Backyard', es: 'Foto del patio trasero' }
  ];

  function isCommunityProperty(prop) {
    if (typeof _cuCommunity === 'function') return !!_cuCommunity(prop);
    var c = prop && prop.community;
    return !!(c && c.enabled !== false && Array.isArray(c.villages) && c.villages.length);
  }

  function isResidentialStop(prop) {
    return !!prop && !isCommunityProperty(prop);
  }

  function needsTwoYardPhotos(prop, role) {
    return role !== 'manager' && isResidentialStop(prop);
  }

  function slotLabel(slot, lang) {
    if (!slot) return '';
    return lang === 'es' ? slot.es : slot.en;
  }

  function photoValue(v) {
    v = String(v || '');
    if (!v || v === '[uploading]' || v === '[photo]') return '';
    if (v.indexOf('data:') === 0 || v.indexOf('https://') === 0 || v.indexOf('http://') === 0) return v;
    return '';
  }

  function yardPhotosFromStop(stop) {
    stop = stop || {};
    var front = photoValue(stop.completedPhotoFront) || photoValue(stop.completedPhoto);
    var back = photoValue(stop.completedPhotoBack);
    return {
      front: front,
      back: back,
      hasPair: !!(photoValue(stop.completedPhotoFront) || photoValue(stop.completedPhotoBack)),
      single: (!photoValue(stop.completedPhotoFront) && !photoValue(stop.completedPhotoBack))
        ? photoValue(stop.completedPhoto) : ''
    };
  }

  function yardPhotosFromLog(entry) {
    entry = entry || {};
    var front = photoValue(entry.photoFront) || photoValue(entry.photo);
    var back = photoValue(entry.photoBack);
    return {
      front: front,
      back: back,
      hasPair: !!(photoValue(entry.photoFront) || photoValue(entry.photoBack)),
      single: (!photoValue(entry.photoFront) && !photoValue(entry.photoBack))
        ? photoValue(entry.photo) : ''
    };
  }

  function completionPhotosReady(c, role) {
    c = c || {};
    if (needsTwoYardPhotos(c.prop, role)) return !!(c.photoFront && c.photoBack);
    if (role === 'manager') return true;
    return !!c.photo;
  }

  function missingYardPhotoMessage(lang) {
    return lang === 'es'
      ? 'Agrega la foto del jardín delantero y la del patio trasero para completar.'
      : 'Add the front yard photo and the backyard photo to complete.';
  }

  function escAttr(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function onePhotoHtml(url, caption, title) {
    if (!url) return '';
    var safeUrl = escAttr(url);
    var safeTitle = escAttr(title || caption || '');
    return '<div style="margin-top:8px;">'
      + (caption ? '<div style="font-size:11px;font-weight:700;color:var(--text3);margin-bottom:4px;">' + escAttr(caption) + '</div>' : '')
      + '<img src="' + safeUrl + '" referrerpolicy="no-referrer" onclick="openPhoto(\'' + safeUrl.replace(/'/g, "\\'") + '\',\'' + safeTitle.replace(/'/g, "\\'") + '\')" style="width:100%;border-radius:8px;max-height:180px;object-fit:cover;cursor:zoom-in;display:block;" onerror="this.style.display=\'none\'"/>'
      + '</div>';
  }

  function stopPhotosHtml(stop, opts) {
    opts = opts || {};
    var lang = opts.lang === 'es' ? 'es' : 'en';
    var name = opts.name || '';
    var photos = yardPhotosFromStop(stop);
    if (photos.hasPair) {
      return onePhotoHtml(photos.front, slotLabel(SLOTS[0], lang), name + ' — ' + slotLabel(SLOTS[0], lang))
        + onePhotoHtml(photos.back, slotLabel(SLOTS[1], lang), name + ' — ' + slotLabel(SLOTS[1], lang));
    }
    if (photos.single) {
      return onePhotoHtml(photos.single, '', name + (opts.legacyTitle || ' — Completion Photo'));
    }
    return opts.emptyHtml || '';
  }

  function logPhotosHtml(entry, opts) {
    opts = opts || {};
    var lang = opts.lang === 'es' ? 'es' : 'en';
    var photos = yardPhotosFromLog(entry);
    if (photos.hasPair) {
      return onePhotoHtml(photos.front, slotLabel(SLOTS[0], lang), (opts.title || 'Service Photo') + ' — ' + slotLabel(SLOTS[0], lang))
        + onePhotoHtml(photos.back, slotLabel(SLOTS[1], lang), (opts.title || 'Service Photo') + ' — ' + slotLabel(SLOTS[1], lang));
    }
    if (photos.single) {
      return onePhotoHtml(photos.single, '', opts.title || 'Service Photo');
    }
    return '';
  }

  function stripDataUrl(v) {
    return (v && String(v).indexOf('data:') === 0) ? '' : (v || '');
  }

  function sanitizeStopPhotos(stop) {
    if (!stop) return stop;
    stop.completedPhoto = stripDataUrl(stop.completedPhoto);
    stop.completedPhotoFront = stripDataUrl(stop.completedPhotoFront);
    stop.completedPhotoBack = stripDataUrl(stop.completedPhotoBack);
    return stop;
  }

  function sanitizeLogPhotos(entry) {
    if (!entry) return entry;
    entry.photo = stripDataUrl(entry.photo);
    entry.photoFront = stripDataUrl(entry.photoFront);
    entry.photoBack = stripDataUrl(entry.photoBack);
    return entry;
  }

  function clearStopPhotos(stop) {
    if (!stop) return stop;
    stop.completedPhoto = '';
    stop.completedPhotoFront = '';
    stop.completedPhotoBack = '';
    return stop;
  }

  function applyUploadedStopPhoto(stop, field, url) {
    if (!stop || !url) return stop;
    field = field || 'completedPhoto';
    stop[field] = url;
    if (field === 'completedPhotoFront' || field === 'completedPhoto') stop.completedPhoto = url;
    return stop;
  }

  function applyUploadedLogPhoto(entry, field, url) {
    if (!entry || !url) return entry;
    field = field || 'photo';
    if (field === 'completedPhotoFront' || field === 'photoFront' || field === 'photo' || field === 'completedPhoto') {
      entry.photoFront = url;
      entry.photo = url;
    } else if (field === 'completedPhotoBack' || field === 'photoBack') {
      entry.photoBack = url;
    } else {
      entry[field] = url;
    }
    return entry;
  }

  var api = {
    SLOTS: SLOTS,
    isCommunityProperty: isCommunityProperty,
    isResidentialStop: isResidentialStop,
    needsTwoYardPhotos: needsTwoYardPhotos,
    slotLabel: slotLabel,
    yardPhotosFromStop: yardPhotosFromStop,
    yardPhotosFromLog: yardPhotosFromLog,
    completionPhotosReady: completionPhotosReady,
    missingYardPhotoMessage: missingYardPhotoMessage,
    stopPhotosHtml: stopPhotosHtml,
    logPhotosHtml: logPhotosHtml,
    sanitizeStopPhotos: sanitizeStopPhotos,
    sanitizeLogPhotos: sanitizeLogPhotos,
    clearStopPhotos: clearStopPhotos,
    applyUploadedStopPhoto: applyUploadedStopPhoto,
    applyUploadedLogPhoto: applyUploadedLogPhoto
  };

  root.StopYardPhotos = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

// Local-only residential yard-photo fixture. localhost ?fixture=yardphotos
function startYardPhotosFixture() {
  if (window._dlFixtureName !== 'yardphotos') return;
  var asCrew = true;
  try { asCrew = new URLSearchParams(location.search).get('as') !== 'manager'; } catch (e) {}
  var day = new Date().toISOString().slice(0, 10);
  var front = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="#2f6b3a"/><text x="40" y="210" fill="#fff" font-size="42" font-family="sans-serif">Front yard</text></svg>');
  var back = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="#3d5a80"/><text x="40" y="210" fill="#fff" font-size="42" font-family="sans-serif">Backyard</text></svg>');
  state.crew = [{ id: 'yulieth', name: 'Yulieth', role: 'Crew' }];
  state.loggedInCrewId = 'yulieth';
  state.properties = [
    {
      id: 'prop_home', name: 'TEST Home', address: '12 Oak St',
      phone: '', frequency: 'Weekly', notes: '', services: ['Mow & Edge', 'Blow & Clean'], checklist: [],
      serviceLog: asCrew ? [] : [{
        id: 'log_home', date: 'Jan 1, 2027', crewName: 'Yulieth', routeId: 'route_home',
        services: ['Mow & Edge'], notes: '', photo: front, photoFront: front, photoBack: back
      }]
    },
    {
      id: 'prop_hoa', name: 'TEST Lexington Club', address: '7799 Example Blvd',
      phone: '', frequency: 'Weekly', notes: '', services: ['Weed Control'], checklist: [],
      community: { enabled: true, villages: [{ name: 'Village 1', sort: 1, addresses: [] }] }
    }
  ];
  state.routes = [{
    id: 'route_home', name: 'TEST residential', date: day, crewId: 'yulieth',
    stops: [asCrew
      ? { propId: 'prop_home', completed: false }
      : {
          propId: 'prop_home', completed: true, completedAt: 'Jan 1, 2027',
          completedAtISO: new Date().toISOString(), completedBy: 'Yulieth',
          completedServices: ['Mow & Edge'], completedNotes: '',
          completedPhoto: front, completedPhotoFront: front, completedPhotoBack: back
        }]
  }, {
    id: 'route_hoa', name: 'TEST community', date: day, crewId: 'yulieth',
    stops: [{ propId: 'prop_hoa', completed: false }]
  }];
  state.flags = [];
  try { dismissLoginScreen(asCrew ? 'field' : 'manager'); } catch (e2) { console.warn(e2); }
  if (!asCrew) applyRole('manager');
  setTimeout(function () {
    if (asCrew) {
      switchTab('field');
      if (typeof loadFieldView === 'function') loadFieldView();
      if (typeof openStopCompletion === 'function') openStopCompletion('route_home', 'prop_home');
    } else {
      switchTab('routes');
      if (typeof openRouteDetail === 'function') openRouteDetail('route_home');
      setTimeout(function () {
        if (typeof toggleStop === 'function') toggleStop('stop-route_home-0');
      }, 200);
    }
    window._yardPhotosFixtureReady = true;
  }, 350);
}
