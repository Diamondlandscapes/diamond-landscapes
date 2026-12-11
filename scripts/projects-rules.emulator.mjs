// Rules tests for Projects.
// Builds a full ruleset the way production would: manager helper, the
// projects fragment, and the existing crew/owner matches left unchanged.
// Does not deploy anything and does not talk to the live project.
//
//   node scripts/projects-rules.emulator.mjs

import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const require = createRequire(import.meta.url);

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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'projects-rules-'));
  const firestoreFrag = fs.readFileSync(path.join(root, 'firestore.projects.rules'), 'utf8');
  const storageFrag = fs.readFileSync(path.join(root, 'storage.projects.rules'), 'utf8');
  fs.writeFileSync(path.join(dir, 'firestore.rules'), wrapFirestore(firestoreFrag));
  fs.writeFileSync(path.join(dir, 'storage.rules'), wrapStorage(storageFrag));
  fs.writeFileSync(path.join(dir, 'firebase.json'), JSON.stringify({
    firestore: { rules: 'firestore.rules' },
    storage: { rules: 'storage.rules' },
    emulators: {
      auth: { port: 9399 },
      firestore: { port: 8288 },
      storage: { port: 9298 },
      ui: { enabled: false },
      singleProjectMode: true
    }
  }));
  fs.writeFileSync(path.join(dir, '.firebaserc'), JSON.stringify({
    projects: { default: 'demo-projects' }
  }));
  const firebase = process.env.FIREBASE_BIN || 'firebase';
  const child = spawnSync(firebase, [
    'emulators:exec',
    '--only', 'auth,firestore,storage',
    '--project', 'demo-projects',
    process.execPath + ' ' + JSON.stringify(fileURLToPath(import.meta.url))
  ], {
    cwd: dir,
    stdio: 'inherit',
    env: Object.assign({}, process.env, { PROJECTS_RULES_INNER: '1' })
  });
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
const fsHost = process.env.FIRESTORE_EMULATOR_HOST;
const stHost = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
const [fsName, fsPort] = fsHost.split(':');
const projectId = 'demo-projects';
const bucket = 'demo-projects.appspot.com';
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
    apiKey: 'demo-projects',
    authDomain: 'localhost',
    projectId: projectId,
    storageBucket: bucket,
    appId: 'demo-projects'
  }, 'projects-' + label + '-' + (++appN));
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://' + authHost, { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, fsName, Number(fsPort));
  return { auth, db };
}

async function signIn(email, password) {
  const c = client(email.split('@')[0]);
  const cred = await signInWithEmailAndPassword(c.auth, email, password);
  return { db: c.db, token: await cred.user.getIdToken() };
}

async function anon() {
  const c = client('crew');
  const cred = await signInAnonymously(c.auth);
  return { db: c.db, token: await cred.user.getIdToken() };
}

