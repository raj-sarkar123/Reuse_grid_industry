# Material pickup

Every new listing starts without coordinates. Enter the pickup city, state or region and country. Search by place or address and select a result, click the map or enter coordinates. Drag the marker to correct the pin and choose Confirm pickup location. Changing the marker or coordinates invalidates confirmation. Editing starts at the saved pickup point.

The geocoder label helps check the selection. Only the three locality fields and point persist. Verify the locality matches the pin. The exact pin stays private by default. See [public sharing choices](location-privacy.md).

The shared MapLibre picker uses the Module 03 map style, worker, provider limits and authenticated /api/company/geocode endpoint. Lookups are delayed by 450 ms and superseded requests are cancelled. Production uses GEOAPIFY_API_KEY. Without a key, development uses Photon for occasional tests only. Keep the existing attribution and provider budgets in [geolocation](geolocation.md). Manual coordinate entry also works if lookup fails.

Both Zod and Postgres check latitude from −90 to 90 and longitude from −180 to 180. MapLibre uses longitude first. The database constructs ST_MakePoint(longitude, latitude) with SRID 4326 and stores extensions.geography(Point,4326) in material_listings.pickup_location. The detail function returns ST_X as longitude and ST_Y as latitude. Owner writes never update organizations.location.

For verification record the company coordinates, select and drag a different pin, save, reopen the editor and compare both coordinate pairs. Repeat with manual entry and a failed geocode request.

