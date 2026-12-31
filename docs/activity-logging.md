# Organization activity

[Migration 0010](../supabase/migrations/0010_dashboard_activity.sql) installs two AFTER row triggers. Events commit or roll back with the corresponding write. Installation does not infer events for earlier inventory.

Each row has a UUID, organization ID, optional authenticated profile ID, entity type and ID, event type, JSON metadata and a database timestamp. A listing ID deliberately has no cascading foreign key. Removing an actor clears the reference. Organization deletion is restricted while history exists.

| Change | Event |
| --- | --- |
| First committed listing, including a completed draft upload | listing_created |
| Save without a status transition, including photo-only changes | listing_updated |
| Transition to reserved, sold or archived | listing_reserved, listing_sold or listing_archived |
| Other status transition | listing_status_changed |
| Delete a committed listing | listing_deleted |
| Company profile change beyond updated_at | organization_updated |

Status changes take precedence over edits in the same save. A version increment without a status change counts as a save even if a user resubmits identical fields. Version-zero staging and cleanup are ignored. Listing metadata can include the title at the time of the event, previous and new status and a quantity-change flag. Profile events have empty metadata. Titles persist after deletion, so keep private information out of listing titles.

The timeline joins the actor’s current display name where profile policies permit. UTC timestamps are available on hover. Relative times reflect the page render. An index on organization, descending creation time and descending UUID supports paging. Pass the fifth row’s exact timestamp and UUID as the exclusive cursor when a sixth row exists. Preserve fractional seconds. Latest activity resets the cursor. No retention job is installed.
