import MapsLink from "@/components/MapsLink";
import { StatePanel } from "@/components/StatePanel";
import { MapPreview } from "@/features/company/LocationPicker";
import Gallery from "@/features/listings/Gallery";
import { labels } from "@/features/marketplace/query";
import { CompanyLogo } from "@/features/company/Summary";
import { priceLabel, photoUrl, specLabels } from "@/features/listings/schema";
import type { Listing } from "@/features/listings/schema";
import Link from "next/link";
import Navigation from "@/components/Navigation";
import Inquiry from "../messaging/Inquiry";
import { getCurrentUser } from "@/lib/auth/guards";
import { getServerClient } from "@/lib/supabase/server";
export default async function ProductDetail({ item }: { item: Listing }) {
  const user = await getCurrentUser();
  const membership = user
    ? (
        await (
          await getServerClient()
        )
          .from("organization_members")
          .select("organization_id")
          .maybeSingle()
      ).data
    : null;
  const c = item.company;
  return (
    <>
      <Navigation active="/materials" />
      <main className="company-shell detail">
        <Link href="/marketplace" className="text-primary text-label-lg">
          ← Marketplace
        </Link>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <section className="company-panel product-gallery">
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
              <dl className="lot-spec">
                <div>
                  <dt>Quantity</dt>
                  <dd>
                    {item.quantity} {item.unit}
                  </dd>
                </div>
                <div>
                  <dt>Condition</dt>
                  <dd>{labels[item.condition]}</dd>
                </div>
              </dl>
            </section>
            <section className="company-panel">
              <h2 className="kicker">Supplier Company</h2>
              <div className="supplier-line">
                <CompanyLogo company={c} />
                <Link
                  className="text-headline-sm text-primary"
                  href={"/companies/" + c.id}
                >
                  {c.name} ↗
                </Link>
              </div>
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
              {item.status === "available" && (
                <Inquiry
                  access={
                    item.is_demo
                      ? "demo"
                      : !user
                        ? "guest"
                        : !membership
                          ? "setup"
                          : membership.organization_id === c.id
                            ? "self"
                            : "ready"
                  }
                  item={{
                    id: item.id,
                    title: item.title,
                    category: item.category,
                    slug: item.slug,
                    quantity: item.quantity,
                    unit: item.unit,
                    price: item.price,
                    currency: item.currency,
                    pricing_type: item.pricing_type,
                    seller: c.name,
                    sellerId: c.id,
                    image: item.photos[0]
                      ? photoUrl(
                          item.organization_id,
                          item.id,
                          item.photos[0],
                        ) + "?thumb"
                      : null,
                  }}
                />
              )}
              <details>
                <summary className="cursor-pointer text-primary text-label-md">
                  Public contact details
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
                    <p>The seller has no public contact details.</p>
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
                <MapsLink latitude={item.latitude} longitude={item.longitude} />
              </>
            ) : (
              <StatePanel title="No public pickup pin">
                The seller keeps the pickup pin private. Use the city and region
                above to plan your search.
                <MapsLink
                  address={[
                    item.pickup_city,
                    item.pickup_state,
                    item.pickup_country,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                />
              </StatePanel>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
