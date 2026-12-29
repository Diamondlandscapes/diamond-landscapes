# Fertilizing & Chemical Spraying

Owner request: the crew should grab the exact jug, mix the exact amount, and finish a scheduled property spray without the owner making a trip.

Example: Phil Swift's Strobe 50WDG fungicide — exact chemical, exact amount, exact spray jug, and a post-spray rule such as "Keep irrigation off for 48 hours after spraying."

## Where it lives

- **Manager.** Menu → **Fertilizing & Spraying**. Tabs: Due / Overdue / Upcoming, Mix kits, Schedule, History. Instant EN/ES switch on the screen.
- **Manager property.** Open a property and use **Fertilizing & Spraying** on that card: assigned schedules, mix-kit photo thumbnails, post-spray rules, add/edit/pause, and recent spray history. **+ Add Spray Schedule** is pre-filled with that property. **+ New Mix Kit** creates a kit without leaving the property.
- **Crew.** Same menu item, plus a morning **Sprays to Bring Today / Químicos para traer hoy** card at the top of My Jobs when this truck has a due spray or follow-up check. On the stop card, a plain this-truck note stays **📝 Stop Note (This Truck Only)**. If that stop has `projectId` or an open project on the same property, tapping the note opens the project so the crew can view the reference photo and upload before/after photos (**Tap to open project & upload photos / Toca para abrir proyecto y subir fotos**). If there is no project and no spray, but the property has an open flag, tapping opens the flags / photo path. When the stop has `sprayPlanIds` or a matched due spray / follow-up for this truck, the orange box is **🧪 Spray (This Truck Only)** and tapping it (**Tap to log spray / Toca para registrar**) opens the spray log or follow-up check. Back returns to that same stop. The stop close-out screen stays free of extra inline spray forms. A plan shows for this truck when `assignedCrew` is blank, matches the route crew, or the stop lists the plan in `sprayPlanIds`. Crew still cannot open the manager property panel.

## Mix kit (3 photos)

The manager uploads and can replace:

1. Chemical product photo (`Químico / Producto`)
2. Measuring cup photo showing the fill line (`Vaso medidor / Cantidad`)
3. Spray jug / tank photo (`Bomba / Galón para rociar`)

Uploads use the app's `compressPhoto` path and stay under 1500 KB JPEG.

A mix kit is either **Treatment / Tratamiento** or **Tank Cleaning / Limpieza del tanque**. Tank-cleaning kits use the same `sprayKits` collection and the same 3 photo slots (cleaning chemical, measuring cup, spray tank). They are marked by a `sk_tank…` id so live Firebase rules do not need a new field.

## Schedule and completion

A plan has a property, mix kit, interval in days (0 = one-time), next due date, optional `assignedCrew`, optional `checkAfterDays` (0–90), bilingual target area / notes, and a bilingual post-spray rule.

Crew marks a spray complete with a **required photo** and optional notes. The log also stores a customer-safe snapshot (`chemicalName`, `treatedArea`, `careNote`, `nextCheckDate`, `treatmentType`) so later kit or plan edits do not rewrite history. Internal `notes` stay off the customer portal. New spray logs get `homeownerEmailStatus: "pending"`; follow-up checks and tank cleans are `"skipped"`. Crew never sends the homeowner email — a manager or bot reviews pending logs at end of day. The app stores `completedBy` + timestamp, writes a history row, and advances `nextDueDate` by the interval (from the day it was actually sprayed). If `checkAfterDays` is set, `nextCheckDate` becomes the spray date plus those days. A one-time plan with no follow-up is marked inactive; a one-time plan with a follow-up stays active until the check is cleared.

Customers see treatments in two places, both reading only `treatmentShares/{token}`: the logged-in portal **Treatments** section, and the one-tap page `/portal/treatment/#<token>`. Optional `customerDisplayName` on the property keeps internal crew suffixes off those pages.

**Log Follow-Up Check / Registrar revisión** needs a photo and one outcome: Cleared, Improving, or Still Active — Needs Respray. The history row uses `entryKind: "check"` so the property timeline reads Applied → Follow-up Check → Next Application.

## How to spray

One tap from the spraying screen or any treatment card. Field SOP in English and Spanish: before mixing, mixing, spraying, after spraying, and **Tank Cleaning / Limpieza del tanque**. The tank-cleaning section shows the cleanout steps and the saved tank-cleaning photo cards.

## Data (new collections)

- `sprayKits/{sk_…}` mix recipe + 3 photos
- `sprayPlans/{sp_…}` property schedule
- `sprayLogs/{sl_…}` completion history, including the customer-safe snapshot
- `treatmentShares/{token}` customer-safe latest treatment + history

Photos: `sprays/kits/{kitId}/{product|measure|jug}_xxxxxxxx.jpg` and `sprays/logs/{logId}/done_xxxxxxxx.jpg`.

## Rules (not deployed)

- `firestore.sprays.rules` — paste before the golden catch-all. Manager and `isBot()` read and create/update kits and plans (bot cannot delete). Crew reads all three collections, creates logs, and may update only completion / follow-up fields on a plan. `isBot()` may read logs. New plan/log fields are optional so older docs still save.
- `firestore.treatment-portal.rules` — customer `treatmentShares/{token}` (`get` by unguessable token, no list) plus the updated `sprayLogs` snapshot / email-status fields. If sprays rules are already live, replace that `sprayLogs` match, then add `treatmentShares`. Not deployed from this repo.
- `storage.sprays.rules` — manager writes kit photos; crew + manager write completion photos; JPEG &lt; 1500 KB.

## Local preview (no Firebase)

- Manager: `http://127.0.0.1:4180/index.html?fixture=sprays`
- Manager property: open **Properties**, then **TEST Phil Swift**
- Crew: `…?fixture=sprays&as=crew`
- Spanish: add `&lang=es`
- Customer one-tap page: `http://127.0.0.1:4180/portal/treatment/?fixture=1`
- Logged-in portal treatments fixture: `http://127.0.0.1:4180/portal/?fixture=treatments`
