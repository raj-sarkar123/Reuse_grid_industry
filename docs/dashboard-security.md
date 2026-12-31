# Dashboard security

The protected route verifies the server session and confirmed email and resolves the existing owner workspace. The URL accepts only a supported confirmation status and an optional paired timestamp and UUID. Neither dashboard function accepts an organization ID. Both run with invoker privileges, resolve organization_members through auth.uid() and rely on the existing active-session membership and inventory policies. No service-role key or extra HTTP endpoint is used.

Only authenticated members can select their organization’s activity under RLS. Ordinary roles cannot insert, modify or delete history. The trigger function is SECURITY DEFINER with an empty search path, schema-qualified relations and direct execution revoked for public, anonymous and authenticated roles. The database restricts metadata keys. Never append request bodies, credentials, private pickup details or contact fields. Server logs contain operation names and sanitized codes.

## Request limits

The dashboard service uses the existing per-user limiter. Summary allows 60 reads per minute and activity allows 30. Each page load normally uses one of each. Exhaustion affects only that section. Production uses the configured Upstash sliding window and fails closed on limiter failure. Development without Redis uses local counters. These application quotas do not govern direct Supabase requests. Database privileges and RLS apply independently.

## Freshness

The protected proxy sets private no-store headers. Session and company lookups are memoized only during one server render. Dashboard results are never stored in a shared cache or Redis. Listing and company writes use the existing navigation flow. Successful inline changes reload the latest dashboard without the history cursor. Each new server render reads committed data, so there are no cached totals or timelines to purge. An already open tab needs a refresh to reflect changes made elsewhere.

See [deployment and tests](dashboard-architecture.md) and [trigger behavior](activity-logging.md).
