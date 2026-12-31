"use client";
import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import {
  MapPinOff,
  Crosshair,
  Plus,
  Minus,
  Globe,
  List,
  Map as MapIcon,
  SlidersHorizontal,
} from "lucide-react";
import { Product } from "@/features/marketplace/Marketplace";
import { href, type Filters } from "@/features/marketplace/query";
import { readMap, world, type Pin, type Bounds } from "./query";
import { useCanvas } from "./useCanvas";
import { useListings } from "./useListings";
import Preview from "./Preview";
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
export default function GlobalMap({ provider }: { provider: string }) {
  const params = useSearchParams();
  const state = readMap(new URLSearchParams(params.toString()));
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
  );
  const items = results.data?.items ?? none;
  const selected =
    items.find((x) => x.slug === material) ??
    (focused?.slug === material ? focused : undefined);
  function toggle() {
    setOpen(false);
    change({ view: list ? undefined : "list" });
  }
  function clear() {
    setFocused(undefined);
    setFocus(undefined);
    message("");
    change({ material: undefined }, false);
  }
  function pick(slug: string) {
    setFocused(undefined);
    message("");
    change({ material: slug });
  }
  const map = useCanvas(
    items,
    selected,
    (b, camera) => {
      setBounds(b);
      change({ viewpoint: camera ?? undefined }, false);
    },
    pick,
    () => {
      message("Several pickups overlap. Choose a material from this area.");
      change({ view: "list" });
    },
  );
  useEffect(() => {
    function restore() {
      const s = readMap(new URLSearchParams(location.search));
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
  }, [map.move]);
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
  const busy = target.busy || results.busy || (!bounds && !map.error);
  const feedback = invalid
    ? "Invalid map link. Clear the filters to continue."
    : target.error ||
      results.error ||
      notice ||
      (!list && map.error) ||
      (!busy && results.data && !items.length && !selected
        ? Object.keys(filters).length?"No materials match these filters.":"No materials match this area."
        : "");
  const button =
    "p-2.5 bg-surface-card rounded border border-border shadow-sm text-primary hover:bg-surface-subtle";
  return (
    <main className="relative h-[calc(100dvh-4rem)] min-h-[430px] overflow-hidden bg-surface-subtle">
      <h1 className="sr-only">Explore material pickup locations</h1>
      <div
        ref={map.container}
        aria-label="Interactive material pickup map"
        className={"absolute inset-0 " + (list ? "invisible" : "")}
      />
      <div
        className={
          "absolute z-10 top-3 left-3 right-3 lg:top-4 lg:left-80 flex gap-2 items-start " +
          (selected && !list ? "lg:right-[22rem] xl:right-96" : "lg:right-5")
        }
      >
        <div className="min-w-0 flex-1 max-w-2xl">
          <div className="flex gap-1 items-center">
            <SearchBar filters={filters} apply={apply} />
            <button
              aria-label="Show filters"
              className={button + " lg:hidden"}
              onClick={() => setOpen(true)}
            >
              <SlidersHorizontal size={19} />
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
          <div className="flex flex-wrap gap-1 mt-2">
            <span
              role="status"
              className="rounded shadow-sm px-3 py-1 bg-surface-card text-label-md"
            >
              {busy
                ? "Loading materials…"
                : items.length +
                  (results.data?.truncated ? "+" : "") +
                  " materials in view"}
              {selected?.preview && " · Public pin preview"}
              {results.data?.truncated && " · Zoom in to see more"}
            </span>
          </div>
          {feedback && (
            <div
              className="bg-surface-card p-3 mt-2 rounded shadow-sm text-body-sm flex flex-wrap gap-2 items-center"
              role="status"
            >
              <MapPinOff size={18} aria-hidden/><strong>{feedback}</strong>
              {!invalid&&!notice&&!target.error&&!results.error&&!map.error&&<span>Zoom out or move to another area.</span>}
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
              ) : !notice&&!invalid&&!Object.keys(filters).length ? (
                <button className="underline" onClick={()=>map.move(0,20,1)}>Show world</button>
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
        close={() => setOpen(false)}
        move={(x, y, z) => {
          clear();
          map.move(x, y, z);
          if (list) toggle();
        }}
      />
      {list ? (
        <section
          aria-label="Materials in view"
          className="absolute inset-x-3 lg:left-80 bottom-3 top-28 overflow-y-auto grid gap-4 content-start sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
        >
          {items.map((item, index) => (
            <Product eager={index < 4} key={item.id} item={item} />
          ))}
        </section>
      ) : (
        <>
          {selected && <Preview item={selected} close={clear} />}
          <div
            className={
              "absolute flex flex-col gap-1.5 z-10 right-3 lg:right-auto lg:left-80 lg:top-auto lg:bottom-10 " +
              (selected ? "top-28" : "bottom-10")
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
