// node scripts/workorders-refphotos.test.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
globalThis.localStorage = {
  _d: {},
  getItem(k) { return Object.prototype.hasOwnProperty.call(this._d, k) ? this._d[k] : null; },
  setItem(k, v) { this._d[k] = String(v); },
  removeItem(k) { delete this._d[k]; }
};
globalThis.state = { role: 'crew', workOrders: [], properties: [], crew: [], loggedInCrewId: 'c1' };

const R = require('./workorders-refphotos.js');

let n = 0;
function t(name, fn) { fn(); n++; console.log('ok', name); }

t('existing work orders without photos stay empty', () => {
  assert.deepEqual(R.listOf({ id: 'wo_abc123' }), []);
  assert.equal(R.visiblePhotos({ id: 'wo_abc123' }).length, 0);
  assert.equal(R.photosHtml({ id: 'wo_abc12345' }, { manager: false }), '');
});

t('path is workOrderRefs/{id}/ref_*.jpg', () => {
  const path = R.referencePath('wo_1730000000_ab12c', 'abc123');
  assert.equal(path, 'workOrderRefs/wo_1730000000_ab12c/ref_abc123.jpg');
  assert.equal(R.refPathOk(path, 'wo_1730000000_ab12c'), true);
  assert.equal(R.refPathOk('photos/workOrders/wo_1.jpg', 'wo_1'), false);
  assert.equal(R.refPathOk('workOrders/wo_1730000000_ab12c/ref_abc123.jpg', 'wo_1730000000_ab12c'), false);
  assert.equal(R.refPathOk(path, 'other_id_xx'), false);
});

t('manager can add and remove reference photos', () => {
  const wo = { id: 'wo_1730000000_ab12c', completedPhoto: 'https://example.com/done.jpg' };
  const path = R.referencePath(wo.id, 'abc123');
  const added = R.addPhoto(wo, { url: 'https://firebasestorage.googleapis.com/v0/b/x/o/y', path: path });
  assert.equal(added.ok, true);
  assert.equal(wo.referencePhotos.length, 1);
  assert.equal(wo.completedPhoto, 'https://example.com/done.jpg');
  R.removePhoto(wo, path);
  assert.equal(wo.referencePhotos.length, 0);
  assert.equal(wo.completedPhoto, 'https://example.com/done.jpg');
});

t('data URLs are stripped before save', () => {
  const clean = R.sanitizeForSave([
    { url: 'data:image/jpeg;base64,aaaa', path: 'workOrderRefs/wo_1730000000_ab12c/ref_abc123.jpg' }
  ]);
  assert.equal(clean[0].url, '');
  assert.equal(clean[0].path, 'workOrderRefs/wo_1730000000_ab12c/ref_abc123.jpg');
});

t('crew html has enlarge, no remove or add', () => {
  const wo = {
    id: 'wo_1730000000_ab12c',
    referencePhotos: [{ url: 'https://example.com/ref.jpg', path: 'workOrderRefs/wo_1730000000_ab12c/ref_abc123.jpg' }]
  };
  const html = R.photosHtml(wo, { manager: false });
  assert.match(html, /Reference photos/);
  assert.match(html, /Tap to enlarge/);
  assert.match(html, /openPhoto/);
  assert.doesNotMatch(html, /managerWORemoveRefPhoto/);
  assert.doesNotMatch(html, /managerWOPickRefPhoto/);
});

t('spanish crew labels', () => {
  const L = R.labels(true);
  assert.equal(L.title, 'Fotos de referencia');
  assert.equal(L.tap, 'Toca para ampliar');
  const wo = {
    id: 'wo_1730000000_ab12c',
    referencePhotos: [{ url: 'https://example.com/ref.jpg', path: 'workOrderRefs/wo_1730000000_ab12c/ref_abc123.jpg' }]
  };
  const html = R.photosHtml(wo, { manager: false, spanish: true });
  assert.match(html, /FOTOS DE REFERENCIA/);
  assert.match(html, /Toca para ampliar/);
});

t('UI and model cap reference photos at 6', () => {
  assert.equal(R.MAX_REF_PHOTOS, 6);
  const wo = { id: 'wo_1730000000_ab12c' };
  for (let i = 0; i < 6; i++) {
    const added = R.addPhoto(wo, {
      url: 'https://example.com/ref' + i + '.jpg',
      path: R.referencePath(wo.id, 'abc12' + i)
    });
    assert.equal(added.ok, true);
  }
  const seventh = R.addPhoto(wo, {
    url: 'https://example.com/ref6.jpg',
    path: R.referencePath(wo.id, 'abc126')
  });
  assert.equal(seventh.ok, false);
  assert.equal(wo.referencePhotos.length, 6);
  const managerHtml = R.photosHtml(wo, { manager: true });
  assert.doesNotMatch(managerHtml, /Add reference photo/);
});

t('stop matching uses propertyId or address', () => {
  const prop = { id: 'p1', name: 'Oak Lane', address: '142 Oak Lane' };
  assert.equal(R.woMatchesStop({ status: 'open', propertyId: 'p1' }, prop), true);
  assert.equal(R.woMatchesStop({ status: 'open', address: '142 Oak Lane' }, prop), true);
  assert.equal(R.woMatchesStop({ status: 'completed', propertyId: 'p1' }, prop), false);
  assert.equal(R.woMatchesStop({ status: 'open', address: '999 Other' }, prop), false);
});

console.log(n + ' passed');
