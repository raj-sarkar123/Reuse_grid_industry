import Link from "next/link";
import { MapPin } from "lucide-react";
export default function EditListing() {
  return (
    <main className="editor flex-1 max-w-5xl w-full mx-auto px-gutter-md lg:px-gutter-xl py-8 flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h1 className="font-headline text-headline-lg text-on-surface">
              Edit Material Listing
            </h1>
            <span className="px-2 py-0.5 rounded-sm bg-navy text-on-navy font-label text-label-sm">
              DEMO
            </span>
          </div>
          <p className="font-body text-body-md text-text-secondary">
            Update specifications, availability status, or pickup coordinates
            for lot #RG-304L-018.
          </p>
        </div>
        <Link
          href="/materials/demo"
          className="px-4 py-2 rounded border border-border-strong bg-surface-card hover:bg-surface-subtle font-label text-label-lg text-on-surface"
        >
          View Public Listing
        </Link>
      </header>

      <fieldset className="flex flex-col gap-6">
        <section className="bg-surface-card border border-border rounded-md p-gutter-lg flex flex-col gap-4">
          <h2 className="font-headline text-headline-sm text-on-surface border-b border-border pb-3">
            Basic Information
          </h2>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">
              Material title
            </span>
            <input
              type="text"
              defaultValue="304L Stainless Steel Sheet Offcuts (2.0mm Gauge)"
              className="w-full rounded border border-border-strong bg-surface-card px-3.5 py-2.5 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">
                Material category
              </span>
              <select
                className="w-full rounded border border-border-strong bg-surface-card px-3.5 py-2.5 text-body-md text-on-surface"
                defaultValue="Metal and Scrap"
              >
                <option>Metal and Scrap</option>
                <option>Plastic and Polymer</option>
                <option>Textile and Fabric</option>
                <option>Wood and Timber</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">
                Subcategory
              </span>
              <input
                type="text"
                defaultValue="Austenitic Stainless Offcuts"
                className="w-full rounded border border-border-strong bg-surface-card px-3.5 py-2.5 text-body-md text-on-surface"
              />
            </label>
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">
              Description
            </span>
            <textarea
              rows={3}
              className="w-full rounded border border-border-strong bg-surface-card px-3.5 py-2.5 text-body-md text-on-surface"
              defaultValue={
                "Clean, burr-free 304L stainless steel sheet offcuts from precision laser-cutting lines. Bundled on steel-strapped wooden pallets with full heat-number traceability and mill test certificates (MTC)."
              }
            />
          </label>
        </section>

        <section className="bg-surface-card border border-border rounded-md p-gutter-lg flex flex-col gap-4">
          <h2 className="font-headline text-headline-sm text-on-surface border-b border-border pb-3">
            Specifications, Pricing &amp; Availability
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">
                Available quantity
              </span>
              <input
                type="number"
                step="0.1"
                defaultValue="18.5"
                className="w-full rounded border border-border-strong bg-surface-card px-3.5 py-2 font-mono text-mono-md text-on-surface tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">
                Unit
              </span>
              <select
                className="w-full rounded border border-border-strong bg-surface-card px-3.5 py-2 text-body-md text-on-surface"
                defaultValue="Metric Tons (MT)"
              >
                <option>Metric Tons (MT)</option>
                <option>Kilograms (kg)</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">
                Price (USD)
              </span>
              <input
                type="number"
                defaultValue="1420"
                className="w-full rounded border border-border-strong bg-surface-card px-3.5 py-2 font-mono text-mono-md text-on-surface tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">
                Availability status
              </span>
              <select
                className="w-full rounded border border-border-strong bg-surface-card px-3.5 py-2 text-body-md text-on-surface"
                defaultValue="Available"
              >
                <option>Available</option>
                <option>Reserved</option>
                <option>Sold</option>
              </select>
            </label>
          </div>
        </section>

        <section className="bg-surface-card border border-border rounded-md p-gutter-lg flex flex-col gap-4">
          <div className="border-b border-border pb-3 flex items-center justify-between">
            <div>
              <h2 className="font-headline text-headline-sm text-on-surface">
                Material Pickup Location
              </h2>
              <p className="font-body text-body-sm text-text-secondary">
                Independent from your Mumbai headquarters.
              </p>
            </div>
            <span className="font-mono text-mono-md text-primary tabular-nums">
              18.7606° N, 73.8636° E
            </span>
          </div>
          <div className="relative h-56 rounded border border-border bg-surface-subtle overflow-hidden">
            <svg viewBox="0 0 800 240" className="w-full h-full object-cover">
              <rect width="800" height="240" fill="var(--base)"></rect>
              <path
                d="M0,100 L800,110"
                stroke="var(--paper)"
                strokeWidth="5"
                fill="none"
              ></path>
              <path
                d="M360,0 L395,240"
                stroke="var(--paper)"
                strokeWidth="5"
                fill="none"
              ></path>
              <rect
                x="405"
                y="118"
                width="110"
                height="52"
                rx="4"
                fill="var(--line)"
                stroke="var(--steel)"
              ></rect>
              <text
                x="415"
                y="148"
                fontFamily="Inter, sans-serif"
                fontSize="11"
                fill="var(--ink)"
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
                Pune Pickup
              </div>
              <div className="w-7 h-7 rounded-full bg-primary text-on-primary border-2 border-surface-card flex items-center justify-center">
                <MapPin className="w-3.5 h-3.5" />
              </div>
            </div>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-4 pb-8">
          <button
            disabled
            title="DEMO preview only"
            type="button"
            className="px-4 py-2.5 rounded border border-error text-error hover:bg-error-container font-label text-label-lg"
          >
            Archive Listing
          </button>
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="px-5 py-2.5 rounded border border-border-strong bg-surface-card hover:bg-surface-subtle font-label text-label-lg text-on-surface"
            >
              Cancel
            </Link>
            <button
              disabled
              title="DEMO preview only"
              className="px-6 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-dark font-label text-label-lg"
            >
              <span>Save Changes</span>
            </button>
          </div>
        </div>
      </fieldset>
    </main>
  );
}
