# Stitch reference inventory

The original files live in `reference_ui/`. [Asset manifest](stitch-assets.json) records filenames, checksums, image URLs and original line numbers. The folder contained nine standalone HTML exports and no separate asset directories, CSS, JavaScript or font files.

| Original HTML | App Router path | Sections | Shared UI and assets |
| --- | --- | --- | --- |
| reusegrid_landing_page.html | / | Hero, global preview, statistics, eight categories, featured and recent materials, how it works, footer | Public navigation, MaterialCard, Footer, SVG, all six materials |
| reusegrid_discover_industrial_materials.html | /marketplace | Search, sort, filters, grid, hidden empty state, pagination | Public navigation, MaterialCard, six materials |
| reusegrid_global_material_map.html | /map | Vector canvas, six pins, search, filters, listing panel, hidden empty state, zoom controls | Map navigation, SVG, steel |
| reusegrid_material_detail.html | /materials/[id] | Breadcrumb, gallery, specifications, contact actions, supplier HQ and pickup location | Workspace navigation, company logo, steel, glass, rubber, wood, SVG |
| reusegrid_company_dashboard.html | /dashboard | Profile progress, four KPIs, recent listings, activity, quick links | Workspace navigation, company logo, metal thumbnails |
| reusegrid_company_profile_location.html | /company/profile | Public summary, identity, contacts, headquarters search, map and coordinates | Workspace navigation, company logo, HQ SVG |
| reusegrid_list_your_industrial_material.html | /listings/new | Basic information, photos, specifications, pricing, availability, pickup and actions | Workspace navigation, company logo, pickup SVG |
| reusegrid_edit_material_listing.html | /listings/[id]/edit | Prefilled fields, price, status, pickup, archive and save | Workspace navigation, company logo, pickup SVG |
| reusegrid_login.html | /login | Email, password, remember me, recovery and registration links | Brand, Account, compact footer |
| No registration export | /signup | Registration variant derived from login with a link back | Brand, Account, compact footer |

## Fidelity and limitations

- The inline Tailwind theme is in `tailwind.config.js`. Primary green #176B4D, navy #172B35, surface #F7F9F7, named gutters, typography and radii follow Stitch. Inter 400–700 and Spline Sans Mono 500 are local Fontsource imports. Lucide React and compiled Tailwind with the forms plugin replace CDN scripts.
- Restored the intended viewport minimum height from Stitch metadata and defined the missing 22rem width for the map panel. At smaller widths a disclosure menu replaces hidden navigation. The map preview and filters stack on narrow screens.
- The green brand SVG is reused for the site icon. The original embedded company PNG is optimized as `public/stitch/company.webp` and also covers the unavailable current-logo URL.
- Six Google-hosted sources redirected to HTML sign-in pages. The relative `../../images/wood_timber_pallets.jpg` file was absent. Six generated DEMO photos in `public/demo/` stand in for steel, rubber, glass, wood, polymer and canvas. Replace these WebP files with authorized originals when available. The exports reused unrelated photos for several secondary gallery and dashboard slots. Gallery thumbnails indicate sample materials and the dashboard uses the steel sample for metal lots.
- Only the supplied detail and edit design is represented. All material links lead to the same DEMO example, with `demo` the only generated ID. Companies points to the profile and My Listings to the edit example, following the exports. No separate directory, listings index, recovery or registration export was supplied.
- Stitch scripts, inline handlers and simulated redirects were removed. Search, filtering, pagination, upload, business writes and map operations remain presentation only. Module 02 connects account forms to server routes. The map illustrations are React SVG and HTML overlays. MapLibre belongs to Module 06.



## Module 02

The login export also informs /forgot-password, /reset-password and /verify-email. All five account screens use the Account shell, AuthForm and Brand. No additional HTML designs were available. Protected workspace routes now require a verified session. The navigation variant reflects session cookie presence and includes logout. The company and listing previews still show fictional data.

## Module 03

The profile and headquarters export now powers the verified onboarding form, owner editor and public summary. MapLibre replaces the headquarters SVG. The public profile rounds headquarters coordinates and omits private fields. The dashboard export uses live company data above clearly labeled sample listing sections. No additional Stitch exports were available.

## Module 04

The create and edit exports now share a multi-section form at /listings/new, /listings/create and /listings/[id]/edit. The existing detail reference informs /materials/[id]. My Listings links to /listings, which uses the Stitch card styling and project design tokens. The /materials/demo and /listings/demo/edit previews retain sample data.
