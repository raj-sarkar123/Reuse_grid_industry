# Company profiles and headquarters

## Install on an existing Module 02 project

Open Supabase SQL Editor and run each complete file once, in order. Check for errors after each transaction.

1. [0003_organizations.sql](../supabase/migrations/0003_organizations.sql) creates organizations, owner memberships, the headquarters index, read policies and RPCs. It grants the authenticated role schema usage for the PostGIS functions in the owner read.
2. [0004_company_logos.sql](../supabase/migrations/0004_company_logos.sql) configures the private material-images bucket, storage policies and logo attachment function. If an existing bucket has incompatible limits or visibility the transaction stops. Review it and any pre-existing policies before continuing. Never delete an existing bucket to resolve a conflict.

Do not rerun the schema snapshot on an existing project. A fresh Supabase project instead uses [schema.sql](../supabase/schema.sql) followed by [storage.sql](../supabase/storage.sql). The seed file has no writes. The test fixture under tests/fixtures is only for in-memory tests.

A read-only check in SQL Editor should return true in all columns.

```sql
select
  to_regprocedure('public.create_organization(jsonb)') is not null as creation,
  to_regprocedure('public.my_organization()') is not null as owner_read,
  to_regprocedure('public.public_company(uuid)') is not null as public_read,
  to_regprocedure('public.attach_company_logo()') is not null as logo_link,
  exists(select 1 from storage.buckets where id='material-images' and not public) as bucket,
  (select count(*)=2 from pg_tables where schemaname='public'
     and tablename in ('organizations','organization_members') and rowsecurity) as rls;
```

A PGRST202 error means the RPC is not exposed in the PostgREST schema cache. Check that the migrations ran on the same project configured in .env.local and allow the schema cache to refresh. Do not grant anonymous reads on the tables.

## Flow

Verified users entering dashboard, profile or protected listing previews resolve membership on the server. An account without a company goes to /onboarding/company. Existing members opening onboarding return to /dashboard. If the RPC is absent the app shows a setup notice. Other lookup failures stop the operation. The company editor lives at /company/profile and /company redirects there.

The shared form follows reference_ui/reusegrid_company_profile_location.html. A confirmed point is required. A moved marker must be confirmed again. The address field stays under the owner's control. The website and description are public. Email and phone are hidden until the owner opts to display them together. Keep private details out of free-text public fields.

A JSON POST to /api/company/create or /api/company/update validates the origin, verified session, per-user budget and strict input schema. The server verifies the UUID returned by the RPC against authenticated membership. No browser-submitted owner, company ID, role or logo path is accepted.

The security-definer wrappers have fixed search paths. The underlying writer derives the actor from auth.uid(), checks the verified user and active session and inserts the company and owner in one transaction. A failure rolls everything back. The slug has a UUID suffix so duplicate company names are safe. It remains stable after renaming. The unique user and organization constraints enforce the initial one-to-one model. Changing to a team model will require revisiting both constraints, the owner-only role restriction and membership resolution.

Base tables have RLS and no client write grants. The public profile /companies/[id] uses the anonymous client and a field allowlist in public_company. The exact point, address, creator and private contacts never go to the public component. The dashboard uses 12 fields for completion, counting the point as one field. The dashboard links to My Listings. Public profiles show up to six recently published available materials after Module 04 setup.

## Logo handling

A successful company write precedes optional logo upload. The raw body at /api/company/logo is limited to 5 MiB. JPEG, PNG and WebP declarations, signatures, decoded format and dimensions are checked. Single-frame images up to 16 megapixels are re-encoded as WebP within 512 × 512. No original filename or metadata is persisted.

The authenticated server client upserts material-images/organizations/{organization_id}/logo.webp. Storage policies match the authenticated owner to the exact key. Anonymous reads are restricted to logo-shaped paths and the app revalidates and re-encodes images for display. The private bucket currently permits WebP only. Review constraints before adding other asset types. The owner RPC links a verified existing object. A failed upload or link does not roll back a saved profile. Reopen the editor and retry to replace the same key. No separate deletion is necessary.

The Node endpoints use Module 02's limiter with separate per-user windows of 3 creations, 20 updates and 10 logo uploads per hour. Production needs Upstash and AUTH_SECRET. Direct provider traffic does not pass through those application limits. Keep Supabase RLS and provider-level limits enabled. Structured logs record operation and error code only.

## Test procedure

- Run npm test against a local app with TEST_ORIGIN set to the same origin as AUTH_SITE_URL. Tests use disposable in-memory PostgreSQL with PostGIS and isolated auth and storage fixture tables. They never apply migrations to Supabase. The fixture cannot verify real PostgREST exposure, Supabase Storage HTTP behavior or Auth cookies.
- On a separate migrated development project, sign up and verify two disposable email addresses. Visit /dashboard with the first account. Confirm onboarding opens. Try blank fields, invalid coordinates and an oversized logo. Enter a company, confirm its pin and save. Verify the returned dashboard, public link and completion value.
- Reload the editor, compare the private coordinates and move the marker. Save and reload. Replace the logo, verify one object remains and check public display in a private window. Verify contacts are absent before enabling the checkbox. Check the public page source and network payload for private fields.
- Sign in with the second user, create a company with the same name and confirm it gets a distinct ID and slug. Check that the original owner cannot change the second company's fields or object. Verify neither account is sent back to onboarding. Check the anonymous redirect and cross-origin rejection.
- Test shared 429 responses across deployment instances after configuring Redis. Never use real customer data in these checks.

