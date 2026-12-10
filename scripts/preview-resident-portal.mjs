// Local preview of the Aspen Ridge portal. Emulators only.
// Does not deploy rules and does not touch diamond-landscapes-f676b.
//
//   node scripts/preview-resident-portal.mjs
//
// Then open the URLs it prints. Passwords exist only in the emulator.

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');

function wrapFirestore(fragment) {
  return [
    "rules_version = '2';",
    'service cloud.firestore {',
    '  match /databases/{database}/documents {',
    '    function isManager() {',
    '      return request.auth != null',
    '        && request.auth.token.email_verified == true',
    "        && request.auth.token.firebase.sign_in_provider == 'password'",
    "        && request.auth.token.email == 'owner@yourdiamondlawn.com';",
    '    }',
    fragment,
    '    match /properties/{id} {',
    '      allow read: if isCrewAuth() || isManager();',
    '      allow create, update, delete: if isManager();',
    '    }',
    '    match /propertyPrivate/{id} {',
    '      allow read, create, update, delete: if isManager();',
    '    }',
    '    match /workOrders/{id} {',
    '      allow read: if isCrewAuth() || isManager();',
    '      allow create, update: if isCrewAuth() || isManager();',
    '      allow delete: if isManager();',
    '    }',
    '    match /customerRequests/{id} {',
    '      allow read, create, update, delete: if isCrewAuth() || isManager();',
    '    }',
    '    match /propertyDirectory/{id} {',
    '      allow read: if isCrewAuth() || isManager();',
    '      allow create, update, delete: if isManager();',
    '    }',
    '  }',
    '}',
    ''
  ].join('\n');
}

function wrapStorage(fragment) {
  return [
    "rules_version = '2';",
    'service firebase.storage {',
    '  match /b/{bucket}/o {',
    '    function isManager() {',
    '      return request.auth != null',
    '        && request.auth.token.email_verified == true',
    "        && request.auth.token.firebase.sign_in_provider == 'password'",
    "        && request.auth.token.email == 'owner@yourdiamondlawn.com';",
    '    }',
    fragment,
    '    match /photos/{allPaths=**} {',
    '      allow read: if isCrewAuth() || isManager();',
    '      allow write: if isCrewAuth() || isManager();',
    '    }',
    '  }',
    '}',
    ''
  ].join('\n');
}

if (!process.env.FIRESTORE_EMULATOR_HOST) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aspen-preview-'));
  fs.writeFileSync(path.join(dir, 'firestore.rules'), wrapFirestore(fs.readFileSync(path.join(root, 'firestore.residentPortal.rules'), 'utf8')));
  fs.writeFileSync(path.join(dir, 'storage.rules'), wrapStorage(fs.readFileSync(path.join(root, 'storage.residentPortal.rules'), 'utf8')));
  fs.writeFileSync(path.join(dir, 'firebase.json'), JSON.stringify({
    firestore: { rules: 'firestore.rules' },
    storage: { rules: 'storage.rules' },
    emulators: {
      auth: { port: 9099 },
      firestore: { port: 8080 },
      storage: { port: 9199 },
      ui: { enabled: false },
      singleProjectMode: true
    }
  }));
  fs.writeFileSync(path.join(dir, '.firebaserc'), JSON.stringify({ projects: { default: 'demo-aspen' } }));
  const firebase = process.env.FIREBASE_BIN || 'firebase';
  const child = spawnSync(firebase, [
    'emulators:exec', '--only', 'auth,firestore,storage', '--project', 'demo-aspen',
    process.execPath + ' ' + JSON.stringify(fileURLToPath(import.meta.url))
  ], { cwd: dir, stdio: 'inherit', env: process.env });
  process.exit(child.status == null ? 1 : child.status);
}

