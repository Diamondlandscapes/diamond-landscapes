# Projects

Booked jobs, with before and after photos, for the crew phones. A project is not a work order and it does not replace routes. The crew see the job description and the photos. They do not see a contract amount.

Nothing in this change writes a real Lexington or Hummingbird project. The owner creates those after reviewing the screen.

## What the owner creates

Open **Projects** and choose **New project**. Every project is assigned to the General Team (`assignedTo: "__team__"`), the same assignment the work-order tools use.

**One property, several areas** (the pattern for a house split into a hedge, a fence, a bed, a walkway, irrigation, and a front bed):

1. Name the project and set the day.
2. Write the crew description with no prices, dollar amounts, or estimate/invoice numbers. The form blocks those.
3. Link the existing property, or type the address if it is not in the property list. A community property can also pick one unit.
4. Leave the mode on **One property**. The first section is named Front yard. Rename it and use **Add section** for each area.
5. The contract amount and office notes are in the yellow **Office only** box. They are stored in `projectPrivate`, which crew rules cannot read.

**Many homes, one section each** (the pattern for a Saturday install at a list of front yards):

1. Same name, date, and crew description.
2. Link the community property (Lexington Club is one property; the homes are addresses on it).
3. Switch to **Many homes**.
4. Leave the section name as `Front yard`, or change it if this batch is not front yards.
5. Paste one home per line: `address | what to do there`. A tab, or a space-dash-space, works too. A header row `Address | Description` is skipped.
6. Create. The screen shows progress as homes, for example `12/29 homes`.

A home or a section cannot be marked done until it has at least one before photo and one after photo. The project is done when every section is. The manager can reopen a section, edit the crew text, add a home or a section, or delete the project.

On a phone, the crew open **Projects**. Today’s jobs are listed, then anything still open. Each home opens to a before column and an after column. **Camera** uses the phone camera. **Library** picks a photo. Pictures are resized before upload, the bar shows progress, and a failed upload can be retried.

## Rules to publish

Publish these two files as the entire rulesets. They are the live rules plus the Projects block. No other rule in them was edited. `isCrewAuth()` and `isManager()` were already in the live files and are not defined a second time.

- `firestore.rules.projects-full` — publish this as the complete Cloud Firestore rules.
- `storage.rules.projects-full` — publish this as the complete Cloud Storage rules.

Do not deploy `firestore.projects.rules` or `storage.projects.rules` by themselves. Each of those is only the added block. Deploying a fragment alone replaces every live rule.

The manager email stays `contact@yourdiamondlawn.com`. Crew phones stay anonymous. The Aspen resident and the onsite login still cannot read projects, project photos, properties, or rates. `projectPrivate` is manager-only.

Until both rulesets are published, the Projects tab shows a short notice and the rest of the app keeps working. No existing collection was changed.

The manager dashboard reads money only from `projectPrivate/{projectId}`:

- `contractAmount` — number, or null if not entered
- `materialsCost` — number, or null
- `otherCost` — rentals, delivery, dump fees; number, or null
- `laborCost` — number, or null
- `laborCovered` — true when that labor is already paid on a regular service day; profit then ignores `laborCost`
- `notes` — office notes; the crew cannot read them
- `updatedAt` — ISO time string
- `updatedBy` — who saved it

Profit is contract minus materials minus other costs, minus labor unless `laborCovered` is true. Leave a cost null until you know it; null counts as zero once a contract amount is set.

## Checks that do not touch the live project

```bash
node --test scripts/projects-model.test.mjs
node scripts/projects-rules.emulator.mjs
node scripts/projects-rules-full.emulator.mjs
```

The last command compiles `firestore.rules.projects-full` and `storage.rules.projects-full` and checks that crew, the manager, the Aspen resident, and the onsite login still have the same access to properties, rates, work orders, resident requests, and `photos/`.

A local picture of the screens, with no Firebase:

- Manager: `http://127.0.0.1:4173/index.html?fixture=projects`
- Crew: `http://127.0.0.1:4173/index.html?fixture=projects&as=crew`

Serve the repo over HTTP on localhost. `?fixture=projects` does not start Firebase and does not write `diamond-landscapes-f676b`.
