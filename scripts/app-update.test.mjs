// node scripts/app-update.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const U = require('./app-update.js');

let n = 0;
function t(name, fn) { fn(); n++; console.log('ok', name); }

t('checks every 5 minutes', () => {
  assert.equal(U.UPDATE_CHECK_MS, 5 * 60 * 1000);
});

t('parses APP_VERSION from app-core.js', () => {
  const src = fs.readFileSync(path.join(root, 'scripts', 'app-core.js'), 'utf8');
  const v = U.parseAppVersionFromSource(src);
  assert.match(v, /^\d{4}-\d{2}-\d{2}-v\d+$/);
});

t('offers an update only when remote is newer', () => {
  globalThis.isVersionNewer = function (remote, local) {
    const rm = /^(\d{4}-\d{2}-\d{2})-v(\d+)$/.exec(remote);
    const lm = /^(\d{4}-\d{2}-\d{2})-v(\d+)$/.exec(local);
    if (!rm || !lm) return remote > local;
    if (rm[1] !== lm[1]) return rm[1] > lm[1];
    return parseInt(rm[2], 10) > parseInt(lm[2], 10);
  };
  assert.equal(U.shouldOfferUpdate('2027-01-01-v103', '2027-01-01-v102'), true);
  assert.equal(U.shouldOfferUpdate('2027-01-01-v102', '2027-01-01-v102'), false);
  assert.equal(U.shouldOfferUpdate('2027-01-01-v101', '2027-01-01-v102'), false);
  assert.equal(U.shouldOfferUpdate('2026-12-18-v99', '2027-01-01-v102'), false);
});

t('idle screen is not busy', () => {
  const doc = {
    activeElement: { tagName: 'BODY' },
    querySelector() { return null; },
    getElementById() { return { style: { display: 'none' }, querySelectorAll() { return []; } }; }
  };
  assert.equal(U.appUpdateIsBusy(doc), false);
});

t('focused field counts as busy', () => {
  const doc = {
    activeElement: { tagName: 'INPUT' },
    querySelector() { return null; },
    getElementById() { return null; }
  };
  assert.equal(U.appUpdateIsBusy(doc), true);
});

t('open overlay counts as busy', () => {
  const doc = {
    activeElement: { tagName: 'BODY' },
    querySelector(sel) { return sel === '.overlay.open' ? {} : null; },
    getElementById() { return null; }
  };
  assert.equal(U.appUpdateIsBusy(doc), true);
});

t('typed login field counts as busy', () => {
  const doc = {
    activeElement: { tagName: 'BODY' },
    querySelector() { return null; },
    getElementById() {
      return {
        style: { display: 'flex' },
        querySelectorAll() { return [{ type: 'email', value: 'office@example.com' }]; }
      };
    }
  };
  assert.equal(U.appUpdateIsBusy(doc), true);
});

t('update helper is loaded and started from the shell', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const boot = fs.readFileSync(path.join(root, 'scripts', 'app-boot.js'), 'utf8');
  const sync = fs.readFileSync(path.join(root, 'scripts', 'firebase-sync.js'), 'utf8');
  assert.match(html, /scripts\/app-update\.js/);
  assert.match(boot, /startAppUpdateChecks/);
  assert.match(sync, /startAppUpdateChecks/);
  const update = fs.readFileSync(path.join(root, 'scripts', 'app-update.js'), 'utf8');
  assert.match(update, /visibilitychange/);
  assert.match(update, /previewUpdate=1/);
});

console.log(n + ' passed');
