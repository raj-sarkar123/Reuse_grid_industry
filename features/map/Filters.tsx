"use client";
import { useEffect, useRef, useState } from "react";
import { Search, X, SlidersHorizontal, MapPin } from "lucide-react";
import {
  labels,
  sorts,
  type Filters,
  type Results,
} from "@/features/marketplace/query";
import { currencies, pricing, units } from "@/features/listings/schema";
import type { Place } from "@/features/company/schema";
import { mapFilters } from "./query";
import { request } from "./useListings";
export function FilterPanel({
  filters,
  categories,
  apply,
  provider,
  move,
  spanKm,
  open,
  close,
}: {
  filters: Filters;
  categories: Results["categories"];
  apply: (v: Filters) => void;
  provider: string;
  move: (lng: number, lat: number, zoom: number) => void;
  spanKm: (km: number) => void;
  open: boolean;
  close: () => void;
}) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (open)
      panel.current
        ?.querySelector<HTMLButtonElement>('[aria-label="Close filters"]')
        ?.focus();
  }, [open]);
  const [error, setError] = useState("");
  const [locations, setLocations] = useState<Place[]>([]);
  const [message, notice] = useState("");
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  async function places(text: string) {
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setLocations([]);
    if (text.trim().length < 3)
      return notice("Enter at least three characters.");
    notice("Finding places…");
    try {
      const items = await request<Place[]>(
        JSON.stringify({ text }),
        ctrl.signal,
      );
      if (!ctrl.signal.aborted) {
        setLocations(items);
        notice(items.length ? "" : "No matching places.");
      }
    } catch (e) {
      if (!ctrl.signal.aborted)
        notice(e instanceof Error ? e.message : "Place search unavailable.");
    }
  }
  function select(
    name: keyof Filters,
    label: string,
    values: Record<string, string>,
    empty = "Any",
  ) {
    return (
      <label className="text-label-md">
        {label}
        <select
          name={name}
          className="company-input mt-1"
          defaultValue={filters[name] ?? ""}
        >
          {name !== "sort" && <option value="">{empty}</option>}
          {Object.entries(values).map(([key, v]) => (
            <option key={key} value={key}>
              {v}
            </option>
          ))}
        </select>
      </label>
    );
  }
  function input(name: keyof Filters, placeholder: string, numeric = false) {
    return (
      <input
        name={name}
        aria-label={placeholder}
        className="company-input"
        placeholder={placeholder}
        inputMode={numeric ? "decimal" : "text"}
        maxLength={100}
        defaultValue={filters[name]}
      />
    );
  }
  return (
    <aside
      aria-label="Map filters"
      id="map-drawer"
      ref={panel}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
      className={
        (open ? "flex" : "hidden") +
        " absolute top-3 left-3 right-3 sm:right-auto sm:w-72 lg:top-4 lg:left-4 max-h-[calc(100%-2rem)] z-30 rounded-md bg-surface-card border border-border shadow-md flex-col overflow-hidden p-4"
      }
    >
      <header className="flex gap-2 items-center border-b border-border pb-3">
        <SlidersHorizontal size={17} className="text-primary" />
        <h2 className="text-headline-sm flex-1">Map Filters</h2>
        <button
          onClick={() => apply({})}
          className="text-primary text-label-md"
        >
          Reset
        </button>
        <button aria-label="Close filters" className="p-2" onClick={close}>
          <X size={17} />
        </button>
      </header>
      <div className="min-h-0 overflow-y-auto overscroll-contain grid gap-4 py-4 -mx-4 px-4">
        <form
          className="grid gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            places(String(new FormData(e.currentTarget).get("place")));
          }}
        >
          <div className="flex gap-1">
            <input
              className="company-input"
              name="place"
              placeholder="Go to a place"
              aria-label="Find a place"
              maxLength={150}
            />
            <button className="px-2 text-primary" aria-label="Find place">
              <MapPin size={18} />
            </button>
          </div>
          <p className="text-body-sm text-text-secondary">
            Place search via {provider}
            {provider === "Photon" ? " · OpenStreetMap" : ""}
          </p>
          {message && (
            <p role="status" className="text-body-sm">
              {message}
            </p>
          )}
          {locations.map((p, i) => (
            <button
              className="text-left text-body-sm text-primary"
              key={i}
              type="button"
              onClick={() => {
                move(p.longitude, p.latitude, 10);
                setLocations([]);
                close();
              }}
            >
              {p.address}
            </button>
          ))}
        </form>
        <fieldset className="span-picker">
          <legend>Map width at center</legend>
          {[5, 25, 100, 500].map((km) => (
            <button key={km} type="button" onClick={() => spanKm(km)}>
              {km} km
            </button>
          ))}
        </fieldset>
        <form
          id="map-filters"
          key={JSON.stringify(filters)}
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const values = Object.fromEntries(
              [...new FormData(e.currentTarget)].filter(([, v]) =>
                String(v).trim(),
              ),
            );
            const result = mapFilters.safeParse({
              ...values,
              q: filters.q,
              company: filters.company,
            });
            if (!result.success) {
              const issue = result.error.issues[0];
              setError(
                issue.path.length ? "Check the filter values." : issue.message,
              );
              return;
            }
            setError("");
            apply(result.data);
          }}
        >
          {filters.company && (
            <button
              type="button"
              className="text-label-md text-primary"
              onClick={() => apply({ ...filters, company: undefined })}
            >
              Remove company filter ×
            </button>
          )}
          {select(
            "category",
            "Category",
            Object.fromEntries(categories.map((c) => [c.id, c.name])),
            "All materials",
          )}
          <fieldset className="grid min-w-0 gap-2">
            <legend className="text-label-md mb-1">Pickup location</legend>
            {input("country", "Country")}
            {input("state", "State or region")}
            {input("city", "City")}
          </fieldset>
          <details
            open={
              !!(
                filters.condition ||
                filters.unit ||
                filters.minQty ||
                filters.maxQty
              )
            }
          >
            <summary>Condition and quantity</summary>
            <div className="grid gap-3 mt-3">
              {select("condition", "Condition", labels)}
              {select(
                "unit",
                "Quantity",
                Object.fromEntries(units.map((v) => [v, v])),
                "All units",
              )}
              <div className="grid grid-cols-2 gap-2">
                {input("minQty", "Min quantity", true)}
                {input("maxQty", "Max quantity", true)}
              </div>
            </div>
          </details>
          {select(
            "pricing",
            "Pricing type",
            Object.fromEntries(
              pricing.map((v) => [
                v,
                v === "contact" ? "Contact for price" : v,
              ]),
            ),
          )}
          <details
            open={
              !!(
                filters.currency ||
                filters.maxPrice ||
                filters.minPrice ||
                filters.sort
              )
            }
          >
            <summary className="text-label-md cursor-pointer">
              Price and sorting
            </summary>
            <div className="grid gap-2 mt-2">
              {select(
                "currency",
                "Currency",
                Object.fromEntries(currencies.map((v) => [v, v])),
              )}
              <div className="grid grid-cols-2 gap-2">
                {input("minPrice", "Min price", true)}
                {input("maxPrice", "Max price", true)}
              </div>
              {select("sort", "Sort by", sorts)}
            </div>
          </details>
          {error && (
            <p role="alert" className="text-error text-body-sm">
              {error}
            </p>
          )}
        </form>
      </div>
      <div className="shrink-0 pt-3 border-t border-border">
        <button
          form="map-filters"
          type="submit"
          className="company-button w-full"
        >
          Apply filters
        </button>
      </div>
    </aside>
  );
}
export function SearchBar({
  filters,
  apply,
}: {
  filters: Filters;
  apply: (v: Filters) => void;
}) {
  return (
    <form
      key={filters.q ?? ""}
      className="atlas-search flex min-w-0 flex-1 items-center bg-surface-card rounded border border-border shadow-sm"
      onSubmit={(e) => {
        e.preventDefault();
        const q = String(new FormData(e.currentTarget).get("q")).trim();
        const input = e.currentTarget.elements.namedItem(
          "q",
        ) as HTMLInputElement;
        const next = mapFilters.safeParse({ ...filters, q: q || undefined });
        if (!next.success) {
          input.setCustomValidity("Enter a material or category.");
          input.reportValidity();
          return;
        }
        apply(next.data);
      }}
    >
      <input
        name="q"
        aria-label="Search materials"
        type="search"
        defaultValue={filters.q}
        onChange={(e) => e.target.setCustomValidity("")}
        maxLength={100}
        className="min-w-0 w-full px-3 py-3 text-body-md border-0 bg-transparent rounded"
        placeholder="Search materials"
      />
      <button aria-label="Search" className="text-primary p-3">
        <Search size={19} />
      </button>
    </form>
  );
}
