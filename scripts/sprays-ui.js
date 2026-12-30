// Fertilizing & Chemical Spraying screens for the crew phone and the manager.
// Mix kits hold 3 labeled photos (product, measuring cup, spray jug). Plans
// put a kit on a property with a due date. Crew complete with a required
// photo. Depends on window.Sprays, state, toast, compressPhoto,
// readFileAsDataUrl, uploadPhotoToStorage, openPhoto, and (outside fixtures)
// window._db / window._fbSDK.
(function () {
  var S = function () { return window.Sprays; };
  var ES = {
    'Fertilizing & Spraying': 'Fertilización y rocío',
    'Mix kits': 'Kits de mezcla',
    'Schedule': 'Calendario',
    'History': 'Historial',
    'How to spray': 'Cómo rociar',
    'Due': 'Vence hoy',
    'Overdue': 'Atrasado',
    'Upcoming': 'Próximo',
    'Due today': 'Vence hoy',
    'Nothing due': 'Nada pendiente',
    'Add mix kit': 'Agregar kit',
    'Add property spray': 'Agregar rocío',
    'Save': 'Guardar',
    'Cancel': 'Cancelar',
    'Edit': 'Editar',
    'Replace photo': 'Cambiar foto',
    'Chemical / Product': 'Químico / Producto',
    'Measuring cup / Amount': 'Vaso medidor / Cantidad',
    'Spray jug / Tank': 'Bomba / Galón para rociar',
    'Grab this chemical': 'Toma este químico',
    'Measure this amount': 'Mide esta cantidad',
    'Use this jug': 'Usa esta bomba',
    'Complete with photo': 'Completar con foto',
    'Take a completion photo first.': 'Primero toma una foto de terminado.',
    'Notes (optional)': 'Notas (opcional)',
    'Property': 'Propiedad',
    'Mix kit': 'Kit de mezcla',
    'Every (days)': 'Cada (días)',
    'Next due date': 'Próxima fecha',
    'Target area': 'Área a tratar',
    'Notes': 'Notas',
    'Post-spray rule': 'Regla después de rociar',
    'English': 'Inglés',
    'Spanish': 'Español',
    'Name': 'Nombre',
    'Chemical': 'Químico',
    'Amount': 'Cantidad',
    'Spray jug': 'Bomba',
    'Mix notes': 'Notas de mezcla',
    'Camera': 'Cámara',
    'Library': 'Galería',
    'Uploading…': 'Subiendo…',
    'Saved': 'Guardado',
    'Photo did not upload': 'La foto no se subió',
    'Need the 3 mix photos before crew can spray from this kit.': 'Faltan las 3 fotos del kit para que el equipo pueda rociar.',
    'No mix kits yet.': 'Todavía no hay kits de mezcla.',
    'No property sprays yet.': 'Todavía no hay rocíos de propiedades.',
    'No applications logged yet.': 'Todavía no hay aplicaciones registradas.',
    'On this stop today': 'En esta parada hoy',
    'Open spray card': 'Abrir tarjeta de rocío',
    'Keep irrigation off / follow the post-spray rule': 'Mantén el riego apagado / sigue la regla',
    'Completed by': 'Completado por',
    'Back': 'Atrás',
    'Tap a photo to zoom': 'Toca una foto para ampliar',
    'Active': 'Activo',
    'Stopped': 'Detenido',
    'Stop this spray': 'Detener este rocío',
    'One-time (0 days)': 'Una sola vez (0 días)',
    'Leave prices out.': 'No pongas precios.',
    'Fill every required field.': 'Llena todos los campos requeridos.',
    'Photo is too large. Try again closer.': 'La foto es muy grande. Inténtalo más cerca.',
    'Sprayed': 'Rociado',
    'Show upcoming': 'Ver próximos',
    'Hide upcoming': 'Ocultar próximos',
    'Add Spray Schedule': 'Agregar calendario de rocío',
    'Spray History': 'Historial de rocío',
    'New Mix Kit': 'Nuevo kit de mezcla',
    'Pause': 'Pausar',
    'Resume': 'Reanudar',
    'No sprays on this property.': 'Esta propiedad no tiene rocíos.',
    'Every': 'Cada',
    'days': 'días',
    'Paused': 'Pausado',
    'This property': 'Esta propiedad',
    'Treatment': 'Tratamiento',
    'Tank Cleaning': 'Limpieza del tanque',
    'Add tank cleaning kit': 'Agregar kit de limpieza',
    'Cleaning chemical / Product': 'Químico de limpieza / Producto',
    'Cleanout notes': 'Notas de limpieza',
    'No tank cleaning kits yet.': 'Todavía no hay kits de limpieza del tanque.',
    'Kit type': 'Tipo de kit',
    'Sprays to Bring Today': 'Químicos para traer hoy',
    'View Mix & 3 Photos': 'Ver mezcla y 3 fotos',
    'Tank Clean': 'Limpia el tanque',
    'Clean the tank first': 'Limpia el tanque primero',
    'Follow-Up Checks': 'Revisiones de seguimiento',
    'Follow-up check due': 'Revisión de seguimiento pendiente',
    'Log Follow-Up Check': 'Registrar revisión',
    'Log spray': 'Registrar rocío',
    'Assigned crew': 'Cuadrilla asignada',
    'Any crew on this property': 'Cualquier cuadrilla en esta propiedad',
    'Check after (days)': 'Revisar después (días)',
    'No follow-up (0 days)': 'Sin revisión (0 días)',
    'Take a follow-up photo first.': 'Primero toma una foto de la revisión.',
    'Pick an outcome.': 'Elige un resultado.',
    'Cleared': 'Problema resuelto',
    'Improving': 'Mejorando',
    'Still Active — Needs Respray': 'Sigue activo — Requiere otra aplicación',
    'Follow-up Check': 'Revisión de seguimiento',
    'Outcome': 'Resultado',
    'Checked by': 'Revisado por',
    'Next check': 'Próxima revisión',
    'Tap to log spray': 'Toca para registrar',
    'Tap to log follow-up': 'Toca para registrar revisión',
    'Spray on this stop': 'Rocío en esta parada',
    'Log Treatment': 'Registrar tratamiento',
    'Chemical Used': 'Químico usado',
    'From plan': 'Del plan',
    'Ad-hoc': 'No programado',
    'What Was Treated': 'Qué se trató',
    'Visible to homeowner': 'Visible para el cliente',
    'Date Applied': 'Fecha de aplicación',
    'Auto-filled': 'Automática',
    'Next Check-Up': 'Próxima revisión',
    'Edit date': 'Editar fecha',
    'Completion Photo': 'Foto',
    'Required': 'Obligatoria',
    'Photo added': 'Foto agregada',
    'Retake': 'Repetir',
    'Add internal crew note': 'Nota interna',
    'Not shared with homeowner': 'No se comparte con el cliente',
    'Completion email is queued for the manager at end of day. Crew never sends it.': 'El correo de confirmación lo envía el gerente al final del día. La cuadrilla no lo envía.',
    'Complete Treatment': 'Completar tratamiento',
    'Lawn': 'Césped',
    'Shrubs': 'Arbustos',
    'Palms': 'Palmas',
    'Beds': 'Jardineras',
    'Share with customer': 'Compartir con el cliente',
    'Customer link copied': 'Enlace copiado',
    'Treatments shared with the customer portal.': 'Tratamientos compartidos con el portal del cliente.',
    'Manual entry': 'Registro manual',
    'Customer share was not updated because the existing share could not be read.': 'No se actualizó el enlace del cliente porque no se pudo leer el registro existente.'
  };

  function isManager() { return state.role === 'manager'; }
  function lang() {
    try {
      var saved = localStorage.getItem('dl_spray_lang');
      if (saved === 'es' || saved === 'en') return saved;
    } catch (e) {}
    try {
      if (!isManager() && typeof getCrewLang === 'function' && getCrewLang() === 'es') return 'es';
    } catch (e2) {}
    return 'en';
  }
  function tr(s) { return lang() === 'es' ? (ES[s] || s) : s; }
  function bi(en, es) { return S().bilingual(en, es, lang()); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function todayISO() { return S().todayISO(); }
  function who() {
    if (!isManager()) {
      var c = (state.crew || []).find(function (x) { return x.id === state.loggedInCrewId; });
      return (c && c.name) ? S().cleanText(c.name, 79) : 'Crew';
    }
    return 'Manager';
  }
  function kits() { return Array.isArray(state.sprayKits) ? state.sprayKits : []; }
  function plans() { return Array.isArray(state.sprayPlans) ? state.sprayPlans : []; }
  function logs() { return Array.isArray(state.sprayLogs) ? state.sprayLogs : []; }
  function findKit(id) { return kits().find(function (k) { return k && k.id === id; }) || null; }
  function findPlan(id) { return plans().find(function (p) { return p && p.id === id; }) || null; }
  function ensureArrays() {
    if (!Array.isArray(state.sprayKits)) state.sprayKits = [];
    if (!Array.isArray(state.sprayPlans)) state.sprayPlans = [];
    if (!Array.isArray(state.sprayLogs)) state.sprayLogs = [];
  }
  function photoSrc(p) { return S().photoUrl(p); }

  function ensureStyles() {
    if (document.getElementById('sp-styles')) return;
    var el = document.createElement('style');
    el.id = 'sp-styles';
    el.textContent = [
      '.sp-wrap{padding-bottom:24px;}',
      '.sp-head{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:12px;flex-wrap:wrap;}',
      '.sp-title{font-size:20px;font-weight:800;}',
      '.sp-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;}',
      '.sp-chip{display:inline-block;border-radius:20px;padding:3px 9px;font-size:11px;font-weight:800;white-space:nowrap;}',
      '.sp-overdue{background:rgba(248,81,73,.16);color:var(--red);}',
      '.sp-due{background:rgba(210,153,34,.18);color:var(--yellow);}',
      '.sp-up{background:rgba(88,166,255,.15);color:var(--blue);}',
      '.sp-ok{background:rgba(63,185,80,.15);color:var(--green);}',
      '.sp-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;}',
      '.sp-tab{border:1px solid var(--border);background:var(--bg3);color:var(--text);border-radius:20px;padding:8px 12px;font-weight:700;min-height:40px;cursor:pointer;}',
      '.sp-tab.on{background:rgba(63,185,80,.16);border-color:var(--green);color:var(--green);}',
      '.sp-card{background:var(--bg2);border:1px solid var(--border);border-radius:14px;padding:12px;margin-bottom:12px;}',
      '.sp-photos{display:grid;grid-template-columns:1fr;gap:10px;margin:10px 0;}',
      '@media (min-width:720px){.sp-photos{grid-template-columns:repeat(3,1fr);}}',
      '.sp-shot{width:100%;border-radius:12px;display:block;background:var(--bg4);aspect-ratio:4/3;object-fit:cover;cursor:zoom-in;}',
      '.sp-shot-label{font-size:12px;font-weight:800;margin:6px 0 2px;color:var(--text);}',
      '.sp-muted{font-size:12px;color:var(--text3);line-height:1.4;}',
      '.sp-rule{background:rgba(250,204,21,.08);border:1px solid rgba(250,204,21,.25);border-radius:10px;padding:10px;margin:8px 0;font-size:14px;font-weight:700;color:var(--yellow);}',
      '.sp-btn{display:block;width:100%;min-height:52px;border:none;border-radius:12px;font-size:16px;font-weight:800;cursor:pointer;}',
      '.sp-btn-green{background:var(--green2);color:#fff;}',
      '.sp-btn-ghost{background:var(--bg3);color:var(--text);border:1px solid var(--border);}',
      '.sp-field{display:block;width:100%;margin:6px 0 10px;padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--bg3);color:var(--text);font:inherit;}',
      '.sp-label{font-size:11px;font-weight:800;letter-spacing:.4px;color:var(--text3);text-transform:uppercase;}',
      '.sp-box{background:rgba(63,185,80,.08);border:1px solid rgba(63,185,80,.3);border-radius:14px;padding:12px;margin-bottom:12px;}',
      '#sp-overlay{position:fixed;inset:0;z-index:346;background:var(--bg);color:var(--text);overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px 14px calc(24px + var(--safe-bottom, 0px));}',
      '.sp-file{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);}',
      '.sp-guide h3{margin:14px 0 6px;font-size:16px;}',
      '.sp-guide ol{padding-left:22px;margin:0 0 8px;}',
      '.sp-guide li{margin:0 0 6px;line-height:1.45;}',
      '.sp-thumbs{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:8px 0;}',
      '.sp-thumb{width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px;background:var(--bg4);cursor:zoom-in;display:block;}',
      '.sp-thumb-empty{width:100%;aspect-ratio:1;border-radius:10px;background:var(--bg4);display:flex;align-items:center;justify-content:center;color:var(--text4);font-size:12px;}',
      '.sp-thumb-label{font-size:10px;font-weight:800;color:var(--text3);margin-top:4px;line-height:1.2;}',
      '.sp-chips{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:8px 0;}',
      '.sp-chip-btn{border:1px solid var(--border);background:var(--bg3);color:var(--text);border-radius:12px;padding:8px 4px;font-weight:800;min-height:48px;cursor:pointer;font-size:12px;line-height:1.2;}',
      '.sp-chip-btn.on{background:var(--green2);border-color:var(--green);color:#fff;}',
      '.sp-split{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0;}',
      '.sp-mini{background:var(--bg3);border:1px solid var(--border);border-radius:12px;padding:10px;}',
      '.sp-note{background:rgba(63,185,80,.08);border:1px solid rgba(63,185,80,.28);border-radius:12px;padding:10px;margin:10px 0;font-size:13px;line-height:1.4;}'
    ].join('');
    document.head.appendChild(el);
  }

  var L = {};
  window.sprayEnsureListeners = function () {
    ensureArrays();
    if (window._dlFixture || !window._db || !window._fbSDK || !window._authReady) return;
    var sdk = window._fbSDK;
    function fail(name) {
      return function () { window._spraysUnreadable = true; delete L[name]; };
    }
    function listen(name, key) {
      if (L[key]) return;
      L[key] = sdk.onSnapshot(sdk.collection(window._db, name), function (snap) {
        var rows = [];
        snap.forEach(function (d) { var o = d.data() || {}; o.id = d.id; rows.push(o); });
        state[name] = rows;
        window._spraysUnreadable = false;
        rerender();
      }, fail(key));
    }
    listen('sprayKits', 'kits');
    listen('sprayPlans', 'plans');
    listen('sprayLogs', 'logs');
  };

  function propertyPanelOpen() {
    var panel = document.getElementById('prop-panel');
    return !!(panel && panel.classList.contains('open') && window._openPropId);
  }

  function refreshPropertyIfOpen() {
    try {
      if (propertyPanelOpen() && typeof openPropDetail === 'function') openPropDetail(window._openPropId);
    } catch (e) {}
  }

  function afterSprayWrite() {
    try { if (typeof window.renderSprays === 'function' && document.getElementById('sprays-root')) window.renderSprays(); } catch (e) {}
    refreshPropertyIfOpen();
    try {
      if (state.role !== 'manager' && state.currentTab === 'field' && typeof renderFieldView === 'function') renderFieldView();
    } catch (e2) {}
    try {
      if (window._openRouteId && typeof openRouteDetail === 'function') openRouteDetail(window._openRouteId);
    } catch (e3) {}
  }

  function rerender() {
    try {
      if (state.currentTab === 'sprays' && typeof window.renderSprays === 'function') window.renderSprays();
      if (document.getElementById('sp-overlay')) paintOverlay();
      if (state.role !== 'manager' && state.currentTab === 'field' && typeof renderFieldView === 'function') renderFieldView();
      refreshPropertyIfOpen();
      restoreStopReturn();
    } catch (e) {}
  }

  function findProp(id) {
    return (state.properties || []).find(function (p) { return p && p.id === id; }) || null;
  }

  function shareUrl(token) {
    var base = String(location.origin || '') + String(location.pathname || '').replace(/\/index\.html$/, '/');
    if (base.slice(-1) !== '/') base += '/';
    return base + 'portal/treatment/#' + token;
  }

  function shareCache() {
    if (!state.treatmentShareByToken || typeof state.treatmentShareByToken !== 'object') {
      state.treatmentShareByToken = {};
    }
    return state.treatmentShareByToken;
  }

  function cachedShare(propId) {
    var prop = findProp(propId);
    if (!prop || !S().tokenOk(prop.treatmentShareToken)) return null;
    var token = prop.treatmentShareToken;
    if (shareCache()[token]) return shareCache()[token];
    if (state.treatmentShares && state.treatmentShares[token]) return state.treatmentShares[token];
    return null;
  }

  function readShareDoc(token) {
    if (!S().tokenOk(token)) return Promise.resolve({ ok: true, exists: false, doc: null });
    if (window._dlFixture) {
      var local = shareCache()[token] || (state.treatmentShares && state.treatmentShares[token]) || null;
      return Promise.resolve({ ok: true, exists: !!local, doc: local });
    }
    if (!window._db || !window._fbSDK || !window._fbSDK.getDoc) {
      return Promise.resolve({ ok: false });
    }
    return window._fbSDK.getDoc(window._fbSDK.doc(window._db, 'treatmentShares', token)).then(function (snap) {
      var exists = !!(snap && (typeof snap.exists === 'function' ? snap.exists() : snap.exists));
      var doc = exists ? (snap.data() || {}) : null;
      if (doc) shareCache()[token] = doc;
      return { ok: true, exists: exists, doc: doc };
    }).catch(function () {
      return { ok: false };
    });
  }

  function ensureShareLoaded(propId) {
    var prop = findProp(propId);
    if (!prop || !S().tokenOk(prop.treatmentShareToken)) return;
    var token = prop.treatmentShareToken;
    if (shareCache()[token] || shareCache()['_loading_' + token]) return;
    shareCache()['_loading_' + token] = true;
    readShareDoc(token).then(function (read) {
      delete shareCache()['_loading_' + token];
      if (read && read.ok) {
        shareCache()[token] = read.doc || { latest: null, history: [] };
        refreshPropertyIfOpen();
        try {
          if (state.currentTab === 'sprays' && typeof window.renderSprays === 'function') window.renderSprays();
        } catch (e) {}
      }
    });
  }

  function prefetchManagerShares() {
    if (!isManager()) return;
    (state.properties || []).forEach(function (p) {
      if (p && p.id) ensureShareLoaded(p.id);
    });
  }

  function saveShareDoc(token, doc) {
    if (!S().tokenOk(token) || !doc) return Promise.resolve();
    shareCache()[token] = doc;
    if (window._dlFixture) {
      if (!state.treatmentShares) state.treatmentShares = {};
      state.treatmentShares[token] = doc;
      return Promise.resolve();
    }
    if (!window._db || !window._fbSDK) return Promise.resolve();
    var body = JSON.parse(JSON.stringify(doc));
    return window._fbSDK.setDoc(window._fbSDK.doc(window._db, 'treatmentShares', token), body)
      .catch(function (err) {
        toast((err && err.code === 'permission-denied')
          ? 'Customer share was not saved. Treatment portal rules may not be published yet.'
          : 'Customer share was not saved.');
      });
  }

  function publishTreatmentShare(propId) {
    if (!isManager() || !propId) return Promise.resolve('');
    var prop = findProp(propId);
    if (!prop) return Promise.resolve('');
    var hadToken = S().tokenOk(prop.treatmentShareToken);
    var token = hadToken ? prop.treatmentShareToken : S().newShareToken();
    var readP = hadToken ? readShareDoc(token) : Promise.resolve({ ok: true, exists: false, doc: null });
    return readP.then(function (read) {
      var built = S().planSharePublish(prop, logs(), read, { updatedAt: new Date().toISOString() });
      if (!built.ok) {
        if (built.skip) toast(tr('Customer share was not updated because the existing share could not be read.'));
        return '';
      }
      if (prop.treatmentShareToken !== token) {
        prop.treatmentShareToken = token;
        try { if (typeof saveAndSync === 'function') saveAndSync('properties', prop); } catch (e) {}
      }
      return saveShareDoc(token, built.doc).then(function () { return token; });
    });
  }

  function publishPendingShares() {
    if (!isManager()) return;
    var seen = {};
    logs().forEach(function (log) {
      if (!log || !log.propId || seen[log.propId]) return;
      if (log.entryKind === 'check' || S().isCleanKit(log.kitId)) return;
      seen[log.propId] = true;
      publishTreatmentShare(log.propId);
    });
  }

  function saveDoc(table, rec) {
    ensureArrays();
    var list = state[table] || [];
    var i = list.findIndex(function (x) { return x && x.id === rec.id; });
    if (i >= 0) list[i] = rec; else list.push(rec);
    state[table] = list;
    try { save(); } catch (e) {}
    if (window._dlFixture || !window._db || !window._fbSDK) return Promise.resolve();
    var body = JSON.parse(JSON.stringify(rec));
    delete body.id;
    ['photoProduct', 'photoMeasure', 'photoJug', 'photo'].forEach(function (k) {
      if (body[k] && typeof body[k] === 'object' && String(body[k].url || '').indexOf('data:') === 0) body[k] = '';
      if (typeof body[k] === 'string' && body[k].indexOf('data:') === 0) body[k] = '';
    });
    if (table === 'sprayPlans' && body.intervalDays != null) body.intervalDays = Math.floor(Number(body.intervalDays) || 0);
    if (table === 'sprayPlans' && body.checkAfterDays != null) body.checkAfterDays = Math.floor(Number(body.checkAfterDays) || 0);
    return window._fbSDK.setDoc(window._fbSDK.doc(window._db, table, String(rec.id)), body)
      .catch(function (err) {
        toast((err && err.code === 'permission-denied')
          ? 'Not saved on the server. Spray rules may not be published yet.'
          : 'Not saved on the server.');
      });
  }

  function compressToLimit(dataUrl, done) {
    function attempt(maxSize, quality, next) {
      compressPhoto(dataUrl, maxSize, quality, function (out) {
        if (S().dataUrlBytes(out) <= S().MAX_PHOTO_BYTES) { done(null, out); return; }
        if (next) next();
        else done(tr('Photo is too large. Try again closer.'));
      });
    }
    attempt(1200, 0.90, function () {
      attempt(1000, 0.80, function () {
        attempt(800, 0.70, null);
      });
    });
  }

  function readAndCompress(file, done) {
    if (!file) return;
    readFileAsDataUrl(file, function (dataUrl) {
      if (!dataUrl) { toast(tr('Photo did not upload')); return; }
      compressToLimit(dataUrl, function (err, out) {
        if (err) { toast(err); return; }
        done(out);
      });
    });
  }

  function uploadOrKeep(dataUrl, path, done) {
    if (window._dlFixture) { done(dataUrl); return; }
    toast(tr('Uploading…'));
    uploadPhotoToStorage(dataUrl, path, function (url) { done(url); }, function () {
      toast(tr('Photo did not upload'));
      done('');
    }, true);
  }

  function statusChip(plan) {
    var s = S().statusOf(plan, todayISO());
    var cls = s === 'overdue' ? 'sp-overdue' : s === 'due' ? 'sp-due' : s === 'upcoming' ? 'sp-up' : 'sp-ok';
    var label = s === 'overdue' ? tr('Overdue') : s === 'due' ? tr('Due') : s === 'upcoming' ? tr('Upcoming') : tr('Stopped');
    return '<span class="sp-chip ' + cls + '">' + esc(label) + '</span>';
  }

  function photoBlock(src, label, caption) {
    if (!src) {
      return '<div><div class="sp-shot-label">' + esc(label) + '</div><div class="sp-muted">—</div></div>';
    }
    return '<div>'
      + '<div class="sp-shot-label">' + esc(label) + '</div>'
      + '<img class="sp-shot" src="' + esc(src) + '" alt="' + esc(label) + '" referrerpolicy="no-referrer" onclick="openPhoto(\'' + String(src).replace(/'/g, '') + '\',\'' + esc(caption || label) + '\')"/>'
      + '</div>';
  }

  function productPhotoLabel(kit) {
    return S().isCleanKit(kit) ? tr('Cleaning chemical / Product') : tr('Chemical / Product');
  }

  function mixPhotosHtml(kit) {
    kit = kit || {};
    return '<div class="sp-muted">' + esc(tr('Tap a photo to zoom')) + '</div>'
      + '<div class="sp-photos">'
      + photoBlock(photoSrc(kit.photoProduct), productPhotoLabel(kit), bi(kit.chemicalName, kit.chemicalNameEs))
      + photoBlock(photoSrc(kit.photoMeasure), tr('Measuring cup / Amount'), bi(kit.amountText, kit.amountTextEs))
      + photoBlock(photoSrc(kit.photoJug), tr('Spray jug / Tank'), bi(kit.jugName, kit.jugNameEs))
      + '</div>';
  }

  function mixThumbsHtml(kit) {
    kit = kit || {};
    function thumb(src, label, caption) {
      if (!src) {
        return '<div><div class="sp-thumb-empty">—</div><div class="sp-thumb-label">' + esc(label) + '</div></div>';
      }
      return '<div>'
        + '<img class="sp-thumb" src="' + esc(src) + '" alt="' + esc(label) + '" referrerpolicy="no-referrer" onclick="openPhoto(\'' + String(src).replace(/'/g, '') + '\',\'' + esc(caption || label) + '\')"/>'
        + '<div class="sp-thumb-label">' + esc(label) + '</div>'
        + '</div>';
    }
    return '<div class="sp-muted">' + esc(tr('Tap a photo to zoom')) + '</div>'
      + '<div class="sp-thumbs">'
      + thumb(photoSrc(kit.photoProduct), productPhotoLabel(kit), bi(kit.chemicalName, kit.chemicalNameEs))
      + thumb(photoSrc(kit.photoMeasure), tr('Measuring cup / Amount'), bi(kit.amountText, kit.amountTextEs))
      + thumb(photoSrc(kit.photoJug), tr('Spray jug / Tank'), bi(kit.jugName, kit.jugNameEs))
      + '</div>';
  }

  function planCardHtml(plan, opts) {
    opts = opts || {};
    var kit = findKit(plan.kitId) || {};
    var due = plan.nextDueDate || '';
    return '<div class="sp-card" id="sp-plan-' + esc(plan.id) + '">'
      + '<div class="sp-row" style="justify-content:space-between;">'
        + '<div><div style="font-weight:800;font-size:16px;">' + esc(plan.propName || plan.propId) + '</div>'
        + '<div class="sp-muted">' + esc(S().kitLabel(kit, lang()) || '') + (due ? ' · ' + esc(due) : '') + '</div></div>'
        + statusChip(plan)
      + '</div>'
      + mixPhotosHtml(kit)
      + '<div style="font-size:15px;font-weight:800;margin-top:4px;">' + esc(tr('Grab this chemical')) + ': ' + esc(bi(kit.chemicalName, kit.chemicalNameEs)) + '</div>'
      + '<div style="font-size:15px;font-weight:800;">' + esc(tr('Measure this amount')) + ': ' + esc(bi(kit.amountText, kit.amountTextEs)) + '</div>'
      + '<div style="font-size:15px;font-weight:800;">' + esc(tr('Use this jug')) + ': ' + esc(bi(kit.jugName, kit.jugNameEs)) + '</div>'
      + (bi(kit.mixNotes, kit.mixNotesEs) ? '<div class="sp-muted" style="margin-top:6px;">' + esc(bi(kit.mixNotes, kit.mixNotesEs)) + '</div>' : '')
      + (bi(plan.targetArea, plan.targetAreaEs) ? '<div style="margin-top:8px;"><span class="sp-label">' + esc(tr('Target area')) + '</span><div>' + esc(bi(plan.targetArea, plan.targetAreaEs)) + '</div></div>' : '')
      + (bi(plan.notes, plan.notesEs) ? '<div style="margin-top:6px;"><span class="sp-label">' + esc(tr('Notes')) + '</span><div>' + esc(bi(plan.notes, plan.notesEs)) + '</div></div>' : '')
      + (bi(plan.postSprayRule, plan.postSprayRuleEs) ? '<div class="sp-rule">⚠ ' + esc(bi(plan.postSprayRule, plan.postSprayRuleEs)) + '</div>' : '')
      + (!S().kitPhotosReady(kit) ? '<div class="sp-muted">' + esc(tr('Need the 3 mix photos before crew can spray from this kit.')) + '</div>' : '')
      + '<div class="sp-row" style="margin-top:10px;">'
        + '<button class="sp-tab" onclick="sprayOpenGuide()">' + esc(tr('How to spray')) + '</button>'
        + (opts.complete !== false && plan.active !== false && S().dueOrOverdue(plan, todayISO())
          ? '<button class="sp-tab on" onclick="sprayStartComplete(\'' + esc(plan.id) + '\')">' + esc(tr('Complete with photo')) + '</button>'
          : '')
        + (plan.active !== false && S().checkDueOrOverdue(plan, todayISO())
          ? '<button class="sp-tab on" onclick="sprayStartCheck(\'' + esc(plan.id) + '\')">' + esc(tr('Log Follow-Up Check')) + '</button>'
          : '')
        + (plan.nextCheckDate ? '<div class="sp-muted" style="margin-top:6px;">' + esc(tr('Next check')) + ': ' + esc(plan.nextCheckDate) + '</div>' : '')
        + (isManager() ? '<button class="sp-tab" onclick="sprayEditPlan(\'' + esc(plan.id) + '\')">' + esc(tr('Edit')) + '</button>' : '')
      + '</div>'
      + '</div>';
  }

  function headerHtml() {
    var sum = S().summarize(plans(), todayISO());
    return '<div class="sp-head">'
      + '<div><div class="sp-title">🌿 ' + esc(tr('Fertilizing & Spraying')) + '</div>'
      + '<div class="sp-row" style="margin-top:6px;">'
        + '<span class="sp-chip sp-overdue">' + sum.overdue + ' ' + esc(tr('Overdue')) + '</span>'
        + '<span class="sp-chip sp-due">' + sum.due + ' ' + esc(tr('Due')) + '</span>'
        + '<span class="sp-chip sp-up">' + sum.upcoming + ' ' + esc(tr('Upcoming')) + '</span>'
      + '</div></div>'
      + '<div class="sp-row">'
        + '<button class="sp-tab" onclick="sprayToggleLang()">' + (lang() === 'es' ? '🇺🇸 English' : '🇪🇸 Español') + '</button>'
        + '<button class="sp-tab" onclick="sprayOpenGuide()">' + esc(tr('How to spray')) + '</button>'
      + '</div></div>';
  }

  function managerTabsHtml() {
    var tab = window._spTab || 'due';
    var tabs = [
      ['due', tr('Due')],
      ['kits', tr('Mix kits')],
      ['plans', tr('Schedule')],
      ['history', tr('History')]
    ];
    return '<div class="sp-tabs">' + tabs.map(function (t) {
      return '<button class="sp-tab' + (tab === t[0] ? ' on' : '') + '" onclick="spraySetTab(\'' + t[0] + '\')">' + esc(t[1]) + '</button>';
    }).join('') + '</div>';
  }

  function crewDueHtml() {
    var today = todayISO();
    var due = S().sortPlans(plans().filter(function (p) { return S().dueOrOverdue(p, today) || S().checkDueOrOverdue(p, today); }), today);
    var upcoming = S().sortPlans(plans().filter(function (p) { return S().statusOf(p, today) === 'upcoming' && !S().checkDueOrOverdue(p, today); }), today);
    var showUp = !!window._spShowUpcoming;
    var html = '';
    if (!due.length) html += '<div class="sp-card"><div class="sp-muted">' + esc(tr('Nothing due')) + '</div></div>';
    html += due.map(function (p) { return planCardHtml(p); }).join('');
    html += '<button class="sp-tab" style="margin-bottom:10px;" onclick="sprayToggleUpcoming()">' + esc(showUp ? tr('Hide upcoming') : tr('Show upcoming')) + '</button>';
    if (showUp) html += upcoming.map(function (p) { return planCardHtml(p, { complete: false }); }).join('');
    return html;
  }

  function managerDueHtml() {
    var today = todayISO();
    var rows = S().sortPlans(plans().filter(function (p) { return p.active !== false; }), today);
    if (!rows.length) return '<div class="sp-card"><div class="sp-muted">' + esc(tr('No property sprays yet.')) + '</div></div>';
    return rows.map(function (p) { return planCardHtml(p); }).join('');
  }

  function kitCardHtml(kit) {
    var clean = S().isCleanKit(kit);
    return '<div class="sp-card">'
      + '<div class="sp-row" style="justify-content:space-between;">'
        + '<div style="font-weight:800;">' + esc(S().kitLabel(kit, lang())) + '</div>'
        + '<span class="sp-chip ' + (clean ? 'sp-due' : 'sp-ok') + '">' + esc(clean ? tr('Tank Cleaning') : tr('Treatment')) + '</span>'
        + (S().kitPhotosReady(kit) ? '<span class="sp-chip sp-ok">3</span>' : '<span class="sp-chip sp-due">!</span>')
      + '</div>'
      + mixPhotosHtml(kit)
      + '<div class="sp-muted">' + esc(bi(kit.chemicalName, kit.chemicalNameEs)) + ' · ' + esc(bi(kit.amountText, kit.amountTextEs)) + ' · ' + esc(bi(kit.jugName, kit.jugNameEs)) + '</div>'
      + (bi(kit.mixNotes, kit.mixNotesEs) ? '<div class="sp-muted" style="margin-top:6px;">' + esc(bi(kit.mixNotes, kit.mixNotesEs)) + '</div>' : '')
      + (isManager() ? '<button class="sp-tab" style="margin-top:8px;" onclick="sprayEditKit(\'' + esc(kit.id) + '\')">' + esc(tr('Edit')) + '</button>' : '')
      + '</div>';
  }

  function kitsHtml() {
    var treat = S().treatKits(kits());
    var clean = S().cleanKits(kits());
    var html = '';
    if (isManager()) {
      html += '<button class="sp-btn sp-btn-green" style="margin-bottom:8px;" onclick="sprayEditKit(\'\')">+ ' + esc(tr('Add mix kit')) + '</button>';
      html += '<button class="sp-btn sp-btn-ghost" style="margin-bottom:12px;" onclick="sprayEditKit(\'\',\'clean\')">+ ' + esc(tr('Add tank cleaning kit')) + '</button>';
    }
    html += '<div class="sp-label" style="margin:4px 0 8px;">' + esc(tr('Treatment')) + '</div>';
    if (!treat.length) html += '<div class="sp-card"><div class="sp-muted">' + esc(tr('No mix kits yet.')) + '</div></div>';
    html += treat.map(kitCardHtml).join('');
    html += '<div class="sp-label" style="margin:12px 0 8px;">' + esc(tr('Tank Cleaning')) + '</div>';
    if (!clean.length) html += '<div class="sp-card"><div class="sp-muted">' + esc(tr('No tank cleaning kits yet.')) + '</div></div>';
    html += clean.map(kitCardHtml).join('');
    return html;
  }

  function plansHtml() {
    var html = '<button class="sp-btn sp-btn-green" style="margin-bottom:12px;" onclick="sprayEditPlan(\'\')">+ ' + esc(tr('Add property spray')) + '</button>';
    var rows = S().sortPlans(plans(), todayISO());
    if (!rows.length) return html + '<div class="sp-card"><div class="sp-muted">' + esc(tr('No property sprays yet.')) + '</div></div>';
    html += rows.map(function (p) {
      var kit = findKit(p.kitId);
      return '<div class="sp-card">'
        + '<div class="sp-row" style="justify-content:space-between;"><div style="font-weight:800;">' + esc(p.propName || p.propId) + '</div>' + statusChip(p) + '</div>'
        + '<div class="sp-muted">' + esc(kit ? S().kitLabel(kit, lang()) : p.kitId) + ' · ' + esc(p.nextDueDate || '') + ' · ' + (p.intervalDays ? (p.intervalDays + 'd') : tr('One-time (0 days)')) + '</div>'
        + (bi(p.postSprayRule, p.postSprayRuleEs) ? '<div class="sp-rule">' + esc(bi(p.postSprayRule, p.postSprayRuleEs)) + '</div>' : '')
        + '<button class="sp-tab" onclick="sprayEditPlan(\'' + esc(p.id) + '\')">' + esc(tr('Edit')) + '</button>'
        + '</div>';
    }).join('');
    return html;
  }

  function historyHtml() {
    prefetchManagerShares();
    var rows = [];
    var seenProp = {};
    (state.properties || []).forEach(function (p) {
      if (!p || !p.id || seenProp[p.id]) return;
      seenProp[p.id] = true;
      S().historyForProperty(logs(), cachedShare(p.id), p.id).forEach(function (row) {
        rows.push(row);
      });
    });
    logs().forEach(function (log) {
      if (!log || (log.propId && seenProp[log.propId])) return;
      rows.push(log);
    });
    rows.sort(function (a, b) { return String(b.completedAt || b.completedDate || '').localeCompare(String(a.completedAt || a.completedDate || '')); });
    if (!rows.length) return '<div class="sp-card"><div class="sp-muted">' + esc(tr('No applications logged yet.')) + '</div></div>';
    return rows.map(function (log) {
      var src = photoSrc(log.photo);
      var isCheck = log.entryKind === 'check';
      var whoLabel = log.manual ? tr('Manual entry') : (esc(isCheck ? tr('Checked by') : tr('Completed by')) + ' ' + esc(log.completedBy || ''));
      var outcomeLabel = log.outcome === 'cleared' ? tr('Cleared')
        : log.outcome === 'improving' ? tr('Improving')
        : log.outcome === 'needs_respray' ? tr('Still Active — Needs Respray') : '';
      return '<div class="sp-card">'
        + '<div style="font-weight:800;">' + esc(log.propName || log.propId) + '</div>'
        + '<div class="sp-muted">' + esc(isCheck ? tr('Follow-up Check') : (log.kitName || log.chemicalName || '')) + (isCheck && log.kitName ? ' · ' + esc(log.kitName) : '')
        + ' · ' + whoLabel + ' · ' + esc(log.completedDate || '') + '</div>'
        + (outcomeLabel ? '<div class="sp-rule">' + esc(tr('Outcome')) + ': ' + esc(outcomeLabel) + '</div>' : '')
        + (src ? '<img class="sp-shot" style="margin-top:8px;" src="' + esc(src) + '" alt="" referrerpolicy="no-referrer" onclick="openPhoto(\'' + String(src).replace(/'/g, '') + '\',\'\')"/>' : '')
        + (log.chemicalName ? '<div class="sp-muted">' + esc(log.chemicalName) + (log.treatedArea ? ' · ' + esc(log.treatedArea) : '') + '</div>' : '')
        + (log.homeownerEmailStatus === 'pending' ? '<div class="sp-muted">' + esc(tr('Completion email is queued for the manager at end of day. Crew never sends it.')) + '</div>' : '')
        + (bi(log.notes, log.notesEs) ? '<div style="margin-top:6px;">' + esc(bi(log.notes, log.notesEs)) + '</div>' : '')
        + (isManager() && !isCheck && log.propId ? '<button class="sp-tab" style="margin-top:8px;" onclick="sprayShareProperty(\'' + esc(log.propId) + '\')">' + esc(tr('Share with customer')) + '</button>' : '')
        + '</div>';
    }).join('');
  }

  window.renderSprays = function () {
    ensureStyles();
    ensureArrays();
    window.sprayEnsureListeners();
    if (isManager() && !window._spSharesPublished) {
      window._spSharesPublished = true;
      prefetchManagerShares();
      publishPendingShares();
    }
    var root = document.getElementById('sprays-root');
    if (!root) return;
    var body = '';
    if (isManager()) {
      body += managerTabsHtml();
      var tab = window._spTab || 'due';
      if (tab === 'kits') body += kitsHtml();
      else if (tab === 'plans') body += plansHtml();
      else if (tab === 'history') body += historyHtml();
      else body += managerDueHtml();
    } else {
      var crewTab = window._spTab === 'kits' ? 'kits' : 'due';
      body += '<div class="sp-tabs">'
        + '<button class="sp-tab' + (crewTab === 'due' ? ' on' : '') + '" onclick="spraySetTab(\'due\')">' + esc(tr('Due')) + '</button>'
        + '<button class="sp-tab' + (crewTab === 'kits' ? ' on' : '') + '" onclick="spraySetTab(\'kits\')">' + esc(tr('Mix kits')) + '</button>'
        + '</div>';
      body += crewTab === 'kits' ? kitsHtml() : crewDueHtml();
    }
    root.innerHTML = '<div class="sp-wrap">' + headerHtml() + body + '</div>';
    setTimeout(function () { if (typeof patchFirebaseImages === 'function') patchFirebaseImages(root); }, 80);
  };

  window.spraySetTab = function (tab) {
    window._spTab = tab;
    window.renderSprays();
  };
  window.sprayToggleUpcoming = function () {
    window._spShowUpcoming = !window._spShowUpcoming;
    window.renderSprays();
  };
  window.sprayToggleLang = function () {
    var next = lang() === 'es' ? 'en' : 'es';
    try { localStorage.setItem('dl_spray_lang', next); } catch (e) {}
    if (!isManager() && typeof setCrewLang === 'function') {
      try { setCrewLang(next); } catch (e2) {}
    }
    window.renderSprays();
    if (document.getElementById('sp-overlay')) paintOverlay();
    refreshPropertyIfOpen();
    if (state.role !== 'manager' && state.currentTab === 'field' && typeof renderFieldView === 'function') renderFieldView();
  };

  function overlayRoot() {
    var el = document.getElementById('sp-overlay');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'sp-overlay';
    document.body.appendChild(el);
    return el;
  }
  function rememberStopReturn(fromEl) {
    var body = fromEl && fromEl.closest ? fromEl.closest('.stop-body') : null;
    window._spReturnStop = body && body.id ? { bodyId: body.id } : (window._spReturnStop || null);
  }

  function restoreStopReturn() {
    var ret = window._spReturnStop;
    if (!ret || !ret.bodyId) return;
    var body = document.getElementById(ret.bodyId);
    if (body && !body.classList.contains('open') && typeof toggleStop === 'function') toggleStop(ret.bodyId);
    try { body && body.scrollIntoView({ block: 'nearest' }); } catch (e) {}
  }

  window.sprayCloseOverlay = function () {
    var pending = window._spPendingPlan;
    var wasKit = window._spOverlay && window._spOverlay.kind === 'kit';
    var el = document.getElementById('sp-overlay');
    if (el) el.remove();
    window._spOverlay = null;
    if (wasKit && pending && pending.draft) {
      window._spPendingPlan = null;
      window._spOverlay = { kind: 'plan', draft: pending.draft, fromProperty: !!pending.fromProperty, lockProp: !!pending.lockProp };
      paintPlanForm();
      return;
    }
    restoreStopReturn();
  };

  function paintOverlay() {
    var kind = window._spOverlay && window._spOverlay.kind;
    if (kind === 'guide') paintGuide();
    else if (kind === 'kit') paintKitForm();
    else if (kind === 'plan') paintPlanForm();
    else if (kind === 'complete') paintComplete();
    else if (kind === 'check') paintCheck();
    else if (kind === 'mix') paintMixRef();
    else if (kind === 'stoppick') paintStopPick();
  }

  function tankCleanGuideHtml() {
    var rows = S().cleanKits(kits());
    var html = '';
    if (!rows.length) {
      html += '<div class="sp-muted">' + esc(tr('No tank cleaning kits yet.')) + '</div>';
      return html;
    }
    html += rows.map(function (kit) {
      return '<div class="sp-card" id="sp-clean-' + esc(kit.id) + '">'
        + '<div style="font-weight:800;">' + esc(S().kitLabel(kit, lang())) + '</div>'
        + mixThumbsHtml(kit)
        + '<div style="font-weight:800;">' + esc(tr('Grab this chemical')) + ': ' + esc(bi(kit.chemicalName, kit.chemicalNameEs)) + '</div>'
        + '<div style="font-weight:800;">' + esc(tr('Measure this amount')) + ': ' + esc(bi(kit.amountText, kit.amountTextEs)) + '</div>'
        + '<div class="sp-muted">' + esc(tr('Use this jug')) + ': ' + esc(bi(kit.jugName, kit.jugNameEs)) + '</div>'
        + (bi(kit.mixNotes, kit.mixNotesEs) ? '<div class="sp-rule" style="margin-top:8px;">' + esc(bi(kit.mixNotes, kit.mixNotesEs)) + '</div>' : '')
        + '</div>';
    }).join('');
    return html;
  }

  function paintGuide() {
    var g = S().GUIDE[lang()] || S().GUIDE.en;
    var html = '<div class="sp-head"><button class="sp-tab" onclick="sprayCloseOverlay()">' + esc(tr('Back')) + '</button>'
      + '<button class="sp-tab" onclick="sprayToggleLang()">' + (lang() === 'es' ? '🇺🇸 English' : '🇪🇸 Español') + '</button></div>'
      + '<div class="sp-guide"><div class="sp-title">' + esc(g.title) + '</div>'
      + g.sections.map(function (sec) {
        var extra = (sec.heading === 'Tank Cleaning' || sec.heading === 'Limpieza del tanque') ? tankCleanGuideHtml() : '';
        return '<h3>' + esc(sec.heading) + '</h3><ol>' + sec.items.map(function (it) { return '<li>' + esc(it) + '</li>'; }).join('') + '</ol>' + extra;
      }).join('')
      + '</div>';
    overlayRoot().innerHTML = html;
  }
  window.sprayOpenGuide = function () {
    ensureStyles();
    window._spOverlay = { kind: 'guide' };
    paintGuide();
  };

  function field(id, label, value, type) {
    type = type || 'text';
    if (type === 'textarea') {
      return '<label class="sp-label">' + esc(label) + '</label><textarea class="sp-field" id="' + id + '" rows="2">' + esc(value || '') + '</textarea>';
    }
    return '<label class="sp-label">' + esc(label) + '</label><input class="sp-field" id="' + id + '" type="' + type + '" value="' + esc(value || '') + '"/>';
  }

  window.sprayEditKit = function (id, kind) {
    if (!isManager()) return;
    ensureStyles();
    var kit = id ? findKit(id) : null;
    var clean = kit ? S().isCleanKit(kit) : kind === 'clean';
    window._spOverlay = {
      kind: 'kit',
      id: kit ? kit.id : '',
      clean: clean,
      draft: kit ? S().normalizeKit(kit) : S().normalizeKit({ id: S().newKitId(clean ? 'clean' : 'treat') })
    };
    paintKitForm();
  };

  window.spraySetKitKind = function (kind) {
    if (!window._spOverlay || window._spOverlay.kind !== 'kit' || window._spOverlay.id) return;
    readKitForm();
    var d = window._spOverlay.draft;
    var hasPhoto = S().photoOk(d.photoProduct) || S().photoOk(d.photoMeasure) || S().photoOk(d.photoJug);
    window._spOverlay.clean = kind === 'clean';
    if (!hasPhoto) d.id = S().newKitId(kind === 'clean' ? 'clean' : 'treat');
    paintKitForm();
  };

  function paintKitForm() {
    var d = (window._spOverlay && window._spOverlay.draft) || {};
    var clean = !!(window._spOverlay && window._spOverlay.clean) || S().isCleanKit(d);
    var notesLabel = clean ? tr('Cleanout notes') : tr('Mix notes');
    var html = '<div class="sp-head"><button class="sp-tab" onclick="sprayCloseOverlay()">' + esc(tr('Back')) + '</button>'
      + '<div class="sp-title">' + esc(clean ? tr('Tank Cleaning') : tr('Mix kits')) + '</div></div>';
    if (!window._spOverlay.id) {
      html += '<div class="sp-label">' + esc(tr('Kit type')) + '</div><div class="sp-tabs">'
        + '<button class="sp-tab' + (!clean ? ' on' : '') + '" type="button" onclick="spraySetKitKind(\'treat\')">' + esc(tr('Treatment')) + '</button>'
        + '<button class="sp-tab' + (clean ? ' on' : '') + '" type="button" onclick="spraySetKitKind(\'clean\')">' + esc(tr('Tank Cleaning')) + '</button>'
        + '</div>';
    } else {
      html += '<div class="sp-muted" style="margin-bottom:8px;">' + esc(clean ? tr('Tank Cleaning') : tr('Treatment')) + '</div>';
    }
    html += field('sp-kit-name', tr('Name') + ' (' + tr('English') + ')', d.name)
      + field('sp-kit-nameEs', tr('Name') + ' (' + tr('Spanish') + ')', d.nameEs)
      + field('sp-kit-chem', tr('Chemical') + ' (' + tr('English') + ')', d.chemicalName)
      + field('sp-kit-chemEs', tr('Chemical') + ' (' + tr('Spanish') + ')', d.chemicalNameEs)
      + field('sp-kit-amt', tr('Amount') + ' (' + tr('English') + ')', d.amountText)
      + field('sp-kit-amtEs', tr('Amount') + ' (' + tr('Spanish') + ')', d.amountTextEs)
      + field('sp-kit-jug', tr('Spray jug') + ' (' + tr('English') + ')', d.jugName)
      + field('sp-kit-jugEs', tr('Spray jug') + ' (' + tr('Spanish') + ')', d.jugNameEs)
      + field('sp-kit-mix', notesLabel + ' (' + tr('English') + ')', d.mixNotes, 'textarea')
      + field('sp-kit-mixEs', notesLabel + ' (' + tr('Spanish') + ')', d.mixNotesEs, 'textarea')
      + kitPhotoEditor('product', d.photoProduct, productPhotoLabel(d))
      + kitPhotoEditor('measure', d.photoMeasure, tr('Measuring cup / Amount'))
      + kitPhotoEditor('jug', d.photoJug, tr('Spray jug / Tank'))
      + '<button class="sp-btn sp-btn-green" onclick="spraySaveKit()">' + esc(tr('Save')) + '</button>';
    overlayRoot().innerHTML = html;
  }

  function kitPhotoEditor(slot, photo, label) {
    var src = photoSrc(photo);
    return '<div class="sp-card"><div class="sp-shot-label">' + esc(label) + '</div>'
      + (src ? '<img class="sp-shot" src="' + esc(src) + '" alt=""/>' : '<div class="sp-muted">—</div>')
      + '<div class="sp-row" style="margin-top:8px;">'
        + '<label class="sp-tab">' + esc(tr('Camera')) + '<input class="sp-file" type="file" accept="image/*" capture="environment" onchange="sprayKitPhoto(\'' + slot + '\', this)"/></label>'
        + '<label class="sp-tab">' + esc(tr('Library')) + '<input class="sp-file" type="file" accept="image/*" onchange="sprayKitPhoto(\'' + slot + '\', this)"/></label>'
      + '</div></div>';
  }

  function readKitForm() {
    var d = window._spOverlay.draft;
    function val(id) { var el = document.getElementById(id); return el ? el.value : ''; }
    d.name = val('sp-kit-name');
    d.nameEs = val('sp-kit-nameEs');
    d.chemicalName = val('sp-kit-chem');
    d.chemicalNameEs = val('sp-kit-chemEs');
    d.amountText = val('sp-kit-amt');
    d.amountTextEs = val('sp-kit-amtEs');
    d.jugName = val('sp-kit-jug');
    d.jugNameEs = val('sp-kit-jugEs');
    d.mixNotes = val('sp-kit-mix');
    d.mixNotesEs = val('sp-kit-mixEs');
    window._spOverlay.draft = d;
    return d;
  }

  window.sprayKitPhoto = function (slot, input) {
    var f = input && input.files && input.files[0];
    if (!f) return;
    input.value = '';
    readKitForm();
    readAndCompress(f, function (dataUrl) {
      var d = window._spOverlay.draft;
      var rand = Math.random().toString(36).slice(2, 10);
      var path = S().kitPhotoPath(d.id, slot, rand);
      uploadOrKeep(dataUrl, path, function (url) {
        var photo = { url: url || dataUrl, path: path, at: new Date().toISOString(), by: who() };
        if (slot === 'product') d.photoProduct = photo;
        if (slot === 'measure') d.photoMeasure = photo;
        if (slot === 'jug') d.photoJug = photo;
        paintKitForm();
      });
    });
  };

  window.spraySaveKit = function () {
    if (!isManager()) return;
    var d = S().normalizeKit(readKitForm());
    var errors = S().kitErrors(d);
    if (errors.length) {
      toast(errors.some(function (e) { return /money/.test(e); }) ? tr('Leave prices out.') : tr('Fill every required field.'));
      return;
    }
    var now = new Date().toISOString();
    if (!d.createdAt) { d.createdAt = now; d.createdBy = who(); }
    d.updatedAt = now;
    saveDoc('sprayKits', d).then(function () {
      toast(tr('Saved'));
      if (window._spPendingPlan && window._spPendingPlan.draft) {
        window._spPendingPlan.draft.kitId = d.id;
      }
      window.sprayCloseOverlay();
      if (!window._spOverlay) {
        window._spTab = 'kits';
        afterSprayWrite();
      }
    });
  };

  function readPlanForm() {
    var d = (window._spOverlay && window._spOverlay.draft) || {};
    function val(id) { var el = document.getElementById(id); return el ? el.value : ''; }
    if (document.getElementById('sp-plan-prop')) d.propId = val('sp-plan-prop');
    var prop = (state.properties || []).find(function (p) { return p.id === d.propId; });
    d.propName = prop ? (prop.name || '') : d.propName;
    if (document.getElementById('sp-plan-kit')) d.kitId = val('sp-plan-kit');
    if (document.getElementById('sp-plan-days')) d.intervalDays = val('sp-plan-days');
    if (document.getElementById('sp-plan-due')) d.nextDueDate = val('sp-plan-due');
    if (document.getElementById('sp-plan-area')) d.targetArea = val('sp-plan-area');
    if (document.getElementById('sp-plan-areaEs')) d.targetAreaEs = val('sp-plan-areaEs');
    if (document.getElementById('sp-plan-notes')) d.notes = val('sp-plan-notes');
    if (document.getElementById('sp-plan-notesEs')) d.notesEs = val('sp-plan-notesEs');
    if (document.getElementById('sp-plan-rule')) d.postSprayRule = val('sp-plan-rule');
    if (document.getElementById('sp-plan-ruleEs')) d.postSprayRuleEs = val('sp-plan-ruleEs');
    if (document.getElementById('sp-plan-crew')) d.assignedCrew = val('sp-plan-crew');
    if (document.getElementById('sp-plan-check')) d.checkAfterDays = val('sp-plan-check');
    if (document.getElementById('sp-plan-active')) d.active = !!document.getElementById('sp-plan-active').checked;
    if (window._spOverlay) window._spOverlay.draft = d;
    return d;
  }

  window.sprayEditPlan = function (id, opts) {
    if (!isManager()) return;
    opts = opts || {};
    ensureStyles();
    var plan = id ? findPlan(id) : null;
    var draft = plan ? S().normalizePlan(plan) : S().normalizePlan({
      id: S().newId(S().PLAN_PREFIX),
      propId: opts.propId || '',
      nextDueDate: todayISO(),
      intervalDays: 28,
      postSprayRule: 'Keep irrigation off for 48 hours after spraying',
      postSprayRuleEs: 'Mantener el riego apagado 48 horas después de rociar'
    });
    if (!plan && opts.propId) {
      var prop = (state.properties || []).find(function (p) { return p.id === opts.propId; });
      draft.propId = opts.propId;
      draft.propName = prop ? (prop.name || '') : '';
    }
    window._spPendingPlan = null;
    window._spOverlay = {
      kind: 'plan',
      draft: draft,
      fromProperty: !!opts.fromProperty,
      lockProp: !!(opts.lockProp || opts.fromProperty)
    };
    paintPlanForm();
  };

  window.sprayNewKitFromPlan = function () {
    if (!isManager()) return;
    var overlay = window._spOverlay || {};
    var draft = readPlanForm();
    window._spPendingPlan = {
      draft: draft,
      fromProperty: !!overlay.fromProperty,
      lockProp: !!overlay.lockProp
    };
    window.sprayEditKit('');
  };

  function paintPlanForm() {
    var d = (window._spOverlay && window._spOverlay.draft) || {};
    var lockProp = !!(window._spOverlay && window._spOverlay.lockProp);
    var props = (state.properties || []).slice().sort(function (a, b) { return String(a.name || '').localeCompare(String(b.name || '')); });
    var lockedName = d.propName || ((state.properties || []).find(function (p) { return p.id === d.propId; }) || {}).name || d.propId;
    var html = '<div class="sp-head"><button class="sp-tab" onclick="sprayCloseOverlay()">' + esc(tr('Back')) + '</button>'
      + '<div class="sp-title">' + esc(tr('Schedule')) + '</div></div>'
      + '<label class="sp-label">' + esc(tr('Property')) + '</label>'
      + (lockProp
        ? '<input type="hidden" id="sp-plan-prop" value="' + esc(d.propId || '') + '"/><div class="sp-field" style="opacity:.9;">' + esc(lockedName || tr('This property')) + '</div>'
        : '<select class="sp-field" id="sp-plan-prop">' + props.map(function (p) {
          return '<option value="' + esc(p.id) + '"' + (p.id === d.propId ? ' selected' : '') + '>' + esc(p.name || p.id) + '</option>';
        }).join('') + '</select>')
      + '<label class="sp-label">' + esc(tr('Mix kit')) + '</label>'
      + '<select class="sp-field" id="sp-plan-kit">' + S().treatKits(kits()).map(function (k) {
        return '<option value="' + esc(k.id) + '"' + (k.id === d.kitId ? ' selected' : '') + '>' + esc(S().kitLabel(k, lang())) + '</option>';
      }).join('') + '</select>'
      + '<button class="sp-tab" type="button" style="display:block;width:100%;margin:0 0 12px;" onclick="sprayNewKitFromPlan()">+ ' + esc(tr('New Mix Kit')) + '</button>'
      + field('sp-plan-days', tr('Every (days)'), d.intervalDays, 'number')
      + field('sp-plan-due', tr('Next due date'), d.nextDueDate, 'date')
      + field('sp-plan-check', tr('Check after (days)'), d.checkAfterDays || 0, 'number')
      + '<label class="sp-label">' + esc(tr('Assigned crew')) + '</label>'
      + '<select class="sp-field" id="sp-plan-crew"><option value="">' + esc(tr('Any crew on this property')) + '</option>'
      + (state.crew || []).map(function (c) {
        var key = c.name || c.id;
        var selected = d.assignedCrew && (d.assignedCrew === c.name || d.assignedCrew === c.id);
        return '<option value="' + esc(key) + '"' + (selected ? ' selected' : '') + '>' + esc(c.name || c.id) + '</option>';
      }).join('') + '</select>'
      + field('sp-plan-area', tr('Target area') + ' (' + tr('English') + ')', d.targetArea, 'textarea')
      + field('sp-plan-areaEs', tr('Target area') + ' (' + tr('Spanish') + ')', d.targetAreaEs, 'textarea')
      + field('sp-plan-notes', tr('Notes') + ' (' + tr('English') + ')', d.notes, 'textarea')
      + field('sp-plan-notesEs', tr('Notes') + ' (' + tr('Spanish') + ')', d.notesEs, 'textarea')
      + field('sp-plan-rule', tr('Post-spray rule') + ' (' + tr('English') + ')', d.postSprayRule, 'textarea')
      + field('sp-plan-ruleEs', tr('Post-spray rule') + ' (' + tr('Spanish') + ')', d.postSprayRuleEs, 'textarea')
      + '<label class="sp-row" style="margin:8px 0 12px;"><input type="checkbox" id="sp-plan-active"' + (d.active !== false ? ' checked' : '') + '/> ' + esc(tr('Active')) + '</label>'
      + '<button class="sp-btn sp-btn-green" onclick="spraySavePlan()">' + esc(tr('Save')) + '</button>';
    overlayRoot().innerHTML = html;
  }

  window.spraySavePlan = function () {
    if (!isManager()) return;
    var d = S().normalizePlan(readPlanForm());
    var errors = S().planErrors(d);
    if (errors.length) {
      toast(errors.some(function (e) { return /money/.test(e); }) ? tr('Leave prices out.') : tr('Fill every required field.'));
      return;
    }
    var now = new Date().toISOString();
    if (!d.createdAt) { d.createdAt = now; d.createdBy = who(); }
    d.updatedAt = now;
    saveDoc('sprayPlans', d).then(function () {
      toast(tr('Saved'));
      window._spPendingPlan = null;
      window.sprayCloseOverlay();
      window._spTab = 'plans';
      afterSprayWrite();
    });
  };

  window.spraySetPlanActive = function (id, active) {
    if (!isManager()) return;
    var plan = findPlan(id);
    if (!plan) return;
    var next = S().normalizePlan(Object.assign({}, plan, { active: !!active, updatedAt: new Date().toISOString() }));
    saveDoc('sprayPlans', next).then(function () {
      toast(tr('Saved'));
      afterSprayWrite();
    });
  };

  function readCompleteFields() {
    var o = window._spOverlay;
    if (!o || o.kind !== 'complete') return;
    var chem = document.getElementById('sp-complete-chem');
    var area = document.getElementById('sp-complete-area');
    var next = document.getElementById('sp-complete-next');
    var notesEl = document.getElementById('sp-complete-notes');
    if (chem) o.chemicalName = chem.value;
    if (area) o.treatedArea = area.value;
    if (next) o.nextCheckDate = next.value;
    if (notesEl) o.notes = notesEl.value;
  }

  function defaultCompleteState(plan, kit) {
    var today = todayISO();
    var snap = S().customerSnapshot(plan, kit, {}, today);
    return {
      kind: 'complete',
      planId: plan.id,
      photo: '',
      notes: '',
      chemicalName: snap.chemicalName,
      chemicalNameEs: snap.chemicalNameEs,
      activeIngredient: snap.activeIngredient,
      treatmentType: snap.treatmentType,
      treatedArea: snap.treatedArea,
      treatedAreaEs: snap.treatedAreaEs,
      careNote: snap.careNote,
      careNoteEs: snap.careNoteEs,
      nextCheckDate: snap.nextCheckDate,
      areaChip: '',
      adHoc: false,
      notesOpen: false
    };
  }

  window.sprayStartComplete = function (planId) {
    var plan = findPlan(planId);
    if (!plan) return;
    ensureStyles();
    window._spOverlay = defaultCompleteState(plan, findKit(plan.kitId) || {});
    paintComplete();
  };

  window.sprayToggleAdHoc = function () {
    readCompleteFields();
    if (!window._spOverlay) return;
    window._spOverlay.adHoc = !window._spOverlay.adHoc;
    paintComplete();
  };

  window.sprayPickAreaChip = function (id) {
    readCompleteFields();
    var o = window._spOverlay;
    if (!o) return;
    var chip = (S().AREA_CHIPS || []).find(function (c) { return c.id === id; });
    if (!chip) return;
    var selected = Array.isArray(o.areaChips) ? o.areaChips.slice() : (o.areaChip ? [o.areaChip] : []);
    var at = selected.indexOf(id);
    if (at >= 0) selected.splice(at, 1); else selected.push(id);
    o.areaChips = selected;
    o.areaChip = selected[selected.length - 1] || '';
    if (!String(o.treatedArea || '').trim() && selected.length) {
      o.treatedArea = selected.map(function (cid) {
        var row = (S().AREA_CHIPS || []).find(function (c) { return c.id === cid; });
        return row ? row.en : cid;
      }).join(', ');
      o.treatedAreaEs = selected.map(function (cid) {
        var row = (S().AREA_CHIPS || []).find(function (c) { return c.id === cid; });
        return row ? row.es : cid;
      }).join(', ');
    }
    paintComplete();
  };

  window.sprayToggleNotes = function () {
    readCompleteFields();
    if (!window._spOverlay) return;
    window._spOverlay.notesOpen = !window._spOverlay.notesOpen;
    paintComplete();
  };

  function paintComplete() {
    var o = window._spOverlay || {};
    var plan = findPlan(o.planId);
    if (!plan) { window.sprayCloseOverlay(); return; }
    var kit = findKit(plan.kitId) || {};
    var prop = findProp(plan.propId) || {};
    var src = photoSrc(o.photo);
    var display = S().customerDisplayName(prop.name ? prop : { name: plan.propName });
    var chips = (S().AREA_CHIPS || []).map(function (chip) {
      var on = (o.areaChips || []).indexOf(chip.id) >= 0 || o.areaChip === chip.id;
      return '<button type="button" class="sp-chip-btn' + (on ? ' on' : '') + '" onclick="sprayPickAreaChip(\'' + chip.id + '\')">'
        + esc(tr(chip.en)) + '<div class="sp-muted" style="color:inherit;font-weight:700;">' + esc(chip.es) + '</div></button>';
    }).join('');
    var html = '<div class="sp-head"><button class="sp-tab" onclick="sprayCloseOverlay()">' + esc(tr('Back')) + '</button>'
      + '<button class="sp-tab" onclick="sprayToggleLang()">' + (lang() === 'es' ? 'EN · ES' : 'EN · ES') + '</button></div>'
      + '<div class="sp-title">' + esc(tr('Log Treatment')) + '</div>'
      + '<div class="sp-muted" style="margin-bottom:10px;">Registrar tratamiento · ' + esc(who()) + '</div>'
      + '<div class="sp-card"><div style="font-weight:800;">' + esc(display || plan.propName || '') + '</div>'
      + '<div class="sp-muted">' + esc(prop.address || '') + '</div></div>'
      + '<div class="sp-row" style="justify-content:space-between;"><div class="sp-label">' + esc(tr('Chemical Used')) + ' / Químico usado *</div>'
      + '<div class="sp-muted">' + esc(o.adHoc ? tr('Ad-hoc') : tr('From plan')) + '</div></div>'
      + (o.adHoc
        ? '<input class="sp-field" id="sp-complete-chem" value="' + esc(o.chemicalName || '') + '"/>'
        : '<div class="sp-card"><div style="font-weight:800;">' + esc(bi(kit.name, kit.nameEs) || o.chemicalName) + '</div>'
          + '<div class="sp-muted">' + esc(bi(o.chemicalName, o.chemicalNameEs) || bi(kit.chemicalName, kit.chemicalNameEs)) + '</div></div>'
          + '<input type="hidden" id="sp-complete-chem" value="' + esc(o.chemicalName || '') + '"/>')
      + '<button type="button" class="sp-tab" style="margin-bottom:10px;" onclick="sprayToggleAdHoc()">' + esc(tr('Ad-hoc')) + ' / No programado</button>'
      + '<div class="sp-label">' + esc(tr('What Was Treated')) + ' / Qué se trató *</div>'
      + '<div class="sp-chips">' + chips + '</div>'
      + '<input class="sp-field" id="sp-complete-area" value="' + esc(lang() === 'es' ? (o.treatedAreaEs || o.treatedArea || '') : (o.treatedArea || '')) + '"/>'
      + '<div class="sp-muted">' + esc(tr('Visible to homeowner')) + ' / Visible para el cliente</div>'
      + '<div class="sp-split"><div class="sp-mini"><div class="sp-label">' + esc(tr('Date Applied')) + '</div>'
      + '<div style="font-weight:800;margin-top:4px;">' + esc(todayISO()) + '</div>'
      + '<div class="sp-muted">' + esc(tr('Auto-filled')) + '</div></div>'
      + '<div class="sp-mini"><div class="sp-label">' + esc(tr('Next Check-Up')) + '</div>'
      + '<input class="sp-field" id="sp-complete-next" type="date" value="' + esc(o.nextCheckDate || '') + '"/>'
      + '<div class="sp-muted">' + esc(tr('Edit date')) + '</div></div></div>'
      + (bi(o.careNote, o.careNoteEs) ? '<div class="sp-rule">⚠ ' + esc(bi(o.careNote, o.careNoteEs)) + '</div>' : '')
      + '<div class="sp-card"><div class="sp-row" style="justify-content:space-between;"><div class="sp-shot-label">' + esc(tr('Completion Photo')) + ' *</div>'
      + '<div class="sp-muted">' + esc(tr('Required')) + '</div></div>'
      + (src ? '<img class="sp-shot" src="' + esc(src) + '" alt=""/><div class="sp-muted">✓ ' + esc(tr('Photo added')) + '</div>' : '<div class="sp-muted">' + esc(tr('Take a completion photo first.')) + '</div>')
      + '<div class="sp-row" style="margin-top:8px;">'
        + '<label class="sp-tab">' + esc(src ? tr('Retake') : tr('Camera')) + '<input class="sp-file" type="file" accept="image/*" capture="environment" onchange="sprayCompletePhoto(this)"/></label>'
        + '<label class="sp-tab">' + esc(tr('Library')) + '<input class="sp-file" type="file" accept="image/*" onchange="sprayCompletePhoto(this)"/></label>'
      + '</div></div>'
      + '<button type="button" class="sp-tab" onclick="sprayToggleNotes()">+ ' + esc(tr('Add internal crew note')) + '</button>'
      + '<div class="sp-muted" style="margin:6px 0 10px;">' + esc(tr('Not shared with homeowner')) + '</div>'
      + (o.notesOpen ? field('sp-complete-notes', tr('Notes (optional)'), o.notes, 'textarea') : '<input type="hidden" id="sp-complete-notes" value="' + esc(o.notes || '') + '"/>')
      + '<div class="sp-note">✓ ' + esc(tr('Completion email is queued for the manager at end of day. Crew never sends it.')) + '</div>'
      + '<button class="sp-btn sp-btn-green" onclick="spraySubmitComplete()">✓ ' + esc(tr('Complete Treatment')) + '</button>'
      + '<button class="sp-tab" style="margin-top:8px;" onclick="sprayOpenGuide()">' + esc(tr('How to spray')) + '</button>';
    overlayRoot().innerHTML = html;
  }

  window.sprayCompletePhoto = function (input) {
    var f = input && input.files && input.files[0];
    if (!f) return;
    input.value = '';
    readCompleteFields();
    readAndCompress(f, function (dataUrl) {
      window._spOverlay.photo = { url: dataUrl, path: '', at: new Date().toISOString(), by: who() };
      paintComplete();
    });
  };

  window.spraySubmitComplete = function () {
    var o = window._spOverlay || {};
    var plan = findPlan(o.planId);
    if (!plan) return;
    readCompleteFields();
    var notesEl = document.getElementById('sp-complete-notes');
    var notes = notesEl ? notesEl.value : (o.notes || '');
    if (!S().photoOk(o.photo)) { toast(tr('Take a completion photo first.')); return; }
    if (S().hasMoney(notes) || S().hasMoney(o.chemicalName) || S().hasMoney(o.treatedArea)) { toast(tr('Leave prices out.')); return; }
    var logId = S().newId(S().LOG_PREFIX);
    var rand = Math.random().toString(36).slice(2, 10);
    var path = S().logPhotoPath(logId, rand);
    var dataUrl = photoSrc(o.photo);
    var kit = findKit(plan.kitId) || {};
    function finish(url) {
      var photo = { url: url, path: path, at: new Date().toISOString(), by: who() };
      var out = S().completePlan(plan, {
        photo: photo,
        notes: lang() === 'es' ? '' : notes,
        notesEs: lang() === 'es' ? notes : '',
        by: who(),
        at: new Date().toISOString(),
        completedDate: todayISO(),
        kitName: S().kitLabel(kit, 'en'),
        logId: logId,
        kit: kit,
        chemicalName: o.chemicalName,
        chemicalNameEs: o.chemicalNameEs,
        activeIngredient: o.activeIngredient,
        treatmentType: o.treatmentType,
        treatedArea: lang() === 'es' ? (o.treatedArea || o.treatedAreaEs) : o.treatedArea,
        treatedAreaEs: o.treatedAreaEs || (lang() === 'es' ? o.treatedArea : ''),
        careNote: o.careNote,
        careNoteEs: o.careNoteEs,
        nextCheckDate: o.nextCheckDate
      });
      if (!out.ok) { toast(tr('Take a completion photo first.')); return; }
      var savedPlan = Object.assign({}, plan, {
        nextDueDate: out.plan.nextDueDate,
        lastCompletedAt: out.plan.lastCompletedAt,
        lastCompletedBy: out.plan.lastCompletedBy,
        active: out.plan.active,
        updatedAt: out.plan.updatedAt,
        nextCheckDate: out.plan.nextCheckDate || ''
      });
      Promise.all([saveDoc('sprayLogs', out.log), saveDoc('sprayPlans', savedPlan)]).then(function () {
        toast('✓ ' + tr('Sprayed'));
        window.sprayCloseOverlay();
        rerender();
        afterSprayWrite();
        if (isManager()) publishTreatmentShare(plan.propId);
      });
    }
    if (window._dlFixture || String(dataUrl).indexOf('data:') !== 0) { finish(dataUrl); return; }
    uploadOrKeep(dataUrl, path, function (url) {
      if (!url) return;
      finish(url);
    });
  };

  function stopPlansForBanner(propId, routeId) {
    var route = (state.routes || []).find(function (r) { return r && r.id === routeId; }) || null;
    var stop = null;
    if (route) {
      stop = (route.stops || []).find(function (s) { return s && s.propId === propId; }) || { propId: propId };
      if (typeof RouteStopNotes !== 'undefined' && RouteStopNotes.resolveStopForDisplay) {
        stop = RouteStopNotes.resolveStopForDisplay(route, stop);
      }
    } else {
      stop = { propId: propId };
    }
    if (typeof RouteStopNotes === 'undefined') return [];
    var rows = RouteStopNotes.plansForStop(stop, plans(), todayISO(), route, state.crew || []);
    if (rows.length) return rows;
    var ids = RouteStopNotes.stopSprayPlanIds(stop);
    if (!ids.length) return [];
    return plans().filter(function (p) { return p && p.active !== false && ids.indexOf(p.id) >= 0; });
  }

  window.sprayOpenStopBanner = function (fromEl, propId, routeId) {
    rememberStopReturn(fromEl);
    ensureStyles();
    ensureArrays();
    var rows = stopPlansForBanner(propId, routeId);
    var due = rows.filter(function (p) { return S().dueOrOverdue(p, todayISO()); });
    var checks = rows.filter(function (p) { return S().checkDueOrOverdue(p, todayISO()); });
    if (due.length === 1 && !checks.length) {
      window.sprayStartComplete(due[0].id);
      return;
    }
    if (!due.length && checks.length === 1) {
      window.sprayStartCheck(checks[0].id);
      return;
    }
    if (!due.length && !checks.length) {
      if (rows.length === 1) { window.sprayStartComplete(rows[0].id); return; }
      if (rows.length > 1) {
        window._spOverlay = { kind: 'stoppick', propId: propId, routeId: routeId, planIds: rows.map(function (p) { return p.id; }) };
        paintStopPick();
      }
      return;
    }
    window._spOverlay = { kind: 'stoppick', propId: propId, routeId: routeId, planIds: rows.map(function (p) { return p.id; }) };
    paintStopPick();
  };

  function paintStopPick() {
    var o = window._spOverlay || {};
    var rows = (o.planIds || []).map(findPlan).filter(Boolean);
    var html = '<div class="sp-head"><button class="sp-tab" onclick="sprayCloseOverlay()">' + esc(tr('Back')) + '</button>'
      + '<button class="sp-tab" onclick="sprayToggleLang()">' + (lang() === 'es' ? '🇺🇸 English' : '🇪🇸 Español') + '</button></div>'
      + '<div class="sp-title">' + esc(tr('Spray on this stop')) + '</div>';
    rows.forEach(function (plan) {
      var kit = findKit(plan.kitId) || {};
      if (S().dueOrOverdue(plan, todayISO())) {
        html += '<button type="button" class="sp-btn sp-btn-green" style="margin-top:10px;" onclick="sprayStartComplete(\'' + esc(plan.id) + '\')">'
          + esc(S().kitLabel(kit, lang()) || plan.propName) + ' · ' + esc(tr('Log spray')) + ' →</button>';
      }
      if (S().checkDueOrOverdue(plan, todayISO())) {
        html += '<button type="button" class="sp-btn sp-btn-ghost" style="margin-top:10px;" onclick="sprayStartCheck(\'' + esc(plan.id) + '\')">'
          + esc(S().kitLabel(kit, lang()) || plan.propName) + ' · ' + esc(tr('Log Follow-Up Check')) + ' →</button>';
      }
    });
    overlayRoot().innerHTML = html;
  }

  window.sprayOpenMixRef = function (kitId) {
    var kit = findKit(kitId);
    if (!kit) return;
    ensureStyles();
    window._spOverlay = { kind: 'mix', kitId: kitId };
    paintMixRef();
  };

  function paintMixRef() {
    var o = window._spOverlay || {};
    var kit = findKit(o.kitId) || {};
    var html = '<div class="sp-head"><button class="sp-tab" onclick="sprayCloseOverlay()">' + esc(tr('Back')) + '</button>'
      + '<button class="sp-tab" onclick="sprayToggleLang()">' + (lang() === 'es' ? '🇺🇸 English' : '🇪🇸 Español') + '</button></div>'
      + '<div class="sp-title">View Mix & 3 Photos / Ver mezcla y 3 fotos</div>'
      + mixPhotosHtml(kit)
      + '<div style="font-size:15px;font-weight:800;">' + esc(tr('Grab this chemical')) + ': ' + esc(bi(kit.chemicalName, kit.chemicalNameEs)) + '</div>'
      + '<div style="font-size:15px;font-weight:800;">' + esc(tr('Measure this amount')) + ': ' + esc(bi(kit.amountText, kit.amountTextEs)) + '</div>'
      + '<div style="font-size:15px;font-weight:800;">' + esc(tr('Use this jug')) + ': ' + esc(bi(kit.jugName, kit.jugNameEs)) + '</div>'
      + (S().kitNeedsTankClean(kit) ? '<div class="sp-rule">⚠ Tank Clean / Limpia el tanque</div>' : '')
      + (bi(kit.mixNotes, kit.mixNotesEs) ? '<div class="sp-muted" style="margin-top:8px;">' + esc(bi(kit.mixNotes, kit.mixNotesEs)) + '</div>' : '')
      + '<button class="sp-tab" style="margin-top:12px;" onclick="sprayOpenGuide()">' + esc(tr('How to spray')) + '</button>';
    overlayRoot().innerHTML = html;
  }

  window.sprayStartCheck = function (planId) {
    var plan = findPlan(planId);
    if (!plan) return;
    ensureStyles();
    window._spOverlay = { kind: 'check', planId: planId, photo: '', notes: '', outcome: '' };
    paintCheck();
  };

  window.spraySetCheckOutcome = function (outcome) {
    if (!window._spOverlay || window._spOverlay.kind !== 'check') return;
    var notesEl = document.getElementById('sp-check-notes');
    if (notesEl) window._spOverlay.notes = notesEl.value;
    window._spOverlay.outcome = outcome;
    paintCheck();
  };

  function paintCheck() {
    var o = window._spOverlay || {};
    var plan = findPlan(o.planId);
    if (!plan) { window.sprayCloseOverlay(); return; }
    var kit = findKit(plan.kitId) || {};
    var src = photoSrc(o.photo);
    function outcomeBtn(id, label) {
      var on = o.outcome === id;
      return '<button type="button" class="sp-btn ' + (on ? 'sp-btn-green' : 'sp-btn-ghost') + '" style="margin-top:8px;" onclick="spraySetCheckOutcome(\'' + id + '\')">'
        + esc(tr(label)) + '</button>';
    }
    var html = '<div class="sp-head"><button class="sp-tab" onclick="sprayCloseOverlay()">' + esc(tr('Back')) + '</button>'
      + '<button class="sp-tab" onclick="sprayToggleLang()">' + (lang() === 'es' ? '🇺🇸 English' : '🇪🇸 Español') + '</button></div>'
      + '<div class="sp-title">' + esc(tr('Log Follow-Up Check')) + '</div>'
      + '<div class="sp-muted" style="margin-bottom:8px;">Registrar revisión · ' + esc(plan.propName || '') + ' · ' + esc(S().kitLabel(kit, lang())) + '</div>'
      + '<div class="sp-card"><div class="sp-shot-label">' + esc(tr('Log Follow-Up Check')) + '</div>'
      + (src ? '<img class="sp-shot" src="' + esc(src) + '" alt=""/>' : '<div class="sp-muted">' + esc(tr('Take a follow-up photo first.')) + '</div>')
      + '<div class="sp-row" style="margin-top:8px;">'
        + '<label class="sp-tab">' + esc(tr('Camera')) + '<input class="sp-file" type="file" accept="image/*" capture="environment" onchange="sprayCheckPhoto(this)"/></label>'
        + '<label class="sp-tab">' + esc(tr('Library')) + '<input class="sp-file" type="file" accept="image/*" onchange="sprayCheckPhoto(this)"/></label>'
      + '</div></div>'
      + outcomeBtn('cleared', 'Cleared')
      + outcomeBtn('improving', 'Improving')
      + outcomeBtn('needs_respray', 'Still Active — Needs Respray')
      + field('sp-check-notes', tr('Notes (optional)'), o.notes, 'textarea')
      + '<button class="sp-btn sp-btn-green" onclick="spraySubmitCheck()">' + esc(tr('Save')) + '</button>';
    overlayRoot().innerHTML = html;
  }

  window.sprayCheckPhoto = function (input) {
    var f = input && input.files && input.files[0];
    if (!f) return;
    input.value = '';
    var notesEl = document.getElementById('sp-check-notes');
    if (notesEl && window._spOverlay) window._spOverlay.notes = notesEl.value;
    readAndCompress(f, function (dataUrl) {
      window._spOverlay.photo = { url: dataUrl, path: '', at: new Date().toISOString(), by: who() };
      paintCheck();
    });
  };

  window.spraySubmitCheck = function () {
    var o = window._spOverlay || {};
    var plan = findPlan(o.planId);
    if (!plan) return;
    var notesEl = document.getElementById('sp-check-notes');
    var notes = notesEl ? notesEl.value : (o.notes || '');
    if (!S().photoOk(o.photo)) { toast(tr('Take a follow-up photo first.')); return; }
    if (!o.outcome) { toast(tr('Pick an outcome.')); return; }
    if (S().hasMoney(notes)) { toast(tr('Leave prices out.')); return; }
    var logId = S().newId(S().LOG_PREFIX);
    var rand = Math.random().toString(36).slice(2, 10);
    var path = S().logPhotoPath(logId, rand);
    var dataUrl = photoSrc(o.photo);
    var kit = findKit(plan.kitId) || {};
    function finish(url) {
      var photo = { url: url, path: path, at: new Date().toISOString(), by: who() };
      var out = S().logFollowUpCheck(plan, {
        photo: photo,
        outcome: o.outcome,
        notes: lang() === 'es' ? '' : notes,
        notesEs: lang() === 'es' ? notes : '',
        by: who(),
        at: new Date().toISOString(),
        completedDate: todayISO(),
        kitName: S().kitLabel(kit, 'en'),
        logId: logId
      });
      if (!out.ok) { toast(tr('Take a follow-up photo first.')); return; }
      var savedPlan = Object.assign({}, plan, {
        nextDueDate: out.plan.nextDueDate,
        nextCheckDate: out.plan.nextCheckDate || '',
        lastCheckAt: out.plan.lastCheckAt,
        lastCheckBy: out.plan.lastCheckBy,
        lastCheckOutcome: out.plan.lastCheckOutcome,
        lastCheckNotes: out.plan.lastCheckNotes,
        active: out.plan.active,
        updatedAt: out.plan.updatedAt
      });
      Promise.all([saveDoc('sprayLogs', out.log), saveDoc('sprayPlans', savedPlan)]).then(function () {
        toast('✓ ' + tr('Saved'));
        window.sprayCloseOverlay();
        rerender();
        afterSprayWrite();
      });
    }
    if (window._dlFixture || String(dataUrl).indexOf('data:') !== 0) { finish(dataUrl); return; }
    uploadOrKeep(dataUrl, path, function (url) {
      if (!url) return;
      finish(url);
    });
  };

  window.sprayStopTaskHtml = function (propId, stop, route) {
    ensureStyles();
    ensureArrays();
    window.sprayEnsureListeners();
    if (!stop || typeof RouteStopNotes === 'undefined') return '';
    var rows = S().sortPlans(RouteStopNotes.plansForStop(stop, plans(), todayISO(), route, state.crew || []), todayISO());
    if (!rows.length) return '';
    return rows.map(function (plan) {
      var kit = findKit(plan.kitId) || {};
      var dueNow = S().dueOrOverdue(plan, todayISO());
      var checkNow = S().checkDueOrOverdue(plan, todayISO());
      return '<div class="sp-box">'
        + '<div style="font-size:11px;font-weight:800;color:var(--green);letter-spacing:1px;margin-bottom:6px;">🌿 ' + esc(tr('Fertilizing & Spraying')) + (dueNow ? ' · ' + esc(tr('On this stop today')) : '') + '</div>'
        + '<div class="sp-row" style="justify-content:space-between;margin-bottom:6px;"><div style="font-weight:800;">' + esc(S().kitLabel(kit, lang())) + '</div>' + statusChip(plan) + '</div>'
        + mixPhotosHtml(kit)
        + '<div style="font-weight:800;">' + esc(bi(kit.chemicalName, kit.chemicalNameEs)) + ' · ' + esc(bi(kit.amountText, kit.amountTextEs)) + '</div>'
        + '<div class="sp-muted">' + esc(tr('Use this jug')) + ': ' + esc(bi(kit.jugName, kit.jugNameEs)) + '</div>'
        + (bi(plan.postSprayRule, plan.postSprayRuleEs) ? '<div class="sp-rule">⚠ ' + esc(bi(plan.postSprayRule, plan.postSprayRuleEs)) + '</div>' : '')
        + (dueNow ? '<button class="sp-btn sp-btn-green" style="margin-top:8px;" onclick="sprayStartComplete(\'' + esc(plan.id) + '\')">' + esc(tr('Complete with photo')) + '</button>' : '')
        + (checkNow ? '<button class="sp-btn sp-btn-green" style="margin-top:8px;" onclick="sprayStartCheck(\'' + esc(plan.id) + '\')">' + esc(tr('Log Follow-Up Check')) + '</button>' : '')
        + '<button class="sp-tab" style="margin-top:8px;" onclick="sprayOpenGuide()">' + esc(tr('How to spray')) + '</button>'
        + '</div>';
    }).join('');
  };

  window.startSpraysFixture = function () {
    if (!window._dlFixture || window._dlFixtureName !== 'sprays') return;
    function swatch(label, color) {
      var c = document.createElement('canvas'); c.width = 640; c.height = 480;
      var g = c.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, 640, 480);
      g.fillStyle = '#f8fafc'; g.font = 'bold 36px sans-serif'; g.fillText(label, 28, 250);
      return c.toDataURL('image/jpeg', 0.82);
    }
    var today = todayISO();
    var when = new Date().toISOString();
    state.properties = [
      { id: 'phil-swift', name: 'TEST Phil Swift (JOINT JOB — 5 people)', customerDisplayName: 'Phil Swift', address: '100 Example Lane', email: 'phil.swift@example.com', services: ['Fertilize'], serviceDays: [], notes: 'Property-wide: lock the side gate after service.', treatmentShareToken: 'philSwiftFixtureToken00000000001' },
      { id: 'oak-court', name: 'TEST Oak Court', address: '200 Example Lane', services: [], serviceDays: [], notes: 'Property-wide: park on the street.' },
      { id: 'eileen', name: 'TEST Eileen', address: '300 Example Lane', services: [], serviceDays: [], notes: '', treatmentShareToken: 'eileenManualFixtureToken000000001' }
    ];
    state.crew = [
      { id: 'test-crew', name: 'TEST Crew', role: 'Crew' },
      { id: 'other-crew', name: 'Other Crew', role: 'Crew' }
    ];
    state.routes = [{
      id: 'rt-today', date: today, day: new Date().toLocaleDateString('en-US', { weekday: 'long' }),
      name: 'TEST spray route', crewId: 'test-crew', status: 'Scheduled',
      stops: [
        { propId: 'phil-swift', completed: false, completedServices: [], notes: 'Spray Strobe 50WDG on the front and side turf. This truck only.', sprayPlanIds: ['sp_philswift0001', 'sp_philswift0002'] },
        { propId: 'oak-court', completed: false, completedServices: [] },
        { propId: 'eileen', completed: false, completedServices: [], notes: "Eileen's front entry rock install", projectId: 'prj_eileenrock01' }
      ]
    }];
    state.workOrders = [];
    state.flags = [];
    var kit = S().normalizeKit({
      id: 'sk_strobe50wdg01',
      name: 'Strobe 50WDG',
      nameEs: 'Strobe 50WDG',
      chemicalName: 'Strobe 50WDG fungicide',
      chemicalNameEs: 'Fungicida Strobe 50WDG',
      amountText: '2 oz in 2 gallons',
      amountTextEs: '2 onzas en 2 galones',
      jugName: '2-gallon pump sprayer',
      jugNameEs: 'Bomba de 2 galones',
      mixNotes: 'Clean the tank first. Fill halfway with water, add 2 oz, then top off.',
      mixNotesEs: 'Limpia el tanque primero. Llena hasta la mitad con agua, agrega 2 onzas y termina de llenar.',
      photoProduct: { url: swatch('STROBE 50WDG', '#1d4ed8'), path: 'fixture/product.jpg' },
      photoMeasure: { url: swatch('2 OZ LINE', '#b45309'), path: 'fixture/measure.jpg' },
      photoJug: { url: swatch('2-GAL JUG', '#0f766e'), path: 'fixture/jug.jpg' },
      createdAt: when, createdBy: 'TEST Manager', updatedAt: when
    });
    var fert = S().normalizeKit({
      id: 'sk_fertilizer0001',
      name: 'Turf fertilizer 24-0-11',
      nameEs: 'Fertilizante 24-0-11',
      chemicalName: '24-0-11 fertilizer',
      chemicalNameEs: 'Fertilizante 24-0-11',
      amountText: '4 cups',
      amountTextEs: '4 tazas',
      jugName: 'Backpack sprayer',
      jugNameEs: 'Bomba de mochila',
      photoProduct: { url: swatch('24-0-11', '#365314'), path: 'fixture/fert.jpg' },
      photoMeasure: { url: swatch('4 CUPS', '#854d0e'), path: 'fixture/cups.jpg' },
      photoJug: { url: swatch('BACKPACK', '#3f6212'), path: 'fixture/pack.jpg' },
      createdAt: when, createdBy: 'TEST Manager', updatedAt: when
    });
    var cleaner = S().normalizeKit({
      id: 'sk_tankclean001',
      name: 'Tank cleaner',
      nameEs: 'Limpiador de tanque',
      chemicalName: 'Tank cleaning solution',
      chemicalNameEs: 'Solución para limpiar el tanque',
      amountText: '4 oz in 2 gallons',
      amountTextEs: '4 onzas en 2 galones',
      jugName: 'Spray tank',
      jugNameEs: 'Tanque de rocío',
      mixNotes: 'Use after leftover mix is drained. Rinse well before switching between herbicide and fungicide or fertilizer.',
      mixNotesEs: 'Úsalo después de vaciar la mezcla sobrante. Enjuaga bien antes de cambiar entre herbicida y fungicida o fertilizante.',
      photoProduct: { url: swatch('TANK CLEANER', '#7c3aed'), path: 'fixture/cleaner.jpg' },
      photoMeasure: { url: swatch('4 OZ LINE', '#a16207'), path: 'fixture/clean-measure.jpg' },
      photoJug: { url: swatch('SPRAY TANK', '#0e7490'), path: 'fixture/clean-tank.jpg' },
      createdAt: when, createdBy: 'TEST Manager', updatedAt: when
    });
    state.sprayKits = [kit, fert, cleaner];
    state.sprayPlans = [
      S().normalizePlan({
        id: 'sp_philswift0001', propId: 'phil-swift', propName: 'TEST Phil Swift', kitId: kit.id,
        intervalDays: 28, nextDueDate: today,
        targetArea: 'Front and side turf', targetAreaEs: 'Césped del frente y los lados',
        notes: 'Regular scheduled fungicide.', notesEs: 'Fungicida programado regular.',
        postSprayRule: 'Keep irrigation off for 48 hours after spraying',
        postSprayRuleEs: 'Mantener el riego apagado 48 horas después de rociar',
        active: true, assignedCrew: 'TEST Crew', checkAfterDays: 14,
        createdAt: when, createdBy: 'TEST Manager', updatedAt: when
      }),
      S().normalizePlan({
        id: 'sp_oakcourt00001', propId: 'oak-court', propName: 'TEST Oak Court', kitId: fert.id,
        intervalDays: 42, nextDueDate: S().addDays(today, -3), assignedCrew: 'Other Crew',
        targetArea: 'All turf', targetAreaEs: 'Todo el césped',
        postSprayRule: 'Keep people and pets off until dry',
        postSprayRuleEs: 'Personas y mascotas fuera hasta que se seque',
        active: true, createdAt: when, createdBy: 'TEST Manager', updatedAt: when
      }),
      S().normalizePlan({
        id: 'sp_philswift0002', propId: 'phil-swift', propName: 'TEST Phil Swift', kitId: fert.id,
        intervalDays: 42, nextDueDate: S().addDays(today, 10),
        checkAfterDays: 7, nextCheckDate: today, assignedCrew: 'TEST Crew',
        targetArea: 'Back turf', targetAreaEs: 'Césped de atrás',
        postSprayRule: 'Water in within 24 hours',
        postSprayRuleEs: 'Regar dentro de 24 horas',
        active: true, createdAt: when, createdBy: 'TEST Manager', updatedAt: when
      })
    ];
    state.sprayLogs = [
      S().normalizeLog({
        id: 'sl_philhist0001',
        planId: 'sp_philswift0001',
        propId: 'phil-swift',
        propName: 'TEST Phil Swift',
        kitId: kit.id,
        kitName: 'Strobe 50WDG',
        completedAt: S().addDays(today, -28) + 'T15:00:00.000Z',
        completedBy: 'TEST Crew',
        completedDate: S().addDays(today, -28),
        dueDateAtCompletion: S().addDays(today, -28),
        photo: { url: swatch('SPRAY DONE', '#166534'), path: 'fixture/done.jpg' },
        notes: 'Front lawn done',
        notesEs: 'Césped del frente listo',
        chemicalName: 'Strobe 50WDG fungicide',
        chemicalNameEs: 'Fungicida Strobe 50WDG',
        treatmentType: 'fungicide',
        treatedArea: 'Front and side turf',
        treatedAreaEs: 'Césped del frente y los lados',
        careNote: 'Keep irrigation off for 48 hours after spraying',
        careNoteEs: 'Mantener el riego apagado 48 horas después de rociar',
        nextCheckDate: S().addDays(today, -14),
        homeownerEmailStatus: 'pending',
        homeownerEmailSentAt: ''
      })
    ];
    state.treatmentShares = {
      eileenManualFixtureToken000000001: {
        displayName: 'TEST Eileen',
        address: '300 Example Lane',
        latest: {
          key: 'eileen|2026-12-29|granular-15-0-15',
          completedDate: '2026-12-29',
          treatmentType: 'fertilization',
          treatedArea: 'Front lawn',
          treatedAreaEs: '',
          chemicalName: '15-0-15 granular fertilizer',
          chemicalNameEs: '',
          activeIngredient: '',
          careNote: 'Water in after application',
          careNoteEs: '',
          nextCheckDate: ''
        },
        history: [
          {
            key: 'eileen|2026-12-29|granular-15-0-15',
            completedDate: '2026-12-29',
            treatmentType: 'fertilization',
            treatedArea: 'Front lawn',
            chemicalName: '15-0-15 granular fertilizer',
            careNote: 'Water in after application'
          }
        ],
        updatedAt: when,
        revoked: false
      }
    };
    state.treatmentShareByToken = {
      eileenManualFixtureToken000000001: state.treatmentShares.eileenManualFixtureToken000000001
    };
    state.projects = [{
      id: 'prj_eileenrock01',
      name: 'TEST Eileen front entry rock',
      nameEs: 'Piedra de la entrada de Eileen',
      propertyId: 'eileen',
      propertyName: 'TEST Eileen',
      addressLabel: '300 Example Lane',
      date: today,
      description: 'Install rock at the front entry. Upload before and after photos.',
      assignedTo: '__team__',
      kind: 'single'
    }];
    state.projectSections = [{
      id: 'sec_eileenrock01',
      projectId: 'prj_eileenrock01',
      stopKey: 'main',
      stopLabel: 'TEST Eileen',
      name: 'Front entry',
      status: 'open',
      beforePhotos: [],
      afterPhotos: [],
      referenceImages: []
    }];
    var asCrew = /(?:\?|&)as=crew(?:&|$)/.test(location.search || '');
    var asEs = /(?:\?|&)lang=es(?:&|$)/.test(location.search || '');
    try { localStorage.setItem('dl_spray_lang', asEs ? 'es' : 'en'); } catch (e) {}
    if (asCrew) {
      state.loggedInCrewId = 'test-crew';
      try { if (typeof setCrewLang === 'function') setCrewLang(asEs ? 'es' : 'en'); } catch (e2) {}
      try { dismissLoginScreen('field'); } catch (e3) { console.warn(e3); }
    } else {
      try { dismissLoginScreen('manager'); } catch (e4) { console.warn(e4); }
    }
    window._dlFixtureReady = true;
    setTimeout(function () { switchTab(asCrew ? 'field' : 'sprays'); }, 400);
  };

  window.sprayShareProperty = function (propId) {
    publishTreatmentShare(propId).then(function (token) {
      if (!token) { toast(tr('Treatments shared with the customer portal.')); return; }
      var url = shareUrl(token);
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url);
      } catch (e) {}
      toast(tr('Customer link copied'));
    });
  };

  window.sprayUi = {
    lang: lang,
    tr: tr,
    bi: bi,
    esc: esc,
    todayISO: todayISO,
    findKit: findKit,
    findProp: findProp,
    photoSrc: photoSrc,
    publishTreatmentShare: publishTreatmentShare,
    ensureShareLoaded: ensureShareLoaded,
    cachedShare: cachedShare,
    shareUrl: shareUrl,
    statusChip: statusChip,
    mixPhotosHtml: mixPhotosHtml,
    mixThumbsHtml: mixThumbsHtml,
    ensureStyles: ensureStyles,
    ensureArrays: ensureArrays,
    isManager: isManager
  };
})();
