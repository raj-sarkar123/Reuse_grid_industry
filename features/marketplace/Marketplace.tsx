import Link from "next/link";
import { Map, PackageSearch, MapPin } from "lucide-react";
import { priceLabel } from "@/features/listings/schema";
import Controls from "./Controls";
import QuickLook from "./QuickLook";
import Photo from "./Photo";
import { labels, href, type Card, type Filters, type Results } from "./query";
export function Product({
  item,
  eager = false,
}: {
  item: Card;
  eager?: boolean;
}) {
  return (
    <article className="lot">
      <Link
        prefetch={false}
        href={"/materials/" + item.slug}
        className="material-tile group bg-surface-card rounded-md overflow-hidden border border-border hover:border-primary hover:shadow-md transition flex flex-col min-w-0"
      >
        <div className="aspect-[5/4] bg-surface-subtle relative overflow-hidden">
          <Photo
            eager={eager}
            src={item.image}
            alt={item.title + " from " + item.company}
          />
          <div className="absolute top-3 left-3 flex gap-2 text-label-md">
            <span className="rounded bg-success-container text-primary px-2 py-1">
              Available
            </span>
            {item.is_demo && (
              <span className="rounded bg-navy text-white px-2 py-1">DEMO</span>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-2 p-4 flex-1 [overflow-wrap:anywhere]">
          <p className="tile-label text-label-md text-primary truncate">
            {item.category}
          </p>
          <h2 className="text-title-md group-hover:text-primary line-clamp-2 min-h-12">
            {item.title}
          </h2>
          <p className="text-body-sm">
            {item.quantity} {item.unit} · {labels[item.condition]}
          </p>
          <strong className="tile-price text-label-lg">
            {priceLabel(item)}
            {item.price === null && " · " + item.currency}
          </strong>
          <div className="mt-auto border-t border-border pt-3 text-body-sm text-text-secondary">
            <p className="flex gap-1 items-center">
              <MapPin size={15} />
              <span className="truncate">
                {item.city}, {item.country}
              </span>
            </p>
            <p className="truncate mt-1 font-semibold text-on-surface">
              {item.company}
            </p>
          </div>
        </div>
      </Link>
      <QuickLook
        item={item}
        condition={labels[item.condition]}
        price={
          priceLabel(item) + (item.price === null ? " · " + item.currency : "")
        }
      />
    </article>
  );
}
export default function Marketplace({
  filters,
  result,
}: {
  filters: Filters;
  result: Results | string;
}) {
  const page = Number(filters.page ?? 1),
    data = typeof result === "string" ? null : result;
  const pages = Math.ceil((data?.total ?? 0) / 20);
  const path = (p: number) => href({ ...filters, page: String(p) });
  const empty =
    page > 1
      ? "No listings on this page"
      : filters.q
        ? "No results for “" + filters.q + "”"
        : filters.country
          ? "No available listings in " + filters.country
          : filters.category
            ? "No matching materials in this category"
            : Object.keys(filters).length
              ? "No matching materials"
              : "No materials available yet";
  return (
    <main className="company-shell directory">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker mb-3">
            <i />
            Marketplace
          </p>
          <h1 className="font-headline text-headline-lg">
            Discover industrial materials
          </h1>
          <p className="text-body-md text-text-secondary">
            Source surplus metals, polymers, textiles and by-products by pickup
            location.
          </p>
        </div>
        <Link
          href={href({ ...filters, page: undefined }).replace(
            "/marketplace",
            "/explore",
          )}
          className="flex gap-2 items-center rounded border border-border-strong bg-surface-card px-4 py-2 text-label-lg"
        >
          <Map size={17} className="text-primary" />
          Open Global Map
        </Link>
      </header>
      <Controls filters={filters} categories={data?.categories ?? []}>
        {data && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p aria-live="polite" className="text-label-lg">
              {data.total} {data.total === 1 ? "material" : "materials"}{" "}
              available
            </p>
            {pages > 0 && page <= pages && (
              <span className="text-body-sm">
                Page {page} of {pages}
              </span>
            )}
          </div>
        )}
        {data?.items.length ? (
          <div
            id="product-grid"
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 auto-rows-fr"
          >
            {data.items.map((item, index) => (
              <Product eager={index < 3} key={item.slug} item={item} />
            ))}
          </div>
        ) : (
          <div
            id="market-state"
            className="company-panel text-center items-center py-14"
            role={data ? "status" : "alert"}
          >
            <PackageSearch size={40} className="text-primary" />
            <h2 className="text-headline-sm [overflow-wrap:anywhere]">
              {typeof result === "string" ? result : empty}
            </h2>
            {data && (
              <p className="text-text-secondary">
                Try a broader search or check again later.
              </p>
            )}
            {!data && (
              <a className="text-primary" href={href(filters)}>
                Try again
              </a>
            )}
            <a
              className="company-button"
              href={page > 1 ? path(1) : "/marketplace"}
            >
              {page > 1 ? "First page" : "Clear filters"}
            </a>
          </div>
        )}
        {pages > 1 && page <= pages && (
          <nav
            aria-label="Result pages"
            className="flex flex-wrap items-center gap-2 justify-center text-label-lg"
          >
            {page > 1 && (
              <Link prefetch={false} href={path(page - 1)}>
                Previous
              </Link>
            )}
            {Array.from(
              { length: Math.min(pages, 5) },
              (_, i) => i + Math.max(1, Math.min(page - 2, pages - 4)),
            ).map((n) => (
              <Link
                prefetch={false}
                className="px-3 py-2 rounded border border-border aria-[current=page]:bg-primary aria-[current=page]:text-white"
                key={n}
                href={path(n)}
                aria-current={page === n ? "page" : undefined}
              >
                {n}
              </Link>
            ))}
            {page < pages && (
              <Link prefetch={false} href={path(page + 1)}>
                Next
              </Link>
            )}
          </nav>
        )}
      </Controls>
    </main>
  );
}
