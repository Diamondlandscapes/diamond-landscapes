// Rules tests for the Aspen Ridge resident portal.
// Builds a full ruleset the way production would: existing crew/owner access
// (tightened so a password account is not crew) plus the portal fragment.
// Does not deploy anything and does not talk to the live project.
//
//   node scripts/resident-portal-rules.emulator.mjs

import { spawnSync } from 'node:child_process';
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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aspen-rules-'));
  const firestoreFrag = fs.readFileSync(path.join(root, 'firestore.residentPortal.rules'), 'utf8');
  const storageFrag = fs.readFileSync(path.join(root, 'storage.residentPortal.rules'), 'utf8');
  fs.writeFileSync(path.join(dir, 'firestore.rules'), wrapFirestore(firestoreFrag));
  fs.writeFileSync(path.join(dir, 'storage.rules'), wrapStorage(storageFrag));
  fs.writeFileSync(path.join(dir, 'firebase.json'), JSON.stringify({
    firestore: { rules: 'firestore.rules' },
    storage: { rules: 'storage.rules' },
    emulators: {
      auth: { port: 9299 },
      firestore: { port: 8188 },
      storage: { port: 9198 },
      ui: { enabled: false },
      singleProjectMode: true
    }
  }));
  fs.writeFileSync(path.join(dir, '.firebaserc'), JSON.stringify({
    projects: { default: 'demo-aspen' }
  }));
  const firebase = process.env.FIREBASE_BIN || 'firebase';
  const child = spawnSync(firebase, [
    'emulators:exec',
    '--only', 'auth,firestore,storage',
    '--project', 'demo-aspen',
    process.execPath + ' ' + JSON.stringify(fileURLToPath(import.meta.url))
  ], {
    cwd: dir,
    stdio: 'inherit',
    env: Object.assign({}, process.env, { ASPEN_RULES_INNER: '1' })
  });
  process.exit(child.status == null ? 1 : child.status);
}

const sdk = process.env.FIREBASE_SDK || '/tmp/aspen-fb/node_modules/firebase';
const { initializeApp } = await import(pathToFileURL(sdk + '/app/dist/index.mjs').href);
const { getAuth, connectAuthEmulator, signInWithEmailAndPassword, signInAnonymously, signOut } = await import(pathToFileURL(sdk + '/auth/dist/index.mjs').href);
const {
  getFirestore, connectFirestoreEmulator, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc,
  collection, writeBatch, serverTimestamp
} = await import(pathToFileURL(sdk + '/firestore/dist/index.mjs').href);
const model = await import('./resident-portal-model.mjs');

const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const fsHost = process.env.FIRESTORE_EMULATOR_HOST;
const stHost = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
const [fsName, fsPort] = fsHost.split(':');
const [stName, stPort] = stHost.split(':');
const projectId = 'demo-aspen';
const bucket = 'demo-aspen.appspot.com';
let failures = 0;
let appN = 0;

function check(name, cond) {
  if (cond) console.log('ok  ' + name);
  else { failures++; console.error('FAIL ' + name); }
}

async function signup(email, password, uid, verified) {
  const res = await fetch('http://' + authHost + '/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ email, password, emailVerified: verified !== false, localId: uid, returnSecureToken: true })
  });
  if (!res.ok) throw new Error('signup ' + email + ' ' + res.status + ' ' + await res.text());
}

async function setVerified(uid, verified) {
  const res = await fetch('http://' + authHost + '/identitytoolkit.googleapis.com/v1/accounts:update?key=fake', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ localId: uid, emailVerified: verified })
  });
  if (!res.ok) throw new Error('verify update ' + res.status + ' ' + await res.text());
}

function client(label) {
  const app = initializeApp({
    apiKey: 'demo-aspen',
    authDomain: 'localhost',
    projectId: projectId,
    storageBucket: bucket,
    appId: 'demo-aspen'
  }, 'aspen-' + label + '-' + (++appN));
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://' + authHost, { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, fsName, Number(fsPort));
  return { auth, db };
}

async function signIn(email, password) {
  const c = client(email.split('@')[0]);
  const cred = await signInWithEmailAndPassword(c.auth, email, password);
  return { auth: c.auth, db: c.db, user: cred.user, token: await cred.user.getIdToken() };
}

