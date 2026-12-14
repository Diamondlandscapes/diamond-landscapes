#!/usr/bin/env node
// Build Sales CRM seed rows from the sales team's research files, and
// optionally load them. Contains no prospect data itself.
//
// Default is a DRY RUN: reads the CSVs, prints counts, writes JSON to --out.
// No network.
//
//   node scripts/seed-sales.mjs \
//     --targets /workspace/diamond-sales/targets.csv \
//     --log /workspace/diamond-sales/activity-log.csv \
//     --hoa /workspace/diamond-bot/hoa-prospects/hoa-prospects-2026-11.csv \
//     --out /workspace/diamond-sales/crm-seed/sales-seed.json
//
// Load into the LOCAL emulator only (FIRESTORE_EMULATOR_HOST must be loopback):
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node scripts/seed-sales.mjs --write-emulator --project demo-aspen ...
//
// Load into PRODUCTION (only with the owner's OK; rules must be live first):
//   SALES_SEED_ID_TOKEN=<manager Firebase ID token> node scripts/seed-sales.mjs \
//     --write-live --owner-ok <message id> ...
// The live path writes with the manager's own token through the Firestore
// REST API, so the published sales rules decide. Each document is created
// only if it does not exist yet (re-running never overwrites edits).
// Does not touch any other collection.

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
function arg(name, def) { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; }
function flag(name) { return args.includes('--' + name); }

const TARGETS = arg('targets', '/workspace/diamond-sales/targets.csv');
const LOG = arg('log', '/workspace/diamond-sales/activity-log.csv');
const HOA = arg('hoa', '/workspace/diamond-bot/hoa-prospects/hoa-prospects-2026-11.csv');
const OUT = arg('out', '');
const PROJECT = arg('project', 'diamond-landscapes-f676b');

function parseCsv(text) {
  const rows = []; let row = []; let f = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (c !== '\r') f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}
