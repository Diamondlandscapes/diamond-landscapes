/* Diamond Landscapes — work order reference photos
   Classic script, shared globals, no build step. Loaded from index.html.
   Reference photos show what needs fixing. They stay separate from
   completedPhoto. Crew can view and enlarge them; only a manager (or the
   assistant bot, over REST) can add or remove them.
   node scripts/workorders-refphotos.test.mjs */
(function (root) {
  'use strict';

  var MAX_REF_PHOTOS = 6;
  var PATH_RE = /^workOrderRefs\/([A-Za-z0-9_-]{4,80})\/ref_[a-z0-9]{6,20}\.jpg$/;

  function woIdOk(id) {
    return typeof id === 'string' && /^[A-Za-z0-9_-]{4,80}$/.test(id);
  }

  function refPathOk(path, woId) {
    if (typeof path !== 'string') return false;
    var m = PATH_RE.exec(path);
    if (!m) return false;
    return !woId || m[1] === woId;
  }

  function newRefToken() {
    return (Date.now().toString(36) + Math.random().toString(36).slice(2, 8)).replace(/[^a-z0-9]/g, '').slice(0, 12);
  }

  function referencePath(woId, token) {
    var t = String(token || newRefToken()).toLowerCase().replace(/[^a-z0-9]/g, '');
    if (t.length < 6) t = (t + 'abcdef').slice(0, 6);
    if (t.length > 20) t = t.slice(0, 20);
    return 'workOrderRefs/' + woId + '/ref_' + t + '.jpg';
  }

  function listOf(wo) {
    return (wo && Array.isArray(wo.referencePhotos)) ? wo.referencePhotos : [];
  }

  function photoUrlOk(url) {
    if (typeof url !== 'string' || !url) return false;
    if (url.indexOf('https://') === 0 && url.length < 2000) return true;
    if (url.indexOf('data:image/') === 0 && url.length > 100) return true;
    return false;
  }

  function displayUrl(photo) {
    if (!photo) return '';
    if (photoUrlOk(photo.url)) return photo.url;
    try {
      var cache = JSON.parse(localStorage.getItem('dlrefphotos') || '{}');
      var cached = photo.path && cache[photo.path];
      if (photoUrlOk(cached)) return cached;
    } catch (e) {}
    return '';
  }

  function visiblePhotos(wo) {
    return listOf(wo).filter(function (p) {
      return p && refPathOk(p.path, wo && wo.id) && displayUrl(p);
    });
  }

  function cacheRefPhoto(path, url) {
    if (!path || !url) return;
    try {
      var cache = JSON.parse(localStorage.getItem('dlrefphotos') || '{}');
      cache[path] = url;
      localStorage.setItem('dlrefphotos', JSON.stringify(cache));
    } catch (e) {}
  }

  function clearCachedRefPhoto(path) {
    if (!path) return;
    try {
      var cache = JSON.parse(localStorage.getItem('dlrefphotos') || '{}');
      delete cache[path];
      localStorage.setItem('dlrefphotos', JSON.stringify(cache));
    } catch (e) {}
  }

  function sanitizeForSave(list) {
    if (!Array.isArray(list)) return list;
    return list.map(function (p) {
      if (!p || typeof p !== 'object') return p;
      var url = typeof p.url === 'string' ? p.url : '';
      if (url.indexOf('data:') === 0) url = '';
      return { url: url, path: typeof p.path === 'string' ? p.path : '' };
    }).filter(function (p) {
      return p && refPathOk(p.path);
    });
  }

  function addPhoto(wo, photo) {
    if (!wo || !woIdOk(wo.id)) return { ok: false, error: 'Work order is missing.' };
    var list = listOf(wo).slice();
    if (list.length >= MAX_REF_PHOTOS) return { ok: false, error: '6 reference photos is the limit.' };
    var path = String(photo && photo.path || '');
    var url = String(photo && photo.url || '');
    if (!refPathOk(path, wo.id)) return { ok: false, error: 'That photo path is not valid.' };
    if (url && !photoUrlOk(url) && url !== '') return { ok: false, error: 'That photo link is not valid.' };
    if (list.some(function (p) { return p && p.path === path; })) return { ok: true, duplicate: true, workOrder: wo };
    list.push({ url: url.indexOf('https://') === 0 ? url : (url.indexOf('data:') === 0 ? url : ''), path: path });
    wo.referencePhotos = list;
    return { ok: true, workOrder: wo };
  }

  function removePhoto(wo, path) {
    if (!wo) return { ok: false, error: 'Work order is missing.' };
    wo.referencePhotos = listOf(wo).filter(function (p) { return !p || p.path !== path; });
    return { ok: true, workOrder: wo };
  }

  function setPhotoUrl(wo, path, url) {
    if (!wo || !refPathOk(path, wo.id)) return false;
    var found = false;
    wo.referencePhotos = listOf(wo).map(function (p) {
      if (!p || p.path !== path) return p;
      found = true;
      return { url: url, path: path };
    });
    return found;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function appState() {
    try {
      if (typeof state !== 'undefined' && state) return state;
    } catch (e) {}
    return root.state || null;
  }

  function crewIsSpanish() {
    try {
      var st = appState();
      return typeof getCrewLang === 'function' && getCrewLang() === 'es'
        && st && st.role !== 'manager';
    } catch (e) { return false; }
  }

  function labels(forceSpanish) {
    var es = forceSpanish === true || crewIsSpanish();
    if (es) {
      return {
        title: 'Fotos de referencia',
        hint: 'Toca una foto para ampliarla. Muestran lo que hay que arreglar.',
        tap: 'Toca para ampliar',
        add: 'Agregar foto de referencia',
        remove: 'Quitar',
        empty: 'No hay fotos de referencia'
      };
    }
    return {
      title: 'Reference photos',
      hint: 'Tap a photo to enlarge. These show what needs fixing.',
      tap: 'Tap to enlarge',
      add: 'Add reference photo',
      remove: 'Remove',
      empty: 'No reference photos'
    };
  }

  function photosHtml(wo, opts) {
    opts = opts || {};
    var manager = !!opts.manager;
    var L = labels(opts.spanish);
    var photos = visiblePhotos(wo);
    if (!photos.length && !manager) return '';
    var boxId = opts.boxId ? ' id="' + esc(opts.boxId) + '"' : '';
    var html = '<div class="wo-ref-photos"' + boxId + ' data-woid="' + esc(wo && wo.id) + '" style="margin-bottom:14px;">'
      + '<div style="font-size:11px;color:var(--text3);font-weight:700;letter-spacing:1px;margin-bottom:6px;">' + esc(L.title).toUpperCase() + '</div>';
    if (!manager && photos.length) {
      html += '<div style="font-size:12px;color:var(--text3);margin-bottom:8px;">' + esc(L.hint) + '</div>';
    }
    photos.forEach(function (p) {
      var src = displayUrl(p);
      html += '<button type="button" onclick="openPhoto(\'' + esc(src).replace(/'/g, '') + '\',\'' + esc(L.title) + '\')" style="display:block;width:100%;padding:0;border:none;background:none;cursor:zoom-in;margin-bottom:8px;">'
        + '<img src="' + esc(src) + '" alt="' + esc(L.title) + '" referrerpolicy="no-referrer" style="width:100%;border-radius:10px;max-height:220px;object-fit:cover;display:block;"/>'
        + '<div style="font-size:11px;color:var(--text4);margin-top:4px;text-align:left;">' + esc(L.tap) + '</div>'
        + '</button>';
      if (manager) {
        html += '<button type="button" class="btn-sm" data-woid="' + esc(wo.id) + '" data-path="' + esc(p.path) + '" onclick="managerWORemoveRefPhoto(this.dataset.woid,this.dataset.path)" style="width:100%;margin:-2px 0 10px;background:rgba(248,113,113,.12);color:var(--red);border:1px solid rgba(248,113,113,.3);">' + esc(L.remove) + '</button>';
      }
    });
    if (manager && listOf(wo).length < MAX_REF_PHOTOS) {
      html += '<button type="button" class="btn-sm" data-woid="' + esc(wo.id) + '" onclick="managerWOPickRefPhoto(this.dataset.woid)" style="width:100%;background:rgba(96,165,250,.15);color:var(--blue);border:1px solid rgba(96,165,250,.3);">📷 ' + esc(L.add) + '</button>';
    }
    if (manager && !photos.length) {
      html += '<div style="font-size:12px;color:var(--text4);padding:4px 0 8px;">' + esc(L.empty) + '</div>';
    }
    html += '</div>';
    return html;
  }

  function createDraftHtml() {
    return '<div id="woc-ref-box" style="margin-bottom:12px;">'
      + '<div style="font-size:11px;font-weight:700;color:var(--text3);margin-bottom:4px;">REFERENCE PHOTOS (optional)</div>'
      + '<div style="font-size:12px;color:var(--text4);margin-bottom:8px;">Show the crew what needs fixing. Up to 6 photos. These stay separate from the completion photo.</div>'
      + '<div id="woc-ref-previews"></div>'
      + '<label id="woc-ref-zone" style="display:flex;align-items:center;gap:10px;background:var(--bg3);border:1px dashed var(--border2);border-radius:10px;padding:10px 14px;cursor:pointer;margin-bottom:8px;">'
      + '<span style="font-size:18px;">📷</span><span id="woc-ref-label" style="font-size:13px;color:var(--text3);">Tap to add reference photos</span>'
      + '<input type="file" id="woc-ref-photo" accept="image/*" multiple style="display:none;"/>'
      + '</label></div>';
  }

  function woMatchesStop(wo, prop) {
    if (!wo || !prop) return false;
    if (wo.status === 'completed' || wo.status === 'placeholder' || wo.status === 'archived') return false;
    if (wo.archived === true || wo.archivedAt) return false;
    if (wo.propertyId && wo.propertyId === prop.id) return true;
    var addr = String(wo.address || '').trim().toLowerCase();
    if (!addr || addr.length < 3) return false;
    var pa = String(prop.address || '').trim().toLowerCase();
    var pn = String(prop.name || '').trim().toLowerCase();
    return (pa && (pa === addr || pa.indexOf(addr) !== -1)) || (pn && pn === addr);
  }

  function crewAssignedToStopWo(wo) {
    var st = appState();
    if (!st) return false;
    var crewId = st.loggedInCrewId;
    var crew = crewId ? (st.crew || []).find(function (c) { return c.id === crewId; }) : null;
    if (wo.assignedTo === '__team__') return true;
    if (crewId && wo.assignedTo === crewId) return true;
    if (crew && wo.assignedTo === crew.name) return true;
    if (st.role === 'manager') return true;
    return false;
  }

  function stopWorkOrdersHtml(propId) {
    var st = appState();
    if (!st) return '';
    var prop = (st.properties || []).find(function (p) { return p.id === propId; });
    if (!prop) return '';
    var list = (st.workOrders || []).filter(function (w) {
      if (typeof LangDisplay !== 'undefined' && LangDisplay.isResidentialCommunity && LangDisplay.isResidentialCommunity(w.community)) return false;
      return woMatchesStop(w, prop) && crewAssignedToStopWo(w);
    });
    if (!list.length) return '';
    var es = crewIsSpanish();
    var title = es ? 'Órdenes de trabajo en esta parada' : 'Work orders at this stop';
    var html = '<div class="wo-stop-refs" style="margin-bottom:10px;">'
      + '<div style="font-size:11px;font-weight:800;color:var(--orange);letter-spacing:1px;margin-bottom:8px;">📋 ' + title.toUpperCase() + '</div>';
    list.forEach(function (w) {
      var n = visiblePhotos(w).length;
      var photoNote = n
        ? (es ? (n + ' foto' + (n === 1 ? '' : 's') + ' de referencia') : (n + ' reference photo' + (n === 1 ? '' : 's')))
        : '';
      var req = (typeof LangDisplay !== 'undefined' && LangDisplay.woField) ? LangDisplay.woField(w, 'requestType', 'requestTypeEs') : (w.requestType || '');
      var det = (typeof LangDisplay !== 'undefined' && LangDisplay.woField) ? LangDisplay.woField(w, 'details', 'detailsEs') : (w.details || '');
      html += '<button type="button" onclick="event.stopPropagation();' + (st.role === 'manager' ? 'openWODetail' : 'openCrewWODetail') + '(\'' + esc(w.id) + '\')" style="width:100%;text-align:left;background:rgba(251,146,60,.08);border:1px solid rgba(251,146,60,.3);border-radius:10px;padding:10px 12px;margin-bottom:8px;cursor:pointer;color:var(--text);">'
        + '<div style="font-weight:800;font-size:13px;">#' + esc(w.woNumber || w.id.slice(-4)) + ' · ' + esc(w.ownerName || req || '') + '</div>'
        + '<div style="font-size:12px;color:var(--text3);margin-top:2px;">' + esc(req) + (det ? ': ' + esc(String(det).slice(0, 80)) : '') + '</div>'
        + (photoNote ? '<div style="font-size:11px;color:var(--orange);font-weight:700;margin-top:4px;">📷 ' + esc(photoNote) + '</div>' : '')
        + '</button>';
    });
    html += '</div>';
    return html;
  }

  function findWo(woId) {
    var st = appState();
    return ((st && st.workOrders) || []).find(function (w) { return w.id === woId; });
  }

  function persistWo(wo) {
    if (typeof save === 'function') save();
    if (typeof saveAndSync === 'function') saveAndSync('workOrders', wo);
    else if (typeof gsSave === 'function') gsSave('workOrders', wo);
  }

  function persistWoUploading(wo) {
    if (typeof save === 'function') save();
    if (typeof gsSave === 'function') {
      gsSave('workOrders', Object.assign({}, wo, { referencePhotos: sanitizeForSave(wo.referencePhotos) }));
    }
  }

  function refreshOpenSheets(woId) {
    var wo = findWo(woId);
    if (!wo) return;
    var managerBox = document.getElementById('wo-ref-photos-manager');
    if (managerBox) managerBox.outerHTML = photosHtml(wo, { manager: true, boxId: 'wo-ref-photos-manager' });
    var crewBox = document.getElementById('wo-ref-photos-crew');
    if (crewBox) crewBox.outerHTML = photosHtml(wo, { manager: false, boxId: 'wo-ref-photos-crew' }) || '<div id="wo-ref-photos-crew"></div>';
    var completeBox = document.getElementById('wo-ref-photos-complete');
    if (completeBox) completeBox.outerHTML = photosHtml(wo, { manager: false, boxId: 'wo-ref-photos-complete' }) || '<div id="wo-ref-photos-complete"></div>';
  }

  function uploadRefPhoto(wo, path, dataUrl) {
    cacheRefPhoto(path, dataUrl);
    persistWoUploading(wo);
    if (typeof uploadPhotoToStorage !== 'function') return;
    uploadPhotoToStorage(dataUrl, path,
      function (url) {
        var live = findWo(wo.id) || wo;
        setPhotoUrl(live, path, url);
        cacheRefPhoto(path, url);
        persistWo(live);
        if (typeof toast === 'function') toast('Reference photo uploaded ✓');
        refreshOpenSheets(live.id);
      },
      function () {
        if (typeof queuePendingPhoto === 'function') {
          queuePendingPhoto({ kind: 'woRef', dataUrl: dataUrl, path: path, recordId: wo.id });
        }
      }
    );
  }

  function readAndCompress(file, done) {
    if (typeof readFileAsDataUrl !== 'function' || typeof compressPhoto !== 'function') {
      done(null);
      return;
    }
    readFileAsDataUrl(file, function (dataUrl) {
      if (!dataUrl) { done(null); return; }
      compressPhoto(dataUrl, 1200, 0.90, function (compressed) { done(compressed); });
    });
  }

  root.WORefPhotos = {
    MAX_REF_PHOTOS: MAX_REF_PHOTOS,
    woIdOk: woIdOk,
    refPathOk: refPathOk,
    referencePath: referencePath,
    newRefToken: newRefToken,
    listOf: listOf,
    displayUrl: displayUrl,
    visiblePhotos: visiblePhotos,
    sanitizeForSave: sanitizeForSave,
    addPhoto: addPhoto,
    removePhoto: removePhoto,
    setPhotoUrl: setPhotoUrl,
    photosHtml: photosHtml,
    createDraftHtml: createDraftHtml,
    woMatchesStop: woMatchesStop,
    stopWorkOrdersHtml: stopWorkOrdersHtml,
    labels: labels
  };

  root.woRefPhotosHtml = function (wo, opts) { return photosHtml(wo, opts); };
  root.woStopWorkOrdersHtml = stopWorkOrdersHtml;
  root.woRefCreateDraftHtml = createDraftHtml;

  root.managerWOPickRefPhoto = function (woId) {
    var st = appState();
    if (!st || st.role !== 'manager') return;
    var wo = findWo(woId);
    if (!wo) return;
    if (listOf(wo).length >= MAX_REF_PHOTOS) {
      if (typeof toast === 'function') toast('6 reference photos is the limit.');
      return;
    }
    var fi = document.createElement('input');
    fi.type = 'file';
    fi.accept = 'image/*';
    fi.multiple = true;
    fi.style.cssText = 'position:fixed;top:-999px;left:-999px;opacity:0;';
    document.body.appendChild(fi);
    fi.addEventListener('change', function () {
      var files = Array.prototype.slice.call(fi.files || []);
      fi.remove();
      files.forEach(function (file) {
        readAndCompress(file, function (compressed) {
          if (!compressed) { if (typeof toast === 'function') toast('Could not read photo'); return; }
          var live = findWo(woId);
          if (!live) return;
          var path = referencePath(live.id);
          var added = addPhoto(live, { url: compressed, path: path });
          if (!added.ok) { if (typeof toast === 'function') toast(added.error); return; }
          uploadRefPhoto(live, path, compressed);
          refreshOpenSheets(woId);
        });
      });
    });
    fi.click();
  };

  root.managerWORemoveRefPhoto = function (woId, path) {
    var st = appState();
    if (!st || st.role !== 'manager') return;
    var wo = findWo(woId);
    if (!wo || !refPathOk(path, woId)) return;
    var photo = listOf(wo).find(function (p) { return p && p.path === path; });
    removePhoto(wo, path);
    clearCachedRefPhoto(path);
    if (photo && photo.url && typeof deleteStoragePhoto === 'function') deleteStoragePhoto(photo.url);
    persistWo(wo);
    refreshOpenSheets(woId);
    if (typeof toast === 'function') toast('Reference photo removed');
  };

  root.bindCreateWORefPhotos = function (draft) {
    draft = draft || { photos: [] };
    var input = document.getElementById('woc-ref-photo');
    if (!input) return draft;
    input.onchange = function () {
      var files = Array.prototype.slice.call(this.files || []);
      this.value = '';
      files.forEach(function (file) {
        if (draft.photos.length >= MAX_REF_PHOTOS) {
          if (typeof toast === 'function') toast('6 reference photos is the limit.');
          return;
        }
        readAndCompress(file, function (compressed) {
          if (!compressed) { if (typeof toast === 'function') toast('Could not read photo'); return; }
          if (draft.photos.length >= MAX_REF_PHOTOS) {
            if (typeof toast === 'function') toast('6 reference photos is the limit.');
            return;
          }
          draft.photos.push(compressed);
          var box = document.getElementById('woc-ref-previews');
          var label = document.getElementById('woc-ref-label');
          if (box) {
            box.innerHTML = draft.photos.map(function (src, i) {
              return '<div style="position:relative;margin-bottom:8px;">'
                + '<img src="' + src + '" alt="" style="width:100%;border-radius:10px;max-height:140px;object-fit:cover;"/>'
                + '<button type="button" data-idx="' + i + '" onclick="window._wocRemoveDraftRef(this.dataset.idx)" style="position:absolute;top:6px;right:6px;border:none;border-radius:8px;padding:4px 8px;background:rgba(0,0,0,.65);color:#fff;font-weight:700;cursor:pointer;">Remove</button>'
                + '</div>';
            }).join('');
          }
          if (label) label.textContent = draft.photos.length + ' reference photo' + (draft.photos.length === 1 ? '' : 's') + ' added';
        });
      });
    };
    root._wocRemoveDraftRef = function (idx) {
      draft.photos.splice(Number(idx), 1);
      var box = document.getElementById('woc-ref-previews');
      var label = document.getElementById('woc-ref-label');
      if (box) {
        box.innerHTML = draft.photos.map(function (src, i) {
          return '<div style="position:relative;margin-bottom:8px;">'
            + '<img src="' + src + '" alt="" style="width:100%;border-radius:10px;max-height:140px;object-fit:cover;"/>'
            + '<button type="button" data-idx="' + i + '" onclick="window._wocRemoveDraftRef(this.dataset.idx)" style="position:absolute;top:6px;right:6px;border:none;border-radius:8px;padding:4px 8px;background:rgba(0,0,0,.65);color:#fff;font-weight:700;cursor:pointer;">Remove</button>'
            + '</div>';
        }).join('');
      }
      if (label) label.textContent = draft.photos.length ? (draft.photos.length + ' reference photo' + (draft.photos.length === 1 ? '' : 's') + ' added') : 'Tap to add reference photos';
    };
    return draft;
  };

  root.attachCreateWORefPhotos = function (wo, dataUrls) {
    if (!wo || !Array.isArray(dataUrls) || !dataUrls.length) return;
    dataUrls.forEach(function (compressed) {
      var path = referencePath(wo.id);
      addPhoto(wo, { url: compressed, path: path });
      uploadRefPhoto(wo, path, compressed);
    });
  };

  root.applyUploadedWORefPhoto = function (woId, path, url) {
    var wo = findWo(woId);
    if (!wo) return;
    if (!setPhotoUrl(wo, path, url)) return;
    cacheRefPhoto(path, url);
    persistWo(wo);
    refreshOpenSheets(woId);
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = root.WORefPhotos;
  }
})(typeof window !== 'undefined' ? window : globalThis);
