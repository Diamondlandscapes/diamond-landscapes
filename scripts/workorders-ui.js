/* Diamond Landscapes — workorders-ui
   Classic script, shared globals, no build step. Loaded from index.html. */
function renderWorkOrders() {
  const el = document.getElementById('wo-community-list');
  if (!el) return;

  const wos = (typeof LangDisplay !== 'undefined' && LangDisplay.commercialWorkOrders)
    ? LangDisplay.commercialWorkOrders(state.workOrders || [])
    : (state.workOrders || []);

  // Get unique communities — work orders with no community set still need
  // to be visible to a manager (to fix or clean up), not silently dropped.
  // Previously .filter(Boolean) hid them from this list entirely, meaning
  // there was no way to even see, let alone archive or delete, a work
  // order that ended up with an empty community field.
  let communities = [...new Set(wos.map(w => w.community || 'No Community Set'))];
  // Pending homeowner requests belong under Aspen Ridge even before a work order exists.
  if (state.role === 'manager' && typeof window.aspenPendingCount === 'function' && window.aspenPendingCount() > 0) {
    var aspenName = window.aspenCommunityName || 'Aspen Ridge';
    if (communities.indexOf(aspenName) === -1) communities.push(aspenName);
  }
  communities.sort(function(a,b){
    if (a === 'No Community Set') return 1; // always sort last, it's a cleanup bucket not a real community
    if (b === 'No Community Set') return -1;
    return a.localeCompare(b);
  });

  if (!communities.length) {
    el.innerHTML =
      '<div class="card" style="text-align:center;padding:32px;">' +
      '<div style="font-size:40px;margin-bottom:12px;">📋</div>' +
      '<div style="font-weight:700;font-size:16px;margin-bottom:8px;">No Communities Yet</div>' +
      '<div style="color:var(--text3);font-size:13px;margin-bottom:20px;">Upload work order lists to get started</div>' +
      '<button class="btn btn-green" onclick="openAddCommunityWO()">+ Add Community</button>' +
      '</div>';
    if (window._openAspenCommunity && state.role === 'manager') {
      window._openAspenCommunity = false;
      openCommunityWO(window.aspenCommunityName || 'Aspen Ridge');
    }
    return;
  }

  let html = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">' +
    '<div style="font-size:13px;color:var(--text3);">' + communities.length + ' communit' + (communities.length===1?'y':'ies') + ' · ' + wos.filter(function(w){return w.status!=='archived';}).length + ' work orders</div>' +
    '<button class="btn-sm" onclick="openAddCommunityWO()" style="background:rgba(74,222,128,.15);color:var(--green);border:1px solid rgba(74,222,128,.3);">+ Add Community</button>' +
    '</div>';

  // Filter out placeholder community names unless they have real WOs
  communities = communities.filter(function(c){
    if (!c || !c.trim()) return false;
    // Allow "community" only if it has non-archived WOs
    if (c.toLowerCase() === 'community') {
      var hasReal = (state.workOrders||[]).some(function(w){
        return w.community===c && w.status!=='archived';
      });
      return hasReal;
    }
    return true;
  });
  communities.forEach(function(comm) {
    var commWOs = wos.filter(function(w) { return w.community === comm && w.status !== 'placeholder'; });
    var open = commWOs.filter(function(w) { return w.status === 'open' && !woIsOffActiveList(w); }).length;
    var inProgress = commWOs.filter(function(w) { return w.status === 'in_progress' && !woIsOffActiveList(w); }).length;
    var completed = commWOs.filter(function(w) { return w.status === 'completed'; }).length;
    var archived = commWOs.filter(function(w) { return w.status === 'archived'; }).length;
    var landscape = commWOs.filter(function(w) { return w.type === 'landscape' && w.status !== 'archived'; }).length;
    var irrigation = commWOs.filter(function(w) { return w.type === 'irrigation' && w.status !== 'archived'; }).length;
    var pendingReqs = 0;
    if (state.role === 'manager' && comm === (window.aspenCommunityName || 'Aspen Ridge') && typeof window.aspenPendingCount === 'function') {
      pendingReqs = window.aspenPendingCount();
    }

    html += '<div class="card" style="cursor:pointer;margin-bottom:12px;" onclick="openCommunityWO(\'' + comm.replace(/'/g,"\\'") + '\')">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:10px;">' +
        '<div>' +
          '<div style="font-size:16px;font-weight:800;">' + comm + '</div>' +
          '<div style="font-size:12px;color:var(--text3);margin-top:3px;">' +
            (landscape ? '🌿 ' + landscape + ' landscaping' : '') +
            (landscape && irrigation ? ' · ' : '') +
            (irrigation ? '💧 ' + irrigation + ' irrigation' : '') +
          '</div>' +
        '</div>' +
        '<span style="font-size:11px;color:var(--text3);">›</span>' +
      '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
        (pendingReqs ? '<span class="badge badge-yellow">' + pendingReqs + ' pending request' + (pendingReqs === 1 ? '' : 's') + '</span>' : '') +
        (open ? '<span class="badge badge-red">' + open + ' open</span>' : '') +
        (inProgress ? '<span class="badge badge-yellow">' + inProgress + ' in progress</span>' : '') +
        (completed ? '<span class="badge badge-green">' + completed + ' completed</span>' : '') +
        (archived ? '<span class="badge" style="background:rgba(148,163,184,.15);color:var(--text3);border:1px solid var(--border2);">&#x1F4E6; ' + archived + ' archived</span>' : '') +
      '</div>' +
      '</div>';
  });

  el.innerHTML = html;
  if (window._openAspenCommunity && state.role === 'manager') {
    window._openAspenCommunity = false;
    openCommunityWO(window.aspenCommunityName || 'Aspen Ridge');
  }
}

// ── Open community detail ─────────────────────────────────────────────────────

function deleteCommunityWOs(community) {
  var toDelete = (state.workOrders||[]).filter(function(w){ return w.community===community; });
  if (!confirm('Delete ALL ' + toDelete.length + ' work orders in "' + community + '" and remove this community? This cannot be undone.')) return;
  toDelete.forEach(function(w){
    try { gsDelete('workOrders', w.id); } catch(e){}
  });
  state.workOrders = (state.workOrders||[]).filter(function(w){ return w.community !== community; });
  save();
  var p = document.getElementById('wo-community-panel');
  if (p) p.remove();
  renderWorkOrders();
  toast('Community deleted ✓');
}

function openCommunityWO(community) {
  if (typeof LangDisplay !== 'undefined' && LangDisplay.isResidentialCommunity(community)) {
    toast('Residential jobs belong on the property route, not Work Orders.');
    return;
  }
  window._woVillage=''; window._woType='all'; window._woDateFrom=''; window._woDateTo='';
  window._woBulkMode=false; window._woBulkSel=new Set();
  window._woShowArch=false; window._woArchVillage=''; window._woArchDateFrom=''; window._woArchDateTo=''; window._woArchType=''; window._woArchSearch='';
  // Remove any existing panel first — without this, duplicate-ID panels pile
  // up in the DOM every time this is called, and getElementById() always
  // returns the OLDEST one, so button wiring silently attaches to a stale,
  // invisible panel instead of the one actually on screen.
  document.querySelectorAll('#wo-community-panel').forEach(function(p){ p.remove(); });
  var panel=document.createElement('div'); panel.id='wo-community-panel'; panel.className='panel open';
  document.body.appendChild(panel);

  function allWOs(){return (state.workOrders||[]).filter(function(w){return community==='No Community Set' ? !w.community : w.community===community;});}
  function activeWOs(){return allWOs().filter(function(w){return w.status!=='archived'&&w.status!=='placeholder';});}
  function archivedWOs(){return allWOs().filter(function(w){return w.status==='archived';});}
  function sortV(a){return a.slice().sort(function(a,b){return (parseInt(a.village)||0)-(parseInt(b.village)||0);});}
  function aLbl(w){
    var c=(state.crew||[]).find(function(c){return c.id===w.assignedTo;});
    if(w.assignedTo==='__team__') return '<div style="font-size:11px;color:var(--blue);font-weight:700;">&#x1F465; General Team</div>';
    if(c) return '<div style="font-size:11px;color:var(--teal);">&#x1F477; '+c.name+'</div>';
    return '<div style="font-size:11px;color:var(--text4);">Unassigned</div>';
  }
  function vTag(w){return w.village?' <span style="color:var(--blue);font-weight:700;font-size:11px;">V'+w.village+'</span>':'';}
  function vOpts(pool,cur){
    var vs=[];pool.forEach(function(w){var v=(w.village||'').toString().trim();if(v&&!vs.includes(v))vs.push(v);});
    vs.sort(function(a,b){return (parseInt(a)||0)-(parseInt(b)||0);});
    var o='<option value="">All Villages</option>';
    vs.forEach(function(v){o+='<option value="'+v+'"'+(cur===v?' selected':'')+'>Village '+v+'</option>';});
    return o;
  }
  function crewOpts(){
    return '<option value="">-- Select --</option><option value="__team__">&#x1F465; General Team</option>'
      +(state.crew||[]).map(function(c){return '<option value="'+c.id+'">'+c.name+'</option>';}).join('');
  }
  function applyDF(arr,df,dt){
    if(!df&&!dt) return arr;
    return arr.filter(function(w){
      var dc=w.dateCompleted||w.completedOn||''; if(!dc) return false;
      var d=new Date(dc);
      if(df&&d<new Date(df)) return false;
      if(dt&&d>new Date(dt+'T23:59:59')) return false;
      return true;
    });
  }
  function woCard(w,color){
    var bulk=window._woBulkMode, sel=window._woBulkSel;
    var hdr='#'+(w.woNumber||w.id.slice(-4))+' &middot; '+(w.ownerName||'');
    var sub=(w.address||'')+vTag(w);
    if(bulk){
      var chk=sel.has(w.id);
      return '<label style="display:flex;align-items:flex-start;gap:10px;background:var(--bg3);border-radius:10px;padding:10px 12px;margin-bottom:8px;border-left:3px solid var(--'+color+');cursor:pointer;'+(chk?'outline:2px solid var(--blue);outline-offset:-2px;':'')+'box-sizing:border-box;">'
        +'<input type="checkbox" data-woid="'+w.id+'" '+(chk?'checked ':'')+' onchange="woBulkToggle(this)" style="width:18px;height:18px;accent-color:var(--blue);flex-shrink:0;margin-top:2px;"/>'
        +'<div style="flex:1;min-width:0;"><div style="font-weight:700;font-size:13px;">'+hdr+'</div>'
        +'<div style="font-size:11px;color:var(--text3);">'+sub+'</div>'
        +'<div style="font-size:11px;color:var(--text3);">'+((typeof LangDisplay!=='undefined'?LangDisplay.woField(w,'requestType','requestTypeEs'):w.requestType)||'')+'</div>'+aLbl(w)+'</div></label>';
    }
    return '<div class="card-flat" style="margin-bottom:8px;cursor:pointer;border-left:3px solid var(--'+color+');" onclick="openWODetail(\''+w.id+'\')">'
      +'<div style="display:flex;justify-content:space-between;align-items:flex-start;">'
      +'<div style="flex:1;min-width:0;"><div style="font-weight:700;font-size:13px;">'+hdr+'</div>'
      +'<div style="font-size:11px;color:var(--text3);">'+sub+'</div>'
      +'<div style="font-size:11px;color:var(--text3);margin-top:2px;">'+((typeof LangDisplay!=='undefined'?LangDisplay.woField(w,'requestType','requestTypeEs'):w.requestType)||'')+'</div></div>'
      +'<div style="text-align:right;flex-shrink:0;">'+aLbl(w)
      +(w.status==='completed' && (w.dateCompleted||w.completedOn)?'<div style="font-size:10px;color:var(--green);">&#x2713; '+fmtWODate(w.dateCompleted||w.completedOn)+'</div>':'')
      +'</div></div>'+(w.details||w.detailsEs?'<div style="font-size:11px;color:var(--text3);margin-top:6px;border-top:1px solid var(--border);padding-top:6px;">'+(typeof LangDisplay!=='undefined'?LangDisplay.noteHtml(w.details,w.detailsEs):w.details)+'</div>':'')+'</div>';
  }
  function archCard(w){
    return '<div class="card-flat" style="margin-bottom:8px;border-left:3px solid var(--text4);opacity:0.85;cursor:pointer;" onclick="openWODetail(\''+w.id+'\')">'
      +'<div style="display:flex;justify-content:space-between;align-items:flex-start;">'
      +'<div style="flex:1;min-width:0;"><div style="font-weight:700;font-size:13px;color:var(--text3);">#'+(w.woNumber||w.id.slice(-4))+' &middot; '+(w.ownerName||'')+'</div>'
      +'<div style="font-size:11px;color:var(--text4);">'+(w.address||'')+vTag(w)+'</div>'
      +'<div style="font-size:11px;color:var(--text4);">'+((typeof LangDisplay!=='undefined'?LangDisplay.woField(w,'requestType','requestTypeEs'):w.requestType)||'')+(w.archivedAt?' &middot; archived '+w.archivedAt:'')+'</div></div>'
      +'<button data-woid="'+w.id+'" onclick="event.stopPropagation();unarchiveWO(this.dataset.woid)" style="font-size:11px;padding:4px 10px;border-radius:8px;background:rgba(74,222,128,.12);color:var(--green);border:1px solid rgba(74,222,128,.3);cursor:pointer;white-space:nowrap;flex-shrink:0;">&#x21A9; Restore</button>'
      +'</div></div>';
  }

  function build(){
    var type=window._woType||'all', vf=window._woVillage||'', df=window._woDateFrom||'', dt=window._woDateTo||'';
    var bulk=window._woBulkMode, sel=window._woBulkSel;
    var avf=window._woArchVillage||'', adf=window._woArchDateFrom||'', adt=window._woArchDateTo||'';
    var atf=window._woArchType||'', asq=window._woArchSearch||'';
    var base=activeWOs().filter(function(w){return w.status!=='placeholder';});
    var typed=type==='all'?base:base.filter(function(w){return w.type===type;});
    var filtered=typed;
    if(vf) filtered=filtered.filter(function(w){return (w.village||'').toString().trim()===vf;});
    filtered=applyDF(filtered,df,dt);
    var openWOs=sortV(filtered.filter(function(w){return w.status==='open' && !woIsOffActiveList(w);}));
    var inProg=sortV(filtered.filter(function(w){return w.status==='in_progress' && !woIsOffActiveList(w);}));
    var done=sortV(filtered.filter(function(w){return w.status==='completed';}));
    var woRows='';
    [['Open',openWOs,'red'],['In Progress',inProg,'yellow'],['Completed',done,'green']].forEach(function(g){
      if(!g[1].length) return;
      woRows+='<div class="sec-title" style="margin-top:14px;">'+g[0]+' ('+g[1].length+')</div>';
      g[1].forEach(function(w){woRows+=woCard(w,g[2]);});
    });
    var arch=archivedWOs();
    var archF=arch;
    if(avf) archF=archF.filter(function(w){return (w.village||'').toString().trim()===avf;});
    if(atf) archF=archF.filter(function(w){return w.type===atf;});
    if(asq) archF=archF.filter(function(w){return String(w.woNumber||'').includes(asq)||(w.ownerName||'').toLowerCase().includes(asq.toLowerCase());});
    archF=applyDF(archF,adf,adt);
    archF.sort(function(a,b){return parseSafeDate(b.archivedAt||0)-parseSafeDate(a.archivedAt||0);});
    var hasF=vf||df||dt, hasAF=avf||adf||adt||atf||asq;
    var bulkBar=bulk
      ?'<div style="background:var(--bg2);border-top:2px solid var(--blue);padding:10px 14px;">'
        +'<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">'
        +'<div style="font-size:13px;font-weight:800;color:var(--blue);" id="wo-bulk-count">'+sel.size+' selected</div>'
        +'<button id="woba-all" style="font-size:11px;padding:4px 10px;border-radius:8px;background:rgba(96,165,250,.15);color:var(--blue);border:1px solid rgba(96,165,250,.3);cursor:pointer;font-weight:700;">Select All</button>'
        +'<button id="woba-clr" style="font-size:11px;padding:4px 10px;border-radius:8px;background:var(--bg4);color:var(--text3);border:1px solid var(--border2);cursor:pointer;">Clear</button>'
        +'<button id="woba-del" style="font-size:11px;padding:4px 10px;border-radius:8px;background:rgba(248,113,113,.15);color:var(--red);border:1px solid rgba(248,113,113,.3);cursor:pointer;font-weight:700;margin-left:auto;">&#x1F5D1; Delete</button>'
        +'</div>'
        +'<div style="display:flex;gap:8px;">'
        +'<select id="wo-bulk-crew" style="flex:1;background:var(--bg3);border:1px solid var(--border2);border-radius:10px;padding:8px 10px;color:var(--text);font-size:13px;">'+crewOpts()+'</select>'
        +'<button id="woba-asgn" style="padding:8px 18px;border-radius:10px;background:var(--blue);color:#fff;border:none;font-size:13px;font-weight:800;cursor:pointer;white-space:nowrap;">Assign</button>'
        +'</div></div>'
      :'';
    panel.innerHTML=
      '<div class="panel-head"><button class="close-btn" id="wop-close">&#x2715;</button><div class="panel-title">'+community+'</div></div>'
      +'<div style="padding:10px 14px;border-bottom:1px solid var(--border);display:flex;gap:6px;flex-wrap:wrap;align-items:center;">'
      +'<button class="pill'+(type==='all'?' active':'')+'" id="wop-all">All ('+base.length+')</button>'
      +'<button class="pill'+(type==='landscape'?' active':'')+'" id="wop-land">&#x1F33F; Land</button>'
      +'<button class="pill'+(type==='irrigation'?' active':'')+'" id="wop-irr">&#x1F4A7; Irr</button>'
      +'<button id="wop-bulk" style="font-size:12px;padding:5px 11px;border-radius:8px;font-weight:700;cursor:pointer;border:1px solid '+(bulk?'rgba(248,113,113,.4)':'rgba(96,165,250,.3)')+';background:'+(bulk?'rgba(248,113,113,.12)':'rgba(96,165,250,.15)')+';color:'+(bulk?'var(--red)':'var(--blue)')+';">'+(bulk?'&#x2715; Cancel':'&#x2611; Bulk')+'</button>'
      +'<button id="wop-create" class="btn-sm" style="margin-left:auto;background:rgba(96,165,250,.15);color:var(--blue);border:1px solid rgba(96,165,250,.3);">&#x2795; Create</button>'
      +'<button id="wop-upload" class="btn-sm" style="background:rgba(74,222,128,.15);color:var(--green);border:1px solid rgba(74,222,128,.3);">&#x2B06; Upload</button>'
      +'<button id="wop-report" class="btn-sm" style="background:rgba(96,165,250,.15);color:var(--blue);border:1px solid rgba(96,165,250,.3);">&#x1F4C4; Report</button>'
      +'<button id="wop-arch-btn" class="btn-sm" style="background:rgba(148,163,184,.12);color:var(--text3);border:1px solid var(--border2);">&#x1F4E6; Archive</button>'
      +'<button onclick="deleteCommunityWOs(\'' + community.replace(/'/g,"\\'") + '\')" class="btn-sm" style="background:rgba(248,113,113,.12);color:var(--red);border:1px solid rgba(248,113,113,.3);">&#x1F5D1; Del</button>'
      +'</div>'
      +'<div style="padding:8px 14px;border-bottom:1px solid var(--border);background:var(--bg2);">'
      +'<div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;">'
      +'<div style="font-size:11px;font-weight:700;color:var(--text3);">&#x1F3D8; Village</div>'
      +'<select id="wo-village-filter" style="flex:1;background:var(--bg3);border:1px solid var(--border2);border-radius:8px;padding:5px 8px;color:var(--text);font-size:12px;font-weight:700;">'+vOpts(base,vf)+'</select>'
      +'</div>'
      +'<div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">'
      +'<div style="font-size:11px;font-weight:700;color:var(--text3);">&#x1F4C5; Dates</div>'
      +'<input type="date" id="wo-date-from" value="'+df+'" style="flex:1;min-width:90px;background:var(--bg3);border:1px solid var(--border2);border-radius:8px;padding:5px 8px;color:var(--text);font-size:12px;"/>'
      +'<span style="font-size:11px;color:var(--text4);">to</span>'
      +'<input type="date" id="wo-date-to" value="'+dt+'" style="flex:1;min-width:90px;background:var(--bg3);border:1px solid var(--border2);border-radius:8px;padding:5px 8px;color:var(--text);font-size:12px;"/>'
      +(hasF?'<button id="wo-filter-clear" style="font-size:11px;padding:4px 10px;border-radius:8px;background:rgba(248,113,113,.15);color:var(--red);border:1px solid rgba(248,113,113,.3);cursor:pointer;font-weight:700;white-space:nowrap;">&#x2715; Clear</button>':'')
      +'</div>'
      +(hasF?'<div style="font-size:11px;color:var(--teal);margin-top:4px;font-weight:700;">'+filtered.length+' result'+(filtered.length!==1?'s':'')+' matching filters</div>':'')
      +'</div>'
      +'<div style="flex:1;overflow-y:auto;padding:14px;" id="wo-comm-body">'
      +(state.role==='manager' && community===(window.aspenCommunityName||'Aspen Ridge')
        ?'<div style="margin-bottom:16px;padding-bottom:8px;border-bottom:1px solid var(--border);">'
          +'<div class="sec-title">Resident requests</div>'
          +'<div style="font-size:12px;color:var(--text3);line-height:1.45;margin:-4px 0 10px;">Homeowner requests for this community. Approving one adds a General Team work order to the list below. Photos, decline, and completion emails stay here. Prices are not shown.</div>'
          +'<div id="aspen-owner-root" data-aspen-root="1"></div></div>'
        :'')
      +(filtered.length?woRows:'<div style="text-align:center;color:var(--text4);font-size:13px;padding:32px;">'
        +(hasF?'No WOs match these filters.<br><button id="wo-filter-clear2" class="btn btn-outline" style="margin-top:12px;font-size:13px;">Clear Filters</button>'
        :'No work orders yet.<br><button id="wop-upload2" class="btn btn-green" style="margin-top:12px;">&#x2B06; Upload List</button>')+'</div>')
      +(arch.length
        ?'<div style="margin-top:16px;">'
          +'<button id="wop-arch-toggle" style="display:flex;justify-content:space-between;align-items:center;width:100%;padding:10px 12px;background:var(--bg3);border:1px solid var(--border);border-radius:10px;cursor:pointer;box-sizing:border-box;">'
          +'<div style="display:flex;align-items:center;gap:8px;"><span>&#x1F4E6;</span><span style="font-size:13px;font-weight:700;color:var(--text3);">Archived ('+arch.length+')</span></div>'
          +'<span style="font-size:13px;color:var(--text4);">'+(window._woShowArch?'&#x25B2; Hide':'&#x25BC; Show')+'</span>'
          +'</button>'
          +(window._woShowArch
            ?'<div style="margin-top:10px;background:var(--bg2);border-radius:10px;padding:10px;">'
              +'<div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px;">'
              +'<button class="pill'+(atf===''?' active':'')+'" data-archtype="" style="font-size:11px;">All Types</button>'
              +'<button class="pill'+(atf==='landscape'?' active':'')+'" data-archtype="landscape" style="font-size:11px;">🌿 Land</button>'
              +'<button class="pill'+(atf==='irrigation'?' active':'')+'" data-archtype="irrigation" style="font-size:11px;">💧 Irr</button>'
              +'</div>'
              +'<div style="margin-bottom:8px;">'
              +'<input type="text" id="wo-arch-search" placeholder="🔍 Search by WO# or name..." value="'+(asq||'')+'" style="width:100%;background:var(--bg3);border:1px solid var(--border2);border-radius:8px;padding:7px 10px;color:var(--text);font-size:12px;box-sizing:border-box;"/>'
              +'</div>'
              +'<div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-bottom:8px;padding-bottom:8px;border-bottom:1px solid var(--border);">'
              +'<div style="font-size:11px;font-weight:700;color:var(--text3);">&#x1F3D8;</div>'
              +'<select id="wo-arch-village" style="flex:1;background:var(--bg3);border:1px solid var(--border2);border-radius:8px;padding:5px 8px;color:var(--text);font-size:12px;">'+vOpts(arch,avf)+'</select>'
              +'<div style="font-size:11px;font-weight:700;color:var(--text3);">&#x1F4C5;</div>'
              +'<input type="date" id="wo-arch-from" value="'+adf+'" style="flex:1;min-width:80px;background:var(--bg3);border:1px solid var(--border2);border-radius:8px;padding:5px 8px;color:var(--text);font-size:12px;"/>'
              +'<span style="font-size:11px;color:var(--text4);">to</span>'
              +'<input type="date" id="wo-arch-to" value="'+adt+'" style="flex:1;min-width:80px;background:var(--bg3);border:1px solid var(--border2);border-radius:8px;padding:5px 8px;color:var(--text);font-size:12px;"/>'
              +(hasAF?'<button id="wo-arch-clear" style="font-size:11px;padding:4px 8px;border-radius:8px;background:rgba(248,113,113,.15);color:var(--red);border:1px solid rgba(248,113,113,.3);cursor:pointer;font-weight:700;">&#x2715; Clear</button>':'')
              +'</div>'
              +(hasAF?'<div style="font-size:11px;color:var(--teal);margin-bottom:8px;font-weight:700;">'+archF.length+' of '+arch.length+' archived</div>':'')
              +(archF.length?archF.map(archCard).join(''):'<div style="text-align:center;color:var(--text4);font-size:12px;padding:16px;">No archived WOs match</div>')
              +'</div>'
            :'')
          +'</div>'
        :'')
      +bulkBar
      +'</div>';
    window._woCommunity=community; window._woType=type;
    if (state.role==='manager' && community===(window.aspenCommunityName||'Aspen Ridge') && window.renderAspenRequests) {
      try { renderAspenRequests(); } catch (eAspen) {}
    }
    function q(id){return document.getElementById(id);}
    if(q('wop-close'))  q('wop-close').onclick=function(){panel.remove();renderWorkOrders();};
    if(q('wop-all'))    q('wop-all').onclick=function(){window._woType='all';build();};
    if(q('wop-land'))   q('wop-land').onclick=function(){window._woType='landscape';build();};
    if(q('wop-irr'))    q('wop-irr').onclick=function(){window._woType='irrigation';build();};
    if(q('wop-bulk'))   q('wop-bulk').onclick=function(){window._woBulkMode=!window._woBulkMode;window._woBulkSel.clear();build();};
    if(q('wop-create')) q('wop-create').onclick=function(){openCreateWO(community);};
    if(q('wop-upload')) q('wop-upload').onclick=function(){openUploadWO(community);};
    if(q('wop-report')) q('wop-report').onclick=function(){openWOReport(community);};
    if(q('wop-arch-btn')) q('wop-arch-btn').onclick=function(){openArchiveWOs(community);};
    if(q('wop-del-comm')) q('wop-del-comm').onclick=function(){
      var toDelete=(state.workOrders||[]).filter(function(w){return w.community===community;});
      if(!confirm('Delete ALL '+toDelete.length+' work orders in "'+community+'" and remove this community?\nThis cannot be undone.')) return;
      // Delete each WO from Sheets
      toDelete.forEach(function(w){
        try { gsDelete('workOrders', w.id); } catch(e){}
      });
      // Remove from local state
      state.workOrders=(state.workOrders||[]).filter(function(w){return w.community!==community;});
      save();
      // Close panel and refresh
      var p=document.getElementById('wo-community-panel');
      if(p) p.remove();
      renderWorkOrders();
      toast('Community deleted ✓');
    };
    if(q('wop-upload2'))q('wop-upload2').onclick=function(){openUploadWO(community);};
    if(q('wo-filter-clear'))  q('wo-filter-clear').onclick=function(){window._woDateFrom='';window._woDateTo='';window._woVillage='';build();};
    if(q('wo-filter-clear2')) q('wo-filter-clear2').onclick=function(){window._woDateFrom='';window._woDateTo='';window._woVillage='';build();};
    if(q('wo-village-filter'))q('wo-village-filter').onchange=function(){window._woVillage=this.value;build();};
    if(q('wo-date-from'))     q('wo-date-from').onchange=function(){window._woDateFrom=this.value;build();};
    if(q('wo-date-to'))       q('wo-date-to').onchange=function(){window._woDateTo=this.value;build();};
    if(q('wop-arch-toggle'))  q('wop-arch-toggle').onclick=function(){window._woShowArch=!window._woShowArch;build();};
    if(q('wo-arch-village'))  q('wo-arch-village').onchange=function(){window._woArchVillage=this.value;build();};
    if(q('wo-arch-from'))     q('wo-arch-from').onchange=function(){window._woArchDateFrom=this.value;build();};
    if(q('wo-arch-to'))       q('wo-arch-to').onchange=function(){window._woArchDateTo=this.value;build();};
    if(q('wo-arch-clear'))    q('wo-arch-clear').onclick=function(){window._woArchVillage='';window._woArchDateFrom='';window._woArchDateTo='';window._woArchType='';window._woArchSearch='';build();};
    if(q('wo-arch-search'))   q('wo-arch-search').oninput=function(){
      window._woArchSearch=this.value;
      var val=this.value, pos=this.selectionStart;
      build();
      // Restore focus and cursor position after re-render
      var newInput=q('wo-arch-search');
      if(newInput){newInput.focus();try{newInput.setSelectionRange(pos,pos);}catch(e){}}
    };
    panel.querySelectorAll('[data-archtype]').forEach(function(btn){
      btn.addEventListener('click', function(){ window._woArchType=btn.dataset.archtype; build(); });
    });
    if(bulk){
      window.woBulkToggle=function(cb){
        if(cb.checked)sel.add(cb.dataset.woid);else sel.delete(cb.dataset.woid);
        var c=q('wo-bulk-count');if(c)c.textContent=sel.size+' selected';
        var l=cb.closest('label');if(l){l.style.outline=cb.checked?'2px solid var(--blue)':'';l.style.outlineOffset=cb.checked?'-2px':'';}
      };
      if(q('woba-all'))q('woba-all').onclick=function(){
        document.querySelectorAll('#wo-comm-body input[type=checkbox]').forEach(function(cb){
          cb.checked=true;sel.add(cb.dataset.woid);
          var l=cb.closest('label');if(l){l.style.outline='2px solid var(--blue)';l.style.outlineOffset='-2px';}
        });
        var c=q('wo-bulk-count');if(c)c.textContent=sel.size+' selected';
      };
      if(q('woba-clr'))q('woba-clr').onclick=function(){
        sel.clear();
        document.querySelectorAll('#wo-comm-body input[type=checkbox]').forEach(function(cb){
          cb.checked=false;var l=cb.closest('label');if(l){l.style.outline='';l.style.outlineOffset='';}
        });
        var c=q('wo-bulk-count');if(c)c.textContent='0 selected';
      };
      if(q('woba-del'))q('woba-del').onclick=function(){
        if(!sel.size){toast('Select at least one WO');return;}
        if(!confirm('Delete '+sel.size+' work order'+(sel.size!==1?'s':'')+' permanently?'))return;
        Array.from(sel).forEach(function(id){
          state.workOrders=(state.workOrders||[]).filter(function(w){return w.id!==id;});
          gsDelete('workOrders',id);
        });
        save();toast(sel.size+' WO'+(sel.size!==1?'s':'')+' deleted');
        window._woBulkMode=false;window._woBulkSel.clear();
        renderWorkOrders();panel.remove();openCommunityWO(community);
      };
      if(q('woba-asgn'))q('woba-asgn').onclick=function(){
        var crewId=q('wo-bulk-crew').value;
        if(!crewId){toast('Select a crew member first');return;}
        if(!sel.size){toast('Select at least one WO');return;}
        Array.from(sel).forEach(function(id){
          var wo=(state.workOrders||[]).find(function(w){return w.id===id;});
          if(wo){wo.assignedTo=crewId;saveAndSync('workOrders',wo);}
        });
        var name=crewId==='__team__'?'General Team':((state.crew||[]).find(function(c){return c.id===crewId;})||{}).name||'Crew';
        toast(sel.size+' WO'+(sel.size!==1?'s':'')+' assigned to '+name+' \u2713');
        window._woBulkMode=false;window._woBulkSel.clear();
        renderWorkOrders();panel.remove();openCommunityWO(community);
      };
    }
  }
  build();
}

// ── Upload work order CSV/list ─────────────────────────────────────────────────
function openAddCommunityWO() {
  var sheet = document.createElement('div');
  sheet.className = 'overlay open';
  var inner = document.createElement('div');
  inner.className = 'sheet';
  inner.innerHTML =
    '<div class="sheet-hdr">' +
        '<div class="sheet-title">Add Community</div>' +
        '<button id="add-comm-close" class="sheet-close">&#x2715;</button>' +
      '</div>' +
    '<div style="font-size:13px;color:var(--text3);margin-bottom:10px;">Enter the community name</div>' +
    '<input id="new-comm-name" class="inp" placeholder="e.g. Palm Beach Gardens" style="margin-bottom:14px;"/>' +
    '<button id="add-comm-save" class="btn btn-green">Save Community</button>';
  sheet.appendChild(inner);
  document.body.appendChild(sheet);
  document.getElementById('add-comm-close').onclick = function() { sheet.remove(); };
  document.getElementById('add-comm-save').onclick = function() { addCommunityWO(); };
  document.getElementById('new-comm-name').onkeydown = function(e) { if (e.key==='Enter') addCommunityWO(); };
  setTimeout(function() { document.getElementById('new-comm-name').focus(); }, 100);
}

function addCommunityWO() {
  var name = document.getElementById('new-comm-name').value.trim();
  if (!name) { toast('Enter a community name'); return; }
  if (typeof LangDisplay !== 'undefined' && LangDisplay.isResidentialCommunity(name)) {
    toast('Residential work orders are not used. Add a route stop on the property instead.');
    return;
  }
  if (!(state.workOrders||[]).find(function(w){return w.community===name && w.id.startsWith('placeholder_');})) {
    var placeholder = {
      id: 'placeholder_' + Date.now(),
      type: 'placeholder', community: name,
      date: '', woNumber: '', address: '', village: '',
      ownerName: '', requestType: '', details: '',
      assignedTo: '', status: 'placeholder',
      completedOn: '', completedPhoto: '', completedBy: ''
    };
    state.workOrders = state.workOrders || [];
    state.workOrders.push(placeholder);
    saveAndSync('workOrders', placeholder); // was save()-only — never reached Firestore, so it vanished on the next live sync
  }
  document.querySelectorAll('.overlay.open').forEach(function(o){o.remove();});
  openCommunityWO(name);
  renderWorkOrders();
  toast(name + ' saved ✓');
}

function woUploadClose() {
  var s = document.getElementById('wo-upload-sheet');
  if (s) s.remove();
  var f = document.getElementById('wo-hidden-file');
  if (f) f.remove();
}

function openUploadWO(community) {
  woUploadClose();

  // File input attached to body - survives sheet redraws
  var fi = document.createElement('input');
  fi.type = 'file';
  fi.id = 'wo-hidden-file';
  fi.accept = '.pdf,.xlsx,.xls,.csv';
  fi.style.cssText = 'position:fixed;top:-999px;left:-999px;opacity:0;';
  document.body.appendChild(fi);

  fi.addEventListener('change', function() {
    var file = fi.files && fi.files[0];
    if (!file) return;
    var zone = document.getElementById('wo-file-zone');
    if (zone) {
      zone.innerHTML = '';
      var ic = document.createElement('div'); ic.textContent = '📄'; ic.style.fontSize='24px';
      var nm = document.createElement('div'); nm.textContent = file.name; nm.style.cssText='font-weight:700;font-size:13px;margin-top:4px;';
      var ok = document.createElement('div'); ok.textContent = 'File attached ✓'; ok.style.cssText='font-size:11px;color:var(--green);';
      zone.appendChild(ic); zone.appendChild(nm); zone.appendChild(ok);
    }
    var st = document.getElementById('wo-file-status');
    if (st) { st.style.display='block'; st.textContent='⏳ Processing...'; }
    var btn = document.getElementById('wo-import-btn');
    if (btn) { btn.disabled=true; btn.textContent='⏳ Processing...'; }
    handleWOFileUpload(file, community);
  });

  // Build sheet using DOM API - no innerHTML for interactive elements
  var sheet = document.createElement('div');
  sheet.id = 'wo-upload-sheet';
  sheet.className = 'overlay open';
  document.body.appendChild(sheet);

  var inner = document.createElement('div');
  inner.className = 'sheet';
  inner.style.maxHeight = '92vh';
  sheet.appendChild(inner);

  // Header row
  var hdr = document.createElement('div');
  hdr.className = 'sheet-hdr';
  var title = document.createElement('div');
  title.className = 'sheet-title';
  title.style.marginBottom = '0';
  title.textContent = 'Upload Work Orders';
  var xBtn = document.createElement('button');
  xBtn.style.cssText = 'background:none;border:none;font-size:24px;cursor:pointer;color:var(--text3);';
  xBtn.textContent = '✕';
  xBtn.onclick = woUploadClose;
  hdr.appendChild(title); hdr.appendChild(xBtn);
  inner.appendChild(hdr);

  // Community label
  var cl = document.createElement('div');
  cl.style.cssText = 'font-size:13px;color:var(--text3);margin-bottom:14px;';
  cl.innerHTML = 'Community: <strong style="color:var(--text);">' + community + '</strong>';
  inner.appendChild(cl);

  // Type pills
  var pillRow = document.createElement('div');
  pillRow.style.cssText = 'display:flex;gap:8px;margin-bottom:14px;';
  var landPill = document.createElement('button');
  landPill.id = 'wo-type-land'; landPill.className = 'pill active'; landPill.textContent = '🌿 Landscaping';
  var irrPill = document.createElement('button');
  irrPill.id = 'wo-type-irr'; irrPill.className = 'pill'; irrPill.textContent = '💧 Irrigation';
  landPill.onclick = function() { landPill.className='pill active'; irrPill.className='pill'; };
  irrPill.onclick  = function() { irrPill.className='pill active'; landPill.className='pill'; };
  pillRow.appendChild(landPill); pillRow.appendChild(irrPill);
  inner.appendChild(pillRow);

  // File zone
  var zone = document.createElement('div');
  zone.id = 'wo-file-zone';
  zone.style.cssText = 'background:var(--bg3);border:2px dashed var(--border2);border-radius:12px;padding:24px;text-align:center;margin-bottom:12px;cursor:pointer;';
  zone.innerHTML = '<div style="font-size:32px;margin-bottom:8px;">📄</div><div style="font-size:14px;font-weight:700;margin-bottom:4px;">Tap to upload PDF, Excel, or CSV</div><div style="font-size:11px;color:var(--text4);">.pdf · .xlsx · .csv</div>';
  zone.onclick = function() { fi.click(); };
  inner.appendChild(zone);

  // Status bar
  var st = document.createElement('div');
  st.id = 'wo-file-status';
  st.style.cssText = 'display:none;background:rgba(74,222,128,.1);border:1px solid rgba(74,222,128,.3);border-radius:10px;padding:10px 14px;margin-bottom:12px;font-size:13px;font-weight:700;color:var(--green);';
  inner.appendChild(st);

  // Divider
  var div2 = document.createElement('div');
  div2.style.cssText = 'font-size:11px;color:var(--text3);text-align:center;margin-bottom:8px;';
  div2.textContent = '— or paste data below —';
  inner.appendChild(div2);

  // Textarea
  var ta = document.createElement('textarea');
  ta.id = 'wo-paste-area'; ta.className = 'inp'; ta.rows = 5;
  ta.placeholder = 'Paste rows from Excel/Sheets here...';
  ta.style.cssText = 'font-size:12px;font-family:monospace;';
  inner.appendChild(ta);

  // Hint
  var hint = document.createElement('div');
  hint.style.cssText = 'font-size:11px;color:var(--text3);margin:6px 0 12px;';
  hint.textContent = 'Columns: Date, WO#, Address, Village, Owner, Request Type, Details';
  inner.appendChild(hint);

  // Import button
  var importBtn = document.createElement('button');
  importBtn.id = 'wo-import-btn';
  importBtn.className = 'btn btn-green';
  importBtn.textContent = 'Import Work Orders';
  importBtn.onclick = function() { processWOUpload(community); };
  inner.appendChild(importBtn);
}

function parseCSVFull(raw) {
  // Fully RFC-4180 compliant CSV parser — handles quoted newlines in headers
  var rows = [];
  var row = [];
  var cur = '';
  var inQ = false;
  for (var i = 0; i < raw.length; i++) {
    var ch = raw[i];
    var next = raw[i+1];
    if (inQ) {
      if (ch === '"' && next === '"') { cur += '"'; i++; }
      else if (ch === '"') { inQ = false; }
      else { cur += ch; }
    } else {
      if (ch === '"') { inQ = true; }
      else if (ch === '\t' || ch === ',') { row.push(cur.replace(/\r?\n/g,' ').trim()); cur = ''; }
      else if (ch === '\n') {
        row.push(cur.replace(/\r?\n/g,' ').trim()); cur = '';
        if (row.some(function(c){return c;})) rows.push(row);
        row = [];
      } else if (ch === '\r') { /* skip */ }
      else { cur += ch; }
    }
  }
  if (cur || row.length) { row.push(cur.trim()); if (row.some(function(c){return c;})) rows.push(row); }
  return rows;
}

function parseWOLine(line) {
  var parts = [];
  var cur = '';
  var inQ = false;
  for (var i = 0; i < line.length; i++) {
    var ch = line[i];
    if (ch === '"') { inQ = !inQ; }
    else if ((ch === ',' || ch === '\t') && !inQ) { parts.push(cur.trim()); cur = ''; }
    else { cur += ch; }
  }
  parts.push(cur.trim());
  return parts.map(function(p) { return p.replace(/^"|"$/g, '').trim(); });
}

function processWOUpload(community) {
  var raw = document.getElementById('wo-paste-area').value.trim();
  if (!raw) { toast('Paste some data first'); return; }

  var isIrrigation = document.getElementById('wo-type-irr').classList.contains('active');
  var woType = isIrrigation ? 'irrigation' : 'landscape';

  // Use full RFC CSV parser to handle quoted newlines in headers
  var allRows = parseCSVFull(raw);
  if (!allRows.length) { toast('No data found'); return; }

  // ── Smart header detection ────────────────────────────────────────────────
  var firstParts = allRows[0];
  var firstLower = firstParts.map(function(p){ return (p||'').toLowerCase().replace(/\s+/g,' ').trim(); });
  var lines = []; // not used below — we use allRows instead

  // Column index map — defaults to positional if no headers detected
  var colDate=-1, colWO=-1, colAddr=-1, colVillage=-1, colOwner=-1, colReqType=-1, colDetails=-1;

  // Check if this looks like a header row
  var looksLikeHeader = firstLower.some(function(h){
    return h.includes('date') || h.includes('work') || h.includes('order') ||
           h.includes('owner') || h.includes('address') || h.includes('village');
  });

  if (looksLikeHeader) {
    // Map by header name
    firstLower.forEach(function(h, i) {
      if (colDate   < 0 && h.includes('date')) colDate = i;
      if (colWO     < 0 && (h.includes('work') || h.includes('order') || h.includes('wo#') || h.includes('wo #'))) colWO = i;
      if (colAddr   < 0 && h.includes('address')) colAddr = i;
      if (colVillage< 0 && h.includes('village')) colVillage = i;
      if (colOwner  < 0 && (h.includes('owner') || h.includes('name'))) colOwner = i;
      if (colReqType< 0 && (h.includes('type') || h.includes('request'))) colReqType = i;
      if (colDetails< 0 && (h.includes('detail') || h.includes('description') || h.includes('notes'))) colDetails = i;
    });
    lines = lines.slice(1); // skip header row
  } else {
    // Fallback: positional — Date, WO#, Address, Village, Owner, RequestType, Details
    colDate=0; colWO=1; colAddr=2; colVillage=3; colOwner=4; colReqType=5; colDetails=6;
  }

  var imported = 0;
  var newWOs = [];

  var dataRows = looksLikeHeader ? allRows.slice(1) : allRows;
  dataRows.forEach(function(p) {
    if (!p || !p.some(function(c){return c;})) return;
    if (p.length < 2) return;

    function col(idx, fallback) {
      if (idx < 0 || idx >= p.length) return fallback || '';
      return String(p[idx] || '').trim();
    }

    var date    = col(colDate);
    var woNum   = col(colWO);
    var address = col(colAddr);
    var village = col(colVillage);
    var owner   = col(colOwner);
    var reqType = col(colReqType);
    var details = colDetails >= 0 ? col(colDetails) :
      p.slice(Math.max(colDetails, colReqType >= 0 ? colReqType+1 : 6)).join(' ').trim();

    // Skip rows that look like headers or are completely empty
    if (!woNum && !owner && !address) return;
    if ((date||'').toLowerCase().includes('date') && (woNum||'').toLowerCase().includes('work')) return;

    // Auto-detect type from request type or details if contains irrigation keywords
    var autoType = woType;
    var combined = (reqType + ' ' + details).toLowerCase();
    if (combined.includes('sprinkler') || combined.includes('irrigation') || combined.includes('drip')) {
      autoType = 'irrigation';
    }

    newWOs.push({
      id: 'wo_' + Date.now() + '_' + Math.random().toString(36).slice(2,7),
      type: autoType,
      community: community,
      date: date,
      dateReceived: new Date().toLocaleDateString('en-US'),
      dateCompleted: '',
      woNumber: woNum,
      address: address,
      village: village,
      ownerName: owner,
      requestType: reqType,
      details: details,
      assignedTo: '',
      status: 'open',
      completedOn: '',
      completedPhoto: '',
      completedBy: '',
      dueDate: '',
      createdAt: new Date().toLocaleDateString('en-US')
    });
    imported++;
  });

  if (!imported) { toast('No valid rows found — check format'); return; }

  state.workOrders = state.workOrders || [];
  state.workOrders = state.workOrders.concat(newWOs);
  save();
  newWOs.forEach(function(wo) { gsSave('workOrders', wo); });

  document.querySelector('.overlay.open')?.remove();
  toast(imported + ' work orders imported ✓');
  if (window._woCommunity === community) {
    var panel = document.getElementById('wo-community-panel');
    if (panel) { panel.remove(); openCommunityWO(community); }
  }
  renderWorkOrders();
}

// ── Work Order Detail (manager) ────────────────────────────────────────────────
// One completion photo per work order. The photo box is its own node so a
// pick can refresh the picture without rebuilding the rest of the sheet
// (that would wipe unsaved assign / status / notes edits).
function woDetailPhotoBox(wo) {
  var photoUrl = getWOPhoto(wo);
  var label = photoUrl ? '📷 Replace photo' : '📷 Add photo';
  return '<div id="wo-detail-photo" style="margin-bottom:14px;">' +
    '<div style="font-size:11px;color:var(--text3);font-weight:700;letter-spacing:1px;margin-bottom:6px;">COMPLETION PHOTO</div>' +
    (photoUrl
      ? '<img src="' + photoUrl + '" referrerpolicy="no-referrer" style="width:100%;border-radius:10px;max-height:200px;object-fit:cover;margin-top:4px;" />'
      : '<div style="font-size:12px;color:var(--text4);padding:8px 0;">No photo yet</div>') +
    '<button type="button" class="btn-sm" data-woid="' + wo.id + '" onclick="managerWOPickPhoto(this.dataset.woid)" style="margin-top:8px;width:100%;background:rgba(96,165,250,.15);color:var(--blue);border:1px solid rgba(96,165,250,.3);">' + label + '</button>' +
  '</div>';
}

function refreshWODetailPhoto(woId) {
  var wo = (state.workOrders || []).find(function(w) { return w.id === woId; });
  var box = document.getElementById('wo-detail-photo');
  if (!wo || !box) return;
  var wrap = document.createElement('div');
  wrap.innerHTML = woDetailPhotoBox(wo);
  box.replaceWith(wrap.firstChild);
}

// Same pipeline the crew uses: compressPhoto(1200, 0.9) then
// uploadPhotoToStorage to photos/workOrders/. Replacing deletes the previous
// Storage file the way reopen does. A failed upload stays in the retry queue.
function commitWOPhoto(wo, compressed) {
  if (!wo || !compressed) return;
  var oldUrl = wo.completedPhoto || '';
  if (oldUrl && String(oldUrl).indexOf('firebasestorage.googleapis.com') !== -1) deleteStoragePhoto(oldUrl);
  try {
    var ph = JSON.parse(localStorage.getItem('dlphotos') || '{}');
    ph[wo.id] = compressed;
    localStorage.setItem('dlphotos', JSON.stringify(ph));
  } catch (e) {}
  try { localStorage.removeItem('dlphoto_' + wo.id); } catch (e2) {}
  wo.completedPhoto = compressed;
  save();
  var gen = bumpWOPhotoGen(wo.id);
  var storagePath = 'photos/workOrders/' + wo.id + '_' + Date.now() + '.jpg';
  gsSave('workOrders', Object.assign({}, wo, { completedPhoto: '[uploading]' }));
  refreshWODetailPhoto(wo.id);
  uploadPhotoToStorage(compressed, storagePath,
    function(url) {
      if (_woPhotoGen[wo.id] !== gen) return;
      wo.completedPhoto = url;
      if (window.markAspenRequestPhoto) window.markAspenRequestPhoto(wo, url);
      try {
        var ph2 = JSON.parse(localStorage.getItem('dlphotos') || '{}');
        ph2[wo.id] = url;
        localStorage.setItem('dlphotos', JSON.stringify(ph2));
      } catch (e) {}
      save();
      gsSave('workOrders', wo);
      toast('Photo uploaded ✓');
      refreshWODetailPhoto(wo.id);
    },
    function(err) {
      console.warn('WO photo upload failed:', err);
      if (_woPhotoGen[wo.id] !== gen) return;
      queuePendingPhoto({ kind:'wo', dataUrl:compressed, path:storagePath, recordId:wo.id, gen:gen });
      refreshWODetailPhoto(wo.id);
    }
  );
}

function managerWOPickPhoto(woId) {
  var fi = document.createElement('input');
  fi.type = 'file';
  fi.accept = 'image/*';
  fi.style.cssText = 'position:fixed;top:-999px;left:-999px;opacity:0;';
  document.body.appendChild(fi);
  fi.addEventListener('change', function() {
    var file = fi.files && fi.files[0];
    fi.remove();
    if (!file) return;
    readFileAsDataUrl(file, function(dataUrl) {
      if (!dataUrl) { toast('Could not read photo'); return; }
      compressPhoto(dataUrl, 1200, 0.90, function(compressed) {
        var wo = (state.workOrders || []).find(function(w) { return w.id === woId; });
        if (!wo) return;
        commitWOPhoto(wo, compressed);
      });
    });
  });
  fi.click();
}

function openWODetail(woId) {
  var wo = (state.workOrders || []).find(function(w) { return w.id === woId; });
  if (!wo) return;

  var existing = document.getElementById('wo-detail-sheet');
  if (existing) existing.remove();

  var sheet = document.createElement('div');
  sheet.id = 'wo-detail-sheet';
  sheet.className = 'overlay open';

  var crewOptions = '<option value="">— Unassigned —</option>'
    + '<option value="__team__"' + (wo.assignedTo === '__team__' ? ' selected' : '') + '>&#x1F465; General Team (All Crew)</option>'
    + (state.crew || []).map(function(c) {
      return '<option value="' + c.id + '"' + (wo.assignedTo === c.id ? ' selected' : '') + '>' + c.name + '</option>';
    }).join('');

  var statusList = ['open','in_progress','completed'];
  if (wo.status === 'archived') statusList.push('archived');
  var statusOptions = statusList.map(function(s) {
    var label = s === 'open' ? '🔴 Open' : s === 'in_progress' ? '🟡 In Progress' : s === 'completed' ? '🟢 Completed' : '📦 Archived';
    return '<option value="' + s + '"' + (wo.status === s ? ' selected' : '') + '>' + label + '</option>';
  }).join('');

  var typeLabel = wo.type === 'irrigation' ? '💧 Irrigation' : '🌿 Landscaping';

  sheet.innerHTML =
    '<div class="sheet" style="max-height:92dvh;max-height:92vh;padding-top:0;">' +
      '<div class="sheet-hdr">' +
        '<div class="sheet-title" style="margin-bottom:0;">Work Order #' + (wo.woNumber||wo.id.slice(-4)) + '</div>' +
        '<button onclick="document.getElementById(\'wo-detail-sheet\').remove()" class="sheet-close">✕</button>' +
      '</div>' +

      '<div style="background:var(--bg3);border-radius:12px;padding:12px;margin-bottom:14px;border:1px solid var(--border);">' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">' +
          '<div><div style="font-size:10px;color:var(--text4);font-weight:700;letter-spacing:1px;">TYPE</div>' +
            '<select id="wo-type-sel" style="background:var(--bg4);border:1px solid var(--border2);border-radius:8px;padding:4px 8px;color:var(--text);font-size:13px;font-weight:700;margin-top:2px;">' +
              '<option value="landscape"' + (wo.type==='landscape'?' selected':'') + '>🌿 Landscaping</option>' +
              '<option value="irrigation"' + (wo.type==='irrigation'?' selected':'') + '>💧 Irrigation</option>' +
            '</select>' +
          '</div>' +
          '<div><div style="font-size:10px;color:var(--text4);font-weight:700;letter-spacing:1px;">DATE</div><div style="font-size:13px;">' + (wo.date?fmtWODate(wo.date):'—') + '</div></div>' +
          '<div><div style="font-size:10px;color:var(--text4);font-weight:700;letter-spacing:1px;">OWNER</div><div style="font-size:13px;font-weight:700;">' + (wo.ownerName||'—') + '</div></div>' +
          '<div><div style="font-size:10px;color:var(--text4);font-weight:700;letter-spacing:1px;">ADDRESS</div><div style="font-size:12px;">' + (wo.address||'—') + '</div></div>' +
          '<div><div style="font-size:10px;color:var(--text4);font-weight:700;letter-spacing:1px;">VILLAGE</div><div style="font-size:13px;">' + (wo.village||'—') + '</div></div>' +
          '<div><div style="font-size:10px;color:var(--text4);font-weight:700;letter-spacing:1px;">REQUEST</div><div style="font-size:13px;">' + ((typeof LangDisplay!=='undefined'?LangDisplay.noteHtml(wo.requestType, wo.requestTypeEs):wo.requestType)||'—') + '</div></div>' +
        '</div>' +
        (wo.details || wo.detailsEs ? '<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border);font-size:12px;color:var(--text2);">' + (typeof LangDisplay!=='undefined'?LangDisplay.noteHtml(wo.details, wo.detailsEs):wo.details) + '</div>' : '') +
      '</div>' +

      '<div style="margin-bottom:12px;">' +
        '<div style="font-size:11px;color:var(--text3);font-weight:700;letter-spacing:1px;margin-bottom:6px;">ASSIGN TO</div>' +
        '<select id="wo-assign-crew" style="width:100%;background:var(--bg4);border:1px solid var(--border2);border-radius:8px;padding:10px;color:var(--text);font-size:14px;">' + crewOptions + '</select>' +
      '</div>' +

      '<div style="margin-bottom:14px;">' +
        '<div style="font-size:11px;color:var(--text3);font-weight:700;letter-spacing:1px;margin-bottom:6px;">STATUS</div>' +
        '<select id="wo-status-sel" style="width:100%;background:var(--bg4);border:1px solid var(--border2);border-radius:8px;padding:10px;color:var(--text);font-size:14px;">' + statusOptions + '</select>' +
      '</div>' +

      '<div style="margin-bottom:14px;">' +
        '<div style="font-size:11px;color:var(--text3);font-weight:700;letter-spacing:1px;margin-bottom:6px;">DUE DATE (optional)</div>' +
        '<input type="date" id="wo-due-date" class="inp" value="' + (wo.dueDate||'') + '" style="width:100%;"/>' +
      '</div>' +


      ((wo.status === 'completed' || wo.status === 'archived') ?
        '<div style="background:var(--bg3);border-radius:12px;padding:14px;margin-bottom:14px;">' +
          '<div style="font-size:11px;color:var(--text3);font-weight:700;letter-spacing:1px;margin-bottom:8px;">COMPLETION DETAILS</div>' +
          (wo.completedBy ? '<div style="font-size:12px;color:var(--text2);margin-bottom:6px;">&#x2713; Completed by <strong>' + wo.completedBy + '</strong>' + (wo.completedOn ? ' on ' + fmtWODate(wo.completedOn) : '') + '</div>' : '') +
          (wo.completedNotes ?
            '<div style="font-size:13px;color:var(--text);margin-bottom:6px;padding:10px;background:var(--bg2);border-radius:8px;border-left:3px solid var(--green);">' +
              '<div style="font-size:10px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:4px;">CREW NOTES</div>' +
              wo.completedNotes +
              (wo.completedNotesOriginal ? '<div style="font-size:10px;color:var(--text4);margin-top:6px;font-style:italic;">Original: ' + wo.completedNotesOriginal + '</div>' : '') +
            '</div>' : '') +
          (wo.partsUsed && wo.partsUsed.length ?
            '<div style="margin-top:8px;padding:10px;background:var(--bg2);border-radius:8px;border-left:3px solid var(--blue);">' +
              '<div style="font-size:10px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:6px;">🔧 PARTS USED</div>' +
              wo.partsUsed.map(function(p) {
                var cost = p.totalCost || ((+(p.unitPrice)||0) * p.qty);
                return '<div style="font-size:12px;color:var(--text2);margin-bottom:3px;">'
                  + '· ' + p.qty + ' ' + (p.unit||'units') + ' — ' + p.name
                  + (cost > 0 ? ' <span style="color:var(--teal);font-size:11px;">($'+cost.toFixed(2)+')</span>' : '')
                  + '</div>';
              }).join('') +
            '</div>' : '') +
        '</div>'
      : '') +

      (typeof woRefPhotosHtml === 'function' ? woRefPhotosHtml(wo, { manager: true, boxId: 'wo-ref-photos-manager' }) : '') +

      woDetailPhotoBox(wo) +

      '<div style="display:flex;gap:8px;">' +
        '<button class="btn btn-green" onclick="saveWODetail(\'' + woId + '\')" style="flex:1;">Save Changes</button>' +
        '<button class="btn btn-red" onclick="deleteWO(\'' + woId + '\')" style="font-size:13px;padding:12px;">Delete</button>' +
      '</div>' +
      (wo.status !== 'completed' && wo.status !== 'archived' ?
        '<div style="margin-top:14px;">' +
          '<div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:6px;">COMPLETION NOTES (optional)</div>' +
          '<textarea id="wo-quick-notes" class="inp" rows="2" placeholder="What was done..." style="margin-bottom:8px;"></textarea>' +
          '<div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:6px;">PHOTO (optional)</div>' +
          '<label class="photo-zone" for="wo-quick-photo" id="wo-quick-photo-zone" style="margin-bottom:8px;padding:12px;">' +
            '<div style="font-size:22px;margin-bottom:4px;">📷</div>' +
            '<div style="font-size:12px;color:var(--text3);">Tap to add a photo</div>' +
            '<input type="file" id="wo-quick-photo" accept="image/*" style="display:none;"/>' +
          '</label>' +
          '<img id="wo-quick-photo-preview" alt="" style="display:none;width:100%;border-radius:10px;margin-bottom:8px;max-height:140px;object-fit:cover;"/>' +
          '<button type="button" class="btn btn-green" onclick="quickCompleteWO(\'' + woId + '\')" style="width:100%;background:rgba(63,185,80,.12);border:1px solid rgba(63,185,80,.3);color:var(--green);">✓ Mark Complete</button>' +
        '</div>'
      : '') +
    '</div>';

  document.body.appendChild(sheet);

  window._woQuickPhotoData = '';
  var quickPhoto = document.getElementById('wo-quick-photo');
  if (quickPhoto) {
    quickPhoto.onchange = function() {
      var file = this.files && this.files[0];
      if (!file) return;
      readFileAsDataUrl(file, function(dataUrl) {
        if (!dataUrl) { toast('Could not read photo'); return; }
        compressPhoto(dataUrl, 1200, 0.90, function(compressed) {
          window._woQuickPhotoData = compressed;
          var preview = document.getElementById('wo-quick-photo-preview');
          var zone = document.getElementById('wo-quick-photo-zone');
          if (preview) { preview.src = compressed; preview.style.display = 'block'; }
          if (zone) zone.style.display = 'none';
        });
      });
    };
  }
}

// One-tap complete for managers. Notes and a photo are both optional.
// A photo uses the same compress-and-upload path as the detail button.
function quickCompleteWO(woId) {
  var wo = (state.workOrders || []).find(function(w) { return w.id === woId; });
  if (!wo) return;
  var notes = document.getElementById('wo-quick-notes')?.value.trim() || '';
  var photoData = window._woQuickPhotoData || '';
  window._woQuickPhotoData = '';
  wo.status = 'completed';
  wo.completedBy = 'Manager';
  if (window.markAspenRequestCompleted) window.markAspenRequestCompleted(wo);
  if (notes) wo.completedNotes = notes;
  if (!wo.completedOn)   wo.completedOn   = new Date().toLocaleDateString('en-US');
  if (!wo.dateCompleted) wo.dateCompleted = new Date().toLocaleDateString('en-US');
  if (photoData) commitWOPhoto(wo, photoData);
  else saveAndSync('workOrders', wo);
  document.getElementById('wo-detail-sheet')?.remove();
  toast('✓ Work order completed');
  var panel = document.getElementById('wo-community-panel');
  if (panel && window._woCommunity) { panel.remove(); openCommunityWO(window._woCommunity); }
  renderWorkOrders();
}

function saveWODetail(woId) {
  var wo = (state.workOrders || []).find(function(w) { return w.id === woId; });
  if (!wo) return;
  var prevStatus = wo.status;
  wo.assignedTo = document.getElementById('wo-assign-crew').value;
  wo.status     = document.getElementById('wo-status-sel').value;
  wo.type       = document.getElementById('wo-type-sel')?.value || wo.type;
  wo.dueDate    = document.getElementById('wo-due-date')?.value || wo.dueDate || '';

  if (prevStatus === 'archived' && wo.status !== 'archived') wo.archivedAt = '';

  // Photo cleanup is the reopen path only (completed or archived -> open /
  // in progress). Saving an open or archived order must keep its photo.
  var reopening = (prevStatus === 'completed' || prevStatus === 'archived')
    && wo.status !== 'completed' && wo.status !== 'archived';

  if (wo.status === 'completed') {
    // Set completion date if not already set
    if (!wo.completedOn)   wo.completedOn   = new Date().toLocaleDateString('en-US');
    if (!wo.dateCompleted) wo.dateCompleted = new Date().toLocaleDateString('en-US');
  } else if (reopening) {
    // Reopening — delete photo from Firebase Storage then clear all completion fields
    var oldPhotoUrl = wo.completedPhoto || '';
    deleteStoragePhoto(oldPhotoUrl);
    // Also clear local cache
    try {
      var ph = JSON.parse(localStorage.getItem('dlphotos') || '{}');
      delete ph[wo.id];
      localStorage.setItem('dlphotos', JSON.stringify(ph));
    } catch(e) {}
    localStorage.removeItem('dlphoto_' + wo.id);
    wo.completedOn              = '';
    wo.dateCompleted            = '';
    wo.completedBy              = '';
    wo.completedNotes           = '';
    wo.completedNotesOriginal   = '';
    wo.completedPhoto           = '';
  }

  // A data URL must not be written to Firestore (gsSave strips it to '').
  // Keep the placeholder so Save Changes doesn't erase an upload still in flight.
  if (wo.completedPhoto && String(wo.completedPhoto).indexOf('data:') === 0) {
    save();
    gsSave('workOrders', Object.assign({}, wo, { completedPhoto: '[uploading]' }));
  } else {
    saveAndSync('workOrders', wo);
  }
  document.getElementById('wo-detail-sheet')?.remove();
  toast('Work order saved ✓');
  var panel = document.getElementById('wo-community-panel');
  if (panel && window._woCommunity) { panel.remove(); openCommunityWO(window._woCommunity); }
  renderWorkOrders();
}

function deleteWO(woId) {
  if (!confirm('Delete this work order?')) return;
  state.workOrders = (state.workOrders || []).filter(function(w) { return w.id !== woId; });
  gsDelete('workOrders', woId);
  save();
  document.getElementById('wo-detail-sheet')?.remove();
  var panel = document.getElementById('wo-community-panel');
  if (panel && window._woCommunity) { panel.remove(); openCommunityWO(window._woCommunity); }
  renderWorkOrders();
  toast('Deleted ✓');
}

// ── Work Order Report ─────────────────────────────────────────────────────────
function openWOReport(community, filterType) {
  filterType = filterType || 'all';
  var allWOs = (state.workOrders||[]).filter(function(w){ return w.community===community && w.status!=='archived'; });
  var wos = filterType==='all' ? allWOs : allWOs.filter(function(w){ return w.type===filterType; });
  var completed = wos.filter(function(w){ return w.status==='completed'; });
  var open = wos.filter(function(w){ return !woIsOffActiveList(w); });

  var existing = document.getElementById('wo-report-sheet');
  if (existing) existing.remove();
  var sheet = document.createElement('div');
  sheet.id = 'wo-report-sheet';
  sheet.className = 'overlay open';
  sheet.style.zIndex = '600';

  var commE = community.replace(/'/g,"\\'");

  function pill(label, type, color) {
    var active = filterType === type;
    var cnt = allWOs.filter(function(w){ return (type==='all'||w.type===type) && w.status==='completed'; }).length;
    // Use data-wofilter attribute instead of inline onclick to avoid escaping issues
    return '<button data-wofilter="'+type+'" style="padding:6px 14px;border-radius:20px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;'
      +'border:2px solid '+(active?color:'var(--border2)')+';background:'+(active?'rgba(100,200,100,.12)':'var(--bg3)')+';color:'+(active?color:'var(--text3)')+';">'
      +label+' ('+cnt+')</button>';
  }

  function buildRows(list) {
    return list.map(function(w) {
      var crew = (state.crew||[]).find(function(c){ return c.id===w.assignedTo; });
      var typeIcon = w.type==='irrigation'?'&#x1F4A7;':'&#x1F33F;';
      var photo = getWOPhoto(w);
      return '<div style="background:var(--bg3);border-radius:12px;padding:14px;margin-bottom:10px;border-left:3px solid var(--green);">'
        +'<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">'
        +'<div><div style="font-weight:800;font-size:13px;">'+typeIcon+' #'+(w.woNumber||w.id.slice(-4))+' &middot; '+(w.ownerName||'')+'</div>'
        +'<div style="font-size:11px;color:var(--text3);">'+(w.address||'')+(w.village?' &middot; Village '+w.village:'')+'</div></div>'
        +'<span class="badge badge-green">&#x2713; Done</span></div>'
        +'<div style="font-size:12px;color:var(--text2);margin-bottom:6px;"><strong>'+(w.requestType||'')+'</strong>'+(w.details?': '+w.details:'')+'</div>'
        +(w.completedNotes?'<div style="font-size:12px;color:var(--text);margin:6px 0;padding:8px 10px;background:var(--bg2);border-radius:8px;border-left:2px solid var(--green);"><span style="font-size:10px;font-weight:700;color:var(--text3);display:block;margin-bottom:3px;">CREW NOTES</span>'+w.completedNotes+(w.completedNotesOriginal?'<span style="font-size:10px;color:var(--text4);display:block;font-style:italic;">Original: '+w.completedNotesOriginal+'</span>':'')+'</div>':'')
        +'<div style="font-size:11px;color:var(--text3);">Completed by '+(w.completedBy||(crew?crew.name:'Unknown'))+(w.completedOn?' &middot; '+fmtWODate(w.completedOn):'')+'</div>'
        +(photo?'<img src="'+photo+'" referrerpolicy="no-referrer" style="width:100%;border-radius:8px;max-height:180px;object-fit:cover;margin-top:8px;"/>'
          +'<div style="margin-top:8px;"><button onclick="dlPhotoFromBtn(this)" data-woid="'+w.id+'" style="width:100%;background:rgba(96,165,250,.15);color:var(--blue);border:1px solid rgba(96,165,250,.3);border-radius:8px;padding:8px;font-size:12px;font-weight:700;cursor:pointer;">&#x2B07; Download Photo</button></div>':'')
        +'</div>';
    }).join('');
  }

  var typeLabel = filterType==='landscape'?' &middot; Landscaping':filterType==='irrigation'?' &middot; Irrigation':'';

  sheet.innerHTML =
    '<div class="sheet" style="max-height:92dvh;max-height:92vh;">'
    +'<div class="sheet-hdr">'
      +'<div class="sheet-title">&#x1F4C4; '+community+' Report'+typeLabel+'</div>'
      +'<button onclick="document.getElementById(\'wo-report-sheet\').remove()" class="sheet-close">&#x2715;</button>'
    +'</div>'
    +'<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;">'
      +pill('All','all','var(--teal)')
      +pill('&#x1F33F; Landscaping','landscape','var(--green)')
      +pill('&#x1F4A7; Irrigation','irrigation','var(--blue)')
    +'</div>'
    +'<div style="display:flex;gap:8px;margin-bottom:14px;">'
      +'<div style="flex:1;background:var(--bg3);border-radius:10px;padding:12px;text-align:center;"><div style="font-size:24px;font-weight:800;color:var(--green);">'+completed.length+'</div><div style="font-size:11px;color:var(--text3);">Completed</div></div>'
      +'<div style="flex:1;background:var(--bg3);border-radius:10px;padding:12px;text-align:center;"><div style="font-size:24px;font-weight:800;color:var(--red);">'+open.length+'</div><div style="font-size:11px;color:var(--text3);">Remaining</div></div>'
      +'<div style="flex:1;background:var(--bg3);border-radius:10px;padding:12px;text-align:center;"><div style="font-size:24px;font-weight:800;color:var(--teal);">'+wos.length+'</div><div style="font-size:11px;color:var(--text3);">Total</div></div>'
    +'</div>'
    +(completed.length
      ?'<div style="margin-bottom:10px;"><div class="sec-title">Completed Work Orders</div>'+buildRows(completed)+'</div>'
      :'<div style="text-align:center;color:var(--text4);font-size:13px;padding:24px;">No completed work orders'+(filterType!=='all'?' for this type':'')+'</div>')
    +(open.length
      ?'<div style="background:rgba(248,113,113,.08);border:1px solid rgba(248,113,113,.2);border-radius:12px;padding:12px;margin-bottom:14px;">'
        +'<div style="font-size:11px;color:var(--red);font-weight:700;margin-bottom:8px;">&#x23F3; '+open.length+' REMAINING</div>'
        +open.map(function(w){ return '<div style="font-size:12px;color:var(--text2);padding:4px 0;border-bottom:1px solid rgba(248,113,113,.1);">'+(w.type==='irrigation'?'&#x1F4A7;':'&#x1F33F;')+' #'+(w.woNumber||'')+' &middot; '+(w.ownerName||'')+' &mdash; '+(w.requestType||'')+'</div>'; }).join('')
        +'</div>':'')
    +'<div style="display:flex;gap:8px;flex-wrap:wrap;">'
      +'<button class="btn" data-wo-action="translate" style="background:rgba(96,165,250,.15);color:var(--blue);border:1px solid rgba(96,165,250,.3);">&#x1F310; Translate Notes</button>'
      +'<button class="btn btn-green" data-wo-action="pdf" style="flex:1;">&#x1F4C4; Export PDF</button>'
      +'<button class="btn" data-wo-action="excel" style="background:var(--bg3);color:var(--text2);">&#x1F4CA; Excel</button>'
    +'</div>'
    +'</div>';

  document.body.appendChild(sheet);

  // Wire up all buttons using JS event listeners — avoids inline onclick
  // escaping issues with community names containing quotes or special chars
  sheet.querySelectorAll('[data-wofilter]').forEach(function(btn) {
    btn.addEventListener('click', function() {
      openWOReport(community, btn.dataset.wofilter);
    });
  });
  var translateBtn = sheet.querySelector('[data-wo-action="translate"]');
  if (translateBtn) translateBtn.addEventListener('click', function() { translateAllWONotes(community); });
  var pdfBtn = sheet.querySelector('[data-wo-action="pdf"]');
  if (pdfBtn) pdfBtn.addEventListener('click', function() { exportWOPDF(community, filterType); });
  var excelBtn = sheet.querySelector('[data-wo-action="excel"]');
  if (excelBtn) excelBtn.addEventListener('click', function() { exportWOReport(community); });
}



function exportWOPDFDownload() {
  // Get the report content from the overlay
  var overlay = document.getElementById('pdf-print-overlay');
  if (!overlay) return;

  // Build a complete standalone HTML file
  var reportContent = overlay.querySelector('div[style*="max-width:720px"]');
  if (!reportContent) return;

  var html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>Work Order Report</title>' +
    '<style>' +
    'body{font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Arial,sans-serif;margin:0;padding:20px;background:#f9fafb;color:#111;}' +
    'img{max-width:100%;height:auto;}' +
    '@media print{body{padding:0;}}' +
    '</style></head><body>' +
    reportContent.outerHTML +
    '<div style="text-align:center;margin-top:20px;">' +
    '<button onclick="window.print()" style="background:#16a34a;color:#fff;border:none;border-radius:10px;padding:12px 28px;font-size:15px;font-weight:700;cursor:pointer;">🖨️ Print / Save as PDF</button>' +
    '</div>' +
    '</body></html>';

  var blob = new Blob([html], { type: 'text/html' });
  var url  = URL.createObjectURL(blob);
  var a    = document.createElement('a');
  a.href = url;
  a.download = 'WorkOrder_Report_' + Date.now() + '.html';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(function() { URL.revokeObjectURL(url); }, 5000);
  toast('Report downloaded — open the file to print/save as PDF');
}

function pdfClose() { var o=document.getElementById('pdf-print-overlay'); if(o)o.remove(); }

async function exportWOPDF(community, filterType) {
  filterType = filterType || 'all';
  var wos = (state.workOrders||[]).filter(function(w) {
    return w.community === community && w.status === 'completed'
      && (filterType === 'all' || w.type === filterType);
  });
  var open = (state.workOrders||[]).filter(function(w) {
    return w.community === community && !woIsOffActiveList(w)
      && (filterType === 'all' || w.type === filterType);
  });

  if (!wos.length && !open.length) { toast('No work orders to export'); return; }

  // Remove any existing print overlay
  var existing = document.getElementById('pdf-print-overlay');
  if (existing) existing.remove();

  // Pre-fetch all photos as base64 so the report is fully self-contained
  // This fixes iOS Safari CORS issues with Firebase Storage URLs in downloaded files
  toast('📄 Building report...');
  var photoCache = {};
  await Promise.all(wos.map(async function(w) {
    var url = getWOPhoto(w);
    if (!url || !url.startsWith('http')) return;
    try {
      var resp = await fetch(url, { mode: 'cors', referrerPolicy: 'no-referrer' });
      if (!resp.ok) return;
      var blob = await resp.blob();
      await new Promise(function(resolve) {
        var reader = new FileReader();
        reader.onload = function(e) { photoCache[w.id] = e.target.result; resolve(); };
        reader.onerror = function() { resolve(); };
        reader.readAsDataURL(blob);
      });
    } catch(e) {
      console.warn('Photo fetch failed for WO', w.woNumber, e.message);
    }
  }));

  var dateStr = new Date().toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric'});

  var overlay = document.createElement('div');
  overlay.id = 'pdf-print-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#f9fafb;overflow-y:auto;padding:24px;box-sizing:border-box;';

  var completedHTML = wos.map(function(w) {
    var crew = (state.crew||[]).find(function(c) { return c.id === w.assignedTo; });
    var typeIcon = w.type === 'irrigation' ? '💧 Irrigation' : '🌿 Landscaping';
    // Use pre-fetched base64 if available, fall back to URL
    var photoSrc = photoCache[w.id] || getWOPhoto(w);
    return '<div style="background:#fff;border-radius:12px;padding:16px;margin-bottom:16px;border:1px solid #e5e7eb;">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">' +
        '<div>' +
          '<div style="font-size:11px;color:#6b7280;font-weight:700;letter-spacing:1px;">' + typeIcon + '</div>' +
          '<div style="font-size:15px;font-weight:800;color:#111;">#' + (w.woNumber||'') + ' · ' + (w.ownerName||'—') + '</div>' +
          '<div style="font-size:12px;color:#6b7280;">' + (w.address||'') + (w.village ? ' · Village ' + w.village : '') + '</div>' +
        '</div>' +
        '<div style="background:#dcfce7;border-radius:8px;padding:4px 10px;font-size:11px;font-weight:800;color:#16a34a;">✓ COMPLETED</div>' +
      '</div>' +
      '<div style="font-size:13px;color:#374151;margin-bottom:6px;"><strong>' + (w.requestType||'') + '</strong>' + (w.details ? ': ' + w.details : '') + '</div>' +
      '<div style="font-size:11px;color:#6b7280;">Completed by ' + (w.completedBy||(crew?crew.name:'Unknown')) + (w.completedOn ? ' · ' + fmtWODate(w.completedOn) : '') + '</div>' +
      (w.completedNotes ? '<div style="font-size:11px;color:#6b7280;margin-top:4px;"><strong>Notes:</strong> ' + w.completedNotes + (w.completedNotesOriginal ? ' <em style="color:#9ca3af;font-size:10px;">(Original: ' + w.completedNotesOriginal + ')</em>' : '') + '</div>' : '') +
      (photoSrc
        ? '<img src="' + photoSrc + '" style="width:100%;max-height:320px;object-fit:cover;border-radius:8px;margin-top:10px;"/>' +
          '<div style="font-size:11px;color:#6b7280;text-align:center;margin-top:4px;">📱 Long press → Save to Photos &nbsp;|&nbsp; 💻 Right-click → Save Image</div>'
        : '<div style="background:#f3f4f6;border-radius:8px;padding:16px;text-align:center;color:#9ca3af;font-size:12px;margin-top:10px;">No photo attached</div>') +
    '</div>';
  }).join('');

  var openHTML = '';
  if (open.length) {
    openHTML = '<div style="margin-top:16px;"><h2 style="font-size:16px;font-weight:800;color:#dc2626;margin:0 0 12px;">⏳ Remaining (' + open.length + ')</h2>';
    open.forEach(function(w) {
      var typeIcon = w.type === 'irrigation' ? '💧' : '🌿';
      openHTML += '<div style="background:#fff;border-radius:10px;padding:12px;margin-bottom:8px;border:1px solid #e5e7eb;border-left:3px solid #dc2626;">' +
        '<div style="font-size:13px;font-weight:700;">' + typeIcon + ' #' + (w.woNumber||'') + ' · ' + (w.ownerName||'') + '</div>' +
        '<div style="font-size:11px;color:#6b7280;">' + (w.address||'') + ' · ' + (w.requestType||'') + '</div>' +
      '</div>';
    });
    openHTML += '</div>';
  }

  overlay.innerHTML =
    // Buttons (hidden on print)
    '<div id="pdf-btns" style="position:fixed;bottom:0;left:0;right:0;z-index:10000;background:#fff;border-top:2px solid #e5e7eb;padding:10px 16px;padding-bottom:calc(10px + env(safe-area-inset-bottom));display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">' +
      '<button onclick="exportWOPDFDownload()" style="background:#16a34a;color:#fff;border:none;border-radius:10px;padding:10px 18px;font-size:14px;font-weight:700;cursor:pointer;touch-action:manipulation;flex:1;max-width:180px;">⬇ Download</button>' +
      '<button onclick="pdfSaveAllPhotos()" style="background:#2563eb;color:#fff;border:none;border-radius:10px;padding:10px 18px;font-size:14px;font-weight:700;cursor:pointer;touch-action:manipulation;flex:1;max-width:180px;">⬇ Photos</button>' +
      '<button onclick="pdfClose()" style="background:#6b7280;color:#fff;border:none;border-radius:10px;padding:10px 18px;font-size:14px;font-weight:700;cursor:pointer;touch-action:manipulation;">✕ Close</button>' +
    '</div>' +
    '<div style="text-align:center;margin-bottom:16px;font-size:12px;color:#6b7280;">' +
      '📱 iPhone: tap Share (↑) → Print to save as PDF' +
    '</div>' +
    // Report header
    '<div style="max-width:720px;margin:0 auto;">' +
      '<div style="font-size:11px;font-weight:700;color:#6b7280;letter-spacing:1px;margin-bottom:4px;">WORK ORDER REPORT</div>' +
      '<div style="font-size:24px;font-weight:800;color:#111;margin-bottom:4px;">' + community + '</div>' +
      (filterType && filterType !== 'all' ?
        '<div style="display:inline-block;padding:4px 14px;border-radius:20px;font-size:12px;font-weight:800;margin-bottom:8px;' +
        (filterType==='irrigation'?'background:#dbeafe;color:#1d4ed8;':'background:#dcfce7;color:#15803d;') + '">' +
        (filterType==='irrigation'?'&#x1F4A7; Irrigation Only':'&#x1F33F; Landscaping Only') + '</div>' : '') +
      '<div style="font-size:13px;color:#6b7280;margin-bottom:20px;">Generated ' + dateStr + ' · Diamond Landscapes</div>' +
      '<div style="display:flex;gap:12px;margin-bottom:20px;">' +
        '<div style="flex:1;background:#fff;border-radius:10px;padding:14px;text-align:center;border:1px solid #e5e7eb;">' +
          '<div style="font-size:28px;font-weight:800;color:#16a34a;">' + wos.length + '</div>' +
          '<div style="font-size:11px;color:#6b7280;">Completed</div>' +
        '</div>' +
        '<div style="flex:1;background:#fff;border-radius:10px;padding:14px;text-align:center;border:1px solid #e5e7eb;">' +
          '<div style="font-size:28px;font-weight:800;color:#dc2626;">' + open.length + '</div>' +
          '<div style="font-size:11px;color:#6b7280;">Remaining</div>' +
        '</div>' +
        '<div style="flex:1;background:#fff;border-radius:10px;padding:14px;text-align:center;border:1px solid #e5e7eb;">' +
          '<div style="font-size:28px;font-weight:800;color:#374151;">' + (wos.length+open.length) + '</div>' +
          '<div style="font-size:11px;color:#6b7280;">Total</div>' +
        '</div>' +
      '</div>' +
      (wos.length ? '<h2 style="font-size:16px;font-weight:800;color:#374151;margin:0 0 12px;">✓ Completed Work Orders</h2>' + completedHTML : '') +
      openHTML +
      '<div style="margin-top:24px;padding-top:16px;border-top:1px solid #e5e7eb;font-size:11px;color:#9ca3af;text-align:center;">Diamond Landscapes · yourdiamondlawn.com · ' + dateStr + '</div>' +
    '</div>';

  document.body.appendChild(overlay);
}

function pdfSaveAllPhotos() {
  var imgs = document.querySelectorAll('#pdf-print-overlay img[data-wo]');
  if (!imgs.length) { toast('No photos found'); return; }
  toast('Saving ' + imgs.length + ' photo' + (imgs.length > 1 ? 's' : '') + '...');
  imgs.forEach(function(img, i) {
    setTimeout(function() {
      var a = document.createElement('a');
      a.href = img.src;
      a.download = (img.dataset.wo || 'photo') + '.jpg';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
    }, i * 700);
  });
}



function dlPhotoFromBtn(btn) {
  var woId = btn ? btn.dataset.woid : null;
  if (!woId) { toast('Could not find photo'); return; }
  var wo = (state.workOrders||[]).find(function(w) { return w.id === woId; });
  if (!wo || !getWOPhoto(wo)) { toast('No photo attached'); return; }
  var filename = 'WO_' + (wo.woNumber||wo.id.slice(-4)) + '_' + (wo.ownerName||'photo').replace(/[^a-zA-Z0-9]/g,'_');
  var a = document.createElement('a');
  a.href = getWOPhoto(wo);
  a.download = filename + '.jpg';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function downloadAllWOPhotos(community) {
  var completed = (state.workOrders||[]).filter(function(w) {
    return w.community === community && w.status === 'completed' && w.completedPhoto && w.completedPhoto.length > 10;
  });

  if (!completed.length) { toast('No photos to download'); return; }

  // Download each photo one by one with a small delay
  // (browsers block simultaneous downloads)
  toast('Downloading ' + completed.length + ' photo' + (completed.length>1?'s':'') + '...');

  completed.forEach(function(w, i) {
    setTimeout(function() {
      var a = document.createElement('a');
    a.href = getWOPhoto(w) || '';
      a.download = 'WO_' + (w.woNumber || w.id.slice(-4)) + '_' + (w.ownerName||'photo').replace(/\s+/g,'_') + '.jpg';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }, i * 600); // 600ms between each download
  });
}

function exportWOReport(community) {
  if (typeof XLSX === 'undefined') { toast('Export not available offline'); return; }
  var wos = (state.workOrders || []).filter(function(w) { return w.community === community && w.status !== 'archived'; });
  var wb = XLSX.utils.book_new();

  var rows = [['WO #','Type','Date','Address','Village','Owner','Request Type','Details','Assigned To','Status','Completed On','Completed By','Has Photo']];
  wos.forEach(function(w) {
    var crew = (state.crew || []).find(function(c) { return c.id === w.assignedTo; });
    rows.push([
      w.woNumber||'', w.type==='irrigation'?'Irrigation':'Landscaping',
      w.date||'', w.address||'', w.village||'', w.ownerName||'',
      w.requestType||'', w.details||'',
      crew ? crew.name : 'Unassigned',
      w.status==='completed' ? 'Completed' : w.status==='in_progress' ? 'In Progress' : 'Open',
      w.completedOn||'', w.completedBy||'',
      w.completedPhoto ? 'Yes' : 'No'
    ]);
  });

  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), community.slice(0,31));
  XLSX.writeFile(wb, 'WorkOrders_' + community.replace(/[^a-zA-Z0-9]/g,'_') + '_' + new Date().toISOString().slice(0,10) + '.xlsx');
  toast('Report exported ✓');
}

// ── Crew Work Orders ──────────────────────────────────────────────────────────
function selectCrewWOCommunity(community) {
  window._crewWOSelectedCommunity = community;
  window._crewWOVillage = ''; // reset village filter when switching communities
  window._crewWOType = '';
  renderCrewWorkOrders();
}
function backToCrewWOCommunities() {
  window._crewWOSelectedCommunity = '';
  window._crewWOVillage = '';
  window._crewWOType = '';
  renderCrewWorkOrders();
}

function renderCrewWorkOrders() {
  var el = document.getElementById('wo-crew-list');
  if (!el) return;
  var crewId = state.loggedInCrewId;
  var crew = crewId ? (state.crew||[]).find(function(c){return c.id===crewId;}) : null;
  if (!crewId) {
    el.innerHTML = '<div class="card" style="text-align:center;color:var(--text4);font-size:13px;padding:24px;">Log in as a crew member to see your work orders</div>';
    return;
  }
  var allWOs = (typeof LangDisplay !== 'undefined' && LangDisplay.commercialWorkOrders)
    ? LangDisplay.commercialWorkOrders(state.workOrders || [])
    : (state.workOrders || []);
  var titleEl = document.getElementById('wo-crew-title');
  var refreshEl = document.getElementById('wo-crew-refresh');
  if (titleEl) titleEl.textContent = t('My Work Orders');
  if (refreshEl) refreshEl.textContent = '↺ ' + t('Refresh');
  var myCommunities = [];
  allWOs.forEach(function(w){
    if(w.assignedTo===crewId&&w.community&&!myCommunities.includes(w.community)) myCommunities.push(w.community);
  });
  var myWOsAll = allWOs.filter(function(w){
    if(woIsOffActiveList(w)) return false;
    if(w.assignedTo===crewId) return true;
    if(crew&&w.assignedTo===crew.name) return true;
    // Always show General Team WOs — any crew member can action them
    if(w.assignedTo==='__team__') return true;
    return false;
  });
  var doneWOsAll = allWOs.filter(function(w){
    if(w.status!=='completed') return false;
    if(w.completedBy===(crew?crew.name:'')) return true;
    if(w.assignedTo===crewId) return true;
    if(w.assignedTo==='__team__') return true;
    return false;
  }).slice(-20);

  if (!myWOsAll.length && !doneWOsAll.length) {
    el.innerHTML = '<div class="card" style="text-align:center;padding:32px;"><div style="font-size:40px;margin-bottom:12px;">&#x2705;</div><div style="font-weight:700;font-size:15px;">' + t('All caught up!') + '</div><div style="font-size:13px;color:var(--text3);margin-top:6px;">' + t('No work orders assigned to you') + '</div></div>';
    return;
  }

  // ── Community selection gate ──────────────────────────────────────────
  // Crew picks a community first, then only sees that community's work
  // orders — instead of one long mixed list across every property/HOA.
  var selectedCommunity = window._crewWOSelectedCommunity || '';
  if (!selectedCommunity) {
    var commCounts = {};
    myWOsAll.forEach(function(w){
      var c = w.community || 'No Community Set';
      if (!commCounts[c]) commCounts[c] = { open: 0, done: 0 };
      commCounts[c].open++;
    });
    doneWOsAll.forEach(function(w){
      var c = w.community || 'No Community Set';
      if (!commCounts[c]) commCounts[c] = { open: 0, done: 0 };
      commCounts[c].done++;
    });
    var commNames = Object.keys(commCounts).sort(function(a,b){ return commCounts[b].open - commCounts[a].open; });
    var html = '<div style="font-size:13px;color:var(--text3);margin-bottom:14px;">' + t('Select a community to see its work orders') + '</div>';
    html += commNames.map(function(c) {
      var counts = commCounts[c];
      return '<button onclick="selectCrewWOCommunity(\'' + c.replace(/'/g,"\\'") + '\')" style="width:100%;text-align:left;background:var(--bg3);border:1px solid var(--border2);border-radius:12px;padding:14px 16px;margin-bottom:8px;cursor:pointer;display:flex;justify-content:space-between;align-items:center;">'
        + '<div style="font-weight:700;font-size:14px;color:var(--text);">🏘️ ' + c + '</div>'
        + '<div style="display:flex;align-items:center;gap:8px;">'
          + (counts.open ? '<span class="badge badge-red">' + counts.open + ' ' + t('Open') + '</span>' : '')
          + '<i class="ti ti-chevron-right" style="font-size:16px;color:var(--text3);"></i>'
        + '</div>'
      + '</button>';
    }).join('');
    el.innerHTML = html;
    return;
  }

  var myWOs  = myWOsAll.filter(function(w){ return (w.community || 'No Community Set') === selectedCommunity; });
  var doneWOs = doneWOsAll.filter(function(w){ return (w.community || 'No Community Set') === selectedCommunity; });

  var vf = window._crewWOVillage || '';
  var tf = window._crewWOType || '';
  var villages = [];
  myWOs.forEach(function(w){var v=(w.village||'').toString().trim();if(v&&!villages.includes(v))villages.push(v);});
  villages.sort(function(a,b){return (parseInt(a)||0)-(parseInt(b)||0);});
  var filteredWOs = myWOs
    .filter(function(w){ return !vf || (w.village||'').toString().trim()===vf; })
    .filter(function(w){ return !tf || w.type===tf; });
  var filteredDoneWOs = doneWOs
    .filter(function(w){ return !tf || w.type===tf; });
  var html = '<button onclick="backToCrewWOCommunities()" style="background:none;border:none;color:var(--blue);font-size:13px;font-weight:700;cursor:pointer;padding:0;margin-bottom:12px;display:flex;align-items:center;gap:5px;">'
    + '<i class="ti ti-chevron-left" style="font-size:15px;"></i> ' + t('All Communities')
  + '</button>'
  + '<div style="font-size:16px;font-weight:800;margin-bottom:12px;">🏘️ ' + selectedCommunity + '</div>';

  // Type filter pills — always visible
  html += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">';
  html += '<button class="pill'+(tf===''?' active':'')+'" onclick="window._crewWOType=\'\';renderCrewWorkOrders()">' + t('All') + ' ('+myWOs.length+')</button>';
  var landCount = myWOs.filter(function(w){return w.type!=='irrigation';}).length;
  var irrCount  = myWOs.filter(function(w){return w.type==='irrigation';}).length;
  if (landCount) html += '<button class="pill'+(tf==='landscape'?' active':'')+'" onclick="window._crewWOType=\'landscape\';renderCrewWorkOrders()">🌿 ' + t('Landscape') + ' ('+landCount+')</button>';
  if (irrCount)  html += '<button class="pill'+(tf==='irrigation'?' active':'')+'" onclick="window._crewWOType=\'irrigation\';renderCrewWorkOrders()">💧 ' + t('Irrigation') + ' ('+irrCount+')</button>';
  html += '</div>';

  // Village filter pills — only show if multiple villages
  if (villages.length > 1) {
    html += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;">';
    html += '<button class="pill'+(!vf?' active':'')+'" onclick="window._crewWOVillage=\'\';renderCrewWorkOrders()">' + t('All Villages') + '</button>';
    villages.forEach(function(v){
      var cnt=myWOs.filter(function(w){return (w.village||'').toString().trim()===v;}).length;
      html += '<button class="pill'+(vf===v?' active':'')+'" onclick="window._crewWOVillage=\''+v+'\';renderCrewWorkOrders()">V'+v+' ('+cnt+')</button>';
    });
    html += '</div>';
  }
  if (filteredWOs.length) {
    html += '<div class="sec-title">' + t('Assigned to Me') + ' ('+filteredWOs.length+(vf?' &middot; ' + t('Village') + ' '+vf:'')+(tf?' &middot; '+(tf==='irrigation'?'💧 '+t('Irrigation'):'🌿 '+t('Landscape')):'')+')</div>';
    filteredWOs.forEach(function(w){
      var typeIcon=w.type==='irrigation'?'&#x1F4A7;':'&#x1F33F;';
      var statusColor=w.status==='in_progress'?'yellow':'red';
      var isTeam=w.assignedTo==='__team__';
      html+='<div class="card" style="margin-bottom:10px;cursor:pointer;border-left:3px solid var(--'+statusColor+');" onclick="openCrewWODetail(\''+w.id+'\')">'
        +'<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:6px;">'
        +'<div style="flex:1;min-width:0;">'
        +'<div style="font-weight:800;font-size:14px;">'+typeIcon+' #'+(w.woNumber||w.id.slice(-4))+' &middot; '+(w.ownerName||'')+'</div>'
        +'<div style="font-size:12px;color:var(--text3);">'+(w.address||'')
        +(w.village?' <span style="background:rgba(96,165,250,.15);color:var(--blue);font-weight:700;font-size:11px;padding:1px 6px;border-radius:6px;">V'+w.village+'</span>':'')
        +'</div></div>'
        +'<div style="display:flex;flex-direction:column;align-items:flex-end;gap:3px;">'
        +'<span class="badge badge-'+statusColor+'">'+(w.status==='in_progress'?t('In Progress'):t('Open'))+'</span>'
        +(isTeam?'<span style="font-size:10px;color:var(--blue);font-weight:700;">&#x1F465; '+t('Team')+'</span>':'')
        +'</div></div>'
        +'<div style="font-size:12px;color:var(--text2);"><strong>'+((typeof LangDisplay!=='undefined'?LangDisplay.woField(w,'requestType','requestTypeEs'):w.requestType)||'')+'</strong>'+(function(){ var d=(typeof LangDisplay!=='undefined'?LangDisplay.woField(w,'details','detailsEs'):(w.details||'')); return d?': '+d.slice(0,80)+(d.length>80?'&hellip;':''):''; })()+'</div>'
        +(w.community?'<div style="font-size:11px;color:var(--text4);margin-top:3px;">'+w.community+'</div>':'')
        +(w.dueDate?'<div style="font-size:11px;color:var(--red);margin-top:4px;font-weight:700;">&#x23F0; '+t('Due:')+' '+w.dueDate+'</div>':'')
        +'<div style="margin-top:10px;"><button class="btn btn-green" style="font-size:12px;padding:8px 14px;" onclick="event.stopPropagation();openCrewWOComplete(\''+w.id+'\')">&#x1F4F7; '+t('Complete with Photo')+'</button></div>'
        +'</div>';
    });
  } else if (vf) {
    html+='<div style="text-align:center;color:var(--text4);padding:20px;font-size:13px;">' + t('No open WOs for Village') + ' '+vf+'</div>';
  }
  if (filteredDoneWOs.length) {
    html+='<div class="sec-title" style="margin-top:16px;">' + t('Recently Completed') + '</div>';
    filteredDoneWOs.forEach(function(w){
      var typeIcon=w.type==='irrigation'?'&#x1F4A7;':'&#x1F33F;';
      html+='<div class="card-flat" style="margin-bottom:8px;border-left:3px solid var(--green);cursor:pointer;" onclick="openCrewWODetail(\''+w.id+'\')">'
        +'<div style="display:flex;justify-content:space-between;align-items:center;">'
        +'<div><div style="font-weight:700;font-size:13px;">'+typeIcon+' #'+(w.woNumber||'')+' &middot; '+(w.ownerName||'')+(w.village?' <span style="color:var(--blue);font-size:11px;">V'+w.village+'</span>':'')+'</div>'
        +'<div style="font-size:11px;color:var(--text3);">'+(w.completedBy?'&#x2713; '+w.completedBy+' &middot; ':'')+fmtWODate( w.completedOn||w.dateCompleted||'')+'</div></div>'
        +'<span class="badge badge-green">&#x2713; ' + t('Done') + '</span></div>'
        +(typeof getWOPhoto==='function'&&getWOPhoto(w)?'<img src="'+getWOPhoto(w)+'" style="width:100%;border-radius:8px;max-height:120px;object-fit:cover;margin-top:8px;"/>':'')
        +'</div>';
    });
  }
  el.innerHTML = html;
}

// ── Crew complete work order (requires photo) ────────────────────────────────
function crewWODetailClose() {
  var s = document.getElementById('crew-wo-detail-sheet');
  if (s) s.remove();
}



function crewResolveFlag(flagId, propId) {
  // Close the crew flags sheet first
  crewPropFlagsClose();
  // Open the standard resolve sheet (it already handles photo + ImgBB upload)
  resolveFlag(flagId, propId);
}

function crewPropFlagsClose() { var s=document.getElementById('crew-prop-flags-sheet'); if(s)s.remove(); }

function openManagerFlagDetail(propId) {
  var prop  = (state.properties||[]).find(function(p){return p.id===propId;});
  var flags = (state.flags||[]).filter(function(f){return f.propId===propId&&!f.resolved;});
  if (!flags.length) { toast('No open flags'); return; }

  var ex = document.getElementById('mgr-flag-detail-sheet'); if(ex) ex.remove();
  var sheet = document.createElement('div');
  sheet.id = 'mgr-flag-detail-sheet';
  sheet.className = 'custom-sheet-backdrop';
  sheet.style.cssText = 'position:fixed;inset:0;z-index:99000;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center;';

  var rows = flags.map(function(f) {
    var photo = getFlagPhoto(f);
    return '<div style="background:var(--bg3);border-radius:12px;padding:14px;margin-bottom:10px;border-left:3px solid var(--red);">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">'
        + '<div style="display:flex;align-items:center;gap:8px;">'
          + '<span class="badge badge-red">' + (f.priority||'Medium') + '</span>'
          + '<span style="font-size:13px;font-weight:700;color:var(--text);">' + (f.service||'Issue') + '</span>'
        + '</div>'
        + '<span style="font-size:11px;color:var(--text4);">' + (f.date||'') + '</span>'
      + '</div>'
      + '<div style="font-size:14px;color:var(--text2);margin-bottom:8px;line-height:1.5;">' + (f.note||'No description') + '</div>'
      + (photo ? '<img src="' + photo + '" referrerpolicy="no-referrer" onclick="openPhoto(\'' + photo + '\',\'Flag Photo\')" style="width:100%;height:auto;border-radius:8px;margin-bottom:10px;cursor:zoom-in;display:block;"/>' : '')
      + '<div style="font-size:11px;color:var(--text4);">Reported by ' + (f.by||'Team') + '</div>'
    + '</div>';
  }).join('');

  sheet.innerHTML = '<div class="custom-sheet" style="width:100%;max-width:480px;background:var(--bg2);border-radius:20px 20px 0 0;max-height:85vh;overflow-y:auto;-webkit-overflow-scrolling:touch;">'
    + '<div style="display:flex;align-items:center;justify-content:space-between;padding:16px 16px 12px;border-bottom:1px solid var(--border);position:sticky;top:0;background:var(--bg2);border-radius:20px 20px 0 0;">'
      + '<div>'
        + '<div style="font-size:16px;font-weight:800;color:var(--red);">⚑ Open Flags</div>'
        + '<div style="font-size:12px;color:var(--text3);margin-top:2px;">' + (prop?prop.name:'') + ' · ' + flags.length + ' open</div>'
      + '</div>'
      + '<button onclick="document.getElementById(\'mgr-flag-detail-sheet\').remove()" style="width:30px;height:30px;background:var(--bg3);border:1px solid var(--border2);border-radius:8px;color:var(--text2);cursor:pointer;font-size:16px;">✕</button>'
    + '</div>'
    + '<div style="padding:14px;">' + rows + '</div>'
  + '</div>';

  sheet.addEventListener('click', function(e){ if(e.target===sheet) sheet.remove(); });
  document.body.appendChild(sheet);
  setTimeout(function() { patchFirebaseImages(sheet); }, 150);
}

function openCrewPropFlags(propId) {
  var prop  = (state.properties||[]).find(function(p) { return p.id === propId; });
  var flags = (state.flags||[]).filter(function(f) { return f.propId === propId && !f.resolved; });
  if (!flags.length) { toast('No open flags'); return; }

  var existing = document.getElementById('crew-prop-flags-sheet');
  if (existing) existing.remove();

  var sheet = document.createElement('div');
  sheet.id = 'crew-prop-flags-sheet';
  sheet.className = 'custom-sheet-backdrop';
  sheet.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center;';
  document.body.appendChild(sheet);

  var _spanish = getCrewLang() === 'es';

  function render() {
    var rows = flags.map(function(f) {
      var photo = getFlagPhoto(f);
      var note  = _spanish ? translateTextToSpanish(f.note||'') : (f.note||'');
      var svc   = _spanish ? translateTextToSpanish(f.service||'') : (f.service||'');
      return '<div style="background:var(--bg3);border-radius:12px;padding:14px;margin-bottom:10px;border-left:3px solid var(--red);">'
        + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">'
          + '<div style="display:flex;align-items:center;gap:8px;">'
            + '<span class="badge badge-red">' + (f.priority||'Medium') + '</span>'
            + '<span style="font-size:13px;color:var(--text);font-weight:700;">' + svc + '</span>'
          + '</div>'
          + '<div style="font-size:11px;color:var(--text4);">' + (f.date||'') + '</div>'
        + '</div>'
        + '<div style="font-size:14px;color:var(--text2);margin-bottom:8px;line-height:1.5;">' + note + '</div>'
        + (photo
          ? '<div style="margin-bottom:10px;border-radius:10px;overflow:hidden;cursor:zoom-in;" onclick="openPhoto(\'' + photo + '\',\'Flag Photo\')">'
              + '<img src="' + photo + '" referrerpolicy="no-referrer" style="width:100%;height:auto;display:block;border-radius:10px;"/>'
              + '<div style="font-size:10px;color:var(--text3);text-align:center;padding:4px 0;">Tap to view full size</div>'
            + '</div>'
          : '')
        + '<div style="font-size:11px;color:var(--text4);margin-bottom:10px;">Reported by ' + (f.by||'Team') + '</div>'
        + '<button data-flagid="' + f.id + '" data-propid="' + f.propId + '" onclick="crewResolveFlag(this.dataset.flagid, this.dataset.propid)"'
          + ' style="width:100%;padding:12px;border-radius:10px;background:rgba(63,185,80,.15);color:var(--green);border:1px solid rgba(63,185,80,.3);font-size:14px;font-weight:700;cursor:pointer;">'
          + (_spanish ? '✓ Resolver Esta Bandera' : '✓ Resolve This Flag')
        + '</button>'
      + '</div>';
    }).join('');

    sheet.innerHTML = '<div class="custom-sheet" style="width:100%;max-width:480px;background:var(--bg2);border-radius:20px 20px 0 0;max-height:85vh;overflow-y:auto;-webkit-overflow-scrolling:touch;">'
      + '<div style="display:flex;align-items:center;justify-content:space-between;padding:16px 16px 12px;border-bottom:1px solid var(--border);position:sticky;top:0;background:var(--bg2);border-radius:20px 20px 0 0;">'
        + '<div>'
          + '<div style="font-size:16px;font-weight:800;color:var(--red);">⚑ ' + (_spanish ? 'Banderas Abiertas' : 'Open Flags') + '</div>'
          + '<div style="font-size:12px;color:var(--text3);margin-top:2px;">' + (prop ? prop.name : '') + ' · ' + flags.length + ' ' + (_spanish?'abiertas':'open') + '</div>'
        + '</div>'
        + '<div style="display:flex;gap:8px;align-items:center;">'
          + '<button id="flags-lang-btn" onclick="window._crewFlagsToggleSpanish()" style="font-size:11px;padding:5px 10px;background:' + (_spanish?'rgba(96,165,250,.15)':'var(--bg3)') + ';border:1px solid ' + (_spanish?'rgba(96,165,250,.3)':'var(--border2)') + ';border-radius:8px;color:' + (_spanish?'var(--blue)':'var(--text3)') + ';cursor:pointer;font-weight:600;">🇪🇸 ' + (_spanish?'English':'Español') + '</button>'
          + '<button onclick="document.getElementById(\'crew-prop-flags-sheet\').remove()" style="width:30px;height:30px;background:var(--bg3);border:1px solid var(--border2);border-radius:8px;color:var(--text2);cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center;">✕</button>'
        + '</div>'
      + '</div>'
      + '<div style="padding:14px;">' + rows + '</div>'
    + '</div>';
  }

  window._crewFlagsToggleSpanish = function() {
    _spanish = !_spanish;
    setCrewLang(_spanish ? 'es' : 'en');
    render();
  };

  // Tap backdrop to close
  sheet.addEventListener('click', function(e) { if (e.target === sheet) sheet.remove(); });

  render();
  setTimeout(function() { patchFirebaseImages(sheet); }, 150);
}

function openCrewWODetail(woId) {
  var wo = (state.workOrders || []).find(function(w) { return w.id === woId; });
  if (!wo) return;

  crewWODetailClose();

  var sheet = document.createElement('div');
  sheet.id = 'crew-wo-detail-sheet';
  sheet.className = 'overlay open';

  var typeIcon = wo.type === 'irrigation' ? '💧 Irrigation' : '🌿 Landscaping';
  var isCompleted = wo.status === 'completed';
  var requestText = (typeof LangDisplay !== 'undefined' ? LangDisplay.woField(wo, 'requestType', 'requestTypeEs') : (wo.requestType || ''));
  var detailText  = (typeof LangDisplay !== 'undefined' ? LangDisplay.woField(wo, 'details', 'detailsEs') : (wo.details || ''));
  var crewSpanish = (typeof getCrewLang === 'function' ? getCrewLang() === 'es' : true);

  var inner = document.createElement('div');
  inner.className = 'sheet';
  sheet.appendChild(inner);

  function buildContent(reqLabel, detailLabel, isSpanish) {
    inner.innerHTML =
      '<div class="sheet-hdr">' +
        '<div class="sheet-title" style="margin-bottom:0;">' + typeIcon + '</div>' +
        '<button onclick="crewWODetailClose()" class="sheet-close">✕</button>' +
      '</div>' +

      '<div style="background:var(--bg3);border-radius:12px;padding:12px;margin-bottom:12px;">' +
        '<div style="font-weight:800;font-size:15px;margin-bottom:4px;">#' + (wo.woNumber||wo.id.slice(-4)) + ' · ' + (wo.ownerName||'') + '</div>' +
        '<div style="font-size:13px;color:var(--text3);">' + (wo.address||'') + '</div>' +
        (wo.dueDate ? '<div style="font-size:12px;color:var(--red);font-weight:700;margin-top:4px;">⏰ ' + (isSpanish?'Vence: ':'Due: ') + wo.dueDate + '</div>' : '') +
        '<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--border);font-size:13px;">' +
          '<strong>' + reqLabel + '</strong>' +
          (detailLabel ? '<div style="font-size:12px;color:var(--text2);margin-top:4px;">' + detailLabel + '</div>' : '') +
        '</div>' +
      '</div>' +
      (window.residentRequestPhotoHtml ? window.residentRequestPhotoHtml(wo) : '') +
      (typeof woRefPhotosHtml === 'function' ? woRefPhotosHtml(wo, { manager: false, spanish: isSpanish, boxId: 'wo-ref-photos-crew' }) : '') +

      // Status badge
      (isCompleted ?
        '<div style="background:rgba(74,222,128,.1);border:1px solid rgba(74,222,128,.3);border-radius:10px;padding:10px 14px;margin-bottom:12px;display:flex;align-items:center;gap:8px;">' +
          '<span style="font-size:20px;">✅</span>' +
          '<div>' +
            '<div style="font-size:13px;font-weight:700;color:var(--green);">' + t('Completed') + '</div>' +
            '<div style="font-size:11px;color:var(--text3);">' + (wo.completedBy||'') + (wo.completedOn ? ' · ' + fmtWODate(wo.completedOn) : '') + '</div>' +
          '</div>' +
        '</div>' : '') +

      // Completion photo if exists
      (isCompleted && getWOPhoto(wo) ?
        '<img src="' + getWOPhoto(wo) + '" style="width:100%;border-radius:10px;margin-bottom:12px;max-height:200px;object-fit:cover;"/>' : '') +

      // Crew already sees one language. Offer a live translate only when this
      // note has no stored Spanish half.
      '<div id="wo-translate-status" style="display:none;text-align:center;font-size:12px;color:var(--text3);padding:8px;"></div>' +
      ((!isSpanish && crewSpanish && !(typeof LangDisplay !== 'undefined' && LangDisplay.pairFrom(wo.details || wo.requestType, wo.detailsEs || wo.requestTypeEs).es)) ?
      '<div style="display:flex;gap:8px;margin-bottom:12px;">' +
          '<button class="btn-sm" onclick="translateCrewWO()" style="flex:1;background:rgba(96,165,250,.15);color:var(--blue);border:1px solid rgba(96,165,250,.3);">🇲🇽 Traducir al Español</button>' +
      '</div>' : '') +

      // Action buttons
      (isCompleted ?
        // Completed — show edit options
        '<div style="background:var(--bg3);border-radius:12px;padding:12px;margin-bottom:12px;">' +
          '<div style="font-size:11px;font-weight:800;color:var(--text3);letter-spacing:1px;margin-bottom:10px;">' + t('EDIT COMPLETED WORK ORDER') + '</div>' +
          '<textarea id="crew-wo-edit-notes" class="inp" rows="2" placeholder="' + t('Add or edit notes...') + '" style="margin-bottom:10px;">' + (wo.completedNotes||'') + '</textarea>' +
          '<div style="display:flex;gap:8px;">' +
            '<button class="btn-sm" data-woid="' + woId + '" onclick="crewWOAddPhoto(this.dataset.woid)" style="flex:1;background:rgba(96,165,250,.15);color:var(--blue);border:1px solid rgba(96,165,250,.3);">📷 ' + t('Add Photo') + '</button>' +
            '<button class="btn-sm" data-woid="' + woId + '" onclick="crewWOSaveEdit(this.dataset.woid)" style="flex:1;background:rgba(74,222,128,.15);color:var(--green);border:1px solid rgba(74,222,128,.3);">💾 ' + t('Save Notes') + '</button>' +
            '<button class="btn-sm" data-woid="' + woId + '" onclick="crewWOReopenWO(this.dataset.woid)" style="background:rgba(248,113,113,.15);color:var(--red);border:1px solid rgba(248,113,113,.3);">↩ ' + t('Reopen') + '</button>' +
          '</div>' +
        '</div>' :
        // Not completed — show complete button
        '<button class="btn btn-green" data-woid="' + woId + '" onclick="crewWODetailClose();openCrewWOComplete(this.dataset.woid)">📷 ' + (isSpanish ? 'Completar con Foto' : 'Complete with Photo') + '</button>'
      );
  }

  var reqHtml = (typeof LangDisplay !== 'undefined') ? LangDisplay.noteHtml(wo.requestType, wo.requestTypeEs, { manager: false }) : requestText;
  var detHtml = (typeof LangDisplay !== 'undefined') ? LangDisplay.noteHtml(wo.details, wo.detailsEs, { manager: false }) : detailText;
  buildContent(reqHtml, detHtml, crewSpanish);
  document.body.appendChild(sheet);

  window.translateCrewWO = function() {
    var st = document.getElementById('wo-translate-status');
    if (st) { st.style.display='block'; st.textContent='⏳ Traduciendo...'; }
    var textToTranslate = requestText + (detailText ? '. ' + detailText : '');
    fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(textToTranslate) + '&langpair=en|es')
    .then(function(r){ return r.json(); })
    .then(function(data){
      var translated = data.responseData && data.responseData.translatedText;
      if (st) st.style.display='none';
      if (translated) {
        var parts = translated.split('. ');
        buildContent(parts[0]||translated, parts.slice(1).join('. '), true);
      }
    })
    .catch(function(){ if (st) { st.style.display='block'; st.style.color='var(--red)'; st.textContent='⚠ Translation unavailable'; } });
  };

  window.showCrewWOEnglish = function() { buildContent(requestText, detailText, false); };
}

function crewWOSaveEdit(woId) {
  var wo = (state.workOrders||[]).find(function(w){return w.id===woId;});
  if (!wo) return;
  var notes = document.getElementById('crew-wo-edit-notes')?.value || '';
  wo.completedNotes = notes;
  save();
  var slim = Object.assign({}, wo);
  if (slim.completedPhoto && slim.completedPhoto.startsWith('data:')) slim.completedPhoto = '[photo]';
  if (Array.isArray(slim.referencePhotos) && typeof WORefPhotos !== 'undefined' && WORefPhotos.sanitizeForSave) {
    slim.referencePhotos = WORefPhotos.sanitizeForSave(slim.referencePhotos);
  }
  gsSave('workOrders', slim);
  crewWODetailClose();
  renderCrewWorkOrders();
  toast('Notes saved ✓');
}

function crewWOAddPhoto(woId) {
  var fi = document.createElement('input');
  fi.type = 'file'; fi.accept = 'image/*';
  fi.style.cssText = 'position:fixed;top:-999px;left:-999px;opacity:0;';
  document.body.appendChild(fi);
  fi.addEventListener('change', function() {
    var file = fi.files && fi.files[0];
    fi.remove();
    if (!file) return;
    readFileAsDataUrl(file, function(dataUrl) {
      if (!dataUrl) {
        if (typeof showCrewWoError === 'function') showCrewWoError('Could not read that photo. Try taking a new one.', 'No se pudo leer esa foto. Tome una nueva.');
        else toast((typeof LangDisplay !== 'undefined' ? LangDisplay.uiMsg('Could not read photo', 'No se pudo leer la foto') : 'Could not read photo'));
        return;
      }
      compressPhoto(dataUrl, 1200, 0.90, function(compressed) {
        var wo = (state.workOrders||[]).find(function(w){return w.id===woId;});
        if (!wo) return;
        if (!compressed) {
          if (typeof showCrewWoError === 'function') showCrewWoError('The photo did not attach. Try again.', 'La foto no se adjuntó. Intente de nuevo.');
          return;
        }
        // Cache locally for instant display
        wo.completedPhoto = compressed;
        try {
          var ph = JSON.parse(localStorage.getItem('dlphotos') || '{}');
          ph[woId] = compressed;
          localStorage.setItem('dlphotos', JSON.stringify(ph));
        } catch(e) {}
        save();
        crewWODetailClose();
        openCrewWODetail(woId);
        // Upload to Firebase Storage
        var storagePath = 'photos/workOrders/' + woId + '_' + Date.now() + '.jpg';
        var gen = bumpWOPhotoGen(woId);
        uploadPhotoToStorage(compressed, storagePath,
          function(url) {
            if (_woPhotoGen[woId] !== gen) return;
            wo.completedPhoto = url;
            try {
              var ph2 = JSON.parse(localStorage.getItem('dlphotos') || '{}');
              ph2[woId] = url;
              localStorage.setItem('dlphotos', JSON.stringify(ph2));
            } catch(e) {}
            save();
            gsSave('workOrders', wo);
            toast('Photo uploaded ✓');
          },
          function(err) {
            console.warn('crewWOAddPhoto upload failed:', err);
            if (_woPhotoGen[woId] !== gen) return;
            gsSave('workOrders', wo);
            queuePendingPhoto({ kind:'wo', dataUrl:compressed, path:storagePath, recordId:woId, gen:gen });
            if (typeof showCrewWoError === 'function') {
              showCrewWoError('The completion photo did not upload. It is saved on this phone and will retry.', 'La foto de terminado no se subió. Quedó guardada en este teléfono y se reintentará.');
            }
          }
        );
      });
    });
  });
  fi.click();
}

function crewWOReopenWO(woId) {
  var wo = (state.workOrders||[]).find(function(w){return w.id===woId;});
  if (!wo) return;
  // Delete photo from Firebase Storage
  deleteStoragePhoto(wo.completedPhoto || '');
  // Clear local photo cache
  try {
    var ph = JSON.parse(localStorage.getItem('dlphotos') || '{}');
    delete ph[woId];
    localStorage.setItem('dlphotos', JSON.stringify(ph));
  } catch(e) {}
  localStorage.removeItem('dlphoto_' + woId);
  wo.status                 = 'open';
  wo.completedOn            = '';
  wo.dateCompleted          = '';
  wo.completedBy            = '';
  wo.completedPhoto         = '';
  wo.completedNotes         = '';
  wo.completedNotesOriginal = '';
  save();
  gsSave('workOrders', wo);
  crewWODetailClose();
  renderCrewWorkOrders();
  if (document.getElementById('wo-community-list')) renderWorkOrders();
  toast('Work order reopened');
}


function openCrewWOComplete(woId) {
  var wo = (state.workOrders || []).find(function(w) { return w.id === woId; });
  if (!wo) return;

  // Close detail sheet so crew doesn't see it again after completing
  crewWODetailClose();

  var sheet = document.createElement('div');
  sheet.id = 'crew-wo-complete-sheet';
  sheet.className = 'overlay open';

  sheet.innerHTML =
    '<div class="sheet">' +
      '<div class="sheet-hdr">' +
        '<div class="sheet-title">' + t('Complete Work Order') + '</div>' +
        '<button onclick="document.getElementById(\'crew-wo-complete-sheet\').remove()" class="sheet-close">&#x2715;</button>' +
      '</div>' +
      '<div style="background:var(--bg3);border-radius:12px;padding:12px;margin-bottom:14px;">' +
        '<div style="font-weight:700;font-size:14px;">#' + (wo.woNumber||'') + ' · ' + (wo.ownerName||'') + '</div>' +
        '<div style="font-size:12px;color:var(--text3);">' + ((typeof LangDisplay!=='undefined'?LangDisplay.woField(wo,'requestType','requestTypeEs'):wo.requestType)||'') + '</div>' +
      '</div>' +
      (typeof woRefPhotosHtml === 'function' ? woRefPhotosHtml(wo, { manager: false, boxId: 'wo-ref-photos-complete' }) : '') +
      '<div style="font-size:12px;color:' + (state.role==='manager'?'var(--text3)':'var(--red)') + ';font-weight:700;letter-spacing:1px;margin-bottom:6px;">📷 ' + (state.role==='manager'?'PHOTO (optional for managers)':t('PHOTO REQUIRED TO COMPLETE')) + '</div>' +
      '<label class="photo-zone" for="wo-photo-input" id="wo-photo-zone" style="margin-bottom:8px;padding:12px;position:relative;overflow:hidden;">' +
        '<div style="font-size:22px;margin-bottom:4px;">📷</div>' +
        '<div id="wo-photo-zone-label" style="font-size:12px;color:var(--text3);">' + t('Tap to take or choose a photo') + '</div>' +
        '<input type="file" id="wo-photo-input" accept="image/*" style="position:absolute;inset:0;opacity:0;width:100%;height:100%;"/>' +
      '</label>' +
      '<img id="wo-photo-preview" style="display:none;width:100%;border-radius:10px;margin-bottom:8px;max-height:140px;object-fit:cover;"/>' +
      '<textarea id="wo-complete-notes" class="inp" rows="2" placeholder="' + t('Completion notes (optional)...') + '" style="margin-bottom:10px;font-size:13px;"></textarea>' +
      '<div style="margin-bottom:10px;">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">' +
          '<div style="font-size:12px;font-weight:700;color:var(--text3);letter-spacing:1px;">🔧 ' + t('PARTS USED') + ' <span style="font-weight:400;color:var(--text4);font-size:11px;">(' + t('optional') + ')</span></div>' +
          '<button id="wo-parts-lang-btn" style="font-size:11px;padding:4px 10px;border-radius:8px;background:rgba(96,165,250,.12);border:1px solid rgba(96,165,250,.3);color:var(--blue);cursor:pointer;font-weight:700;">' + (getCrewLang()==='es' ? '🇺🇸 English' : '🇪🇸 Español') + '</button>' +
        '</div>' +
        '<div style="margin-bottom:8px;">' +
          '<input type="text" id="wo-parts-search" placeholder="🔍 ' + t('Search inventory...') + '" ' +
          'style="width:100%;background:var(--bg3);border:1px solid var(--border2);border-radius:10px;padding:8px 12px;color:var(--text);font-size:13px;box-sizing:border-box;"/>' +
        '</div>' +
        '<div id="wo-parts-results" style="margin-bottom:10px;max-height:160px;overflow-y:auto;"></div>' +
        '<div id="wo-parts-selected" style="display:flex;flex-direction:column;gap:6px;"></div>' +
      '</div>' +
      (state.role==='manager'
        ? '<button id="wo-complete-btn" class="btn btn-green">✓ Mark Complete</button>'
        : '<button id="wo-complete-btn" class="btn btn-green" style="opacity:.4;cursor:not-allowed;" disabled>📷 ' + t('Add photo to complete') + '</button>') +
    '</div>';

  document.body.appendChild(sheet);

  // Managers can submit immediately — photo is optional for them, so the
  // button is wired here rather than only inside the photo-upload callback.
  if (state.role === 'manager') {
    document.getElementById('wo-complete-btn').onclick = function() {
      submitCrewWOComplete(woId, '', _selectedParts);
    };
  }

  // Parts used state for this completion
  var _selectedParts = [];
  var _spanishMode = state.role !== 'manager' && typeof getCrewLang === 'function' && getCrewLang() === 'es';
  var _translationCache = {};

  function renderPartsSelected() {
    var el = document.getElementById('wo-parts-selected'); if (!el) return;
    if (!_selectedParts.length) { el.innerHTML = ''; return; }
    el.innerHTML = '<div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:6px;">SELECTED PARTS</div>'
      + _selectedParts.map(function(p,idx) {
          var displayName = (_spanishMode && _translationCache[p.itemId]) ? _translationCache[p.itemId] : p.name;
          return '<div style="display:flex;align-items:center;gap:8px;background:var(--bg3);border-radius:8px;padding:8px 10px;">'
            +'<div style="flex:1;font-size:13px;font-weight:700;">'+displayName+'</div>'
            +'<div style="display:flex;align-items:center;gap:6px;">'
            +'<button onclick="window._adjPart('+idx+',-1)" style="width:28px;height:28px;border-radius:6px;background:rgba(248,113,113,.15);border:1px solid rgba(248,113,113,.3);color:var(--red);font-weight:700;cursor:pointer;">−</button>'
            +'<span style="font-size:14px;font-weight:700;min-width:20px;text-align:center;">'+p.qty+'</span>'
            +'<button onclick="window._adjPart('+idx+',1)" style="width:28px;height:28px;border-radius:6px;background:rgba(74,222,128,.15);border:1px solid rgba(74,222,128,.3);color:var(--green);font-weight:700;cursor:pointer;">+</button>'
            +'</div>'
            +'<span style="font-size:11px;color:var(--text3);">'+p.unit+'</span>'
            +'<button onclick="window._removePart('+idx+')" style="padding:4px 8px;background:transparent;border:none;color:var(--text4);cursor:pointer;font-size:16px;">✕</button>'
            +'</div>';
        }).join('');
  }

  window._adjPart = function(idx, delta) {
    var p=_selectedParts[idx]; if(!p)return;
    var nq=Math.max(1,p.qty+delta);
    if(nq>p.maxQty){toast('Only '+p.maxQty+' in stock');return;}
    p.qty=nq; renderPartsSelected();
  };
  window._removePart = function(idx) { _selectedParts.splice(idx,1); renderPartsSelected(); };

  function renderPartsResults(query) {
    var el=document.getElementById('wo-parts-results'); if(!el)return;
    if(!query){el.innerHTML='';return;}
    var available=(state.inventory||[]).filter(function(i){
      var searchName = (_spanishMode && _translationCache[i.id]) ? _translationCache[i.id] : (i.name||'');
      return (+i.qty)>0
        && searchName.toLowerCase().includes(query.toLowerCase())
        &&!_selectedParts.find(function(p){return p.itemId===i.id;});
    });
    if(!available.length){el.innerHTML='<div style="font-size:12px;color:var(--text4);padding:8px;">No items found in stock</div>';return;}
    el.innerHTML=available.slice(0,8).map(function(i){
      var displayName = (_spanishMode && _translationCache[i.id]) ? _translationCache[i.id] : (i.name||'');
      return '<div data-part-id="'+i.id+'" style="display:flex;justify-content:space-between;align-items:center;padding:9px 12px;background:var(--bg3);border-radius:8px;margin-bottom:6px;cursor:pointer;border:1px solid var(--border);">'
        +'<div><div style="font-size:13px;font-weight:700;">'+displayName+'</div><div style="font-size:11px;color:var(--text3);">'+(i.category||'')+'</div></div>'
        +'<div style="text-align:right;"><div style="font-size:13px;font-weight:700;color:var(--green);">'+i.qty+'</div><div style="font-size:10px;color:var(--text4);">'+(i.unit||'units')+'</div></div>'
        +'</div>';
    }).join('');
    // Wire clicks via event delegation — avoids inline onclick escaping issues
    var resultsEl = document.getElementById('wo-parts-results');
    if (resultsEl && !resultsEl._wired) {
      resultsEl._wired = true;
      resultsEl.addEventListener('click', function(e) {
        var row = e.target.closest('[data-part-id]');
        if (row) window._selectPart(row.dataset.partId);
      });
    }
  }

  window._selectPart = function(itemId) {
    var item=(state.inventory||[]).find(function(i){return i.id===itemId;});
    if(!item)return;
    if(!_selectedParts.find(function(p){return p.itemId===itemId;})){
      _selectedParts.push({itemId:item.id,name:item.name,unit:item.unit||'units',qty:1,maxQty:+item.qty});
    }
    var inp=document.getElementById('wo-parts-search'); if(inp)inp.value='';
    document.getElementById('wo-parts-results').innerHTML='';
    renderPartsSelected();
  };

  // Spanish toggle
  var langBtn = document.getElementById('wo-parts-lang-btn');
  if (langBtn) {
    langBtn.addEventListener('click', function() {
      _spanishMode = !_spanishMode;
      langBtn.textContent = _spanishMode ? '🇺🇸 English' : '🇪🇸 Español';
      if (_spanishMode) translatePartsToSpanish();
      else {
        renderPartsResults(document.getElementById('wo-parts-search').value);
        renderPartsSelected();
      }
    });
  }
  function translatePartsToSpanish() {
    toast(t('Translating to Spanish...'));
    var toTranslate = (state.inventory||[]).filter(function(i){ return (+i.qty)>0 && !_translationCache[i.id]; });
    if (!toTranslate.length) { renderPartsResults((document.getElementById('wo-parts-search')||{}).value); renderPartsSelected(); return; }
    var done=0;
    toTranslate.forEach(function(item){
      translateToSpanish(item.name, function(spanish){
        _translationCache[item.id]=spanish; done++;
        if(done===toTranslate.length){ toast(t('Spanish ready')); renderPartsResults((document.getElementById('wo-parts-search')||{}).value); renderPartsSelected(); }
      });
    });
  }
  if (_spanishMode) translatePartsToSpanish();

  var partsInp=document.getElementById('wo-parts-search');
  if(partsInp) partsInp.addEventListener('input',function(){renderPartsResults(this.value);});


  // Wire photo input
  document.getElementById('wo-photo-input').onchange = function() {
    var file = this.files[0];
    if (!file) return;
    var zoneLabel = document.getElementById('wo-photo-zone-label');
    if (zoneLabel) zoneLabel.textContent = t('Preparing photo…');
    function photoFail(en, es) {
      if (zoneLabel) zoneLabel.textContent = t('Tap to take or choose a photo');
      if (typeof showCrewWoError === 'function') showCrewWoError(en, es);
      else toast((typeof LangDisplay !== 'undefined' ? LangDisplay.uiMsg(en, es) : (en || es || '')));
    }
    readFileAsDataUrl(file, function(dataUrl) {
      if (!dataUrl) {
        photoFail('Could not read that photo. Try taking a new one.', 'No se pudo leer esa foto. Tome una nueva.');
        return;
      }
      compressPhoto(dataUrl, 1200, 0.9, function(compressed) {
        var preview = document.getElementById('wo-photo-preview');
        var zone = document.getElementById('wo-photo-zone');
        var btn = document.getElementById('wo-complete-btn');
        if (!compressed || !preview || !zone || !btn) {
          photoFail('The photo did not attach. Try again.', 'La foto no se adjuntó. Intente de nuevo.');
          return;
        }
        preview.src = compressed;
        preview.style.display = 'block';
        zone.style.display = 'none';
        btn.disabled = false;
        btn.style.opacity = '1';
        btn.style.cursor = 'pointer';
        btn.textContent = '✓ Mark Complete';
        btn.onclick = function() { submitCrewWOComplete(woId, compressed, _selectedParts); };
      });
    });
  };
}



