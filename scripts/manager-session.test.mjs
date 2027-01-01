// node scripts/manager-session.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const store = {};
globalThis.localStorage = {
  getItem(k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
  setItem(k, v) { store[k] = String(v); },
  removeItem(k) { delete store[k]; }
};
globalThis.sessionStorage = {
  _s: {},
  getItem(k) { return Object.prototype.hasOwnProperty.call(this._s, k) ? this._s[k] : null; },
  setItem(k, v) { this._s[k] = String(v); },
  removeItem(k) { delete this._s[k]; }
};

const M = require('./manager-session.js');

let n = 0;
function t(name, fn) { fn(); n++; console.log('ok', name); }

function manager(extra) {
  return Object.assign({ isAnonymous: false, email: 'office@example.com', emailVerified: true }, extra || {});
}

t('remember flag defaults off', () => {
  M._setManagerRemembered(false);
  assert.equal(M._managerRemembered(), false);
});

t('remember flag can be set and cleared', () => {
  M._setManagerRemembered(true);
  assert.equal(M._managerRemembered(), true);
  M._setManagerRemembered(false);
  assert.equal(M._managerRemembered(), false);
});

t('unchecked startup drops a persisted manager', () => {
  const plan = M._managerAuthStartupPlan(manager(), false);
  assert.equal(plan.dropPersistedUser, true);
  assert.equal(plan.keepManager, false);
  assert.equal(plan.keepCrew, false);
});

t('checked startup keeps a verified remembered manager', () => {
  const plan = M._managerAuthStartupPlan(manager(), true);
  assert.equal(plan.keepManager, true);
  assert.equal(plan.dropPersistedUser, false);
  assert.equal(plan.email, 'office@example.com');
});

t('remembered but unverified manager is still dropped', () => {
  const plan = M._managerAuthStartupPlan(manager({ emailVerified: false }), true);
  assert.equal(plan.keepManager, false);
  assert.equal(plan.dropPersistedUser, true);
});

t('crew restore is unchanged', () => {
  const plan = M._managerAuthStartupPlan({ isAnonymous: false, email: 'rudy@crew.diamondlandscapes.app', emailVerified: true }, false);
  assert.equal(plan.keepCrew, true);
  assert.equal(plan.dropPersistedUser, false);
  assert.equal(plan.keepManager, false);
});

t('anonymous or empty user is not a manager restore', () => {
  assert.equal(M._managerAuthStartupPlan(null, true).anonSignIn, true);
  assert.equal(M._managerAuthStartupPlan({ isAnonymous: true }, true).keepManager, false);
});

t('checkbox markup is unchecked by default', () => {
  const html = M._managerRememberCheckboxHtml('ls-mgr-remember');
  assert.match(html, /Remember this device/);
  assert.match(html, /id="ls-mgr-remember"/);
  assert.match(html, /appearance:auto/);
  assert.equal(/checked/.test(html), false);
});

t('splash form has the remember checkbox unchecked', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /id="ls-mgr-remember"/);
  assert.match(html, /Remember this device/);
  const box = html.match(/<input[^>]*id="ls-mgr-remember"[^>]*>/);
  assert.ok(box, 'splash remember checkbox exists');
  assert.equal(/\schecked\b/.test(box[0]), false);
  assert.match(html, /scripts\/manager-session\.js/);
});

t('crew login clears the remember flag', () => {
  M._setManagerRemembered(true);
  M._clearManagerRememberOnCrewLogin();
  assert.equal(M._managerRemembered(), false);
});

console.log(n + ' passed');
