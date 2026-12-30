# Module 02 authentication

## Routes and flow

The account screens share the original Stitch login shell and brand. There was no registration export. Signup, verification and recovery reuse its typography, colors and fields.

| Route | Behavior |
| --- | --- |
| /signup | Full name, email, password, confirmation and acceptance. Full name goes to Auth metadata and the database trigger creates the private profile. |
| /verify-email | Pending verification and resend with a neutral response. |
| /auth/callback | Server-side PKCE exchange. Verification goes to the dashboard. Recovery goes to password reset. Invalid links return to resend or forgot password. |
| /login | Password login and optional persistent cookies. The default destination is /dashboard. A protected local next path takes precedence. |
| /forgot-password | Send a recovery email without disclosing account existence. |
| /reset-password | Public form. Only an active recovery session and matching proof permit a password change. |
| /api/auth/[action] | POST login, signup, forgot, resend, reset or logout. Returns JSON without tokens. |

The protected prefixes are /dashboard, /onboarding, /company, /listings and /account, including nested paths. /company/profile, /listings/new and /listings/demo/edit are the current previews. Prefix rules also protect /listings/create and /account before those pages exist. The homepage, marketplace, material detail and /map remain public. /explore remains unrestricted and /companies/[id] exposes the public-safe company view. New accounts continue from the dashboard to /onboarding/company.

Use getCurrentUser, requireAuthenticatedUser, requireVerifiedEmail, isAuthenticated and getCurrentProfile from lib/auth/guards.ts in future server features. Each future protected mutation needs its own authorization check and ownership policy. Module 03 adds organization ownership and onboarding without separate buyer and seller permissions.

## Testing locally

1. Follow [environment setup](environment-setup.md) and launch the dev server. For no-provider checks leave both Supabase and Redis variables unset. Use TEST_ORIGIN matching the running origin without a trailing slash.
2. Run `npm test` with Chrome installed. Set TEST_UNCONFIGURED=1 **only on a fresh unconfigured development server** to include the HTTP 503 and 429 tests. The suite uses real browser forms and cancels one request to check the network failure state. It does not fabricate successful provider responses.
3. Run `npm run typecheck` and `npm run build`. The production server requires HTTPS configuration and a trusted ingress for working authentication.

## Live acceptance checklist

Use a disposable Supabase project. This sequence sends real email and changes test credentials. Never use production accounts.

- Register two distinct addresses. Verify full name, acceptance, mismatched passwords and invalid email handling. Check the pending screen and the corresponding profile after signup. Repeat signup and check that no second identity or profile appears. Confirm a resend obeys provider and app limits.
- Open the newest verification link in the requesting browser. Confirm dashboard access, denial of an already-consumed link, a generic wrong-password error, and that correct login returns to the original protected path. Check that /login?next=https://example.org falls back to the dashboard.
- Confirm session-only versus persistent cookies. Open another tab, sign out, press Back and confirm private content is inaccessible. Test with expired or revoked sessions and verify redirects. Check the marketplace while signed in and after logout.
- Request password recovery. Try a normal login cookie without recovery proof, then a real recovery link, a mismatched confirmation, a valid new password and an expired link. Check that the previous password no longer works and login accepts the new one.
- As user A, verify only A's profile is visible. Attempt to update B using a disposable fixture and confirm B is unchanged. Verify changing id or created_at is denied. Test the logged-out client and confirm no profile access.
- With Upstash configured, repeat requests across application instances and verify shared limits, Retry-After and failure handling when Redis is unavailable. Run this separately from the success tests.

### Opt-in integration script

After the two disposable accounts have been verified, set RUN_AUTH_INTEGRATION=yes, TEST_EMAIL_A, TEST_PASSWORD_A, TEST_EMAIL_B and TEST_PASSWORD_B in the test process environment only. The local app must be running at AUTH_SITE_URL. Execute

```powershell
node --env-file=.env.local --experimental-strip-types --test tests/live-auth.mjs
```

The script checks two-user read isolation, session revocation, the application login redirect, authenticated public browsing and logout. It does not create accounts, edit rows or apply SQL. Clear the test variables after use. Email delivery, write isolation, password updates and distributed behavior require the separate checks above.

