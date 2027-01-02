# REVOLTA · Module 10 engineering report

**NOT READY — BLOCKING ISSUES REMAIN.** Local checks cover the application and isolated database. The hosted permissions, delivery path, ingress and production quotas still need acceptance evidence. No deployment, commit, push, hosted migration or remote data cleanup was performed.

## Findings and disposition

| Priority | Finding | Action and remaining exposure |
| --- | --- | --- |
| Critical | No confirmed critical defect in the checks run | This is not an assurance about a hosted environment. |
| High | A previously accepted multipart request could exceed the Vercel function ingress limit before application validation | Reduced the listing endpoint ceiling from 41 MiB to 4,400,000 bytes. Browser code fits new listing photos and logos to a 4,000,000-byte budget, preserving order and leaving small batches unchanged. Server signature, pixel limits, Sharp re-encoding and ownership checks remain authoritative. Retest with real storage in staging. |
| High | Release depends on unverified organization isolation, production email, distributed limits and Realtime delivery | Block promotion until the [staging checklist](deployment.md) passes. No hosted project state inferred from fixtures. |
| Medium | Long-lived message streams could outlive a function instance | Declared 300 seconds, close by 240 seconds or session expiry. Retained abort cleanup, heartbeat, reconnect and persisted-history catch-up. Confirm a timed rollover on the target runtime. |
| Medium | Dependency stalls could leave operations pending | Bound Redis transport to 3.5 seconds and messaging requests to 30 seconds with caller cancellation. Check real slow networks and Redis outages. |
| Medium | Discovery endpoints and queries need production traffic measurements | Kept existing bounded map behavior without reintroducing a viewport request limit. Check ingress abuse controls and query plans with production-like data. Direct Supabase requests are outside Next.js rate limits. Database authorization and chat write limits remain essential. |
| Low | Missing public crawl metadata, unnecessary session work on public images and limited auth diagnostics | Added public-only sitemap, robots, fallback metadata and home share data. Excluded industry and brand assets from session proxy work. Auth failures log a generated correlation ID, status and internal code. |
| Low | Environment examples, generated-file exclusions and release checks were incomplete | Updated templates, ignores, CI and documentation. No new runtime package. |

## Scope and security evidence

The feature-based Next.js application remains intact. Reviewed the page, handler, component and service structure, environment reads, migration sequence, storage, public assets, tests and deployment configuration. The account flow uses server-managed cookies, origin checks and protected redirects. Navigation guards are separate from server identity and membership checks. The company and listing workflows use organization-scoped functions, version checks and scoped object paths. Public marketplace results exclude own inventory. Map and dashboard queries are bounded. Private inbox data stays out of public caches and the sitemap. Realtime notifications supplement stored history. Existing RLS and auth rules were retained.

Isolated tests exercised organization separation, listing lifecycle and conflicts, map visibility, dashboard pagination, storage policy logic, conversation membership and unread state. Browser fixtures cover interactions, not real SMTP, hosted bucket access or two authenticated Supabase sessions. No service credentials added. A targeted tracked-file and history review found no confirmed live secret. This was not an exhaustive credential audit. No package upgrades or changes to GitHub language classification. No CI secrets, database deployment or auto-promotion in the new workflow.

