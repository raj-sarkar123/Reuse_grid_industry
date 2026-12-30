import featured from "./featured.demo.json";
import Link from "next/link";
import MaterialCard from "@/components/MaterialCard";
import Footer from "@/components/Footer";
import {
  ArrowRight,
  Disc,
  FileStack,
  Globe,
  Handshake,
  Hexagon,
  Layers,
  MapPin,
  PackagePlus,
  Scissors,
  Square,
  Trees,
  Wheat,
} from "lucide-react";
export default function Landing() {
  return (
    <>
      <main className="flex-1">
        <section className="bg-surface-card border-b border-border">
          <div className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-xl py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 flex flex-col gap-6">
              <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-sm bg-primary-container text-on-primary-container">
                <span className="w-2 h-2 rounded-full bg-primary"></span>
                <span className="font-label text-label-md">
                  Global Industrial Material Exchange
                </span>
              </div>
              <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-on-surface text-balance">
                Turn Industrial Surplus Into New Opportunities.
              </h1>
              <p className="font-body text-body-lg text-text-secondary max-w-prose text-pretty">
                Discover, exchange and source industrial materials from
                companies around the world. One unified B2B account to publish
                surplus lots and procure verified secondary feedstock.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href="/marketplace"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded bg-primary text-on-primary hover:bg-primary-dark transition-colors duration-state-change"
                >
                  <span className="font-label text-label-lg">
                    Explore Marketplace
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/listings/new"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded bg-surface-card text-on-surface border border-border-strong hover:bg-surface-subtle transition-colors duration-state-change"
                >
                  <span className="font-label text-label-lg">
                    List Your Material
                  </span>
                </Link>
              </div>
              <p className="font-body text-body-sm text-text-secondary">
                Tagline: Give Industrial Materials a Second Life.
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="bg-surface border border-border rounded-md overflow-hidden">
                <div className="px-4 py-3 bg-surface-card border-b border-border flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Globe
                      className="w-4 h-4 text-primary"
                      aria-hidden="true"
                    />
                    <span className="font-label text-label-md text-on-surface">
                      Live Pickup Locations Preview
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-sm bg-navy text-on-navy font-label text-label-sm">
                      DEMO
                    </span>
                    <Link
                      href="/explore"
                      className="font-label text-label-md text-primary hover:text-primary-dark"
                    >
                      Open Full Map
                    </Link>
                  </div>
                </div>
                <div className="relative h-80 bg-surface-subtle overflow-hidden">
                  <svg
                    viewBox="0 0 640 360"
                    className="w-full h-full object-cover"
                    aria-label="Global industrial material pickup map preview"
                  >
                    <rect width="640" height="360" fill="#E3ECE8"></rect>

                    <path
                      d="M55,70 L165,65 L195,115 L145,165 L110,165 L75,130 Z"
                      fill="#F7F9F7"
                      stroke="#BEC9C1"
                      strokeWidth="1"
                    ></path>
                    <path
                      d="M145,185 L195,190 L215,245 L175,315 L140,295 L135,230 Z"
                      fill="#F7F9F7"
                      stroke="#BEC9C1"
                      strokeWidth="1"
                    ></path>
                    <path
                      d="M275,65 L355,55 L385,95 L345,130 L280,125 Z"
                      fill="#F7F9F7"
                      stroke="#BEC9C1"
                      strokeWidth="1"
                    ></path>
                    <path
                      d="M275,135 L355,135 L385,185 L355,275 L305,270 L270,195 Z"
                      fill="#F7F9F7"
                      stroke="#BEC9C1"
                      strokeWidth="1"
                    ></path>
                    <path
                      d="M365,70 L535,65 L565,145 L495,195 L425,205 L385,155 Z"
                      fill="#F7F9F7"
                      stroke="#BEC9C1"
                      strokeWidth="1"
                    ></path>
                    <path
                      d="M485,235 L560,235 L575,295 L505,305 Z"
                      fill="#F7F9F7"
                      stroke="#BEC9C1"
                      strokeWidth="1"
                    ></path>

                    <line
                      x1="0"
                      y1="180"
                      x2="640"
                      y2="180"
                      stroke="#D1DDD7"
                      strokeDasharray="4 4"
                    ></line>
                    <line
                      x1="320"
                      y1="0"
                      x2="320"
                      y2="360"
                      stroke="#D1DDD7"
                      strokeDasharray="4 4"
                    ></line>

                    <text
                      x="115"
                      y="112"
                      fontFamily="Inter, sans-serif"
                      fontSize="10"
                      fill="#57615A"
                      fontWeight="500"
                    >
                      Houston
                    </text>
                    <text
                      x="310"
                      y="92"
                      fontFamily="Inter, sans-serif"
                      fontSize="10"
                      fill="#57615A"
                      fontWeight="500"
                    >
                      Rotterdam
                    </text>
                    <text
                      x="435"
                      y="162"
                      fontFamily="Inter, sans-serif"
                      fontSize="10"
                      fill="#57615A"
                      fontWeight="500"
                    >
                      Pune / Mumbai
                    </text>
                    <text
                      x="515"
                      y="128"
                      fontFamily="Inter, sans-serif"
                      fontSize="10"
                      fill="#57615A"
                      fontWeight="500"
                    >
                      Osaka
                    </text>

                    <g transform="translate(135,122)">
                      <circle
                        r="7"
                        fill="#176B4D"
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      ></circle>
                    </g>
                    <g transform="translate(318,98)">
                      <circle
                        r="7"
                        fill="#176B4D"
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      ></circle>
                    </g>
                    <g transform="translate(335,76)">
                      <circle
                        r="6"
                        fill="#38A879"
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      ></circle>
                    </g>
                    <g transform="translate(445,172)">
                      <circle
                        r="11"
                        fill="#104B38"
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      ></circle>
                      <text
                        x="0"
                        y="3.5"
                        textAnchor="middle"
                        fontFamily="Inter, sans-serif"
                        fontSize="9"
                        fill="#FFFFFF"
                        fontWeight="700"
                      >
                        14
                      </text>
                    </g>
                    <g transform="translate(525,134)">
                      <circle
                        r="7"
                        fill="#176B4D"
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      ></circle>
                    </g>
                  </svg>

                  <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-80 bg-surface-card border border-border rounded p-3 flex items-center gap-3">
                    <img
                      loading="lazy"
                      src="/demo/steel.webp"
                      alt="304L Stainless Steel Offcuts"
                      className="w-14 h-14 rounded-sm object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-label-sm text-primary">
                          Pune Pickup Hub
                        </span>
                        <span className="font-mono text-body-sm text-text-secondary tabular-nums">
                          18.5 MT
                        </span>
                      </div>
                      <p className="font-title text-body-md font-semibold text-on-surface truncate">
                        304L Stainless Steel Offcuts
                      </p>
                      <p className="font-body text-body-sm text-text-secondary tabular-nums">
                        $1,420 / MT · Bharat Steelworks
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-xl py-10">
          <div className="flex items-center justify-between mb-4">
            <span className="font-label text-label-md text-text-secondary">
              Platform Snapshot
            </span>
            <span className="px-2 py-0.5 rounded-sm bg-navy text-on-navy font-label text-label-sm">
              DEMO METRICS
            </span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-surface-card border border-border rounded-md p-gutter-lg flex flex-col gap-1">
              <span className="font-body text-body-sm text-text-secondary">
                Available material listings
              </span>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                1,284
              </span>
            </div>
            <div className="bg-surface-card border border-border rounded-md p-gutter-lg flex flex-col gap-1">
              <span className="font-body text-body-sm text-text-secondary">
                Registered companies
              </span>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                418
              </span>
            </div>
            <div className="bg-surface-card border border-border rounded-md p-gutter-lg flex flex-col gap-1">
              <span className="font-body text-body-sm text-text-secondary">
                Countries represented
              </span>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                34
              </span>
            </div>
            <div className="bg-surface-card border border-border rounded-md p-gutter-lg flex flex-col gap-1">
              <span className="font-body text-body-sm text-text-secondary">
                Material categories
              </span>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                8
              </span>
            </div>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-xl py-10">
          <div className="flex items-end justify-between mb-6">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                Popular material categories
              </h2>
              <p className="font-body text-body-md text-text-secondary">
                Browse verified surplus streams by industrial classification.
              </p>
            </div>
            <Link
              href="/marketplace"
              className="font-label text-label-lg text-primary hover:text-primary-dark"
            >
              View all categories
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Link
              href="/marketplace"
              className="bg-surface-card border border-border hover:border-primary rounded-md p-4 flex items-center gap-3 transition-colors duration-state-change"
            >
              <div className="w-10 h-10 rounded bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <Layers className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-label text-label-lg text-on-surface">
                  Metal and Scrap
                </p>
                <p className="font-body text-body-sm text-text-secondary tabular-nums">
                  312 lots
                </p>
              </div>
            </Link>
            <Link
              href="/marketplace"
              className="bg-surface-card border border-border hover:border-primary rounded-md p-4 flex items-center gap-3 transition-colors duration-state-change"
            >
              <div className="w-10 h-10 rounded bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <Hexagon className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-label text-label-lg text-on-surface">
                  Plastic and Polymer
                </p>
                <p className="font-body text-body-sm text-text-secondary tabular-nums">
                  248 lots
                </p>
              </div>
            </Link>
            <Link
              href="/marketplace"
              className="bg-surface-card border border-border hover:border-primary rounded-md p-4 flex items-center gap-3 transition-colors duration-state-change"
            >
              <div className="w-10 h-10 rounded bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <Scissors className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-label text-label-lg text-on-surface">
                  Textile and Fabric
                </p>
                <p className="font-body text-body-sm text-text-secondary tabular-nums">
                  164 lots
                </p>
              </div>
            </Link>
            <Link
              href="/marketplace"
              className="bg-surface-card border border-border hover:border-primary rounded-md p-4 flex items-center gap-3 transition-colors duration-state-change"
            >
              <div className="w-10 h-10 rounded bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <Trees className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-label text-label-lg text-on-surface">
                  Wood and Timber
                </p>
                <p className="font-body text-body-sm text-text-secondary tabular-nums">
                  139 lots
                </p>
              </div>
            </Link>
            <Link
              href="/marketplace"
              className="bg-surface-card border border-border hover:border-primary rounded-md p-4 flex items-center gap-3 transition-colors duration-state-change"
            >
              <div className="w-10 h-10 rounded bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <FileStack className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-label text-label-lg text-on-surface">
                  Paper and Cardboard
                </p>
                <p className="font-body text-body-sm text-text-secondary tabular-nums">
                  118 lots
                </p>
              </div>
            </Link>
            <Link
              href="/marketplace"
              className="bg-surface-card border border-border hover:border-primary rounded-md p-4 flex items-center gap-3 transition-colors duration-state-change"
            >
              <div className="w-10 h-10 rounded bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <Disc className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-label text-label-lg text-on-surface">
                  Rubber
                </p>
                <p className="font-body text-body-sm text-text-secondary tabular-nums">
                  94 lots
                </p>
              </div>
            </Link>
            <Link
              href="/marketplace"
              className="bg-surface-card border border-border hover:border-primary rounded-md p-4 flex items-center gap-3 transition-colors duration-state-change"
            >
              <div className="w-10 h-10 rounded bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <Square className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-label text-label-lg text-on-surface">
                  Glass
                </p>
                <p className="font-body text-body-sm text-text-secondary tabular-nums">
                  112 lots
                </p>
              </div>
            </Link>
            <Link
              href="/marketplace"
              className="bg-surface-card border border-border hover:border-primary rounded-md p-4 flex items-center gap-3 transition-colors duration-state-change"
            >
              <div className="w-10 h-10 rounded bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <Wheat className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-label text-label-lg text-on-surface">
                  Agricultural By-products
                </p>
                <p className="font-body text-body-sm text-text-secondary tabular-nums">
                  97 lots
                </p>
              </div>
            </Link>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-xl py-10">
          <div className="flex items-end justify-between mb-6">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                Featured material listings
              </h2>
              <p className="font-body text-body-md text-text-secondary">
                High-volume industrial lots ready for immediate dispatch.
              </p>
            </div>
            <Link
              href="/marketplace"
              className="font-label text-label-lg text-primary hover:text-primary-dark"
            >
              Browse all materials
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {featured.map((item) => (
              <MaterialCard key={item.title} item={item} featured />
            ))}
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-xl py-8">
          <h2 className="font-headline text-headline-md text-on-surface mb-4">
            Recently added materials
          </h2>
          <div className="bg-surface-card border border-border rounded-md divide-y divide-border">
            <Link
              href="/materials/demo"
              className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-surface transition-colors"
            >
              <div className="flex items-center gap-4 min-w-0">
                <img
                  loading="lazy"
                  src="/demo/wood.webp"
                  alt="Birch Plywood Offcuts"
                  className="w-14 h-14 rounded-sm object-cover shrink-0"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-title text-title-md text-on-surface">
                      18mm Baltic Birch Plywood Offcuts
                    </span>
                    <span className="px-2 py-0.5 rounded-sm bg-navy text-on-navy font-label text-label-sm">
                      DEMO
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-text-secondary">
                    Wood and Timber · Rotterdam, Netherlands · NordHolz
                    Logistics
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-6">
                <span className="font-mono text-mono-md text-on-surface tabular-nums">
                  12.0 m³
                </span>
                <span className="font-label text-label-lg text-primary tabular-nums">
                  $340 / m³
                </span>
              </div>
            </Link>

            <Link
              href="/materials/demo"
              className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-surface transition-colors"
            >
              <div className="flex items-center gap-4 min-w-0">
                <img
                  loading="lazy"
                  src="/demo/rubber.webp"
                  alt="EPDM Rubber Sheeting"
                  className="w-14 h-14 rounded-sm object-cover shrink-0"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-title text-title-md text-on-surface">
                      Vulcanized EPDM Sheet Trim Rolls
                    </span>
                    <span className="px-2 py-0.5 rounded-sm bg-navy text-on-navy font-label text-label-sm">
                      DEMO
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-text-secondary">
                    Rubber · Chennai, Tamil Nadu, India · Deccan Elastomers
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-6">
                <span className="font-mono text-mono-md text-on-surface tabular-nums">
                  7.8 MT
                </span>
                <span className="font-label text-label-lg text-primary tabular-nums">
                  $760 / MT
                </span>
              </div>
            </Link>

            <Link
              href="/materials/demo"
              className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-surface transition-colors"
            >
              <div className="flex items-center gap-4 min-w-0">
                <img
                  loading="lazy"
                  src="/demo/glass.webp"
                  alt="Clear Flat Glass Cullet"
                  className="w-14 h-14 rounded-sm object-cover shrink-0"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-title text-title-md text-on-surface">
                      Sorted Clear Float Glass Cullet
                    </span>
                    <span className="px-2 py-0.5 rounded-sm bg-navy text-on-navy font-label text-label-sm">
                      DEMO
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-text-secondary">
                    Glass · Osaka, Japan · Kansai Glassworks Co.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-6">
                <span className="font-mono text-mono-md text-on-surface tabular-nums">
                  42.0 MT
                </span>
                <span className="font-label text-label-lg text-primary tabular-nums">
                  $95 / MT
                </span>
              </div>
            </Link>
          </div>
        </section>

        <section
          id="how-it-works"
          className="bg-surface-card border-t border-border mt-10"
        >
          <div className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-xl py-16">
            <div className="max-w-2xl mb-10">
              <h2 className="font-headline text-headline-lg text-on-surface mb-2">
                How ReUseGrid works
              </h2>
              <p className="font-body text-body-lg text-text-secondary">
                One unified company account lets your operations team both
                monetize surplus and source secondary materials.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-3">
                <div className="w-10 h-10 rounded bg-primary text-on-primary flex items-center justify-center">
                  <PackagePlus className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="font-headline text-headline-sm text-on-surface">
                  Companies publish available materials
                </h3>
                <p className="font-body text-body-md text-text-secondary">
                  List surplus metals, polymers, or by-products with technical
                  specs and an exact map-pinned pickup location.
                </p>
              </div>
              <div className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-3">
                <div className="w-10 h-10 rounded bg-primary text-on-primary flex items-center justify-center">
                  <MapPin className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="font-headline text-headline-sm text-on-surface">
                  Other companies discover them
                </h3>
                <p className="font-body text-body-md text-text-secondary">
                  Procurement teams filter by grade, quantity, pricing model,
                  and proximity on the global interactive map.
                </p>
              </div>
              <div className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-3">
                <div className="w-10 h-10 rounded bg-primary text-on-primary flex items-center justify-center">
                  <Handshake className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="font-headline text-headline-sm text-on-surface">
                  Buyers contact suppliers directly
                </h3>
                <p className="font-body text-body-md text-text-secondary">
                  Connect directly with verified industrial companies to
                  negotiate logistics, inspection, and dispatch.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
