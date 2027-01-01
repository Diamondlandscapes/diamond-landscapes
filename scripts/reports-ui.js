/* Diamond Landscapes — reports-ui
   Classic script, shared globals, no build step. Loaded from index.html. */
// ─── REPORTS ──────────────────────────────────────────────────────────────
const REPORT_RANGES = ['Today','This Week','This Month','All Time'];
let reportRange = 'Today';

function renderReports() {
  clearNotifBadge();
  // range pills
  document.getElementById('report-range-pills').innerHTML = REPORT_RANGES.map(function(r) {
    return '<button class="pill ' + (r===reportRange?'active':'') + '" onclick="setReportRange(\'' + r + '\')">'+r+'</button>';
  }).join('');

  const now = new Date();
  const dateEl = document.getElementById('report-date-label');
  if (dateEl) dateEl.textContent = now.toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'});

  const routes = state.routes  || [];
  const flags  = state.flags   || [];
  const crew   = state.crew    || [];
  const inv    = state.inventory || [];
  const eq     = (state.equipment || []).filter(function(e){ return !eqIsArchived(e); });
  const filteredRoutes = filterByRange(routes);

  // ── Summary stats ──────────────────────────────────────────────────────
  const totalStops     = filteredRoutes.reduce(function(a,r){ return a+(r.stops?r.stops.length:0); },0);
  const completedStops = filteredRoutes.reduce(function(a,r){ return a+(r.stops?r.stops.filter(function(s){return s.completed;}).length:0); },0);
  const pendingStops   = totalStops - completedStops;
  const openFlags      = flags.filter(function(f){ return !f.resolved; });
  const resolvedFlags  = flags.filter(function(f){ return f.resolved; });
  const completionPct  = totalStops ? Math.round((completedStops/totalStops)*100) : 0;

  var statsData = [
    { label:'Jobs Complete', val: completedStops+'/'+totalStops,  color:'var(--green)',  sub: completionPct+'% done' },
    { label:'Pending Tasks', val: pendingStops,                    color:'var(--yellow)', sub: 'across all routes' },
    { label:'Open Flags',    val: openFlags.length,                color:'var(--red)',    sub: resolvedFlags.length+' resolved' },
    { label:'Active Crew',   val: crew.length,                     color:'var(--teal)',   sub: 'team members' },
    { label:'Low Inventory', val: inv.filter(function(i){ return (+i.qty)<=(+i.lowAlert||5); }).length, color:'var(--orange)', sub: 'items to reorder' },
    { label:'Equipment Due', val: eq.filter(function(e){ return e.nextService&&daysUntil(e.nextService)<=14; }).length, color:'#9B59B6', sub: 'service in 14 days' },
  ];
  document.getElementById('report-stats').innerHTML = statsData.map(function(s) {
    return '<div class="card" style="margin-bottom:0;text-align:center;padding:14px 10px;">'
      +'<div style="font-size:26px;font-weight:800;color:'+s.color+';line-height:1;">'+s.val+'</div>'
      +'<div style="font-size:12px;font-weight:700;color:var(--text2);margin-top:4px;">'+s.label+'</div>'
      +'<div style="font-size:10px;color:var(--text4);margin-top:2px;">'+s.sub+'</div>'
      +'</div>';
  }).join('');

  // ── Alert banner ───────────────────────────────────────────────────────
  var alerts = [];
  if (openFlags.length) alerts.push('<div style="font-size:13px;margin-bottom:5px;">⚑ <strong>'+openFlags.length+' open flag'+(openFlags.length>1?'s':'')+'</strong> need attention</div>');
  var urgentFlags = openFlags.filter(function(f){ return f.priority==='Urgent'||f.priority==='High'; });
  if (urgentFlags.length) alerts.push('<div style="font-size:13px;margin-bottom:5px;color:var(--red);">🚨 <strong>'+urgentFlags.length+' High/Urgent</strong> priority flags unresolved</div>');
  var eqOverdue = eq.filter(function(e){ return e.nextService&&daysUntil(e.nextService)<0; });
  if (eqOverdue.length) alerts.push('<div style="font-size:13px;margin-bottom:5px;">🔧 <strong>'+eqOverdue.length+' piece'+(eqOverdue.length>1?'s':'')+' of equipment</strong> overdue for service</div>');
  var lowInv = inv.filter(function(i){ return (+i.qty)<=(+i.lowAlert||5); });
  if (lowInv.length) alerts.push('<div style="font-size:13px;margin-bottom:5px;">📦 <strong>'+lowInv.length+' inventory item'+(lowInv.length>1?'s':'')+'</strong> below reorder point</div>');
  var regExpiring = eq.filter(function(e){ return e.regExp&&daysUntil(e.regExp)<=30&&daysUntil(e.regExp)>=0; });
  if (regExpiring.length) alerts.push('<div style="font-size:13px;margin-bottom:5px;">📋 <strong>'+regExpiring.length+' vehicle</strong> registration'+(regExpiring.length>1?'s':'')+' expiring within 30 days</div>');

  var banner = document.getElementById('report-alert-banner');
  if (banner) {
    if (alerts.length) { banner.style.display='block'; document.getElementById('report-alerts-list').innerHTML=alerts.join(''); }
    else banner.style.display='none';
  }

  // ── Crew performance table ─────────────────────────────────────────────
  var crewTableEl = document.getElementById('report-crew-table');
  if (!crew.length) {
    if(crewTableEl) crewTableEl.innerHTML = '<div style="font-size:13px;color:var(--text4);">No crew members added yet</div>';
  } else {
    var crewRows = crew.map(function(c) {
      var myRoutes   = filteredRoutes.filter(function(r){ return r.crewId===c.id; });
      var myStops    = myRoutes.reduce(function(a,r){ return a+(r.stops?r.stops.length:0); },0);
      var myDone     = myRoutes.reduce(function(a,r){ return a+(r.stops?r.stops.filter(function(s){return s.completed;}).length:0); },0);
      var myPending  = myStops - myDone;
      var myOpenFlags= flags.filter(function(f){ return f.by===c.name&&!f.resolved; });
      var pct        = myStops ? Math.round((myDone/myStops)*100) : 0;
      var pctColor   = pct>=90?'var(--green)':pct>=60?'var(--yellow)':'var(--red)';
      return '<div style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr 1fr;gap:8px;align-items:center;padding:10px 12px;background:var(--bg3);border-radius:10px;margin-bottom:6px;">'
        +'<div style="display:flex;align-items:center;gap:10px;">'
        +'<div style="width:32px;height:32px;border-radius:50%;background:linear-gradient(135deg,var(--green3),var(--teal));display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;color:#fff;flex-shrink:0;">'+c.name[0].toUpperCase()+'</div>'
        +'<div><div style="font-weight:700;font-size:13px;">'+c.name+'</div><div style="font-size:11px;color:var(--text3);">'+c.role+'</div></div></div>'
        +'<div style="text-align:center;"><div style="font-weight:800;color:var(--green);font-size:15px;">'+myDone+'</div><div style="font-size:10px;color:var(--text4);">Done</div></div>'
        +'<div style="text-align:center;"><div style="font-weight:800;color:var(--yellow);font-size:15px;">'+myPending+'</div><div style="font-size:10px;color:var(--text4);">Pending</div></div>'
        +'<div style="text-align:center;"><div style="font-weight:800;color:'+pctColor+';font-size:15px;">'+pct+'%</div><div style="font-size:10px;color:var(--text4);">Rate</div></div>'
        +'<div style="text-align:center;"><div style="font-weight:800;color:'+(myOpenFlags.length?'var(--red)':'var(--text4)')+';font-size:15px;">'+myOpenFlags.length+'</div><div style="font-size:10px;color:var(--text4);">Flags</div></div>'
        +'</div>';
    }).join('');
    if(crewTableEl) crewTableEl.innerHTML =
      '<div style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr 1fr;gap:8px;padding:6px 12px;margin-bottom:4px;">'
      +'<div style="font-size:10px;color:var(--text4);font-weight:700;letter-spacing:.5px;">CREW MEMBER</div>'
      +'<div style="font-size:10px;color:var(--text4);font-weight:700;letter-spacing:.5px;text-align:center;">DONE</div>'
      +'<div style="font-size:10px;color:var(--text4);font-weight:700;letter-spacing:.5px;text-align:center;">PENDING</div>'
      +'<div style="font-size:10px;color:var(--text4);font-weight:700;letter-spacing:.5px;text-align:center;">RATE</div>'
      +'<div style="font-size:10px;color:var(--text4);font-weight:700;letter-spacing:.5px;text-align:center;">FLAGS</div>'
      +'</div>'+crewRows;
  }

  // ── Outstanding tasks ──────────────────────────────────────────────────
  var outstanding = filteredRoutes.filter(function(r){ return r.stops&&r.stops.some(function(s){return !s.completed;}); })
    .sort(function(a,b){ return (b.stops?b.stops.filter(function(s){return !s.completed;}).length:0)-(a.stops?a.stops.filter(function(s){return !s.completed;}).length:0); });
  var outEl = document.getElementById('report-outstanding');
  if(outEl) {
    if (!outstanding.length) {
      outEl.innerHTML = '<div style="font-size:13px;color:var(--green);text-align:center;padding:10px;">🎉 All tasks completed!</div>';
    } else {
      outEl.innerHTML = outstanding.map(function(r) {
        var assignedCrew = crew.find(function(c){ return c.id===r.crewId; });
        var pendingStops = r.stops?r.stops.filter(function(s){return !s.completed;}):[];
        var stopsHtml = pendingStops.map(function(s) {
          var prop = state.properties.find(function(p){ return p.id===s.propId; });
          var propFlags = flags.filter(function(f){ return f.propId===s.propId&&!f.resolved; });
          return '<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 10px;background:var(--bg4);border-radius:8px;margin-bottom:4px;">'
            +'<div><div style="font-size:13px;font-weight:700;">'+(prop?prop.name:'Unknown Property')+'</div>'
            +'<div style="font-size:11px;color:var(--text3);">'+(prop?prop.address||'':'')+'</div>'
            +(prop&&prop.services&&prop.services.length?'<div style="font-size:11px;color:var(--teal);margin-top:2px;">'+prop.services.slice(0,3).join(' · ')+(prop.services.length>3?'...':'')+'</div>':'')
            +'</div><div>'+(propFlags.length?'<span class="badge badge-red">⚑ '+propFlags.length+'</span>':'')+'</div></div>';
        }).join('');
        return '<div style="background:var(--bg3);border-radius:12px;padding:12px 14px;margin-bottom:8px;border-left:3px solid var(--yellow);">'
          +'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">'
          +'<div><div style="font-weight:800;font-size:14px;">'+r.name+'</div>'
          +'<div style="font-size:12px;color:var(--text3);margin-top:2px;">👷 '+(assignedCrew?assignedCrew.name:'Unassigned')+' · '+r.day+'</div></div>'
          +'<span class="badge badge-yellow">'+pendingStops.length+' pending</span></div>'
          +stopsHtml+'</div>';
      }).join('');
    }
  }

  // ── Stop Time Breakdown ────────────────────────────────────────────────
  var stopTimesEl = document.getElementById('report-stop-times');
  if (stopTimesEl) {
    var routesWithTimes = filteredRoutes.filter(function(r){
      return (r.stops||[]).some(function(s){ return s.completed && s.completedAtISO; });
    });

    if (!routesWithTimes.length) {
      stopTimesEl.innerHTML = '<div style="font-size:13px;color:var(--text4);text-align:center;padding:10px;">No completed stops with timestamps yet</div>';
    } else {
      stopTimesEl.innerHTML = routesWithTimes.map(function(r) {
        var crewM = crew.find(function(c){return c.id===r.crewId;});
        var durations = getRouteDurations(r);
        if (!durations.length) return '';

        var totalMin = durations.reduce(function(sum, d){ return sum + (d.duration||0); }, 0);
        var avgMin = durations.filter(function(d){return !d.isFirst&&d.duration!==null;}).length
          ? Math.round(totalMin / durations.filter(function(d){return !d.isFirst&&d.duration!==null;}).length)
          : null;
        var anyAssumedStart = durations.some(function(d){ return d.assumedStart; });

        var rows = durations.map(function(d, i) {
          var col = durationColor(d.duration);
          var subtitle = 'Done at ' + d.completedAt;
          if (d.isFirst) {
            subtitle += d.leftShopAt ? (' · left shop ' + d.leftShopAt) : ' · from 8:00 AM';
          }
          var breakdownLine = '';
          if (d.breakdown) {
            var parts = [];
            if (d.breakdown.wrapUpMin !== null && d.breakdown.wrapUpMin > 0) parts.push('⏸ ' + formatDuration(d.breakdown.wrapUpMin) + ' wrap-up');
            parts.push('🚗 ' + formatDuration(d.breakdown.driveMin) + ' drive');
            if (d.breakdown.workMin !== null) parts.push('🔧 ' + formatDuration(d.breakdown.workMin) + ' work');
            breakdownLine = '<div style="font-size:10px;color:var(--text4);margin-top:2px;">' + parts.join(' · ') + '</div>';
          }
          return '<div style="display:flex;align-items:center;gap:10px;padding:8px 10px;background:var(--bg3);border-radius:8px;margin-bottom:4px;">'
            + '<div style="width:22px;height:22px;border-radius:50%;background:' + (d.stop.completed?'var(--green3)':'var(--bg4)') + ';border:2px solid ' + (d.stop.completed?'var(--green)':'var(--border2)') + ';display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;color:#fff;flex-shrink:0;">' + (i+1) + '</div>'
            + '<div style="flex:1;min-width:0;">'
              + '<div style="font-size:13px;font-weight:700;">' + (d.prop?d.prop.name:'Unknown') + '</div>'
              + '<div style="font-size:11px;color:var(--text3);">' + subtitle + '</div>'
              + breakdownLine
            + '</div>'
            + '<div style="text-align:right;flex-shrink:0;">'
              + '<span style="font-size:13px;font-weight:700;color:' + col + ';">' + formatDuration(d.duration) + (d.isFirst && d.assumedStart ? '*' : '') + '</span>'
            + '</div>'
          + '</div>';
        }).join('');

        return '<div style="background:var(--bg2);border-radius:12px;padding:12px 14px;margin-bottom:10px;border:1px solid var(--border);">'
          + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">'
            + '<div>'
              + '<div style="font-weight:800;font-size:14px;">' + r.name + '</div>'
              + '<div style="font-size:11px;color:var(--text3);">' + (crewM?crewM.name:'Unassigned') + (avgMin?' · avg '+formatDuration(avgMin)+'/stop':'') + '</div>'
            + '</div>'
            + '<div style="text-align:right;">'
              + '<div style="font-size:11px;color:var(--text3);">Total time</div>'
              + '<div style="font-size:14px;font-weight:700;color:var(--blue);">' + formatDuration(totalMin) + '</div>'
            + '</div>'
          + '</div>'
          + rows
          + (anyAssumedStart ? '<div style="font-size:10px;color:var(--text4);margin-top:6px;padding:0 2px;">* no Navigate tap logged — assumes an 8:00 AM EST start</div>' : '')
        + '</div>';
      }).join('');
    }
  }

  // ── Open flags ─────────────────────────────────────────────────────────
  var flagCountEl = document.getElementById('report-open-flag-count');
  if(flagCountEl) flagCountEl.textContent = openFlags.length+' open';
  var openFlagsEl = document.getElementById('report-open-flags');
  if(openFlagsEl) {
    if (!openFlags.length) {
      openFlagsEl.innerHTML = '<div style="font-size:13px;color:var(--green);text-align:center;padding:10px;">✓ No open flags</div>';
    } else {
      var sorted = openFlags.slice().sort(function(a,b){ var o={Urgent:0,High:1,Medium:2,Low:3}; return (o[a.priority]||3)-(o[b.priority]||3); });
      openFlagsEl.innerHTML = '<div style="display:flex;flex-direction:column;gap:8px;">'
        + sorted.map(function(f) {
          var prop = state.properties.find(function(p){ return p.id===f.propId; });
          var borderColor = (f.priority==='Urgent'||f.priority==='High')?'var(--red)':'var(--yellow)';
          var badgeColor = PCOLORS[f.priority]||'yellow';
          var photo = getFlagPhoto(f);
          return '<div onclick="openReportFlag(\'' + f.id + '\')" style="display:flex;gap:12px;align-items:flex-start;padding:12px 14px;background:var(--bg3);border-radius:10px;border:1px solid var(--border);border-left:3px solid '+borderColor+';cursor:pointer;transition:background .1s;" onmouseover="this.style.background=\'var(--bg4)\'" onmouseout="this.style.background=\'var(--bg3)\'">'
            +'<div style="flex:1;min-width:0;">'
              +'<div style="display:flex;gap:6px;align-items:center;margin-bottom:4px;flex-wrap:wrap;">'
                +'<span class="badge badge-'+badgeColor+'">'+f.priority+'</span>'
                +'<span style="font-size:12px;color:var(--blue);font-weight:700;">'+f.service+'</span>'
              +'</div>'
              +'<div style="font-weight:700;font-size:14px;margin-bottom:2px;">'+(prop?prop.name:'Unknown Property')+'</div>'
              +'<div style="font-size:12px;color:var(--text2);line-height:1.4;margin-bottom:4px;">'+f.note+'</div>'
              +'<div style="font-size:11px;color:var(--text4);">Reported by '+(f.by||'—')+(f.date?' · '+f.date:'')+'</div>'
            +'</div>'
            +(photo?'<img src="'+photo+'" referrerpolicy="no-referrer" onclick="event.stopPropagation();openPhoto(\''+photo+'\',\'Flag Photo\')" onerror="this.style.display=\'none\'" style="width:60px;height:60px;border-radius:8px;object-fit:cover;flex-shrink:0;cursor:zoom-in;border:1px solid var(--border2);"/>':'')
          +'</div>';
        }).join('')
      + '</div>';
      setTimeout(function(){ patchFirebaseImages(openFlagsEl); }, 150);
    }
  }

  // ── Recently resolved ──────────────────────────────────────────────────
  var resolvedCountEl = document.getElementById('report-resolved-count');
  if(resolvedCountEl) resolvedCountEl.textContent = resolvedFlags.length+' resolved';
  var resolvedEl = document.getElementById('report-resolved-flags');
  if(resolvedEl) {
    var todayStr = new Date().toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
    var todayResolved = resolvedFlags.filter(function(f){ return f.resolveDate === todayStr; });
    var recentResolved = resolvedFlags.filter(function(f){ return f.resolveDate !== todayStr; }).slice(-10).reverse();

    if (!resolvedFlags.length) {
      resolvedEl.innerHTML = '<div style="font-size:13px;color:var(--text4);text-align:center;padding:10px;">No resolved flags yet</div>';
    } else {
      var html = '';
      if (todayResolved.length) {
        html += '<div style="font-size:10px;font-weight:700;color:var(--green);letter-spacing:1.5px;text-transform:uppercase;margin-bottom:8px;">✓ Resolved Today (' + todayResolved.length + ')</div>';
        html += '<div style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px;">'
          + todayResolved.map(function(f){ return buildResolvedFlagRow(f, true); }).join('')
        + '</div>';
      }
      if (recentResolved.length) {
        html += '<div style="font-size:10px;font-weight:700;color:var(--text3);letter-spacing:1.5px;text-transform:uppercase;margin-bottom:8px;">Recent</div>';
        html += '<div style="display:flex;flex-direction:column;gap:8px;">'
          + recentResolved.map(function(f){ return buildResolvedFlagRow(f, false); }).join('')
        + '</div>';
      }
      resolvedEl.innerHTML = html;
      setTimeout(function(){ patchFirebaseImages(resolvedEl); }, 150);
    }
  }

  function buildResolvedFlagRow(f, isToday) {
    var prop = state.properties.find(function(p){ return p.id===f.propId; });
    var photo = getFlagPhoto(f);
    var resolvePhoto = getFlagResolvePhoto(f);
    return '<div style="display:flex;gap:12px;align-items:flex-start;padding:12px 14px;background:var(--bg3);border-radius:10px;border:1px solid var(--border);border-left:3px solid var(--green);">'
      +'<div style="flex:1;min-width:0;">'
        +'<div style="display:flex;gap:6px;align-items:center;margin-bottom:4px;">'
          +'<span class="badge badge-green">✓ Resolved</span>'
          +'<span style="font-size:12px;color:var(--text3);">'+f.service+'</span>'
        +'</div>'
        +'<div style="font-weight:700;font-size:14px;margin-bottom:2px;">'+(prop?prop.name:'Unknown')+'</div>'
        +'<div style="font-size:12px;color:var(--text2);line-height:1.4;margin-bottom:4px;">'+f.note+'</div>'
        +(f.resolveNote?'<div style="font-size:11px;color:var(--green);margin-bottom:4px;font-style:italic;">"'+f.resolveNote+'"</div>':'')
        +'<div style="font-size:11px;color:var(--text4);">'
          +(f.resolvedBy?'by '+f.resolvedBy+' · ':'')
          +(f.resolveDate||'')
        +'</div>'
      +'</div>'
      +'<div style="display:flex;flex-direction:column;gap:4px;">'
        +(photo?'<img src="'+photo+'" referrerpolicy="no-referrer" onclick="openPhoto(\''+photo+'\',\'Issue Photo\')" onerror="this.style.display=\'none\'" style="width:52px;height:52px;border-radius:7px;object-fit:cover;cursor:zoom-in;"/>':'')
        +(resolvePhoto?'<img src="'+resolvePhoto+'" referrerpolicy="no-referrer" onclick="openPhoto(\''+resolvePhoto+'\',\'Resolution Photo\')" onerror="this.style.display=\'none\'" style="width:52px;height:52px;border-radius:7px;object-fit:cover;cursor:zoom-in;border:2px solid var(--green);"/>':'')
      +'</div>'
    +'</div>';
  }

  // ── 7-day timeline ─────────────────────────────────────────────────────
  var DAYS_SHORT2 = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  var timelineData = [];
  for (var ti=6; ti>=0; ti--) {
    var td = new Date(); td.setDate(td.getDate()-ti);
    var dayName = td.toLocaleDateString('en-US',{weekday:'long'});
    var dayRoutes = routes.filter(function(r){ return r.day===dayName; });
    var done = dayRoutes.reduce(function(a,r){ return a+(r.stops?r.stops.filter(function(s){return s.completed;}).length:0); },0);
    var total= dayRoutes.reduce(function(a,r){ return a+(r.stops?r.stops.length:0); },0);
    timelineData.push({label:DAYS_SHORT2[td.getDay()],done:done,total:total,isToday:ti===0});
  }
  var maxVal = Math.max.apply(null, timelineData.map(function(d){return d.total;}));
  maxVal = maxVal||1;
  var tlEl = document.getElementById('report-timeline');
  var tlLabels = document.getElementById('report-timeline-labels');
  if(tlEl) tlEl.innerHTML = timelineData.map(function(d){
    var pct=d.total?(d.done/d.total)*100:0;
    var height=Math.max(4,Math.round((d.total/maxVal)*88));
    var doneH=Math.round((pct/100)*height);
    return '<div style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;height:100px;">'
      +'<div style="position:relative;height:'+height+'px;background:var(--bg4);border-radius:4px 4px 0 0;overflow:hidden;">'
      +'<div style="position:absolute;bottom:0;left:0;right:0;height:'+doneH+'px;background:linear-gradient(to top,var(--green3),var(--lime));"></div>'
      +'</div></div>';
  }).join('');
  if(tlLabels) tlLabels.innerHTML = timelineData.map(function(d){
    return '<div style="flex:1;text-align:center;">'
      +'<div style="font-size:10px;color:'+(d.isToday?'var(--green)':'var(--text4)')+';font-weight:'+(d.isToday?'800':'400')+';">'+d.label+'</div>'
      +'<div style="font-size:9px;color:var(--text4);">'+d.done+'/'+d.total+'</div></div>';
  }).join('');

  // ── Inventory reorder ──────────────────────────────────────────────────
  var lowItems = inv.filter(function(i){ return (+i.qty)<=(+i.lowAlert||5); });
  var invEl = document.getElementById('report-inv-reorder');
  if(invEl) invEl.innerHTML = lowItems.length
    ? lowItems.map(function(i){
        return '<div style="display:flex;justify-content:space-between;align-items:center;padding:9px 12px;background:var(--bg3);border-radius:9px;margin-bottom:6px;">'
          +'<div><div style="font-weight:700;font-size:13px;">'+i.name+'</div><div style="font-size:11px;color:var(--text3);">'+i.category+'</div></div>'
          +'<div style="text-align:right;"><div style="font-weight:800;color:var(--red);font-size:15px;">'+i.qty+' '+i.unit+'</div><div style="font-size:10px;color:var(--text4);">Alert at '+i.lowAlert+'</div></div>'
          +'</div>';
      }).join('')
    : '<div style="font-size:13px;color:var(--green);text-align:center;padding:10px;">✓ All stocked up</div>';

  // ── Equipment service due ──────────────────────────────────────────────
  var eqDue = eq.filter(function(e){ return e.nextService&&daysUntil(e.nextService)<=30; })
    .sort(function(a,b){ return daysUntil(a.nextService)-daysUntil(b.nextService); });
  var eqEl = document.getElementById('report-eq-due');
  if(eqEl) eqEl.innerHTML = eqDue.length
    ? eqDue.map(function(e){
        var d=daysUntil(e.nextService);
        var color=d<0?'var(--red)':d<=7?'var(--orange)':'var(--yellow)';
        var label=d<0?Math.abs(d)+'d overdue':d===0?'Due today':'Due in '+d+'d';
        return '<div style="display:flex;justify-content:space-between;align-items:center;padding:9px 12px;background:var(--bg3);border-radius:9px;margin-bottom:6px;">'
          +'<div style="display:flex;gap:10px;align-items:center;">'
          +'<span style="font-size:20px;">'+(EQ_ICONS[e.category]||'🔧')+'</span>'
          +'<div><div style="font-weight:700;font-size:13px;">'+e.name+'</div><div style="font-size:11px;color:var(--text3);">'+(e.make||'')+' '+(e.model||'')+'</div></div>'
          +'</div><div style="text-align:right;"><div style="font-weight:800;color:'+color+';font-size:13px;">'+label+'</div><div style="font-size:10px;color:var(--text4);">'+fmtDate(e.nextService)+'</div></div>'
          +'</div>';
      }).join('')
    : '<div style="font-size:13px;color:var(--green);text-align:center;padding:10px;">✓ All equipment current</div>';
}

