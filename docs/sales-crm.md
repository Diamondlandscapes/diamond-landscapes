# Sales CRM (branch crm-1214)

Manager-only Sales section: pipeline, deals, activity log, goals vs actual,
follow-up queue, stale-deal alerts, funnel and win rate, weighted pipeline,
contract-renewal calendar, per-person filter and a Dustin vs AE bot
leaderboard. No map view.

## Files

| File | What |
|---|---|
| scripts/sales-model.js | Pure logic (stages, weighting, funnel, goals, leaderboard). Node-testable. |
| scripts/sales-model.test.mjs | `node scripts/sales-model.test.mjs` (14 tests) |
| scripts/sales-ui.js | Screen + deal overlay. Reads/writes salesDeals, salesActivities, salesGoals. |
| scripts/sales.css | Styles. Only app CSS variables (--bg, --bg2..4, --text..3, --border, --accent, --green...), so it follows the light/dark theme. |
| firestore.sales.rules | Rules FRAGMENT for the deploying worker. Not a full ruleset. |
| scripts/sales-rules.emulator.mjs | Rules tests on a local emulator. `node scripts/sales-rules.emulator.mjs <golden.rules> [seed.json]` |
| scripts/seed-sales.mjs | Builds seed rows from the sales team CSVs. Dry run by default. |

## index.html hooks (all small, marked "SALES CRM")

1. `<div id="screen-sales" class="screen"><div id="sales-root"></div></div>` after screen-projects.
2. A Sales nav button after Projects in both manager nav lists, plus MANAGER_MENU entry and the 'sales' icon in the drawer iconMap.
3. switchTab: crew guard for 'sales' (same pattern as calls/jobcost/bills) and `sales: renderSalesTab` in renders.
4. `renderSalesTab()` loader right after closePanel(): injects sales.css, sales-model.js, sales-ui.js only when state.role is manager. Crew phones never download them.
5. applyRole: `salesTeardown()` when the role is not manager (drops listeners and data).
6. Fixture: `?fixture=sales` (localhost only) and `&as=crew` to check the guard.
7. sw.js: sales files added to NEVER_CACHE.

Redesign merge: if the redesign branch rebuilds the sidebar with a "Sales" slot, keep its markup and point the slot at `switchTab('sales')` with data-tab="sales". Drop my two nav buttons if they duplicate it.

## Data

- salesDeals/{id}: name, propertyType, city, address, units, mgmtCompany, contacts[{name, role: board|management|other, title, email, phone}], currentLandscaper, type maintenance|install, monthlyValue, installValue, owner dustin|ae, stage lead|contacted|walkthrough|proposal|negotiating|won|lost, nextFollowUp, source, rank, contractRenewal, notes, lostReason, lostFromStage, currentCustomer, stageChangedAt, lastActivityAt, wonAt, lostAt, createdAt, updatedAt, updatedBy.
- salesActivities/{id}: dealId, dealName, type email|call|dropoff|walkthrough|proposal, owner, date, note, amount, createdAt, updatedAt, updatedBy, source.
- salesGoals/2027: goals from 2027-sales-targets.md (owner approved): $3M revenue, $140k new MRR, $1.5M installs, $71k/mo base, 12 monthly rows, per-person shares (default 50/50 until saved), stage weights and stale-day limits. Until the first Save on the Goals tab the app uses the same numbers from sales-model.js.

## Deploy steps (deploying worker only)

1. Insert the block between "SALES RULES START/END" of firestore.sales.rules into the current golden, before the final catch-all. The patterns contain no "$" anchors on purpose (String.replace treats "$'" specially).
2. Run `node scripts/sales-rules.emulator.mjs <new golden> <seed.json>` (26 checks).
3. Publish rules, then deploy the branch. Bump APP_VERSION as usual.
4. Optional seed (owner OK needed): `node scripts/seed-sales.mjs --write-live --owner-ok <msg id>` with SALES_SEED_ID_TOKEN set to a manager ID token. Creates docs only if absent.
