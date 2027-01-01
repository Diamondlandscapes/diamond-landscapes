/* Diamond Landscapes — photos-ui
   Classic script, shared globals, no build step. Loaded from index.html. */
// ─── PHOTO STORAGE (separate from main state to avoid quota issues) ──────────

function getWOPhoto(wo) {
  if (!wo) return null;
  // 1. Firebase Storage URL on the record is canonical — fastest for all devices
  if (wo.completedPhoto && wo.completedPhoto.startsWith('https://') &&
      !wo.completedPhoto.startsWith('[')) {
    return wo.completedPhoto;
  }
  // In-memory photo (just picked, or waiting on the retry queue)
  if (wo.completedPhoto && wo.completedPhoto.startsWith('data:') && wo.completedPhoto.length > 100) {
    return wo.completedPhoto;
  }
  // 2. Local cache (same device, while upload is in progress)
  try {
    var photos = JSON.parse(localStorage.getItem('dlphotos') || '{}');
    var lp = photos[wo.id];
    if (lp && lp.length > 100) return lp;
  } catch(e) {}
  try {
    var local = localStorage.getItem('dlphoto_' + wo.id);
    if (local && local.length > 100) return local;
  } catch(e) {}
  return null;
}


function dataUrlLooksHeic(dataUrl) {
  if (!dataUrl || dataUrl.indexOf('data:') !== 0) return false;
  if (/^data:image\/hei[cf]/i.test(dataUrl)) return true;
  try {
    var b64 = (dataUrl.split(',')[1] || '').slice(0, 80);
    var head = atob(b64);
    return head.indexOf('ftypheic') !== -1 || head.indexOf('ftypheix') !== -1 ||
      head.indexOf('ftypheis') !== -1 || head.indexOf('ftyphevc') !== -1 ||
      head.indexOf('ftypmif1') !== -1;
  } catch (e) { return false; }
}

// iOS often refuses a HEIC data URL on <img>, but will decode the same bytes
// from a blob URL and let canvas export a JPEG. Used only after the normal
// decode fails, so a JPEG library photo is unchanged.
function heicDataUrlToJpegViaCanvas(dataUrl, callback) {
  try {
    var comma = dataUrl.indexOf(',');
    if (comma < 0) { callback(null); return; }
    var mime = ((dataUrl.slice(0, comma).match(/^data:([^;,]+)/) || [])[1]) || 'image/heic';
    var binary = atob(dataUrl.slice(comma + 1));
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    if (bytes.length > 2 && bytes[0] === 0xFF && bytes[1] === 0xD8) mime = 'image/jpeg';
    else if (bytes.length > 4 && bytes[0] === 0x89 && bytes[1] === 0x50) mime = 'image/png';
    var blob = new Blob([bytes], { type: mime });
    var objectUrl = URL.createObjectURL(blob);
    var img = new Image();
    img.onload = function() {
      URL.revokeObjectURL(objectUrl);
      if (!img.width || !img.height) { callback(null); return; }
      try {
        var canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        var ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        var sample = ctx.getImageData(
          Math.floor(canvas.width * 0.3), Math.floor(canvas.height * 0.3),
          Math.min(10, canvas.width), Math.min(10, canvas.height)
        );
        var allWhite = true;
        for (var s = 0; s < sample.data.length; s += 4) {
          if (sample.data[s] < 250 || sample.data[s+1] < 250 || sample.data[s+2] < 250) {
            allWhite = false; break;
          }
        }
        if (allWhite) { callback(null); return; }
        callback(canvas.toDataURL('image/jpeg', 0.92));
      } catch (e) { callback(null); }
    };
    img.onerror = function() {
      URL.revokeObjectURL(objectUrl);
      callback(null);
    };
    img.src = objectUrl;
  } catch (e) { callback(null); }
}

function crewPhotoText(en, es) {
  if (typeof crewPhotoMsg === 'function') return crewPhotoMsg(en, es);
  if (typeof LangDisplay !== 'undefined' && LangDisplay.uiMsg) return LangDisplay.uiMsg(en, es);
  return String(en || es || '');
}

