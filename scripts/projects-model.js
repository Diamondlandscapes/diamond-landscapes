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

  function blankSection(projectId, spec) {
    return {
      id: spec.id || newId('sec_'),
      projectId: projectId,
      stopKey: spec.stopKey,
      stopLabel: spec.stopLabel,
      stopDescription: spec.stopDescription || '',
      name: spec.name,
      description: spec.description || '',
      sort: spec.sort,
      stopSort: spec.stopSort,
      status: 'open',
      beforePhotos: [],
      afterPhotos: [],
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
    var notes = String(input.privateNotes == null ? '' : input.privateNotes).replace(/\s+/g, ' ').trim().slice(0, 2000);

    var now = input.now || new Date().toISOString();
    var projectId = input.id || newId('prj_');
    var sections = [];

    if (mode === 'stops') {
      var parsed = input.parsedStops || parseStopList(input.paste || '');
      if (!parsed.stops.length) errors.push({ field: 'paste', message: 'Paste at least one address. One home per line.' });
      parsed.errors.forEach(function (e) { errors.push({ field: 'paste', message: e.message }); });
      var sectionName = cleanText(input.sectionName, 120) || 'Front yard';
      if (!textOk(sectionName, 1, 120)) errors.push({ field: 'sectionName', message: 'The section name has a price in it.' });
      if (!errors.length) {
        parsed.stops.forEach(function (stop, i) {
          if (i >= MAX_STOPS) return;
          var matched = matchAddress(input.addresses || [], stop.address);
          sections.push(blankSection(projectId, {
            stopKey: 'home-' + (i + 1),
            stopLabel: stop.address,
            stopDescription: stop.description,
            name: sectionName,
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
        var secDesc = cleanText(sec && sec.description, 2000);
        if (!textOk(secName, 1, 120)) errors.push({ field: 'sections', message: 'Section ' + (i + 1) + ' needs a name, with no prices.' });
        else if (!textOk(secDesc, 0, 2000)) errors.push({ field: 'sections', message: 'Section ' + (i + 1) + ' has a price in the notes.' });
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
            description: cleanText(sec.description, 2000),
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
      propertyId: propertyId,
      propertyName: propertyName,
      addressLabel: addressLabel,
      unitId: mode === 'single' ? unitId : '',
      date: date,
      description: description,
      assignedTo: TEAM,
      kind: mode,
      createdAt: input.createdAt || now,
      updatedAt: now,
      createdBy: createdBy
    };
    var privateDoc = {
      id: projectId,
      contractAmount: amount.amount,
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
    next[field] = list.concat([{
      url: String(photo.url),
      path: String(photo.path),
      at: cleanText(photo.at, 40),
      by: cleanText(photo.by, 80) || 'Crew'
    }]);
    return { ok: true, section: next };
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

  function stripCrewUnsafe(project) {
    if (!project) return project;
    var copy = {};
    Object.keys(project).forEach(function (k) { copy[k] = project[k]; });
    ['contractAmount', 'notes', 'price', 'amount', 'rate', 'monthlyRate', 'invoice', 'estimate', 'invoiceNumber', 'privateNotes'].forEach(function (k) {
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
      scan('description', project.description);
      scan('propertyName', project.propertyName);
      scan('addressLabel', project.addressLabel);
    }
    (sections || []).forEach(function (s, i) {
      scan('section ' + (i + 1), s && s.name);
      scan('section ' + (i + 1) + ' notes', s && s.description);
      scan('stop ' + (i + 1), s && s.stopLabel);
      scan('stop ' + (i + 1) + ' notes', s && s.stopDescription);
      scan('completed by', s && s.completedBy);
    });
    return hits;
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
    moneyInCrewFields: moneyInCrewFields
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Projects = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
