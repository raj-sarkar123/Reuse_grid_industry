# Material image storage

Apply migration 0004 for the private material-images bucket before 0005 and 0006. Keep the 5 MiB WebP restriction. Existing logo policies cover the separate organizations/ prefix. Review any additional policies because permissive grants can broaden access.

The application accepts JPEG, PNG and WebP up to 5 MiB each, eight per listing. Sharp checks signatures, decoded format, single-frame content and a 16 megapixel input ceiling. The server rotates, strips metadata and encodes WebP within 1600 × 1600. The browser previews selected files using temporary object URLs and releases them on removal. Progress measures browser transfer to Next.js. Server processing and Supabase upload follow.

Each reserved key has the form `listings/{organization_id}/{listing_id}/image-{uuid}.webp`. Immutable UUIDs keep simultaneous edits from overwriting files. listing_images stores the UUID, path, listing reference and ordered position. Position zero is the cover. Reordering requires no file moves. Changing an image uses a new reservation and replaces its reference. In-place overwrite is disabled.

Migration 0006 grants reads for linked available images and scoped owner reads. Insert requires the exact unexpired reservation and matching owner and listing. Delete requires an owner-scoped retired key. The /api/listing-image route checks all IDs, uses the caller's session with Storage RLS and re-encodes the file before serving it. A thumb query requests a smaller derivative.

## Recovery

Storage calls and Postgres transactions commit independently. Never delete storage.objects records manually. On failure the server attempts to cancel its batch and remove the new incomplete draft. Failed edits retain the saved version. On successful removal or permanent deletion the database first retires obsolete keys. The server then calls the Storage API and checks for remaining records.

Expired reservations and version-zero drafts become eligible after 30 minutes. Cleanup runs on writes and via Retry photo cleanup on /listings. Each pass handles up to 80 objects for the current owner and acknowledges absence before dropping the queue record. Repeat if needed. If a request crashes or a response is lost, check My Listings before resubmitting. No scheduled worker is installed. Operators should monitor stale queue rows and reconcile storage after prolonged outages or interrupted transfers.

