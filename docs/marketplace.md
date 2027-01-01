# Marketplace and product discovery

## Manual installation

For a Module 04 project with migrations 0001–0006 installed, open Supabase SQL Editor in the correct project. Create a new query, paste all of [0007_marketplace.sql](../supabase/migrations/0007_marketplace.sql) and run it once. The transaction adds functions and indexes. It makes no row changes. Standard index creation can block writes, so schedule a maintenance window on busy databases. No Storage migration or seed data is required.

After 0007, run [0008_marketplace_exclude_own.sql](../supabase/migrations/0008_marketplace_exclude_own.sql) once in SQL Editor. If 0007 is already installed, only 0008 is needed. It replaces the search function without changing any listing data.

For a fresh installation run [schema.sql](../supabase/schema.sql) and then [storage.sql](../supabase/storage.sql) once instead. Do not replay the migration on top of those snapshots. Confirm that PostgREST can see the functions. A missing function produces a temporary search error in the interface.

Optional read-only checks after installation

```sql
select public.market_search('{}'::jsonb)->'total' as available_count;
select public.market_search('{"currency":"INR","sort":"priceAsc"}') -> 'items';
select public.market_material(slug)->>'title'
from public.material_listings where status='available' limit 1;
```

Run npm run dev and open /marketplace. New projects start empty. Publish a listing with a photo and confirmed pickup pin from /listings. Only available records appear, including clearly marked demo rows if the database has any.

## Discovery

Signed-in companies see only other suppliers in the marketplace. Their own records remain in My Listings, and available materials still have public detail links. Visitors without an organization see the full available catalog. Verify with two company accounts and a signed-out browser. SQL Editor normally runs without an authenticated user and shows the full count.

Type a word or prefix and pause for 450 ms. Select a category, use Apply filters for a group of changes, or choose a sort. Mobile users can expand Show filters. The URL preserves the query across history and pagination. Reset all clears it.

Country, state and city use case-insensitive exact pickup values. Quantity ranges use the stored numbers without conversion. Select a unit to avoid comparing unlike quantities. Prices are per original unit. Currency is mandatory for price ranges and price ordering. No foreign exchange conversion is performed. Contact prices are excluded from price ranges and placed last in both price orders.

The discovery labels correspond to the existing Module 04 condition values. These groupings are approximate. Offcuts can have reuse value and regrind is one form of processing. The detail page includes the original condition for clarity.

| Filter | Stored condition |
| --- | --- |
| New surplus | unused |
| Reusable | used |
| Scrap | offcuts |
| Processed | regrind |
| Unknown | other |

## Product pages

Public links use /materials/{slug}. UUID links from owner and company pages redirect available records to the slug. Private owner previews remain on the UUID route. The separate /materials/demo design example is excluded from search indexing. A removed or private slug receives the same unavailable view as an unknown slug.

The seller panel uses the public profile projection. Contact Seller opens a [material inquiry](messaging-architecture.md) for eligible listings. Public contact details remain separate. The supplier location describes headquarters. The optional pickup marker uses the owner-approved point. /explore?material={slug} opens the interactive map. See [Module 06 setup](global-map.md).

## Verification

Run npm run typecheck, npm test with a local server and Chrome, then npm run build. The database fixture creates temporary test records in PGlite. Browser tests use the configured local server. After deployment, verify the company link, multiple photographs, missing image fallback, seller contact visibility and pickup pin using a published listing. Compare page links with more than twenty listings. Archive the listing, reload its public URL signed out, and verify that both search and direct image reads stop showing it.

