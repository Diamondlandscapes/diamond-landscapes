// node scripts/route-stop-notes.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const N = require('./route-stop-notes.js');
const S = require('./sprays-model.js');

let n = 0;
function t(name, fn) { fn(); n++; console.log('ok', name); }

const today = '2026-12-29';
const plans = [
  S.normalizePlan({
    id: 'sp_jermias01', propId: 'oak', kitId: 'sk_a',
    intervalDays: 28, nextDueDate: today, active: true, propName: 'Oak'
  }),
  S.normalizePlan({
    id: 'sp_other0002', propId: 'oak', kitId: 'sk_b',
    intervalDays: 28, nextDueDate: today, active: true, propName: 'Oak'
  }),
  S.normalizePlan({
    id: 'sp_later0003', propId: 'oak', kitId: 'sk_c',
    intervalDays: 28, nextDueDate: '2027-01-20', active: true, propName: 'Oak'
  }),
  S.normalizePlan({
    id: 'sp_overdue04', propId: 'oak', kitId: 'sk_d',
    intervalDays: 28, nextDueDate: '2026-12-20', active: true, propName: 'Oak'
  })
];

t('blank stop has no route note and no spray scope', () => {
  assert.equal(N.stopHasRouteNote({ propId: 'oak' }), false);
  assert.equal(N.stopHasRouteNote({ propId: 'oak', notes: '   ' }), false);
  assert.equal(N.stopHasSprayScope({ propId: 'oak' }), false);
  assert.equal(N.noteBannerHtml({ propId: 'oak' }), '');
  assert.deepEqual(N.plansForStop({ propId: 'oak' }, plans, today), []);
});

t('s.note is used when s.notes is empty', () => {
  assert.equal(N.stopNoteText({ note: 'Spray the front beds' }), 'Spray the front beds');
  assert.equal(N.stopHasRouteNote({ notes: '', note: 'This truck only' }), true);
});

t('note banner escapes HTML and keeps line breaks', () => {
  const html = N.noteBannerHtml({
    notes: 'Spray <script>alert(1)</script>\nBeds & walks'
  }, { t: (s) => s, tf: (s) => s });
  assert.match(html, /Spray \/ Stop Note \(This Truck Only\)/);
  assert.match(html, /Spray &lt;script&gt;alert\(1\)&lt;\/script&gt;<br>Beds &amp; walks/);
  assert.equal(html.includes('<script>'), false);
});

t('Spanish title uses the translator', () => {
  const html = N.noteBannerHtml({ notes: 'Rociar el frente' }, {
    t: (s) => s === 'Spray / Stop Note (This Truck Only)'
      ? 'Fumigación / Nota de esta parada (Solo este camión)'
      : s,
    tf: (s) => s
  });
  assert.match(html, /Fumigación \/ Nota de esta parada \(Solo este camión\)/);
});

t('sprayPlanIds shows only those plans, even if another plan is due on the property', () => {
  const stop = { propId: 'oak', sprayPlanIds: ['sp_jermias01'] };
  const rows = N.plansForStop(stop, plans, today);
  assert.deepEqual(rows.map((p) => p.id), ['sp_jermias01']);
});

t('notes that mention spray show due or overdue plans, not upcoming', () => {
  const stop = { propId: 'oak', notes: 'Spray the front turf today' };
  const rows = N.plansForStop(stop, plans, today);
  assert.deepEqual(rows.map((p) => p.id).sort(), ['sp_jermias01', 'sp_other0002', 'sp_overdue04']);
});

t('notes that do not mention spray and have no sprayPlanIds hide spray alerts', () => {
  const stop = { propId: 'oak', notes: 'Unlock the side gate' };
  assert.deepEqual(N.plansForStop(stop, plans, today), []);
  assert.equal(N.sprayBannerHtml(stop, { plans, today, t: (s) => s }), '');
});

t('a stop with no notes and no sprayPlanIds never shows property sprays', () => {
  assert.equal(N.sprayBannerHtml({ propId: 'oak' }, { plans, today, t: (s) => s }), '');
});

t('week-instance blank notes inherit this-truck fields from the route template', () => {
  const route = {
    stops: [{
      propId: 'oak',
      notes: 'Jeremias: spray beds',
      sprayPlanIds: ['sp_jermias01']
    }]
  };
  const weekStop = { propId: 'oak', notes: '', completed: false };
  const resolved = N.resolveStopForDisplay(route, weekStop);
  assert.equal(resolved.notes, 'Jeremias: spray beds');
  assert.deepEqual(resolved.sprayPlanIds, ['sp_jermias01']);
  assert.equal(N.stopHasSprayScope(resolved), true);
});

t('compact spray banner lists only scoped plans and is XSS-safe', () => {
  const html = N.sprayBannerHtml(
    { propId: 'oak', sprayPlanIds: ['sp_jermias01'] },
    {
      plans,
      today,
      kits: [{ id: 'sk_a', name: 'Strobe <b>50</b>' }],
      t: (s) => s
    }
  );
  assert.match(html, /Spray for this truck/);
  assert.match(html, /Strobe &lt;b&gt;50&lt;\/b&gt;/);
  assert.match(html, /sprayStartComplete\('sp_jermias01'\)/);
  assert.equal(html.includes('sp_other0002'), false);
});

console.log(n + ' passed');
