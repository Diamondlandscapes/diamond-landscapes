// node scripts/workorders-crew-complete.test.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const S = require('./workorders-crew-save.js');

let n = 0;
function t(name, fn) { fn(); n++; console.log('ok', name); }

t('crew patch keeps completion fields and drops reference photos', () => {
  const patch = S.crewWorkOrderPatch({
    id: 'wo_lex_1',
    status: 'completed',
    completedOn: '12/31/2026',
    dateCompleted: '12/31/2026',
    completedBy: 'Rudy',
    completedNotes: 'Done',
    completedPhoto: '[uploading]',
    partsUsed: [],
    referencePhotos: [{ url: 'https://example.com/ref.jpg', path: 'workOrderRefs/wo_lex_1/ref_abc123.jpg' }],
    assignedTo: '__team__',
    ownerName: 'Lexington Club',
    date: 'Dec 30, 2026'
  });
  assert.equal(patch.id, 'wo_lex_1');
  assert.equal(patch.status, 'completed');
  assert.equal(patch.completedPhoto, '[uploading]');
  assert.equal(patch.completedBy, 'Rudy');
  assert.equal('referencePhotos' in patch, false);
  assert.equal('assignedTo' in patch, false);
  assert.equal('ownerName' in patch, false);
  assert.equal('date' in patch, false);
});

t('crew patch field list matches the completion allow-list', () => {
  assert.deepEqual(S.CREW_WO_FIELDS, [
    'status', 'completedOn', 'dateCompleted', 'completedBy',
    'completedNotes', 'completedNotesOriginal', 'completedPhoto', 'partsUsed'
  ]);
});

t('crew photo helper shows one language for the viewer', () => {
  assert.equal(
    S.crewPhotoMsg('The photo did not attach.', 'La foto no se adjuntó.'),
    'The photo did not attach.'
  );
});

t('gsSave sends a crew work order patch and reports a failed save', () => {
  const src = fs.readFileSync(path.join(root, 'scripts/firebase-sync.js'), 'utf8');
  assert.match(src, /crewWorkOrderPatch\(toSave\)/);
  assert.match(src, /isCrewWorkOrderWriter\(\)/);
  assert.match(src, /Esta orden no se guardó/);
  assert.match(src, /La foto no se subió/);
});

t('complete sheet keeps Spanish photo errors available for crew', () => {
  const src = fs.readFileSync(path.join(root, 'scripts/workorders-ui.js'), 'utf8');
  assert.match(src, /La foto no se adjuntó/);
  assert.match(src, /Preparing photo/);
  assert.match(src, /showCrewWoError/);
  const uiEs = fs.readFileSync(path.join(root, 'scripts/routes-ui.js'), 'utf8');
  assert.match(uiEs, /Preparando foto/);
  const helper = fs.readFileSync(path.join(root, 'scripts/workorders-crew-save.js'), 'utf8');
  assert.match(helper, /No se pudo terminar/);
  assert.doesNotMatch(src, /id="wo-photo-input" accept="image\/\*" style="display:none;"/);
});

t('photo reader scales large pictures and reports read failures in both languages', () => {
  const src = fs.readFileSync(path.join(root, 'scripts/photos-ui.js'), 'utf8');
  assert.match(src, /maxSide = 1600/);
  assert.match(src, /No se pudo leer la foto/);
  assert.match(src, /Add a photo before completing this work order/);
  assert.match(src, /La foto de terminado no se subió/);
});

t('crew save helper loads before firebase-sync', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const helper = html.indexOf('scripts/workorders-crew-save.js');
  const sync = html.indexOf('scripts/firebase-sync.js');
  assert.ok(helper !== -1, 'workorders-crew-save.js is loaded');
  assert.ok(helper < sync, 'crew save helper loads before firebase-sync.js');
});

t('app version and shell cache were bumped together', () => {
  const core = fs.readFileSync(path.join(root, 'scripts/app-core.js'), 'utf8');
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.match(core, /APP_VERSION='2027-01-01-v104'/);
  assert.match(sw, /diamond-shell-v104/);
});

console.log(n + ' passed');
