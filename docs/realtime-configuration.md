# Supabase Realtime configuration

1. Apply [Module 09](messaging-database.md) manually in SQL Editor. Confirm the existing project URL and publishable key are configured. The application requires no new key.
2. In the Supabase Dashboard, open Database → Publications → supabase_realtime. Verify **public.messages** and **public.conversation_members** are enabled. The migration adds them if the standard publication exists. If it is missing, configure Postgres Changes using [Supabase’s publication guide](https://supabase.com/docs/guides/realtime/postgres-changes). Keep RLS enabled. No public Broadcast channel is required.
3. Run the existing Next.js app with a Node runtime supporting WebSocket and streaming responses. The server needs outbound access to the project’s Realtime endpoint. Reverse proxies must forward text/event-stream responses without buffering. Use a secure site origin in production and retain the existing Upstash settings.

## Connection lifecycle

The [live route](../app/api/messages/live/route.ts) uses the request’s authenticated Supabase SSR client and sets the verified session token on Realtime server-side. Its single channel subscribes to organization-filtered conversation_members updates. For an authorized open thread it also subscribes to conversation-filtered message inserts. Supabase delivers committed changes. The Next.js route relays lightweight signals over same-origin server-sent events. This preserves HTTP-only cookies and uses no independent WebSocket server.

Each signed-in tab with navigation may use a connection. Route changes, cancellation and token expiry release channels. Stream closure allows EventSource to reconnect. Upon subscription the client refreshes the inbox and requests missing sequences. A 20-second transport comment keeps idle streams open without querying data. Connection failures show Retry. After an expired session sign in again. A host that cuts streams short can increase connection churn and application runtime cost.

## Free plan and monitoring

The [Realtime limits](https://supabase.com/docs/guides/realtime/limits) list 200 concurrent connections, 100 messages per second, 100 joins per second and 100 channels per connection for Free. The [Realtime usage guide](https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages) lists two million messages per billing period. Check current figures before planning capacity. One chat action can cause multiple database events delivered to multiple tabs. Watch organization Usage → Realtime Messages and Realtime Concurrent Peak Connections. Filter by project and date. Inspect Realtime reports and logs for disconnections and rejected joins. No plan changes are automated.

## Hosted acceptance test

1. Use two verified companies in different browser profiles and a third unrelated company. Publish one real available listing as the seller. Ownerless demo inventory is intentionally excluded.
2. As buyer, open the listing from Explore or Marketplace and submit an inquiry. Check that the seller’s inbox and unread badge update without refreshing. Open the thread and reply. Verify the buyer sees the reply and the read state changes.
3. Open the same listing in two buyer tabs and submit distinct follow-ups at once. Expect a single thread with both entries in sequence. Reload, load older messages and search by either company or material.
4. Disconnect one browser, send a reply from the other and reconnect. Verify catch-up with one copy of each message. Leave the thread and verify the old stream closes.
5. Try the thread URL as the third company. Expect no message content. Confirm that an unrelated authenticated Postgres Changes subscription receives no private inserts. Sign out and verify /messages redirects to login.

