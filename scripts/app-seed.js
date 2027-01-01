/* Diamond Landscapes — app-seed
   Classic script, shared globals, no build step. Loaded from index.html. */
// ─── SEED DATA ───────────────────────────────────────────────────────────
function seedData() {
  // No default data — records come from Firestore or from what a manager enters
  // Only initialize empty arrays if nothing exists at all
  if (!state.crew)       state.crew       = [];
  if (!state.properties) state.properties = [];
  if (!state.routes)     state.routes     = [];
  if (!state.inventory)  state.inventory  = [];
  if (!state.flags)      state.flags      = [];
  if (!state.equipment)  state.equipment  = [];
  if (!state.draftRoutes) state.draftRoutes = [];
}


// ─── INIT ─────────────────────────────────────────────────────────────────
load().then(function() {
  seedData();
  window._appStateLoaded = true;
  applyRole('manager');
  // Every cold load / reload stops at the splash. Manager view opens
  // after email + password, or after a remembered manager session is
  // restored. Crew still taps a name. In-session tab changes do not
  // come through here.
  var screen = document.getElementById('login-screen');
  if (screen) { screen.style.display = 'flex'; screen.style.opacity = '1'; }
  ls_showWho();
  if (window._dlFixtureName === 'calls') startCallsFixture();
  else if (window._dlFixtureName === 'jobcost') startJobCostFixture();
  else if (window._dlFixtureName === 'bills') startBillsFixture();
  else if (window._dlFixtureName === 'headsup') startHeadsUpFixture();
  else if (window._dlFixtureName === 'projects') startProjectsFixture();
  else if (window._dlFixtureName === 'health' && typeof startHealthFixture === 'function') startHealthFixture();
  else if (window._dlFixtureName === 'healthreport' && typeof startHealthReportFixture === 'function') startHealthReportFixture();
  else if (window._dlFixtureName === 'sprays' && typeof startSpraysFixture === 'function') startSpraysFixture();
  else if (window._dlFixtureName === 'finance') startFinanceFixture();
  else if (window._dlFixtureName === 'sales') startSalesFixture();
  else if (window._dlFixtureName === 'flags') startFlagsFixture();
  else if (window._dlFixtureName === 'notes') startNotesFixture();
  else if (window._dlFixtureName === 'lang' && typeof startLangFixture === 'function') startLangFixture();
  else if (window._dlFixtureName === 'yardphotos' && typeof startYardPhotosFixture === 'function') startYardPhotosFixture();
  else if (window._dlFixture) startLexingtonFixture();
});
// live data comes from Firestore listeners started in app-boot.js

