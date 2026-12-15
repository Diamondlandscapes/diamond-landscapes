// Rules tests for the Sales CRM fragment, on a LOCAL Firestore emulator.
// Never talks to the live project. No npm packages needed (uses the
// emulator jar the Firebase CLI caches, and plain fetch).
//
//   node scripts/sales-rules.emulator.mjs [path/to/golden.rules] [seed.json]
//
// With a golden ruleset path, the fragment is inserted before its final
// catch-all, which is how it would ship. Without one, a minimal wrapper
// with the same isManager()/isCrewAuth() helpers is used.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const M = require('./sales-model.js');
const fragment = fs.readFileSync(path.join(here, '..', 'firestore.sales.rules'), 'utf8');
const goldenPath = process.argv[2] && fs.existsSync(process.argv[2]) ? process.argv[2] : '';
const seedPath = process.argv[3] && fs.existsSync(process.argv[3]) ? process.argv[3] : '';
const PROJECT = 'demo-sales';
const PORT = 8187;

function buildRules() {
  if (goldenPath) {
    const g = fs.readFileSync(goldenPath, 'utf8');
    const anchor = '    match /{document=**} { allow read, write: if false; }';
    if (!g.includes(anchor)) throw new Error('golden has no catch-all anchor');
    return g.replace(anchor, () => fragment + '\n' + anchor);
  }
  return [
    "rules_version = '2';", 'service cloud.firestore {', '  match /databases/{database}/documents {',
    '    function isSignedIn() { return request.auth != null; }',
    "    function hasEmail() { return isSignedIn() && 'email' in request.auth.token; }",
    "    function isManager() { return hasEmail() && 'email_verified' in request.auth.token && request.auth.token.email_verified == true && request.auth.token.email == 'contact@yourdiamondlawn.com'; }",
    "    function isCrewAuth() { return request.auth != null && request.auth.token.firebase.sign_in_provider == 'anonymous'; }",
    fragment,
    '    match /{document=**} { allow read, write: if false; }', '  }', '}', ''
  ].join('\n');
}

function b64(o) { return Buffer.from(JSON.stringify(o)).toString('base64url'); }
function token(claims) {
  const now = Math.floor(Date.now() / 1000);
  const p = Object.assign({ iss: 'https://securetoken.google.com/' + PROJECT, aud: PROJECT, iat: now, exp: now + 3600, auth_time: now, sub: claims.uid, user_id: claims.uid }, claims);
  return b64({ alg: 'none', kid: 'fakekid', typ: 'JWT' }) + '.' + b64(p) + '.';
}
const USERS = {
  manager: token({ uid: 'mgr', email: 'contact@yourdiamondlawn.com', email_verified: true, firebase: { sign_in_provider: 'password', identities: {} } }),
  managerUnverified: token({ uid: 'mgr2', email: 'contact@yourdiamondlawn.com', email_verified: false, firebase: { sign_in_provider: 'password', identities: {} } }),
  crew: token({ uid: 'anon1', firebase: { sign_in_provider: 'anonymous', identities: {} } }),
  aspen: token({ uid: 'asp', email: 'aspen-residents@example.com', email_verified: true, firebase: { sign_in_provider: 'password', identities: {} } }),
  readBot: token({ uid: 'rb', email: 'read-bot@diamond-landscapes.internal', email_verified: true, firebase: { sign_in_provider: 'password', identities: {} } })
};
const base = 'http://127.0.0.1:' + PORT + '/v1/projects/' + PROJECT + '/databases/(default)/documents';

function val(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(val) } };
  if (typeof v === 'object') return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, val(x)])) } };
  return { stringValue: String(v) };
}
async function put(who, coll, id, data) {
  const r = await fetch(base + '/' + coll + '/' + encodeURIComponent(id), { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + USERS[who] }, body: JSON.stringify({ fields: val(data).mapValue.fields }) });
  return r.status;
}
async function get(who, coll, id) {
  const r = await fetch(base + '/' + coll + (id ? '/' + encodeURIComponent(id) : ''), { headers: { Authorization: 'Bearer ' + USERS[who] } });
  return r.status;
}
async function del(who, coll, id) {
  const r = await fetch(base + '/' + coll + '/' + encodeURIComponent(id), { method: 'DELETE', headers: { Authorization: 'Bearer ' + USERS[who] } });
  return r.status;
}

function findJar() {
  if (process.env.FIRESTORE_EMULATOR_JAR) return process.env.FIRESTORE_EMULATOR_JAR;
  const dir = path.join(os.homedir(), '.cache', 'firebase', 'emulators');
  const f = fs.readdirSync(dir).filter(x => /^cloud-firestore-emulator.*\.jar$/.test(x)).sort().pop();
  if (!f) throw new Error('no firestore emulator jar in ' + dir);
  return path.join(dir, f);
}