function compressPhoto(dataUrl, maxSize, quality, callback, _heicTried) {
  var img = new Image();
  var settled = false;
  var timer = setTimeout(function() {
    giveUp('timed out');
  }, 12000);
  function finish(result) {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    callback(result);
  }
  // A library HEIC that <img> cannot decode directly is drawn to a canvas
  // from a blob URL and saved as JPEG, then scaled like any other photo.
  function giveUp(reason) {
    if (settled) return;
    if (!_heicTried && dataUrlLooksHeic(dataUrl)) {
      settled = true;
      clearTimeout(timer);
      heicDataUrlToJpegViaCanvas(dataUrl, function(jpeg) {
        if (jpeg && jpeg.indexOf('data:image/jpeg') === 0) {
          compressPhoto(jpeg, maxSize, quality, callback, true);
        } else {
          console.warn('compressPhoto: HEIC canvas conversion failed (' + reason + ')');
          callback(dataUrl);
        }
      });
      return;
    }
    console.warn('compressPhoto: ' + reason + ', using uncompressed input instead');
    finish(dataUrl);
  }
  // Allow cross-origin for HEIC and other formats
  img.onload = function() {
    var canvas = document.createElement('canvas');
    var w = img.width;
    var h = img.height;
    if (w === 0 || h === 0) { giveUp('zero size'); return; }
    // Scale down if larger than maxSize
    if (w > maxSize || h > maxSize) {
      if (w > h) { h = Math.round(h * maxSize / w); w = maxSize; }
      else        { w = Math.round(w * maxSize / h); h = maxSize; }
    }
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext('2d');
    // White background for transparency handling
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    try {
      ctx.drawImage(img, 0, 0, w, h);

      // Validate this draw actually produced real pixel data — this exact
      // step (a second canvas decode of an already-processed image) is where
      // a blank-HEIC-decode can silently reoccur even after readFileAsDataUrl
      // already validated the input. If it's blank, don't save a corrupt
      // all-white JPEG — try the HEIC blob path, then the original input.
      var sample = ctx.getImageData(
        Math.floor(w * 0.3), Math.floor(h * 0.3),
        Math.min(10, w), Math.min(10, h)
      );
      var allWhite = true;
      for (var i = 0; i < sample.data.length; i += 4) {
        if (sample.data[i] < 250 || sample.data[i+1] < 250 || sample.data[i+2] < 250) {
          allWhite = false; break;
        }
      }
      if (allWhite) { giveUp('blank canvas'); return; }

      // Always output as JPEG regardless of input format (handles HEIC, PNG, WebP etc)
      finish(canvas.toDataURL('image/jpeg', quality));
    } catch(e) {
      giveUp('draw failed');
    }
  };
  img.onerror = function() { giveUp('image load failed'); };
  // Set src - browser handles HEIC natively on iOS Safari
  img.src = dataUrl;
}

