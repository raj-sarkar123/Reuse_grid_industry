# Headquarters location

The picker and public preview use a lazy client import of MapLibre GL JS, the matching module worker served by /api/map-worker, and [OpenFreeMap Positron](https://openfreemap.org/quick_start/). The tile provider receives network requests for the displayed region. Attribution is kept visible through MapLibre. Decorative highway shields with nullable numeric filters are excluded. The [global map](global-map.md) shares the provider and worker settings.

## Geocoder

Set GEOAPIFY_API_KEY in .env.local or the production secret manager. Restart the app after changing settings. Never prefix the key with NEXT_PUBLIC_. GEOCODE_PER_MINUTE defaults to 20 per verified user and accepts 1–60. The same Upstash limiter also applies shared conservative burst and day budgets of 2 requests per second and 1,400 per day. Compare these with your [Geoapify plan](https://www.geoapify.com/pricing/), especially if the key is used elsewhere.

The same-origin POST /api/company/geocode accepts either a place query or coordinates. Search uses the documented [forward endpoint](https://apidocs.geoapify.com/docs/geocoding/forward-geocoding/) with text, limit=5 and format=json. Reverse lookup uses [reverse](https://apidocs.geoapify.com/docs/geocoding/reverse-geocoding/) with lat, lon, limit=1 and format=json. The server maps results[].formatted, lat and lon into address, latitude and longitude. Only these safe fields are returned. Do not log outbound query strings.

With no key in development, [Photon](https://github.com/komoot/photon#demo-server) is used for occasional testing only. Its [API](https://github.com/komoot/photon/blob/master/docs/api-v1.md) returns GeoJSON. The company and listing address picker budget is one request per two seconds and 30 per day across the local process. Explore place searches are outside this application budget and remain subject to provider limits. Do not use the demo service for bulk queries or production. Production without a key returns 503 for lookup while the map and coordinate entry remain available. No automatic provider failover sends data to another provider on an error.

Search is explicit via Search or Enter. Requests and reverse lookup after clicks, marker drags and coordinate edits are debounced for 450 ms. Superseded requests are canceled. The provider receives submitted search text or selected coordinates. The business address is saved separately and is not automatically overwritten. For sensitive sites, review provider privacy requirements before entering precise data. A failed lookup does not prevent manual selection.

## Coordinate conventions

- Client forms use {latitude, longitude} in decimal degrees with ranges −90…90 and −180…180 respectively.
- MapLibre uses [longitude, latitude]. PostGIS uses ST_SetSRID(ST_MakePoint(longitude, latitude),4326) cast to extensions.geography(POINT,4326).
- public.organizations.location is the single indexed headquarters point. Private reads return ST_X as longitude and ST_Y as latitude. Public reads round both to one decimal place before the response leaves PostgreSQL. Rounding reduces precision but does not guarantee anonymity.
- Material pickup points are independent and are outside this module.

For a manual check, select Pune, India, confirm the pin and compare it with approximately latitude 18.52 and longitude 73.86. Drag and confirm again, then save and reopen. Check that the public map uses the rounded point. The optional command `node --experimental-strip-types tests/live-geocoding.mjs` performs two real Photon demo requests for a public place. It is excluded from npm test.

