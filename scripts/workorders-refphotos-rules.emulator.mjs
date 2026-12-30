// Storage rules check for work order reference photos.
// Uses the live Storage rules plus the workOrderRefs match. Does not deploy.
//
//   node scripts/workorders-refphotos-rules.emulator.mjs

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const livePath = process.env.LIVE_STORAGE_RULES
  || '/home/ubuntu/.cursor/projects/agent-repos-diamond-landscapes/uploads/live-storage.rules_51fc.txt';

function proposedStorageRules(live) {
  const needle = `    match /workOrders/{allPaths=**} {
      allow read, write: if isCrewAuth() || isManager();
    }`;
  if (!live.includes(needle)) throw new Error('live workOrders catch-all is missing or already changed');
  const marker = '    // No top-level catch-all: any other path is denied by default.';
  if (!live.includes(marker)) throw new Error('live storage end marker missing');
  const block = [
    '',
    '    // ---- WORK ORDER REFERENCE PHOTOS (2026-12-30) ----',
    '    function woRefJpegOk() {',
    '      return request.resource.size < 1500 * 1024',
    "        && request.resource.contentType == 'image/jpeg';",
    '    }',
    '',
    '    match /workOrderRefs/{woId}/{fileName} {',
    '      allow read: if isCrewAuth() || isManager()',
    "        || (isBot() && fileName.matches('^ref_[a-z0-9]{6,20}\\\\.jpg$'));",
    '      allow create: if (isManager() || isBot())',
    '        && woRefJpegOk()',
    "        && woId.matches('^[A-Za-z0-9_-]{4,80}$')",
    "        && fileName.matches('^ref_[a-z0-9]{6,20}\\\\.jpg$');",
    '      allow update: if isManager()',
    '        && woRefJpegOk()',
    "        && woId.matches('^[A-Za-z0-9_-]{4,80}$')",
    "        && fileName.matches('^ref_[a-z0-9]{6,20}\\\\.jpg$');",
    '      allow delete: if isManager()',
    "        && fileName.matches('^ref_[a-z0-9]{6,20}\\\\.jpg$');",
    '    }',
    '    // ---- WORK ORDER REFERENCE PHOTOS END ----',
    '',
    ''
  ].join('\n');
  const next = live.replace(marker, function () { return block + marker; });
  if (!next.includes(needle)) throw new Error('proposed rules changed the workOrders catch-all');
  return next;
}

if (!process.env.FIREBASE_STORAGE_EMULATOR_HOST) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wo-ref-rules-'));
  const live = fs.readFileSync(livePath, 'utf8');
  fs.writeFileSync(path.join(dir, 'storage.rules'), proposedStorageRules(live));
  fs.writeFileSync(path.join(dir, 'firebase.json'), JSON.stringify({
    storage: { rules: 'storage.rules' },
    emulators: {
      auth: { port: 9298 },
      storage: { port: 9197 },
      ui: { enabled: false },
      singleProjectMode: true
    }
  }));
  fs.writeFileSync(path.join(dir, '.firebaserc'), JSON.stringify({
    projects: { default: 'demo-worefs' }
  }));
  const firebase = process.env.FIREBASE_BIN || 'npx';
  const args = process.env.FIREBASE_BIN
    ? ['emulators:exec', '--only', 'auth,storage', '--project', 'demo-worefs', process.execPath + ' ' + JSON.stringify(fileURLToPath(import.meta.url))]
    : ['-y', 'firebase-tools@13.29.1', 'emulators:exec', '--only', 'auth,storage', '--project', 'demo-worefs', process.execPath + ' ' + JSON.stringify(fileURLToPath(import.meta.url))];
  if (!fs.existsSync((process.env.FIREBASE_SDK || '/tmp/wo-ref-fb/node_modules/firebase') + '/storage/dist/index.mjs')) {
    spawnSync('npm', ['install', 'firebase@11.0.2', '--prefix', '/tmp/wo-ref-fb'], { stdio: 'inherit' });
  }
  const child = spawnSync(firebase, args, {
    cwd: dir,
    stdio: 'inherit',
    env: Object.assign({}, process.env, { FIREBASE_SDK: process.env.FIREBASE_SDK || '/tmp/wo-ref-fb/node_modules/firebase' })
  });
  process.exit(child.status == null ? 1 : child.status);
}

const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const stHost = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xd9]);

