# Module 09 database

## Existing Supabase project

1. Check that migrations through 0012 have been applied. A project on 0011 still needs [0012](../supabase/migrations/0012_explore_headquarters.sql).
2. In Supabase SQL Editor, open a new query, paste the entire [0013_company_messaging.sql](../supabase/migrations/0013_company_messaging.sql) and run once. It is transactional. If an existing constraint has been customized, review that difference before applying.
3. Verify the publication and the two-company test in [Realtime configuration](realtime-configuration.md). There is no messaging seed or bucket.

For a new project run [schema.sql](../supabase/schema.sql) once followed by [storage.sql](../supabase/storage.sql). The baseline already contains 0013. Never rerun the baseline over an existing project. Application startup performs no migration.

## Relationships and lifecycle

- organization_members still allows one organization per user. A partial unique index permits one owner and additional member accounts. Only a trusted administrator can provision those memberships. No invitations or new administration UI are included.
- conversations has one unique listing, buyer, seller combination. A nullable listing foreign key uses ON DELETE SET NULL to preserve existing seller deletion behavior. The original listing UUID, slug, seller ID and name, category, title, thumbnail URL, quantity, unit and price are captured from the database. The slug supplies the /materials/{slug} link. Images remain subject to existing retrieval rules. Deleted images are not retained.
- conversation_members has two rows per thread with a composite key. A trigger checks that each company is a party. Activity and conversation UUID support keyset pagination. Unread counts are incremented for the receiving company only. A monotonic sequence watermark and last_read_at prevent a late read from clearing unseen arrivals. The other participant’s row mirrors read progress.
- messages has a UUID key, user attribution, organization membership foreign key, unique sequence per thread, optional inquiry subject and requested quantity with its original unit. A per-user request UUID protects a retry after a lost response. A different deliberate inquiry appends to the same conversation. The first subject remains the conversation subject.
- New inquiries require an available real listing, an active seller membership and different companies. A fresh eligible inquiry reopens a closed conversation. Archived conversations and deleted listings are read-only. Existing open threads can still coordinate pickup after a status change. There is no end-user status management UI in this release.
- chat_send serializes a user’s retries, locks the available listing for inquiries, inserts with conflict handling and locks the selected conversation before allocating the next sequence. chat_read takes the same conversation lock. The database resolves the parties and never accepts sender IDs from the request.

Inbox queries use the indexed last sequence to join one latest message. History loads 40 messages per request. The inbox uses 20 plus one lookahead. chat_unread sums the company’s stored counts without scanning message bodies.

