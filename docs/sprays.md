# Fertilizing & Chemical Spraying

Owner request: the crew should grab the exact jug, mix the exact amount, and finish a scheduled property spray without the owner making a trip.

Example: Phil Swift's Strobe 50WDG fungicide — exact chemical, exact amount, exact spray jug, and a post-spray rule such as "Keep irrigation off for 48 hours after spraying."

## Where it lives

- **Manager.** Menu → **Fertilizing & Spraying**. Tabs: Due / Overdue / Upcoming, Mix kits, Schedule, History. Instant EN/ES switch on the screen.
- **Crew.** Same menu item, plus a spray box on today's route stop when that property is due or overdue. My Jobs shows the 3 mix photos, amount, jug, and post-spray rule.

## Mix kit (3 photos)

The manager uploads and can replace:

1. Chemical product photo (`Químico / Producto`)
2. Measuring cup photo showing the fill line (`Vaso medidor / Cantidad`)
3. Spray jug / tank photo (`Bomba / Galón para rociar`)

Uploads use the app's `compressPhoto` path and stay under 1500 KB JPEG.

## Schedule and completion

A plan has a property, mix kit, interval in days (0 = one-time), next due date, bilingual target area / notes, and a bilingual post-spray rule.

Crew marks a spray complete with a **required photo** and optional notes. The app stores `completedBy` + timestamp, writes a history row, and advances `nextDueDate` by the interval (from the day it was actually sprayed). A one-time plan is marked inactive.

## How to spray

One tap from the spraying screen or any treatment card. Field SOP in English and Spanish: before mixing, mixing, spraying, after spraying.

## Data (new collections)

- `sprayKits/{sk_…}` mix recipe + 3 photos
- `sprayPlans/{sp_…}` property schedule
- `sprayLogs/{sl_…}` completion history

Photos: `sprays/kits/{kitId}/{product|measure|jug}_xxxxxxxx.jpg` and `sprays/logs/{logId}/done_xxxxxxxx.jpg`.

## Rules (not deployed)

- `firestore.sprays.rules` — paste before the golden catch-all. Manager writes kits and plans. Crew reads all three collections, creates logs, and may update only completion fields on a plan.
- `storage.sprays.rules` — manager writes kit photos; crew + manager write completion photos; JPEG &lt; 1500 KB.

## Local preview (no Firebase)

- Manager: `http://127.0.0.1:4180/index.html?fixture=sprays`
- Crew: `…?fixture=sprays&as=crew`
- Spanish: add `&lang=es`
