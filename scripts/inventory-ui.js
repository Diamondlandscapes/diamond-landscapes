/* Diamond Landscapes — inventory-ui
   Classic script, shared globals, no build step. Loaded from index.html. */
// ─── INVENTORY ────────────────────────────────────────────────────────────
function renderInventory() {
  var el = document.getElementById('inventory-list');
  if (!el) return;
  var sq = window._invSearch || '';
  var inv = state.inventory || [];

  var searchBar = '<div style="margin-bottom:10px;">'
    + '<input type="text" id="inv-search" placeholder="🔍 Search inventory..." value="' + sq.replace(/"/g,'&quot;') + '" '
    + 'style="width:100%;background:var(--bg3);border:1px solid var(--border2);border-radius:10px;'
    + 'padding:8px 12px;color:var(--text);font-size:13px;box-sizing:border-box;"/>'
    + '</div>';

  if (!inv.length) {
    el.innerHTML = searchBar + '<div style="text-align:center;color:var(--text4);font-size:13px;padding:20px;">No inventory tracked yet. Tap + Add Item.</div>';
    wireInvSearch(); return;
  }

  var filtered = sq ? inv.filter(function(i) {
    return (i.name||'').toLowerCase().includes(sq.toLowerCase())
        || (i.category||'').toLowerCase().includes(sq.toLowerCase());
  }) : inv;

  // Group by category
  var grouped = {};
  filtered.forEach(function(i) {
    var c = i.category || 'Uncategorized';
    if (!grouped[c]) grouped[c] = [];
    grouped[c].push(i);
  });

  var rows = Object.entries(grouped).map(function(entry) {
    var cat = entry[0], items = entry[1];
    var header = '<div style="display:flex;align-items:center;gap:8px;padding:6px 0;margin-top:10px;border-bottom:1px solid var(--border);">'
      + '<span style="font-size:10px;font-weight:700;letter-spacing:1.5px;color:var(--text3);text-transform:uppercase;flex:1;">'+cat+'</span>'
      + '<span style="font-size:10px;color:var(--text4);">'+items.length+' item'+(items.length!==1?'s':'')+'</span>'
      + '</div>';

    var itemRows = items.map(function(i) {
      var low = (+i.qty) <= (+i.lowAlert||5);
      var pct = Math.min(100, (+i.qty / Math.max(+i.lowAlert||5, 1)) * 100);
      var used = (i.usageHistory||[]).slice(-2).reverse();

      // Main row
      var row = '<div data-inv-id="'+i.id+'" style="border-bottom:1px solid rgba(255,255,255,.04);">'
        // Primary row — always visible
        + '<div style="display:flex;align-items:center;gap:8px;padding:10px 0;">'
          // Photo thumbnail (if exists)
          + (i.photo
            ? '<img src="'+i.photo+'" referrerpolicy="no-referrer" style="width:38px;height:38px;border-radius:7px;object-fit:cover;flex-shrink:0;" onclick="window._showInvPhoto(\''+i.id+'\')" />'
            : '<div style="width:38px;height:38px;border-radius:7px;background:var(--bg3);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;font-size:16px;flex-shrink:0;">📦</div>')
          // Name + notes
          + '<div style="flex:1;min-width:0;">'
            + '<div style="font-size:13px;font-weight:700;color:'+(low?'var(--red)':'var(--text)')+';">'+i.name+(low?' ⚠':'')+'</div>'
            + '<div style="display:flex;gap:8px;align-items:center;margin-top:2px;">'
              + (i.category?'<span style="font-size:10px;color:var(--text4);">'+i.category+'</span>':'')
              + (i.unitPrice && +i.unitPrice > 0 ? '<span style="font-size:10px;color:var(--teal);font-weight:700;">$'+(+i.unitPrice).toFixed(2)+'/'+((i.unit||'unit'))+'</span>' : '')
            + '</div>'
            + (i.notes?'<div style="font-size:11px;color:var(--text4);margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">'+i.notes+'</div>':'')
          + '</div>'
          // Stock bar + qty
          + '<div style="display:flex;flex-direction:column;align-items:flex-end;gap:3px;flex-shrink:0;min-width:60px;">'
            + '<div style="font-size:16px;font-weight:800;color:'+(low?'var(--red)':'var(--green)')+';">'+i.qty+' <span style="font-size:11px;font-weight:400;color:var(--text4);">'+i.unit+'</span></div>'
            + '<div style="width:60px;height:3px;background:var(--bg4);border-radius:2px;overflow:hidden;">'
              + '<div style="height:100%;width:'+pct+'%;background:'+(low?'var(--red)':'var(--green)')+';;border-radius:2px;"></div>'
            + '</div>'
          + '</div>'
          // Action buttons
          + '<div style="display:flex;gap:4px;flex-shrink:0;">'
            + '<button data-inv-action="dec" style="width:30px;height:30px;border-radius:7px;background:rgba(248,113,113,.12);border:1px solid rgba(248,113,113,.25);color:var(--red);font-weight:700;cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center;">−</button>'
            + '<button data-inv-action="inc" style="width:30px;height:30px;border-radius:7px;background:rgba(74,222,128,.12);border:1px solid rgba(74,222,128,.25);color:var(--green);font-weight:700;cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center;">+</button>'
            + '<button data-inv-action="edit" style="width:30px;height:30px;border-radius:7px;background:var(--bg3);border:1px solid var(--border2);color:var(--text2);cursor:pointer;font-size:13px;display:flex;align-items:center;justify-content:center;">✏️</button>'
            + '<button data-inv-action="del" style="width:30px;height:30px;border-radius:7px;background:var(--bg3);border:1px solid var(--border2);color:var(--text4);cursor:pointer;font-size:13px;display:flex;align-items:center;justify-content:center;">🗑</button>'
          + '</div>'
        + '</div>'
        // Usage history — subtle, only if exists
        + (used.length
          ? '<div style="padding:0 0 8px;display:flex;gap:8px;flex-wrap:wrap;">'
            + used.map(function(u) {
                return '<span style="font-size:10px;color:var(--text4);background:var(--bg3);border-radius:5px;padding:2px 6px;">'
                  + u.qty+' used · WO#'+(u.woNumber||'')+ ' · '+(u.date||'')
                  + '</span>';
              }).join('')
            + '</div>'
          : '')
        + '</div>';

      return row;
    }).join('');

    return header + itemRows;
  }).join('');

  var summary = '<div style="font-size:11px;color:var(--text4);margin-bottom:8px;">'
    + filtered.length + ' of ' + inv.length + ' items'
    + (sq ? ' matching "'+sq+'"' : '')
    + '</div>';

  el.innerHTML = searchBar
    + (filtered.length
       ? summary + '<div style="background:var(--bg2);border-radius:12px;padding:0 12px;">' + rows + '</div>'
       : '<div style="text-align:center;color:var(--text4);font-size:13px;padding:20px;">No items match "'+sq+'"</div>');
  wireInvSearch();
}


function wireInvSearch() {
  var el = document.getElementById('inventory-list');
  if (el && !el._invWired) {
    el._invWired = true;
    el.addEventListener('click', function(e) {
      var btn = e.target.closest('[data-inv-action]');
      if (!btn) return;
      var row = btn.closest('[data-inv-id]');
      if (!row) return;
      var id = row.dataset.invId;
      var action = btn.dataset.invAction;
      if (action === 'dec')  adjustInv(id, -1);
      if (action === 'inc')  adjustInv(id,  1);
      if (action === 'edit') openEditInv(id);
      if (action === 'del')  deleteInv(id);
    });
  }
  var inp = document.getElementById('inv-search');
  if (!inp) return;
  inp.oninput = function() {
    var val=this.value, pos=this.selectionStart;
    window._invSearch=val; renderInventory();
    var ni=document.getElementById('inv-search');
    if(ni){ni.focus();try{ni.setSelectionRange(pos,pos);}catch(e){}}
  };
}

// ── Inventory Spend Report ────────────────────────────────────────────────
function openInvSpendReport() {
  var ex = document.getElementById('inv-spend-report'); if(ex)ex.remove();

  // Default to current month
  var now = new Date();
  var defaultFrom = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0') + '-01';
  var lastDay = new Date(now.getFullYear(), now.getMonth()+1, 0).getDate();
  var defaultTo = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0') + '-' + lastDay;

  var sheet = document.createElement('div');
  sheet.id = 'inv-spend-report';
  sheet.style.cssText = 'position:fixed;inset:0;z-index:3000;background:var(--bg);overflow-y:auto;';
  sheet.innerHTML = '<div style="max-width:680px;margin:0 auto;padding:20px 16px 80px;">'
    + '<div style="display:flex;align-items:center;gap:12px;margin-bottom:20px;">'
      + '<button onclick="document.getElementById(\'inv-spend-report\').remove()" style="padding:8px 14px;border-radius:10px;background:var(--bg3);border:1px solid var(--border);color:var(--text);cursor:pointer;font-size:13px;">← Back</button>'
      + '<div style="font-size:18px;font-weight:800;">📊 Inventory Spend Report</div>'
    + '</div>'
    + '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:16px;background:var(--bg2);border-radius:12px;padding:12px;">'
      + '<div style="font-size:12px;font-weight:700;color:var(--text3);">DATE RANGE</div>'
      + '<input type="date" id="isr-from" value="'+defaultFrom+'" style="flex:1;min-width:120px;background:var(--bg3);border:1px solid var(--border2);border-radius:8px;padding:7px 10px;color:var(--text);font-size:13px;"/>'
      + '<span style="color:var(--text4);font-size:12px;">to</span>'
      + '<input type="date" id="isr-to" value="'+defaultTo+'" style="flex:1;min-width:120px;background:var(--bg3);border:1px solid var(--border2);border-radius:8px;padding:7px 10px;color:var(--text);font-size:13px;"/>'
      + '<button id="isr-run" style="padding:8px 16px;background:linear-gradient(135deg,var(--green3),var(--green2));border:none;border-radius:8px;color:#fff;font-weight:700;font-size:13px;cursor:pointer;">Run</button>'
    + '</div>'
    + '<div id="isr-results"></div>'
  + '</div>';

  document.body.appendChild(sheet);

  function runReport() {
    var fromStr = document.getElementById('isr-from').value;
    var toStr   = document.getElementById('isr-to').value;
    if (!fromStr || !toStr) { toast('Select a date range'); return; }

    var fromDate = new Date(fromStr + 'T00:00:00');
    var toDate   = new Date(toStr   + 'T23:59:59');

    // Scan all completed WOs in range that have partsUsed
    var wos = (state.workOrders||[]).filter(function(w) {
      if (w.status !== 'completed') return false;
      if (!w.partsUsed || !w.partsUsed.length) return false;
      var d = parseSafeDate(w.completedOn || w.dateCompleted || '');
      return d && d >= fromDate && d <= toDate;
    });

    var resultsEl = document.getElementById('isr-results');
    if (!wos.length) {
      resultsEl.innerHTML = '<div style="text-align:center;color:var(--text4);padding:40px;font-size:14px;">No parts used in this date range.</div>';
      return;
    }

    // Aggregate by item
    var itemMap = {}; // itemId -> {name, unit, unitPrice, totalQty, totalCost, wos:[]}
    wos.forEach(function(wo) {
      (wo.partsUsed||[]).forEach(function(p) {
        if (!itemMap[p.itemId]) {
          itemMap[p.itemId] = {
            name:      p.name,
            unit:      p.unit || 'units',
            unitPrice: p.unitPrice || 0,
            totalQty:  0,
            totalCost: 0,
            wos:       []
          };
        }
        var entry = itemMap[p.itemId];
        entry.totalQty  += p.qty;
        entry.totalCost += p.totalCost || ((+(p.unitPrice)||0) * p.qty);
        // Keep most recent price for display
        if (p.unitPrice) entry.unitPrice = p.unitPrice;
        entry.wos.push({
          woNumber: wo.woNumber || wo.id.slice(-4),
          ownerName: wo.ownerName || '',
          date: wo.completedOn || wo.dateCompleted || '',
          qty: p.qty,
          cost: p.totalCost || ((+(p.unitPrice)||0)*p.qty)
        });
      });
    });

    var items = Object.values(itemMap).sort(function(a,b){ return b.totalCost - a.totalCost; });
    var grandTotal = items.reduce(function(s,i){ return s + i.totalCost; }, 0);
    var totalWOs = wos.length;

    // Summary cards
    var fromLabel = fromDate.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
    var toLabel   = toDate.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});

    var html = '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-bottom:20px;">'
      + '<div style="background:var(--bg2);border-radius:12px;padding:14px;text-align:center;border:1px solid var(--border);">'
        + '<div style="font-size:26px;font-weight:800;color:var(--green);">$'+grandTotal.toFixed(2)+'</div>'
        + '<div style="font-size:11px;color:var(--text3);font-weight:700;letter-spacing:.5px;margin-top:4px;">TOTAL SPEND</div>'
      + '</div>'
      + '<div style="background:var(--bg2);border-radius:12px;padding:14px;text-align:center;border:1px solid var(--border);">'
        + '<div style="font-size:26px;font-weight:800;color:var(--blue);">'+items.length+'</div>'
        + '<div style="font-size:11px;color:var(--text3);font-weight:700;letter-spacing:.5px;margin-top:4px;">ITEMS USED</div>'
      + '</div>'
      + '<div style="background:var(--bg2);border-radius:12px;padding:14px;text-align:center;border:1px solid var(--border);">'
        + '<div style="font-size:26px;font-weight:800;color:var(--yellow);">'+totalWOs+'</div>'
        + '<div style="font-size:11px;color:var(--text3);font-weight:700;letter-spacing:.5px;margin-top:4px;">WORK ORDERS</div>'
      + '</div>'
    + '</div>';

    html += '<div style="font-size:12px;color:var(--text4);margin-bottom:12px;">'+fromLabel+' – '+toLabel+' · Sorted by spend</div>';

    // Item breakdown
    items.forEach(function(item) {
      html += '<div style="background:var(--bg2);border-radius:12px;padding:14px;margin-bottom:10px;border:1px solid var(--border);">'
        + '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">'
          + '<div>'
            + '<div style="font-size:14px;font-weight:800;">'+item.name+'</div>'
            + '<div style="font-size:11px;color:var(--text3);margin-top:2px;">'+item.totalQty+' '+item.unit+' used · $'+item.unitPrice.toFixed(2)+'/'+item.unit+'</div>'
          + '</div>'
          + '<div style="text-align:right;">'
            + '<div style="font-size:18px;font-weight:800;color:var(--green);">$'+item.totalCost.toFixed(2)+'</div>'
          + '</div>'
        + '</div>'
        // WO breakdown
        + '<div style="border-top:1px solid var(--border);padding-top:8px;display:flex;flex-direction:column;gap:4px;">'
        + item.wos.map(function(w) {
            return '<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;">'
              + '<span style="color:var(--text3);">#'+w.woNumber+(w.ownerName?' · '+w.ownerName:'')+' · '+w.date+'</span>'
              + '<span style="color:var(--text2);">'+w.qty+' used'+(w.cost>0?' · $'+w.cost.toFixed(2):'')+'</span>'
            + '</div>';
          }).join('')
        + '</div>'
      + '</div>';
    });

    // Export button
    html += '<button onclick="exportInvSpendPDF()" class="btn btn-green" style="width:100%;margin-top:8px;">📄 Export PDF</button>';

    resultsEl.innerHTML = html;
    // Store for PDF export
    window._isrData = { items:items, grandTotal:grandTotal, totalWOs:totalWOs, fromLabel:fromLabel, toLabel:toLabel };
  }

  document.getElementById('isr-run').addEventListener('click', runReport);
  // Auto-run for current month
  runReport();
}