function openCreateWO(community) {
  var existing=document.getElementById('wo-create-sheet');if(existing)existing.remove();
  var sheet=document.createElement('div');sheet.id='wo-create-sheet';sheet.className='overlay open';
  var crewOpts='<option value="">— Unassigned —</option><option value="__team__">&#x1F465; General Team</option>'
    +(state.crew||[]).map(function(c){return '<option value="'+c.id+'">'+c.name+'</option>';}).join('');
  var existingCommunities=[...new Set((state.workOrders||[]).map(function(w){return w.community;}).filter(Boolean))].sort();
  var inner=document.createElement('div');inner.className='sheet';inner.style.maxHeight='92vh';
  inner.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">'
    +'<div class="sheet-title" style="margin-bottom:0;">&#x2795; New Work Order</div>'
    +'<button id="woc-close" class="sheet-close">&#x2715;</button></div>'
    +'<div style="font-size:11px;font-weight:700;color:var(--text3);margin-bottom:4px;">COMMUNITY <span style="color:var(--red);">*</span></div>'
    +(community
      ? '<input id="woc-community" class="inp" value="'+community+'" readonly style="background:var(--bg4);color:var(--text2);"/>'
      : '<input id="woc-community" class="inp" list="woc-comm-list" placeholder="e.g. Coastal Bay"/><datalist id="woc-comm-list">'+existingCommunities.map(function(c){return '<option value="'+c+'">';}).join('')+'</datalist>')
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;margin-top:12px;">'
    +'<div><div style="font-size:11px;font-weight:700;color:var(--text3);margin-bottom:4px;">TYPE</div>'
    +'<select id="woc-type" class="inp" style="margin-bottom:0;"><option value="landscape">&#x1F33F; Landscaping</option><option value="irrigation">&#x1F4A7; Irrigation</option></select></div>'
    +'<div><div style="font-size:11px;font-weight:700;color:var(--text3);margin-bottom:4px;">WO # (optional)</div>'
    +'<input id="woc-num" class="inp" placeholder="e.g. 670227" style="margin-bottom:0;"/></div></div>'
    +'<div style="font-size:11px;font-weight:700;color:var(--text3);margin-bottom:4px;">OWNER NAME</div>'
    +'<input id="woc-owner" class="inp" placeholder="e.g. John Smith"/>'
    +'<div style="font-size:11px;font-weight:700;color:var(--text3);margin-bottom:4px;">ADDRESS</div>'
    +'<input id="woc-address" class="inp" placeholder="e.g. 7616A"/>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">'
    +'<div><div style="font-size:11px;font-weight:700;color:var(--text3);margin-bottom:4px;">VILLAGE</div>'
    +'<input id="woc-village" class="inp" placeholder="e.g. 10" style="margin-bottom:0;"/></div>'
    +'<div><div style="font-size:11px;font-weight:700;color:var(--text3);margin-bottom:4px;">REQUEST TYPE</div>'
    +'<input id="woc-reqtype" class="inp" placeholder="e.g. Sprinkler" style="margin-bottom:0;"/></div></div>'
    +'<div style="font-size:11px;font-weight:700;color:var(--text3);margin-bottom:4px;">DETAILS</div>'
    +'<textarea id="woc-details" class="inp" rows="3" placeholder="Describe the issue..." style="resize:vertical;font-family:inherit;"></textarea>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">'
    +'<div><div style="font-size:11px;font-weight:700;color:var(--text3);margin-bottom:4px;">DATE SUBMITTED</div>'
    +'<input id="woc-date" type="date" class="inp" style="margin-bottom:0;" value="'+new Date().toISOString().slice(0,10)+'"/></div>'
    +'<div><div style="font-size:11px;font-weight:700;color:var(--text3);margin-bottom:4px;">DUE DATE (opt)</div>'
    +'<input id="woc-due" type="date" class="inp" style="margin-bottom:0;"/></div></div>'
    +'<div style="font-size:11px;font-weight:700;color:var(--text3);margin-bottom:4px;">ASSIGN TO</div>'
    +'<select id="woc-crew" class="inp">'+crewOpts+'</select>'
    +'<div style="font-size:11px;font-weight:700;color:var(--text3);margin-bottom:4px;">STATUS</div>'
    +'<select id="woc-status" class="inp"><option value="open">Open</option><option value="in_progress">In Progress</option><option value="completed">Completed</option></select>'
    +(typeof woRefCreateDraftHtml==='function'?woRefCreateDraftHtml():'')
    +'<div style="font-size:11px;font-weight:700;color:var(--text3);margin-bottom:4px;">COMPLETION PHOTO (optional)</div>'
    +'<label id="woc-photo-zone" style="display:flex;align-items:center;gap:10px;background:var(--bg3);border:1px dashed var(--border2);border-radius:10px;padding:10px 14px;cursor:pointer;margin-bottom:12px;">'
    +'<span style="font-size:18px;">📷</span><span id="woc-photo-label" style="font-size:13px;color:var(--text3);">Tap to add a photo</span>'
    +'<input type="file" id="woc-photo" accept="image/*" style="display:none;"/>'
    +'</label>'
    +'<img id="woc-photo-preview" alt="" style="display:none;width:100%;border-radius:10px;margin-bottom:12px;max-height:140px;object-fit:cover;"/>'
    +'<div style="display:flex;gap:8px;margin-top:4px;">'
    +'<button id="woc-save" class="btn btn-green" style="flex:1;">&#x2713; Create Work Order</button>'
    +'<button id="woc-cancel" class="btn btn-outline">Cancel</button></div>';
  sheet.appendChild(inner);document.body.appendChild(sheet);
  var createPhoto = '';
  var createRefDraft = (typeof bindCreateWORefPhotos==='function') ? bindCreateWORefPhotos({photos:[]}) : {photos:[]};
  document.getElementById('woc-close').onclick=function(){sheet.remove();};
  document.getElementById('woc-cancel').onclick=function(){sheet.remove();};
  var wocPhoto = document.getElementById('woc-photo');
  if (wocPhoto) wocPhoto.onchange = function() {
    var file = this.files && this.files[0];
    if (!file) return;
    readFileAsDataUrl(file, function(dataUrl) {
      if (!dataUrl) { toast('Could not read photo'); return; }
      compressPhoto(dataUrl, 1200, 0.90, function(compressed) {
        createPhoto = compressed;
        var preview = document.getElementById('woc-photo-preview');
        var label = document.getElementById('woc-photo-label');
        if (preview) { preview.src = compressed; preview.style.display = 'block'; }
        if (label) label.textContent = 'Photo added';
      });
    });
  };
  document.getElementById('woc-save').onclick=function(){
    var finalCommunity=document.getElementById('woc-community').value.trim();
    if(!finalCommunity){toast('Community is required');return;}
    if (typeof LangDisplay !== 'undefined' && LangDisplay.isResidentialCommunity(finalCommunity)) {
      toast('Residential work orders are not used. Add a route stop on the property instead.');
      return;
    }
    var owner=document.getElementById('woc-owner').value.trim();
    if(!owner){toast('Owner name is required');return;}
    var dv=document.getElementById('woc-date').value;
    var ds=dv?new Date(dv).toLocaleDateString():new Date().toLocaleDateString('en-US');
    var wo={id:'wo_'+Date.now()+'_'+Math.random().toString(36).slice(2,7),
      type:document.getElementById('woc-type').value,community:finalCommunity,date:ds,
      dateReceived:new Date().toLocaleDateString('en-US'),dateCompleted:'',
      woNumber:document.getElementById('woc-num').value.trim(),
      address:document.getElementById('woc-address').value.trim(),
      village:document.getElementById('woc-village').value.trim(),
      ownerName:owner,requestType:document.getElementById('woc-reqtype').value.trim(),
      details:document.getElementById('woc-details').value.trim(),
      assignedTo:document.getElementById('woc-crew').value,
      status:document.getElementById('woc-status').value,
      dueDate:document.getElementById('woc-due').value,
      completedOn:'',completedPhoto:'',completedBy:'',createdAt:new Date().toLocaleDateString('en-US'),
      referencePhotos:[]};
    state.workOrders=state.workOrders||[];state.workOrders.push(wo);
    if (createPhoto) commitWOPhoto(wo, createPhoto);
    else saveAndSync('workOrders', wo);
    if (typeof attachCreateWORefPhotos==='function') attachCreateWORefPhotos(wo, createRefDraft.photos);
    sheet.remove();renderWorkOrders();
    var panel=document.getElementById('wo-community-panel');if(panel){panel.remove();openCommunityWO(finalCommunity);}
    toast('Work order created \u2713');
  };
}

