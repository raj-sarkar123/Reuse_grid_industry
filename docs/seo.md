# Search indexing and product metadata

Set AUTH_SITE_URL to the canonical public HTTPS origin without a trailing slash in production. Local development defaults to http://localhost:3000. Keep Supabase redirects aligned with that origin.

Available listings use their existing stable title-and-UUID slugs. The dynamic [id] route accepts slugs and preserves existing owner links. Public UUID views redirect to the slug. Server-rendered product metadata contains a title with the supplier and a short unique suffix, a description excerpt, canonical address and Open Graph image from the public image handler. Only available, non-demo slug pages are indexable. Missing listings use the Next.js not-found boundary. Temporary failures and owner previews request no indexing.

The marketplace root is canonical. Filtered, sorted and paginated variants request noindex, follow to avoid duplicate result combinations. The proxy adds X-Robots-Tag noindex, nofollow to protected workspace and account entry pages. These directives complement authorization checks.

The private bucket stays private. Next Image renders same-origin image handler URLs with built-in optimization disabled to avoid shared optimized copies of revocable content. The handler checks Storage access and re-encodes WebP up to 360 pixels for cards and thumbnails or 1600 pixels for full views. Its Storage download still reads the original object. Only the configured Supabase project hostname and the listings path are allowlisted for potential public remote images. No signed URLs or credentials are embedded in metadata.

After publication, inspect the rendered HTML for canonical and Open Graph values, open the image while signed out, then archive the record and verify that the slug and cover are unavailable on a fresh request. External crawlers may retain older previews.