// Handle file input including HEIC - converts any format to usable dataUrl
function readFileAsDataUrl(file, callback) {
  // First try: createObjectURL lets the browser decode HEIC/HEIF natively on iOS
  var objectUrl = URL.createObjectURL(file);
  var img = new Image();
  var settled = false;
  var timer = setTimeout(function() {
    if (settled) return;
    img.onerror();
  }, 12000);

  function settle(result) {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    URL.revokeObjectURL(objectUrl);
    callback(result);
  }

  img.onload = function() {
    // Guard against zero-dimension images (corrupt or unsupported format)
    if (!img.width || !img.height) {
      img.onerror();
      return;
    }
    try {
      // Scale while decoding. A full-size iPhone canvas can fail for lack of
      // memory, which used to look like the photo picker did nothing.
      var maxSide = 1600;
      var w = img.width;
      var h = img.height;
      if (w > maxSide || h > maxSide) {
        if (w > h) { h = Math.round(h * maxSide / w); w = maxSide; }
        else { w = Math.round(w * maxSide / h); h = maxSide; }
      }
      var canvas = document.createElement('canvas');
      canvas.width  = w;
      canvas.height = h;
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, w, h);

      // Validate canvas isn't all-white (happens with HEIC on some browsers)
      var sample = ctx.getImageData(
        Math.floor(canvas.width * 0.3), Math.floor(canvas.height * 0.3),
        Math.min(10, canvas.width), Math.min(10, canvas.height)
      );
      var allWhite = true;
      for (var i = 0; i < sample.data.length; i += 4) {
        if (sample.data[i] < 250 || sample.data[i+1] < 250 || sample.data[i+2] < 250) {
          allWhite = false; break;
        }
      }
      if (allWhite) {
        // Canvas is blank — HEIC decode failed silently, fall back to FileReader
        img.onerror();
        return;
      }

      settle(canvas.toDataURL('image/jpeg', 0.92));
    } catch(e) {
      // Canvas tainted or other draw error — fall back to FileReader
      img.onerror();
    }
  };

  img.onerror = function() {
    if (settled) return;
    // Fallback: read raw bytes via FileReader (works for standard formats
    // on Android and desktop; HEIC on Android will arrive as raw bytes
    // which compressPhoto can usually still handle via canvas)
    URL.revokeObjectURL(objectUrl);
    var reader = new FileReader();
    reader.onload = function(e) {
      if (!e.target.result || e.target.result.length < 100) {
        // File is genuinely unreadable — show a clear message
        toast(crewPhotoText('Could not read photo. Try taking a new photo.', 'No se pudo leer la foto. Tome una foto nueva.'));
        settle(null);
        return;
      }
      settle(e.target.result);
    };
    reader.onerror = function() {
      toast(crewPhotoText('Photo could not be read. Please try again.', 'No se pudo leer la foto. Intente de nuevo.'));
      settle(null);
    };
    reader.readAsDataURL(file);
  };

  img.src = objectUrl;
}


// ── Auto-translate completion notes to English ────────────────────────────────
function translateNotes(text, onDone) {
  if (!text || !text.trim()) { onDone(text); return; }
  var hasAccents = /[\u00e1\u00e9\u00ed\u00f3\u00fa\u00fc\u00f1\u00bf\u00a1]/i.test(text);
  var hasSpanish = /\b(los|las|del|que|con|para|pero|esta|este|como|una|uno|todo|fue|hay|por|sin|mas|muy|bien|el|la|se|le|al|es|en|su|un|de|lo|nuevo|nuevos|dos|tres|perfecto|espersores|roto|funciona|agua|sistema|trabaja|cabeza|tuberia)\b/i.test(text);
  if (!hasAccents && !hasSpanish) { onDone(text); return; }
  fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) + '&langpair=es|en')
    .then(function(r) { return r.json(); })
    .then(function(d) {
      var t = d && d.responseData && d.responseData.translatedText;
      if (t && d.responseStatus === 200 && t.toLowerCase() !== text.toLowerCase()) {
        onDone(t, text);
      } else {
        onDone(text);
      }
    })
    .catch(function() { onDone(text); });
}

// Translate English text to Spanish — used for parts list display
function translateToSpanish(text, onDone) {
  if (!text || !text.trim()) { onDone(text); return; }
  fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) + '&langpair=en|es')
    .then(function(r) { return r.json(); })
    .then(function(d) {
      var t = d && d.responseData && d.responseData.translatedText;
      if (t && d.responseStatus === 200) { onDone(t); }
      else { onDone(text); }
    })
    .catch(function() { onDone(text); });
}

function translateAllWONotes(community) {
  var wos = (state.workOrders||[]).filter(function(w) {
    return w.community === community && w.status === 'completed'
      && w.completedNotes && w.completedNotes.trim() && !w.completedNotesOriginal;
  });
  if (!wos.length) { toast('No untranslated notes found'); return; }
  toast('Translating ' + wos.length + ' note(s)...');
  var done = 0;
  wos.forEach(function(wo) {
    translateNotes(wo.completedNotes, function(translated, original) {
      done++;
      if (original) {
        wo.completedNotes = translated;
        wo.completedNotesOriginal = original;
        save();
        gsSave('workOrders', wo);
      }
      if (done === wos.length) toast('All notes translated \u2713 \u2014 re-open report to see');
    });
  });
}

