import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Y = require('./stop-yard-photos.js');

let n = 0;
function t(name, fn) { fn(); n++; console.log('ok', name); }

t('homes without community villages are residential', () => {
  assert.equal(Y.isResidentialStop({ id: 'p1', name: 'Home' }), true);
  assert.equal(Y.isResidentialStop({
    id: 'hoa',
    community: { enabled: true, villages: [{ name: 'Village 1', addresses: [] }] }
  }), false);
  assert.equal(Y.isResidentialStop(null), false);
});

t('crew residential stops need both yard photos', () => {
  const home = { id: 'p1' };
  assert.equal(Y.needsTwoYardPhotos(home, 'field'), true);
  assert.equal(Y.needsTwoYardPhotos(home, 'manager'), false);
  assert.equal(Y.completionPhotosReady({ prop: home, photoFront: 'data:a' }, 'field'), false);
  assert.equal(Y.completionPhotosReady({ prop: home, photoFront: 'data:a', photoBack: 'data:b' }, 'field'), true);
  assert.equal(Y.completionPhotosReady({ prop: home }, 'manager'), true);
});

t('community stops keep the single photo rule', () => {
  const hoa = { community: { enabled: true, villages: [{ name: 'V1', addresses: [] }] } };
  assert.equal(Y.needsTwoYardPhotos(hoa, 'field'), false);
  assert.equal(Y.completionPhotosReady({ prop: hoa }, 'field'), false);
  assert.equal(Y.completionPhotosReady({ prop: hoa, photo: 'data:a' }, 'field'), true);
});

t('Spanish slot labels match the crew wording', () => {
  assert.equal(Y.slotLabel(Y.SLOTS[0], 'es'), 'Foto del jardín delantero');
  assert.equal(Y.slotLabel(Y.SLOTS[1], 'es'), 'Foto del patio trasero');
  assert.equal(Y.slotLabel(Y.SLOTS[0], 'en'), 'Front yard');
  assert.equal(Y.slotLabel(Y.SLOTS[1], 'en'), 'Backyard');
});

t('old single completedPhoto still reads as the only photo', () => {
  const photos = Y.yardPhotosFromStop({ completedPhoto: 'https://example.com/one.jpg' });
  assert.equal(photos.single, 'https://example.com/one.jpg');
  assert.equal(photos.hasPair, false);
  const pair = Y.yardPhotosFromStop({
    completedPhoto: 'https://example.com/front.jpg',
    completedPhotoFront: 'https://example.com/front.jpg',
    completedPhotoBack: 'https://example.com/back.jpg'
  });
  assert.equal(pair.front, 'https://example.com/front.jpg');
  assert.equal(pair.back, 'https://example.com/back.jpg');
  assert.equal(pair.hasPair, true);
});

t('data URLs are stripped before Firestore save', () => {
  const stop = Y.sanitizeStopPhotos({
    completedPhoto: 'data:image/jpeg,abc',
    completedPhotoFront: 'https://example.com/front.jpg',
    completedPhotoBack: 'data:image/jpeg,xyz'
  });
  assert.equal(stop.completedPhoto, '');
  assert.equal(stop.completedPhotoFront, 'https://example.com/front.jpg');
  assert.equal(stop.completedPhotoBack, '');
});

console.log(n + ' tests passed');
