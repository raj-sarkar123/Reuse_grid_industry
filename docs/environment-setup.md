# Environment and provider setup

Use a fresh **development** Supabase project. The app never runs migrations at startup. The SQL files apply to Supabase projects with auth.users and auth.sessions available.

## 1. Prepare the database

Open SQL Editor. Run each file separately and check for errors before continuing.

- Fresh project — run `supabase/schema.sql` once (0001–0003, 0005, 0007, 0008, 0009, 0010, 0011, 0012 and 0013) followed by `supabase/storage.sql` (0004 and 0006).
- Existing project — apply only outstanding migrations in order. For Module 02 run `supabase/migrations/0003_organizations.sql` then `supabase/migrations/0004_company_logos.sql`. Next apply [0005](../supabase/migrations/0005_material_listings.sql) then [0006](../supabase/migrations/0006_listing_storage.sql). For Module 05 apply [0007](../supabase/migrations/0007_marketplace.sql) then [0008](../supabase/migrations/0008_marketplace_exclude_own.sql). For Module 06 apply [0009](../supabase/migrations/0009_map_discovery.sql). For Module 07 run [0010](../supabase/migrations/0010_dashboard_activity.sql) once. For Module 08 run [0011](../supabase/migrations/0011_demo_inventory.sql) once and optionally [install demo inventory](demo-data.md). See [marketplace setup](marketplace.md), [company management](company-management.md) and [material listings](material-listings.md).
- After 0011 apply [0012](../supabase/migrations/0012_explore_headquarters.sql) once for Explore consent and company discovery. Optional [demo headquarters](../supabase/demo-headquarters.sql) requires the synthetic inventory.
- After 0012 run [0013](../supabase/migrations/0013_company_messaging.sql) once and [check Realtime](realtime-configuration.md).

Migration 0002 is transactional. It deliberately stops on an existing table or conflicting objects. It creates no organizations, never replaces existing records and does not backfill earlier Auth users. Review any existing users, triggers or profile schemas before migration. Future Auth inserts must supply a valid full_name in user metadata, including test accounts created via administrative tools. A trigger error prevents signup. The migration requires access to the Supabase auth.sessions table from its privileged function owner.

## 2. Configure the application

Copy `.env.local.example` to `.env.local`. Never commit it. Use the project URL and **publishable** key from Supabase project settings. No admin API key is used.

| Variable | Value |
| --- | --- |
| NEXT_PUBLIC_SUPABASE_URL | HTTPS project origin, no paths or credentials |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | sb_publishable_… |
| GEOAPIFY_API_KEY | Server key for production geocoding. [Provider setup](geolocation.md) |
| GEOCODE_PER_MINUTE | Per-user search and reverse lookup budget, default 20 |
| AUTH_SITE_URL | Exact canonical app origin, no trailing slash. For example http://localhost:3000 or http://127.0.0.1:3011 |
| AUTH_SECRET | Server-only, dedicated random secret, at least 32 characters. Required for recovery and distributed limits |
| UPSTASH_REDIS_REST_URL | Upstash database HTTPS REST URL |
| UPSTASH_REDIS_REST_TOKEN | Server-only read/write REST token |
| AUTH_TRUSTED_IP_HEADER | Header name overwritten by your trusted ingress with exactly one client IP |

Generate a secret locally with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`. Store it in the deployment secret manager. Use the same secret across replicas. Rotation invalidates pending reset proofs and changes rate-limit keys. Restart Next.js after changing variables and rebuild when public variables change.

## 3. Configure Supabase Auth

1. Enable email/password signup and email confirmation. Disable anonymous sign-ins and unused providers. Set the provider password minimum to 12. Configure abuse protection, email limits and suitable session expiry in Supabase. Direct requests to the Auth service are outside the Next.js limiter.
2. Under Authentication URL Configuration, set Site URL to AUTH_SITE_URL. Add the following redirect destinations for each allowed environment, replacing the origin with the exact host and port in use. Use a separate production project and HTTPS origin. Avoid permissive domain wildcards.
   - `http://localhost:3000/auth/callback`
   - `http://localhost:3000/auth/callback?flow=recovery`
3. Keep the standard confirmation and recovery links using `{{ .ConfirmationURL }}` in both email templates. Preserve the redirect query parameters, including sb_flow_id when supplied. Check actual email links against your redirect allowlist. Disable mail tracking that rewrites or consumes links and configure SMTP for real delivery.
4. Open the link in the same browser and origin that requested it. Test confirmation, resend and recovery independently before launch.

## 4. Configure production rate limits

Create a dedicated Upstash Redis database. Supply both REST credentials, AUTH_SECRET and a trusted IP header. The reverse proxy must strip client-supplied values, inject the real IP and prevent direct traffic to the app. Do not select a raw forwarded chain. Require TLS at the ingress and redact callback query strings, cookies and request bodies in all logs.

Development with both Redis variables absent uses a per-process memory limiter and one shared local IP bucket. This mode is not distributed. Partial Redis configuration is treated as an error. Production requires valid provider settings. Missing settings and service failures return 503 for limited actions. Logout remains available.

Provider references include [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client), [password flows](https://supabase.com/docs/guides/auth/passwords), [profile triggers](https://supabase.com/docs/guides/auth/managing-user-data) and [Upstash rate limiting](https://upstash.com/docs/redis/sdks/ratelimit-ts/features).

