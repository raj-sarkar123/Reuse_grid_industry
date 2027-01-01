# Global material map

## Install

After migrations 0001–0008, run [0009_map_discovery.sql](../supabase/migrations/0009_map_discovery.sql) once in Supabase SQL Editor. For a fresh installation use schema.sql followed by storage.sql instead. No new bucket or seed is needed. The stored generated column and index may lock or rewrite a large table. Schedule maintenance accordingly. Deploy the SQL before the matching application and retire old clients that still describe all pins as public.

In My Listings, edit an available listing, confirm the operational pickup location and choose an approximate or exact public pin under Public pickup location. Save. Existing pins start hidden. Check the published product in a signed-out window or as a different company. Your own company's listings are excluded from discovery.

## Company headquarters

Apply outstanding migrations through [0012](../supabase/migrations/0012_explore_headquarters.sql) in order. In Company Profile, check **Show our approximate headquarters on the public Explore map** and save. All companies start with sharing disabled. Uncheck and save to remove a pin. For demo companies only, optionally run [demo-headquarters.sql](../supabase/demo-headquarters.sql) after seeding.

Both layers start visible. Use the legend to toggle either layer. Teal pins open a company preview with profile and filtered marketplace links. The count includes available listings even when pickup pins are hidden. Your own listings remain excluded from marketplace results. Search, filters, clusters and the area list apply to materials only.

## Explore

Open /explore. The previous /map link redirects with query parameters intact. Search by material or use Go to a place to center the map. Only explicit place searches go to the geocoder. Filter by category, country, state, city, condition, unit, quantity, pricing type and currency. A currency is required when comparing prices. Only opted-in available materials inside the visible area are returned.

Map and List display the same result set. Select a cluster to zoom in. Use List to inspect overlapping pins at maximum zoom. A plus on the count indicates a bounded sample. Zoom in or narrow filters. Select a pin for the image, quantity, price, public location and links to the supplier and product. View on Global Map opens /explore?material={slug} at the approved pin. Withdrawn or excluded listings are unavailable. A direct focus preserves matching filters and retries without filters if the selection is hidden.

Filters, mode, selection and the normal view center and zoom are shareable. Exact bounds vary with screen size. The location button first explains the one-time request. The blue position marker is local to the map. The app does not put the user's device position into the URL. The browser and tile provider still process the area being viewed.

## Check the installation

Run this read-only query manually in SQL Editor to check public visibility. SQL Editor normally has no signed-in company.

```sql
select public.get_map_listings(-180,-90,180,90,'{}',20);
```

Use npm run typecheck and npm run build. With the project running locally, run npm test and node tests/map-browser.mjs. The latter uses Chrome, the configured tile provider, and a separate in-memory PostGIS database. Browser viewport requests in that test execute the actual RPC in the isolated database. No records are created in hosted Supabase. The HTTP validation tests call the running Next.js endpoint directly.

For live acceptance check hidden, approximate and exact settings from another account and a signed-out browser. Compare listing detail and map coordinates, try a crowded viewport, change filters, reload shared URLs and deny geolocation. Archive the listing then refresh. Check a slow network and an unavailable tile provider. See [privacy](location-privacy.md), [provider settings](map-provider-configuration.md) and [query architecture](geospatial-architecture.md).

