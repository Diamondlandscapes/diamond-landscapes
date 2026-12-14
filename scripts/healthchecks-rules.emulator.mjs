// Rules tests for the Plant Health Checks fragment, on a LOCAL Firestore
// emulator. Never talks to the live project.
//
//   node scripts/healthchecks-rules.emulator.mjs [path/to/current/golden.rules]
//
// With a golden path, the fragment is inserted before the golden's final
// catch-all, which is how it would ship. Without one, a minimal wrapper with
// the same isManager()/isCrewAnon() helpers is used.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const H = require('./healthchecks-model.js');
const fragment = fs.readFileSync(path.join(here, '..', 'firestore.healthChecks.rules'), 'utf8');
const goldenPath = process.argv[2] && fs.existsSync(process.argv[2]) ? process.argv[2] : '';
const PROJECT = 'demo-health';
const PORT = 8189;

function buildRules() {
  if (goldenPath) {
    const g = fs.readFileSync(goldenPath, 'utf8');
    const anchor = '    match /{document=**} { allow read, write: if false; }';
    if (g.includes('// ---- PLANT HEALTH CHECKS RULES END ----')) return g; // already merged: test the exact deployed bytes
    if (!g.includes(anchor)) throw new Error('golden has no catch-all anchor');
    return g.replace(anchor, () => fragment + '\n' + anchor);
  }
  return [
    "rules_version = '2';", 'service cloud.firestore {', '  match /databases/{database}/documents {',
    '    function isSignedIn() { return request.auth != null; }',
    "    function hasEmail() { return isSignedIn() && 'email' in request.auth.token; }",
    "    function isManager() { return hasEmail() && 'email_verified' in request.auth.token && request.auth.token.email_verified == true && request.auth.token.email == 'contact@yourdiamondlawn.com'; }",
"    function isCrewAnon() { return request.auth != null && (request.auth.token.firebase.sign_in_provider == 'anonymous' || (request.auth.token.firebase.sign_in_provider == 'password' && request.auth.token.email.matches('^[a-z]+@crew[.]diamondlandscapes[.]app$') && request.auth.uid in ['P5SBo6F6RnWyYJAsOq6urWxTtLw2'])); }",
    "    match /flags/{docId} { allow read, create: if isManager() || isCrewAnon(); }",
    "    match /workOrders/{docId} { allow read: if isManager() || isCrewAnon(); allow create: if isManager(); }",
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
  crew: token({ uid: 'anon1', firebase: { sign_in_provider: 'anonymous', identities: {} } }),
  crewLogin: token({ uid: 'P5SBo6F6RnWyYJAsOq6urWxTtLw2', email: 'rudy@crew.diamondlandscapes.app', email_verified: false, firebase: { sign_in_provider: 'password', identities: {} } }),
  stranger: token({ uid: 'zzzz', email: 'evil@crew.diamondlandscapes.app', email_verified: false, firebase: { sign_in_provider: 'password', identities: {} } }),
  aspen: token({ uid: 'asp', email: 'aspen-residents@example.com', email_verified: true, firebase: { sign_in_provider: 'password', identities: {} } }),
  readBot: token({ uid: 'rb', email: 'read-bot@diamond-landscapes.internal', email_verified: true, firebase: { sign_in_provider: 'password', identities: {} } })
};
const PHASE_B = !!goldenPath && fs.readFileSync(goldenPath, 'utf8').includes('function isCrewOrPortal()');
const CREW = PHASE_B ? 'crewLogin' : 'crew';
const base = 'http://127.0.0.1:' + PORT + '/v1/projects/' + PROJECT + '/databases/(default)/documents';
function val(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(val) } };
  if (typeof v === 'object') return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, val(x)])) } };
  return { stringValue: String(v) };
}
function body(o) { const c = Object.assign({}, o); delete c.id; return c; }
async function put(who, coll, id, data) {
  const r = await fetch(base + '/' + coll + '/' + encodeURIComponent(id), { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + USERS[who] }, body: JSON.stringify({ fields: val(body(data)).mapValue.fields }) });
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
  if (!lr.ok) { console.error('rules load failed', lr.status, lt.slice(0, 3000)); emu.kill('SIGTERM'); process.exit(1); }
  console.log('rules loaded' + (goldenPath ? ' (golden + fragment: ' + path.basename(goldenPath) + ')' : ' (minimal wrapper)'));

  const project = { id: 'prj_testabcd1234', name: 'TEST install', propertyId: 'prop1', propertyName: 'TEST Lexington club', date: '2026-12-12' };
  const sections = [0, 1, 2].map(i => ({ id: 'sec_testsec0000' + i, projectId: project.id, stopKey: 'home-' + i, stopLabel: (7800 + i) + ' Unit B', status: 'complete', stopSort: i, completedAt: '2026-12-12T15:00:00Z' }));
  const routes = [['2026-12-02'], ['2026-12-03'], ['2026-12-09'], ['2026-12-10']].map((d, i) => ({ id: 'r' + i, date: d[0], stops: [{ propId: 'prop1' }] }));
  const out = H.plan({ project, sections, property: { id: 'prop1' }, routes, today: '2026-12-14', baseDate: '2026-12-12', createdBy: 'Manager', now: '2026-12-14T22:00:00Z' });
  if (!out.ok) throw new Error(out.error);
  const check = out.checks[0];
  const item = out.items[0];
  expect('manager creates plan', await put('manager', 'healthPlans', project.id, out.plan), 200);
  expect('manager creates check', await put('manager', 'healthChecks', check.id, check), 200);
  expect('manager creates item', await put('manager', 'healthCheckItems', item.id, item), 200);
  expect('manager creates item 2', await put('manager', 'healthCheckItems', out.items[1].id, out.items[1]), 200);
  expect('crew reads check', await get(CREW, 'healthChecks', check.id), 200);
  expect('crew lists checks', await get(CREW, 'healthChecks'), 200);
  expect('crew lists items', await get(CREW, 'healthCheckItems'), 200);
  expect('crew login reads items', await get('crewLogin', 'healthCheckItems', item.id), 200);
  if (PHASE_B) expect('Phase B: anonymous cannot read checks', await get('crew', 'healthChecks', check.id), 403);
  expect('crew cannot read plans', await get('crew', 'healthPlans', project.id), 403);
  expect('stranger crew-domain login cannot read', await get('stranger', 'healthCheckItems', item.id), goldenPath ? 403 : 403);
  expect('aspen login cannot read', await get('aspen', 'healthChecks', check.id), 403);
  expect('read-bot cannot read items', await get('readBot', 'healthCheckItems', item.id), 403);
  expect('crew cannot create check', await put('crew', 'healthChecks', 'hc_crewmade0001', Object.assign({}, check, { id: 'hc_crewmade0001' })), 403);
  expect('crew cannot create item', await put('crew', 'healthCheckItems', 'hc_crewmade0001_00', Object.assign({}, item)), 403);
  expect('crew cannot delete item', await del('crew', 'healthCheckItems', item.id), 403);
  expect('check must be General Team', await put('manager', 'healthChecks', check.id, Object.assign({}, check, { assignedTo: 'rudy' })), 403);
  expect('check name with a price denied', await put('manager', 'healthChecks', check.id, Object.assign({}, check, { name: 'Check $40' })), 403);
  expect('check extra key denied', await put('manager', 'healthChecks', check.id, Object.assign({}, check, { rate: 5 })), 403);

  const ph = (n) => ({ url: 'https://firebasestorage.googleapis.com/x' + n, path: 'projects/' + project.id + '/' + item.sectionId + '/health_abcdef' + n + '.jpg', at: '2027-01-13T15:00:00Z', by: 'Rudy' });
  expect('crew Looks good without a photo denied', await put(CREW, 'healthCheckItems', item.id, Object.assign({}, item, { result: 'ok', checkedAt: '2027-01-13T15:00:00Z', checkedBy: 'Rudy' })), 403);
  const withPhoto = Object.assign({}, item, { photos: [ph(1)] });
  expect('crew adds a photo', await put(CREW, 'healthCheckItems', item.id, withPhoto), 200);
  expect('crew photo at a wrong path denied', await put(CREW, 'healthCheckItems', item.id, Object.assign({}, withPhoto, { photos: [ph(1), Object.assign(ph(2), { path: 'photos/x.jpg' })] })), 403);
  expect('crew two photos in one write denied', await put(CREW, 'healthCheckItems', item.id, Object.assign({}, withPhoto, { photos: [ph(1), ph(2), ph(3)] })), 403);
  expect('crew cannot remove a photo', await put(CREW, 'healthCheckItems', item.id, Object.assign({}, item, { photos: [] })), 403);
  expect('crew flag without a note denied', await put(CREW, 'healthCheckItems', item.id, Object.assign({}, withPhoto, { result: 'flag', issueType: 'dead', note: '', checkedAt: '2027-01-13T15:00:00Z', checkedBy: 'Rudy' })), 403);
  expect('crew flag with a bad type denied', await put(CREW, 'healthCheckItems', item.id, Object.assign({}, withPhoto, { result: 'flag', issueType: 'aliens', note: 'x', checkedAt: '2027-01-13T15:00:00Z', checkedBy: 'Rudy' })), 403);
  expect('crew note with a price denied', await put(CREW, 'healthCheckItems', item.id, Object.assign({}, withPhoto, { result: 'flag', issueType: 'dead', note: 'replace for $40', checkedAt: '2027-01-13T15:00:00Z', checkedBy: 'Rudy' })), 403);
  expect('crew flags an issue with note', await put(CREW, 'healthCheckItems', item.id, Object.assign({}, withPhoto, { result: 'flag', issueType: 'dead', note: 'Two crotons brown', checkedAt: '2027-01-13T15:00:00Z', checkedBy: 'Rudy', flagId: 'flag123' })), 200);
  expect('crew cannot rename the address', await put(CREW, 'healthCheckItems', item.id, Object.assign({}, withPhoto, { stopLabel: 'Other', result: 'flag', issueType: 'dead', note: 'Two crotons brown', checkedAt: '2027-01-13T15:00:00Z', checkedBy: 'Rudy', flagId: 'flag123' })), 403);
  expect('crew cannot set a fix work order', await put(CREW, 'healthCheckItems', item.id, Object.assign({}, withPhoto, { result: 'flag', issueType: 'dead', note: 'Two crotons brown', checkedAt: '2027-01-13T15:00:00Z', checkedBy: 'Rudy', flagId: 'flag123', fixWorkOrderId: 'wo_1' })), 403);
  const item2 = out.items[1];
  expect('crew login photo + Looks good', await put('crewLogin', 'healthCheckItems', item2.id, Object.assign({}, item2, { photos: [Object.assign(ph(4), { path: 'projects/' + project.id + '/' + item2.sectionId + '/health_abcdef4.jpg' })] })), 200);
  expect('crew login Looks good', await put('crewLogin', 'healthCheckItems', item2.id, Object.assign({}, item2, { photos: [Object.assign(ph(4), { path: 'projects/' + project.id + '/' + item2.sectionId + '/health_abcdef4.jpg' })], result: 'ok', checkedAt: '2027-01-13T15:05:00Z', checkedBy: 'Rudy' })), 200);
  expect('aspen cannot write item', await put('aspen', 'healthCheckItems', item2.id, Object.assign({}, item2, { result: '' })), 403);
  expect('manager links a fix work order', await put('manager', 'healthCheckItems', item.id, Object.assign({}, withPhoto, { result: 'flag', issueType: 'dead', note: 'Two crotons brown', checkedAt: '2027-01-13T15:00:00Z', checkedBy: 'Rudy', flagId: 'flag123', fixWorkOrderId: 'wo_123' })), 200);
  const flag = H.flagFor(Object.assign({}, withPhoto, { issueType: 'dead', note: 'Two crotons brown' }), check, { id: 'flag123', by: 'Rudy', dateText: '1/13/2027' });
  expect('crew creates the /flags alert (existing rule)', await put(CREW, 'flags', 'flag123', flag), 200);
  const wo = H.fixWorkOrder(Object.assign({}, withPhoto, { issueType: 'dead', note: 'Two crotons brown' }), check, { id: 'wo_123', dateText: '1/13/2027', dueDate: '2027-01-14' });
  expect('manager creates the fix work order (existing rule)', await put('manager', 'workOrders', 'wo_123', wo), 200);
  expect('crew cannot create a work order', await put('crew', 'workOrders', 'wo_124', wo), 403);
  expect('manager deletes plan', await del('manager', 'healthPlans', project.id), 200);
} catch (e) {
  console.error(e); failN++;
} finally {
  emu.kill('SIGTERM');
}
console.log(pass + ' passed, ' + failN + ' failed');
process.exit(failN ? 1 : 0);
