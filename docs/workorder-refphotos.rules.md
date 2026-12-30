# Work order reference photos — rules to publish

Do not deploy until the owner approves. Base these edits on the live
Firestore and Storage rules from 2026-12-30, not the older repo copies.

## Field and path the assistant bot should use

- Firestore field: `referencePhotos`
- Shape: array of `{ "url": "https://...", "path": "workOrders/<woId>/ref_<token>.jpg" }`
- Storage path: `workOrders/{woId}/ref_{token}.jpg`
  - `{woId}` is the work order document id (`wo_…` or `arwo_…`)
  - `{token}` is 6–20 lowercase letters or digits
- JPEG only, under 1500 KB
- Completion photos stay on `completedPhoto` at `photos/workOrders/…`

Bot steps:

1. Create or open the work order document.
2. Upload the JPEG to `workOrders/{woId}/ref_{token}.jpg` (`Content-Type: image/jpeg`).
3. PATCH the work order with `referencePhotos` including `{url, path}`.
4. Do not delete Storage files. The bot has create and read only.

## Storage (live file)

The live catch-all `match /workOrders/{allPaths=**}` currently lets crew write
every file under `workOrders/`. Nested `ref_*.jpg` files must be excluded
there, or crew could replace or delete a reference photo.

Exact Storage diff is in `docs/workorder-refphotos.storage.diff`.

## Firestore (live file)

Crew updates already use `changedOnly` on completion fields, so crew cannot
change `referencePhotos`. Manager and bot can already create and update work
orders. Add a shape check so a saved `referencePhotos` list is only valid
reference-photo maps for that document id.

Exact Firestore diff is in `docs/workorder-refphotos.firestore.diff`.
