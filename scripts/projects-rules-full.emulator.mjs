// Compile-check and behavior test of the FULL rules files:
//   firestore.rules.projects-full
//   storage.rules.projects-full
// Those files are the live rules plus the Projects block only.
// Does not deploy anything and does not talk to diamond-landscapes-f676b.
//
//   node scripts/projects-rules-full.emulator.mjs

import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const require = createRequire(import.meta.url);

if (!process.env.FIRESTORE_EMULATOR_HOST) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'projects-full-'));
  fs.copyFileSync(path.join(root, 'firestore.rules.projects-full'), path.join(dir, 'firestore.rules'));
  fs.copyFileSync(path.join(root, 'storage.rules.projects-full'), path.join(dir, 'storage.rules'));
  fs.writeFileSync(path.join(dir, 'firebase.json'), JSON.stringify({
    firestore: { rules: 'firestore.rules' },
    storage: { rules: 'storage.rules' },
    emulators: {
      auth: { port: 9599 },
      firestore: { port: 8488 },
      storage: { port: 9498 },
      ui: { enabled: false },
      singleProjectMode: true
    }
  }));
  fs.writeFileSync(path.join(dir, '.firebaserc'), JSON.stringify({
    projects: { default: 'demo-projects-full' }
  }));
  const firebase = process.env.FIREBASE_BIN || 'firebase';
  const child = spawnSync(firebase, [
    'emulators:exec',
    '--only', 'auth,firestore,storage',
    '--project', 'demo-projects-full',
    process.execPath + ' ' + JSON.stringify(fileURLToPath(import.meta.url))
  ], { cwd: dir, stdio: 'inherit', env: process.env });
  process.exit(child.status == null ? 1 : child.status);
}

const sdk = process.env.FIREBASE_SDK || '/tmp/dl-projects-fb/node_modules/firebase';
const { initializeApp } = await import(pathToFileURL(sdk + '/app/dist/index.mjs').href);
const { getAuth, connectAuthEmulator, signInWithEmailAndPassword, signInAnonymously } = await import(pathToFileURL(sdk + '/auth/dist/index.mjs').href);
const {
  getFirestore, connectFirestoreEmulator, doc, getDoc, setDoc, updateDoc, deleteDoc
} = await import(pathToFileURL(sdk + '/firestore/dist/index.mjs').href);
const P = require('./projects-model.js');

const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const [fsName, fsPort] = process.env.FIRESTORE_EMULATOR_HOST.split(':');
const stHost = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
const projectId = 'demo-projects-full';
const bucket = 'demo-projects-full.appspot.com';
const MANAGER = 'contact@yourdiamondlawn.com';
let failures = 0;
let appN = 0;

function check(name, cond) {
  if (cond) console.log('ok  ' + name);
  else { failures++; console.error('FAIL ' + name); }
}

async function signup(email, password, uid) {
  const res = await fetch('http://' + authHost + '/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ email, password, emailVerified: true, localId: uid, returnSecureToken: true })
  });
  if (!res.ok) throw new Error('signup ' + email + ' ' + res.status + ' ' + await res.text());
}

function client(label) {
  const app = initializeApp({
    apiKey: 'demo-projects-full',
    authDomain: 'localhost',
    projectId: projectId,
    storageBucket: bucket,
    appId: 'demo-projects-full'
  }, 'full-' + label + '-' + (++appN));
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://' + authHost, { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, fsName, Number(fsPort));
  return { auth, db };
}

async function signIn(email, password) {
  const c = client(email.split('@')[0].replace(/\+/g, ''));
  const cred = await signInWithEmailAndPassword(c.auth, email, password);
  return { db: c.db, token: await cred.user.getIdToken() };
}

async function anon() {
  const c = client('crew');
  const cred = await signInAnonymously(c.auth);
  return { db: c.db, token: await cred.user.getIdToken() };
}

