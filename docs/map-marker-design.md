# MapLibre pickup pins

[Layer implementation](../features/map/layers.ts) generates three material sprites and two company sprites. A separate unclustered headquarters source uses a teal building pin rendered at four times resolution with a soft shadow. Where a pickup shares the coordinate, a second pin shape leans right while keeping the tip anchored. Clicks are resolved in a single handler.

For material pins, The 48 × 60 view box places the tip at (24, 60). Each image is decoded at triple resolution, registered once per map and bottom-anchored to the GeoJSON point. The even-odd cutout exposes the map underneath. Normal pins are dark green with white edges. The chosen source uses a larger bright green pin with a mint highlight. During selection, the chosen source owns the pin tip. Other results sharing those rounded coordinates remain accessible via the count and area-list action in its preview. Clearing selection restores them to the clustered source.

Clusters use a separate teardrop with a light inset. The count symbol uses the configured style’s Noto Sans Regular glyphs with a vertical offset of 37 pixels to align it with the inset. A custom provider without glyphs will lack the count and quantity labels. OpenFreeMap and the existing background palette are unchanged.

The GeoJSON source still clusters within 46 pixels through zoom 14. Click to expand. At higher zoom coincident rounded pins open the area list. Counts describe only loaded results, with the existing viewport limit indicated by a plus sign. No DOM marker is created per listing. The personal location indicator remains separate.

With the app running, run `node tests/map-browser.mjs` using installed Chrome. The test routes viewport reads to in-memory PostGIS, uses actual MapLibre tiles and checks expansion, selection, direct links, filters, history, geolocation and small viewports. The scale checks render 100, 500, 1,000, 2,000 and 5,000 available records through the capped viewport and verify cluster-colored pixels. Screenshots are written to test-results.
