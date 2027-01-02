# REVOLTA

Surplus from one factory can be useful feedstock for another, but availability, pickup locations and supplier contacts are often scattered. REVOLTA brings them into one industrial marketplace for companies to publish surplus materials, discover pickups on a global map and negotiate reuse through material-specific conversations. ReUseGrid remains in historical names and internal identifiers.

[Engineering audit](docs/module-10.md) · [Deployment, environment and rollback checklist](docs/deployment.md)

The Next.js application serves React pages and route handlers. Feature modules share authentication, validation and storage services. Supabase PostgreSQL enforces organization access with RLS and transactional functions. PostGIS handles bounded viewport searches. Private object storage holds images. PostgreSQL stores conversation history and organization read state. Supabase Realtime changes reach authorized clients through a server-sent event stream with reconnect and catch-up. Upstash provides distributed request limits.


Next.js 16 App Router, React, TypeScript, Tailwind CSS and Supabase Auth. Authentication uses React Hook Form and Zod, server-managed SSR cookies and optional local development limits. Production auth requires Upstash and trusted ingress configuration.

## Start

Use Node 22.15+ and npm. Run from the repository root.

```powershell
npm ci
npm run dev
```

Open [REVOLTA](http://localhost:3000), [login](http://localhost:3000/login) or [registration](http://localhost:3000/signup). Public pages and validation work without credentials. Unconfigured auth submissions return a controlled error and protected routes redirect to login. Company profiles and headquarters use Supabase and MapLibre. The [marketplace](http://localhost:3000/marketplace) uses available Supabase listings. Open [Explore](http://localhost:3000/explore) for interactive pickup discovery.

## Module 09 · Material inquiries and messaging

After 0012, run [0013_company_messaging.sql](supabase/migrations/0013_company_messaging.sql) once in Supabase SQL Editor. Verify both [Realtime publication entries](docs/realtime-configuration.md) before testing between two verified companies. Open an available real material, choose **Contact Seller**, then continue in [Messages](http://localhost:3000/messages). Demo companies have no inbox recipients.

Read the [workflow and tests](docs/messaging-architecture.md), [schema and migration](docs/messaging-database.md), [security and rate limits](docs/messaging-security.md) and [Realtime setup and Free plan limits](docs/realtime-configuration.md).

## Explore and demo inventory

For company pins on an existing Module 08 database, apply [0012_explore_headquarters.sql](supabase/migrations/0012_explore_headquarters.sql) once. Under Company Profile, enable **Show our approximate headquarters on the public Explore map** and save. To publish the synthetic companies, optionally run [demo-headquarters.sql](supabase/demo-headquarters.sql) after seeding. See [Explore](docs/global-map.md).

On an existing Module 07 database run [0011_demo_inventory.sql](supabase/migrations/0011_demo_inventory.sql) manually once. For optional synthetic inventory, follow [demo installation and removal](docs/demo-data.md), upload the 16 WebP assets under material-images/demo/v1 and run [seed.sql](supabase/seed.sql) manually. No demo accounts are required.

The optional seed includes 1,882 fictional listings across 40 countries, 40 companies and ten categories. It does not describe real material availability. See [country and category totals](docs/global-distribution.md), [map pins](docs/map-marker-design.md), [empty states](docs/empty-states.md) and [integrity and performance](docs/data-integrity.md).

## Module 07 setup

For an existing Module 06 database, run [0010_dashboard_activity.sql](supabase/migrations/0010_dashboard_activity.sql) once in Supabase SQL Editor after 0009. Existing inventory counts immediately. History starts when the triggers are installed. No new environment variables are needed.

Open [Company Dashboard](http://localhost:3000/dashboard) with a verified company account. See [dashboard architecture and testing](docs/dashboard-architecture.md), [activity logging](docs/activity-logging.md) and [dashboard security](docs/dashboard-security.md).

## Module 06 setup

After migration 0008, run [0009_map_discovery.sql](supabase/migrations/0009_map_discovery.sql) once manually. This migration changes public coordinate visibility. Existing listings start without a public map pin. Choose approximate or exact sharing when editing a listing. Sign out or use a second organization to see an available listing on the map.

Read [global map setup](docs/global-map.md), [spatial queries](docs/geospatial-architecture.md), [map providers](docs/map-provider-configuration.md) and [pickup privacy](docs/location-privacy.md).

## Marketplace setup

If 0007 is installed, first run [0008_marketplace_exclude_own.sql](supabase/migrations/0008_marketplace_exclude_own.sql) in Supabase SQL Editor. Module 04 projects must first run [0007_marketplace.sql](supabase/migrations/0007_marketplace.sql). Signed-in companies see other suppliers in the marketplace and manage their own records in My Listings. Projects on earlier modules should first apply the missing migrations in numerical order.

See [marketplace](docs/marketplace.md) for filters, product pages and verification, [search architecture](docs/search-architecture.md) for full-text indexes, limits and caching, and [SEO](docs/seo.md) for public URLs and metadata.

## Material listings

Open [My Listings](http://localhost:3000/listings) as a verified company owner to save drafts, publish, update availability and manage photos. Each listing requires a separately confirmed pickup pin. Coordinates stay private unless the owner opts into sharing.

Read [material listings](docs/material-listings.md), [image storage and cleanup](docs/storage-management.md) and [pickup locations](docs/listing-geolocation.md) for deployment, quotas, permissions, recovery and tests.

## Company setup

Verified users without a company go to /onboarding/company. Owners edit at /company/profile and share /companies/[id]. Read the [company guide](docs/company-management.md) for the transaction, RLS, logo storage and tests. See [geolocation](docs/geolocation.md) for MapLibre, OpenFreeMap and server-side provider settings. Set GEOAPIFY_API_KEY for production searches. Development without a key uses Photon for occasional lookups only.

## Configure authentication

Follow [environment and database setup](docs/environment-setup.md) before using a real account. Copy `.env.local.example` to `.env.local` and provide the project URL, publishable key, site origin, server secret and production rate-limit settings. Keep private credentials outside version control.

In Supabase SQL Editor, choose one installation path. No SQL runs at application startup.

- Existing Module 03 database — run [0005](supabase/migrations/0005_material_listings.sql), [0006](supabase/migrations/0006_listing_storage.sql), [0007](supabase/migrations/0007_marketplace.sql), [0008](supabase/migrations/0008_marketplace_exclude_own.sql), [0009](supabase/migrations/0009_map_discovery.sql), [0010](supabase/migrations/0010_dashboard_activity.sql), [0011](supabase/migrations/0011_demo_inventory.sql), [0012](supabase/migrations/0012_explore_headquarters.sql), then [0013](supabase/migrations/0013_company_messaging.sql).
- Existing Module 02 database — apply [0003](supabase/migrations/0003_organizations.sql) and [0004](supabase/migrations/0004_company_logos.sql) before 0005 through 0013.
- Fresh project — run [schema.sql](supabase/schema.sql), then [storage.sql](supabase/storage.sql).
- Older installation — apply only missing migrations in numerical order. Seeding is optional.

## Verification

In a second terminal with Chrome installed, run

```powershell
npm run typecheck
npm test
npm run build
```

The default test origin is http://localhost:3000. Set TEST_ORIGIN to the exact origin used by the dev server. Set TEST_BROWSER=msedge for Edge. Browser screenshots go to test-results/. See [authentication and live test instructions](docs/authentication.md) for the unconfigured server checks and optional two-account tests. Use npm start after a build with the dev server stopped.

## Limits and verification

Demo records do not receive messages. Real delivery depends on SMTP, project quotas and authenticated Realtime subscriptions. Browser photo batches over 4 MB are resized before transfer, so retain original files separately. Map results are viewport-limited. Local integration tests use isolated PostgreSQL fixtures and cannot establish the configuration of a hosted project. See the [release gates](docs/deployment.md) before connecting a production domain.

## Project map

- app/ contains thin pages, the callback and JSON route handlers. proxy.ts handles session refresh, navigation redirects and CSP.
- features/account/ contains the reusable Stitch account shell, form and shared validation. Existing preview features remain separate.
- lib/auth/, lib/supabase/ and lib/security/ contain user guards, provider operations, recovery proof, session factories, redirects and rate limits.
- components/, hooks/, types/, styles/ and public/ contain shared interface code, styles and assets.
- supabase/ contains the baseline, migration history and SQL documentation.
- tests/ contains validation, browser, security and optional live tests.
- [Security architecture](docs/security.md) and [Stitch mapping](docs/stitch-reference-mapping.md) document the boundaries and original reference_ui/ exports.