async function anon() {
  const c = client('crew');
  const cred = await signInAnonymously(c.auth);
  return { auth: c.auth, db: c.db, user: cred.user, token: await cred.user.getIdToken() };
}

async function denied(promise) {
  try {
    await promise;
    return false;
  } catch (err) {
    return /permission/i.test(String(err.code || '') + ' ' + String(err.message || ''));
  }
}

function requestBody(id, address, plan, extra) {
  return Object.assign({
    propertyId: 'prop_aspen',
    addressId: address.addressId,
    addressLabel: address.fullAddress,
    residentName: 'Pat Homeowner',
    requestType: 'weeds',
    kind: 'maintenance',
    description: 'Weeds along the back fence',
    notifyEmail: 'pat@example.com',
    photoPaths: [],
    photoCount: 0,
    status: 'pending',
    createdAt: serverTimestamp(),
    createdBy: extra && extra.uid,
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
  }, extra && extra.fields || {});
}

async function tryCreate(db, uid, address, extraFields) {
  const when = new Date();
  const plans = model.slotPlans(when, address.addressId);
  let last = null;
  for (let i = 0; i < plans.length; i++) {
    const id = model.newRequestId(Date.now() + i);
    const plan = plans[i];
    const batch = writeBatch(db);
    const fields = typeof extraFields === 'function' ? extraFields(id) : extraFields;
    const body = requestBody(id, address, plan, { uid: uid, fields: fields });
    body.createdBy = uid;
    batch.set(doc(db, 'residentRequests', id), body);
    batch.set(doc(db, 'residentPortalSlots', plan.addrSlotId), { requestId: id, kind: 'addr' });
    batch.set(doc(db, 'residentPortalSlots', plan.hourSlotId), { requestId: id, kind: 'hour' });
    try {
      await batch.commit();
      return id;
    } catch (err) {
      last = err;
    }
  }
  throw last || new Error('no slot');
}

async function storageCall(method, token, objectName, body, contentType) {
  const url = 'http://' + stHost + '/v0/b/' + bucket + '/o'
    + (method === 'POST'
      ? '?uploadType=media&name=' + encodeURIComponent(objectName)
      : '/' + encodeURIComponent(objectName));
  const headers = { Authorization: 'Firebase ' + token };
  if (contentType) headers['Content-Type'] = contentType;
  return fetch(url, { method: method, headers: headers, body: body });
}

const password = 'testpass1';
await signup('owner@yourdiamondlawn.com', password, 'ownerUid', true);
await signup(model.ASPEN_RESIDENT_EMAIL, password, 'residentUid', false);
await signup(model.ASPEN_ONSITE_EMAIL, password, 'onsiteUid', true);
await signup('stranger@example.com', password, 'strangerUid', true);

const owner = await signIn('owner@yourdiamondlawn.com', password);
await setDoc(doc(owner.db, 'residentPortal', 'aspen'), {
  enabled: true,
  propertyId: 'prop_aspen',
  communityName: 'Aspen Ridge',
  residentEmail: model.ASPEN_RESIDENT_EMAIL,
  updatedAt: serverTimestamp()
});
const addresses = [
  { addressId: 'ridge_100', fullAddress: '100 Ridgeview Ln' },
  { addressId: 'ridge_102', fullAddress: '102 Ridgeview Ln' },
  { addressId: 'ridge_104', fullAddress: '104 Ridgeview Ln' },
  { addressId: 'ridge_106', fullAddress: '106 Ridgeview Ln' },
  { addressId: 'ridge_108', fullAddress: '108 Ridgeview Ln' }
];
for (const a of addresses) {
  await setDoc(doc(owner.db, 'residentPortalAddresses', a.addressId), {
    propertyId: 'prop_aspen',
    addressId: a.addressId,
    fullAddress: a.fullAddress,
    label: a.fullAddress,
    active: true
  });
}
await setDoc(doc(owner.db, 'properties', 'prop_aspen'), {
  name: 'Aspen Ridge',
  address: 'Aspen Ridge',
  monthlyRate: 4200
});
await setDoc(doc(owner.db, 'propertyPrivate', 'prop_aspen'), { monthlyRate: 4200 });
await setDoc(doc(owner.db, 'propertyDirectory', 'prop_aspen'), { name: 'Aspen Ridge', address: 'Aspen Ridge' });
await setDoc(doc(owner.db, 'customerRequests', 'cr1'), { propId: 'other', description: 'Not an Aspen resident request', status: 'new' });
console.log('seeded owner config, addresses, and private rates');