function exportInvSpendPDF() {
  var d = window._isrData;
  if (!d) return;
  var overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#f9fafb;overflow-y:auto;padding:24px;';
  overlay.innerHTML = '<div style="max-width:680px;margin:0 auto;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',sans-serif;">'
    + '<div style="text-align:right;font-size:11px;color:#6b7280;margin-bottom:16px;">📱 iPhone: tap Share → Print to save as PDF &nbsp;|&nbsp; 💻 Desktop: Ctrl+P</div>'
    + '<div style="font-size:11px;font-weight:700;letter-spacing:2px;color:#6b7280;text-transform:uppercase;margin-bottom:4px;">INVENTORY SPEND REPORT</div>'
    + '<div style="font-size:24px;font-weight:800;color:#111;margin-bottom:4px;">Diamond Landscapes</div>'
    + '<div style="font-size:12px;color:#6b7280;margin-bottom:20px;">'+d.fromLabel+' – '+d.toLabel+' · Internal Use Only</div>'
    + '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;margin-bottom:24px;">'
      + '<div style="border:1px solid #e5e7eb;border-radius:10px;padding:14px;text-align:center;"><div style="font-size:22px;font-weight:800;color:#16a34a;">$'+d.grandTotal.toFixed(2)+'</div><div style="font-size:10px;color:#6b7280;font-weight:700;letter-spacing:1px;margin-top:4px;">TOTAL SPEND</div></div>'
      + '<div style="border:1px solid #e5e7eb;border-radius:10px;padding:14px;text-align:center;"><div style="font-size:22px;font-weight:800;color:#2563eb;">'+d.items.length+'</div><div style="font-size:10px;color:#6b7280;font-weight:700;letter-spacing:1px;margin-top:4px;">ITEMS USED</div></div>'
      + '<div style="border:1px solid #e5e7eb;border-radius:10px;padding:14px;text-align:center;"><div style="font-size:22px;font-weight:800;color:#d97706;">'+d.totalWOs+'</div><div style="font-size:10px;color:#6b7280;font-weight:700;letter-spacing:1px;margin-top:4px;">WORK ORDERS</div></div>'
    + '</div>'
    + d.items.map(function(item) {
        return '<div style="border:1px solid #e5e7eb;border-radius:10px;padding:14px;margin-bottom:10px;">'
          + '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">'
            + '<div><div style="font-size:14px;font-weight:800;color:#111;">'+item.name+'</div>'
            + '<div style="font-size:11px;color:#6b7280;margin-top:2px;">'+item.totalQty+' '+item.unit+' · $'+item.unitPrice.toFixed(2)+'/'+item.unit+'</div></div>'
            + '<div style="font-size:18px;font-weight:800;color:#16a34a;">$'+item.totalCost.toFixed(2)+'</div>'
          + '</div>'
          + '<div style="border-top:1px solid #f3f4f6;padding-top:8px;">'
          + item.wos.map(function(w) {
              return '<div style="display:flex;justify-content:space-between;font-size:11px;color:#6b7280;margin-bottom:3px;">'
                + '<span>#'+w.woNumber+(w.ownerName?' · '+w.ownerName:'')+' · '+w.date+'</span>'
                + '<span>'+w.qty+' used'+(w.cost>0?' · $'+w.cost.toFixed(2):'')+'</span>'
              + '</div>';
            }).join('')
          + '</div></div>';
      }).join('')
    + '<div style="text-align:center;color:#9ca3af;font-size:11px;margin-top:20px;">Diamond Landscapes · Confidential Internal Report</div>'
  + '</div>';
  var closeBtn = document.createElement('button');
  closeBtn.textContent = '✕ Close';
  closeBtn.style.cssText = 'position:fixed;top:16px;right:16px;z-index:10000;padding:8px 16px;background:#111;color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:13px;';
  closeBtn.onclick = function(){overlay.remove();closeBtn.remove();};
  document.body.appendChild(overlay);
  document.body.appendChild(closeBtn);
}
window._showInvPhoto = function(id) {
  var item = (state.inventory||[]).find(function(i){return i.id===id;});
  if (!item || !item.photo) return;
  var ex = document.getElementById('inv-photo-lightbox'); if(ex)ex.remove();
  var lb = document.createElement('div');
  lb.id = 'inv-photo-lightbox';
  lb.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;';
  lb.innerHTML = '<div style="font-size:15px;font-weight:700;color:#fff;margin-bottom:12px;">'+item.name+'</div>'
    + '<img src="'+item.photo+'" referrerpolicy="no-referrer" style="max-width:100%;max-height:70vh;border-radius:12px;object-fit:contain;"/>'
    + '<button style="margin-top:16px;padding:10px 28px;border-radius:10px;background:rgba(255,255,255,.15);border:1px solid rgba(255,255,255,.3);color:#fff;font-size:14px;font-weight:700;cursor:pointer;">Close</button>';
  lb.querySelector('button').addEventListener('click', function(){lb.remove();});
  lb.addEventListener('click', function(e){if(e.target===lb)lb.remove();});
  document.body.appendChild(lb);
};