function objects(rows) {
  const h = rows[0].map(s => s.replace(/^\uFEFF/, '').trim());
  return rows.slice(1).filter(r => r.some(x => x.trim())).map(r => Object.fromEntries(h.map((k, i) => [k, (r[i] || '').trim()])));
}
function norm(s) {
  return String(s || '').toLowerCase().replace(/[\u2013\u2014]/g, '-').replace(/\(.*?\)/g, ' ')
    .replace(/,?\s*inc\.?/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
}
function slug(s) { return norm(s).replace(/ /g, '-').slice(0, 60); }
function firstEmail(s) { const m = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.exec(s || ''); return m ? m[0] : ''; }
function firstPhone(s) { const m = /\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/.exec(s || ''); return m ? m[0] : ''; }
function day(s) { const m = /^(\d{4}-\d{2}-\d{2})/.exec(s || ''); return m ? m[1] : ''; }
function clip(s, n) { s = String(s || '').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

const STAGE_MAP = { 'Researched': 'lead', 'Target': 'lead', 'Contact Identified': 'lead', 'First Touch': 'contacted', 'Won (current customer)': 'won' };
const OWNER_MAP = { AE: 'ae', VP: 'dustin', Dustin: 'dustin' }; // VP rows belong to Dustin's side of the board

const targets = objects(parseCsv(fs.readFileSync(TARGETS, 'utf8')));
const hoa = fs.existsSync(HOA) ? objects(parseCsv(fs.readFileSync(HOA, 'utf8'))) : [];
const logRows = parseCsv(fs.readFileSync(LOG, 'utf8'));
const hi = logRows.findIndex(r => r[0] === 'Date');
const log = objects(logRows.slice(hi));

const hoaByName = new Map(hoa.map(h => [norm(h['Community']), h]));
const now = new Date().toISOString();
const deals = new Map();
const unmatchedStages = new Set();

function boardContacts(h) {
  const out = [];
  if (!h) return out;
  const pres = h['Board president'];
  if (pres) out.push({ name: pres.replace(/\s*\(.*?\)\s*/g, ' ').trim(), role: 'board', title: 'President' + (/\((.*?)\)/.exec(pres) ? ' (' + /\((.*?)\)/.exec(pres)[1] + ')' : ''), email: '', phone: '' });
  const others = h['Other directors / landscape committee'] || '';
  // "Name (Title, detail), Name (Title)" — split on commas outside parentheses
  let depth = 0, cur = '';
  const parts = [];
  for (const c of others) { if (c === '(') depth++; if (c === ')') depth--; if (c === ',' && depth === 0) { parts.push(cur); cur = ''; } else cur += c; }
  if (cur.trim()) parts.push(cur);
  parts.map(p => p.trim()).filter(Boolean).slice(0, 12).forEach(p => {
    const m = /^(.*?)\s*\((.*)\)\s*$/.exec(p);
    out.push({ name: clip(m ? m[1] : p, 80), role: 'board', title: clip(m ? m[2] : '', 80), email: '', phone: '' });
  });
  const be = firstEmail(h['Board emails']);
  if (be && !out.some(c => c.email === be)) out.push({ name: 'Board (shared inbox)', role: 'board', title: '', email: be, phone: '' });
  return out;
}

for (const t of targets) {
  const name = t['Property name'];
  if (!name) continue;
  const stage = STAGE_MAP[t['Stage']] || 'lead';
  if (!STAGE_MAP[t['Stage']]) unmatchedStages.add(t['Stage']);
  const h = hoaByName.get(norm(name)) || [...hoaByName.entries()].find(([k]) => k && (norm(name).startsWith(k) || k.startsWith(norm(name))))?.[1];
  const contacts = [];
  const mgrName = t['Community/property manager name'] || '';
  const verEmail = t['Verified email (batch 1)'] || '';
  const pub = t['Public phone/email of mgmt office'] || '';
  if (mgrName || verEmail || firstEmail(pub) || firstPhone(pub)) {
    contacts.push({ name: clip(mgrName || t['Verified recipient'] || t['Management company'] || 'Management office', 100), role: 'management',
      title: '',
      email: verEmail || firstEmail(pub), phone: firstPhone(pub) || (h ? firstPhone(h['Phone']) : '') });
  }
  boardContacts(h).forEach(c => contacts.push(c));
  const notes = [
    t['Rank rationale'] && 'Why: ' + t['Rank rationale'],
    t['Next step'] && 'Next step: ' + t['Next step'],
    t['Notes'] && 'Notes: ' + t['Notes'],
    t['Batch 1 status'] && 'Email batch 1: ' + t['Batch 1 status']
  ].filter(Boolean).join('\n');
  const isCustomer = stage === 'won';
  deals.set(norm(name), {
    id: 'deal_' + slug(name),
    name: clip(name, 160), propertyType: clip(t['Type'], 80), city: clip(t['City'], 80), address: clip(t['Address'], 200),
    units: clip(t['Approx units/acres'], 120), mgmtCompany: clip(t['Management company'], 120),
    contacts: contacts.slice(0, 30),
    currentLandscaper: clip(t['Current landscaper if known'] || (h && h['Current landscape vendor']) || '', 120),
    type: 'maintenance', monthlyValue: null, installValue: null,
    owner: OWNER_MAP[t['Owner']] || 'dustin', stage, nextFollowUp: '',
    source: clip('2027 pipeline research 11/30' + (t['Source URL'] ? ' · ' + t['Source URL'] : ''), 300),
    rank: clip(t['Rank A/B/C'], 4), contractRenewal: '', notes: clip(notes, 4000), lostReason: '', lostFromStage: '',
    currentCustomer: isCustomer, stageChangedAt: '', lastActivityAt: '', wonAt: '', lostAt: '',
    createdAt: now, updatedAt: now, updatedBy: 'seed'
  });
}

// Activity log. Only real touches become activities; other rows go into notes.
const TYPE_MAP = { 'Site walk': 'walkthrough', 'Proposal': 'proposal' };
function activityType(r) {
  if (/^Email/.test(r['Touch type']) && /sent/i.test(r['Outcome'])) return 'email';
  return TYPE_MAP[r['Touch type']] || '';
}
// Extra deals for logged work that is not a row on the target list, or is
// an install/extra for a current customer.
function extraDeal(key, base) {
  if (!deals.has(key)) deals.set(key, Object.assign({
    contacts: [], propertyType: '', city: '', address: '', units: '', mgmtCompany: '', currentLandscaper: '', monthlyValue: null, installValue: null,
    nextFollowUp: '', rank: '', contractRenewal: '', lostReason: '', lostFromStage: '', currentCustomer: false, stageChangedAt: '', lastActivityAt: '',
    wonAt: '', lostAt: '', createdAt: now, updatedAt: now, updatedBy: 'seed', notes: ''
  }, base));
  return deals.get(key);
}
const activities = [];
const counts = { activities: 0, notesOnly: 0, extraDeals: 0 };
log.forEach((r, i) => {
  const date = day(r['Date']); const prop = r['Property']; if (!date || !prop) return;
  const owner = OWNER_MAP[r['Owner']] || 'dustin';
  const amount = Number(r['Amount $']) || null;
  let deal = deals.get(norm(prop)) || [...deals.values()].find(d => norm(d.name) === norm(prop));
  // Current-customer proposals and wins are install/extra deals of their own.
  if (deal && deal.currentCustomer && (r['Touch type'] === 'Proposal' || /^WIN/.test(r['Outcome']) || r['Touch type'] === 'Site walk')) {
    const label = /Clusia/i.test(r['Outcome']) || r['Touch type'] === 'Site walk' ? 'Clusia hedge proposals'
      : /Estimate (\d+)/.test(r['Outcome']) ? 'Estimate ' + /Estimate (\d+)/.exec(r['Outcome'])[1]
      : /WIN/.test(r['Outcome']) ? 'Building clearance tree trim' : 'Extra';
    const won = /^WIN/.test(r['Outcome']);
    const onHold = /on hold/i.test(r['Next step']);
    const ex = extraDeal(norm(prop) + '|' + label, {
      id: 'deal_' + slug(prop + ' ' + label), name: clip(deal.name.replace(/ (Community|Property Owners|Homeowners) Association$/, '') + ' · ' + label, 160),
      type: 'install', owner, stage: won ? 'won' : 'proposal', source: 'Current customer extra (activity log)',
      mgmtCompany: deal.mgmtCompany, city: deal.city, contacts: deal.contacts
    });
    if (amount && !ex.installValue) ex.installValue = amount;
    if (won) { ex.wonAt = date; ex.stageChangedAt = date; }
    if (r['Touch type'] === 'Proposal' && !won) ex.stageChangedAt = date;
    if (onHold) ex.notes += (ex.notes ? '\n' : '') + date + ': ' + r['Next step'];
    if (!ex.createdAt || ex.createdAt === now) {} // keep
    deal = ex; counts.extraDeals += 0;
  }
  if (!deal) {
    // Logged work with no target row (inbound quotes, bids).
    const lost = /Closed: Pass/i.test(r['Outcome']);
    const bid = /Bid submitted/i.test(r['Outcome']);
    const bidAmt = /\$([\d,]+\.\d{2})/.exec(r['Outcome']);
    const fu = /(\d{4}-\d{2}-\d{2})/.exec(r['Next step']);
    deal = extraDeal(norm(prop), {
      id: 'deal_' + slug(prop), name: clip(prop, 160), type: bid ? 'install' : 'maintenance', owner,
      stage: lost ? 'lost' : (bid ? 'proposal' : 'lead'), source: 'Activity log (inbound / bid)',
      installValue: bid && bidAmt ? Number(bidAmt[1].replace(/,/g, '')) : null,
      nextFollowUp: fu ? fu[1] : '', lostAt: lost ? date : '', lostReason: lost ? 'Pass: outside service area' : '', lostFromStage: lost ? 'lead' : '',
      stageChangedAt: date
    });
  }
  const type = activityType(r);
  const fu = /(\d{4}-\d{2}-\d{2})/.exec(r['Next step']);
  if (fu && !deal.nextFollowUp && deal.stage !== 'won' && deal.stage !== 'lost') deal.nextFollowUp = fu[1];
  if (/Mon(day)? 12\/14/.test(r['Next step']) && !deal.nextFollowUp) deal.nextFollowUp = '2026-12-14';
  if (type) {
    activities.push({ id: 'act_' + date.replace(/-/g, '') + '_' + String(i).padStart(3, '0') + '_' + slug(prop).slice(0, 30), dealId: deal.id, dealName: deal.name,
      type, owner, date, note: clip(r['Outcome'] + (r['Next step'] ? '\nNext: ' + r['Next step'] : ''), 2000), amount: type === 'proposal' && amount ? amount : null,
      createdAt: now, source: 'activity-log.csv' });
    counts.activities++;
    if (!deal.lastActivityAt || date > deal.lastActivityAt) deal.lastActivityAt = date;
    if (!deal.stageChangedAt) deal.stageChangedAt = date;
  } else {
    deal.notes = clip((deal.notes ? deal.notes + '\n' : '') + date + ' (' + r['Touch type'] + '): ' + r['Outcome'], 4000);
    counts.notesOnly++;
  }
});

const dealList = [...deals.values()].map(d => { Object.keys(d).forEach(k => d[k] === undefined && delete d[k]); return d; });
const goalsDoc = null; // goals are seeded from the app's defaults on first Save (Goals tab)

const byStage = {}; const byOwner = {};
dealList.forEach(d => { byStage[d.stage] = (byStage[d.stage] || 0) + 1; byOwner[d.owner] = (byOwner[d.owner] || 0) + 1; });
console.log(JSON.stringify({ deals: dealList.length, byStage, byOwner, activities: activities.length, logRowsAsNotes: counts.notesOnly,
  withBoardContacts: dealList.filter(d => d.contacts.some(c => c.role === 'board')).length, withFollowUp: dealList.filter(d => d.nextFollowUp).length,
  unmatchedStages: [...unmatchedStages] }, null, 1));

if (OUT) {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ _comment: 'Built by scripts/seed-sales.mjs from ' + [TARGETS, LOG, HOA].join(', '), deals: dealList, activities }, null, 1));
  console.log('wrote ' + OUT);
}