let resident = await signIn(model.ASPEN_RESIDENT_EMAIL, password);
check('unverified resident cannot create', await denied(tryCreate(resident.db, resident.user.uid, addresses[0])));
await signOut(resident.auth);
await setVerified('residentUid', true);
resident = await signIn(model.ASPEN_RESIDENT_EMAIL, password);
check('resident token is verified', resident.user.emailVerified === true);

check('resident cannot read the portal switch', await denied(getDoc(doc(resident.db, 'residentPortal', 'aspen'))));
check('resident cannot read the address catalog', await denied(getDocs(collection(resident.db, 'residentPortalAddresses'))));
check('resident cannot read properties', await denied(getDoc(doc(resident.db, 'properties', 'prop_aspen'))));
check('resident cannot read rates', await denied(getDoc(doc(resident.db, 'propertyPrivate', 'prop_aspen'))));
check('resident cannot read the property directory', await denied(getDocs(collection(resident.db, 'propertyDirectory'))));
check('resident cannot read work orders', await denied(getDocs(collection(resident.db, 'workOrders'))));
check('resident cannot read customer requests', await denied(getDocs(collection(resident.db, 'customerRequests'))));

const idA1 = await tryCreate(resident.db, resident.user.uid, addresses[0]);
check('resident created a request', !!idA1);
check('resident cannot read their own request', await denied(getDoc(doc(resident.db, 'residentRequests', idA1))));
check('resident cannot list requests', await denied(getDocs(collection(resident.db, 'residentRequests'))));
check('resident cannot edit the request', await denied(updateDoc(doc(resident.db, 'residentRequests', idA1), { description: 'Changed after submit' })));

const idA2 = await tryCreate(resident.db, resident.user.uid, addresses[0]);
check('second request for the same address is allowed', !!idA2);
check('third request for the same address is blocked', await denied(tryCreate(resident.db, resident.user.uid, addresses[0])));

check('money in the description is blocked', await denied(tryCreate(resident.db, resident.user.uid, addresses[1], {
  description: 'Please do this for $40'
})));
check('a price field is blocked', await denied(tryCreate(resident.db, resident.user.uid, addresses[1], {
  price: 40
})));
check('an address that is not Aspen is blocked', await denied(tryCreate(resident.db, resident.user.uid, {
  addressId: 'not_real', fullAddress: '1 Other St'
})));

const stranger = await signIn('stranger@example.com', password);
check('another password user cannot create', await denied(tryCreate(stranger.db, stranger.user.uid, addresses[1])));
check('another password user cannot read requests', await denied(getDocs(collection(stranger.db, 'residentRequests'))));

const onsite = await signIn(model.ASPEN_ONSITE_EMAIL, password);
const seen = await getDoc(doc(onsite.db, 'residentRequests', idA1));
check('onsite can read an Aspen request', seen.exists() && seen.data().addressLabel === '100 Ridgeview Ln');
check('onsite document has no rate', seen.data().monthlyRate == null && seen.data().price == null);
const listed = await getDocs(collection(onsite.db, 'residentRequests'));
check('onsite can list Aspen requests', listed.size >= 2);
check('onsite cannot read properties', await denied(getDoc(doc(onsite.db, 'properties', 'prop_aspen'))));
check('onsite cannot read rates', await denied(getDoc(doc(onsite.db, 'propertyPrivate', 'prop_aspen'))));
check('onsite cannot read work orders', await denied(getDocs(collection(onsite.db, 'workOrders'))));
check('onsite cannot read customer requests', await denied(getDoc(doc(onsite.db, 'customerRequests', 'cr1'))));
check('onsite cannot read the address catalog', await denied(getDocs(collection(onsite.db, 'residentPortalAddresses'))));
check('onsite cannot approve', await denied(updateDoc(doc(onsite.db, 'residentRequests', idA1), {
  status: 'approved', workOrderId: 'arwo_abcd', decidedAt: serverTimestamp()
})));

