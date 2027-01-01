"use client";
import { useMemo, useState, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import {
  MapPinOff,
  MapPin,
  Building2,
  Crosshair,
  Plus,
  Minus,
  Globe,
  List,
  Map as MapIcon,
  SlidersHorizontal,
} from "lucide-react";
import AreaList from "./AreaList";
import CompanyCard from "./CompanyCard";
import { href, type Filters } from "@/features/marketplace/query";
import {
  readMap,
  world,
  type Pin,
  type Bounds,
  type Headquarters,
  type Companies,
} from "./query";
import { useCanvas } from "./useCanvas";
import { useListings } from "./useListings";
import Preview from "./Preview";
import { sharesPin } from "./layers";
import { SearchBar, FilterPanel } from "./Filters";

function change(keys: Record<string, string | undefined>, push = true) {
  const url = new URL(location.href);
  for (const [key, v] of Object.entries(keys))
    if (v) url.searchParams.set(key, v);
    else url.searchParams.delete(key);
  if (url.href !== location.href)
    window.history[push ? "pushState" : "replaceState"](null, "", url);
}
const none: Pin[] = [];
const noCompanies: Headquarters[] = [];
export default function GlobalMap({ provider }: { provider: string }) {
  const params = useSearchParams();
  const raw = params.toString();
  const state = useMemo(() => readMap(new URLSearchParams(raw)), [raw]);
  const { filters, list, material, invalid } = state;
  const [open, setOpen] = useState(false);
  const [bounds, setBounds] = useState<Bounds>();
  const [focus, setFocus] = useState(material);
  const [notice, message] = useState("");
  const consent = useRef<HTMLDialogElement>(null);
  const [focused, setFocused] = useState<Pin>();
  const target = useListings(
    focus ? JSON.stringify({ ...world, focus, filters, cap: 1 }) : null,
    0,
  );
  const results = useListings(
    bounds && !focus && !invalid
      ? JSON.stringify({ ...bounds, filters })
      : null,
    400,
    "/api/map",
    JSON.stringify(filters),
  );
  const [companyId, selectCompany] = useState<string>();
  const [materialsVisible, materials] = useState(true);
  const [companiesVisible, companies] = useState(true);
  const offices = useListings<Companies>(
    bounds && !focus && companiesVisible ? JSON.stringify(bounds) : null,
    300,
    "/api/map/companies",
  );
  const companyPins = offices.data?.items ?? noCompanies;
  const items = results.data?.items ?? none;
  const selected =
    items.find((x) => x.slug === material) ??
    (focused?.slug === material ? focused : undefined);
  const scene = useMemo(
    () => ({
      items,
      selected,
      companyId,
      companies: companyPins,
      materialsVisible,
      companiesVisible,
    }),
    [
      items,
      selected,
      companyId,
      companyPins,
      materialsVisible,
      companiesVisible,
    ],
  );
  useEffect(() => {
    if (
      companyId &&
      offices.data &&
      !offices.busy &&
      !companyPins.some((c) => c.id === companyId)
    )
      selectCompany(undefined);
  }, [companyPins, companyId, offices.data, offices.busy]);
  function toggle() {
    setOpen(false);
    message("");
    change({ view: list ? undefined : "list" });
  }
  function clear() {
    selectCompany(undefined);
    setFocused(undefined);
    setFocus(undefined);
    message("");
    change({ material: undefined }, false);
  }
  function pick(slug: string) {
    selectCompany(undefined);
    setFocused(undefined);
    message("");
    change({ material: slug });
  }
  const map = useCanvas(
    scene,
    list,
    (id) => {
      clear();
      selectCompany(id);
    },
    (b, camera) => {
      setBounds(b);
      change({ viewpoint: camera ?? undefined }, false);
    },
    pick,
    () => {
      message("Shared pickup pin. Choose a listing below.");
      change({ view: "list" });
    },
  );
  useEffect(() => {
    function restore() {
      const s = readMap(new URLSearchParams(location.search));
      // History entries differing only by view must not move the camera or reset sources.
      const previous = new URLSearchParams(raw);
      const next = new URLSearchParams(location.search);
      previous.delete("view");
      next.delete("view");
      if (previous.toString() === next.toString()) return;
      selectCompany(undefined);
      if (s.material) materials(true);
      setFocus(s.material);
      setFocused(undefined);
      message("");
      setOpen(false);
      if (!s.material) {
        const [x, y, z] = s.position ?? [15, 20, 1.3];
        map.move(x, y, z);
      }
    }
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [map.move, raw]);
  useEffect(() => {
    if (!focus || !bounds || target.busy || !target.data) return;
    const pin = target.data.items[0];
    if (pin && pin.slug !== focus) return;
    if (!pin && Object.keys(filters).length) {
      change(
        Object.fromEntries(Object.keys(filters).map((k) => [k, undefined])),
        false,
      );
      return;
    }
    if (!pin) {
      message("This material is unavailable or has no public pin.");
      change({ material: undefined }, false);
    } else {
      setFocused(pin);
      map.move(pin.longitude, pin.latitude, pin.precision === "exact" ? 13 : 9);
    }
    setFocus(undefined);
  }, [focus, bounds, target.data, target.busy, map.move, filters]);
  useEffect(() => {
    if (
      !results.busy &&
      results.data &&
      !results.data.truncated &&
      material &&
      !focus &&
      !(
        focused?.preview &&
        bounds &&
        focused.latitude >= bounds.south &&
        focused.latitude <= bounds.north &&
        (bounds.west < bounds.east
          ? focused.longitude >= bounds.west && focused.longitude <= bounds.east
          : focused.longitude >= bounds.west ||
            focused.longitude <= bounds.east)
      ) &&
      !items.some((x) => x.slug === material)
    ) {
      setFocused(undefined);
      change({ material: undefined }, false);
    }
  }, [results.busy, results.data, material, focus, items, focused, bounds]);
  function apply(next: Filters) {
    selectCompany(undefined);
    const url = new URL(href(next), location.origin);
    url.pathname = "/explore";
    for (const key of ["view", "viewpoint"]) {
      const v = params.get(key);
      if (v) url.searchParams.set(key, v);
    }
    setOpen(false);
    message("");
    setFocus(undefined);
    setFocused(undefined);
    if (url.href !== location.href) history.pushState(null, "", url);
  }
  function locate() {
    consent.current?.close();
    if (!navigator.geolocation)
      return message("Location unavailable. Pan the map instead.");
    message("Waiting for your location…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        clear();
        void map.locate(coords.longitude, coords.latitude);
      },
      (err) =>
        message(
          err.code === 1
            ? "Location permission denied. Pan the map instead."
            : err.code === 3
              ? "Location timed out. Try again."
              : "Location unavailable. Pan the map instead.",
        ),
      { timeout: 10000, maximumAge: 0, enableHighAccuracy: false },
    );
  }
  useEffect(() => {
    if (map.error && !bounds) setBounds(world);
  }, [map.error, bounds]);
  const preview = selected || companyId;
  const busy = target.busy || results.busy || (!bounds && !map.error);
  const feedback = invalid
    ? "Invalid map link. Clear the filters to continue."
    : target.error ||
      results.error ||
      notice ||
      (!list && map.error) ||
      (!busy && results.data && !items.length && !selected
        ? Object.keys(filters).length
          ? "No materials match these filters."
          : "No materials match this area."
        : "");
  const listNotice = list && !!notice && feedback === notice;
  const button =
    "p-2.5 bg-surface-card rounded border border-border shadow-sm text-primary hover:bg-surface-subtle";
  return (
    <main
      data-drawer={open || undefined}
      className="atlas relative flex flex-col h-[calc(100dvh-4rem-1px)] min-h-[430px] overflow-hidden bg-surface-subtle"
    >
      <h1 className="sr-only">Explore material pickup locations</h1>
      <div
        ref={map.container}
        aria-label="Interactive material pickup map"
        inert={list}
        className="absolute inset-0"
      />
      {list && (
        <div aria-hidden className="absolute inset-0 bg-surface-subtle" />
      )}
      <div
        className={
          "atlas-toolbar z-10 flex gap-2 items-start " +
          (list
            ? "shrink-0 mx-3 my-3 lg:mt-4"
            : "absolute top-3 left-3 right-3 lg:top-4 lg:left-4 " +
              (preview ? "lg:right-[22rem] xl:right-96" : "lg:right-5"))
        }
      >
        <div className="min-w-0 flex-1 max-w-2xl">
          <div className="flex gap-1 items-center">
            <SearchBar filters={filters} apply={apply} />
            <button
              aria-label="Show filters"
              aria-expanded={open}
              aria-controls="map-drawer"
              className={button + " flex items-center gap-2"}
              onClick={() => setOpen(!open)}
            >
              <SlidersHorizontal size={19} />
              <span className="hidden sm:inline">
                Filters {Object.keys(filters).length || ""}
              </span>
            </button>
            <button
              aria-label={list ? "Map view" : "List view"}
              className={button + " flex gap-1 items-center text-label-lg"}
              onClick={toggle}
            >
              {list ? <MapIcon size={19} /> : <List size={19} />}
              <span className="hidden sm:inline">{list ? "Map" : "List"}</span>
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <span
              role="status"
              key={JSON.stringify(filters) + items.length + busy}
              className="rounded shadow-sm px-3 py-1 bg-surface-card text-label-md"
            >
              {!list && !map.ready && !map.error
                ? "Preparing map…"
                : busy
                  ? results.data
                    ? "Updating materials…"
                    : "Loading materials…"
                  : items.length +
                    (results.data?.truncated ? "+" : "") +
                    " materials in view"}
              {selected?.preview && " · Public pin preview"}
              {results.data?.truncated && " · Zoom in to see more"}
            </span>
            {!list && (
              <div
                role="group"
                aria-label="Map layers"
                className="flex items-center flex-wrap gap-x-2 px-2 py-1 rounded bg-surface-card shadow-sm text-label-md"
              >
                <button
                  aria-label="Material Pickup Location"
                  aria-pressed={materialsVisible}
                  className="inline-flex items-center gap-1 text-primary aria-[pressed=false]:line-through aria-[pressed=false]:text-text-muted"
                  onClick={() => {
                    if (materialsVisible && selected) clear();
                    materials(!materialsVisible);
                  }}
                >
                  <MapPin size={16} />
                  <span className="hidden sm:inline">Material pickup</span>
                  <span className="sm:hidden">Materials</span>
                </button>
                <button
                  aria-label="Company Headquarters"
                  aria-pressed={companiesVisible}
                  className="inline-flex items-center gap-1 text-headquarters aria-[pressed=false]:line-through aria-[pressed=false]:text-text-muted"
                  onClick={() => {
                    selectCompany(undefined);
                    companies(!companiesVisible);
                  }}
                >
                  <Building2 size={16} />
                  <span className="hidden sm:inline">Company headquarters</span>
                  <span className="sm:hidden">Companies</span>
                </button>
              </div>
            )}
            {!list && companiesVisible && offices.error && (
              <span
                role="status"
                className="text-body-sm bg-surface-card rounded px-2 py-1"
              >
                {offices.error}{" "}
                <button className="underline" onClick={offices.retry}>
                  Retry
                </button>
              </span>
            )}
            {!list && offices.data?.truncated && (
              <span className="text-label-md bg-surface-card px-2 py-1 rounded">
                Zoom in for more companies
              </span>
            )}
            {listNotice && (
              <span
                role="status"
                className="flex items-center gap-2 text-body-sm text-text-secondary"
              >
                <List size={16} className="shrink-0" aria-hidden />
                {notice}
                <button className="underline" onClick={() => message("")}>
                  Dismiss
                </button>
              </span>
            )}
          </div>
          {feedback && !listNotice && (
            <div
              className="bg-surface-card p-3 mt-2 rounded shadow-sm text-body-sm flex flex-wrap gap-2 items-center"
              role="status"
            >
              <MapPinOff size={18} aria-hidden />
              <strong>{feedback}</strong>
              {!invalid &&
                !notice &&
                !target.error &&
                !results.error &&
                !map.error && <span>Zoom out or move to another area.</span>}
              {target.error || results.error ? (
                <button
                  className="text-primary underline"
                  onClick={target.error ? target.retry : results.retry}
                >
                  Retry
                </button>
              ) : map.error && !list ? (
                <button onClick={map.retry} className="text-primary underline">
                  Reload map
                </button>
              ) : !notice && !invalid && !Object.keys(filters).length ? (
                <button
                  className="underline"
                  onClick={() => map.move(0, 20, 1)}
                >
                  Show world
                </button>
              ) : notice ? (
                <button className="underline" onClick={() => message("")}>
                  Dismiss
                </button>
              ) : (
                <button
                  className="underline"
                  onClick={() =>
                    invalid ? location.assign("/explore") : apply({})
                  }
                >
                  Clear filters
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      <FilterPanel
        provider={provider}
        filters={filters}
        categories={results.data?.categories ?? []}
        apply={apply}
        open={open}
        close={() => {
          setOpen(false);
          document
            .querySelector<HTMLButtonElement>('[aria-controls="map-drawer"]')
            ?.focus();
        }}
        spanKm={(km) => {
          const view = map.ref.current;
          if (!view) return;
          const lat = (view.getCenter().lat * Math.PI) / 180;
          const width = view.getContainer().clientWidth;
          view.easeTo({
            zoom: Math.log2((40075 * Math.cos(lat) * width) / (512 * km)),
            duration: 400,
          });
          setOpen(false);
          if (list) toggle();
        }}
        move={(x, y, z) => {
          clear();
          map.move(x, y, z);
          if (list) toggle();
        }}
      />
      {companyId && (
        <div hidden={list}>
          <CompanyCard
            key={companyId}
            id={companyId}
            close={() => selectCompany(undefined)}
          />
        </div>
      )}
      {list ? (
        <AreaList items={items} key={JSON.stringify(filters)} />
      ) : (
        <>
          {selected && (
            <Preview
              item={selected}
              close={clear}
              others={
                items.filter(
                  (i) => i.slug !== selected.slug && sharesPin(i, selected),
                ).length
              }
              openList={toggle}
            />
          )}
          <div
            className={
              "atlas-tools absolute flex flex-col gap-1.5 z-10 right-3 lg:right-auto lg:left-4 lg:top-auto lg:bottom-10 " +
              (preview ? "top-40" : "bottom-10")
            }
          >
            <button
              className={button}
              aria-label="Zoom in"
              onClick={() => map.ref.current?.zoomIn()}
            >
              <Plus size={18} />
            </button>
            <button
              className={button}
              aria-label="Zoom out"
              onClick={() => map.ref.current?.zoomOut()}
            >
              <Minus size={18} />
            </button>
            <button
              className={button}
              aria-label="Use current location"
              onClick={() => consent.current?.showModal()}
            >
              <Crosshair size={18} />
            </button>
            <button
              className={button}
              aria-label="Reset map"
              onClick={() => {
                clear();
                map.move(15, 20, 1.3);
              }}
            >
              <Globe size={18} />
            </button>
          </div>
        </>
      )}
      <dialog
        ref={consent}
        className="m-auto rounded-md p-6 w-[90vw] max-w-md backdrop:bg-black/40"
      >
        <h2 className="text-headline-sm">Find materials near you</h2>
        <p className="my-4">
          Your browser will request your location once. The map displays a blue
          pin and requests tiles and materials for the surrounding area. Your
          position stays out of the share link.
        </p>
        <div className="flex justify-end gap-3">
          <button onClick={() => consent.current?.close()}>Cancel</button>
          <button className="company-button" onClick={locate}>
            Use my location
          </button>
        </div>
      </dialog>
    </main>
  );
}
