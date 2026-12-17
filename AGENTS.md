# Diamond Landscapes: rules for AI bots

Goal: make small changes without reading the whole app.

## Reading rules

1. NEVER open all of `index.html`. It is about 24,600 lines (about 340,000 tokens).
2. Find the feature in the table below. Open only the files in its row.
3. If the work is in `index.html`, search first (`grep -n "functionName" index.html`), then read only about 100 lines around the match.
4. Do not read these unless the task is about them: `firestore.rules.projects-full`, `data/`, `fitness/`, `portal/`, `aspen/`.
5. If you think you need more than 3 files, stop and tell the owner which files and why.

## Is it a data change or a code change?

- **Data** (log a call, move a deal, set a follow-up date, fix a phone number): do NOT read or edit code. Records live in the Firestore database, not in this repo. Use the CRM update script if there is one. If there isn't, give the owner the list of updates to enter.
- **Code** (new field, button, report, or a bug): use the table below.

## Where things are

| Feature | Open these |
|---|---|
| CRM: overview and data fields | `docs/sales-crm.md` (read this first) |
| CRM: calculations, stages, follow-ups | `scripts/sales-model.js` |
| CRM: screens, buttons, saving | `scripts/sales-ui.js` |
| CRM: colors and layout | `scripts/sales.css` |
| CRM: who can save what | `firestore.sales.rules` |
| Projects | `docs/projects.md`, `scripts/projects-model.js`, `scripts/projects-ui.js` |
| Plant health checks | `docs/health-checks.md`, `scripts/healthchecks-model.js`, `scripts/healthchecks-ui.js` |
| Bills | `scripts/bills-model.js`, then search `index.html` for `Bills & Expenses` |
| Finance | `docs/finance-import.md`, `scripts/finance-dashboard-model.js`, `scripts/finance-ui.js` |
| Payroll | `scripts/payroll-model.js` |
| Resident requests | `docs/aspen-resident-portal.md`, `scripts/resident-portal-model.mjs`, `scripts/resident-portal-ui.js` |

Parts that live inside `index.html` (search for the text, then read only that part):

| Feature | Search for |
|---|---|
| Schedule and Auto-Generate | `function generateSchedule` |
| Is a property due? | `function isPropertyDue` (two versions: also `isPropertyDueThisWeek`) |
| "1st & 3rd Monday" patterns | `function nextServiceFromMonthlyPattern` |
| Create a route | `function saveRoute` |
| Which route shows on a date | `function routeMatchesDate` |
| Weekly stops for a route | `function getOrCreateWeekInstance` |
| Saving to the database | `function saveAndSync` |

## CRM rules

- A new CRM field must be added in three places: `normalizeDeal` in `sales-model.js`, the form in `sales-ui.js`, and the allowed list in `firestore.sales.rules`. Miss the last one and saves are refused.
- The CRM is manager-only. Never load it for crew.

## Before you finish

- Run only the test for what you changed. CRM: `node scripts/sales-model.test.mjs`
- Put new features in their own file under `scripts/`, not in `index.html`.
- Do not push to `main`, deploy, publish database rules, or change live data unless the owner says yes to that exact step. GitHub Pages serves `main`, so a push there goes live.
- This repo is public. Never commit passwords, PINs, keys, or customer details.
- Report in 5 lines or less: what changed, which files, test result.