const sdk = process.env.FIREBASE_SDK || '/tmp/aspen-fb/node_modules/firebase';
const { initializeApp } = await import(pathToFileURL(sdk + '/app/dist/index.mjs').href);
const { getAuth, connectAuthEmulator, signInWithEmailAndPassword, signInAnonymously } = await import(pathToFileURL(sdk + '/auth/dist/index.mjs').href);
const { getFirestore, connectFirestoreEmulator, doc, setDoc, writeBatch, serverTimestamp, updateDoc } = await import(pathToFileURL(sdk + '/firestore/dist/index.mjs').href);
const model = await import('./resident-portal-model.mjs');

const catalog = JSON.parse(fs.readFileSync(path.join(root, 'aspen/addresses.json'), 'utf8'));
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const [fsName, fsPort] = process.env.FIRESTORE_EMULATOR_HOST.split(':');
const [stName, stPort] = process.env.FIREBASE_STORAGE_EMULATOR_HOST.split(':');
const bucket = 'demo-aspen.appspot.com';
let n = 0;

async function signup(email, password, uid) {
  const res = await fetch('http://' + authHost + '/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ email, password, emailVerified: true, localId: uid, returnSecureToken: true })
  });
  if (!res.ok) throw new Error(await res.text());
}

function client(label) {
  const app = initializeApp({
    apiKey: 'demo-aspen', authDomain: 'localhost', projectId: 'demo-aspen',
    storageBucket: bucket, appId: 'demo-aspen'
  }, 'preview-' + label + '-' + (++n));
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://' + authHost, { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, fsName, Number(fsPort));
  return { auth, db };
}

await signup('owner@yourdiamondlawn.com', 'Aspen-owner-test-1', 'ownerUid');
await signup(model.ASPEN_RESIDENT_EMAIL, 'Aspen-resident-test-1', 'residentUid');
await signup(model.ASPEN_ONSITE_EMAIL, 'Aspen-onsite-test-1', 'onsiteUid');

const owner = client('owner');
await signInWithEmailAndPassword(owner.auth, 'owner@yourdiamondlawn.com', 'Aspen-owner-test-1');
await setDoc(doc(owner.db, 'residentPortal', 'aspen'), {
  enabled: true,
  propertyId: catalog.propertyId,
  communityName: 'Aspen Ridge',
  residentEmail: model.ASPEN_RESIDENT_EMAIL,
  updatedAt: serverTimestamp()
});
for (const a of catalog.addresses) {
  await setDoc(doc(owner.db, 'residentPortalAddresses', a.id), {
    propertyId: catalog.propertyId,
    addressId: a.id,
    fullAddress: a.fullAddress,
    label: a.label,
    active: true
  });
}
await setDoc(doc(owner.db, 'properties', catalog.propertyId), {
  name: 'Aspen Ridge',
  address: 'Aspen Ridge',
  monthlyRate: 4200,
  community: {
    enabled: true,
    addresses: catalog.addresses.map(function(a) {
      return { id: a.id, fullAddress: a.fullAddress, label: a.label };
    })
  }
});
await setDoc(doc(owner.db, 'propertyPrivate', catalog.propertyId), { monthlyRate: 4200 });

const resident = client('resident');
const residentCred = await signInWithEmailAndPassword(resident.auth, model.ASPEN_RESIDENT_EMAIL, 'Aspen-resident-test-1');
function findAddr(re) {
  var found = catalog.addresses.find(function(a) { return re.test(a.fullAddress || ''); });
  if (!found) throw new Error('missing sample address ' + re);
  return found;
}
const cir = findAddr(/Aspen Ridge Cir/);
const ct = findAddr(/Aspen Ridge Ct/);
const green = findAddr(/Aspen Green Ct/);
const parker = findAddr(/Parker Ridge Ct/);
const samples = [
  { addressId: cir.id, fullAddress: cir.fullAddress, type: 'weeds', name: 'Pat Homeowner', desc: 'Weeds along the back fence by the air conditioner', email: 'pat@example.com', photo: true },
  { addressId: ct.id, fullAddress: ct.fullAddress, type: 'estimate', name: 'Jordan Lee', desc: 'The side yard needs new plants and mulch. Please come look.', email: 'jordan@example.com', photo: false },
  { addressId: green.id, fullAddress: green.fullAddress, type: 'trimming', name: 'Sam Rivera', desc: 'Hedge along the driveway is covering the walk.', email: 'sam@example.com', photo: false },
  { addressId: parker.id, fullAddress: parker.fullAddress, type: 'irrigation', name: 'Alex Nguyen', desc: 'Two sprinkler heads by the mailbox are not popping up.', email: 'alex@example.com', photo: true }
];

