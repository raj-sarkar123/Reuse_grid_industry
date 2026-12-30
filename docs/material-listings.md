# Material listings

## Install

Use the Supabase SQL Editor manually. Check the project and back up existing data. If Modules 01–03 are installed, run [0005_material_listings.sql](../supabase/migrations/0005_material_listings.sql) once, then [0006_listing_storage.sql](../supabase/migrations/0006_listing_storage.sql) once. For a fresh project run [schema.sql](../supabase/schema.sql) followed by [storage.sql](../supabase/storage.sql) instead. The snapshots already include the new migrations. No seed script is required. Review existing custom policies before enabling uploads.

Run npm run dev from the project root. Use the same origin configured in AUTH_SITE_URL. Sign in with a verified email and finish company onboarding. Open /listings, then List a material. Both /listings/new and /listings/create open the form. Only /materials/demo and /listings/demo/edit retain sample detail and edit pages.

## Data and workflow

- The previous baseline had no listing tables. Migration 0005 adds material_categories with eight editable reference rows, material_listings, listing_images and listing_file_queue. The category picker queries the database. Maintain categories as an administrator. Referenced IDs cannot be removed.
- The material row holds identity, organization, author, timestamps, a stable slug, title, description, condition, JSONB specifications, original quantity and unit, price per unit, currency, pricing type, status and pickup data. Quantity must be positive. Price is nonnegative or null for contact pricing. Up to four decimal places are supported. Unit and currency allowlists live in features/listings/schema.ts and matching database constraints. Change both through a migration.
- The Next.js POST /api/listings handler checks origin, verified identity, active session and owner membership. A strict Zod schema rejects caller-supplied organization and author fields. No privileged key is needed. Logs include operation and sanitized error code. Responses and image reads use private no-store headers. Successful writes reload the inventory from the server.
- prepare_listing establishes the organization from the session. A new form keeps a UUID across retries. Its primary key prevents duplicate creates. Version zero identifies an incomplete private draft. A saved draft needs all material fields and a confirmed pin but may have zero photos. Each other status requires at least one stored photograph.
- finish_listing locks the row, checks the expected version, checks and orders the photo references, queues removed objects and commits the listing and image metadata together. Each change increments version. A conflict requires checking the current listing and reapplying changes. A lost response can mean a successful save. Check My Listings first.
- manage_listing controls availability and permanent deletion. Archive keeps the record privately. Delete requires confirmation in the UI and cascades image metadata, leaving a durable cleanup record for storage. See [storage](storage-management.md) and [pickup](listing-geolocation.md).
- Owner queries use RLS and organization filters. My Listings uses nine rows per page, a count and nested category and image data in one request. The organization/date, status/date, category, date, author and pickup GiST indexes support lookups. The public listing_detail RPC includes the ordered image IDs and public company projection. Only available listings are public. A company profile shows up to six recent available listings. There is no universal discovery query.

## Limits and deployment

Configure limits in lib/security/rate-limit.ts. Each authenticated user has 10 creates, 30 edits or status changes, 10 deletes and 10 new image attempts per hour. Manual cleanup consumes an update. A batch can consume attempts before a later file fails. Existing photos do not count. Production requires AUTH_SECRET and UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN. Development without Redis uses process-local windows. See [environment setup](environment-setup.md). The API fails closed if production limiting is unavailable.

The limits and Sharp decoding run in the application. Direct authenticated Supabase calls are subject to database checks and storage policies but bypass application quotas and input decoding. For hostile public deployments enforce quotas at that boundary too and restrict direct upload access before relying on these controls. The multipart handler accepts 41 MiB including overhead. Choose an ingress and host permitting that request size and allow memory for the bounded body and image processing.

## Verification

Run npm run typecheck, npm test with Chrome and a local dev server, and npm run build. tests/organizations.test.mjs loads the snapshots in an isolated in-memory PostGIS database with simulated auth and storage tables. tests/listing-workflow.mjs covers role separation, lifecycle, coordinates, stale edits and cleanup. tests/listings.test.mjs and tests/company.test.mjs cover input, image decoding, quotas and rejected HTTP requests.

For live acceptance use two verified owners in a disposable Supabase project after installing both migrations.

1. Save a draft without photos. Reload it and compare all fields. Try invalid quantity, price, coordinates and missing confirmation.
2. Add two photos, change the cover and publish. Compare the detail and company profile in a private browser. Try editing as the other owner and verify no change.
3. Open two edit tabs. Save one and check that the stale tab cannot overwrite it. Remove a photo and inspect the bucket. Exercise the filters and a second page with ten saved records.
4. Reserve, sell and archive. Verify public detail and image access disappear. Test cancel and confirm deletion, then check the bucket and cleanup queue.
5. In a disposable environment simulate a storage failure on the second upload. Check the old version remains intact, then retry cleanup after restoring access. Test distributed limits separately across two app instances.


## Optional installation check

After migrations, run this read-only query manually in SQL Editor.

```sql
select
  (select count(*) from public.material_categories) as categories,
  (select count(*) from pg_policies where schemaname='storage'
      and tablename='objects' and policyname in
      ('listing_photo_read','listing_photo_upload','listing_photo_retire')) as photo_policies,
  (select not public from storage.buckets where id='material-images') as private_bucket,
  to_regclass('public.listing_pickup_gist') is not null as pickup_index,
  to_regprocedure('public.listing_detail(uuid)') is not null as detail_rpc;
```

A new installation should return 8 categories, 3 photo policies and three true values. This checks installation only. Verify actual permissions with separate accounts.
