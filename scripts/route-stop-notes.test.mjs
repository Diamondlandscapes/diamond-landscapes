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
});

t('blank assignedCrew shows due sprays on that property for this truck', () => {
  const rows = N.plansForStop({ propId: 'oak' }, plans, today, { crewId: 'jeremias' }, [{ id: 'jeremias', name: 'Jeremias' }]);
  assert.deepEqual(rows.map((p) => p.id).sort(), ['sp_jermias01', 'sp_other0002', 'sp_overdue04']);
});

t('s.note is used when s.notes is empty', () => {
  assert.equal(N.stopNoteText({ note: 'Spray the front beds' }), 'Spray the front beds');
  assert.equal(N.stopHasRouteNote({ notes: '', note: 'This truck only' }), true);
});

t('note banner escapes HTML and keeps line breaks', () => {
  const html = N.noteBannerHtml({
    notes: 'Spray <script>alert(1)</script>\nBeds & walks'
  }, { t: (s) => s, tf: (s) => s });
  assert.match(html, /Stop Note \(This Truck Only\)/);
  assert.equal(html.includes('Spray (This Truck Only)'), false);
  assert.match(html, /Spray &lt;script&gt;alert\(1\)&lt;\/script&gt;<br>Beds &amp; walks/);
  assert.equal(html.includes('<script>'), false);
  assert.equal(html.includes('routeStopBannerTap'), false);
});

t('plain stop notes with no spray stay a non-clickable Stop Note banner', () => {
  const html = N.noteBannerHtml({
    propId: 'eileen',
    notes: "Eileen's front entry rock install"
  }, { t: (s) => s, tf: (s) => s, plans: [], today, projects: [], flags: [] });
  assert.match(html, /📝 /);
  assert.match(html, /Stop Note \(This Truck Only\)/);
  assert.equal(html.includes('Spray (This Truck Only)'), false);
  assert.equal(html.includes('<button'), false);
  assert.equal(html.includes('routeStopBannerTap'), false);
});

t('stop notes with a linked open project are clickable and keep the Stop Note label', () => {
  const html = N.noteBannerHtml({
    propId: 'eileen',
    projectId: 'prj_eileenrock01',
    notes: "Eileen's front entry rock install"
  }, {
    t: (s) => s, tf: (s) => s, plans: [], today, flags: [],
    projects: [{ id: 'prj_eileenrock01', propertyId: 'eileen', name: 'Rock' }],
    sections: [{ id: 'sec1', projectId: 'prj_eileenrock01', status: 'open' }]
  });
  assert.match(html, /Stop Note \(This Truck Only\)/);
  assert.match(html, /Tap to open project &amp; upload photos/);
  assert.equal(html.includes('Toca para abrir proyecto y subir fotos'), false);
  assert.match(html, /routeStopBannerTap/);
  assert.equal(html.includes('Spray (This Truck Only)'), false);
});

t('stop notes with an open flag and no project open the flag photo path', () => {
  const html = N.noteBannerHtml({
    propId: 'oak',
    notes: 'Check the leaning oak limb'
  }, {
    t: (s) => s, tf: (s) => s, plans: [], today, projects: [],
    flags: [{ id: 'f1', propId: 'oak', resolved: false }]
  });
  assert.match(html, /Tap to open flags &amp; photos/);
  assert.match(html, /routeStopBannerTap/);
});

t('orange stop banner is clickable when a spray is due and stays free of inline forms', () => {
  const html = N.extrasHtml(
    { propId: 'oak', notes: 'Spray the front turf today' },
    { plans, today, kits: [{ id: 'sk_a', name: 'Strobe' }], t: (s) => s, tf: (s) => s, route: { id: 'rt1' } }
  );
  assert.match(html, /<button[^>]*class="route-stop-note"/);
  assert.match(html, /Spray \(This Truck Only\)/);
  assert.match(html, /routeStopBannerTap/);
  assert.match(html, /Tap to log spray/);
  assert.equal(html.includes('Toca para registrar'), false);
  const esHtml = N.extrasHtml(
    { propId: 'oak', notes: 'Spray the front turf today' },
    {
      plans, today, kits: [{ id: 'sk_a', name: 'Strobe' }],
      t: (s) => s === 'Tap to log spray' ? 'Toca para registrar' : s,
      tf: (s) => s, route: { id: 'rt1' }
    }
  );
  assert.equal((esHtml.match(/Toca para registrar/g) || []).length, 1);
  assert.equal(esHtml.includes('Tap to log spray'), false);
  assert.equal(html.includes('route-stop-spray'), false);
  assert.equal(html.includes('sprayStartComplete'), false);
});

