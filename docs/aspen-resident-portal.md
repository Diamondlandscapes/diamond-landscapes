# Aspen Ridge resident requests

This is a test build. It does not deploy rules, create Auth users, or write the live Firebase project `diamond-landscapes-f676b`. GitHub Pages keeps serving `main` until this branch is merged.

## What homeowners and the office get

- One shared login, `contact+aspen@yourdiamondlawn.com`, opens only a request form at `aspen/`. A resident cannot list or read anyone's submission.
- The address must be one of the addresses published from the single Aspen Ridge property. The form's picker is the static file `aspen/addresses.json`. The security check is the Firestore catalog, which the resident cannot read.
- Request types: weeds, trimming/pruning, irrigation, plants/mulch, other, and Request an estimate. Photos are optional, compressed in the browser, and stored at `residentRequests/{id}/{0-3}.jpg`. An email for a completion note is optional.
- Abuse limits for the shared password: 2 requests per address per UTC day, and 4 requests per UTC hour for the whole community. The form can be switched off.
- `onsite@myaspenridge.com` sees every Aspen request (open and completed), with address, photos, dates, and status. That account cannot read properties, work orders, rates, or any other customer.
- On the owner side, Aspen Ridge (manager menu) shows maintenance requests as pending and estimate requests on their own list. Approve, or convert an estimate, and the app creates a work order on that address assigned to the General Team (`assignedTo: "__team__"`) due the coming Friday. The crew text is the resident's description only: no prices, no estimate number, no invoice number.
- When crew complete that work order with the existing photo flow, the request becomes completed for the onsite dashboard. If the resident left an email, it shows under Completion emails. Open completion email starts a Gmail draft from whatever Google account the browser is signed into. Send it as `contact@yourdiamondlawn.com`. Marking it sent is the one click after the draft opens. Nothing is emailed automatically.

## Preview on the emulators

From the repo root, with Java installed:

```bash
FIREBASE_BIN="$(npm root -g 2>/dev/null)/firebase" 
# or the firebase binary from firebase-tools
node scripts/preview-resident-portal.mjs
```

The script prints the local URLs. Passwords below exist only inside the emulator.

| Who | Email | Password |
| --- | --- | --- |
| Owner (manager app) | owner@yourdiamondlawn.com | Aspen-owner-test-1 |
| Residents | contact+aspen@yourdiamondlawn.com | Aspen-resident-test-1 |
| Onsite manager | onsite@myaspenridge.com | Aspen-onsite-test-1 |

- Resident form: `http://127.0.0.1:4173/aspen/index.html?emulator=1`
- Onsite dashboard: same page, onsite email
- Owner lists: `http://127.0.0.1:4173/index.html?emulator=1` then Manager Login, then Aspen Ridge

`?emulator=1` points the page at project `demo-aspen` on the local emulators. It does not use the live project. The yellow banner is that test mode.

Rules tests, also emulator-only:

```bash
node --test scripts/resident-portal-model.test.mjs
node scripts/resident-portal-rules.emulator.mjs
```

## Go live, in order

Do this only after you have read the rules and tried the emulator. Do not deploy `firestore.residentPortal.rules` or `storage.residentPortal.rules` by themselves. Each file is a fragment. Deploying it alone replaces the entire live ruleset.

1. Copy the live Firestore rules and the live Storage rules out of the Firebase console before editing them.
2. In the live Firestore rules, paste `firestore.residentPortal.rules` inside the existing `match /databases/{database}/documents` block. It calls `isManager()` and does not define it again. Paste `isCrewAuth()` only once.
3. Before you create the resident user, change every operational rule that still says `allow read: if request.auth != null` (and the matching crew writes) to `allow read: if isCrewAuth() || isManager()`. That includes properties, routes, workOrders, flags, crew, inventory, equipment, attendance, customerRequests, propEvents, wetChecks, treatments, and propertyDirectory. This is a tightening: anonymous crew and the manager keep the access they have now. If you skip it, the shared resident password can read whatever `request.auth != null` allows, including the name and address list in propertyDirectory. Do not change the fitness rules.
4. In the live Storage rules, paste `storage.residentPortal.rules` inside `match /b/{bucket}/o`. Give Storage its own copy of `isCrewAuth()`, `isAspenResident()`, and `isAspenOnsite()` (they are in that file). Change `photos/` so a password user who is not the manager cannot read job photos. Leave `fitness/{uid}/` as it is.
5. Publish both rulesets. Confirm in the rules playground, signed in as each role: resident create-only, onsite read of `residentRequests` only, crew still reading a work order, manager still reading `propertyPrivate`.
6. In Authentication, create two email/password users and verify both emails:
   - `contact+aspen@yourdiamondlawn.com` — the shared homeowner login. Plus-addressing delivers it to the contact@ inbox, which the office controls, so password resets go there. Choose the password and give it to homeowners yourself (a printed card or the office phone). Do not put the password in the website.
   - `onsite@myaspenridge.com` — the onsite manager. She chooses her own password.
7. Sign into the manager app. Open Aspen Ridge, turn the form on, and publish addresses from the Aspen Ridge property. That writes the catalog the rules check. Download `addresses.json`, replace `aspen/addresses.json`, and deploy this branch to GitHub Pages so the picker shows the real 95 addresses. Until that file is deployed, the form still offers the test list and the rules will reject any address that was not published.
8. Tell homeowners the page is `https://diamondlandscapes.github.io/diamond-landscapes/aspen/` and the shared login. Tell the onsite manager to use the same page with her own email.

The owner email in `isManager()` is already the live allowlist. This feature does not change it. The test rules use `owner@yourdiamondlawn.com` only inside the emulator harness.

## Email, and what is not automatic

Completion mail is a draft, not a send. The queue is the Completion emails list. Automatic mail needs something this repo does not deploy:

- A Cloud Function (or the Trigger Email extension) that runs when `residentRequests/{id}` changes to `status == "completed"` and `notifyEmail` is set, and sends one message from `contact@yourdiamondlawn.com` with the after-photo URL. The function's service account must not be usable by the resident or onsite accounts. Do not put an API key in the web app.
- The shared password cannot be typed in from the production page. Use Authentication → Users → the shared user, or `sendPasswordResetEmail` from Aspen Ridge → Controls, which emails the shared inbox. A direct "set password" button exists only in emulator mode.

## Decisions still open

- Shared login email decided at go-live (12/10): `contact+aspen@yourdiamondlawn.com`. Plus-addressing delivers to the contact@ inbox, so verification and password-reset mail lands with the office. The rules and the page both use it. Changing it means editing both, then publishing rules again.
- Confirm the onsite address `onsite@myaspenridge.com`.
- The limits are 2 per address per UTC day and 4 per hour for everyone on the shared login. Say if those should be higher before a Friday.
- The onsite dashboard shows the optional completion email address. It does not show prices. Say if that email should be hidden from her too.
- Crew see the resident's name, address, and description on the work order, plus the photos. They do not see the email.
