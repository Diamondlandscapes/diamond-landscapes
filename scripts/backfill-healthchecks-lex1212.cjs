// Plant Health Checks backfill for the Sat 12/12/2026 Lexington Club install
// (project prj_wjalqd7wmxizicp5: front entrance + 28 homes = 29 addresses).
// READY BUT NOT RUN. Written 12/14/2026 for owner t2150u/t2151u.
//
//   node scripts/backfill-healthchecks-lex1212.cjs                      # dry run (reads only)
//   node scripts/backfill-healthchecks-lex1212.cjs --apply --owner-ok <msg id>
//
// Preconditions (the script checks each and aborts if one fails):
//  1. The health check rules fragment (firestore.healthChecks.rules) is already
//     part of the CURRENT golden at the top of /workspace/diamond-bot/RULES-GOLDEN.txt.
//  2. Live Firestore + Storage rules byte-match that golden (no other window open).
//  3. Every section of the project is complete.
//  4. The computed check days equal the owner's expected Lexington Wednesdays:
//     2027-01-13, 02-10, 03-10, 06-09, 09-08, 12-08.
//
// Simpler alternative with no rules window: once the feature is live, the owner
// opens the project in the app and taps "Turn on health checks" (install date
// 12/12/2026, service day Auto). It writes the same 181 docs as the manager.
//
// Flow (standing rules-window flow): verify live == golden, publish a TEMP
// Firestore ruleset (golden + read-bot create-only on these exact doc ids,
// read on this one project, ~4.5 min expiry), wait 80 s, write one batch
// (1 plan + 6 checks + 174 items), log each write with OWNER_OK to
// writes-log.txt, revert to the golden, verify the live hash, fresh read-back.
// Storage rules are not touched.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { execFileSync } = require('child_process');
const ROOT = '/workspace/diamond-bot';
const H = require(path.join(__dirname, 'healthchecks-model.js'));
const APPLY = process.argv.includes('--apply');
const okIdx = process.argv.indexOf('--owner-ok');
const OWNER_MSG = okIdx > 0 ? String(process.argv[okIdx + 1] || '') : '';
const PRJ = 'prj_wjalqd7wmxizicp5';
const LEX = '1792365007976gobz0';
const BASE = '2026-12-12';
const EXPECT = ['2027-01-13', '2027-02-10', '2027-03-10', '2027-06-09', '2027-09-08', '2027-12-08'];
const SNAPSHOT = '/workspace/plantchecks-1214-data/live-read.json';
const cfg = { apiKey: 'AIzaSyBYcBBQ2IFVgL4Oq0Oob54ttzxuntwdY2Q', authDomain: 'diamond-landscapes-f676b.firebaseapp.com', projectId: 'diamond-landscapes-f676b', storageBucket: 'diamond-landscapes-f676b.firebasestorage.app', messagingSenderId: '795500111307', appId: '1:795500111307:web:39379296ce4d91a509824e' };
const BOT = 'read-bot@diamond-landscapes.internal';
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const etNow = () => new Date().toLocaleString('sv-SE', { timeZone: 'America/New_York' });
const stamp = etNow().replace(/[-: ]/g, '').slice(0, 14);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rulesApi = (...a) => execFileSync('node', [path.join(ROOT, 'rules-tool/rules-api.js'), ...a], { encoding: 'utf8', timeout: 90000 });
const stApi = (...a) => execFileSync('node', [path.join(ROOT, 'rules-tool/storage-rules-api.js'), ...a], { encoding: 'utf8', timeout: 90000 });
const ser = (v) => JSON.parse(JSON.stringify(v, (k, x) => (x && typeof x === 'object' && typeof x.toDate === 'function') ? x.toDate().toISOString() : x));
const today = etNow().slice(0, 10);
let OK = '';
const logLine = (s) => { const line = etNow() + ' ET (America/New_York) ' + s; console.log(line); if (APPLY) fs.appendFileSync(path.join(ROOT, 'writes-log.txt'), line + '\n'); };

