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

## Rules

`firestore.projects.rules` and `storage.projects.rules` are fragments. Do not deploy either file by itself. Deploying a fragment alone replaces the live ruleset.

1. Copy the live Firestore rules and the live Storage rules out of the Firebase console before editing them.
2. Paste `firestore.projects.rules` inside `match /databases/{database}/documents`. It calls `isManager()` and does not define it again. `isCrewAuth()` is the same helper as the Aspen fragment. Paste that function only once. If the live file already has it, delete the copy in this fragment and keep the matches.
3. Paste `storage.projects.rules` inside `match /b/{bucket}/o`. Storage needs its own `isCrewAuth()`. It calls the existing Storage `isManager()`.
4. If any live rule still says `allow read: if request.auth != null` (or a storage catch-all for any signed-in user), the Aspen password satisfies it. Tighten those the same way `docs/aspen-resident-portal.md` describes. This fragment cannot override a broader allow. Do not change the fitness rules.
5. Publish both rulesets. In the rules playground: a crew anonymous user can read a project and add a photo, and cannot read `projectPrivate`. The manager can. `contact+aspen@yourdiamondlawn.com` and `onsite@myaspenridge.com` cannot read projects or project photos.

Until those rules are published, the Projects tab shows a short notice and the rest of the app keeps working. No existing collection was changed.

## Checks that do not touch the live project

```bash
node --test scripts/projects-model.test.mjs
node scripts/projects-rules.emulator.mjs
```

A local picture of the screens, with no Firebase:

- Manager: `http://127.0.0.1:4173/index.html?fixture=projects`
- Crew: `http://127.0.0.1:4173/index.html?fixture=projects&as=crew`

Serve the repo over HTTP on localhost. `?fixture=projects` does not start Firebase and does not write `diamond-landscapes-f676b`.