const emu = spawn('java', ['-jar', findJar(), '--host', '127.0.0.1', '--port', String(PORT)], { stdio: ['ignore', 'pipe', 'pipe'] });
let ready = false;
emu.stdout.on('data', d => { if (/running|Dev App Server is now running/i.test(String(d))) ready = true; });
emu.stderr.on('data', d => { if (/running/i.test(String(d))) ready = true; });
async function waitUp() {
  for (let i = 0; i < 120; i++) {
    try { const r = await fetch('http://127.0.0.1:' + PORT + '/'); if (r.ok || r.status) return; } catch (e) {}
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error('emulator did not start');
}

let pass = 0, failN = 0;
function expect(name, got, want) {
  const ok = Array.isArray(want) ? want.includes(got) : got === want;
  if (ok) pass++; else failN++;
  console.log((ok ? 'ok   ' : 'FAIL ') + name + ' -> ' + got + (ok ? '' : ' (want ' + want + ')'));
}

try {
  await waitUp();
  const rulesText = buildRules();
  const lr = await fetch('http://127.0.0.1:' + PORT + '/emulator/v1/projects/' + PROJECT + ':securityRules', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: rulesText }] } }) });
  const lt = await lr.text();
  if (!lr.ok) { console.error('rules load failed', lr.status, lt.slice(0, 2000)); emu.kill('SIGTERM'); process.exit(1); }
  console.log('rules loaded' + (goldenPath ? ' (golden + fragment: ' + path.basename(goldenPath) + ')' : ' (minimal wrapper)'));

  const now = new Date().toISOString();
  const deal = Object.assign(M.normalizeDeal({ id: 'deal_test', name: 'TEST HOA', owner: 'ae', monthlyValue: 4200.5, contacts: [{ name: 'A', role: 'board' }] }), { updatedAt: now, updatedBy: 'manager', createdAt: now });
  expect('manager creates UI-shaped deal', await put('manager', 'salesDeals', 'deal_test', deal), 200);
  expect('manager reads deal', await get('manager', 'salesDeals', 'deal_test'), 200);
  expect('manager lists deals', await get('manager', 'salesDeals'), 200);
  expect('crew (anonymous) cannot read deal', await get('crew', 'salesDeals', 'deal_test'), 403);
  expect('crew cannot list deals', await get('crew', 'salesDeals'), 403);
  expect('crew cannot write deal', await put('crew', 'salesDeals', 'deal_x', deal), 403);
  expect('aspen login cannot read', await get('aspen', 'salesDeals', 'deal_test'), 403);
  expect('read-bot cannot read', await get('readBot', 'salesDeals', 'deal_test'), 403);
  expect('unverified manager email cannot read', await get('managerUnverified', 'salesDeals', 'deal_test'), 403);
  expect('extra key denied', await put('manager', 'salesDeals', 'deal_test', Object.assign({}, deal, { rate: 1 })), 403);
  expect('bad stage denied', await put('manager', 'salesDeals', 'deal_test', Object.assign({}, deal, { stage: 'maybe' })), 403);
  expect('bad owner denied', await put('manager', 'salesDeals', 'deal_test', Object.assign({}, deal, { owner: 'bob' })), 403);
  expect('creditedTo ae accepted', await put('manager', 'salesDeals', 'deal_test', Object.assign({}, deal, { creditedTo: 'ae' })), 200);
  expect('creditedTo bob denied', await put('manager', 'salesDeals', 'deal_test', Object.assign({}, deal, { creditedTo: 'bob' })), 403);
  const noCredit = Object.assign({}, deal);
  delete noCredit.creditedTo;
  expect('deal without creditedTo accepted', await put('manager', 'salesDeals', 'deal_test', noCredit), 200);
  expect('id mismatch denied', await put('manager', 'salesDeals', 'deal_other', deal), 403);
  expect('negative value denied', await put('manager', 'salesDeals', 'deal_test', Object.assign({}, deal, { monthlyValue: -5 })), 403);
  const act = { id: 'act_1', dealId: 'deal_test', dealName: 'TEST HOA', type: 'proposal', owner: 'dustin', date: '2026-12-14', note: 'x', amount: 9500, createdAt: now, updatedAt: now, updatedBy: 'manager' };
  expect('manager logs activity', await put('manager', 'salesActivities', 'act_1', act), 200);
  expect('reply activity accepted', await put('manager', 'salesActivities', 'act_1', Object.assign({}, act, { type: 'reply', note: 'They replied, interested' })), 200);
  expect('bad activity type denied', await put('manager', 'salesActivities', 'act_1', Object.assign({}, act, { type: 'text' })), 403);
  expect('bad activity date denied', await put('manager', 'salesActivities', 'act_1', Object.assign({}, act, { date: 'Dec 14' })), 403);
  expect('crew cannot read activities', await get('crew', 'salesActivities'), 403);
  const goals = Object.assign(M.default2027Goals(), { updatedAt: now, updatedBy: 'manager' });
  expect('manager saves goals 2027', await put('manager', 'salesGoals', '2027', goals), 200);
  expect('crew cannot read goals', await get('crew', 'salesGoals', '2027'), 403);
  expect('goals bad doc id denied', await put('manager', 'salesGoals', 'abc', Object.assign({}, goals, { id: 'abc' })), 403);
  expect('goals delete denied', await del('manager', 'salesGoals', '2027'), 403);
  expect('manager deletes activity', await del('manager', 'salesActivities', 'act_1'), 200);
  expect('manager deletes deal', await del('manager', 'salesDeals', 'deal_test'), 200);
  expect('crew cannot delete', await del('crew', 'salesDeals', 'deal_test'), 403);

  if (seedPath) {
    const seed = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
    let bad = [];
    for (const d of seed.deals) { const s = await put('manager', 'salesDeals', d.id, d); if (s !== 200) bad.push('deal ' + d.id + ' ' + s); }
    for (const a of seed.activities) { const s = await put('manager', 'salesActivities', a.id, a); if (s !== 200) bad.push('act ' + a.id + ' ' + s); }
    expect('every seed row passes the rules (' + seed.deals.length + ' deals, ' + seed.activities.length + ' activities)', bad.length, 0);
    if (bad.length) console.log(bad.slice(0, 10).join('\n'));
  }
} catch (e) {
  console.error(e); failN++;
} finally {
  emu.kill('SIGTERM');
}
console.log(pass + ' passed, ' + failN + ' failed');
process.exit(failN ? 1 : 0);
