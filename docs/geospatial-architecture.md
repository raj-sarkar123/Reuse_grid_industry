# Geospatial architecture

## Read path

The client issues same-origin JSON POST requests to /api/map. A viewport body contains west, south, east, north and filters, plus optional focus and cap. Server validation shares marketplace fields, sort and currency restrictions. Coordinates must be finite, within longitude ±180 and latitude ±90, with positive latitude height and nonzero longitudinal width. A full world uses −180 to 180. A wrapped view uses west greater than east. The one-shot focus lookup uses a slug, world bounds and cap 1.

get_map_listings returns categories, items, the bounded total and truncated. Each item contains a material summary, approved coordinates, precision type and navigation identifiers. Image URLs target the existing access-checked thumbnail handler. No private key or full product description is needed for the map.

The server forwards the Supabase session to enforce the signed-in company exclusion. The public roles have no general read access to other organizations' base rows. The limited, fixed-search-path security-definer wrappers therefore evaluate explicit public visibility checks. The shared discovery_rows function is invoker-only and execution is revoked from public roles. Existing owner RLS remains active for ordinary table queries. Never grant callers unrestricted access to the internal function. The query uses static SQL, parameterized input, an ordering allowlist and normalized search lexemes.

## Spatial predicates

The original GiST index covers the operational pickup geography. It cannot be used to publicly test private coordinates. Migration 0009 adds a partial GiST expression index over public_pickup_location cast to geometry for opted-in available rows. ST_Intersects uses that expression against ST_MakeEnvelope(west,south,east,north,4326). The geometry cast keeps rectangle edges at constant latitude and longitude. Wrapped queries use separate rectangles on each side of ±180. The map converts unwrapped view bounds into canonical longitude ranges. Headquarters coordinates are never queried for markers.

Map and marketplace share search, quantity, currency, price, condition, category, pricing type and locality filters. The map uses a bounded page of cap plus one to detect overflow. The default cap is 250 and the hard limit is 500. The list toggle uses those same items. The count for truncated requests is a lower bound. Overlapping pins may represent the same public rounded location.

## Headquarters

The independent /api/map/companies endpoint requests a maximum of 201 IDs and rounded points from get_map_companies, displaying up to 200. Anonymous invoker queries read only the RLS-protected public projection. A trigger synchronizes the opt-in fields transactionally. Preview clicks load map_company_preview by ID with an indexed count of available listings. Marketplace company filtering runs before pagination.

## Runtime

MapLibre clusters GeoJSON points in its worker within 46 pixels through zoom 14. Selection uses a separate point layer. Cluster clicks request the expansion zoom. Nearby searches use the existing geocoder. Movement completion and filter changes generate a serialized query. Identical requests share the current effect. After the first request, debouncing (400 ms for materials and 300 ms for companies), cancellation and stale-response guard prevent obsolete requests from updating results. Focus lookups run immediately. There is no periodic full-table refresh.

ReUseGrid applies no request frequency limits to /api/map viewport, focus or place searches. External providers can still enforce their own quotas. Company and listing address lookups retain their separate limits. Product pages retain 60 requests per minute. Production requires Upstash and trusted ingress. Direct Supabase calls need independent gateway quotas. The route uses private no-store responses. Fresh queries see committed changes. An open tab may need refreshing after a remote change. Each mounted viewport query keeps up to six results for 15 seconds. Switching views retains the current result and canvas. For future shared caching limit shared entries to anonymous opt-in projections with normalized bounds, all filters, order, focus, cap, schema version and publication state in the key. Purge on visibility, status, listing, image or company changes. Never share company-scoped results.

tests/map-db.mjs checks antimeridian splits, position ordering, privacy, status, caps, role restrictions and index eligibility in isolated PostGIS. Its EXPLAIN disables sequential scans locally to prove the index is usable on a small fixture. Production plan choices depend on statistics and selectivity. If capped regions become common, evaluate server-side clusters or vector tiles over the same public-only projection before increasing payload size.

