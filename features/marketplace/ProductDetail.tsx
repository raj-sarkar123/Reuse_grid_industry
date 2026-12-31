import {StatePanel} from "@/components/StatePanel";
import { MapPreview } from "@/features/company/LocationPicker";
import Gallery from "@/features/listings/Gallery";
import { labels } from "@/features/marketplace/query";
import { CompanyLogo } from "@/features/company/Summary";
import { priceLabel, photoUrl, specLabels } from "@/features/listings/schema";
import type { Listing } from "@/features/listings/schema";
import Link from "next/link";
import Navigation from "@/components/Navigation";
export default function ProductDetail({ item }: { item: Listing }) {
  const c = item.company;
  return (
    <>
      <Navigation active="/materials" />
      <main className="company-shell">
        <Link href="/marketplace" className="text-primary text-label-lg">
          ← Marketplace
        </Link>
        <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
          <section className="company-panel">
            <Gallery
              key={item.slug}
              title={item.title}
              urls={item.photos.map((file) =>
                photoUrl(item.organization_id, item.id, file),
              )}
            />
          </section>
          <div className="flex flex-col gap-6 min-w-0">
            <section className="company-panel">
              <div className="flex justify-between text-label-lg text-primary">
                {item.is_demo && "DEMO · "}
                {item.category}
                <span className="capitalize">{item.status}</span>
              </div>
              <h1 className="text-headline-lg">{item.title}</h1>
              <strong className="text-headline-sm text-primary">
                {priceLabel(item)}
                {item.price === null && " · " + item.currency}
              </strong>
              <p>
                Quantity · {item.quantity} {item.unit}
              </p>
              <p className="capitalize">
                Condition · {labels[item.condition]} ({item.condition})
              </p>
            </section>
            <section className="company-panel">
              <h2 className="text-title-md">Supplier Company</h2>
              <CompanyLogo company={c} />
              <Link
                className="text-headline-sm text-primary"
                href={"/companies/" + c.id}
              >
                {c.name} ↗
              </Link>
              <p>
                {c.industry} · {c.city}, {c.state}, {c.country}
              </p>
              <p className="text-body-md whitespace-pre-line">
                {c.description}
              </p>
              <Link
                className="text-label-lg text-primary"
                href={"/companies/" + c.id}
              >
                View company profile ↗
              </Link>
              <details>
                <summary className="company-button cursor-pointer">
                  Contact Seller
                </summary>
                <div className="grid gap-2 pt-3 text-body-md">
                  {c.email && (
                    <a className="text-primary" href={"mailto:" + c.email}>
                      {c.email}
                    </a>
                  )}
                  {c.phone && (
                    <a className="text-primary" href={"tel:" + c.phone}>
                      {c.phone}
                    </a>
                  )}
                  {!c.email && !c.phone && (
                    <p>
                      The seller has no public contact details. In-app inquiries
                      are coming soon.
                    </p>
                  )}
                </div>
              </details>
            </section>
          </div>
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="company-panel">
            <h2 className="text-headline-sm">Material Specifications</h2>
            <p className="whitespace-pre-line">{item.description}</p>
            <dl>
              {(Object.keys(specLabels) as (keyof typeof specLabels)[]).map(
                (k) =>
                  item.specifications[k] && (
                    <div key={k} className="border-t border-border py-3">
                      <dt className="text-label-lg">{specLabels[k]}</dt>
                      <dd className="whitespace-pre-line text-text-secondary">
                        {item.specifications[k]}
                      </dd>
                    </div>
                  ),
              )}
            </dl>
          </section>
          <section className="company-panel">
            <h2 className="text-headline-sm">Pickup Location</h2>
            <p>
              {item.pickup_city}, {item.pickup_state}, {item.pickup_country}
            </p>
            {item.map_visibility &&
            item.map_visibility !== "hidden" &&
            item.latitude != null &&
            item.longitude != null ? (
              <>
                <MapPreview
                  pickup
                  point={{ latitude: item.latitude, longitude: item.longitude }}
                />
                <p className="text-body-sm">
                  {item.status === "available" &&
                  item.map_visibility === "approximate"
                    ? "Approximate pickup area"
                    : "Pickup pin"}{" "}
                  · {item.latitude}, {item.longitude}
                </p>
                {item.status === "available" && (
                  <Link
                    prefetch={false}
                    className="company-button self-start"
                    href={"/explore?material=" + encodeURIComponent(item.slug)}
                  >
                    View on Global Map
                  </Link>
                )}
              </>
            ) : (
              <StatePanel title="No public pickup pin">The seller keeps the pickup pin private. Use the city and region above to plan your search.</StatePanel>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