function submitCrewWOComplete(woId, photoData, selectedParts) {
  selectedParts = selectedParts || [];
  var wo = (state.workOrders || []).find(function(w) { return w.id === woId; });
  if (!wo) return;

  if (state.role !== 'manager' && !photoData) {
    var needPhoto = crewPhotoText('Add a photo before completing this work order.', 'Agregue una foto antes de completar esta orden.');
    if (typeof showCrewWoError === 'function') showCrewWoError('Add a photo before completing this work order.', 'Agregue una foto antes de completar esta orden.');
    else toast(needPhoto);
    return;
  }

  var crew  = state.loggedInCrewId ? (state.crew||[]).find(function(c) { return c.id === state.loggedInCrewId; }) : null;
  var notes = document.getElementById('wo-complete-notes')?.value || '';

  // Validate parts stock
  var stockError = null;
  selectedParts.forEach(function(p) {
    var item=(state.inventory||[]).find(function(i){return i.id===p.itemId;});
    if(item && +p.qty > +item.qty) stockError='Not enough '+p.name+' in stock ('+item.qty+' available)';
  });
  if (stockError) { toast('⚠ ' + stockError); return; }

  function finishWOCompletion(compressedPhoto) {
    // 1. Cache locally
    wo.completedPhoto = compressedPhoto || '';
    if (compressedPhoto) {
      try {
        var photos=JSON.parse(localStorage.getItem('dlphotos')||'{}');
        photos[woId]=compressedPhoto; localStorage.setItem('dlphotos',JSON.stringify(photos));
      } catch(pe) { try{localStorage.setItem('dlphoto_'+woId,compressedPhoto);}catch(e2){} }
    }

    // 2. Mark completed
    wo.status='completed';
    wo.completedOn=new Date().toLocaleDateString('en-US');
    wo.completedBy=crew?crew.name:(state.role==='manager'?'Manager':'Crew');
    if (window.markAspenRequestCompleted) window.markAspenRequestCompleted(wo);
    wo.completedNotes=notes;
    wo.dateCompleted=new Date().toLocaleDateString('en-US');
    wo.partsUsed=selectedParts.map(function(p){
      var item=(state.inventory||[]).find(function(i){return i.id===p.itemId;});
      return {
        itemId:   p.itemId,
        name:     p.name,
        qty:      p.qty,
        unit:     p.unit,
        unitPrice: item ? (+(item.unitPrice)||0) : 0,
        totalCost: item ? ((+(item.unitPrice)||0) * p.qty) : 0
      };
    });

    // 3. Deduct inventory and log usage
    selectedParts.forEach(function(p) {
      var item=(state.inventory||[]).find(function(i){return i.id===p.itemId;});
      if(!item)return;
      item.qty=Math.max(0,(+item.qty)-p.qty);
      if(!item.usageHistory)item.usageHistory=[];
      item.usageHistory.push({
        woId:      wo.id,
        woNumber:  wo.woNumber||'',
        date:      new Date().toLocaleDateString('en-US'),
        crewName:  crew?crew.name:'Crew',
        qty:       p.qty,
        unitPrice: +(item.unitPrice)||0,
        totalCost: ((+(item.unitPrice)||0) * p.qty)
      });
      if(item.usageHistory.length>50)item.usageHistory=item.usageHistory.slice(-50);
      saveAndSync('inventory',item);
    });

    // 4. Save and close
    save();
    var cs=document.getElementById('crew-wo-complete-sheet'); if(cs)cs.remove();
    renderCrewWorkOrders();
    renderInventory();
    if(selectedParts.length){toast('✓ Completed — '+selectedParts.length+' part'+(selectedParts.length>1?'s':'')+' deducted');}
    else{toast('✓ Work order completed');}

    // 5. Write to Firestore
    gsSave('workOrders',Object.assign({},wo,{completedPhoto: compressedPhoto ? '[uploading]' : ''}));

    // 6. Translate notes
    if(notes&&notes.trim()){
      translateNotes(notes,function(translated,original){
        if(original){wo.completedNotes=translated;wo.completedNotesOriginal=original;save();gsSave('workOrders',wo);toast('Notes translated');}
      });
    }

    // 7. Upload photo to Firebase Storage — only if one was actually taken
    if (compressedPhoto) {
      var woFilename='WO_'+(wo.woNumber||wo.id.slice(-4))+'_'+(wo.ownerName||'').replace(/[^a-zA-Z0-9]/g,'_')+'_'+Date.now();
      var storagePath='photos/workOrders/'+woFilename+'.jpg';
      var gen = bumpWOPhotoGen(wo.id);
      uploadPhotoToStorage(compressedPhoto,storagePath,
        function(storageUrl){
          if (_woPhotoGen[wo.id] !== gen) return;
          wo.completedPhoto=storageUrl;
          try{var ph=JSON.parse(localStorage.getItem('dlphotos')||'{}');ph[wo.id]=storageUrl;localStorage.setItem('dlphotos',JSON.stringify(ph));}catch(e){}
          save(); gsSave('workOrders',wo);
          if (window.markAspenRequestPhoto) window.markAspenRequestPhoto(wo, storageUrl);
          toast('✓ Photo uploaded — visible on all devices');
        },
        function(err){
          console.warn('WO photo upload failed:',err);
          if (_woPhotoGen[wo.id] !== gen) return;
          gsSave('workOrders',wo);
          queuePendingPhoto({ kind:'wo', dataUrl:compressedPhoto, path:storagePath, recordId:wo.id, gen:gen });
          if (typeof showCrewWoError === 'function') {
            showCrewWoError('The completion photo did not upload. It is saved on this phone and will retry.', 'La foto de terminado no se subió. Quedó guardada en este teléfono y se reintentará.');
          }
        }
      );
    }
  }

  // Photo requirement is crew-only — a manager completing without one skips
  // the compression pipeline entirely rather than feeding it an empty value
  // (compressPhoto sets img.src on an <img>, and an empty src has
  // unreliable, browser-dependent load/error timing — better to just not
  // call it at all when there's nothing to compress).
  if (photoData) {
    compressPhoto(photoData, 1200, 0.90, finishWOCompletion);
  } else {
    finishWOCompletion('');
  }
}





