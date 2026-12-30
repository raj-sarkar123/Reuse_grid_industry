import Link from "next/link";
import { ChevronRight, Globe, Mail, MapPin } from "lucide-react";
export default function MaterialDetail() {
  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md lg:px-gutter-xl py-8 flex flex-col gap-8">
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-2 font-body text-body-sm text-text-secondary"
      >
        <Link href="/marketplace" className="hover:text-primary">
          Marketplace
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span>Metal and Scrap</span>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-on-surface">
          304L Stainless Steel Sheet Offcuts
        </span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-6 flex flex-col gap-3">
          <div className="relative bg-surface-card border border-border rounded-md overflow-hidden">
            <img
              loading="lazy"
              id="main-product-img"
              src="/demo/steel.webp"
              alt="304L Stainless Steel Sheet Offcuts"
              className="w-full h-96 object-cover"
            />
            <div className="absolute top-3 left-3 flex gap-2">
              <span className="px-2.5 py-0.5 rounded-sm bg-navy text-on-navy font-label text-label-sm">
                DEMO LISTING
              </span>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-3">
            <button
              disabled
              title="DEMO preview only"
              type="button"
              className="border-2 border-primary rounded overflow-hidden"
            >
              <img
                loading="lazy"
                src="/demo/steel.webp"
                alt="Stacked sheet steel"
                className="w-full h-20 object-cover"
              />
            </button>
            <button
              disabled
              title="DEMO preview only"
              type="button"
              className="border border-border hover:border-primary rounded overflow-hidden"
            >
              <img
                loading="lazy"
                src="/demo/glass.webp"
                alt="Glass cullet sample"
                className="w-full h-20 object-cover"
              />
            </button>
            <button
              disabled
              title="DEMO preview only"
              type="button"
              className="border border-border hover:border-primary rounded overflow-hidden"
            >
              <img
                loading="lazy"
                src="/demo/rubber.webp"
                alt="Rubber sample"
                className="w-full h-20 object-cover"
              />
            </button>
            <button
              disabled
              title="DEMO preview only"
              type="button"
              className="border border-border hover:border-primary rounded overflow-hidden"
            >
              <img
                loading="lazy"
                src="/demo/wood.webp"
                alt="Plywood sample"
                className="w-full h-20 object-cover"
              />
            </button>
          </div>
        </section>

        <section className="lg:col-span-6 bg-surface-card border border-border rounded-md p-gutter-xl flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-label text-label-md text-primary">
              Metal and Scrap · Austenitic Stainless
            </span>
            <span className="px-2.5 py-0.5 rounded-sm bg-success-container text-on-success-container font-label text-label-sm">
              Available
            </span>
          </div>

          <h1 className="font-headline text-headline-md text-on-surface">
            304L Stainless Steel Sheet Offcuts (2.0mm Gauge)
          </h1>

          <div className="grid grid-cols-2 gap-4 py-4 border-y border-border">
            <div>
              <span className="font-body text-body-sm text-text-secondary">
                Available quantity
              </span>
              <p className="font-headline text-headline-md text-on-surface tabular-nums">
                18.5{" "}
                <span className="font-body text-body-md text-text-secondary">
                  MT
                </span>
              </p>
            </div>
            <div>
              <span className="font-body text-body-sm text-text-secondary">
                Price
              </span>
              <p className="font-headline text-headline-md text-primary tabular-nums">
                $1,420{" "}
                <span className="font-body text-body-sm text-text-secondary">
                  / MT · Negotiable
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <h2 className="font-label text-label-lg text-on-surface">
              Description
            </h2>
            <p className="font-body text-body-md text-text-secondary">
              Clean, burr-free 304L stainless steel sheet offcuts from precision
              laser-cutting lines. Bundled on steel-strapped wooden pallets with
              full heat-number traceability and mill test certificates (MTC).
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 bg-surface border border-border rounded p-4">
            <div>
              <span className="font-label text-label-sm text-text-secondary">
                Condition
              </span>
              <p className="font-body text-body-md text-on-surface">
                Clean Industrial Offcuts
              </p>
            </div>
            <div>
              <span className="font-label text-label-sm text-text-secondary">
                Composition
              </span>
              <p className="font-mono text-mono-md text-on-surface">
                18% Cr · 8% Ni · &lt;0.03% C
              </p>
            </div>
            <div>
              <span className="font-label text-label-sm text-text-secondary">
                Thickness / Finish
              </span>
              <p className="font-body text-body-md text-on-surface">
                2.0 mm · 2B Mill Finish
              </p>
            </div>
            <div>
              <span className="font-label text-label-sm text-text-secondary">
                Listed By
              </span>
              <p className="font-body text-body-md text-on-surface">
                Bharat Steelworks Pvt. Ltd.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <button
              disabled
              title="DEMO preview only"
              type="button"
              className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 rounded bg-primary text-on-primary hover:bg-primary-dark font-label text-label-lg"
            >
              <Mail className="w-4 h-4" aria-hidden="true" />
              <span>Contact Seller</span>
            </button>
            <Link
              href="/listings/demo/edit"
              className="w-full sm:w-auto text-center px-5 py-3 rounded border border-border-strong bg-surface-card hover:bg-surface-subtle font-label text-label-lg text-on-surface"
            >
              Edit Listing
            </Link>
          </div>

          <div
            id="contact-confirm"
            hidden
            className="p-3 rounded bg-success-container text-on-success-container font-body text-body-sm"
          >
            Inquiry modal ready: direct procurement message routed to
            trade@bharatsteelworks.in.
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-5 bg-surface-card border border-border rounded-md p-gutter-lg flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Supplier Company
            </h2>
            <span className="px-2 py-0.5 rounded-sm bg-surface-subtle text-on-surface-subtle font-label text-label-sm">
              Registered HQ
            </span>
          </div>
          <div className="flex items-start gap-4">
            <img
              loading="lazy"
              src="/stitch/company.webp"
              alt="Bharat Steelworks Logo"
              className="w-14 h-14 rounded border border-border object-cover shrink-0"
            />
            <div className="flex flex-col gap-1">
              <h3 className="font-title text-title-md text-on-surface">
                Bharat Steelworks Pvt. Ltd.
              </h3>
              <p className="font-body text-body-sm text-text-secondary">
                Primary Metals &amp; Fabrication
              </p>
              <p className="font-body text-body-sm text-text-secondary">
                HQ: Worli Sea Face, Mumbai, Maharashtra, India
              </p>
            </div>
          </div>
          <p className="font-body text-body-sm text-text-secondary">
            Note: Company headquarters in Mumbai is separate from this
            material&#39;s pickup facility in Pune.
          </p>
          <Link
            href="/company/profile"
            className="self-start px-4 py-2 rounded border border-border-strong bg-surface-card hover:bg-surface-subtle font-label text-label-lg text-on-surface"
          >
            View Company Profile
          </Link>
        </section>

        <section className="lg:col-span-7 bg-surface-card border border-border rounded-md p-gutter-lg flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
            <div>
              <h2 className="font-headline text-headline-sm text-on-surface">
                Material Pickup Location
              </h2>
              <p className="font-body text-body-sm text-text-secondary">
                Sector 4, Chakan Industrial Estate, Pune, Maharashtra, India
              </p>
            </div>
            <Link
              href="/explore"
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary-dark font-label text-label-lg"
            >
              <Globe className="w-4 h-4" aria-hidden="true" />
              <span>View on Global Map</span>
            </Link>
          </div>

          <div className="relative h-56 rounded border border-border bg-surface-subtle overflow-hidden">
            <svg viewBox="0 0 640 240" className="w-full h-full object-cover">
              <rect width="640" height="240" fill="#EBF0EC"></rect>
              <path
                d="M0,90 L640,100"
                stroke="#FFFFFF"
                strokeWidth="5"
                fill="none"
              ></path>
              <path
                d="M260,0 L290,240"
                stroke="#FFFFFF"
                strokeWidth="5"
                fill="none"
              ></path>
              <rect
                x="305"
                y="108"
                width="110"
                height="52"
                rx="4"
                fill="#DCE5DF"
                stroke="#BEC9C1"
              ></rect>
              <text
                x="315"
                y="138"
                fontFamily="Inter, sans-serif"
                fontSize="11"
                fill="#1D2925"
                fontWeight="600"
              >
                Chakan MIDC
              </text>
            </svg>
            <div
              style={{ left: "55%", top: "52%" }}
              className="absolute -translate-x-1/2 -translate-y-full flex flex-col items-center"
            >
              <div className="px-2 py-0.5 rounded-sm bg-primary text-on-primary font-label text-label-sm mb-1">
                Pickup Site
              </div>
              <div className="w-7 h-7 rounded-full bg-primary text-on-primary border-2 border-surface-card flex items-center justify-center">
                <MapPin className="w-3.5 h-3.5" />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-mono-md text-primary tabular-nums">
              Pickup Coordinates: 18.7606° N, 73.8636° E
            </span>
            <span className="font-body text-body-sm text-text-secondary">
              Forklift &amp; 40ft container loading dock available
            </span>
          </div>
        </section>
      </div>
    </main>
  );
}