**Database** — no additional migration required. No changes to Supabase SQL, RLS, publications, buckets or indexes. The configuration test compares the schema snapshot to the ordered non-storage migrations. Use the [migration and verification steps](deployment.md#2-confirm-supabase) for 0001–0013. Keep demo import and cleanup separate. Only the isolated test database was seeded and cleaned.

## Measurements

- Clean local production startup and read-only smoke on port 3047 with AUTH_SITE_URL=https://localhost:3047 at build and runtime. Home, login, signup, sitemap, robots and brand image returned 200. Dashboard, company profile and messages returned 307 to login. Verified noindex on login. The local test used HTTP transport and no authenticated writes.
- Chrome landing page, single samples at 390 × 800 and 1366 × 800. Observed largest contentful paint at 1,852 and 1,020 ms, summed layout shifts 0.00162 and 0.00020, about 1.97 MB of resource transfers per load, zero horizontal overflow and no uncaught page errors. These are local samples, not field Core Web Vitals or a measured speedup. This smoke preceded the final auth log-only change. The build was repeated afterward.
- In-memory PostgreSQL/PostGIS at 5,000 listings, one run in milliseconds. Page two 32.6, steel search 41.7, country filter 19.3, global viewport 53.7, regional viewport 28.6, dashboard summary 14.2, activity 27.6. Steel search at 2,000 took 886 ms. Timing variance warrants staging measurements and query-plan review before changing indexes. These numbers exclude network transit.
- Map browser exercised 100, 500, 1,000, 2,000 and 5,000 points including rendered cluster pixels. Messaging fixture switched cached conversations without extra history or inbox requests. No hosted concurrency, message latency, cold starts, percentile or before/after latency claim.
- The browser upload test decoded all eight outputs from an oversized PNG batch within the new budget. Large images may lose detail and require browser bitmap/canvas support. Keep original images. [Vercel limits](https://vercel.com/docs/functions/limitations) · [Duration](https://vercel.com/docs/functions/configuring-functions/duration)

## Test record

- npm ci --prefer-offline --no-audit --fetch-retries=1 with copied lockfiles in an isolated directory succeeded. npm ls --depth=0 succeeded. npm audit returned zero reported vulnerabilities at the time of the check. No lint script is configured. npm run typecheck, npm run build (twice), npm run start and git diff --check succeeded.
- Baseline npm test reported 101 passed, zero failed, one skipped. A concurrent intermediate run reported 98 passed, three failures including a parent suite, one skipped. The actual symptoms were a signup navigation timeout and a 390px signup hydration warning. A separate design run timed out loading Marketplace. Auth and design reruns passed with unchanged timeouts. Monitor for recurrence.
- Final standalone npm test completed in 111.3 seconds with 102 tests, 101 passed, zero failed, zero cancelled and one skipped. The 390px signup check passed. No timeout or hydration warning was suppressed.
- TEST_UNCONFIGURED=1 with TEST_ORIGIN=http://127.0.0.1:3048 and node --experimental-strip-types --test --test-name-pattern=unconfigured tests/auth.test.mjs passed in a separate, credential-free clean installation. Verified 503 and 429 with Retry-After. This is the gated test from the main run.
- The five test files selected by .github/workflows/checks.yml passed locally (14 tests, overlapping the main suite). GitHub-hosted execution remains unverified.
- Standalone checks via node tests/<name>.mjs passed for messaging-db, demo-db, map-browser (26 checks), messaging-browser, workspace-browser, navigation-browser, design-browser on retry, reveal-browser, action-browser, signup-browser, resend-browser, upload-browser and production-smoke. Use installed Chrome and a local development server for browser checks, except the production smoke which needs the production build above. The first upload test launch lacked bundled Chromium and was corrected to use installed Chrome. The dashboard helper requires Node type stripping and executes through organizations.test.mjs. Helper imports are not counted as tests.
- Local route checks cover 320, 390, 768 and 1440 pixels. Signed-out protected routes test redirects. Workspace fixtures separately cover company setup/profile, dashboard and listing controls. Live Auth, provider geocoding, real multi-company messaging, Redis and hosted storage acceptance remain outside these results.

## Change inventory

- Created lib/upload-budget.ts, lib/public-origin.ts, app/robots.ts, app/sitemap.ts, tests/upload-browser.mjs, tests/production-smoke.mjs, .github/workflows/checks.yml, docs/deployment.md and docs/module-10.md.
- Modified app/api/listings/route.ts, features/company/CompanyProfile.tsx, features/listings/NewListing.tsx, app/api/messages/live/route.ts, features/messaging/client.ts, lib/security/rate-limit.ts, lib/auth/operations.ts, app/layout.tsx, app/page.tsx, proxy.ts, .env.example, .env.local.example, .gitignore, README.md and docs/revolta.md. No tracked files removed.

## Release gates

Use [deployment and rollback](deployment.md) to verify identity, email, storage, PostGIS, publication, upload sizes, real-time reconnects and trusted-IP throttling in an approved staging environment. Check log correlation without PII. Monitor Redis command consumption, Supabase peak connections, database capacity and egress, and Vercel function usage. Free allowances are finite and provider email quotas are independent of the app cooldown. [Realtime pricing](https://supabase.com/docs/guides/realtime/pricing) · [Redis billing](https://upstash.com/docs/redis/overall/billing) · [Auth limits](https://supabase.com/docs/guides/auth/rate-limits)

No change to a paid plan is assumed. Confirm plan eligibility for the intended business use and obtain separate approval before release.
