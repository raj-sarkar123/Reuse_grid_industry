# ReUseGrid interface inventory

21 page files include 18 distinct views, one alias and two redirects. Checklist tracks design coverage. Verification is recorded separately. No role selection or independent settings page exists.

- [x] Shared layout, brand, public and workspace navigation, drawer, notification badges, account controls, footer
- [x] / — India-centered interactive Earth, shipment demonstration, categories, featured and recent material samples, snapshot and workflow
- [x] /login, /signup, /forgot-password, /reset-password, /verify-email — validation, recovery, resend, success
- [x] /dashboard — overview, completion, statistics, quick actions, activity and inventory
- [x] /marketplace — cards, company filter, search, sort, inspection dialogs, desktop filters, mobile disclosure, pagination and no results
- [x] /materials/[id] — public, private preview and demo, gallery, specifications, contact and pickup
- [x] /explore and /map redirect — geographic search, collapsible filters, map-width presets, controls, legend, consent, layers, company and material previews, area list
- [x] /listings, /listings/new, /listings/create alias, /listings/[id]/edit — status, forms, image controls, pickup, deletion confirmation
- [x] /onboarding/company, /company redirect, /company/profile, /companies/[id] — profile, photo, visibility, location picker, public listings
- [x] /messages, /messages/[conversationId] — inbox, composer, inquiry modal, unread, thread context and connection states
- [x] Shared feedback, skeletons, unavailable material, error boundaries, focus and reduced motion

## Visual principles

Use the reference's full-bleed industrial hero, segmented floating controls, deliberate light/dark changes, fine technical lines and editorial type. Keep operational screens information-dense. Give navigation a consistent footprint so MapLibre and the inbox retain their viewport calculations. Tailwind defines semantic colors, radii, font, spacing, breakpoints, motion and elevation. Shared CSS defines component states and responsive arrangements.


## Browser verification

With the local development server on localhost port 3000 and Chrome installed, run each command from the repository root.

- `node tests/design-browser.mjs` exercises keyboard rotation, location links, the four shipment stages, waypoint clearance, the Mumbai pin and 25 km map width, the photo chooser, material quick view, scrolling header, reduced motion and overflow. It follows the first available public material and supplier links when present.
- `node tests/workspace-browser.mjs` renders the dashboard, profile, onboarding, listing forms and delete dialog with local fixtures. It checks 1366, 768, 390 and 320 px widths, draft validation and cancellation. The profile map is stubbed here.
- `node tests/map-browser.mjs` exercises MapLibre with generated listings, including clusters at five dataset sizes from 100 to 5,000.
- `node tests/messaging-browser.mjs` exercises inquiry retry, conversation history, mobile navigation, sending, typing pulses, reconnection and event deduplication using simulated responses.
- `npm test` includes public route checks, signed-out redirects, menu navigation and marketplace controls.

The checklist records the screens styled. Browser fixtures verify presentation and selected interactions. They do not confirm email delivery, live authenticated writes, storage uploads, or delivery between two real Supabase sessions.

## Visual assets and interaction model

The globe and the route use locally served, resized [NASA Earth Observatory Blue Marble topography and bathymetry imagery](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/) from January 2004. The sphere is projected from an equirectangular texture. Its initial camera faces 78° E, 21° N. Drag horizontally, use the arrow keys, or press Home to reset. City pins navigate to real Explore viewports and do not indicate live inventory.

The Mumbai–Bengaluru shipment is an illustrative steel transfer. The waypoints, progress, quantities and facility photos are for storytelling. There is no shipment service or live vehicle feed. The map width buttons zoom around the current center, using the Web Mercator scale at its latitude. They do not enforce a radius around a private location.
