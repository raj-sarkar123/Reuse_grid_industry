import Navigation from "@/components/Navigation";
import Link from "next/link";
import { StatePanel } from "@/components/StatePanel";
import Photo from "@/features/marketplace/Photo";
import { workspace } from "@/features/company/data";
import { inventory, size } from "@/features/listings/data";
import { photoUrl, statuses, priceLabel } from "@/features/listings/schema";
import Actions from "@/features/listings/Actions";
export const metadata = { title: "My Listings — ReUseGrid" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const company = await workspace("/listings");
  const q = await searchParams,
    filters = ["all", ...statuses];
  const status = filters.includes(q.status) ? q.status : "all",
    page = /^[1-9]\d{0,5}$/.test(q.page) ? Number(q.page) : 1;
  const { rows, count } = await inventory(company.id, status, page);
  const pages = Math.ceil(count / size);
  const link = (n: number) => "/listings?status=" + status + "&page=" + n;
  return (
    <>
      <Navigation active="/listings" company={company} />
      <main className="company-shell inventory">
        <header className="flex flex-wrap gap-4 items-center justify-between">
          <h1 className="text-headline-lg">
            My Listings{" "}
            <span className="text-text-muted text-title-md">({count})</span>
          </h1>
          <Link className="company-button" href="/listings/new">
            + List a material
          </Link>
        </header>
        {q.saved === "1" && (
          <p role="status" className="text-primary">
            Listing saved.
          </p>
        )}
        {q.pending === "1" && (
          <p role="alert">
            Some retired photos still need cleanup. Retry below.
          </p>
        )}
        <nav aria-label="Availability" className="flex flex-wrap gap-2">
          {filters.map((s) => (
            <Link
              key={s}
              href={"/listings?status=" + s}
              aria-current={status === s ? "page" : undefined}
              className={
                "capitalize px-4 py-2 rounded-full text-label-lg border border-border " +
                (s === status ? "bg-navy text-white" : "bg-surface-card")
              }
            >
              {s}
            </Link>
          ))}
        </nav>
        {!rows.length && (
          <section className="company-panel">
            <StatePanel
              title={
                page > 1
                  ? "No listings on this page"
                  : status === "all"
                    ? "No listings yet"
                    : "No " + status + " listings"
              }
              action={
                <Link
                  href={
                    page > 1
                      ? link(1)
                      : status === "all"
                        ? "/listings/new"
                        : "/listings"
                  }
                >
                  {page > 1
                    ? "First page"
                    : status === "all"
                      ? "Create a listing"
                      : "View all listings"}
                </Link>
              }
            >
              {status === "all" && page === 1
                ? "Add your first surplus material to start managing inventory."
                : "Check another page or availability status."}
            </StatePanel>
          </section>
        )}
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((r) => (
            <article className="company-panel inventory-tile" key={r.id}>
              <Link
                href={
                  "/materials/" + (r.status === "available" ? r.slug : r.id)
                }
                className="grid gap-3"
              >
                <div className="aspect-video overflow-hidden rounded">
                  <Photo
                    src={
                      r.photo
                        ? photoUrl(company.id, r.id, r.photo) + "?thumb"
                        : null
                    }
                    alt={r.title}
                  />
                </div>
                <div className="flex items-center gap-3 justify-between text-label-md text-text-secondary">
                  {r.category}
                  <span
                    className="status-tag capitalize text-primary"
                    data-status={r.status}
                  >
                    {r.status}
                  </span>
                </div>
                <h2 className="text-headline-sm">
                  {r.is_demo && "DEMO · "}
                  {r.title}
                </h2>
              </Link>
              <div className="text-body-md grid gap-1 mb-auto">
                <strong>
                  {r.quantity} {r.unit} · {priceLabel(r)}
                </strong>
                <p>
                  {r.pickup_city}, {r.pickup_state}, {r.pickup_country}
                </p>
                <p className="text-text-secondary text-body-sm">
                  Created {r.created_at.slice(0, 10)}
                </p>
              </div>
              <div className="border-t border-border pt-3 flex gap-5 text-label-lg text-primary">
                <Link
                  href={
                    "/materials/" + (r.status === "available" ? r.slug : r.id)
                  }
                >
                  View
                </Link>
                <Link href={"/listings/" + r.id + "/edit"}>Edit</Link>
              </div>
              <Actions
                item={{
                  id: r.id,
                  title: r.title,
                  status: r.status,
                  version: r.version,
                }}
              />
            </article>
          ))}
        </div>
        {pages > 1 && (
          <nav className="flex justify-center gap-5 text-label-lg">
            {page > 1 && <Link href={link(page - 1)}>Previous</Link>} Page{" "}
            {page} of {pages}{" "}
            {page < pages && <Link href={link(page + 1)}>Next</Link>}
          </nav>
        )}
        <Actions />
      </main>
    </>
  );
}