async function createRequest(sample, slotIndex) {
  const plan = model.slotPlans(new Date(), sample.addressId)[slotIndex] || model.slotPlans(new Date(), sample.addressId)[0];
  const id = model.newRequestId(Date.now() + slotIndex);
  const type = model.requestType(sample.type);
  const paths = sample.photo ? [model.photoPath(id, 0)] : [];
  const batch = writeBatch(resident.db);
  batch.set(doc(resident.db, 'residentRequests', id), {
    propertyId: catalog.propertyId,
    addressId: sample.addressId,
    addressLabel: sample.fullAddress,
    residentName: sample.name,
    requestType: type.id,
    kind: type.kind,
    description: sample.desc,
    notifyEmail: sample.email,
    photoPaths: paths,
    photoCount: paths.length,
    status: 'pending',
    createdAt: serverTimestamp(),
    createdBy: residentCred.user.uid,
    addrSlot: plan.addrSlot,
    hourSlot: plan.hourSlot,
    workOrderId: '',
    decidedAt: null,
    declineReason: '',
    completedAt: null,
    completedPhoto: '',
    completedBy: '',
    notifyStatus: 'none',
    notifySentAt: null
  });
  batch.set(doc(resident.db, 'residentPortalSlots', plan.addrSlotId), { requestId: id, kind: 'addr' });
  batch.set(doc(resident.db, 'residentPortalSlots', plan.hourSlotId), { requestId: id, kind: 'hour' });
  await batch.commit();
  return { id, paths };
}

const created = [];
for (let i = 0; i < samples.length; i++) {
  created.push(await createRequest(samples[i], i));
}

const jpg = path.join(os.tmpdir(), 'aspen-yard.jpg');
if (!fs.existsSync(jpg)) {
  spawnSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc=size=640x480:rate=1', '-frames:v', '1', jpg], { stdio: 'ignore' });
}
const token = await residentCred.user.getIdToken();
for (const item of created) {
  if (!item.paths[0] || !fs.existsSync(jpg)) continue;
  const up = await fetch(
    'http://' + stName + ':' + stPort + '/v0/b/' + bucket + '/o?uploadType=media&name=' + encodeURIComponent(item.paths[0]),
    {
      method: 'POST',
      headers: { Authorization: 'Firebase ' + token, 'Content-Type': 'image/jpeg' },
      body: fs.readFileSync(jpg)
    }
  );
  if (!up.ok) console.warn('photo upload', up.status, await up.text());
}

await updateDoc(doc(owner.db, 'residentRequests', created[2].id), {
  status: 'approved',
  workOrderId: 'arwo_seeded01',
  decidedAt: serverTimestamp()
});
await updateDoc(doc(owner.db, 'residentRequests', created[3].id), {
  status: 'approved',
  workOrderId: 'arwo_seeded02',
  decidedAt: serverTimestamp()
});
const crew = client('crew');
await signInAnonymously(crew.auth);
await updateDoc(doc(crew.db, 'residentRequests', created[3].id), {
  status: 'completed',
  completedAt: serverTimestamp(),
  completedPhoto: 'https://picsum.photos/id/1015/800/500',
  completedBy: 'Sam'
});

