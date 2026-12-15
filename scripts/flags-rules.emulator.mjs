// Rules checks for the flag photo list and crew pay records.
// Uses the repo fragment firestore.rules.projects-full on a LOCAL emulator.
// That file is not the live golden. Nothing here talks to the live project.
//
//   node scripts/flags-rules.emulator.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const rulesText = fs.readFileSync(path.join(here, '..', 'firestore.rules.projects-full'), 'utf8');
const PROJECT = 'demo-flags';
const PORT = 8193;

function b64(o) { return Buffer.from(JSON.stringify(o)).toString('base64url'); }
function token(claims) {
  const now = Math.floor(Date.now() / 1000);
  const p = Object.assign({ iss: 'https://securetoken.google.com/' + PROJECT, aud: PROJECT, iat: now, exp: now + 3600, auth_time: now, sub: claims.uid, user_id: claims.uid }, claims);
  return b64({ alg: 'none', kid: 'fakekid', typ: 'JWT' }) + '.' + b64(p) + '.';
}
const USERS = {
  manager: token({ uid: 'mgr', email: 'contact@yourdiamondlawn.com', email_verified: true, firebase: { sign_in_provider: 'password', identities: {} } }),
  crew: token({ uid: 'anon1', firebase: { sign_in_provider: 'anonymous', identities: {} } }),
  crewLogin: token({ uid: 'yulieth', email: 'yulieth@crew.diamondlandscapes.app', email_verified: false, firebase: { sign_in_provider: 'password', identities: {} } })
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
    try { const r = await fetch('http://127.0.0.1:' + PORT + '/'); if (r.status) return; } catch (e) {}
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error('emulator did not start');
}

let pass = 0, failN = 0;
function expect(name, got, want) {
  const ok = got === want;
  if (ok) pass++; else failN++;
  console.log((ok ? 'ok   ' : 'FAIL ') + name + ' -> ' + got + (ok ? '' : ' (want ' + want + ')'));
}

try {
  await waitUp();
  const lr = await fetch('http://127.0.0.1:' + PORT + '/emulator/v1/projects/' + PROJECT + ':securityRules', {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: rulesText }] } })
  });
  if (!lr.ok) {
    console.error('rules load failed', lr.status, (await lr.text()).slice(0, 2000));
    emu.kill('SIGTERM');
    process.exit(1);
  }
  console.log('rules loaded (firestore.rules.projects-full)');

  const flag = {
    id: 'flag_test', propId: 'prop_test', note: 'Clock is blank', resolved: false,
    photosRequired: 2,
    photoLabels: [{ en: 'Irrigation clock', es: 'Reloj de riego' }, { en: 'New plants front', es: 'Plantas nuevas al frente' }]
  };
  expect('manager creates a flag', await put('manager', 'flags', 'flag_test', flag), 200);
  const resolved = Object.assign({}, flag, {
    resolved: true, resolveNote: 'Replaced the clock', resolveDate: 'Dec 15, 2026', resolvedBy: 'Yulieth',
    resolvePhotos: ['https://example.com/a.jpg', 'https://example.com/b.jpg'],
    resolvePhoto: 'https://example.com/a.jpg'
  });
  expect('anonymous crew can save the resolution photo list', await put('crew', 'flags', 'flag_test', resolved), 200);
  expect('anonymous crew cannot change how many photos are required', await put('crew', 'flags', 'flag_test', Object.assign({}, resolved, { photosRequired: 1 })), 403);
  expect('password crew login cannot update a flag on this fragment', await put('crewLogin', 'flags', 'flag_test', resolved), 403);

  expect('manager saves a day rate', await put('manager', 'crewPrivate', 'yulieth', { id: 'yulieth', dailyRate: 180 }), 200);
  expect('manager reads a day rate', await get('manager', 'crewPrivate', 'yulieth'), 200);
  expect('anonymous crew cannot read a day rate', await get('crew', 'crewPrivate', 'yulieth'), 403);
  expect('anonymous crew cannot list day rates', await get('crew', 'crewPrivate'), 403);
  expect('password crew login cannot read a day rate', await get('crewLogin', 'crewPrivate', 'yulieth'), 403);
  expect('password crew login cannot write a day rate', await put('crewLogin', 'crewPrivate', 'yulieth', { id: 'yulieth', dailyRate: 1 }), 403);

  const notes = { id: 'prop_notes', monthlyRate: 180, managerNotes: 'Owner only\nDog in back' };
  expect('manager saves private property notes', await put('manager', 'propertyPrivate', 'prop_notes', notes), 200);
  expect('manager reads private property notes', await get('manager', 'propertyPrivate', 'prop_notes'), 200);
  expect('anonymous crew cannot read private property notes', await get('crew', 'propertyPrivate', 'prop_notes'), 403);
  expect('anonymous crew cannot list private property notes', await get('crew', 'propertyPrivate'), 403);
  expect('password crew login cannot read private property notes', await get('crewLogin', 'propertyPrivate', 'prop_notes'), 403);
  expect('password crew login cannot write private property notes', await put('crewLogin', 'propertyPrivate', 'prop_notes', notes), 403);
  expect('a note longer than 8000 characters is denied', await put('manager', 'propertyPrivate', 'prop_notes', Object.assign({}, notes, { managerNotes: 'x'.repeat(8001) })), 403);
} catch (e) {
  console.error(e);
  failN++;
} finally {
  emu.kill('SIGTERM');
}
console.log(pass + ' passed, ' + failN + ' failed');
process.exit(failN ? 1 : 0);
