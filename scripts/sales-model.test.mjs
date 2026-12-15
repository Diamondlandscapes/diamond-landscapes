// node scripts/sales-model.test.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const M = require('./sales-model.js');

let n = 0;
function t(name, fn) { fn(); n++; console.log('ok', name); }

const today = '2026-12-14';
const deals = [
  M.normalizeDeal({ id: 'a', name: 'A HOA', stage: 'lead', owner: 'ae', monthlyValue: 5000, nextFollowUp: '2026-12-10', createdAt: '2026-11-01' }),
  M.normalizeDeal({ id: 'b', name: 'B Condo', stage: 'proposal', owner: 'dustin', monthlyValue: 2000, nextFollowUp: '2026-12-14', stageChangedAt: '2026-12-01' }),
  M.normalizeDeal({ id: 'c', name: 'C Install', stage: 'negotiating', owner: 'dustin', type: 'install', installValue: 40000, nextFollowUp: '2026-12-30' }),
  M.normalizeDeal({ id: 'd', name: 'D Won', stage: 'won', owner: 'ae', monthlyValue: 3000, wonAt: '2027-03-15' }),
  M.normalizeDeal({ id: 'e', name: 'E Lost', stage: 'lost', owner: 'dustin', lostFromStage: 'proposal' }),
  M.normalizeDeal({ id: 'f', name: 'F Customer', stage: 'won', currentCustomer: true, monthlyValue: 9000 }),
  M.normalizeDeal({ id: 'g', name: 'G Nodate', stage: 'contacted', owner: 'ae' })
];
const acts = [
  { dealId: 'a', type: 'email', owner: 'ae', date: '2026-12-14' },
  { dealId: 'b', type: 'proposal', owner: 'dustin', date: '2026-12-15' },
  { dealId: 'b', type: 'call', owner: 'dustin', date: '2026-12-02' },
  { dealId: 'g', type: 'dropoff', owner: 'ae', date: '2026-11-01' }
];