function handleWOFileUpload(file, community) {
  var ext = file.name.split('.').pop().toLowerCase();
  function done(msg) {
    var st = document.getElementById('wo-file-status');
    var btn = document.getElementById('wo-import-btn');
    if (st)  { st.style.display='block'; st.style.color='var(--green)'; st.textContent=msg; }
    if (btn) { btn.disabled=false; btn.textContent='Import Work Orders'; }
  }
  function fail(msg) {
    var st = document.getElementById('wo-file-status');
    var btn = document.getElementById('wo-import-btn');
    if (st)  { st.style.display='block'; st.style.color='var(--red)'; st.textContent=msg; }
    if (btn) { btn.disabled=false; btn.textContent='Import Work Orders'; }
  }
  if (ext === 'pdf') {
    var reader = new FileReader();
    reader.onload = function(e) {
      var b64 = e.target.result.split(',')[1];
      parsePDFWorkOrders(b64, community, done, fail);
    };
    reader.readAsDataURL(file);
  } else if (ext === 'xlsx' || ext === 'xls') {
    var reader = new FileReader();
    reader.onload = function(e) {
      try {
        var wb = XLSX.read(new Uint8Array(e.target.result), {type:'array'});
        var ws = wb.Sheets[wb.SheetNames[0]];
        var ta = document.getElementById('wo-paste-area');
        if (ta) ta.value = XLSX.utils.sheet_to_csv(ws);
        done('✓ Excel loaded — click Import');
      } catch(err) { fail('⚠ Could not read Excel — try CSV'); }
    };
    reader.readAsArrayBuffer(file);
  } else if (ext === 'csv') {
    var reader = new FileReader();
    reader.onload = function(e) {
      var ta = document.getElementById('wo-paste-area');
      if (ta) ta.value = e.target.result;
      done('✓ CSV loaded — click Import');
    };
    reader.readAsText(file);
  }
}


