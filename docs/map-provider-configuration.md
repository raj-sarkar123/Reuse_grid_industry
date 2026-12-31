# Map configuration

The default is the OpenFreeMap Positron vector style. MapLibre uses its local version-matched worker from /api/map-worker and keeps source attribution visible. The same settings apply to the headquarters picker, pickup picker, product preview and discovery map. See the [OpenFreeMap guide](https://openfreemap.org/quick_start/) and [MapLibre cluster example](https://maplibre.org/maplibre-gl-js/docs/examples/create-and-style-clusters/).

| Setting | Purpose |
| --- | --- |
| NEXT_PUBLIC_MAP_STYLE_URL | HTTPS MapLibre style JSON URL. Defaults to https://tiles.openfreemap.org/styles/positron. |
| NEXT_PUBLIC_MAP_TILE_ORIGINS | Optional space-separated HTTPS origins needed for tiles, glyphs and sprites in addition to the style host. Included in the application CSP. |
| NEXT_PUBLIC_MAP_ATTRIBUTION | Optional plain text attribution in addition to source credits. |
| MAP_MAX_RESULTS | Server-only maximum markers returned, default 250 and bounded to 1–500. |
| GEOAPIFY_API_KEY | Existing server-only forward and reverse geocoding credential. |
| AUTH_TRUSTED_IP_HEADER | Trusted ingress IP header for production throttling. |

Rebuild after changing public variables. Use only trusted styles and browser-safe values. Keep the source attribution required by the provider, including OpenStreetMap and any derived data credits. Verify CORS, fonts including Noto Sans Regular, provider terms, rate limits, capacity, uptime and attribution before deploying a custom style. Public map infrastructure carries no project-specific availability guarantee. For sustained demand select a provider with suitable capacity or host compatible vector tiles. Do not point the application at unrestricted public raster endpoints.

Place search sends submitted text only, through the existing server geocoder. Development without a key uses Photon for occasional testing. Production requires Geoapify for search. See [geocoding budgets](geolocation.md). A provider failure leaves manual navigation or List view available. Geolocation normally requires a secure browser context such as HTTPS or localhost. Browser or device denial leaves manual controls intact.

