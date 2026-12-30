# Work order reference photos — rules to publish

Do not deploy until the owner approves. Base the Storage edit on the live
Storage rules from 2026-12-30, not the older repo copies.

No Firestore rules change is required. Live Firestore already lets the
manager and the read-bot write work order fields, and crew updates are
limited to completion fields, so crew cannot change `referencePhotos`.

## Field and path the assistant bot should use

- Firestore field: `referencePhotos`
- Shape: array of `{ "url": "https://...", "path": "workOrderRefs/<woId>/ref_<token>.jpg" }`
- Storage path: `workOrderRefs/{woId}/ref_{token}.jpg`
  - `{woId}` is the work order document id (`wo_…` or `arwo_…`)
  - `{token}` is 6–20 lowercase letters or digits
- JPEG only, under 1500 KB
- At most 6 reference photos on a work order
- Completion photos stay on `completedPhoto` at `photos/workOrders/…`

Bot steps:

1. Create or open the work order document.
2. Upload the JPEG to `workOrderRefs/{woId}/ref_{token}.jpg` (`Content-Type: image/jpeg`).
3. PATCH the work order with `referencePhotos` including `{url, path}`.
4. Do not delete Storage files. The bot has create and read only.

## Storage (live file)

Leave `match /workOrders/{allPaths=**}` untouched. Reference photos use a
separate top-level prefix so crew completion uploads on `photos/workOrders/`
and any existing `workOrders/` files keep the current rule.

Exact Storage diff is in `docs/workorder-refphotos.storage.diff`.
