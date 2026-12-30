import Link from "next/link";
import {
  ArrowRight,
  Crosshair,
  MapPinOff,
  Minus,
  Package,
  Plus,
  Search,
  SlidersHorizontal,
} from "lucide-react";
export default function GlobalMap() {
  return (
    <main className="flex-1 relative lg:min-h-[760px] bg-surface-subtle overflow-hidden flex flex-col">
      <div className="map-canvas">
        <svg
          preserveAspectRatio="none"
          viewBox="0 0 1280 760"
          className="w-full h-full object-cover select-none"
          aria-label="DEMO global industrial material pickup map"
        >
          <rect width="1280" height="760" fill="#DCE7E4"></rect>

          <path
            d="M90,115 L310,95 L370,210 L260,320 L175,320 L110,220 Z"
            fill="#F7F9F7"
            stroke="#BEC9C1"
            strokeWidth="1.2"
          ></path>
          <path
            d="M265,365 L375,375 L415,520 L330,680 L255,630 L245,460 Z"
            fill="#F7F9F7"
            stroke="#BEC9C1"
            strokeWidth="1.2"
          ></path>
          <path
            d="M525,95 L700,85 L750,185 L665,245 L535,235 Z"
            fill="#F7F9F7"
            stroke="#BEC9C1"
            strokeWidth="1.2"
          ></path>
          <path
            d="M525,255 L700,260 L755,390 L690,590 L585,575 L515,395 Z"
            fill="#F7F9F7"
            stroke="#BEC9C1"
            strokeWidth="1.2"
          ></path>
          <path
            d="M720,105 L1120,95 L1185,295 L1030,415 L860,435 L765,310 Z"
            fill="#F7F9F7"
            stroke="#BEC9C1"
            strokeWidth="1.2"
          ></path>
          <path
            d="M985,490 L1145,495 L1175,620 L1025,645 Z"
            fill="#F7F9F7"
            stroke="#BEC9C1"
            strokeWidth="1.2"
          ></path>

          <line
            x1="0"
            y1="380"
            x2="1280"
            y2="380"
            stroke="#C9D6D0"
            strokeDasharray="6 6"
          ></line>
          <line
            x1="640"
            y1="0"
            x2="640"
            y2="760"
            stroke="#C9D6D0"
            strokeDasharray="6 6"
          ></line>

          <text
            x="195"
            y="210"
            fontFamily="Inter, sans-serif"
            fontSize="13"
            fill="#57615A"
            fontWeight="600"
          >
            UNITED STATES
          </text>
          <text
            x="580"
            y="150"
            fontFamily="Inter, sans-serif"
            fontSize="12"
            fill="#57615A"
            fontWeight="600"
          >
            NORTHERN EUROPE
          </text>
          <text
            x="865"
            y="335"
            fontFamily="Inter, sans-serif"
            fontSize="13"
            fill="#57615A"
            fontWeight="600"
          >
            INDIA
          </text>
          <text
            x="1080"
            y="245"
            fontFamily="Inter, sans-serif"
            fontSize="12"
            fill="#57615A"
            fontWeight="600"
          >
            JAPAN
          </text>
          <text
            x="875"
            y="388"
            fontFamily="Inter, sans-serif"
            fontSize="11"
            fill="#78847E"
          >
            Pune · Chennai · Surat
          </text>
        </svg>

        <div id="map-markers">
          <button
            disabled
            title="DEMO preview only"
            type="button"
            id="pin-pune"
            style={{ left: "69%", top: "47%" }}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary text-on-primary border-2 border-surface-card shadow-md transition-transform duration-state-change scale-110 z-20"
          >
            <Package className="w-3.5 h-3.5" />
            <span className="font-label text-label-sm whitespace-nowrap">
              Pune · $1,420/MT
            </span>
          </button>

          <button
            disabled
            type="button"
            id="pin-surat"
            style={{ left: "66%", top: "42%" }}
            className="absolute -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-primary-dark text-on-primary border-2 border-surface-card flex items-center justify-center font-label text-label-sm tabular-nums hover:scale-110 transition-transform z-10"
            title="Cluster: 6 material pickup locations in Gujarat"
          >
            6
          </button>

          <button
            disabled
            title="DEMO preview only"
            type="button"
            id="pin-chennai"
            style={{ left: "72%", top: "53%" }}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-card text-on-surface border border-primary hover:bg-primary-container transition-transform z-10"
          >
            <span className="w-2 h-2 rounded-full bg-accent"></span>
            <span className="font-label text-label-sm whitespace-nowrap">
              Chennai · 7.8 MT
            </span>
          </button>

          <button
            disabled
            title="DEMO preview only"
            type="button"
            id="pin-gothenburg"
            style={{ left: "49%", top: "18%" }}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-card text-on-surface border border-primary hover:bg-primary-container transition-transform z-10"
          >
            <span className="w-2 h-2 rounded-full bg-accent"></span>
            <span className="font-label text-label-sm whitespace-nowrap">
              Gothenburg · 24 MT
            </span>
          </button>

          <button
            disabled
            title="DEMO preview only"
            type="button"
            id="pin-rotterdam"
            style={{ left: "46%", top: "23%" }}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-card text-on-surface border border-primary hover:bg-primary-container transition-transform z-10"
          >
            <span className="w-2 h-2 rounded-full bg-accent"></span>
            <span className="font-label text-label-sm whitespace-nowrap">
              Rotterdam · 12 m³
            </span>
          </button>

          <button
            disabled
            title="DEMO preview only"
            type="button"
            id="pin-osaka"
            style={{ left: "86%", top: "32%" }}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-card text-on-surface border border-primary hover:bg-primary-container transition-transform z-10"
          >
            <span className="w-2 h-2 rounded-full bg-accent"></span>
            <span className="font-label text-label-sm whitespace-nowrap">
              Osaka · 42 MT
            </span>
          </button>
        </div>
      </div>
      <div className="absolute top-4 left-4 right-4 lg:left-80 lg:right-96 z-20 flex flex-wrap items-center gap-2">
        <div className="flex-1 min-w-[240px] bg-surface-card border border-border rounded-md p-1.5 flex items-center gap-2 shadow-sm">
          <Search className="w-4 h-4 text-text-muted ml-2" />
          <input
            aria-label="Search area"
            id="map-area-search"
            type="search"
            placeholder="Search geographical area, city, or material..."
            className="min-w-0 flex-1 border-0 bg-transparent text-body-md text-on-surface focus:ring-0 p-1"
          />
          <button
            disabled
            title="DEMO preview only"
            type="button"
            className="shrink-0 px-3.5 py-1.5 rounded bg-primary text-on-primary font-label text-label-md"
          >
            Search Area
          </button>
        </div>
        <div className="bg-surface-card border border-border rounded-md px-3 py-2 flex items-center gap-2 shadow-sm">
          <span
            id="map-visible-count"
            className="font-label text-label-md text-on-surface tabular-nums"
          >
            6 pickup locations visible
          </span>
          <span className="px-1.5 py-0.5 rounded-sm bg-navy text-on-navy font-label text-label-sm">
            DEMO
          </span>
        </div>
      </div>

      <aside className="flex mx-4 my-4 lg:m-0 lg:absolute lg:top-4 lg:left-4 lg:w-72 bg-surface-card border border-border rounded-md p-4 flex-col gap-4 z-20 shadow-sm">
        <div className="flex items-center justify-between border-b border-border pb-2.5">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-primary" />
            <h1 className="font-headline text-headline-sm text-on-surface">
              Map Filters
            </h1>
          </div>
          <button
            disabled
            title="DEMO preview only"
            type="button"
            className="font-label text-label-sm text-primary hover:text-primary-dark"
          >
            Clear
          </button>
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-text-secondary">
            Material Category
          </span>
          <select
            id="map-cat"
            className="w-full rounded border border-border-strong bg-surface-card px-2.5 py-1.5 text-body-md text-on-surface"
          >
            <option value="all">All Categories</option>
            <option value="Metal and Scrap">Metal and Scrap</option>
            <option value="Plastic and Polymer">Plastic and Polymer</option>
            <option value="Textile and Fabric">Textile and Fabric</option>
            <option value="Wood and Timber">Wood and Timber</option>
            <option value="Rubber">Rubber</option>
            <option value="Glass">Glass</option>
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-text-secondary">
            Country
          </span>
          <select
            id="map-country"
            className="w-full rounded border border-border-strong bg-surface-card px-2.5 py-1.5 text-body-md text-on-surface"
          >
            <option value="all">Global (All Countries)</option>
            <option value="India">India</option>
            <option value="Sweden">Sweden</option>
            <option value="Netherlands">Netherlands</option>
            <option value="Japan">Japan</option>
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-text-secondary">
            Minimum Quantity (MT)
          </span>
          <input
            type="number"
            placeholder="Any quantity"
            className="w-full rounded border border-border-strong bg-surface-card px-2.5 py-1.5 font-mono text-mono-md text-on-surface"
          />
        </label>

        <div className="pt-2 border-t border-border flex items-center justify-between">
          <span className="font-body text-body-sm text-text-secondary">
            Pins show pickup sites, not HQ
          </span>
          <button
            disabled
            title="DEMO preview only"
            type="button"
            className="font-label text-label-sm text-text-secondary underline"
          >
            Test Empty
          </button>
        </div>
      </aside>

      <aside
        id="map-preview-panel"
        className="relative mx-4 mb-4 lg:mx-0 lg:absolute lg:left-auto lg:top-4 lg:bottom-auto lg:right-4 lg:w-88 bg-surface-card border border-border rounded-md overflow-hidden z-20 shadow-sm"
      >
        <div className="relative">
          <img
            loading="lazy"
            id="preview-img"
            src="/demo/steel.webp"
            alt="Selected material preview"
            className="w-full h-40 object-cover"
          />
          <div className="absolute top-2.5 left-2.5 flex gap-1.5">
            <span className="px-2 py-0.5 rounded-sm bg-success-container text-on-success-container font-label text-label-sm">
              Available
            </span>
            <span className="px-2 py-0.5 rounded-sm bg-navy text-on-navy font-label text-label-sm">
              DEMO
            </span>
          </div>
        </div>
        <div className="p-4 flex flex-col gap-2.5">
          <span
            id="preview-cat"
            className="font-label text-label-sm text-primary"
          >
            Metal and Scrap
          </span>
          <h2
            id="preview-title"
            className="font-title text-title-md text-on-surface"
          >
            304L Stainless Steel Sheet Offcuts
          </h2>
          <p
            id="preview-loc"
            className="font-body text-body-sm text-text-secondary"
          >
            Pickup: Chakan Industrial Estate, Pune, India
          </p>
          <p
            id="preview-coords"
            className="font-mono text-mono-md text-primary tabular-nums"
          >
            18.7606° N, 73.8636° E
          </p>
          <div className="py-2 border-y border-border flex items-center justify-between">
            <span
              id="preview-qty"
              className="font-mono text-mono-md text-on-surface tabular-nums"
            >
              18.5 MT
            </span>
            <span
              id="preview-price"
              className="font-label text-label-lg text-on-surface tabular-nums"
            >
              $1,420 / MT
            </span>
          </div>
          <p
            id="preview-company"
            className="font-body text-body-sm text-text-secondary"
          >
            Supplier: Bharat Steelworks Pvt. Ltd.
          </p>
          <Link
            href="/materials/demo"
            className="w-full mt-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-dark font-label text-label-lg"
          >
            <span>Open Material Details</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </aside>

      <div
        id="map-empty-state"
        hidden
        className="absolute inset-0 bg-surface/80 flex items-center justify-center z-30 p-4"
      >
        <div className="bg-surface-card border border-border rounded-md p-8 max-w-md text-center flex flex-col items-center gap-3 shadow-sm">
          <MapPinOff className="w-8 h-8 text-text-secondary" />
          <h2 className="font-headline text-headline-sm text-on-surface">
            No materials match this area
          </h2>
          <p className="font-body text-body-md text-text-secondary">
            Zoom out or clear active category and country filters to view global
            pickup locations.
          </p>
          <button
            disabled
            title="DEMO preview only"
            type="button"
            className="px-5 py-2 rounded bg-primary text-on-primary font-label text-label-lg"
          >
            Reset Map Filters
          </button>
        </div>
      </div>

      <div className="hidden lg:flex flex-col gap-1.5 absolute bottom-6 right-6 z-20">
        <button
          disabled
          title="DEMO preview only"
          type="button"
          aria-label="Zoom in"
          className="w-10 h-10 rounded bg-surface-card border border-border hover:bg-surface-subtle flex items-center justify-center text-on-surface shadow-sm"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          disabled
          title="DEMO preview only"
          type="button"
          aria-label="Zoom out"
          className="w-10 h-10 rounded bg-surface-card border border-border hover:bg-surface-subtle flex items-center justify-center text-on-surface shadow-sm"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          disabled
          title="DEMO preview only"
          type="button"
          aria-label="Current location"
          className="w-10 h-10 rounded bg-surface-card border border-border hover:bg-surface-subtle flex items-center justify-center text-primary shadow-sm mt-1"
        >
          <Crosshair className="w-4 h-4" />
        </button>
      </div>
    </main>
  );
}
