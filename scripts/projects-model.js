// Projects — pure planning helpers. No Firebase, no DOM.
// A project is a booked job the crew can photograph and mark done.
// Crew-facing strings never carry a price. Contract amount and office
// notes are a separate object the caller must store in projectPrivate.
//
// Loaded by index.html as a classic script (window.Projects) and by
// tests via require.
(function (root) {
  var TEAM = '__team__';
  var MAX_PHOTOS = 4;
  var MAX_STOPS = 80;

  function hasMoney(text) {
    var s = String(text == null ? '' : text);
    if (/[$€£]/.test(s)) return true;
    if (/\d+\.\d{2}/.test(s)) return true;
    if (/\b(invoice|estimate|quote)\b[^a-z0-9]{0,12}\d/i.test(s)) return true;
    if (/\b\d+\s*(dollars|usd)\b/i.test(s)) return true;
    return false;
  }

  function cleanText(value, max) {
    return String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, max);
  }

  function textOk(value, min, max) {
    var s = cleanText(value, max + 1);
    return s.length >= min && s.length <= max && !hasMoney(s);
  }

  function newId(prefix) {
    var body = (Math.random().toString(36).slice(2, 10) + Date.now().toString(36)).replace(/[^a-z0-9]/g, '');
    body = body.slice(0, 20);
    while (body.length < 8) body += '0';
    return prefix + body;
  }

  function validDate(value) {
    var s = String(value || '');
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return false;
    var y = +m[1], mo = +m[2], d = +m[3];
    var dt = new Date(Date.UTC(y, mo - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
  }

  function normAddr(value) {
    return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // Exact normalized address, or a single prefix match. Never guess when
  // two homes share the start of an address.
  function matchAddress(rows, text) {
    var want = normAddr(text);
    if (!want) return null;
    var list = rows || [];
    var exact = null;
    for (var i = 0; i < list.length; i++) {
      var full = normAddr(list[i] && list[i].fullAddress);
      var label = normAddr(list[i] && list[i].label);
      if (full === want || label === want) { exact = list[i]; break; }
    }
    if (exact) return exact;
    var prefix = [];
    for (var j = 0; j < list.length; j++) {
      var addr = normAddr(list[j] && list[j].fullAddress);
      if (!addr) continue;
      if (addr.indexOf(want) === 0 || want.indexOf(addr) === 0) prefix.push(list[j]);
    }
    return prefix.length === 1 ? prefix[0] : null;
  }

  function parseStopList(text) {
    var lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/);
    var stops = [];
    var errors = [];
    lines.forEach(function (line, idx) {
      var raw = String(line || '').trim();
      if (!raw) return;
      if (/^(address|home|stop)\b/i.test(raw) && /\b(desc|description|work|job)\b/i.test(raw)) return;
      var address = raw;
      var description = '';
      if (raw.indexOf('\t') >= 0) {
        var tab = raw.split('\t');
        address = tab[0];
        description = tab.slice(1).join(' ').trim();
      } else if (raw.indexOf('|') >= 0) {
        var bar = raw.split('|');
        address = bar[0];
        description = bar.slice(1).join('|').trim();
      } else {
        var dash = raw.match(/^(.+?)\s+[—–]\s+(.+)$/);
        if (dash) { address = dash[1]; description = dash[2]; }
      }
      address = cleanText(address, 300);
      description = cleanText(description, 2000);
      if (!address) {
        errors.push({ line: idx + 1, message: 'Line ' + (idx + 1) + ' needs an address.' });
        return;
      }
      if (hasMoney(address) || hasMoney(description)) {
        errors.push({ line: idx + 1, message: 'Line ' + (idx + 1) + ' has a price, dollar amount, or estimate/invoice number. Take that out before the crew can see it.' });
        return;
      }
      stops.push({ address: address, description: description });
    });
    if (stops.length > MAX_STOPS) {
      errors.push({ line: 0, message: 'That list has ' + stops.length + ' homes. Split it into batches of ' + MAX_STOPS + ' or fewer.' });
    }
    return { stops: stops, errors: errors };
  }

  function parseAmount(raw) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s) return { ok: true, amount: null };
    var n = Number(s.replace(/[$,\s]/g, ''));
    if (!isFinite(n) || n < 0 || n > 10000000) {
      return { ok: false, error: 'Enter the contract amount as a number, or leave it blank.' };
    }
    return { ok: true, amount: Math.round(n * 100) / 100 };
  }

  function photoPath(projectId, sectionId, kind) {
    var body = Math.random().toString(36).slice(2, 10).replace(/[^a-z0-9]/g, '');
    while (body.length < 6) body += 'a';
    var side = kind === 'after' ? 'after' : 'before';
    return 'projects/' + projectId + '/' + sectionId + '/' + side + '_' + body + '.jpg';
  }

  function referencePath(projectId, sectionId) {
    var alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
    var body = '';
    while (body.length < 8) body += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
    return 'projects/' + projectId + '/' + sectionId + '/ref_' + body + '.jpg';
  }

  function blankSection(projectId, spec) {
    return {
      id: spec.id || newId('sec_'),
      projectId: projectId,
      stopKey: spec.stopKey,
      stopLabel: spec.stopLabel,
      stopDescription: spec.stopDescription || '',
      stopDescriptionEs: spec.stopDescriptionEs || '',
      name: spec.name,
      nameEs: spec.nameEs || '',
      description: spec.description || '',
      descriptionEs: spec.descriptionEs || '',
      sort: spec.sort,
      stopSort: spec.stopSort,
      status: 'open',
      beforePhotos: [],
      afterPhotos: [],
      referenceImages: [],
      checklist: Array.isArray(spec.checklist) ? spec.checklist : [],
      completedAt: '',
      completedBy: '',
      unitId: spec.unitId || ''
    };
  }

  function plan(input) {
    input = input || {};
    var errors = [];
    var name = cleanText(input.name, 120);
    var description = cleanText(input.description, 2000);
    var date = cleanText(input.date, 10);
    var propertyName = cleanText(input.propertyName, 200);
    var addressLabel = cleanText(input.addressLabel, 300);
    var propertyId = cleanText(input.propertyId, 80);
    var unitId = cleanText(input.unitId, 160);
    var createdBy = cleanText(input.createdBy, 80) || 'Manager';
    var mode = input.mode === 'stops' ? 'stops' : 'single';
    if (!textOk(name, 1, 120)) errors.push({ field: 'name', message: 'Give the project a name, with no prices in it.' });
    if (!validDate(date)) errors.push({ field: 'date', message: 'Choose the day the crew should do this job.' });
    if (!textOk(description, 0, 2000)) errors.push({ field: 'description', message: 'The job description has a price, dollar amount, or estimate/invoice number. The crew screen cannot show that.' });
    if (propertyName && !textOk(propertyName, 0, 200)) errors.push({ field: 'propertyName', message: 'The property name has a price in it.' });
    if (addressLabel && !textOk(addressLabel, 0, 300)) errors.push({ field: 'addressLabel', message: 'The address has a price in it.' });
    if (hasMoney(createdBy)) errors.push({ field: 'createdBy', message: 'The author name has a price in it.' });
    var amount = parseAmount(input.contractAmount);
    if (!amount.ok) errors.push({ field: 'contractAmount', message: amount.error });
    var materials = parseAmount(input.materialsCost);
    if (!materials.ok) errors.push({ field: 'materialsCost', message: materials.error });
    var other = parseAmount(input.otherCost);
    if (!other.ok) errors.push({ field: 'otherCost', message: other.error });
    var labor = parseAmount(input.laborCost);
    if (!labor.ok) errors.push({ field: 'laborCost', message: labor.error });
    var notes = String(input.privateNotes == null ? '' : input.privateNotes).replace(/\s+/g, ' ').trim().slice(0, 2000);
    var nameEs = cleanText(input.nameEs, 120);
    var descriptionEs = cleanText(input.descriptionEs, 2000);
    if (nameEs && !textOk(nameEs, 1, 120)) errors.push({ field: 'nameEs', message: 'The Spanish name has a price in it.' });
    if (descriptionEs && !textOk(descriptionEs, 1, 2000)) errors.push({ field: 'descriptionEs', message: 'The Spanish description has a price in it.' });

    var now = input.now || new Date().toISOString();
    var projectId = input.id || newId('prj_');
    var sections = [];

    if (mode === 'stops') {
      var parsed = input.parsedStops || parseStopList(input.paste || '');
      if (!parsed.stops.length) errors.push({ field: 'paste', message: 'Paste at least one address. One home per line.' });
      parsed.errors.forEach(function (e) { errors.push({ field: 'paste', message: e.message }); });
      var sectionName = cleanText(input.sectionName, 120) || 'Front yard';
      var sectionNameEs = cleanText(input.sectionNameEs, 120);
      if (!textOk(sectionName, 1, 120)) errors.push({ field: 'sectionName', message: 'The section name has a price in it.' });
      if (sectionNameEs && !textOk(sectionNameEs, 1, 120)) errors.push({ field: 'sectionNameEs', message: 'The Spanish section name has a price in it.' });
      if (!errors.length) {
        parsed.stops.forEach(function (stop, i) {
          if (i >= MAX_STOPS) return;
          var matched = matchAddress(input.addresses || [], stop.address);
          sections.push(blankSection(projectId, {
            stopKey: 'home-' + (i + 1),
            stopLabel: stop.address,
            stopDescription: stop.description,
            name: sectionName,
            nameEs: sectionNameEs,
            description: '',
            sort: 0,
            stopSort: i,
            unitId: matched && matched.id ? String(matched.id).slice(0, 160) : ''
          }));
        });
        if (!addressLabel) addressLabel = sections.length === 1 ? sections[0].stopLabel : (sections.length + ' homes');
      }
    } else {
      var names = Array.isArray(input.sections) && input.sections.length ? input.sections : [{ name: 'Front yard', description: '' }];
      if (names.length > 24) errors.push({ field: 'sections', message: 'A single job can have up to 24 sections.' });
      names.forEach(function (sec, i) {
        var secName = cleanText(sec && sec.name, 120);
        var secNameEs = cleanText(sec && sec.nameEs, 120);
        var secDesc = cleanText(sec && sec.description, 2000);
        var secDescEs = cleanText(sec && sec.descriptionEs, 2000);
        if (!textOk(secName, 1, 120)) errors.push({ field: 'sections', message: 'Section ' + (i + 1) + ' needs a name, with no prices.' });
        else if (!textOk(secDesc, 0, 2000)) errors.push({ field: 'sections', message: 'Section ' + (i + 1) + ' has a price in the notes.' });
        else if (secNameEs && !textOk(secNameEs, 1, 120)) errors.push({ field: 'sections', message: 'Section ' + (i + 1) + ' has a price in the Spanish name.' });
        else if (secDescEs && !textOk(secDescEs, 1, 2000)) errors.push({ field: 'sections', message: 'Section ' + (i + 1) + ' has a price in the Spanish notes.' });
      });
      if (!addressLabel && propertyName) addressLabel = propertyName;
      if (!errors.length) {
        var label = addressLabel || name;
        names.forEach(function (sec, i) {
          sections.push(blankSection(projectId, {
            stopKey: 'main',
            stopLabel: label,
            stopDescription: description,
            name: cleanText(sec.name, 120),
            nameEs: cleanText(sec.nameEs, 120),
            description: cleanText(sec.description, 2000),
            descriptionEs: cleanText(sec.descriptionEs, 2000),
            stopDescriptionEs: cleanText(input.descriptionEs, 2000),
            sort: i,
            stopSort: 0,
            unitId: unitId
          }));
        });
      }
    }

    if (errors.length) return { ok: false, errors: errors, project: null, sections: [], privateDoc: null };

    var project = {
      id: projectId,
      name: name,
      nameEs: nameEs,
      propertyId: propertyId,
      propertyName: propertyName,
      addressLabel: addressLabel,
      unitId: mode === 'single' ? unitId : '',
      date: date,
      description: description,
      descriptionEs: descriptionEs,
      assignedTo: TEAM,
      kind: mode,
      createdAt: input.createdAt || now,
      updatedAt: now,
      createdBy: createdBy
    };
    var privateDoc = {
      id: projectId,
      contractAmount: amount.amount,
      materialsCost: materials.amount,
      otherCost: other.amount,
      laborCost: labor.amount,
      laborCovered: input.laborCovered === true,
      notes: notes,
      updatedAt: now,
      updatedBy: createdBy
    };
    return { ok: true, errors: [], project: project, sections: sections, privateDoc: privateDoc };
  }

  function isSectionDone(section) {
    return !!(section
      && section.status === 'complete'
      && Array.isArray(section.beforePhotos) && section.beforePhotos.length >= 1
      && Array.isArray(section.afterPhotos) && section.afterPhotos.length >= 1);
  }

  function progress(sections) {
    var list = sections || [];
    var done = 0;
    for (var i = 0; i < list.length; i++) if (isSectionDone(list[i])) done++;
    return { done: done, total: list.length, complete: list.length > 0 && done === list.length };
  }

  function canComplete(section) {
    return !!(section
      && section.status !== 'complete'
      && Array.isArray(section.beforePhotos) && section.beforePhotos.length >= 1
      && Array.isArray(section.afterPhotos) && section.afterPhotos.length >= 1
      && section.beforePhotos.length <= MAX_PHOTOS
      && section.afterPhotos.length <= MAX_PHOTOS);
  }

  function appendPhoto(section, kind, photo) {
    if (!section) return { ok: false, error: 'That section is missing.' };
    var field = kind === 'after' ? 'afterPhotos' : 'beforePhotos';
    var list = Array.isArray(section[field]) ? section[field].slice() : [];
    if (!photo || !photo.url || !photo.path) return { ok: false, error: 'Missing photo.' };
    if (hasMoney(photo.by) || hasMoney(photo.url)) return { ok: false, error: 'That photo label has a price in it.' };
    if (list.some(function (p) { return p && p.path === photo.path; })) {
      return { ok: true, duplicate: true, section: section };
    }
    if (list.length >= MAX_PHOTOS) return { ok: false, error: '4 photos is the limit on this side. The ones you have are kept.' };
    var next = {};
    Object.keys(section).forEach(function (k) { next[k] = section[k]; });
    var entry = {
      url: String(photo.url),
      path: String(photo.path),
      at: cleanText(photo.at, 40),
      by: cleanText(photo.by, 80) || 'Crew',
      takenAt: cleanText(photo.takenAt, 40)
    };
    if (photo.lat != null && isFinite(Number(photo.lat))) entry.lat = Math.round(Number(photo.lat) * 1e6) / 1e6;
    if (photo.lng != null && isFinite(Number(photo.lng))) entry.lng = Math.round(Number(photo.lng) * 1e6) / 1e6;
    if (photo.accuracy != null && isFinite(Number(photo.accuracy))) entry.accuracy = Math.round(Number(photo.accuracy));
    next[field] = list.concat([entry]);
    return { ok: true, section: next };
  }

  function addReference(section, image) {
    if (!section) return { ok: false, error: 'That section is missing.' };
    var list = Array.isArray(section.referenceImages) ? section.referenceImages.slice() : [];
    if (list.length >= 4) return { ok: false, error: '4 design drawings is the limit.' };
    var url = String(image && image.url || '');
    var path = String(image && image.path || '');
    var caption = cleanText(image && image.caption, 120);
    if (url.indexOf('https://') !== 0 || url.length >= 2000) return { ok: false, error: 'That drawing did not come back as a secure link.' };
    var expected = new RegExp('^projects/' + section.projectId + '/' + section.id + '/ref_[a-z0-9]{6,20}\\.jpg$');
    if (!expected.test(path)) return { ok: false, error: 'That drawing path is not valid.' };
    if (hasMoney(caption)) return { ok: false, error: 'The caption has a price in it.' };
    if (list.some(function (p) { return p && p.path === path; })) return { ok: true, duplicate: true, section: section };
    var next = {};
    Object.keys(section).forEach(function (k) { next[k] = section[k]; });
    next.referenceImages = list.concat([{ url: url, path: path, caption: caption }]);
    return { ok: true, section: next };
  }

  var CHECK_KINDS = { remove: 1, plant: 1, mulch: 1, other: 1 };

  function checklistItem(raw) {
    raw = raw || {};
    var kind = String(raw.kind || '');
    if (!CHECK_KINDS[kind]) return { ok: false, error: 'Checklist type must be remove, plant, mulch, or other.' };
    var text = cleanText(raw.text, 200);
    var textEs = cleanText(raw.textEs, 200);
    if (!textOk(text, 1, 200)) return { ok: false, error: 'Each checklist line needs text, with no price.' };
    if (textEs && !textOk(textEs, 1, 200)) return { ok: false, error: 'Spanish checklist text has a price in it.' };
    var qty = raw.qty == null || raw.qty === '' ? null : Number(raw.qty);
    if (qty != null && (!isFinite(qty) || qty < 0 || qty > 10000)) return { ok: false, error: 'Quantity must be a number.' };
    var size = cleanText(raw.size, 40);
    var plant = cleanText(raw.plant, 80);
    if (hasMoney(size) || hasMoney(plant)) return { ok: false, error: 'Checklist size or plant has a price in it.' };
    var id = cleanText(raw.id, 40);
    if (!id) id = newId('ck_').replace(/[^a-z0-9]/g, '').slice(0, 16);
    return {
      ok: true,
      item: {
        id: id,
        kind: kind,
        text: text,
        textEs: textEs,
        qty: qty == null ? null : Math.round(qty * 100) / 100,
        size: size,
        plant: plant,
        done: raw.done === true,
        doneBy: cleanText(raw.doneBy, 80),
        doneAt: cleanText(raw.doneAt, 40)
      }
    };
  }

  function normalizeChecklist(list) {
    var items = [];
    var errors = [];
    (list || []).forEach(function (raw) {
      if (errors.length) return;
      if (items.length >= 25) { errors.push('25 checklist lines is the limit.'); return; }
      var built = checklistItem(raw);
      if (!built.ok) errors.push(built.error);
      else items.push(built.item);
    });
    return { ok: errors.length === 0, items: items, errors: errors };
  }

  function copySection(section) {
    var next = {};
    Object.keys(section || {}).forEach(function (k) { next[k] = section[k]; });
    return next;
  }

  function toggleChecklistItem(section, itemId, done, by, at) {
    if (!section) return section;
    var next = copySection(section);
    next.checklist = (section.checklist || []).map(function (item) {
      if (!item || item.id !== itemId) return item;
      var row = {};
      Object.keys(item).forEach(function (k) { row[k] = item[k]; });
      row.done = !!done;
      row.doneBy = done ? cleanText(by, 80) : '';
      row.doneAt = done ? cleanText(at, 40) : '';
      return row;
    });
    return next;
  }

  function openChecklistCount(section) {
    var n = 0;
    (section && section.checklist || []).forEach(function (item) { if (item && !item.done) n++; });
    return n;
  }

  function loadLines(sections) {
    var map = {};
    (sections || []).forEach(function (s) {
      if (!s || s.status === 'complete') return;
      (s.checklist || []).forEach(function (item) {
        if (!item || (item.kind !== 'plant' && item.kind !== 'mulch')) return;
        var name = item.plant || item.text || '';
        if (!name) return;
        var size = item.size || '';
        var key = name + '|' + size;
        if (!map[key]) map[key] = { key: key, kind: item.kind, name: name, nameEs: item.textEs || '', size: size, qty: 0 };
        var q = item.qty == null || item.qty === '' ? 1 : Number(item.qty);
        if (!isFinite(q) || q < 0) q = 1;
        map[key].qty = Math.round((map[key].qty + q) * 100) / 100;
        if (!map[key].nameEs && item.textEs) map[key].nameEs = item.textEs;
      });
    });
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) {
      return String(a.name).localeCompare(String(b.name)) || String(a.size).localeCompare(String(b.size));
    });
  }

  function nextOpenSection(sections, currentId) {
    var list = (sections || []).slice().sort(function (a, b) {
      var ds = (a.stopSort || 0) - (b.stopSort || 0);
      if (ds) return ds;
      var so = (a.sort || 0) - (b.sort || 0);
      if (so) return so;
      return String(a.id || '').localeCompare(String(b.id || ''));
    });
    var idx = -1;
    list.forEach(function (s, i) { if (s && s.id === currentId) idx = i; });
    var i;
    for (i = idx + 1; i < list.length; i++) if (list[i] && list[i].status !== 'complete') return list[i];
    for (i = 0; i < idx; i++) if (list[i] && list[i].status !== 'complete') return list[i];
    return null;
  }

  function issuePath(projectId, sectionId) {
    var alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
    var body = '';
    while (body.length < 8) body += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
    return 'projects/' + projectId + '/' + sectionId + '/issue_' + body + '.jpg';
  }

  function houseBit(label) {
    var m = /^\s*(\d+)/.exec(String(label || ''));
    return m ? m[1] : cleanText(label, 40);
  }

  function doneSummary(section, done, total) {
    var house = houseBit(section && section.stopLabel);
    var area = cleanText(section && section.name, 40);
    return (house ? house + ' ' : '') + (area ? area + ' ' : '') + 'done, ' + done + ' of ' + total;
  }

  function removeReference(section, path) {
    if (!section) return section;
    var next = {};
    Object.keys(section).forEach(function (k) { next[k] = section[k]; });
    next.referenceImages = (section.referenceImages || []).filter(function (img) { return img && img.path !== path; });
    return next;
  }

  function completeSection(section, by, at) {
    if (!canComplete(section)) return { ok: false, error: 'Add a before photo and an after photo first.' };
    var who = cleanText(by, 80);
    if (!who || hasMoney(who)) return { ok: false, error: 'Add your name, with no prices in it.' };
    var when = cleanText(at, 40);
    if (when.length < 10) return { ok: false, error: 'Missing the completion time.' };
    var next = {};
    Object.keys(section).forEach(function (k) { next[k] = section[k]; });
    next.status = 'complete';
    next.completedAt = when;
    next.completedBy = who;
    return { ok: true, section: next };
  }

  function reopenSection(section) {
    var next = {};
    Object.keys(section || {}).forEach(function (k) { next[k] = section[k]; });
    next.status = 'open';
    next.completedAt = '';
    next.completedBy = '';
    return next;
  }

  function groupStops(sections) {
    var order = [];
    var map = {};
    (sections || []).slice().sort(function (a, b) {
      var ds = (a.stopSort || 0) - (b.stopSort || 0);
      if (ds) return ds;
      return (a.sort || 0) - (b.sort || 0);
    }).forEach(function (s) {
      var key = s.stopKey || 'main';
      if (!map[key]) {
        map[key] = {
          key: key,
          label: s.stopLabel || '',
          description: s.stopDescription || '',
          descriptionEs: s.stopDescriptionEs || '',
          stopSort: s.stopSort || 0,
          sections: []
        };
        order.push(map[key]);
      }
      map[key].sections.push(s);
    });
    return order;
  }

  function sectionsFor(projectId, sections) {
    return (sections || []).filter(function (s) { return s && s.projectId === projectId; });
  }

  function round2(n) {
    return Math.round(Number(n) * 100) / 100;
  }

  function numOrNull(value) {
    if (value == null || value === '') return null;
    var n = Number(value);
    if (!isFinite(n)) return null;
    return round2(n);
  }

  function readPrivate(doc) {
    doc = doc || {};
    return {
      contractAmount: numOrNull(doc.contractAmount),
      materialsCost: numOrNull(doc.materialsCost),
      otherCost: numOrNull(doc.otherCost),
      laborCost: numOrNull(doc.laborCost),
      laborCovered: doc.laborCovered === true,
      notes: String(doc.notes || ''),
      updatedAt: doc.updatedAt || '',
      updatedBy: doc.updatedBy || ''
    };
  }

  // Labor on a normal service day is already paid, so it does not reduce profit.
  function laborCounted(p) {
    if (!p || p.laborCovered) return 0;
    return p.laborCost == null ? 0 : p.laborCost;
  }

  function financeOf(doc) {
    var p = readPrivate(doc);
    var costs = round2((p.materialsCost || 0) + (p.otherCost || 0) + laborCounted(p));
    var profit = p.contractAmount == null ? null : round2(p.contractAmount - costs);
    var margin = profit == null || !p.contractAmount ? null : profit / p.contractAmount;
    return {
      contractAmount: p.contractAmount,
      materialsCost: p.materialsCost,
      otherCost: p.otherCost,
      laborCost: p.laborCost,
      laborCovered: p.laborCovered,
      laborCounted: laborCounted(p),
      costs: costs,
      profit: profit,
      margin: margin,
      notes: p.notes
    };
  }

  function weekBounds(iso) {
    var parts = String(iso || '').split('-');
    if (parts.length !== 3) return { start: '', end: '' };
    var d = new Date(+parts[0], +parts[1] - 1, +parts[2]);
    if (isNaN(d.getTime())) return { start: '', end: '' };
    var day = d.getDay();
    var mondayOffset = day === 0 ? -6 : 1 - day;
    var start = new Date(d.getFullYear(), d.getMonth(), d.getDate() + mondayOffset);
    var end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    function isoOf(dt) {
      var m = dt.getMonth() + 1;
      var dayNum = dt.getDate();
      return dt.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (dayNum < 10 ? '0' : '') + dayNum;
    }
    return { start: isoOf(start), end: isoOf(end) };
  }

  function summarizeProjects(items, week) {
    var contract = 0;
    var costs = 0;
    var profit = 0;
    var anyContract = false;
    var active = 0;
    var sectionsDone = 0;
    var sectionsTotal = 0;
    var dueThisWeek = 0;
    (items || []).forEach(function (item) {
      var fin = financeOf(item && item.private);
      var prog = (item && item.progress) || { done: 0, total: 0, complete: false };
      if (!prog.complete) active++;
      sectionsDone += prog.done || 0;
      sectionsTotal += prog.total || 0;
      var date = item && item.date;
      if (week && date && date >= week.start && date <= week.end) dueThisWeek++;
      if (fin.contractAmount != null) {
        anyContract = true;
        contract += fin.contractAmount;
        profit += fin.profit;
        costs += fin.costs;
      }
    });
    contract = round2(contract);
    costs = round2(costs);
    profit = round2(profit);
    return {
      contract: anyContract ? contract : null,
      costs: anyContract ? costs : null,
      profit: anyContract ? profit : null,
      margin: anyContract && contract > 0 ? profit / contract : null,
      active: active,
      sectionsDone: sectionsDone,
      sectionsTotal: sectionsTotal,
      dueThisWeek: dueThisWeek
    };
  }

  function stripCrewUnsafe(project) {
    if (!project) return project;
    var copy = {};
    Object.keys(project).forEach(function (k) { copy[k] = project[k]; });
    ['contractAmount', 'materialsCost', 'otherCost', 'laborCost', 'laborCovered', 'notes', 'price', 'amount', 'rate', 'monthlyRate', 'invoice', 'estimate', 'invoiceNumber', 'privateNotes'].forEach(function (k) {
      delete copy[k];
    });
    return copy;
  }

  function moneyInCrewFields(project, sections) {
    var hits = [];
    function scan(label, value) {
      if (hasMoney(value)) hits.push(label);
    }
    if (project) {
      scan('name', project.name);
      scan('spanish name', project.nameEs);
      scan('description', project.description);
      scan('spanish description', project.descriptionEs);
      scan('propertyName', project.propertyName);
      scan('addressLabel', project.addressLabel);
    }
    (sections || []).forEach(function (s, i) {
      scan('section ' + (i + 1), s && s.name);
      scan('section ' + (i + 1) + ' spanish name', s && s.nameEs);
      scan('section ' + (i + 1) + ' notes', s && s.description);
      scan('section ' + (i + 1) + ' spanish notes', s && s.descriptionEs);
      scan('stop ' + (i + 1), s && s.stopLabel);
      scan('stop ' + (i + 1) + ' notes', s && s.stopDescription);
      scan('stop ' + (i + 1) + ' spanish notes', s && s.stopDescriptionEs);
      scan('completed by', s && s.completedBy);
    });
    return hits;
  }

  function safeClientText(value, max) {
    var s = cleanText(value, max || 2000);
    if (!s || hasMoney(s)) return '';
    return s;
  }

  function reportPhoto(photo) {
    if (!photo || !photo.url || hasMoney(photo.url)) return null;
    return {
      url: String(photo.url),
      takenAt: cleanText(photo.takenAt || photo.at, 40)
    };
  }

  function reportSection(section) {
    if (!isSectionDone(section)) return null;
    var checks = [];
    (section.checklist || []).forEach(function (item) {
      if (!item || item.done !== true) return;
      var text = safeClientText(item.text, 200);
      if (!text) return;
      var qty = item.qty == null || item.qty === '' ? null : Number(item.qty);
      if (qty != null && (!isFinite(qty) || qty < 0)) qty = null;
      checks.push({
        kind: item.kind || 'other',
        text: text,
        size: safeClientText(item.size, 40),
        qty: qty
      });
    });
    var completedOn = '';
    if (section.completedAt) {
      var d = new Date(section.completedAt);
      if (!isNaN(d.getTime())) {
        completedOn = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
      }
    }
    return {
      id: section.id,
      stopKey: section.stopKey || '',
      home: safeClientText(section.stopLabel, 300),
      name: safeClientText(section.name, 120) || 'Section',
      work: safeClientText(section.description, 2000) || safeClientText(section.stopDescription, 2000),
      checks: checks,
      before: (section.beforePhotos || []).map(reportPhoto).filter(Boolean),
      after: (section.afterPhotos || []).map(reportPhoto).filter(Boolean),
      completedOn: completedOn
    };
  }

  function completionReport(project, sections, options) {
    options = options || {};
    if (!project) return { ok: false, error: 'That project is missing.' };
    var notes = cleanText(options.clientNotes, 2000);
    if (notes && hasMoney(notes)) return { ok: false, error: 'Notes to the client cannot include a price.' };
    var mine = (sections || []).filter(function (s) { return s && s.projectId === project.id; });
    mine.sort(function (a, b) {
      var ds = (a.stopSort || 0) - (b.stopSort || 0);
      if (ds) return ds;
      return (a.sort || 0) - (b.sort || 0);
    });
    var pool = mine;
    if (options.sectionId) pool = mine.filter(function (s) { return s.id === options.sectionId; });
    else if (options.stopKey) pool = mine.filter(function (s) { return (s.stopKey || '') === options.stopKey; });
    var rows = pool.map(reportSection).filter(Boolean);
    if (!rows.length) return { ok: false, error: 'Finish that work before sending a report.' };
    var dates = [];
    rows.forEach(function (row) {
      if (row.completedOn && dates.indexOf(row.completedOn) < 0) dates.push(row.completedOn);
    });
    var address = safeClientText(project.addressLabel, 300);
    if (options.sectionId || options.stopKey) address = rows[0].home || address;
    return {
      ok: true,
      report: {
        company: 'Diamond Landscapes',
        email: 'contact@yourdiamondlawn.com',
        phone: '(561) 341-9315',
        web: 'yourdiamondlawn.com',
        client: safeClientText(project.propertyName, 200) || safeClientText(project.name, 120),
        address: address,
        title: safeClientText(project.name, 120),
        dates: dates,
        summary: 'Sections done ' + rows.length + ' of ' + pool.length,
        notes: notes,
        sections: rows,
        signoff: 'Completed by Diamond Landscapes'
      }
    };
  }

  var api = {
    TEAM: TEAM,
    MAX_PHOTOS: MAX_PHOTOS,
    MAX_STOPS: MAX_STOPS,
    hasMoney: hasMoney,
    cleanText: cleanText,
    textOk: textOk,
    newId: newId,
    validDate: validDate,
    normAddr: normAddr,
    matchAddress: matchAddress,
    parseStopList: parseStopList,
    parseAmount: parseAmount,
    photoPath: photoPath,
    referencePath: referencePath,
    issuePath: issuePath,
    checklistItem: checklistItem,
    normalizeChecklist: normalizeChecklist,
    toggleChecklistItem: toggleChecklistItem,
    openChecklistCount: openChecklistCount,
    loadLines: loadLines,
    nextOpenSection: nextOpenSection,
    doneSummary: doneSummary,
    completionReport: completionReport,
    addReference: addReference,
    removeReference: removeReference,
    plan: plan,
    isSectionDone: isSectionDone,
    progress: progress,
    canComplete: canComplete,
    appendPhoto: appendPhoto,
    completeSection: completeSection,
    reopenSection: reopenSection,
    groupStops: groupStops,
    sectionsFor: sectionsFor,
    stripCrewUnsafe: stripCrewUnsafe,
    moneyInCrewFields: moneyInCrewFields,
    readPrivate: readPrivate,
    financeOf: financeOf,
    weekBounds: weekBounds,
    summarizeProjects: summarizeProjects
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Projects = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
