# Pickup location privacy

Module 06 supersedes earlier public pickup behavior. The organization headquarters is separate from material pickup. The public company profile retains its existing approximate headquarters policy. Material pins never use headquarters. Explore shows a separate company pin only after explicit consent, independent of contact sharing. The publication trigger rounds each coordinate to one decimal degree before spatial filtering. Turning sharing off removes the public row immediately. Already downloaded results may remain on screen until refreshed.

Owners confirm the physical pickup in material_listings.pickup_location. Only the owner workflow needs its operational precision. The listing has two additional fields. map_visibility records the publication choice and public_pickup_location is a stored point generated from that choice and the confirmed pickup.

| Choice | Public detail | Discovery |
| --- | --- | --- |
| Hidden or missing choice | Locality only | Excluded |
| Approximate | Rounded to one decimal degree per axis | Same rounded point |
| Exact | Confirmed coordinates | Same exact point |

All existing listings default to hidden. Choosing a new pickup resets the form choice to hidden. The save transaction updates visibility with the listing. A later status change to available retains the previously saved choice. Approximation is deterministic coarsening. It can coincide with the actual point and does not guarantee anonymity or road access. Use hidden for sensitive sites. City, region and country remain public. Do not include private directions in public descriptions, specifications or photos.

The legacy listing_detail function removes both raw geography columns and supplies operational coordinates only to an active member. The anonymous product path uses the public projection. Map requests filter on the generated public point, even for tiny bounding boxes, so probing cannot recover a hidden point. Discovery uses the same company exclusion as marketplace search.

No server-side location history or shared coordinate cache is added. The API logs counts, operation names and timing without request bodies. Network infrastructure can see viewport boundaries. Third-party tiles reveal the viewed area, and an explicit place search sends the entered text to the selected provider. The map uses a single browser location request after confirmation. It never watches the device. Previously disclosed locations may remain in outside copies.

