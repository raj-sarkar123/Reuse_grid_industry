# REVOLTA implementation checklist

- 01 Brand, metadata, supplied logo and favicon — components/Brand, app, Footer.
- 02 Navigation and performance — Navigation, company/data, messaging hooks and Inbox.
- 03 Globe, CTA, route story, snapshot and FAQ — features/landing and Footer.
- 04 Dashboard — company/Dashboard and dashboard/Overview, existing Timeline and Actions.
- 05 Compact inventory — app/listings, inventory-tile.
- 06 Messages — Inbox, Conversation, MaterialCard, real-time stream.
- 07 Marketplace — Marketplace, Controls, shared Product cards.
- 08–09 Google Maps and storefront — ProductDetail, companies/[id], Summary, MapCanvas.
- 10 Remove self-location control — GlobalMap.
- 11 Auth presentation — Account, AuthForm.
- 12–15 Signup, throttling, verified onboarding and recovery — auth/operations, callback, company/profile and existing CompanyProfile.
- 16–17 Interaction and verification — global CSS, motion preferences, browser and contract tests.


## Review of the interrupted implementation

The first pass had already connected the public company view, owner edit action, location links and much of the registration logic. The follow-up finished the logo treatment, landing motion and content, full-width dashboard, messaging styles, compact listings, light marketplace controls and authentication layout. The dashboard sidebar was subsequently removed. Dashboard Activity remains on the page and was removed from the three-dot menu.

## Navigation and loading

- The dashboard search uses Next Form. Company menu and footer links use the public profile for an existing company. Profile editing remains a separate action.
- The server reuses membership reads within a render and starts independent inbox and navigation lookups together. The initial inbox request skips the search debounce. Realtime reconnects still reconcile against persisted messages.
- Marketplace cards load the first six thumbnails eagerly to cover the initial rows on wider screens. Later rows remain lazy. No private conversation data is shared between requests.
- Snapshot numbers are the supplied demo values. Status totals on the dashboard come from company data. No analytics or company directory was fabricated.

## Registration and recovery

Supabase creates the personal profile through the existing signup trigger. A verified account without a membership opens the existing editor in create mode. The organization and owner membership are persisted together on the first valid save, once the user has supplied the required location. Reloading resolves the membership again. Unsaved form values and files are not stored across reloads. A missing personal profile offers retry and support. An inconsistent owner lookup does not open a second create form.

The signup handler checks for a missing user, duplicate responses and email-specific throttling. The form locks during submission and requires a manual retry. The existing application limit is five signup attempts per hour per IP and account key. The client uses Retry-After. When the provider supplies no reset time, the app reports the quota without inventing a countdown. Resends have an independent five-attempt limit followed by a 120-second cooldown. Provider quotas may still prevent delivery.

## Original verification

- npm.cmd test ran 100 checks with 99 passes and one skip for an unconfigured server. The repeat run cleared the tablet image warning and the interrupted mobile redirect.
- npm.cmd run build completed including TypeScript.
- node tests/design-browser.mjs covered globe controls, reduced motion, delivery stages, demo totals, FAQ count, public routes, map destinations and Explore navigation.
- node tests/workspace-browser.mjs and node tests/navigation-browser.mjs exercised isolated company layouts, links, unread badge and cleanup across desktop and mobile.
- node tests/messaging-browser.mjs and node tests/map-browser.mjs exercised isolated messaging and Explore fixtures including reconnect, duplicate events and clusters through 5,000 points.
- node tests/signup-browser.mjs intercepted signup requests for duplicate submit, throttling and interrupted retry. tests/revolta-signup.test.mjs uses provider fixtures for verification and login destinations.

No live signup, email delivery, production account mutation or two-company hosted Realtime test was performed. Hosted Auth logs and provider quota settings were unavailable. No migration or deployment is required for this UI pass.

## Dashboard and navigation refinement

The dashboard uses the shared header and retains search, metrics, recent listings, activity, quick links and profile settings. The landing FAQ has six questions. Primary actions use the Tailwind accent token (#78E8AF) with dark text. The My Listings loading boundary shows compact placeholders with an accessible status label.

Dashboard workspace, summary and activity reads overlap after verification. The Messages header and membership check render independently. Confirmed listing and profile writes use client routing or a current-route refresh. Authentication transitions still reset the document where the session changes.

### Messaging cache

- Direct URLs still enter through the protected App Router pages. Ordinary inbox clicks use the Next.js native history integration to keep the list, search and scroll state mounted. Opening a new tab uses the full protected route.
- Each mounted organization inbox owns conversation entries keyed by conversation ID. Entries keep history, read cursors, draft, pending send identity and scroll position. The inbox evicts older entries above 20, retaining unsent drafts and in-flight sends. No messages go into persistent browser storage or public caches.
- Opening a valid entry needs no history request. Inactive updates mark the entry for catch-up. Entries older than a minute revalidate on open. Reconnects reconcile the inbox and active thread. Updates request sequences after the latest loaded message. Earlier pages remain user-initiated.
- During a switch the prior stream temporarily covers membership changes until the replacement subscription joins. Only the active thread's message and typing events are consumed. A failed handoff forces reconciliation on reconnect. Stream creation still requires server authorization and counts toward the existing limit.
- Replies show a pending state until the server confirms the write. Retries of an unchanged failed draft reuse its request ID. The client merges persisted messages by ID and displays API errors.

Run tests/messaging-browser.mjs with Node for a two-thread simulated network test. tests/action-browser.mjs checks the local development server for consistent button states and mobile FAQ behavior. The navigation and workspace browser fixtures cover the header, menu, dashboard and forms.