const crew = await anon();
check('crew can still read properties', (await getDoc(doc(crew.db, 'properties', 'prop_aspen'))).exists());
check('crew still cannot read rates', await denied(getDoc(doc(crew.db, 'propertyPrivate', 'prop_aspen'))));
check('crew can still read the property directory', (await getDoc(doc(crew.db, 'propertyDirectory', 'prop_aspen'))).exists());
await setDoc(doc(crew.db, 'workOrders', 'wo_crew_1'), {
  community: 'Aspen Ridge', address: '100 Ridgeview Ln', assignedTo: '__team__', status: 'open', details: 'Weeds along the back fence'
});
check('crew can still write a work order', (await getDoc(doc(crew.db, 'workOrders', 'wo_crew_1'))).exists());
check('crew cannot read resident requests', await denied(getDoc(doc(crew.db, 'residentRequests', idA1))));
check('owner can still read rates', (await getDoc(doc(owner.db, 'propertyPrivate', 'prop_aspen'))).data().monthlyRate === 4200);

check('owner cannot add a price onto a request', await denied(updateDoc(doc(owner.db, 'residentRequests', idA1), { price: 80 })));
await updateDoc(doc(owner.db, 'residentRequests', idA1), {
  status: 'approved',
  workOrderId: 'arwo_abcd12',
  decidedAt: serverTimestamp()
});
check('owner approved the request', (await getDoc(doc(owner.db, 'residentRequests', idA1))).data().status === 'approved');
check('crew cannot read it after approval', await denied(getDoc(doc(crew.db, 'residentRequests', idA1))));
await updateDoc(doc(crew.db, 'residentRequests', idA1), {
  status: 'completed',
  completedAt: serverTimestamp(),
  completedPhoto: '',
  completedBy: 'Sam'
});
check('crew completion is visible to onsite', (await getDoc(doc(onsite.db, 'residentRequests', idA1))).data().status === 'completed');
check('crew cannot rewrite the description', await denied(updateDoc(doc(crew.db, 'residentRequests', idA1), {
  description: 'Ignore the resident and bill $90'
})));
await updateDoc(doc(crew.db, 'residentRequests', idA1), {
  completedPhoto: 'https://example.com/after.jpg'
});
check('crew can attach the after photo once', (await getDoc(doc(onsite.db, 'residentRequests', idA1))).data().completedPhoto === 'https://example.com/after.jpg');
check('crew cannot replace the photo', await denied(updateDoc(doc(crew.db, 'residentRequests', idA1), {
  completedPhoto: 'https://example.com/other.jpg'
})));
await updateDoc(doc(owner.db, 'residentRequests', idA1), {
  notifyStatus: 'sent',
  notifySentAt: serverTimestamp()
});
check('owner can mark the completion email sent', (await getDoc(doc(owner.db, 'residentRequests', idA1))).data().notifyStatus === 'sent');

await updateDoc(doc(owner.db, 'residentPortal', 'aspen'), { enabled: false, updatedAt: serverTimestamp() });
check('turning the form off blocks new requests', await denied(tryCreate(resident.db, resident.user.uid, addresses[3])));
await updateDoc(doc(owner.db, 'residentPortal', 'aspen'), { enabled: true, updatedAt: serverTimestamp() });

