# Integrity, isolation and scale

Run `node tests/demo-db.mjs` locally. The harness creates a disposable PGlite database with PostGIS and the local auth and storage test doubles. It never connects to a Supabase project. It installs the schema and storage snapshots, creates a non-demo company and draft, applies the entire seed twice and cleans twice. The run preserved the owner, original profile, draft and activity. Both seed passes produced 40 demo organizations, 1,882 listings, 1,882 primary image references, 16 unique illustration paths and 1,882 listing creation events. The anonymous search returned 1,530 available listings. Non-available detail lookup, owner dashboard isolation, unauthorized status changes, ordinary direct writes and unreserved Storage upload were tested.

0011 retains auth.users foreign keys. An ownerless company must be marked demo and an ownerless listing requires the demo flag. The fixture resolves categories by name, checks stable identities and never creates memberships. Existing owner policies and active-session checks stay in effect. Shared references are restricted to the versioned demo photo path and UUID pattern. All other paths retain unique indexing. Existing pickup and headquarters geography fields and GiST indexes are unchanged.

## Geographic checks

The fixtures use named city and regional anchors. Deterministic offsets within 0.0175 degrees on each axis generate distinct synthetic pickup coordinates. The first city also supplies a separate headquarters anchor. Public locations use the existing approximate visibility rule with one decimal place. Some public pins coincide. None of these points identify verified facilities.

For repeatable country checks, download [Natural Earth 1:10m Admin 0 countries](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_10m_admin_0_countries.geojson) as GeoJSON and run `node scripts/generate-demo.mjs test-results/countries.geojson`. The point-in-polygon check includes polygon holes and matches the requested country code. All 3,844 points passed, including precise and rounded company and pickup points. Boundary resolution cannot rule out small waterways or guarantee road access. No production or waste data was used.

## Performance

Single local PGlite observations in milliseconds. These are diagnostic measurements, not hosted latency guarantees. The test creates disposable available inventory from deterministic sample rows for a control owner, visits marketplace page two, searches for steel, filters by India, reads two map bounds anonymously, then reads the owner dashboard and first activity page. The separate lifecycle test checks the next cursor.

| Listings | Page 2 | Search | Country | World | Regional | Dashboard | Activity |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 7.2 | 36.2 | 3.6 | 102.8 | 6.4 | 6.7 | 4.6 |
| 500 | 9.6 | 214.4 | 7.8 | 28.5 | 10.9 | 8.9 | 5.6 |
| 1,000 | 34.5 | 968.3 | 42.5 | 138.8 | 60.3 | 17.8 | 11.2 |
| 2,000 | 23.9 | 926.1 | 16.9 | 56.3 | 23.8 | 12.4 | 16.9 |
| 5,000 | 28.2 | 49.6 | 23.4 | 63.5 | 33.7 | 16.2 | 22.8 |

The map response stayed at or below 250 points. The separate Chrome integration run detected rendered cluster pins at all five scales, including the capped 5,000-row case. Dashboard rows and activity remained bounded at six. The middle-size search timings warrant checking query plans on the intended host before drawing performance conclusions. The suite does not measure concurrent production traffic.