function setReportRange(r) {
  reportRange = r;
  renderReports();
}

function filterByRange(routes) {
  const now  = new Date();
  const day  = now.toLocaleDateString('en-US',{weekday:'long'});
  if (reportRange === 'Today')      return routes.filter(r => r.day === day);
  if (reportRange === 'This Week')  return routes; // all routes since we don't store dates
  if (reportRange === 'This Month') return routes;
  return routes;
}

// ── Excel export from reports ─────────────────────────────────────────────
function exportDailyReport() {
  if (typeof XLSX === 'undefined') { toast('Export not available offline'); return; }
  const wb   = XLSX.utils.book_new();
  const now  = new Date();
  const dateStr = now.toLocaleDateString();

  // Sheet 1 — Outstanding tasks
  const outRows = [['Property','Address','Crew','Route','Day','Services','Flags']];
  (state.routes||[]).forEach(r => {
    const crewM = (state.crew||[]).find(c => c.id === r.crewId);
    (r.stops||[]).filter(s => !s.completed).forEach(s => {
      const prop  = (state.properties||[]).find(p => p.id === s.propId);
      const fCount = (state.flags||[]).filter(f => f.propId === s.propId && !f.resolved).length;
      outRows.push([
        prop?.name||'', prop?.address||'', crewM?.name||'Unassigned',
        r.name, r.day, (prop?.services||[]).join(', '), fCount
      ]);
    });
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(outRows), 'Outstanding Tasks');

  // Sheet 2 — Open Flags
  const flagRows = [['Property','Service','Priority','Issue','Reported By','Date','Has Photo']];
  (state.flags||[]).filter(f => !f.resolved).forEach(f => {
    const prop = (state.properties||[]).find(p => p.id === f.propId);
    flagRows.push([prop?.name||'', f.service, f.priority, f.note, f.by||'', f.date||'', f.photo?'Yes':'No']);
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(flagRows), 'Open Flags');

  // Sheet 3 — Crew Performance
  const crewRows = [['Crew Member','Role','Stops Assigned','Stops Done','Completion %','Open Flags']];
  (state.crew||[]).forEach(c => {
    const myRoutes = (state.routes||[]).filter(r => r.crewId === c.id);
    const myStops  = myRoutes.reduce((a,r) => a+(r.stops?.length||0), 0);
    const myDone   = myRoutes.reduce((a,r) => a+(r.stops?.filter(s=>s.completed).length||0), 0);
    const myFlags  = (state.flags||[]).filter(f => f.by === c.name && !f.resolved).length;
    crewRows.push([c.name, c.role, myStops, myDone, myStops ? Math.round((myDone/myStops)*100)+'%' : '0%', myFlags]);
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(crewRows), 'Crew Performance');

  // Sheet 4 — Resolved Flags
  const resRows = [['Property','Service','Priority','Issue','Reported By','Reported Date','Resolved Date','Resolution Note']];
  (state.flags||[]).filter(f => f.resolved).forEach(f => {
    const prop = (state.properties||[]).find(p => p.id === f.propId);
    resRows.push([prop?.name||'', f.service, f.priority, f.note, f.by||'', f.date||'', f.resolveDate||'', f.resolveNote||'']);
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(resRows), 'Resolved Flags');

  const fname = 'Diamond_Landscapes_Report_' + now.toISOString().slice(0,10) + '.xlsx';
  XLSX.writeFile(wb, fname);
  toast('Report exported!');
}


// ─── HAMBURGER DRAWER ─────────────────────────────────────────────────────
const MANAGER_MENU = [
  { tab:'dashboard', icon:'⚡', label:'Today' },
  { tab:'finance',   icon:'💵', label:'Finance' },
  { tab:'bills',     icon:'🔒', label:'Bills & Expenses' },
  { tab:'routes',    icon:'🗺️', label:'Routes' },
  { tab:'properties',icon:'🏡', label:'Properties' },
  { tab:'propmap',   icon:'📍', label:'Property Map' },
  { tab:'crew',      icon:'👷', label:'Crew' },
  { tab:'inventory', icon:'📦', label:'Inventory' },
  { tab:'sprays',    icon:'🌿', label:'Fertilizing & Spraying' },
  { tab:'equipment', icon:'🔧', label:'Equipment' },
  { tab:'reports',   icon:'📊', label:'Reports' },
  { tab:'jobcost',   icon:'🧮', label:'Job costing' },
  { tab:'schedule',  icon:'📅', label:'Schedule' },
  { tab:'workorders', icon:'📋', label:'Work Orders' },
  { tab:'projects', icon:'📷', label:'Projects' },
  { tab:'sales', icon:'📈', label:'Sales' },
  { tab:'customerrequests', icon:'💬', label:'Customer Requests' },
  { tab:'calls', icon:'📞', label:'Calls' },
  { tab:'calendar', icon:'🗓️', label:'Calendar' },
  { tab:'attendance',  icon:'📅', label:'Attendance' },
];
const CREW_MENU = [
  { tab:'field',     icon:'📋', label:'My Jobs' },
  { tab:'crew-week', icon:'📅', label:'My Week' },
  { tab:'wo-crew',   icon:'📋', label:'Work Orders' },
  { tab:'projects',  icon:'📷', label:'Projects' },
  { tab:'sprays',    icon:'🌿', label:'Fertilizing & Spraying' },
];

// Returns the menu for the currently logged-in crew member.
// Adds Properties if canViewPropertyList, Routes if canViewRoutes,
// Attendance if canViewAttendance (Supervisor).
function getCrewMenu() {
  if (state.role !== 'field') return CREW_MENU;
  var crew = (state.crew||[]).find(function(c){ return c.id === state.loggedInCrewId; });
  if (!crew) return CREW_MENU;

  var isSupervisor   = crewPermOn(crew, 'canViewAttendance');
  var canViewRoutes  = crewPermOn(crew, 'canViewRoutes');
  var canViewPropertyList = crewPermOn(crew, 'canViewPropertyList');

  var menu = [
    { tab:'field',     icon:'📋', label:'My Jobs' },
    { tab:'crew-week', icon:'📅', label:'My Week' },
  ];
  if (canViewPropertyList) menu.push({ tab:'properties', icon:'🏡', label:'Properties' });
  if (canViewRoutes)  menu.push({ tab:'routes',     icon:'🗺️', label:'Routes' });
  menu.push({ tab:'projects', icon:'📷', label:'Projects' });
  menu.push({ tab:'sprays', icon:'🌿', label:'Fertilizing & Spraying' });
  menu.push({ tab:'wo-crew', icon:'📋', label:'Work Orders' });
  if (isSupervisor)   menu.push({ tab:'attendance', icon:'📅', label:'Attendance' });
  return menu;
}

function buildDrawerItems(menuItems, activeTab) {
  const el = document.getElementById('drawer-items');
  if (!el) return;
  const isManager = state.role === 'manager';

  // Tabler icon map for mobile drawer
  const iconMap = {
    'dashboard':  'ti-layout-dashboard', 'routes':     'ti-route',
    'schedule':   'ti-calendar-week',    'workorders': 'ti-clipboard-list', 'projects': 'ti-camera',
    'customerrequests': 'ti-message-circle-2', 'aspenrequests': 'ti-home-plus', 'calls': 'ti-phone-incoming', 'calendar': 'ti-calendar',
    'properties': 'ti-home',             'propmap':    'ti-map-pin',
    'crew':       'ti-users',
    'inventory':  'ti-package',          'equipment':  'ti-tool',
    'reports':    'ti-chart-bar',        'jobcost':    'ti-calculator',
    'bills':      'ti-receipt', 'finance': 'ti-cash',
    'attendance': 'ti-calendar-check',
    'field':      'ti-clipboard-list',   'crew-week':  'ti-calendar-week',
    'wo-crew':    'ti-clipboard-check', 'sales': 'ti-chart-line',
    'sprays':     'ti-droplet'
  };

  function itemBtn(m) {
    var icon = iconMap[m.tab] || 'ti-circle';
    var badge = '';
    if (m.tab === 'calls') {
      var n = (typeof callsNewCount === 'function') ? callsNewCount() : 0;
      badge = '<span class="d-badge" id="drawer-calls-count" style="' + (n ? '' : 'display:none;') + '">' + (n || '') + '</span>';
    }
    var lock = (m.tab === 'bills' || m.tab === 'finance') ? '<i class="ti ti-lock" aria-hidden="true" style="font-size:12px;margin-left:auto;opacity:.55;"></i>' : '';
    return '<button class="drawer-item ' + (m.tab === activeTab ? 'active' : '') + '" onclick="drawerNav(\'' + m.tab + '\')">' +
      '<span class="d-icon"><i class="ti ' + icon + '" style="font-size:17px;"></i></span>' +
      '<span class="d-label">' + t(m.label) + '</span>' + badge + lock + '</button>';
  }

  let html;
  if (isManager) {
    // Same grouping as the desktop sidebar (Sales / Field / Customers / Money / Projects)
    // so the mobile drawer and desktop nav look consistent, not like two different apps.
    // "Sales" only shows once MANAGER_MENU has a { tab:'sales' } entry (Sales CRM branch).
    var groups = [
      { label: 'Sales',     tabs: ['sales'] },
      { label: 'Field',     tabs: ['dashboard','routes','schedule','workorders','calendar','crew','attendance','equipment','inventory','sprays'] },
      { label: 'Customers', tabs: ['properties','propmap','customerrequests','calls'] },
      { label: 'Money',     tabs: ['finance','bills','jobcost','reports'] },
      { label: 'Projects',  tabs: ['projects'] },
    ];
    var byTab = {}; menuItems.forEach(function(m){ byTab[m.tab] = m; });
    html = groups.map(function(g) {
      var items = g.tabs.map(function(t){ return byTab[t]; }).filter(Boolean);
      if (!items.length) return '';
      return '<div class="drawer-group-label">' + g.label + '</div>' + items.map(itemBtn).join('');
    }).join('');
  } else {
    html = menuItems.map(itemBtn).join('');
  }

  html += '<div class="drawer-group-label" style="border-top:1px solid var(--border2);margin-top:10px;padding-top:14px;">SETTINGS</div>';
  if (isManager) {
  } else {
    html += '<button class="drawer-item" onclick="toggleCrewLang();closeDrawer();"><span class="d-icon"><i class="ti ti-language" style="font-size:17px;"></i></span><span class="d-label">' + (getCrewLang()==='es' ? '🇺🇸 English' : '🇪🇸 Español') + '</span></button>';
  }
  html += '<button class="drawer-item" onclick="dlToggleTheme();"><span class="d-icon"><i data-dl-theme-icon class="ti ' + (window.dlThemeIcon ? dlThemeIcon() : 'ti-sun') + '" style="font-size:17px;"></i></span><span class="d-label" data-dl-theme-label>' + (window.dlThemeLabel ? dlThemeLabel() : 'Light mode') + '</span></button>';
  html += '<button class="drawer-item" onclick="openInstallInstructions();closeDrawer();"><span class="d-icon"><i class="ti ti-device-mobile" style="font-size:17px;"></i></span><span class="d-label">' + (isManager ? 'Install App' : t('Install App')) + '</span></button>';
  html += '<button class="drawer-item" onclick="' + (isManager ? 'openLoginSheet()' : 'signOut()') + ';closeDrawer();"><span class="d-icon"><i class="ti ti-logout" style="font-size:17px;"></i></span><span class="d-label">' + (isManager ? 'Switch / Sign Out' : t('Sign Out')) + '</span></button>';

  el.innerHTML = html;
  if (typeof updateCallsNavBadge === 'function') updateCallsNavBadge();
}
function drawerNav(tab) {
  closeDrawer();
  setTimeout(() => switchTab(tab), 180);
}

// Rebuild crew navigation on both desktop sidebar and mobile drawer
// Called on login and whenever crew permissions change via Firestore listener
function rebuildCrewNav(activeTab) {
  var menu = getCrewMenu();
  activeTab = activeTab || state.currentTab || 'field';

  // Icon map for Tabler icons
  var iconMap = {
    'field':      'ti-clipboard-list',
    'crew-week':  'ti-calendar-week',
    'routes':     'ti-route',
    'properties': 'ti-home',
    'wo-crew':    'ti-clipboard-check',
    'projects':   'ti-camera',
    'attendance': 'ti-calendar-check',
    'sprays':     'ti-droplet'
  };

  // Desktop sidebar
  var navEl = document.getElementById('nav');
  if (navEl) {
    var navHtml = '<div style="display:flex;align-items:center;gap:8px;padding:12px 12px 14px;border-bottom:1px solid var(--border);margin-bottom:6px;">'
      + '<div style="width:28px;height:28px;background:rgba(63,185,80,.15);border-radius:7px;display:flex;align-items:center;justify-content:center;">'
      + '<i class="ti ti-leaf" style="font-size:15px;color:var(--green);"></i></div>'
      + '<div><div style="font-size:13px;font-weight:700;color:var(--text);letter-spacing:-.2px;">Diamond</div>'
      + '<div style="font-size:9px;font-weight:600;color:var(--text3);letter-spacing:.8px;text-transform:uppercase;">Landscapes</div></div></div>'
      + '<div id="nav-tabs-wrap">';
    menu.forEach(function(m) {
      var icon = iconMap[m.tab] || 'ti-circle';
      navHtml += '<button class="nb' + (m.tab === activeTab ? ' active' : '') + '" onclick="switchTab(\'' + m.tab + '\')" data-tab="' + m.tab + '">'
        + '<span class="ni"><i class="ti ' + icon + '"></i></span>'
        + '<span class="nl">' + t(m.label) + '</span></button>';
    });
    navHtml += '</div><div id="nav-utils-inner">'
      + '<button class="nb" onclick="dlToggleTheme()"><span class="ni"><i data-dl-theme-icon class="ti ' + (window.dlThemeIcon ? dlThemeIcon() : 'ti-sun') + '"></i></span><span class="nl" data-dl-theme-label>' + (window.dlThemeLabel ? dlThemeLabel() : 'Light mode') + '</span></button>'
      + '<button class="nb" onclick="toggleCrewLang()"><span class="ni"><i class="ti ti-language"></i></span><span class="nl">' + (getCrewLang()==='es' ? '🇺🇸 English' : '🇪🇸 Español') + '</span></button>'
      + '<button class="nb" onclick="signOut()"><span class="ni"><i class="ti ti-logout"></i></span><span class="nl">' + t('Sign Out') + '</span></button>'
      + '</div>';
    navEl.innerHTML = navHtml;
  }

  // Mobile drawer
  buildDrawerItems(menu, activeTab);

  // Show/hide Attendance in bottom nav
  var crewMember = (state.crew||[]).find(function(c){ return c.id === state.loggedInCrewId; });
  var propBtn = document.getElementById('cbn-properties');
  if (propBtn) propBtn.style.display = crewPermOn(crewMember, 'canViewPropertyList') ? '' : 'none';
  var attBtn = document.getElementById('cbn-attendance');
  if (attBtn) attBtn.style.display = crewPermOn(crewMember, 'canViewAttendance') ? '' : 'none';
}

function toggleDrawer() {
  const drawer  = document.getElementById('nav-drawer');
  const overlay = document.getElementById('nav-drawer-overlay');
  const btn     = document.getElementById('hamburger-btn');
  if (!drawer) return;
  const isOpen = drawer.classList.contains('open');
  if (isOpen) {
    closeDrawer();
  } else {
    const activeTab = document.querySelector('.drawer-item.active')?.getAttribute('onclick')?.match(/'(\w+)'/)?.[1] || 'dashboard';
    const menu = state.role === 'field' ? getCrewMenu() : MANAGER_MENU;
    buildDrawerItems(menu, activeTab);
    drawer.classList.add('open');
    if (overlay) overlay.classList.add('open');
    if (btn) btn.classList.add('open');
    const roleEl  = document.getElementById('drawer-role-label');
    const loginEl = document.getElementById('drawer-login-label');
    if (roleEl)  roleEl.textContent  = state.role === 'field' ? 'CREW' : 'MANAGER';
    if (loginEl) loginEl.textContent = state.role === 'field' ? 'Sign Out' : 'Switch / Sign Out';
  }
}

function closeDrawer() {
  const d = document.getElementById('nav-drawer');
  const o = document.getElementById('nav-drawer-overlay');
  const b = document.getElementById('hamburger-btn');
  if (d) d.classList.remove('open');
  if (o) o.classList.remove('open');
  if (b) b.classList.remove('open');
}

// update active item in drawer when tab switches (safe version)
function updateDrawerActive(tab) {
  document.querySelectorAll('.drawer-item').forEach(b => {
    const oc = b.getAttribute('onclick') || '';
    b.classList.toggle('active', oc.includes("'" + tab + "'"));
  });
}


// ─── FLAG CONFIRMATION & NOTIFICATIONS ───────────────────────────────────
function showFlagConfirmation(flag) {
  const sheet = document.createElement('div');
  sheet.id = 'flag-confirm-sheet';
  sheet.className = 'overlay open';
  sheet.innerHTML = '<div class="sheet" style="text-align:center;padding:32px 20px;">'
    + '<div style="font-size:56px;margin-bottom:12px;">✅</div>'
    + '<div style="font-size:18px;font-weight:800;margin-bottom:8px;">Flag Submitted!</div>'
    + '<div style="font-size:13px;color:var(--text3);line-height:1.6;margin-bottom:20px;">Your report has been submitted.<br/>Your manager will review it and<br/>address it on the next service visit.</div>'
    + '<div style="background:var(--bg3);border-radius:12px;padding:14px;text-align:left;margin-bottom:20px;border:1px solid var(--border)">'
    + '<div style="font-size:11px;color:var(--text3);font-weight:700;letter-spacing:1px;margin-bottom:6px;">REPORTED ISSUE</div>'
    + '<div style="font-size:13px;font-weight:700;">'+flag.service+'</div>'
    + '<div style="font-size:12px;color:var(--text3);margin-top:4px;">'+flag.note+'</div>'
    + '<div style="margin-top:6px;"><span class="badge badge-'+(PCOLORS[flag.priority]||'yellow')+'">'+flag.priority+'</span></div>'
    + '</div>'
    + '<button class="btn btn-green" onclick="document.getElementById(\'flag-confirm-sheet\').remove();if(state.currentTab===\'properties\'){renderProperties();}else{loadFieldView();}">Done</button>'
    + '</div>';
  document.body.appendChild(sheet);
  // add notification badge to manager's reports tab
  addNotificationBadge();
}

function addNotificationBadge() {
  // store unread count
  const unread = (state.unreadFlags || 0) + 1;
  state.unreadFlags = unread;
  save();
  updateNotifBadge();
}

function updateNotifBadge() {
  const count = state.unreadFlags || 0;
  // update drawer item if open
  const drawerItems = document.getElementById('drawer-items');
  if (drawerItems) {
    const existing = drawerItems.querySelector('.flag-notif-badge');
    if (existing) existing.remove();
    if (count > 0) {
      const reportsBtn = [...drawerItems.querySelectorAll('.drawer-item')]
        .find(b => b.textContent.includes('Reports'));
      if (reportsBtn) {
        const badge = document.createElement('span');
        badge.className = 'flag-notif-badge';
        badge.style.cssText = 'margin-left:auto;background:var(--red);color:#fff;font-size:10px;font-weight:800;padding:2px 7px;border-radius:20px;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif,sans-serif;';
        badge.textContent = count;
        reportsBtn.appendChild(badge);
      }
    }
  }
}

function clearNotifBadge() {
  state.unreadFlags = 0;
  save();
  updateNotifBadge();
}


// ─── DASHBOARD CLICKABLE FLAGS PANEL ─────────────────────────────────────
function openDashFlags() {
  const openFlags = (state.flags||[]).filter(f => !f.resolved);

  // build a full panel
  const panel = document.createElement('div');
  panel.id = 'dash-flags-panel';
  panel.style.cssText = 'position:fixed;inset:0;z-index:400;background:var(--bg);display:flex;flex-direction:column;max-width:480px;margin:0 auto;';

  const sorted = [...openFlags].sort((a,b) => {
    const order = {Urgent:0,High:1,Medium:2,Low:3};
    return (order[a.priority]||3) - (order[b.priority]||3);
  });

  panel.innerHTML = `
    <div style="background:var(--bg2);padding:calc(14px + var(--safe-top)) 16px 14px;
      border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;flex-shrink:0;">
      <div>
        <div style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;font-size:18px;font-weight:800;">Open Flags</div>
        <div style="font-size:12px;color:var(--text3);margin-top:2px;">${openFlags.length} issue${openFlags.length!==1?'s':''} need attention</div>
      </div>
      <button onclick="document.getElementById('dash-flags-panel').remove()"
        style="background:none;border:none;color:var(--text3);font-size:26px;cursor:pointer;touch-action:manipulation;padding:0;">✕</button>
    </div>
    <div style="flex:1;overflow-y:auto;padding:14px;-webkit-overflow-scrolling:touch;">
      ${!sorted.length
        ? `<div style="text-align:center;padding:40px 20px;color:var(--text4);">
            <div style="font-size:40px;margin-bottom:10px;">✅</div>
            <div style="font-size:15px;">No open flags — all clear!</div>
           </div>`
        : sorted.map(f => {
            const prop = (state.properties||[]).find(p => p.id === f.propId);
            const pColor = {Urgent:'var(--red)',High:'var(--orange)',Medium:'var(--yellow)',Low:'var(--green)'}[f.priority]||'var(--yellow)';
            return `
              <div style="background:var(--bg2);border-radius:14px;padding:14px;border:1px solid var(--border);border-left:3px solid ${pColor};margin-bottom:10px;">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">
                  <div style="flex:1;min-width:0;">
                    <div style="display:flex;gap:8px;align-items:center;margin-bottom:6px;flex-wrap:wrap;">
                      <span class="badge badge-${PCOLORS[f.priority]||'yellow'}">${f.priority}</span>
                      <span style="font-size:12px;color:var(--blue);font-weight:700;">${f.service}</span>
                    </div>
                    <div style="font-weight:800;font-size:14px;">${prop?.name||'Unknown Property'}</div>
                    <div style="font-size:12px;color:var(--text3);margin-top:2px;">📍 ${prop?.address||'No address'}</div>
                  </div>
                  ${getFlagPhoto(f) ? `<img id="flag-img-${f.id}" src="" referrerpolicy="no-referrer" onerror="this.style.display='none'" style="width:70px;height:70px;border-radius:8px;object-fit:cover;margin-left:10px;flex-shrink:0;cursor:zoom-in;border:2px solid var(--border2);display:none;" onclick="event.stopPropagation();openPhoto(this.src,'Issue')"/>` : ''}
                </div>
                <div style="background:var(--bg3);border-radius:8px;padding:10px;font-size:13px;color:var(--text2);line-height:1.5;margin-bottom:8px;">
                  ${f.note}
                </div>
                <div style="font-size:11px;color:var(--text4);margin-bottom:10px;">
                  Reported by <strong style="color:var(--text3);">${f.by||'—'}</strong> · ${f.date||''}
                </div>
                <div style="display:flex;gap:8px;">
                  <button onclick="event.stopPropagation();openEditFlag('${f.id}')"
                    style="flex:1;font-size:12px;padding:8px;border-radius:8px;background:rgba(96,165,250,.15);color:var(--blue);border:1px solid rgba(96,165,250,.3);cursor:pointer;font-weight:700;">
                    ✏️ Edit
                  </button>
                  <button onclick="event.stopPropagation();resolveFlag('${f.id}','${f.propId}')"
                    style="flex:1;font-size:12px;padding:8px;border-radius:8px;background:rgba(74,222,128,.15);color:var(--green);border:1px solid rgba(74,222,128,.3);cursor:pointer;font-weight:700;">
                    ✓ Resolve
                  </button>
                  <button onclick="event.stopPropagation();deleteFlag('${f.id}')"
                    style="font-size:12px;padding:8px 10px;border-radius:8px;background:rgba(248,113,113,.15);color:var(--red);border:1px solid rgba(248,113,113,.3);cursor:pointer;font-weight:700;">
                    🗑
                  </button>
                </div>
              </div>`;
          }).join('')
      }
    </div>
    <div style="padding:12px 16px;padding-bottom:calc(12px + var(--safe-bottom));border-top:1px solid var(--border);background:var(--bg2);">
      <button onclick="switchTab('reports');document.getElementById('dash-flags-panel').remove();"
        class="btn btn-green" style="font-size:14px;">View Full Reports →</button>
    </div>`;

  document.getElementById('app').appendChild(panel);

  // Load flag photos as blobs after DOM is ready — bypasses CORS entirely
  openFlags.forEach(function(f) {
    var src = getFlagPhoto(f);
    if (!src) return;
    var img = document.getElementById('flag-img-' + f.id);
    if (!img) return;
    loadFirebasePhoto(src).then(function(blobUrl) {
      img.src = blobUrl;
      img.style.display = '';
    }).catch(function() {
      img.style.display = 'none';
    });
  });
}
