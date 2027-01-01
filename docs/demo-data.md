# Synthetic inventory

Module 08 includes 1,882 fictional offers from 40 fictional suppliers in 40 countries and 10 categories. These counts, prices, names and locations are synthetic. They do not measure national industrial waste or represent verified stock. No buyer inquiries, passwords, contacts or auth accounts are created. Companies use the building placeholder.

## Manual installation

1. Select a development project in Supabase and confirm that migrations through 0010 are installed. In SQL Editor → New query, run [0011_demo_inventory.sql](../supabase/migrations/0011_demo_inventory.sql) once. The migration changes constraints and indexes and can briefly lock the tables. For a fresh project run [schema.sql](../supabase/schema.sql) then [storage.sql](../supabase/storage.sql) instead. Do not run both paths.
2. In Storage open the existing private material-images bucket. Create demo and within it v1. Upload the 16 WebP files from [public/demo/v1](../public/demo/v1) with their original names 1.webp through 16.webp. Use the project dashboard. Keep the existing policies and bucket privacy. No keys are required in the browser app beyond existing configuration.
3. In a separate query paste the complete [seed.sql](../supabase/seed.sql) and run it. It uses temporary tables within one transaction. Review the country counts and compare with [global distribution](global-distribution.md). Repeating the same script skips matching IDs. Conflicting identities cause rollback. The script never updates existing profiles or offers.
4. Open /marketplace and /explore. Search for steel, filter by India, then try Norway. A real supplier may have inventory where the demo has none. Verify a DEMO listing, its supplier and the direct map link. Sign in to a real test company and check its own dashboard.

## Images

The 16 AI-generated photographic illustrations are representative material samples. The shared image IDs encode the asset number in the second UUID group. Each listing has its own position-zero reference. The image route uses the private bucket with the existing read policy and falls back to the matching bundled WebP for the demo namespace only. Regular seller photos retain their individual immutable keys and access checks. Catalog illustrations contain no listing information. Missing real images use the existing image placeholder.

## Generation and removal

Run `node scripts/generate-demo.mjs` from the project root. The [market fixtures](../scripts/markets.txt) define country weights, currencies, price multipliers and urban areas. The [material table](../scripts/materials.txt) maps each photo to a specification, condition, quantity range, handling format and reuse application. The generator uses SHA-256 of the market code and lot number to select values. Timestamps are fixed within a six-month window ending November 2026. USD or EUR is used for export offers where the existing currency list lacks a local code. Price scales are illustrative.

The generator writes the seed, [cleanup-demo.sql](../supabase/cleanup-demo.sql) and distribution report. Stable UUIDs identify this version. Keep the matching cleanup file before changing a fixture. To remove the dataset manually run cleanup-demo.sql in SQL Editor. It checks ownership, IDs, demo flags and membership, removes matching offers and their images and activity, and then removes their companies. Unexpected dependencies stop the transaction. It leaves shared categories and Storage files in place. Remove only those 16 objects through Storage if no longer used. Never delete storage.objects directly.

See [data integrity](data-integrity.md), [pin design](map-marker-design.md) and [empty states](empty-states.md).