function openArchiveWOs(community) {
  var existing=document.getElementById('wo-archive-sheet');if(existing)existing.remove();
  var sheet=document.createElement('div');sheet.id='wo-archive-sheet';sheet.className='overlay open';
  var completedWOs=(state.workOrders||[]).filter(function(w){return w.community===community&&w.status==='completed';});
  var presets=[{label:'Older than 7 days',days:7},{label:'Older than 30 days',days:30},{label:'Older than 60 days',days:60},{label:'Older than 90 days',days:90}];
  function countEl(days){var cutoff=new Date(Date.now()-days*864e5);cutoff.setHours(23,59,59,999);return completedWOs.filter(function(w){var dc=w.dateCompleted||w.completedOn||'';if(!dc)return false;return new Date(dc)<=cutoff;}).length;}
  var presetBtns=presets.map(function(p){
    var n=countEl(p.days);
    var btn=document.createElement('button');
    btn.style.cssText='display:flex;justify-content:space-between;align-items:center;width:100%;padding:12px 14px;background:var(--bg3);border:1px solid var(--border);border-radius:10px;cursor:pointer;margin-bottom:8px;box-sizing:border-box;'+(n===0?'opacity:0.45;':'');
    btn.innerHTML='<span style="font-size:13px;font-weight:700;color:var(--text);">'+p.label+'</span><span class="badge '+(n>0?'badge-yellow':'')+'" style="'+(n===0?'background:var(--bg4);color:var(--text4);':'')+'">'+n+' WO'+(n!==1?'s':'')+'</span>';
    btn.onclick=function(){confirmArchiveWOs(community,p.days,null);};
    return btn.outerHTML;
  }).join('');
  sheet.innerHTML='<div class="sheet" style="max-height:90vh;">'
    +'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">'
    +'<div class="sheet-title" style="margin-bottom:0;">&#x1F4E6; Archive Completed WOs</div>'
    +'<button id="wo-archive-close" class="sheet-close">&#x2715;</button></div>'
    +'<div style="font-size:13px;color:var(--text3);margin-bottom:14px;">Archived WOs are hidden but never deleted. Restore anytime.</div>'
    +'<div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:8px;">ARCHIVE BY AGE</div>'
    +presetBtns
    +'<div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:1px;margin:14px 0 8px;">ARCHIVE COMPLETED BEFORE DATE</div>'
    +'<div style="display:flex;gap:8px;align-items:center;">'
    +'<input type="date" id="wo-archive-before" style="flex:1;background:var(--bg3);border:1px solid var(--border2);border-radius:8px;padding:8px;color:var(--text);font-size:13px;"/>'
    +'<button id="wo-archive-date-btn" style="padding:8px 16px;border-radius:8px;background:var(--blue);color:#fff;border:none;font-size:13px;font-weight:700;cursor:pointer;">Archive</button>'
    +'</div></div>';
  document.body.appendChild(sheet);
  document.getElementById('wo-archive-close').onclick=function(){sheet.remove();};
  document.getElementById('wo-archive-date-btn').onclick=function(){
    var d=document.getElementById('wo-archive-before').value;
    if(!d){toast('Pick a date first');return;}
    confirmArchiveWOs(community,null,d);
  };
}

