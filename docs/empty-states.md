# Empty states and recovery

- An unverifiable session cookie on a protected route returns the visitor to sign-in with a prompt. A verified user without a company sees the onboarding form. A missing personal profile on onboarding shows a retry and support message.
- The building icon substitutes for absent and failed company logos. Optional profile fields remain optional. The dashboard lists missing fields and links to editing.
- My Listings distinguishes a new inventory, an empty status and an out-of-range page. The dashboard links to creation and explains when activity appears. Older history offers a route to the latest page.
- A failed or absent photo shows an accessible image placeholder. Product pages distinguish an unpublished pin from a missing product. Invalid links lead back to the marketplace.
- Marketplace states distinguish search, category, country, combined filters, empty pages and empty inventory. Query errors and throttling use a safe retry message. List and marketplace loading views share skeleton cards.
- An empty map suggests a wider view or clearing filters. Missing public coordinates, tile errors, location denial and viewport failures display separate messages. Use List view for tile failures or retry the failed operation.

[StatePanel](../components/StatePanel.tsx) provides compact status and alert layouts. Existing route boundaries and specialized filter controls retain their own recovery actions. To verify, try an empty test company, filter to a nonexistent country, open a missing product, block a photo request, then disconnect the network during a viewport change and retry after reconnecting.