const gold = fs.readFileSync(path.join(ROOT, 'RULES-GOLDEN.txt'), 'utf8');
const gm = gold.match(/Firestore:\s+(\S+)\s+sha256\s+([0-9a-f]{64})/), sm = gold.match(/Storage:\s+(\S+)\s+sha256\s+([0-9a-f]{64})/);
if (!gm || !sm) { console.log('ABORT cannot parse golden'); process.exit(1); }
const FS_FILE = gm[1], FS_SHA = gm[2], ST_FILE = sm[1], ST_SHA = sm[2];
if (sha(path.join(ROOT, FS_FILE)) !== FS_SHA || sha(path.join(ROOT, ST_FILE)) !== ST_SHA) { console.log('ABORT golden file sha != recorded'); process.exit(1); }
const goldenText = fs.readFileSync(path.join(ROOT, FS_FILE), 'utf8');
const fragmentLive = goldenText.includes('PLANT HEALTH CHECKS RULES');

function computePlan(data) {
  const project = Object.assign({ id: PRJ }, data.project);
  const sections = data.sections.map((s) => Object.assign({ id: s._id || s.id }, s));
  const property = Object.assign({ id: LEX }, data.property || {});
  const routes = data.routes.map((r) => Object.assign({ id: r._id || r.id }, r));
  const out = H.plan({ project, sections, property, routes, today, baseDate: BASE, createdBy: 'Manager (backfill)', now: new Date().toISOString() });
  if (!out.ok) throw new Error('plan: ' + out.error);
  const got = out.checks.map((c) => c.scheduledDate);
  if (JSON.stringify(got) !== JSON.stringify(EXPECT)) throw new Error('dates ' + got.join(',') + ' != expected ' + EXPECT.join(','));
  if (out.items.length !== 6 * 29) throw new Error('expected 174 items, got ' + out.items.length);
  return out;
}

function buildTemp(src, exp) {
  const E = 'request.time < timestamp.value(' + exp + ')';
  const anchor = '    // ---- PLANT HEALTH CHECKS RULES END ----\n';
  if (src.split(anchor).length !== 2) throw new Error('health fragment end anchor not unique in golden');
  const bot = "request.auth != null && request.auth.token.email == '" + BOT + "' && " + E;
  const add = [
    '    // TEMP ' + stamp + ': read-bot backfill of health checks for ' + PRJ + ' only; create-only; short expiry; revert immediately',
    "    match /healthPlans/{pid} { allow get: if " + bot + " && pid == '" + PRJ + "'; allow create: if " + bot + " && pid == '" + PRJ + "' && hcPlanOk(pid); }",
    "    match /healthChecks/{cid} { allow get: if " + bot + " && cid.matches('^hc_wjalqd7wmxm[0-9]{2}$'); allow create: if " + bot + " && cid.matches('^hc_wjalqd7wmxm[0-9]{2}$') && hcCheckOk(cid) && request.resource.data.projectId == '" + PRJ + "'; }",
    "    match /healthCheckItems/{iid} { allow get: if " + bot + " && iid.matches('^hc_wjalqd7wmxm[0-9]{2}_[0-9]{2}$'); allow create: if " + bot + " && iid.matches('^hc_wjalqd7wmxm[0-9]{2}_[0-9]{2}$') && hcItemKeys(request.resource.data) && hcItemBodyOk(request.resource.data) && request.resource.data.projectId == '" + PRJ + "' && request.resource.data.photos.size() == 0 && request.resource.data.result == ''; }",
    "    match /projects/{tpid} { allow get: if " + bot + " && tpid == '" + PRJ + "'; }",
    "    match /projectSections/{tsid} { allow get, list: if " + bot + " && resource.data.projectId == '" + PRJ + "'; }",
    ''
  ].join('\n');
  return src.replace(anchor, () => anchor + add);
}

