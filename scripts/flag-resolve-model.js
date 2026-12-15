// How many resolution photos a flag needs. Existing flags with no
// setting still need one. Managers can ask for 1 to 5, with optional labels.
(function (root) {
  'use strict';

  function photosRequired(flag) {
    var n = Number(flag && flag.photosRequired);
    if (!isFinite(n) || n < 1) return 1;
    return Math.min(5, Math.floor(n));
  }

  function photoSlots(flag) {
    var n = photosRequired(flag);
    var labels = Array.isArray(flag && flag.photoLabels) ? flag.photoLabels : [];
    var slots = [];
    for (var i = 0; i < n; i++) {
      var lab = labels[i] || {};
      slots.push({
        index: i,
        en: String(lab.en || '').trim().slice(0, 80),
        es: String(lab.es || '').trim().slice(0, 80)
      });
    }
    return slots;
  }

  function slotLabel(slot, lang) {
    if (!slot) return '';
    if (lang === 'es' && slot.es) return slot.es;
    if (slot.en) return slot.en;
    return slot.es || '';
  }

  function ready(flag, photos) {
    var need = photosRequired(flag);
    var list = photos || [];
    for (var i = 0; i < need; i++) {
      if (!list[i]) return false;
    }
    return true;
  }

  var api = {
    photosRequired: photosRequired,
    photoSlots: photoSlots,
    slotLabel: slotLabel,
    ready: ready
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FlagResolve = api;
})(typeof window !== 'undefined' ? window : this);