const slotSnap = await getDocs(collection(owner.db, 'residentPortalSlots'));
console.log('slots before photo', slotSnap.docs.map(function(d) { return d.id; }).join(' | '));
const photoRequestId = await tryCreate(resident.db, resident.user.uid, addresses[2], function(id) {
  return { photoPaths: [model.photoPath(id, 0)], photoCount: 1 };
}).catch(function(err) {
  console.error('photo create failed', err && err.message);
  return '';
});
check('request with a photo path was created', !!photoRequestId);
const photoPath = photoRequestId ? model.photoPath(photoRequestId, 0) : 'residentRequests/missing/0.jpg';

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
const up = await storageCall('POST', resident.token, photoPath, jpeg, 'image/jpeg');
check('resident can upload the listed jpeg (' + up.status + ')', up.status === 200);
const sneak = await storageCall('POST', resident.token, model.photoPath(photoRequestId, '1'), jpeg, 'image/jpeg');
check('resident cannot upload a path the request did not list', sneak.status === 403);
const html = await storageCall('POST', resident.token, photoPath.replace('.jpg', '.html'), Buffer.from('<html>'), 'text/html');
check('resident cannot upload html', html.status === 403);
const big = await storageCall('POST', resident.token, model.photoPath(photoRequestId, '2'), Buffer.alloc(2 * 1024 * 1024 + 10), 'image/jpeg');
check('resident cannot upload a file over 2MB', big.status === 403);
const jobPhoto = await storageCall('POST', resident.token, 'photos/workOrders/secret.jpg', jpeg, 'image/jpeg');
check('resident cannot write crew photos', jobPhoto.status === 403);
const readOwn = await storageCall('GET', resident.token, photoPath);
check('resident cannot read the photo back', readOwn.status === 403);

const onsiteRead = await storageCall('GET', onsite.token, photoPath);
check('onsite can read the resident photo', onsiteRead.status === 200);
const crewJob = await storageCall('POST', crew.token, 'photos/workOrders/wo_crew_1.jpg', jpeg, 'image/jpeg');
check('crew can still write a work-order photo (' + crewJob.status + ')', crewJob.status === 200);
const crewReadJob = await storageCall('GET', crew.token, 'photos/workOrders/wo_crew_1.jpg');
check('crew can still read a work-order photo', crewReadJob.status === 200);
const crewReadResident = await storageCall('GET', crew.token, photoPath);
check('crew cannot read the resident upload path', crewReadResident.status === 403);
const onsiteJob = await storageCall('GET', onsite.token, 'photos/workOrders/wo_crew_1.jpg');
check('onsite cannot read crew work-order photos', onsiteJob.status === 403);
const ownerRead = await storageCall('GET', owner.token, photoPath);
check('owner can read the resident photo', ownerRead.status === 200);

const onsiteDelPhoto = await storageCall('DELETE', onsite.token, photoPath);
check('onsite cannot delete a resident photo', onsiteDelPhoto.status === 403);
const crewDelPhoto = await storageCall('DELETE', crew.token, photoPath);
check('crew cannot delete a resident photo', crewDelPhoto.status === 403);
const residentDelPhoto = await storageCall('DELETE', resident.token, photoPath);
check('resident cannot delete a resident photo', residentDelPhoto.status === 403);
const ownerDelPhoto = await storageCall('DELETE', owner.token, photoPath);
check('owner can delete a resident photo (' + ownerDelPhoto.status + ')', ownerDelPhoto.status === 200 || ownerDelPhoto.status === 204);

const doomed = await tryCreate(resident.db, resident.user.uid, addresses[4]);
check('resident cannot delete a request', await denied(deleteDoc(doc(resident.db, 'residentRequests', doomed))));
check('onsite cannot delete a request', await denied(deleteDoc(doc(onsite.db, 'residentRequests', doomed))));
check('crew cannot delete a request', await denied(deleteDoc(doc(crew.db, 'residentRequests', doomed))));
await deleteDoc(doc(owner.db, 'residentRequests', doomed));
check('owner deleted the request', (await getDoc(doc(owner.db, 'residentRequests', doomed))).exists() === false);
check('deleted request is gone for onsite', (await getDoc(doc(onsite.db, 'residentRequests', doomed))).exists() === false);

await updateDoc(doc(owner.db, 'residentPortal', 'aspen'), { enabled: false, updatedAt: serverTimestamp() });
const whileOff = await storageCall('POST', resident.token, model.photoPath(photoRequestId, '0') + '-2', jpeg, 'image/jpeg');
// path not listed anyway; also confirm a fresh listed upload is blocked when off.
// The existing path was already created. Upload of the same name is update/create.
const whileOffListed = await storageCall('POST', resident.token, photoPath, jpeg, 'image/jpeg');
check('upload is rejected while the form is off', whileOff.status === 403 && (whileOffListed.status === 403 || whileOffListed.status === 412 || whileOffListed.status === 409));

if (failures) {
  console.error(failures + ' failed');
  process.exit(1);
}
console.log('all resident portal rules checks passed');
process.exit(0);