// ---------- writes ----------
function toValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toValue) } };
  if (typeof v === 'object') return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toValue(x)])) } };
  return { stringValue: String(v) };
}
async function commit(base, headers, coll, docs) {
  let made = 0, skipped = 0;
  for (let i = 0; i < docs.length; i += 200) {
    const chunk = docs.slice(i, i + 200);
    for (const d of chunk) {
      const name = base + '/documents/' + coll + '/' + encodeURIComponent(d.id);
      const body = { writes: [{ update: { name: name.replace(/^https?:\/\/[^/]+\/v1\//, ''), fields: toValue(d).mapValue.fields }, currentDocument: { exists: false } }] };
      const res = await fetch(base + '/documents:commit', { method: 'POST', headers, body: JSON.stringify(body) });
      if (res.ok) made++;
      else { const t = await res.text(); if (/ALREADY_EXISTS|already exists/i.test(t)) skipped++; else throw new Error(coll + '/' + d.id + ': ' + res.status + ' ' + t.slice(0, 300)); }
    }
  }
  console.log(coll + ': created ' + made + ', already there ' + skipped);
}

if (flag('write-emulator')) {
  const host = process.env.FIRESTORE_EMULATOR_HOST || '';
  if (!/^(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(host)) { console.error('Refusing: FIRESTORE_EMULATOR_HOST must be a loopback host:port'); process.exit(2); }
  const base = 'http://' + host + '/v1/projects/' + PROJECT + '/databases/(default)';
  const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer owner' };
  await commit(base, headers, 'salesDeals', dealList);
  await commit(base, headers, 'salesActivities', activities);
} else if (flag('write-live')) {
  const ok = arg('owner-ok', '');
  const token = process.env.SALES_SEED_ID_TOKEN || '';
  if (!ok) { console.error('Refusing: --owner-ok <message id> is required for a live write'); process.exit(2); }
  if (!token) { console.error('Refusing: SALES_SEED_ID_TOKEN (manager ID token) is not set'); process.exit(2); }
  const base = 'https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)';
  const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token };
  console.log('LIVE write to ' + PROJECT + ' (owner OK ' + ok + ')');
  await commit(base, headers, 'salesDeals', dealList);
  await commit(base, headers, 'salesActivities', activities);
} else {
  console.log('Dry run only. Nothing written.');
}
