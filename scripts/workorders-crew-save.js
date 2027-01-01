/* Diamond Landscapes — crew work order saves
   Classic script, shared globals, no build step. Loaded from index.html
   before firebase-sync.js.
   Crew Firestore rules only allow completion fields on a work order.
   A crew save must not send referencePhotos or other manager fields.
   node scripts/workorders-crew-complete.test.mjs */
(function (root) {
  'use strict';

  var CREW_WO_FIELDS = [
    'status', 'completedOn', 'dateCompleted', 'completedBy',
    'completedNotes', 'completedNotesOriginal', 'completedPhoto', 'partsUsed'
  ];

  function crewWorkOrderPatch(record) {
    var out = { id: record && record.id };
    if (!record) return out;
    CREW_WO_FIELDS.forEach(function (key) {
      if (Object.prototype.hasOwnProperty.call(record, key)) out[key] = record[key];
    });
    return out;
  }

  function isCrewWorkOrderWriter() {
    try {
      if (root._managerSessionUnlocked) return false;
      if (typeof _isCrewSession === 'function' && _isCrewSession()) return true;
      var st = root.state;
      return !!(st && st.role === 'field');
    } catch (e) {
      return false;
    }
  }

  function crewPhotoMsg(en, es) {
    try {
      if (root.LangDisplay && typeof root.LangDisplay.uiMsg === 'function') {
        return root.LangDisplay.uiMsg(en, es);
      }
    } catch (e) {}
    try {
      var st = root.state;
      if (st && st.role && st.role !== 'manager') {
        var lang = 'es';
        try { lang = (root.localStorage && root.localStorage.getItem('dl_crew_lang')) || 'es'; } catch (e2) {}
        return lang === 'en' ? String(en || es || '') : String(es || en || '');
      }
    } catch (e3) {}
    return String(en || es || '');
  }

  function showCrewWoError(en, es) {
    var msg = crewPhotoMsg(en, es);
    var title = crewPhotoMsg('Could not finish', 'No se pudo terminar');
    var dismiss = crewPhotoMsg('Tap to dismiss', 'Toque para cerrar');
    try {
      var old = document.getElementById('upload-err-banner');
      if (old) old.remove();
      var b = document.createElement('div');
      b.id = 'upload-err-banner';
      b.style.cssText = 'position:fixed;left:12px;right:12px;top:calc(12px + env(safe-area-inset-top));z-index:9999;background:#7f1d1d;color:#fff;border:1px solid #f87171;border-radius:12px;padding:12px 14px;font-size:13px;line-height:1.4;box-shadow:0 6px 24px rgba(0,0,0,.5);';
      b.innerHTML = '<div style="font-weight:800;margin-bottom:4px;">⚠️ ' + title + '</div><div style="opacity:.95;word-break:break-word;">' + String(msg).replace(/</g, '&lt;') + '</div><div style="opacity:.7;font-size:11px;margin-top:4px;">' + dismiss + '</div>';
      b.onclick = function () { b.remove(); };
      document.body.appendChild(b);
      setTimeout(function () { if (b.parentNode) b.remove(); }, 15000);
    } catch (eBanner) {
      if (typeof root.toast === 'function') root.toast(msg);
    }
    return msg;
  }

  root.CREW_WO_FIELDS = CREW_WO_FIELDS;
  root.crewWorkOrderPatch = crewWorkOrderPatch;
  root.isCrewWorkOrderWriter = isCrewWorkOrderWriter;
  root.crewPhotoMsg = crewPhotoMsg;
  root.showCrewWoError = showCrewWoError;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      CREW_WO_FIELDS: CREW_WO_FIELDS,
      crewWorkOrderPatch: crewWorkOrderPatch,
      isCrewWorkOrderWriter: isCrewWorkOrderWriter,
      crewPhotoMsg: crewPhotoMsg
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);