function confirmArchiveWOs(community,days,before) {
  var cutoff=before?new Date(before):new Date(Date.now()-days*864e5);
  cutoff.setHours(23,59,59,999);
  var toArchive=(state.workOrders||[]).filter(function(w){
    if(w.community!==community||w.status!=='completed')return false;
    var dc=w.dateCompleted||w.completedOn||'';if(!dc)return false;
    var parsed=parseSafeDate(dc);
    if(!parsed||isNaN(parsed.getTime()))return false;
    return parsed<=cutoff;
  });
  if(!toArchive.length){toast('No completed WOs match that range');return;}
  var label=before?'completed before '+new Date(before).toLocaleDateString('en-US'):'older than '+days+' days';
  if(!confirm('Archive '+toArchive.length+' work order'+(toArchive.length!==1?'s':'')+' '+label+'? They will be hidden but never deleted.'))return;
  toArchive.forEach(function(w){w.status='archived';w.archivedAt=new Date().toLocaleDateString('en-US');saveAndSync('workOrders',w);});
  document.getElementById('wo-archive-sheet')?.remove();
  var panel=document.getElementById('wo-community-panel');
  if(panel&&window._woCommunity){panel.remove();openCommunityWO(window._woCommunity);}
  renderWorkOrders();
  toast(toArchive.length+' WO'+(toArchive.length!==1?'s':'')+' archived \u2713');
}

function unarchiveWO(woId) {
  var wo=(state.workOrders||[]).find(function(w){return w.id===woId;});
  if(!wo)return;
  wo.status='completed';wo.archivedAt='';saveAndSync('workOrders',wo);
  var panel=document.getElementById('wo-community-panel');
  if(panel&&window._woCommunity){panel.remove();openCommunityWO(window._woCommunity);}
  renderWorkOrders();toast('Restored to completed \u2713');
}


// ══════════════════════════════════════════════════════════════════════════════
