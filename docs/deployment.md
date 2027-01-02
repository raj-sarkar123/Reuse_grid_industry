# REVOLTA release checklist

Module 10 has no new SQL. Use a disposable staging project and separate Redis instance for verification. Do not connect a preview to production data. Deploy only after approval.

## 1. Prepare the repository

- Review git status, git diff --check, lockfile changes and the full staged diff. Track app, components, features, lib, styles, public assets, configs, package.json, package-lock.json, supabase, tests, docs, both blank environment templates and .github/workflows/checks.yml. Exclude .env.local, generated clients/builds, logs, screenshots, local Supabase state and keys. Check history with the repository secret scanner and rotate any exposed credentials before publishing.
- Use Node 22.x (tested 22.15.0). Run npm ci, npm run typecheck and npm run build. Run npm test with a separate npm run dev on localhost:3000. See [audit](module-10.md) for additional suites. No lint command is defined.
- Use main as the proposed protected production branch. Require the verify job and review before merging. Actions checks use no hosted credentials and never deploy. Review GitHub and Vercel automatic deployment settings before connecting any repo. Use isolated preview URLs for approved PRs, then approve promotion separately.

## 2. Confirm Supabase

1. Back up database and objects independently and rehearse restoring to staging. Compare migration history and SQL Editor records against supabase/migrations. A manual SQL Editor run may lack a CLI history row.
2. If already through 0013, skip all writes. On a new project open SQL Editor → New query, paste one complete migration at a time from 0001 through 0013 in numerical order and run each once. 0001 sets up PostGIS, 0004 and 0006 handle storage. On partial installations apply only confirmed missing files in order. Stop on any error. Never combine that sequence with schema.sql and storage.sql. Skip optional demo seed and cleanup scripts on production.
3. Run these read-only checks in SQL Editor. Compare the results to the migration files. Confirm PostGIS, RLS on application tables, scoped policies, a private material-images bucket with constrained size and types, and publication membership matching 0013. A table with RLS and no policies can intentionally deny client access. SQL Editor operates with elevated rights, so separately test ordinary sessions.

```sql
select extname, extversion from pg_extension where extname='postgis';
select relname, relrowsecurity from pg_class
where relnamespace='public'::regnamespace and relkind in ('r','p') order by 1;
select schemaname,tablename,policyname,roles,cmd,qual,with_check
from pg_policies where schemaname in ('public','storage') order by 1,2,3;
select id,public,file_size_limit,allowed_mime_types from storage.buckets
where id='material-images';
select schemaname,tablename from pg_publication_tables
where pubname='supabase_realtime';
select count(*) as organizations from public.organizations;
select status,count(*) from public.material_listings group by status;
```

4. Compare [Realtime configuration](realtime-configuration.md) and Database → Publications. Confirm each organization receives only permitted changes. Verify read scope using two members, a different company and a signed-out session, including logo, draft and available image visibility.
5. In Authentication → URL Configuration set Site URL to the final HTTPS origin. Allow the exact origin plus /auth/callback and /auth/callback?flow=recovery. Configure corresponding staging and local entries only on their respective projects. Enable email confirmation and check the template preserves the requested redirect. Configure and verify sender domain and SMTP for external recipients. Default delivery is restricted. [SMTP guide](https://supabase.com/docs/guides/auth/auth-smtp) · [Auth limits](https://supabase.com/docs/guides/auth/rate-limits)

## 3. Configure Vercel and Upstash

After approval, import the GitHub repository with the Next.js preset, root ./, Node 22.x, npm ci, npm run build and the framework default output. Set environment values before building. Assign production and preview independently. Redeploy after changing public values or origins because metadata routes are generated at build time.

| Variables | Configuration |
| --- | --- |
| NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | HTTPS project URL and public publishable key from Connect. Never use a service key. |
| AUTH_SITE_URL | Exact HTTPS origin without trailing slash or path. Use http://localhost:3000 only for development. |
| AUTH_SECRET | Server-only high entropy random secret of at least 32 characters, unique per environment. |
| UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN | Server-only HTTPS REST endpoint and read/write token from a dedicated Upstash Redis database. |
| AUTH_TRUSTED_IP_HEADER | Set only to an ingress-overwritten single client IP header. Verify x-vercel-forwarded-for on the actual ingress before enabling. Never trust an arbitrary client header. [Ingress reference](https://vercel.com/docs/headers/request-headers) |
| GEOAPIFY_API_KEY, GEOCODE_PER_MINUTE | Private provider key for production search and default 20 requests per minute. |
| NEXT_PUBLIC_MAP_STYLE_URL, NEXT_PUBLIC_MAP_TILE_ORIGINS, NEXT_PUBLIC_MAP_ATTRIBUTION | Default OpenFreeMap Positron, optional space-separated HTTPS origins for additional resources and provider attribution. No secrets. |
| MAP_MAX_RESULTS | Default 250 viewport results. |
| INQUIRY_PER_MINUTE, MESSAGE_PER_MINUTE, INBOX_PER_MINUTE | Defaults 5, 20, 30. |
| MESSAGE_HISTORY_PER_MINUTE, MESSAGE_READ_PER_MINUTE, MESSAGE_STREAM_PER_MINUTE, MESSAGE_TYPING_PER_MINUTE | Defaults 90, 90, 30, 30. |

Verify Redis connectivity via its console PING, then confirm command counters move during a limited staging action across two app instances. Check IP and account limits, Retry-After, reset and fail-closed behavior on staging. Five resend slots and a 120-second application cooldown cannot override provider limits. Monitor command consumption against the [Upstash allowance](https://upstash.com/docs/redis/overall/billing).

Confirm Fluid Compute and a 300-second function duration are available. Check the live stream reconnects after four minutes, catches up without duplicates and releases channels on exit. Check object transfer through the 4.5 MB function payload limit in both directions. [Function limits](https://vercel.com/docs/functions/limitations) · [Duration](https://vercel.com/docs/functions/configuring-functions/duration)

## 4. Acceptance and recovery

- Verify the domain, TLS, canonical, sitemap, home, navigation, login redirects, signup verification, resend, reset, sign-out and expired sessions. Check mobile and desktop. Use test inboxes only.
- Save company details, logo and confirmed headquarters. Create, edit, reserve, sell and remove a disposable listing. Verify image access, dashboard counts and activity. Search as a second company and verify seller exclusion, filters, map clusters, geocoding and pickup details.
- Send an inquiry, reply from another session, check read state, typing, history and reconnect. Verify a third organization cannot access it. Watch Supabase Auth, Storage, Postgres and Realtime usage plus Vercel function errors, latency, disconnects and Redis quotas. Never log cookies, bodies or credentials.
- On failure pause promotion. For redirect loops check exact origins, cookies and callback settings. For missing data check project selection, migrations and RLS. For 413 check request bytes. For 429 check both provider and Redis windows. For 503 check secrets, IP forwarding and dependency availability. For stale streams inspect publication, timeout and connection limits.
- Roll back to the last verified compatible Vercel deployment, restore environment values from the secret manager and rebuild if needed. Code rollback does not restore data. Reconcile partial migrations against backups in staging, then apply a reviewed forward correction or restore a verified snapshot under a separate recovery approval. Recheck uploads, auth, inbox and data integrity before resuming traffic.
