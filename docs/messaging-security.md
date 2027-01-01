# Messaging security

The Next.js proxy guards /messages and its children. Pages require verified email. Each API operation checks the active Supabase user and session, resolves organization membership and applies the shared per-user limiter. Responses are private and no-store. POST requests require the configured same origin, JSON, a 32 KiB envelope and a strict Zod operation schema. Event streams require same-origin browser fetch metadata. The server keeps session and refresh tokens in the existing HTTP-only session flow.

Text is trimmed, rendered as plain React text and limited to 5,000 characters. Subjects are required for inquiries and limited to 160. Optional quantities must be positive, at most 999999999999 and have at most four decimal places. PostgreSQL repeats content, identity and membership checks. The interface locks submissions and retains an idempotency key for an unchanged retry. A new page load creates a new attempt. Logging records feature, operation and error code without message bodies or tokens.

## Access boundaries

RLS protects all three tables. Anonymous roles have no access. Authenticated SELECT is restricted to the two participants for conversations and messages, and to the caller's own organization for inbox rows. Direct client writes are revoked. Postgres Changes uses the verified user token and the same SELECT policies. Subscriptions use INSERT and UPDATE only. The stream sends change identifiers, read cursors and unread information to the browser. Message content is fetched through the authorized history route.

The fixed-search-path SECURITY DEFINER functions chat_org, chat_send, chat_read, chat_inbox and chat_thread run under the migration owner. Only authenticated callers receive execution rights. They check the active verified membership or explicitly join through its inbox row before projecting cross-company data. chat_unread runs as the caller. The participant trigger and snapshot helper have no client execution grant. Owner-only listing, activity and profile access is preserved for the new member role. Member users can exchange messages and view approved material details. They cannot manage the seller’s listings or edit company profiles.

## Rate limits

Production uses the existing Upstash sliding windows, AUTH_SECRET and Redis REST configuration. Missing production configuration fails closed. The existing local fallback applies only in development. Configure these per-user, per-minute server variables and restart Next.js.

| Variable | Default | Operation |
| --- | ---: | --- |
| INQUIRY_PER_MINUTE | 5 | New inquiry or follow-up via listing |
| MESSAGE_PER_MINUTE | 20 | Reply |
| INBOX_PER_MINUTE | 30 | Search and conversation list |
| MESSAGE_HISTORY_PER_MINUTE | 90 | History and catch-up |
| MESSAGE_READ_PER_MINUTE | 90 | Advance read cursor |
| MESSAGE_STREAM_PER_MINUTE | 30 | Open live connection |

The database also limits successful writes per sender to five inquiries and twenty replies per rolling minute, including direct RPC calls. Web limits for these operations can be lowered within those ceilings. Other web limits accept 1–300. Upstash covers Next.js traffic. Direct Supabase SELECT and RPC reads are subject to database authorization and provider limits, outside the Next.js request budget. No messaging limits apply to Explore.