const sdkRoot = process.env.FIREBASE_SDK || '/tmp/wo-ref-fb/node_modules/firebase';
const { initializeApp } = await import(sdkRoot + '/app/dist/index.mjs');
const { getAuth, connectAuthEmulator, signInWithEmailAndPassword, signInAnonymously, signOut } = await import(sdkRoot + '/auth/dist/index.mjs');
const { getStorage, connectStorageEmulator, ref, uploadBytes, getBytes, deleteObject } = await import(sdkRoot + '/storage/dist/index.mjs');

let passed = 0;
function check(name, ok) {
  if (!ok) {
    console.error('FAIL', name);
    process.exitCode = 1;
    return;
  }
  passed++;
  console.log('ok', name);
}

async function ensureUser(email, password, verified) {
  const res = await fetch('http://' + authHost + '/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ email, password, emailVerified: !!verified, returnSecureToken: true })
  });
  if (!res.ok && res.status !== 400) throw new Error('signUp failed: ' + await res.text());
}

async function client(label) {
  const app = initializeApp({ apiKey: 'demo', projectId: 'demo-worefs', storageBucket: 'demo-worefs.appspot.com' }, label);
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://' + authHost, { disableWarnings: true });
  const storage = getStorage(app);
  const [host, port] = stHost.split(':');
  connectStorageEmulator(storage, host, Number(port));
  return { auth, storage };
}

async function denied(promise) {
  try {
    await promise;
    return false;
  } catch (err) {
    return String(err && (err.code || err.message) || '').includes('unauthorized')
      || String(err && err.code || '') === 'storage/unauthorized';
  }
}

await ensureUser('contact@yourdiamondlawn.com', 'password1', true);
await ensureUser('read-bot@diamond-landscapes.internal', 'password1', false);

const manager = await client('manager');
await signInWithEmailAndPassword(manager.auth, 'contact@yourdiamondlawn.com', 'password1');
const bot = await client('bot');
await signInWithEmailAndPassword(bot.auth, 'read-bot@diamond-landscapes.internal', 'password1');
const crew = await client('crew');
await signInAnonymously(crew.auth);

const refPath = 'workOrderRefs/wo_1730000000_ab12c/ref_abc123.jpg';
const completionPath = 'photos/workOrders/wo_crew_complete.jpg';

check('storage emulator started with proposed rules', true);

check('bot can create a reference jpeg', await uploadBytes(ref(bot.storage, refPath), jpeg, { contentType: 'image/jpeg' }).then(() => true, () => false));
check('bot can read a reference jpeg', await getBytes(ref(bot.storage, refPath)).then(() => true, () => false));
check('bot cannot delete a reference jpeg', await denied(deleteObject(ref(bot.storage, refPath))));
check('bot cannot upload a non-image', await denied(uploadBytes(ref(bot.storage, 'workOrderRefs/wo_1730000000_ab12c/ref_abc124.jpg'), new TextEncoder().encode('<html>'), { contentType: 'text/html' })));
check('bot cannot upload over 1500 KB', await denied(uploadBytes(ref(bot.storage, 'workOrderRefs/wo_1730000000_ab12c/ref_abc125.jpg'), new Uint8Array(1500 * 1024 + 10), { contentType: 'image/jpeg' })));

check('crew can read a reference jpeg', await getBytes(ref(crew.storage, refPath)).then(() => true, () => false));
check('crew cannot create a reference jpeg', await denied(uploadBytes(ref(crew.storage, 'workOrderRefs/wo_1730000000_ab12c/ref_crew01.jpg'), jpeg, { contentType: 'image/jpeg' })));
check('crew cannot delete a reference jpeg', await denied(deleteObject(ref(crew.storage, refPath))));
check('crew can still upload a completion photo', await uploadBytes(ref(crew.storage, completionPath), jpeg, { contentType: 'image/jpeg' }).then(() => true, () => false));

check('manager can create a reference jpeg', await uploadBytes(ref(manager.storage, 'workOrderRefs/wo_1730000000_ab12c/ref_mgr001.jpg'), jpeg, { contentType: 'image/jpeg' }).then(() => true, () => false));
check('manager can delete a reference jpeg', await deleteObject(ref(manager.storage, 'workOrderRefs/wo_1730000000_ab12c/ref_mgr001.jpg')).then(() => true, () => false));

await signOut(manager.auth);
await signOut(bot.auth);
await signOut(crew.auth);

if (process.exitCode) {
  console.error(passed + ' passed, with failures');
  process.exit(1);
}
console.log(passed + ' passed');