function openEditInv(id) {
  var item=(state.inventory||[]).find(function(i){return i.id===id;});
  if(!item)return;
  var ex=document.getElementById('edit-inv-sheet'); if(ex)ex.remove();
  var sheet=document.createElement('div'); sheet.id='edit-inv-sheet'; sheet.className='overlay open';
  window._eiPhotoData = null;
  sheet.innerHTML='<div class="sheet">'
    +'<div class="sheet-hdr"><div class="sheet-title">Edit Item</div>'
    +'<button id="ei-close-btn" class="sheet-close">&#x2715;</button></div>'
    +'<div style="display:flex;flex-direction:column;gap:10px;">'
    +'<input class="inp" id="ei-name" value="'+(item.name||'').replace(/"/g,'&quot;')+'" placeholder="Item name"/>'
    +'<input class="inp" id="ei-category" value="'+(item.category||'').replace(/"/g,'&quot;')+'" placeholder="Type (e.g. Mulch, Chemical, Parts...)"/>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">'
    +'<input class="inp" id="ei-qty" type="number" min="0" value="'+(item.qty||0)+'" placeholder="Quantity"/>'
    +'<input class="inp" id="ei-unit" value="'+(item.unit||'units').replace(/"/g,'&quot;')+'" placeholder="Unit"/>'
    +'</div>'
    +'<input class="inp" id="ei-low" type="number" min="0" value="'+(item.lowAlert||5)+'" placeholder="Low stock alert at..."/>'
    +'<input class="inp" id="ei-price" type="number" min="0" step="0.01" value="'+(item.unitPrice||'')+'" placeholder="Unit price (e.g. 2.50)"/>'
    +'<textarea class="inp" id="ei-notes" rows="2" placeholder="Notes (optional)...">'+(item.notes||'')+'</textarea>'
    +'<div>'
      +'<div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:1px;margin-bottom:6px;">ITEM PHOTO</div>'
      +(item.photo ? '<img src="'+item.photo+'" style="width:100%;max-height:120px;object-fit:cover;border-radius:8px;margin-bottom:8px;" referrerpolicy="no-referrer"/>' : '')
      +'<label id="ei-photo-zone" style="display:flex;align-items:center;gap:10px;background:var(--bg3);border:1px dashed var(--border2);border-radius:10px;padding:10px 14px;cursor:pointer;">'
        +'<span id="ei-photo-icon" style="font-size:20px;">📷</span>'
        +'<span id="ei-photo-label" style="font-size:12px;color:var(--text3);">'+(item.photo?'Replace photo':'Add a photo')+'</span>'
        +'<input type="file" id="ei-photo-input" accept="image/*" capture="environment" style="display:none;"/>'
      +'</label>'
      +'<img id="ei-photo-preview" style="display:none;width:100%;max-height:120px;object-fit:cover;border-radius:8px;margin-top:8px;"/>'
    +'</div>'
    +'<button class="btn btn-green" id="ei-save-btn">Save Changes</button>'
    +'<button class="btn btn-outline" id="ei-cancel-btn">Cancel</button>'
    +'</div></div>';
  document.body.appendChild(sheet);
  // Wire photo input
  var photoInp = document.getElementById('ei-photo-input');
  if (photoInp) {
    photoInp.addEventListener('change', function() {
      var file=this.files[0]; if(!file) return;
      readFileAsDataUrl(file, function(dataUrl) {
        if(!dataUrl) return;
        compressPhoto(dataUrl, 1000, 0.88, function(compressed) {
          window._eiPhotoData = compressed;
          var prev=document.getElementById('ei-photo-preview');
          if(prev){prev.src=compressed;prev.style.display='block';}
          document.getElementById('ei-photo-label').textContent='New photo ready ✓';
          document.getElementById('ei-photo-icon').textContent='✅';
        });
      });
    });
  }
  document.getElementById('ei-save-btn').addEventListener('click', function() { saveEditInv(id); });
  document.getElementById('ei-cancel-btn').addEventListener('click', function() { sheet.remove(); });
  document.getElementById('ei-close-btn').addEventListener('click', function() { sheet.remove(); });
}

function saveEditInv(id) {
  var item=(state.inventory||[]).find(function(i){return i.id===id;});
  if(!item)return;
  item.name     =document.getElementById('ei-name').value.trim()||item.name;
  item.category =document.getElementById('ei-category').value.trim()||item.category;
  item.qty      =document.getElementById('ei-qty').value||'0';
  item.unit     =document.getElementById('ei-unit').value.trim()||'units';
  item.lowAlert =document.getElementById('ei-low').value||'5';
  item.unitPrice=document.getElementById('ei-price').value||'0';
  item.notes    =document.getElementById('ei-notes').value.trim();
  document.getElementById('edit-inv-sheet').remove();

  if (window._eiPhotoData) {
    var photoData = window._eiPhotoData;
    window._eiPhotoData = null;
    var storagePath = 'photos/inventory/' + id + '.jpg';
    // Delete old photo from storage if it exists
    if (item.photo) deleteStoragePhoto(item.photo);
    saveAndSync('inventory', item);
    renderInventory(); renderDashboard(); toast('Item updated — uploading photo...');
    uploadPhotoToStorage(photoData, storagePath,
      function(url) { item.photo=url; saveAndSync('inventory',item); renderInventory(); toast('Photo saved ✓'); },
      function()    { saveAndSync('inventory',item); }
    );
  } else {
    saveAndSync('inventory',item);
    renderInventory(); renderDashboard(); toast('Item updated ✓');
  }
}

function adjustInv(id, delta) {
  var item=(state.inventory||[]).find(function(i){return i.id===id;});
  if(item){item.qty=Math.max(0,(+item.qty)+delta);saveAndSync('inventory',item);renderInventory();renderDashboard();}
}

function deleteInv(id) {
  if(!confirm('Delete this inventory item?'))return;
  state.inventory=state.inventory.filter(function(i){return i.id!==id;});
  save(); gsDelete('inventory',id); renderInventory();
}

function openAddInventory() {
  // Reset photo state
  window._niPhotoData = null;
  var preview = document.getElementById('ni-photo-preview');
  var label = document.getElementById('ni-photo-label');
  var icon = document.getElementById('ni-photo-icon');
  if (preview) { preview.style.display='none'; preview.src=''; }
  if (label) label.textContent = 'Tap to add a photo';
  if (icon) icon.textContent = '📷';
  openOverlay('add-inv-overlay');
  // Wire photo input
  setTimeout(function() {
    var inp = document.getElementById('ni-photo-input');
    if (inp && !inp._wired) {
      inp._wired = true;
      inp.addEventListener('change', function() {
        var file = this.files[0]; if (!file) return;
        readFileAsDataUrl(file, function(dataUrl) {
          if (!dataUrl) return;
          compressPhoto(dataUrl, 1000, 0.88, function(compressed) {
            window._niPhotoData = compressed;
            var prev = document.getElementById('ni-photo-preview');
            var lbl  = document.getElementById('ni-photo-label');
            var ico  = document.getElementById('ni-photo-icon');
            if (prev) { prev.src=compressed; prev.style.display='block'; }
            if (lbl) lbl.textContent = 'Photo ready ✓';
            if (ico) ico.textContent = '✅';
          });
        });
      });
    }
  }, 100);
}

function saveInventory() {
  var name=document.getElementById('ni-name').value.trim();
  if(!name){toast('Enter item name');return;}
  var newInv={id:uid(),name:name,
    category:document.getElementById('ni-category').value.trim()||'General',
    qty:document.getElementById('ni-qty').value||'0',
    unit:document.getElementById('ni-unit').value||'units',
    lowAlert:document.getElementById('ni-low').value||'5',
    unitPrice:document.getElementById('ni-price').value||'0',
    notes:document.getElementById('ni-notes').value.trim(),
    photo:'',
    usageHistory:[]};
  state.inventory.push(newInv);
  closeOverlay('add-inv-overlay');
  ['ni-name','ni-category','ni-qty','ni-unit','ni-low','ni-price','ni-notes'].forEach(function(id){var el=document.getElementById(id);if(el)el.value='';});
  window._niPhotoData = null;

  // Upload photo if taken
  if (window._niPhotoData) {
    var photoData = window._niPhotoData;
    var storagePath = 'photos/inventory/' + newInv.id + '.jpg';
    saveAndSync('inventory', newInv);
    renderInventory(); renderDashboard(); toast('Item added — uploading photo...');
    uploadPhotoToStorage(photoData, storagePath,
      function(url) { newInv.photo=url; saveAndSync('inventory',newInv); renderInventory(); toast('Item photo saved ✓'); },
      function()    { saveAndSync('inventory',newInv); }
    );
  } else {
    saveAndSync('inventory',newInv);
    renderInventory(); renderDashboard(); toast('Item added!');
  }
}