function parsePDFWorkOrders(b64data, community, done, fail) {
  // These are scanned image PDFs - need to render to canvas first
  // Load pdf.js, render page to canvas, then use Tesseract OCR
  function loadScript(src, cb) {
    if (document.querySelector('script[src="'+src+'"]')) { cb(); return; }
    var s = document.createElement('script');
    s.src = src; s.onload = cb;
    s.onerror = function() { if(fail) fail('⚠ Could not load PDF library'); };
    document.head.appendChild(s);
  }

  var binary = atob(b64data);
  var bytes = new Uint8Array(binary.length);
  for (var i=0; i<binary.length; i++) bytes[i] = binary.charCodeAt(i);

  loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js', function() {
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    pdfjsLib.getDocument({data: bytes}).promise.then(function(pdf) {
      return pdf.getPage(1).then(function(page) {
        var scale = 2.0;
        var viewport = page.getViewport({scale: scale});
        var canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        var ctx = canvas.getContext('2d');
        return page.render({canvasContext: ctx, viewport: viewport}).promise.then(function() {
          // Try text extraction first (works for non-scanned PDFs)
          return page.getTextContent().then(function(tc) {
            if (tc.items.length > 5) {
              // Has text layer - extract directly
              var byY = {};
              tc.items.forEach(function(item) {
                var y = Math.round(item.transform[5] / 4) * 4;
                if (!byY[y]) byY[y] = [];
                byY[y].push({x: item.transform[4], text: item.str.trim()});
              });
              var ys = Object.keys(byY).map(Number).sort(function(a,b){return b-a;});
              var rows = [];
              ys.forEach(function(y) {
                var cols = byY[y].sort(function(a,b){return a.x-b.x;}).map(function(i){return i.text;}).filter(Boolean);
                if (cols.length > 1) rows.push(cols.join('	'));
              });
              var skip = ['date','work order','address','village','owner','request','assigned','type'];
              var data = rows.filter(function(r){
                var lo = r.toLowerCase().split('	')[0];
                return !skip.some(function(s){return lo.startsWith(s);}) && r.replace(/	/g,'').trim().length > 2;
              });
              if (data.length > 0) {
                var ta = document.getElementById('wo-paste-area');
                if (ta) ta.value = data.join('\n');
                if (done) done('✓ PDF extracted — ' + data.length + ' rows. Review and click Import');
                return;
              }
            }
            // Scanned PDF - use Tesseract OCR
            var imgData = canvas.toDataURL('image/png');
            var st = document.getElementById('wo-file-status');
            if (st) { st.style.display='block'; st.textContent='⏳ Running OCR on scanned PDF (may take 30s)...'; }
            loadScript('https://unpkg.com/tesseract.js@5/dist/tesseract.min.js', function() {
              Tesseract.recognize(imgData, 'eng', {
                tessedit_char_whitelist: '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz .,/-#:&()'
              }).then(function(result) {
                var text = result.data.text;
                // Parse OCR output into rows
                var rawLines = text.split('\n').map(function(l){return l.trim();}).filter(function(l){return l.length>3;});
                var ta = document.getElementById('wo-paste-area');
                if (ta) ta.value = rawLines.join('\n');
                if (done) done('✓ OCR complete — ' + rawLines.length + ' lines extracted. Please review and edit before importing');
              }).catch(function(err) {
                console.error('OCR error:', err);
                if (fail) fail('⚠ OCR failed — please export your spreadsheet as CSV and upload that instead');
              });
            });
          });
        });
      });
    }).catch(function(err) {
      console.error('PDF render error:', err);
      if (fail) fail('⚠ Could not read PDF — please export as CSV from Excel/Sheets and upload that');
    });
  });
}






function updateCrewBottomNav(activeTab) {
  var labels = {
    field: 'My Jobs',
    'crew-week': 'My Week',
    projects: 'Projects',
    'wo-crew': 'Orders',
    properties: 'Properties',
    attendance: 'Attendance',
    menu: 'Menu'
  };
  document.querySelectorAll('#crew-bottom-nav .cbn-btn').forEach(function(btn) {
    btn.classList.toggle('active', btn.dataset.tab === activeTab);
    var lab = btn.querySelector('.cbn-label');
    if (lab && labels[btn.dataset.tab]) lab.textContent = t(labels[btn.dataset.tab]);
  });
}

function showCrewBottomNav() {
  var nav = document.getElementById('crew-bottom-nav');
  if (nav) nav.classList.add('visible');
}

