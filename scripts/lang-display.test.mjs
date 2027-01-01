// node scripts/lang-display.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const L = require('./lang-display.js');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

let n = 0;
function t(name, fn) { fn(); n++; console.log('ok', name); }

const combined = "MARCH 2027 ONLY. Check the soil. / Español: SOLAMENTE EN MARZO DE 2027. Revisen el suelo.";
const title = 'DO NOT MOW - DO NOT DO EARLY / SOLO 1 DE MARZO - NO HAGA ANTES';

t('splits a stored / Español: note into English and Spanish', () => {
  const parts = L.splitBilingual(combined);
  assert.equal(parts.split, true);
  assert.equal(parts.en, 'MARCH 2027 ONLY. Check the soil.');
  assert.equal(parts.es, 'SOLAMENTE EN MARZO DE 2027. Revisen el suelo.');
});

t('splits an English / Spanish title when the right half looks Spanish', () => {
  const parts = L.splitBilingual(title);
  assert.equal(parts.split, true);
  assert.equal(parts.en, 'DO NOT MOW - DO NOT DO EARLY');
  assert.equal(parts.es, 'SOLO 1 DE MARZO - NO HAGA ANTES');
});

t('leaves a plain English note unsplit', () => {
  const parts = L.splitBilingual('Check the irrigation clock');
  assert.equal(parts.split, false);
  assert.equal(parts.en, 'Check the irrigation clock');
  assert.equal(parts.es, '');
});

t('separate Spanish fields win over a combined string', () => {
  const pair = L.pairFrom(combined, 'Texto nuevo en español');
  assert.equal(pair.en, 'MARCH 2027 ONLY. Check the soil.');
  assert.equal(pair.es, 'Texto nuevo en español');
});

t('crew Spanish picks the Spanish half; English picks the English half', () => {
  assert.equal(L.noteText(combined, '', 'es'), 'SOLAMENTE EN MARZO DE 2027. Revisen el suelo.');
  assert.equal(L.noteText(combined, '', 'en'), 'MARCH 2027 ONLY. Check the soil.');
  assert.equal(L.noteText('Only English', '', 'es'), 'Only English');
});

t('manager note HTML shows English and a Translate button when Spanish exists', () => {
  const html = L.noteHtml(combined, '', { manager: true, lang: 'en' });
  assert.match(html, /MARCH 2027 ONLY/);
  assert.equal(html.includes('SOLAMENTE EN MARZO'), true); // hidden until tap, still in the Spanish pane
  assert.match(html, /Translate/);
  assert.match(html, /dl-translate-es/);
  assert.match(html, /display:none/);
});

t('crew note HTML is Spanish only and has no Translate button', () => {
  const html = L.noteHtml(combined, '', { manager: false, lang: 'es' });
  assert.match(html, /SOLAMENTE EN MARZO/);
  assert.equal(html.includes('MARCH 2027 ONLY'), false);
  assert.equal(html.includes('Translate'), false);
});

t('uiMsg returns one language', () => {
  assert.equal(L.uiMsg('Saved', 'Guardado', 'es'), 'Guardado');
  assert.equal(L.uiMsg('Saved', 'Guardado', 'en'), 'Saved');
});

t('Residential is not a commercial work-order community', () => {
  assert.equal(L.isResidentialCommunity('Residential'), true);
  assert.equal(L.isResidentialCommunity(' residential '), true);
  assert.equal(L.isResidentialCommunity('The Lexington Club'), false);
  const kept = L.commercialWorkOrders([
    { id: '1', community: 'Residential' },
    { id: '2', community: 'Aspen Ridge' }
  ]);
  assert.deepEqual(kept.map((w) => w.id), ['2']);
});

t('crew language defaults to Spanish when nothing is saved', () => {
  const src = fs.readFileSync(path.join(root, 'scripts/routes-ui.js'), 'utf8');
  assert.match(src, /dl_crew_lang'\) \|\| 'es'/);
});

t('work order screens hide Residential and parse bilingual details', () => {
  const wo = fs.readFileSync(path.join(root, 'scripts/workorders-ui.js'), 'utf8');
  const seed = fs.readFileSync(path.join(root, 'scripts/app-seed.js'), 'utf8');
  assert.match(wo, /commercialWorkOrders|isResidentialCommunity/);
  assert.match(wo, /LangDisplay/);
  assert.match(seed, /Residential work orders are not used/);
});

console.log(n + ' passed');
