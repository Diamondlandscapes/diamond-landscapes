# Fertilizing & Chemical Spraying

Owner request: the crew should grab the exact jug, mix the exact amount, and finish a scheduled property spray without the owner making a trip.

Example: Phil Swift's Strobe 50WDG fungicide — exact chemical, exact amount, exact spray jug, and a post-spray rule such as "Keep irrigation off for 48 hours after spraying."

## Where it lives

- **Manager.** Menu → **Fertilizing & Spraying**. Tabs: Due / Overdue / Upcoming, Mix kits, Schedule, History. Instant EN/ES switch on the screen.
- **Manager property.** Open a property and use **Fertilizing & Spraying** on that card: assigned schedules, mix-kit photo thumbnails, post-spray rules, add/edit/pause, and recent spray history. **+ Add Spray Schedule** is pre-filled with that property. **+ New Mix Kit** creates a kit without leaving the property.
- **Crew.** Same menu item, plus a spray box on today's route stop only when that stop has a this-truck note or `sprayPlanIds`. Other crews at the same property do not see that spray. My Jobs shows the 3 mix photos, amount, jug, post-spray rule, and **How to spray**. Crew still cannot open the manager property panel.

## Mix kit (3 photos)

The manager uploads and can replace:

1. Chemical product photo (`Químico / Producto`)
2. Measuring cup photo showing the fill line (`Vaso medidor / Cantidad`)
3. Spray jug / tank photo (`Bomba / Galón para rociar`)

Uploads use the app's `compressPhoto` path and stay under 1500 KB JPEG.

A mix kit is either **Treatment / Tratamiento** or **Tank Cleaning / Limpieza del tanque**. Tank-cleaning kits use the same `sprayKits` collection and the same 3 photo slots (cleaning chemical, measuring cup, spray tank). They are marked by a `sk_tank…` id so live Firebase rules do not need a new field.

## Schedule and completion

A plan has a property, mix kit, interval in days (0 = one-time), next due date, bilingual target area / notes, and a bilingual post-spray rule.

Crew marks a spray complete with a **required photo** and optional notes. The app stores `completedBy` + timestamp, writes a history row, and advances `nextDueDate` by the interval (from the day it was actually sprayed). A one-time plan is marked inactive.

## How to spray

One tap from the spraying screen or any treatment card. Field SOP in English and Spanish: before mixing, mixing, spraying, after spraying, and **Tank Cleaning / Limpieza del tanque**. The tank-cleaning section shows the cleanout steps and the saved tank-cleaning photo cards.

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
- Manager property: open **Properties**, then **TEST Phil Swift**
- Crew: `…?fixture=sprays&as=crew`
- Spanish: add `&lang=es`