function hideCrewBottomNav() {
  var nav = document.getElementById('crew-bottom-nav');
  if (nav) nav.classList.remove('visible');
}


// ─── FLAG TRANSLATION ────────────────────────────────────────────────────────
let flagInSpanish = false;

function toggleFlagLang() {
  flagInSpanish = !flagInSpanish;
  var btn = document.getElementById('flag-lang-btn');
  var ta  = document.getElementById('flag-note');
  var st  = document.getElementById('flag-translate-status');
  if (flagInSpanish) {
    if (btn) { btn.textContent = '🇺🇸 Switch to English'; btn.style.color = 'var(--green)'; }
    if (ta)  ta.placeholder = 'Describa el problema en español...';
    if (st)  { st.style.display='block'; st.textContent = '✓ Escribe en español — se traducirá automáticamente al enviarse'; }
  } else {
    if (btn) { btn.textContent = '🇲🇽 Escribir en Español'; btn.style.color = 'var(--blue)'; }
    if (ta)  ta.placeholder = 'Describe the issue...';
    if (st)  st.style.display='none';
  }
}

function saveFlagWithTranslation() {
  var note = document.getElementById('flag-note').value.trim();
  if (!note) { toast('Add a description'); return; }

  if (flagInSpanish && note) {
    // translate Spanish → English before saving
    var st = document.getElementById('flag-translate-status');
    if (st) { st.style.display='block'; st.textContent='⏳ Translating...'; }
    var btn = document.querySelector('#flag-sheet .btn.btn-green');
    if (btn) { btn.disabled=true; btn.textContent='⏳ Submitting...'; }

    fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(note) + '&langpair=es|en')
    .then(function(r){ return r.json(); })
    .then(function(data){
      var translated = data.responseData && data.responseData.translatedText;
      if (translated && translated !== note) {
        document.getElementById('flag-note').value = translated;
      }
      flagInSpanish = false;
      saveFlag();
    })
    .catch(function(){
      // If translation fails, submit as-is
      flagInSpanish = false;
      saveFlag();
    });
  } else {
    saveFlag();
  }
}


function translateFlagNote(btn, text, idx) {
  var isSpanish = btn.dataset.translated === '1';
  if (isSpanish) {
    // Switch back to English
    btn.parentElement.querySelector('span').textContent = btn.dataset.original || text;
    btn.textContent = '🇲🇽 ES';
    btn.dataset.translated = '0';
    return;
  }
  btn.textContent = '⏳';
  btn.disabled = true;
  btn.dataset.original = text;
  fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) + '&langpair=en|es')
  .then(function(r){ return r.json(); })
  .then(function(data){
    var translated = data.responseData && data.responseData.translatedText;
    if (translated) {
      btn.parentElement.querySelector('span').textContent = translated;
      btn.textContent = '🇺🇸 EN';
      btn.dataset.translated = '1';
    } else {
      btn.textContent = '🇲🇽 ES';
    }
    btn.disabled = false;
  })
  .catch(function(){
    btn.textContent = '🇲🇽 ES';
    btn.disabled = false;
  });
}

function translateFlagPanelNote(originalText) {
  var btn = document.getElementById('flag-panel-translate-btn');
  var noteEl = document.getElementById('flag-panel-note-text');
  if (!btn || !noteEl) return;

  var isSpanish = btn.dataset.translated === '1';
  if (isSpanish) {
    noteEl.textContent = originalText;
    btn.textContent = '🇲🇽 Español';
    btn.dataset.translated = '0';
    return;
  }

  btn.textContent = '⏳';
  btn.disabled = true;
  fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(originalText) + '&langpair=en|es')
  .then(function(r){ return r.json(); })
  .then(function(data){
    var translated = data.responseData && data.responseData.translatedText;
    if (translated) {
      noteEl.textContent = translated;
      btn.textContent = '🇺🇸 English';
      btn.dataset.translated = '1';
    } else {
      btn.textContent = '🇲🇽 Español';
    }
    btn.disabled = false;
  })
  .catch(function(){
    btn.textContent = '🇲🇽 Español';
    btn.disabled = false;
  });
}