async function denied(promise) {
  try { await promise; return false; }
  catch (err) { return /permission/i.test(String(err.code || '') + ' ' + String(err.message || '')); }
}

function withoutId(record) {
  const copy = Object.assign({}, record);
  delete copy.id;
  return copy;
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
await signup(MANAGER, password, 'ownerUid');
await signup('contact+aspen@yourdiamondlawn.com', password, 'residentUid');
await signup('onsite@myaspenridge.com', password, 'onsiteUid');

const owner = await signIn(MANAGER, password);
const crew = await anon();
const resident = await signIn('contact+aspen@yourdiamondlawn.com', password);
const onsite = await signIn('onsite@myaspenridge.com', password);

await setDoc(doc(owner.db, 'properties', 'prop_test'), { name: 'TEST property', address: '1 Example St' });
await setDoc(doc(owner.db, 'propertyPrivate', 'prop_test'), { monthlyRate: 180 });
await setDoc(doc(owner.db, 'workOrders', 'wo_test'), {
  community: 'The Lexington Club', address: '1 Example St', assignedTo: '__team__', status: 'open', details: 'Front yard'
});
check('manager can still read rates', (await getDoc(doc(owner.db, 'propertyPrivate', 'prop_test'))).data().monthlyRate === 180);
check('crew can still read a property', (await getDoc(doc(crew.db, 'properties', 'prop_test'))).data().name === 'TEST property');
check('crew can still read a work order', (await getDoc(doc(crew.db, 'workOrders', 'wo_test'))).data().assignedTo === '__team__');
check('crew still cannot read rates', await denied(getDoc(doc(crew.db, 'propertyPrivate', 'prop_test'))));
check('crew still cannot rewrite a property name', await denied(updateDoc(doc(crew.db, 'properties', 'prop_test'), { name: 'Hijacked' })));
check('manager can still update a property', (await updateDoc(doc(owner.db, 'properties', 'prop_test'), { address: '1 Example St' }), true));
check('resident still cannot read properties', await denied(getDoc(doc(resident.db, 'properties', 'prop_test'))));
check('resident still cannot read rates', await denied(getDoc(doc(resident.db, 'propertyPrivate', 'prop_test'))));
check('resident still cannot read work orders', await denied(getDoc(doc(resident.db, 'workOrders', 'wo_test'))));
check('onsite still cannot read properties', await denied(getDoc(doc(onsite.db, 'properties', 'prop_test'))));
check('onsite still cannot read work orders', await denied(getDoc(doc(onsite.db, 'workOrders', 'wo_test'))));
check('resident still cannot read requests', await denied(getDoc(doc(resident.db, 'residentRequests', 'ar_abc12345'))));
check('onsite can still read the request collection', (await getDoc(doc(onsite.db, 'residentRequests', 'ar_abc12345'))).exists() === false);
check('crew still cannot read resident requests', await denied(getDoc(doc(crew.db, 'residentRequests', 'ar_abc12345'))));
check('config/auth stays closed', await denied(getDoc(doc(owner.db, 'config', 'auth'))));
check('an unknown collection stays closed', await denied(getDoc(doc(crew.db, 'notARealCollection', 'x'))));

const built = P.plan({
  name: 'TEST rules project',
  date: '2026-12-12',
  description: 'Front yard install',
  propertyId: 'prop_test',
  propertyName: 'TEST property',
  addressLabel: '1 Example St',
  sections: [{ name: 'Front yard', description: '' }],
  contractAmount: 900,
  privateNotes: 'Office note with invoice 12',
  createdBy: MANAGER,
  now: '2026-12-11T15:00:00.000Z'
});
if (!built.ok) throw new Error(built.errors.map((e) => e.message).join('; '));
const project = built.project;
const section = built.sections[0];

check('crew cannot create a project', await denied(setDoc(doc(crew.db, 'projects', project.id), withoutId(project))));
check('resident cannot create a project', await denied(setDoc(doc(resident.db, 'projects', project.id), withoutId(project))));
await setDoc(doc(owner.db, 'projects', project.id), withoutId(project));
await setDoc(doc(owner.db, 'projectSections', section.id), withoutId(section));
await setDoc(doc(owner.db, 'projectPrivate', project.id), withoutId(built.privateDoc));
check('crew can read the project', (await getDoc(doc(crew.db, 'projects', project.id))).data().description === 'Front yard install');
check('crew project has no amount', (await getDoc(doc(crew.db, 'projects', project.id))).data().contractAmount == null);
check('crew cannot read the office amount', await denied(getDoc(doc(crew.db, 'projectPrivate', project.id))));
check('resident cannot read the project', await denied(getDoc(doc(resident.db, 'projects', project.id))));
check('onsite cannot read the project', await denied(getDoc(doc(onsite.db, 'projects', project.id))));
check('onsite cannot read the office amount', await denied(getDoc(doc(onsite.db, 'projectPrivate', project.id))));
check('owner can read the office amount', (await getDoc(doc(owner.db, 'projectPrivate', project.id))).data().contractAmount === 900);
await setDoc(doc(owner.db, 'projectPrivate', project.id), {
  contractAmount: 8700,
  materialsCost: 3200,
  otherCost: 400,
  laborCost: 2100,
  laborCovered: false,
  notes: 'TEST costs',
  updatedAt: '2026-12-11T15:00:00.000Z',
  updatedBy: MANAGER
});
const books = (await getDoc(doc(owner.db, 'projectPrivate', project.id))).data();
check('owner can save materials, other, and labor', books.materialsCost === 3200 && books.otherCost === 400 && books.laborCost === 2100 && books.laborCovered === false);
check('crew still cannot read the cost fields', await denied(getDoc(doc(crew.db, 'projectPrivate', project.id))));
check('a negative cost is blocked', await denied(setDoc(doc(owner.db, 'projectPrivate', project.id), {
  contractAmount: 8700, materialsCost: -1, notes: '', updatedAt: '2026-12-11T15:00:00.000Z', updatedBy: MANAGER
})));
check('a price in the crew description is blocked', await denied(updateDoc(doc(owner.db, 'projects', project.id), { description: 'Do this for $40' })));

const beforePath = 'projects/' + project.id + '/' + section.id + '/before_abc123.jpg';
const afterPath = 'projects/' + project.id + '/' + section.id + '/after_def456.jpg';
const before = {
  url: 'https://firebasestorage.googleapis.com/v0/b/demo/o/' + encodeURIComponent(beforePath) + '?alt=media',
  path: beforePath, at: '2026-12-12T14:00:00.000Z', by: 'Alex'
};
const after = {
  url: 'https://firebasestorage.googleapis.com/v0/b/demo/o/' + encodeURIComponent(afterPath) + '?alt=media',
  path: afterPath, at: '2026-12-12T16:00:00.000Z', by: 'Alex'
};
check('crew cannot mark done with no photos', await denied(updateDoc(doc(crew.db, 'projectSections', section.id), {
  status: 'complete', completedAt: '2026-12-12T16:00:00.000Z', completedBy: 'Alex'
})));
await updateDoc(doc(crew.db, 'projectSections', section.id), { beforePhotos: [before] });
check('crew saved a before photo', (await getDoc(doc(crew.db, 'projectSections', section.id))).data().beforePhotos.length === 1);
await updateDoc(doc(crew.db, 'projectSections', section.id), { afterPhotos: [after] });
await updateDoc(doc(crew.db, 'projectSections', section.id), {
  status: 'complete', completedAt: '2026-12-12T16:05:00.000Z', completedBy: 'Alex'
});
check('crew marked the section done', (await getDoc(doc(owner.db, 'projectSections', section.id))).data().status === 'complete');
check('crew cannot reopen', await denied(updateDoc(doc(crew.db, 'projectSections', section.id), {
  status: 'open', completedAt: '', completedBy: ''
})));
await updateDoc(doc(owner.db, 'projectSections', section.id), { status: 'open', completedAt: '', completedBy: '' });
check('owner reopened and photos stayed', (await getDoc(doc(crew.db, 'projectSections', section.id))).data().beforePhotos.length === 1
  && (await getDoc(doc(crew.db, 'projectSections', section.id))).data().status === 'open');

function checklistOf(n) {
  const rows = [];
  for (let i = 0; i < n; i++) {
    rows.push({
      id: 'ck' + i,
      kind: 'plant',
      text: 'Plant ' + i,
      textEs: '',
      qty: 1,
      size: '3 gal',
      plant: 'Plant ' + i,
      done: false,
      doneBy: '',
      doneAt: ''
    });
  }
  return rows;
}

for (const n of [1, 4, 13, 25]) {
  const secId = 'sec_check' + String(n).padStart(4, '0');
  const body = Object.assign({}, withoutId(section), {
    name: 'Check ' + n,
    checklist: checklistOf(n),
    beforePhotos: [],
    afterPhotos: [],
    status: 'open',
    completedAt: '',
    completedBy: ''
  });
  await setDoc(doc(owner.db, 'projectSections', secId), body);
  const ticked = checklistOf(n);
  ticked[n - 1] = Object.assign({}, ticked[n - 1], { done: true, doneBy: 'Alex', doneAt: '2026-12-12T15:00:00.000Z' });
  const allowed = await updateDoc(doc(crew.db, 'projectSections', secId), { checklist: ticked }).then(function () { return true; }, function (err) { return String(err.message || err); });
  check('crew can tick a ' + n + '-line checklist', allowed === true);
  const rewritten = checklistOf(n);
  rewritten[0] = Object.assign({}, rewritten[0], { text: 'Changed by crew' });
  check('crew cannot rewrite checklist text at size ' + n, await denied(updateDoc(doc(crew.db, 'projectSections', secId), { checklist: rewritten })));
  await deleteDoc(doc(owner.db, 'projectSections', secId));
}

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
const upCrew = await storageCall('POST', crew.token, beforePath, jpeg, 'image/jpeg');
check('crew can upload a project jpeg', upCrew.status >= 200 && upCrew.status < 300);
const upResident = await storageCall('POST', resident.token, afterPath, jpeg, 'image/jpeg');
check('resident cannot upload a project photo', upResident.status === 403);
const upOnsite = await storageCall('POST', onsite.token, 'projects/' + project.id + '/' + section.id + '/before_zzz999.jpg', jpeg, 'image/jpeg');
check('onsite cannot upload a project photo', upOnsite.status === 403);
const oldPhotos = await storageCall('POST', crew.token, 'photos/crew-still-ok.jpg', jpeg, 'image/jpeg');
check('crew can still write photos/', oldPhotos.status >= 200 && oldPhotos.status < 300);
const residentPhotos = await storageCall('POST', resident.token, 'photos/secret.jpg', jpeg, 'image/jpeg');
check('resident still cannot write photos/', residentPhotos.status === 403);
const onsitePhotos = await storageCall('GET', onsite.token, 'photos/crew-still-ok.jpg');
check('onsite still cannot read photos/', onsitePhotos.status === 403);

await deleteDoc(doc(owner.db, 'projectSections', section.id));
await deleteDoc(doc(owner.db, 'projectPrivate', project.id));
await deleteDoc(doc(owner.db, 'projects', project.id));
await deleteDoc(doc(owner.db, 'workOrders', 'wo_test'));
await deleteDoc(doc(owner.db, 'propertyPrivate', 'prop_test'));
await deleteDoc(doc(owner.db, 'properties', 'prop_test'));

if (failures) {
  console.error(failures + ' failed');
  process.exit(1);
}
console.log('full rules compiled; project and regression checks passed');
