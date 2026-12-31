# Company dashboard

## Deployment

With Module 06 installed, open the correct Supabase project, choose SQL Editor → New query, paste [0010_dashboard_activity.sql](../supabase/migrations/0010_dashboard_activity.sql) in full and run once. It creates a table, indexes, policies, triggers and two read functions in a transaction. It leaves existing business records untouched. For an empty project, run [schema.sql](../supabase/schema.sql) followed by [storage.sql](../supabase/storage.sql) instead. See [environment setup](environment-setup.md) for earlier upgrades. No application startup migration or seed is required.

## Reads

The /dashboard Server Component validates the query and loads the verified owner’s workspace. Next it runs two requests concurrently through the session client. Each response is validated separately so an unavailable timeline does not hide the inventory. Missing functions produce a setup message. The existing profile and quick actions stay accessible.

- dashboard_summary() computes six counts in one filtered PostgreSQL aggregate. Total equals available + reserved + sold + draft + archived. Version zero is an unfinished upload and is excluded. Committed demo rows count only for their own organization.
- The same statement reads up to six newest listings by creation time and ID. It joins category and position-zero photo references using existing inventory and image indexes. The browser loads thumbnails lazily. Exact counts require scanning the company’s committed rows. The dashboard never transfers the entire inventory.
- dashboard_activity() fetches five events plus one lookahead row. See [event details](activity-logging.md). Each read has its own statement snapshot. Concurrent writes can appear between the two reads.
- Availability uses the existing Module 04 mutation with an expected version. Published product links open a direct marketplace detail. For an explicit map slug missing from authenticated discovery, the map tries the existing public map function with a one-item cap. Only an available, publicly mapped listing can appear as a separate preview. Normal search and viewport results still exclude the owner.

## Completion

Each of name, industry, street address, city, state, country, headquarters coordinate pair, business email, phone, website, description and logo earns one point. The displayed percentage is the rounded score divided by 12 times 100. Blank text earns no point. Both coordinates must be finite and zero is valid. Missing optional details do not block publishing.

## Verification

Start the local app with npm run dev and run npm test in a second terminal. The in-memory PostGIS suite uses disposable users and storage fixtures. It checks status changes, staging, totals, primary image, six-row limit, history, paging, organization boundaries and session revocation. Run npm run typecheck and npm run build separately.

After manual installation, use two verified test companies in separate browser profiles. Check the empty dashboard and profile completion. Publish a listing with a photo and approximate pin. Compare every card with My Listings, follow its product and map links, then reserve, sell, archive and delete it. Check older activity after six changes, including the retained title. Review the second company after every step and try adding an organization_id query parameter. Confirm it is rejected. Test on mobile and desktop, including slow loading and a disconnected network.
