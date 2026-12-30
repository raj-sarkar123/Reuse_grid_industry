# Marketplace search architecture

## Request path

The marketplace is rendered on the server. The browser supplies URL parameters to /marketplace. features/marketplace/query.ts validates the same strict Zod schema on the client and server. Repeated keys, unknown options, invalid UUIDs, negative ranges, overlong terms, reversed bounds and price comparisons without a currency are rejected. Empty form inputs are omitted. Allowed keys are q, category, country, state, city, condition, minQty, maxQty, unit, minPrice, maxPrice, currency, sort and page. Sort choices are newest, oldest, priceAsc, priceDesc, qtyAsc and qtyDesc.

The request-scoped Supabase client forwards the session in one market_search(filters jsonb) call. Migration 0008 resolves the caller’s organization through auth.uid() and excludes its listings before counting, sorting and pagination. No organization ID comes from the browser. Signed-out visitors and users without a membership see all available results. The stable security-definer function uses an empty search path, fully qualified tables, static SQL and a fixed public status predicate. The response contains the exact count, category choices and at most 20 cards. The card projection omits contacts, raw coordinates, authors and private organization fields. Only the paths needed to retrieve thumbnails contain Storage identifiers. Product lookups call market_material(material_slug text) with the anonymous client and reuse listing_detail for its public company fields. Owner UUID previews use the existing session and policy checks. Table write and Storage policies are unchanged.

The server reuses lib/security/rate-limit.ts. IP windows allow 30 searches, 30 category reads and 60 detail reads per minute. A search includes categories and consumes both corresponding budgets. The UI reports limits before the database call. Configure AUTH_TRUSTED_IP_HEADER with a header overwritten by trusted ingress, AUTH_SECRET and both Upstash REST settings in production. Local development without Redis uses existing process-local limits. These limits apply to Next.js traffic. Direct public RPCs need independent gateway limits for abuse protection. Structured diagnostics contain operation and error code only.

## Execution plan

The simple text-search configuration preserves grade and polymer terms. The function turns normalized lexemes into quoted prefix terms joined with AND. Either the document or the category must match the terms. The document covers title, description, subcategory, composition, technical and physical properties. This supports word prefixes, not arbitrary infixes or spelling correction. Defer pg_trgm until search logs justify more write and storage overhead.

Migration 0007 adds a partial GIN expression index on available documents, a partial currency/price/id index and an available quantity/id index. The existing category, organization, created timestamp, status/timestamp, unique slug and pickup GiST indexes remain in use. The small category table can be scanned directly. Custom plans let PostgreSQL simplify unused optional predicates and sorting branches. The detail and company joins for cards occur after pagination.

Stable ordering uses ascending ID to break ties. LIMIT 20 and OFFSET paginate up to page 100000. Exact counts still process all matches and deep offsets cost more. For larger inventories move to a cursor containing the selected sort value, null bucket, tie-breaking ID and a fingerprint of normalized filters. Use a corresponding seek predicate and evaluate cheaper counts separately.

tests/market-db.mjs runs EXPLAIN ANALYZE for a representative prefix lookup on a tiny isolated dataset. This is a correctness and plan inspection aid. Real performance depends on statistics and data distribution. For a production review use representative read-only EXPLAIN (ANALYZE, BUFFERS) queries for selective and broad terms, both price orders and deep pages, inspecting the inner SELECT separately from the function wrapper.

## Caching

The root layout requests dynamic rendering. RPCs use POST and page responses carry the existing private no-store headers. Product data is memoized with React cache only for the current server render so metadata and markup share a lookup. No shared result cache or additional Redis instance was added. Fresh requests see committed availability changes. An already open tab may need refreshing.

If caching is introduced, restrict it to anonymous available projections. Include a schema version, all normalized search terms, category, locality, unit, condition, bounds, currency, order, page and page size. Invalidate category and search namespaces on listing or category changes and invalidate affected details and seller projections on company updates. Never cache session-dependent previews in that namespace.

