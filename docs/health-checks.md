# Plant Health Checks

Owner request 12/14/2026 (t2150u, t2151u): after an install, a team member goes back to every address to make sure the plants still look good, takes a photo, and flags any problem. The owner gets the flag. Checks happen only on the property's normal service day.

## Cadence

Months 1, 2, 3, 6, 9 and 12 after the install date. That's 6 checks, and then the schedule ends.

Each check is due on the same day of the month as the install (clamped at month end). It lands on the property's regular service day in the Monday–Sunday week that holds that date. Bi-weekly properties can land on the following week, which is still their normal visit.

The 12/12/2026 Lexington Club install (`prj_wjalqd7wmxizicp5`, 29 addresses) lands on these Wednesdays: 2027-01-13, 02-10, 03-10, 06-09, 09-08 and 12-08.

## Service day: never a separate trip

1. A day the manager picks on the plan (or a date set on one check) wins.
2. Otherwise the property's own `serviceDays` are used.
3. Otherwise the day comes from route history. A weekday counts as regular when it shows up in at least half of the last 8 weeks with a visit, and in at least 2 weeks. Lexington gets Wed/Thu this way, and the one-off Saturday makeup day doesn't count.
4. With no regular day, the check shows **Needs a day** for the manager. The app never guesses.

Once routes for the due week are built, the real route wins:
- If the property is on a route that week, the check goes on that date and shows inside that stop.
- If the week is built and the property isn't on it, the check rolls to the property's next routed visit within 2 weeks.
- If there's no routed visit in those 2 weeks either, the manager sees **Not on a route** and can set a date.

## Where it lives

- **Manager.** Projects → open a finished install → **Plant health checks** card.
  - Install projects get a "Recommended" prompt that defaults to on. It shows the install date, the service day (Auto or a pick), and a preview of the 6 days before anything is written.
  - Once checks are on, the card shows a 6-check timeline (Upcoming / This week / Today / Done / Flagged / Needs a day), the flags with photos, and **+ Fix work order**. Fix work orders go to the General Team and are due on the next normal visit.
  - The card also has **Photo history**: every address with its install photo and the 6 checks. And it has a **Client report** for each check, in the same look as the completion report.
  - The Projects list shows a summary strip: due this week, flags without a fix, and checks that need a day.
- **Crew.**
  - A "PLANT HEALTH CHECK" banner appears on My Jobs the day a check lands, and a task box appears inside that property's route stop.
  - The check also appears at the top of the Projects tab.
  - Each address needs a photo first. Then the crew taps **Looks good** or **Flag issue** (dead, stressed, missing, irrigation, other) with a note. Spanish labels use the app's existing words, such as Cámara, Galería and Falta una planta.
- **Alert.** A flag is a normal `/flags` row on the property, with the check photo. It shows in the dashboard flag panel and on the crew stop, and the morning rundown reads it.

Crew never see a price. Check names, notes and work-order text reject `$`, `€`, `£` and cents amounts.

## Data (new collections)

- `healthPlans/{projectId}` is manager-only. It holds `enabled`, `baseDate`, `serviceDay`, `serviceDays`, `endsOn` and `checkIds`.
- `healthChecks/{hc_…mNN}` is a work-order-shaped record with `type: "plant_health"` and `assignedTo: "__team__"`. It holds `seq`, `months`, `dueDate`, `weekStart`, `scheduledDate`, `dayStatus` and `status`.
- `healthCheckItems/{hc_…mNN_II}` holds one address per check: `stopLabel`, `sectionId`, `photos[]`, `result` (''/ok/flag), `issueType`, `note`, `flagId` and `fixWorkOrderId`.
- Photos are stored at `projects/{projectId}/{sectionId}/health_xxxxxxxx.jpg`.

Retention: a plan is active until about 3 weeks after the 12-month check (`endsOn`). After that it's hidden from active views and kept. Nothing is deleted. **Stop health checks** closes only the future checks.

## Rules (not deployed)

- `firestore.healthChecks.rules` is a fragment. Paste it before the final catch-all in the current golden. It uses the golden's `isManager()` and `isCrewAnon()` (crew login in Phase B).
- `storage.healthChecks.rules` describes two small edits to the projects storage block that allow `health_` photos. Use `isCrewLogin()` in Phase B.
- Test: `node scripts/healthchecks-rules.emulator.mjs [golden]` (38/38 passed against Phase B, and 37/37 against A3 and the minimal wrapper).

## Local preview (no Firebase)

- Manager: `http://127.0.0.1:4180/index.html?fixture=health`
- Crew: `…?fixture=health&as=crew`

## Backfill for the 12/12 Lexington install

Run `node scripts/backfill-healthchecks-lex1212.cjs` for a dry run. It reads only and has not been applied.

Apply with `--apply --owner-ok <id>` only after the rules are in the golden. Or the owner can tap **Turn on health checks** in the app.
