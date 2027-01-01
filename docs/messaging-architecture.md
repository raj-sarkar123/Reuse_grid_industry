# Company messaging

A verified member opens an available material from Marketplace or Explore, chooses **Contact Seller**, confirms the subject, optionally enters the required quantity in the listing unit and writes a message. The seller panel keeps public contact details separate. Ownerless demo suppliers cannot receive inquiries. Use two real test companies.

The [dialog](../features/messaging/Inquiry.tsx) displays the listing summary. The browser sends only the listing UUID, subject, quantity, message and request UUID. The [API](../app/api/messages/route.ts) validates the session, request and operation budget. PostgreSQL resolves both companies and persists the message and thread in one transaction. The response opens /messages/{conversationId}. Seller and buyer share this thread. Company membership determines the inbox in either role.

The [inbox](../features/messaging/Inbox.tsx) orders conversations by activity and UUID. Search matches material title or current company name. Each page displays 20 matches and uses one lookahead record. New activity refreshes the first page. On narrow screens open a row and use the back arrow to return to the list.

The [conversation](../features/messaging/Conversation.tsx) displays the available listing and supplier, or a summary from the original inquiry when unavailable. Recent history starts at 40 messages. Scrolling up or clicking Load earlier retrieves another page by sequence. Reconnects and new messages request the range after the highest loaded sequence, continuing in batches until caught up. A single in-flight fetch coalesces events. Rendering merges by message UUID in ascending sequence order.

Read progress belongs to the organization. Opening a visible conversation at the latest message marks it read. New messages leave a reader’s position alone while they inspect older history. The other company sees Sent or Read based on the shared cursor. Any authorized colleague can advance that cursor. See [database](messaging-database.md), [security](messaging-security.md) and [live delivery](realtime-configuration.md).

## Local verification

With the development server on localhost:3000, run these commands from the repository root.

```sh
npm test
node tests/messaging-db.mjs
node tests/messaging-browser.mjs
npm run typecheck
npm run build
```

The first command includes session rejection, schema parsing, event filters and cleanup. The database script uses a disposable PGlite instance with PostGIS and a fixture publication. It checks RLS, retries, access across colleagues, pagination, unread cursors and listing lifecycle. It queues simultaneous promises on a single PostgreSQL connection. Use separate hosted sessions to verify actual parallel contention. The browser script uses Chrome with local component fixtures, simulated events and network faults. It does not contact hosted Supabase.


## Typing activity

The optional typing indicator posts a conversation UUID to `/api/messages/typing` while the composer has input, at most once per three seconds per tab. The handler verifies origin, session and membership through the existing helpers, then reads the open conversation under RLS. The recipient is resolved from that row. The default `MESSAGE_TYPING_PER_MINUTE` limit is 30 per authenticated user.

The server uses the existing `AUTH_SECRET` to derive an opaque Supabase Broadcast topic per receiving organization and thread. The topic stays on the server. This is an ephemeral public Broadcast topic protected by its unguessable name, separate from Postgres Changes. Its only payload is an active flag. No draft text, identifiers or chat data are broadcast. The authorized thread stream forwards a typing event over SSE and removes the extra channel on close. Indicators expire after five seconds or upon a message or disconnect. If the secret is missing or Broadcast is unavailable, typing is unavailable and persisted messages continue independently. No database migration is required.

To verify hosted delivery, open a conversation in two participant sessions, type on one side without sending and observe the other header. Check expiration and change threads. The automated browser test simulates the receiving event.