(async () => {
  console.log('golden', FS_FILE, FS_SHA.slice(0, 8), '| health fragment in golden:', fragmentLive);
  const { initializeApp } = require(path.join(ROOT, 'node_modules/firebase/app'));
  const A = require(path.join(ROOT, 'node_modules/firebase/auth'));
  const F = require(path.join(ROOT, 'node_modules/firebase/firestore'));
  // ---- dry-run read: anonymous crew read (Phase A). Phase B blocks it; then the
  //      12/14 snapshot is used for the dry run and the real read happens in the window.
  let data = null;
  try {
    const app = initializeApp(cfg, 'pre-' + stamp); const auth = A.getAuth(app); await A.signInAnonymously(auth); const db = F.getFirestore(app);
    const project = ser((await F.getDocFromServer(F.doc(db, 'projects', PRJ))).data());
    const sections = (await F.getDocsFromServer(F.collection(db, 'projectSections'))).docs.filter((d) => d.data().projectId === PRJ).map((d) => Object.assign({ _id: d.id }, ser(d.data())));
    const routes = (await F.getDocsFromServer(F.collection(db, 'routes'))).docs.map((d) => Object.assign({ _id: d.id }, ser(d.data())));
    const property = ser((await F.getDocFromServer(F.doc(db, 'properties', LEX))).data());
    data = { project, sections, routes, property, source: 'live (anonymous read)' };
    await A.signOut(auth).catch(() => {});
  } catch (e) {
    console.log('live anonymous read failed (' + (e.code || e.message) + '); using snapshot', SNAPSHOT);
    const snap = JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8'));
    data = { project: snap.projects.find((p) => p._id === PRJ), sections: snap.projectSections.filter((s) => s.projectId === PRJ), routes: snap.routes, property: snap.properties.find((p) => p._id === LEX), source: 'snapshot ' + SNAPSHOT };
  }
  let out;
  try { out = computePlan(data); } catch (e) { console.log('ABORT', e.message); process.exit(1); }
  console.log('data:', data.source, '| service days:', out.schedule.days.join('/'), '(' + out.schedule.source + ', ' + out.schedule.weeks + ' weeks)');
  out.checks.forEach((c) => console.log('  check', c.seq, c.months + ' mo', 'due', c.dueDate, 'week of', c.weekStart, '->', c.scheduledDate, c.serviceDay, '|', c.itemCount, 'addresses'));
  console.log('  plan ends (hidden after):', out.plan.endsOn, '| docs to write:', 1 + out.checks.length + out.items.length);
  if (!APPLY) { console.log('DRY RUN only. Nothing written.'); if (!fragmentLive) console.log('NOTE: publish the health check rules (new golden) before --apply.'); process.exit(0); }

  if (!OWNER_MSG) { console.log('ABORT --apply needs --owner-ok <message id>'); process.exit(1); }
  if (!fragmentLive) { console.log('ABORT the health check rules are not in the current golden; publish them first'); process.exit(1); }
  if (!process.env.BOT_PASSWORD) { console.log('BLOCKED no BOT_PASSWORD'); process.exit(2); }
  OK = 'OWNER_OK ' + OWNER_MSG + ' (plant health checks t2150u/t2151u) Lexington Install Sat 12/12 health-check backfill';
  const uidExp = fs.readFileSync(path.join(ROOT, '.secrets/read-bot-uid'), 'utf8').trim();
  const fsBase = path.join(ROOT, 'backups/rules-livebase-hc-backfill-' + stamp + '.rules');
  const stBase = path.join(ROOT, 'backups/storage-livebase-hc-backfill-' + stamp + '.rules');
  rulesApi('fetch', fsBase); stApi('fetch', stBase);
  if (sha(fsBase) !== FS_SHA || sha(stBase) !== ST_SHA) { console.log('ABORT live rules != golden (another window open?)'); process.exit(1); }
  const exp = Date.now() + 270000;
  const fsTemp = path.join(ROOT, 'firestore.rules.temp-hc-backfill-' + stamp);
  fs.writeFileSync(fsTemp, buildTemp(fs.readFileSync(fsBase, 'utf8'), exp));
  const app = initializeApp(cfg, 'bot-' + stamp); const auth = A.getAuth(app);
  await A.signInWithEmailAndPassword(auth, BOT, process.env.BOT_PASSWORD);
  if (auth.currentUser.uid !== uidExp) { console.log('ABORT uid mismatch'); process.exit(1); }
  const db = F.getFirestore(app);
  let revertOk = false, t0 = 0, wrote = 0, fail = '';
  try {
    console.log(rulesApi('publish', fsTemp).trim()); t0 = Date.now();
    logLine('rules publish TEMP hc-backfill-' + stamp + ' (Firestore only; read-bot create-only healthPlans/healthChecks/healthCheckItems for ' + PRJ + '; ~4.5 min expiry) (' + OK + ')');
    await sleep(80000);
    // fresh read inside the window, recompute, and re-verify the dates
    const project = ser((await F.getDocFromServer(F.doc(db, 'projects', PRJ))).data());
    const sections = (await F.getDocsFromServer(F.query(F.collection(db, 'projectSections'), F.where('projectId', '==', PRJ)))).docs.map((d) => Object.assign({ _id: d.id }, ser(d.data())));
    const fresh = computePlan({ project, sections, routes: data.routes, property: data.property });
    const exists = await F.getDocFromServer(F.doc(db, 'healthPlans', PRJ)).then((s) => s.exists()).catch(() => false);
    if (exists) throw new Error('healthPlans/' + PRJ + ' already exists; nothing written');
    const strip = (o) => { const b = JSON.parse(JSON.stringify(o)); delete b.id; return b; };
    const batch = F.writeBatch(db);
    batch.set(F.doc(db, 'healthPlans', PRJ), strip(fresh.plan));
    fresh.checks.forEach((c) => batch.set(F.doc(db, 'healthChecks', c.id), strip(c)));
    fresh.items.forEach((i) => batch.set(F.doc(db, 'healthCheckItems', i.id), strip(i)));
    await batch.commit();
    wrote = 1 + fresh.checks.length + fresh.items.length;
    logLine('healthPlans/' + PRJ + ' create (base ' + BASE + ', ends ' + fresh.plan.endsOn + ') (' + OK + ')');
    fresh.checks.forEach((c) => logLine('healthChecks/' + c.id + ' create (check ' + c.seq + ', ' + c.months + ' mo, ' + c.scheduledDate + ' ' + c.serviceDay + ', ' + c.itemCount + ' addresses, assignedTo __team__) (' + OK + ')'));
    logLine('healthCheckItems create x' + fresh.items.length + ' (' + fresh.items[0].id + ' .. ' + fresh.items[fresh.items.length - 1].id + ') (' + OK + ')');
    fs.writeFileSync(path.join(ROOT, 'backups/hc-backfill-written-' + stamp + '.json'), JSON.stringify(fresh, null, 1));
  } catch (e) { fail = e.code || e.message; console.log('FAIL', fail); }
  finally {
    for (let i = 0; i < 2 && !revertOk; i++) {
      try {
        rulesApi('publish', fsBase);
        const pf = path.join(ROOT, 'backups/rules-postrevert-hc-backfill-' + stamp + '.rules');
        rulesApi('fetch', pf);
        revertOk = sha(pf) === FS_SHA;
        logLine('rules REVERT after hc-backfill-' + stamp + ': Firestore ' + (revertOk ? 'byte-match OK sha ' + FS_SHA : 'MISMATCH ' + sha(pf)) + '; temp live ~' + Math.round((Date.now() - t0) / 1000) + 's (' + OK + ')');
      } catch (e) { console.log('REVERT attempt failed', e.message); }
    }
  }
  console.log('wrote', wrote, 'docs;', fail ? 'FAIL ' + fail : 'no errors', '| revert', revertOk ? 'OK' : 'FAILED — FIX NOW');
  console.log('Read-back: open the project in the app as the manager (health checks panel shows 6 checks, 0/29 each).');
  await A.signOut(auth).catch(() => {});
  process.exit(revertOk && !fail ? 0 : 1);
})().catch((e) => { console.log('ERR', e.message); process.exit(1); });
