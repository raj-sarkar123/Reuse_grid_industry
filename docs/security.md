# Security boundaries

## Requests and sessions

- Next.js 16 uses root proxy.ts. It skips framework assets, bundled images, API handlers and the callback. Each page gets a new CSP nonce and dynamic rendering. Inline styles support Stitch SVG positioning. Development also permits evaluation and WebSockets for Next.js tooling. Frame embedding, foreign form destinations, plug-ins and base URL changes are blocked. See the [Next.js CSP guide](https://nextjs.org/docs/app/guides/content-security-policy).
- No-cookie public visits skip session network calls. Existing cookies allow SSR refresh. The proxy propagates refreshed cookies to the current render and response. UI navigation uses cookie presence only to select links. Authorization is independent.
- Protected page components call requireVerifiedEmail. getCurrentUser validates through Supabase Auth and checks the session ID against the caller's active auth.sessions row through has_active_session. This also rejects a removed session before JWT expiry. Profile RLS repeats the session check. No access decision is based solely on decoded cookie content. Profile updates are restricted by column grants to full_name and by owner checks on both sides of an update. Metadata never confers privileges.
- Cookie changes use Supabase SSR on the server. Production cookies use the __Host- prefix, Secure, HttpOnly, SameSite=Lax and Path=/ without a Domain. Remember me uses up to 30 days of cookie persistence, still subject to provider expiry. Unchecked sign-in sets session cookies. The browser Supabase factory is reserved for anonymous reads and disables session persistence, automatic refresh and URL token detection. Use server clients for authenticated operations.
- Logout requests local Supabase revocation, clears app cookies, broadcasts sign-out to other open navigation instances and performs a hard navigation. A back-forward cache restoration reloads the page. An unavailable provider can leave a remote session valid even when local cookies were cleared. Check the warning on the homepage.
- Recovery uses its own cookie namespace, a PKCE exchange, the recovery event and a ten-minute server-signed proof tied to the recovery access token. The reset handler verifies proof, claims, user and active session before updating a password. A refreshed or expired recovery token requires another email. After update the app requests global sign-out and clears local cookies.
- Only same-origin JSON POSTs are accepted for mutations. Payloads are bounded to 8 KiB and validated by Zod. The GET email callback requires a code and matching PKCE verifier. Redirects are restricted to protected application paths. Errors are mapped to fixed messages. Incoming request logging is disabled in Next.js. Also suppress query strings and credentials in analytics, reverse proxies and hosting logs.

## Rate limits

| Action | IP window | Account window |
| --- | --- | --- |
| Login | 5/minute | 5/minute |
| Signup | 5/hour | 5/hour |
| Forgot password | 3/15 minutes | 3/15 minutes |
| Resend | 5 attempts, then 120 seconds | 5 attempts, then 120 seconds |
| Reset | 5/15 minutes | Recovery proof required |

Limits live in lib/security/rate-limit.ts. Redis uses sliding windows and separate HMAC-derived keys per operation for the trusted IP and normalized email. A denial returns HTTP 429 with Retry-After in seconds. Backend failures and timeouts fail closed with 503. Development-only local mode resets on restart. Supabase's independent Auth and outbound mail limits must remain enabled.

## Before deployment

Verify the database migration, provider email limits, trusted header, correct origin, HTTPS, callback log redaction and RLS with two disposable users. Provide approved terms content and a versioned consent policy if required. This module validates the checkbox but stores no legal acceptance record. Organization owners and private company reads are now managed by [Module 03](company-management.md). Marketplace and map discovery now use bounded database projections. See [location privacy](location-privacy.md). No buyer or seller role is assigned.

