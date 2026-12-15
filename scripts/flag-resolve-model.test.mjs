import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const F = require('./flag-resolve-model.js');

let n = 0;
function t(name, fn) { fn(); n++; console.log('ok', name); }

t('existing flags need one photo', () => {
  assert.equal(F.photosRequired({}), 1);
  assert.equal(F.photosRequired(null), 1);
  assert.equal(F.ready({}, [null]), false);
  assert.equal(F.ready({}, ['data:image/jpeg,abc']), true);
});

t('two labeled photos block until both slots are filled', () => {
  const flag = {
    photosRequired: 2,
    photoLabels: [{ en: 'Irrigation clock', es: 'Reloj de riego' }, { en: 'New plants front', es: 'Plantas nuevas al frente' }]
  };
  assert.equal(F.photosRequired(flag), 2);
  assert.equal(F.slotLabel(F.photoSlots(flag)[0], 'en'), 'Irrigation clock');
  assert.equal(F.slotLabel(F.photoSlots(flag)[0], 'es'), 'Reloj de riego');
  assert.equal(F.ready(flag, ['data:a']), false);
  assert.equal(F.ready(flag, [null, 'data:b']), false);
  assert.equal(F.ready(flag, ['data:a', 'data:b']), true);
});

t('photos required clamps to 1 through 5', () => {
  assert.equal(F.photosRequired({ photosRequired: 0 }), 1);
  assert.equal(F.photosRequired({ photosRequired: 9 }), 5);
  assert.equal(F.photoSlots({ photosRequired: 3 }).length, 3);
});

console.log(n + ' tests passed');