t('Spanish title uses the translator', () => {
  const noteHtml = N.noteBannerHtml({ notes: 'Instalar piedra en la entrada' }, {
    t: (s) => s === 'Stop Note (This Truck Only)'
      ? 'Nota de esta parada (Solo este camión)'
      : s,
    tf: (s) => s,
    plans: []
  });
  assert.match(noteHtml, /Nota de esta parada \(Solo este camión\)/);
  const sprayHtml = N.noteBannerHtml({ propId: 'oak', notes: 'Rociar el frente' }, {
    t: (s) => s === 'Spray (This Truck Only)'
      ? 'Fumigación (Solo este camión)'
      : s,
    tf: (s) => s,
    plans,
    today
  });
  assert.match(sprayHtml, /Fumigación \(Solo este camión\)/);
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

t('assignedCrew hides a due spray from a different truck unless the stop lists the plan', () => {
  const scoped = plans.map((p) => p.id === 'sp_jermias01' ? Object.assign({}, p, { assignedCrew: 'Jeremias' }) : p);
  const route = { crewId: 'other' };
  const crew = [{ id: 'other', name: 'Other Crew' }, { id: 'jeremias', name: 'Jeremias' }];
  const hidden = N.plansForStop({ propId: 'oak' }, scoped, today, route, crew);
  assert.equal(hidden.some((p) => p.id === 'sp_jermias01'), false);
  const listed = N.plansForStop({ propId: 'oak', sprayPlanIds: ['sp_jermias01'] }, scoped, today, route, crew);
  assert.deepEqual(listed.map((p) => p.id), ['sp_jermias01']);
});

t('a due follow-up check shows on the matching truck stop', () => {
  const checkPlan = S.normalizePlan({
    id: 'sp_checkdue99', propId: 'oak', kitId: 'sk_a',
    intervalDays: 28, nextDueDate: '2027-02-01', nextCheckDate: today,
    checkAfterDays: 7, active: true, propName: 'Oak',
    targetArea: 'Front and side turf', targetAreaEs: 'Césped del frente y los lados'
  });
  const html = N.extrasHtml(
    { propId: 'oak' },
    { plans: [checkPlan], today, kits: [{ id: 'sk_a', name: 'Strobe' }], t: (s) => s, route: { id: 'rt1' } }
  );
  assert.match(html, /Follow-up photo check \(no spray needed\)/);
  assert.equal(html.includes('Revisión con foto (sin químico)'), false);
  assert.match(html, /Front and side turf/);
  assert.match(html, /Tap to log follow-up/);
  assert.match(html, /routeStopBannerTap/);
  assert.equal(html.includes('Spray for this truck'), false);
  assert.equal(html.includes('Spray (This Truck Only)'), false);
  assert.equal(html.includes('sprayStartCheck'), false);
});

t('mowing crew sees a due follow-up check but not another truck spray', () => {
  const sprayPlan = S.normalizePlan({
    id: 'sp_jermias01', propId: 'oak', kitId: 'sk_a',
    intervalDays: 28, nextDueDate: today, active: true, propName: 'Oak',
    assignedCrew: 'Jeremias'
  });
  const checkPlan = S.normalizePlan({
    id: 'sp_checkdue99', propId: 'oak', kitId: 'sk_a',
    intervalDays: 28, nextDueDate: '2027-02-01', nextCheckDate: today,
    checkAfterDays: 7, active: true, propName: 'Oak', assignedCrew: 'Jeremias',
    targetArea: 'Front beds'
  });
  const route = { id: 'rt-mow', crewId: 'mowers' };
  const crew = [{ id: 'mowers', name: 'Mow Crew' }, { id: 'jeremias', name: 'Jeremias' }];
  const rows = N.plansForStop({ propId: 'oak' }, [sprayPlan, checkPlan], today, route, crew);
  assert.deepEqual(rows.map((p) => p.id), ['sp_checkdue99']);
  const html = N.extrasHtml(
    { propId: 'oak' },
    { plans: [sprayPlan, checkPlan], today, kits: [{ id: 'sk_a', name: 'Strobe' }], t: (s) => s, route, crew }
  );
  assert.match(html, /Follow-up photo check \(no spray needed\)/);
  assert.match(html, /Front beds/);
  assert.equal(html.includes('Spray (This Truck Only)'), false);
  assert.equal(html.includes('sp_jermias01'), false);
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

t('clickable orange banner stays scoped to this truck and is XSS-safe', () => {
  const html = N.extrasHtml(
    { propId: 'oak', sprayPlanIds: ['sp_jermias01'], notes: 'Strobe <b>50</b>' },
    {
      plans,
      today,
      kits: [{ id: 'sk_a', name: 'Strobe <b>50</b>' }],
      t: (s) => s,
      tf: (s) => s,
      route: { id: 'rt1' }
    }
  );
  assert.match(html, /route-stop-note/);
  assert.match(html, /Spray \(This Truck Only\)/);
  assert.match(html, /Strobe &lt;b&gt;50&lt;\/b&gt;/);
  assert.match(html, /routeStopBannerTap\(this,'oak','rt1'\)/);
  assert.equal(html.includes('sp_other0002'), false);
});

t('combined English / Español stop notes show one language', () => {
  const html = N.noteBannerHtml({
    notes: 'Check the soil. / Español: Revisen el suelo.'
  }, { t: (s) => s, tf: (s) => s });
  assert.match(html, /Check the soil/);
  assert.equal(html.includes('Revisen el suelo'), false);
});

t('due property sprays with blank assignedCrew still get a clickable orange banner', () => {
  const html = N.extrasHtml(
    { propId: 'oak' },
    { plans, today, kits: [{ id: 'sk_a', name: 'Strobe' }], t: (s) => s, route: { id: 'rt1' } }
  );
  assert.match(html, /Tap to log spray/);
  assert.match(html, /routeStopBannerTap/);
});

console.log(n + ' passed');