t('stages', () => {
  assert.equal(M.STAGES.length, 7);
  assert.equal(M.stageLabel('lead'), 'Lead');
  assert.equal(M.stageLabel('walkthrough'), 'Interested / walk-through');
  assert.equal(M.STAGES[2].id, 'walkthrough');
  assert.deepEqual(M.OPEN_STAGES, ['walkthrough', 'proposal', 'negotiating']);
});
t('pipeline, deals, and prospects filters', () => {
  assert.deepEqual(deals.filter(M.isProspect).map(d => d.id), ['a', 'g']);
  assert.deepEqual(deals.filter(M.inPipeline).map(d => d.id), ['b', 'c', 'd', 'e']);
  assert.deepEqual(deals.filter(M.inDealsList).map(d => d.id), ['b', 'c', 'd']);
  assert.equal(M.inDealsList(deals[4]), false); // lost with no value
  assert.equal(M.inPipeline(deals[5]), false); // current customer
  assert.equal(M.isProspect(deals[5]), false);
});
t('normalize defaults', () => { const d = M.normalizeDeal({ name: 'x' }); assert.equal(d.stage, 'lead'); assert.equal(d.owner, 'dustin'); assert.equal(d.creditedTo, 'dustin'); assert.equal(d.type, 'maintenance'); assert.equal(d.monthlyValue, null); });
t('creditedTo is set from the owner once and an owner change leaves it', () => {
  const created = M.normalizeDeal({ name: 'New HOA', owner: 'ae' });
  assert.equal(created.creditedTo, 'ae');
  const taken = M.normalizeDeal(Object.assign({}, created, { owner: 'dustin' }));
  assert.equal(taken.owner, 'dustin');
  assert.equal(taken.creditedTo, 'ae');
  const blank = M.normalizeDeal({ name: 'Old HOA', owner: 'dustin', creditedTo: '' });
  assert.equal(blank.creditedTo, 'dustin');
});
t('signed deals and open pipeline credit creditedTo, not the current owner', () => {
  const won = M.normalizeDeal({ id: 'w', name: 'Won HOA', stage: 'won', owner: 'dustin', creditedTo: 'ae', monthlyValue: 1000, wonAt: '2026-12-14' });
  const open = M.normalizeDeal({ id: 'o', name: 'Open HOA', stage: 'proposal', owner: 'dustin', creditedTo: 'ae', monthlyValue: 500 });
  assert.equal(M.signedBetween([won], '2026-12-01', '2026-12-31', 'ae').newMrr, 1000);
  assert.equal(M.signedBetween([won], '2026-12-01', '2026-12-31', 'dustin').newMrr, 0);
  const lb = M.leaderboard([won, open], [], '2026-12-14', '2026-12-20');
  const ae = lb.find(x => x.owner === 'ae'), du = lb.find(x => x.owner === 'dustin');
  assert.equal(ae.signed.newMrr, 1000);
  assert.equal(du.signed.newMrr, 0);
  assert.equal(ae.pipeline.mrrOpen, 500);
  assert.equal(du.pipeline.mrrOpen, 0);
});
t('moveStage won/lost stamps', () => {
  const w = M.moveStage(deals[1], 'won', today); assert.equal(w.wonAt, today); assert.equal(w.nextFollowUp, '');
  const l = M.moveStage(deals[1], 'lost', today); assert.equal(l.lostFromStage, 'proposal'); assert.equal(l.lostAt, today);
});
t('follow-up queue', () => {
  const q = M.followUpQueue(deals, today, 7);
  assert.deepEqual(q.due.map(x => x.deal.id), ['b']);
  assert.ok(q.due[0].today);
  assert.deepEqual(q.noDate.map(d => d.id), []);
});
t('stale deals', () => {
  const s = M.staleDeals(deals, acts, today);
  const ids = s.map(x => x.deal.id).sort();
  assert.deepEqual(ids, []); // lead/contacted are not open; b's 12/15 activity is fresh
});
t('weighted pipeline', () => {
  const p = M.weightedPipeline(deals);
  assert.equal(p.total, 2000 * 12 + 40000);
  assert.equal(Math.round(p.weighted), Math.round(24000 * 0.5 + 40000 * 0.75));
  assert.equal(p.mrrOpen, 2000);
  assert.equal(p.byStage.lead, undefined);
  assert.equal(p.byStage.walkthrough.count, 0);
  assert.equal(p.byStage.proposal.count, 1);
});
t('funnel + win rate excludes current customers', () => {
  const f = M.funnel(deals);
  assert.equal(f.won, 1); assert.equal(f.lost, 1); assert.equal(f.winRate, 0.5);
  assert.equal(f.steps[0].stage, 'walkthrough');
  assert.equal(f.steps[0].count, 4); // b,c,d,e reached interested
  assert.equal(f.steps[1].count, 4); // proposal reached: b,c,d,e
  assert.equal(f.steps[3].count, 1); // won
});
t('goals 2027 totals match targets file', () => {
  const g = M.default2027Goals();
  const sum = k => g.months.reduce((s, m) => s + m[k], 0);
  assert.equal(sum('newMrr'), 140000); assert.equal(sum('installSigned'), 1500000);
  assert.equal(sum('maintProposals'), 140); assert.equal(sum('emails'), 2625); assert.equal(sum('dropoffs'), 875);
  // The targets file's Total row says 429 / 175 / 477; its monthly rows
  // (rounded per month) add to 434 / 179 / 482. The app stores the months.
  assert.equal(sum('installProposals'), 434); assert.equal(sum('maintWalks'), 179); assert.equal(sum('installWalks'), 482);
});
t('weekly targets preview before 2027', () => {
  const w = M.weeklyActivityTargets(M.default2027Goals(), today, 1);
  assert.equal(w.preview, true); assert.equal(w.month, 1);
  assert.equal(w.targets.email, Math.round(188 * 7 / 31 * 10) / 10);
});
t('year progress', () => {
  const y = M.yearProgress(M.default2027Goals(), deals, '2027-04-01');
  assert.equal(y.newMrrSigned, 3000);
  assert.equal(y.inYearMaint, 3000 * 9);
  assert.equal(y.revenueBooked, 71000 * 12 + 27000);
  assert.equal(y.newMrrPlanToDate, 10000 + 12000 + 14000 + 12000);
});
t('a reply scores the same as an email', () => {
  assert.equal(M.POINTS.reply, M.POINTS.email);
  assert.equal(M.activityLabel('reply'), 'Reply');
  const lb = M.leaderboard([], [{ type: 'reply', owner: 'ae', date: '2026-12-14' }], '2026-12-14', '2026-12-20');
  const a = lb.find(x => x.owner === 'ae');
  assert.equal(a.activities.reply, 1);
  assert.equal(a.points, 1);
});
t('leaderboard', () => {
  const lb = M.leaderboard(deals, acts, '2026-12-14', '2026-12-20');
  const d = lb.find(x => x.owner === 'dustin'), a = lb.find(x => x.owner === 'ae');
  assert.equal(d.points, 8); assert.equal(a.points, 1); assert.equal(lb[0].owner, 'dustin');
});
t('renewal calendar', () => {
  const r = M.renewalCalendar([M.normalizeDeal({ name: 'R', contractRenewal: '2027-02-28', stage: 'won' }), M.normalizeDeal({ name: 'Old', contractRenewal: '2026-01-01' })], today, 12);
  assert.equal(r.months.length, 12); assert.equal(r.months[2].ym, '2027-02'); assert.equal(r.months[2].deals.length, 1); assert.equal(r.past.length, 1);
});
t('validate', () => { assert.ok(M.validateDeal({ name: '' }).length); assert.equal(M.validateDeal({ name: 'Ok HOA' }).length, 0); });
t('money', () => { assert.equal(M.money(1500000, { short: true }), '$1.5M'); assert.equal(M.money(140000, { short: true }), '$140k'); assert.equal(M.money(1234.4), '$1,234'); });
console.log(n + ' tests passed');