async function denied(promise) {
  try {
    await promise;
    return false;
  } catch (err) {
    return /permission/i.test(String(err.code || '') + ' ' + String(err.message || ''));
  }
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
await signup('owner@yourdiamondlawn.com', password, 'ownerUid');
await signup('contact+aspen@yourdiamondlawn.com', password, 'residentUid');
await signup('onsite@myaspenridge.com', password, 'onsiteUid');

const owner = await signIn('owner@yourdiamondlawn.com', password);
const crew = await anon();
const resident = await signIn('contact+aspen@yourdiamondlawn.com', password);
const onsite = await signIn('onsite@myaspenridge.com', password);

await setDoc(doc(owner.db, 'properties', 'prop_test'), { name: 'TEST property', address: '1 Example St' });
await setDoc(doc(owner.db, 'propertyPrivate', 'prop_test'), { monthlyRate: 180 });
check('crew can still read a property', (await getDoc(doc(crew.db, 'properties', 'prop_test'))).exists());
check('crew still cannot read property rates', await denied(getDoc(doc(crew.db, 'propertyPrivate', 'prop_test'))));

const built = P.plan({
  name: 'TEST rules project',
  date: '2026-12-12',
  description: 'Front yard install',
  propertyId: 'prop_test',
  propertyName: 'TEST property',
  addressLabel: '1 Example St',
  mode: 'single',
  sections: [{ name: 'Front yard', description: '' }],
  contractAmount: 900,
  privateNotes: 'Office note with invoice 12',
  createdBy: 'owner@yourdiamondlawn.com',
  now: '2026-12-11T15:00:00.000Z'
});
if (!built.ok) throw new Error(built.errors.map(function (e) { return e.message; }).join('; '));
const project = built.project;
const section = built.sections[0];

check('crew cannot create a project', await denied(setDoc(doc(crew.db, 'projects', project.id), withoutId(project))));
check('resident cannot create a project', await denied(setDoc(doc(resident.db, 'projects', project.id), withoutId(project))));
await setDoc(doc(owner.db, 'projects', project.id), withoutId(project));
await setDoc(doc(owner.db, 'projectSections', section.id), withoutId(section));
await setDoc(doc(owner.db, 'projectPrivate', project.id), withoutId(built.privateDoc));

check('crew can read the project', (await getDoc(doc(crew.db, 'projects', project.id))).data().description === 'Front yard install');
check('crew project has no amount', (await getDoc(doc(crew.db, 'projects', project.id))).data().contractAmount == null);
check('crew can read the section', (await getDoc(doc(crew.db, 'projectSections', section.id))).data().name === 'Front yard');
check('crew cannot read the office amount', await denied(getDoc(doc(crew.db, 'projectPrivate', project.id))));
check('resident cannot read the project', await denied(getDoc(doc(resident.db, 'projects', project.id))));
check('resident cannot read the section', await denied(getDoc(doc(resident.db, 'projectSections', section.id))));
check('resident cannot read the office amount', await denied(getDoc(doc(resident.db, 'projectPrivate', project.id))));
check('onsite cannot read the project', await denied(getDoc(doc(onsite.db, 'projects', project.id))));
check('onsite cannot read the office amount', await denied(getDoc(doc(onsite.db, 'projectPrivate', project.id))));
check('owner can read the office amount', (await getDoc(doc(owner.db, 'projectPrivate', project.id))).data().contractAmount === 900);

const priced = Object.assign({}, withoutId(project), { description: 'Do this for $40' });
check('a price in the crew description is blocked', await denied(updateDoc(doc(owner.db, 'projects', project.id), { description: 'Do this for $40' })));
check('owner cannot stash an amount on the crew doc', await denied(setDoc(doc(owner.db, 'projects', project.id), priced)));

const beforePath = 'projects/' + project.id + '/' + section.id + '/before_abc123.jpg';
const afterPath = 'projects/' + project.id + '/' + section.id + '/after_def456.jpg';
const before = { url: 'https://firebasestorage.googleapis.com/v0/b/demo/o/' + encodeURIComponent(beforePath) + '?alt=media', path: beforePath, at: '2026-12-12T14:00:00.000Z', by: 'Alex' };
const after = { url: 'https://firebasestorage.googleapis.com/v0/b/demo/o/' + encodeURIComponent(afterPath) + '?alt=media', path: afterPath, at: '2026-12-12T16:00:00.000Z', by: 'Alex' };

check('crew cannot rewrite the section name', await denied(updateDoc(doc(crew.db, 'projectSections', section.id), { name: 'Changed' })));
check('crew cannot mark done with no photos', await denied(updateDoc(doc(crew.db, 'projectSections', section.id), {
  status: 'complete', completedAt: '2026-12-12T16:00:00.000Z', completedBy: 'Alex'
})));
await updateDoc(doc(crew.db, 'projectSections', section.id), { beforePhotos: [before] });
check('crew saved a before photo', (await getDoc(doc(crew.db, 'projectSections', section.id))).data().beforePhotos.length === 1);
const before2Path = 'projects/' + project.id + '/' + section.id + '/before_bbb222.jpg';
const before2 = { url: 'https://firebasestorage.googleapis.com/v0/b/demo/o/' + encodeURIComponent(before2Path) + '?alt=media', path: before2Path, at: '2026-12-12T14:10:00.000Z', by: 'Alex' };
const savedBefore = (await getDoc(doc(crew.db, 'projectSections', section.id))).data().beforePhotos;
await updateDoc(doc(crew.db, 'projectSections', section.id), { beforePhotos: savedBefore.concat([before2]) });
check('crew can add a second before photo', (await getDoc(doc(crew.db, 'projectSections', section.id))).data().beforePhotos.length === 2);
check('crew still cannot finish with only a before', await denied(updateDoc(doc(crew.db, 'projectSections', section.id), {
  status: 'complete', completedAt: '2026-12-12T16:00:00.000Z', completedBy: 'Alex'
})));
check('crew cannot delete the before photo', await denied(updateDoc(doc(crew.db, 'projectSections', section.id), { beforePhotos: [] })));
await updateDoc(doc(crew.db, 'projectSections', section.id), { afterPhotos: [after] });
await updateDoc(doc(crew.db, 'projectSections', section.id), {
  status: 'complete', completedAt: '2026-12-12T16:05:00.000Z', completedBy: 'Alex'
});
check('crew marked the section done', (await getDoc(doc(owner.db, 'projectSections', section.id))).data().status === 'complete');
check('crew cannot reopen a finished section', await denied(updateDoc(doc(crew.db, 'projectSections', section.id), {
  status: 'open', completedAt: '', completedBy: ''
})));
await updateDoc(doc(owner.db, 'projectSections', section.id), { status: 'open', completedAt: '', completedBy: '' });
check('owner reopened the section', (await getDoc(doc(crew.db, 'projectSections', section.id))).data().status === 'open');
check('photos stayed after reopen', (await getDoc(doc(crew.db, 'projectSections', section.id))).data().beforePhotos.length === 2);

const jpeg = Buffer.from([
  0xff, 0xd8, 0xff, 0xd9
]);
const upCrew = await storageCall('POST', crew.token, beforePath, jpeg, 'image/jpeg');
check('crew can upload a jpeg while the section is open', upCrew.status >= 200 && upCrew.status < 300);
const upResident = await storageCall('POST', resident.token, afterPath, jpeg, 'image/jpeg');
check('resident cannot upload a project photo', upResident.status === 403);
const upOnsite = await storageCall('POST', onsite.token, 'projects/' + project.id + '/' + section.id + '/before_zzz999.jpg', jpeg, 'image/jpeg');
check('onsite cannot upload a project photo', upOnsite.status === 403);
const delCrew = await storageCall('DELETE', crew.token, beforePath);
check('crew cannot delete a project photo', delCrew.status === 403);
const readResident = await storageCall('GET', resident.token, beforePath);
check('resident cannot read a project photo', readResident.status === 403);
const readCrew = await storageCall('GET', crew.token, beforePath);
check('crew can read a project photo', readCrew.status >= 200 && readCrew.status < 300);
const oldPhotos = await storageCall('POST', resident.token, 'photos/secret.jpg', jpeg, 'image/jpeg');
check('resident still cannot write the existing photos path', oldPhotos.status === 403);

await deleteDoc(doc(owner.db, 'projectSections', section.id));
await deleteDoc(doc(owner.db, 'projectPrivate', project.id));
await deleteDoc(doc(owner.db, 'projects', project.id));
check('owner deleted the test project', (await getDoc(doc(owner.db, 'projects', project.id))).exists() === false);

if (failures) {
  console.error(failures + ' failed');
  process.exit(1);
}
console.log('all project rules checks passed');