function fsField(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number' && Number.isInteger(v)) return { integerValue: String(v) };
  if (typeof v === 'number') return { doubleValue: v };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(fsField) } };
  return { stringValue: String(v) };
}
function daysAgo(n) {
  var d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(11, 0, 0, 0);
  return d;
}
async function adminRequest(id, data) {
  var fields = {};
  Object.keys(data).forEach(function(k) { fields[k] = fsField(data[k]); });
  var url = 'http://' + fsName + ':' + fsPort + '/v1/projects/demo-aspen/databases/(default)/documents/residentRequests?documentId=' + encodeURIComponent(id);
  var res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: fields })
  });
  if (!res.ok) console.warn('history seed', id, res.status, await res.text());
}
var cirs = catalog.addresses.filter(function(a) { return /Aspen Ridge Cir/.test(a.fullAddress); });
var greens = catalog.addresses.filter(function(a) { return /Aspen Green Ct/.test(a.fullAddress); });
var parkers = catalog.addresses.filter(function(a) { return /Parker Ridge Ct/.test(a.fullAddress); });
await adminRequest('ar_hist_done_a', {
  propertyId: catalog.propertyId, addressId: cirs[8].id, addressLabel: cirs[8].fullAddress,
  residentName: 'Riley Chen', requestType: 'weeds', kind: 'maintenance',
  description: 'Weeds in the front bed along the walk.', notifyEmail: '',
  photoPaths: [], photoCount: 0, status: 'completed', createdAt: daysAgo(6), createdBy: 'seed',
  addrSlot: '1', hourSlot: '1', workOrderId: '', decidedAt: daysAgo(6), declineReason: '',
  completedAt: daysAgo(5), completedPhoto: 'https://picsum.photos/id/1015/800/500', completedBy: 'General Team',
  notifyStatus: 'none', notifySentAt: null
});
await adminRequest('ar_hist_done_b', {
  propertyId: catalog.propertyId, addressId: greens[2].id, addressLabel: greens[2].fullAddress,
  residentName: 'Morgan Hale', requestType: 'trimming', kind: 'maintenance',
  description: 'Trim the shrubs along the front walkway.', notifyEmail: '',
  photoPaths: [], photoCount: 0, status: 'completed', createdAt: daysAgo(3), createdBy: 'seed',
  addrSlot: '1', hourSlot: '1', workOrderId: '', decidedAt: daysAgo(3), declineReason: '',
  completedAt: daysAgo(2), completedPhoto: 'https://picsum.photos/id/1016/800/500', completedBy: 'General Team',
  notifyStatus: 'none', notifySentAt: null
});
await adminRequest('ar_hist_no', {
  propertyId: catalog.propertyId, addressId: parkers[2].id, addressLabel: parkers[2].fullAddress,
  residentName: 'Casey Brooks', requestType: 'plants', kind: 'maintenance',
  description: 'Asked about plants that are already on the weekly visit.', notifyEmail: '',
  photoPaths: [], photoCount: 0, status: 'declined', createdAt: daysAgo(4), createdBy: 'seed',
  addrSlot: '1', hourSlot: '1', workOrderId: '', decidedAt: daysAgo(4), declineReason: 'Already covered on the Friday visit.',
  completedAt: null, completedPhoto: '', completedBy: '', notifyStatus: 'none', notifySentAt: null
});

const server = spawn('python3', ['-m', 'http.server', '4173', '--bind', '127.0.0.1'], { cwd: root, stdio: 'inherit' });
console.log('\nAspen Ridge preview (emulators only)');
console.log('Resident form   http://127.0.0.1:4173/aspen/index.html?emulator=1');
console.log('  ' + model.ASPEN_RESIDENT_EMAIL + '  /  Aspen-resident-test-1');
console.log('Onsite dashboard  same page');
console.log('  ' + model.ASPEN_ONSITE_EMAIL + '  /  Aspen-onsite-test-1');
console.log('Owner approval  http://127.0.0.1:4173/index.html?emulator=1');
console.log('  owner@yourdiamondlawn.com  /  Aspen-owner-test-1');
console.log('Stop with Ctrl+C\n');
await new Promise(function(resolve) { server.on('exit', resolve); });
