"use client";
import dynamic from "next/dynamic";
import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { coordinates, placeSchema, type Point, type Place } from "./schema";
const MapCanvas = dynamic(() => import("./MapCanvas"), {
  ssr: false,
  loading: () => (
    <div className="h-80 bg-surface-subtle grid place-items-center">
      Loading map…
    </div>
  ),
});
export function MapPreview({
  point,
  pickup = false,
}: {
  point: Point;
  pickup?: boolean;
}) {
  return <MapCanvas pickup={pickup} point={point} />;
}
export default function LocationPicker({
  initial,
  onConfirm,
  manualAddress,
  error,
  pickup = false,
  photon,
}: {
  pickup?: boolean;
  photon: boolean;
  initial: Point | null;
  onConfirm: (p: Point | null) => void;
  manualAddress: string;
  error: string;
}) {
  const [point, setPoint] = useState(initial);
  const [fields, setFields] = useState({
    latitude: initial?.latitude.toString() ?? "",
    longitude: initial?.longitude.toString() ?? "",
  });
  const [confirmed, setConfirmed] = useState(!!initial);
  const [query, setQuery] = useState("");
  const [label, setLabel] = useState("");
  const [notice, setNotice] = useState("");
  const [options, setOptions] = useState<Place[]>([]);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const active = useRef<AbortController | null>(null);
  function cancel() {
    clearTimeout(timer.current);
    active.current?.abort();
  }
  useEffect(() => () => cancel(), []);
  function lookup(input: Point | { text: string }) {
    cancel();
    setOptions([]);
    setNotice("");
    setBusy(true);
    const controller = new AbortController();
    active.current = controller;
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch("/api/company/geocode", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
          signal: controller.signal,
        });
        const data = await res.json();
        if (controller.signal.aborted) return;
        if (!res.ok) {
          setNotice(data.message);
          return;
        }
        const places = placeSchema.array().parse(data);
        if (!places.length)
          setNotice(
            "No matching address found. Try another search or select the pin manually.",
          );
        else if ("text" in input) setOptions(places);
        else setLabel(places[0].address);
      } catch {
        if (!controller.signal.aborted)
          setNotice(
            "Address lookup failed. You can select a location manually.",
          );
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }, 450);
  }
  function search() {
    if (query.trim().length < 3) {
      setNotice("Enter at least three characters.");
      return;
    }
    lookup({ text: query });
  }
  function choose(p: Point, address = "") {
    cancel();
    setBusy(false);
    setOptions([]);
    setNotice("");
    setLabel(address);
    setFields({ latitude: String(p.latitude), longitude: String(p.longitude) });
    setPoint(p);
    setConfirmed(false);
    onConfirm(null);
    if (!address) lookup(p);
  }
  function enter(name: "longitude" | "latitude", value: string) {
    cancel();
    setBusy(false);
    setOptions([]);
    setLabel("");
    setNotice("");
    const next = { ...fields, [name]: value };
    setFields(next);
    const parsed = coordinates.safeParse({
      latitude: Number(next.latitude),
      longitude: Number(next.longitude),
    });
    const valid =
      parsed.success && next.latitude.trim() && next.longitude.trim()
        ? parsed.data
        : null;
    setPoint(valid);
    setConfirmed(false);
    onConfirm(null);
    if (valid) lookup(valid);
  }
  return (
    <section className="company-panel location-picker">
      <div className="border-b border-border pb-3">
        <h2 className="text-headline-sm">
          {pickup
            ? "Material Pickup Location"
            : "Company Headquarters Location"}
        </h2>
        <p className="text-body-sm text-text-secondary">
          {pickup
            ? "Select the physical collection point for this material."
            : "Choose the registered office. Material pickup locations are set separately."}{" "}
          Searches and pin coordinates are sent to{" "}
          {photon ? "Photon" : "Geoapify"} for address lookup.
        </p>
      </div>
      <div className="flex gap-2">
        <label className="relative flex items-center min-w-0 flex-1">
          <Search size={16} className="absolute left-3 text-text-muted" />
          <input
            type="search"
            aria-label={pickup ? "Pickup search" : "Headquarters search"}
            className="company-input !pl-9"
            placeholder="Address, city or place"
            value={query}
            maxLength={250}
            onChange={(e) => {
              cancel();
              setBusy(false);
              setOptions([]);
              setQuery(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                search();
              }
            }}
          />
        </label>
        <button
          type="button"
          className="bg-navy text-white text-label-lg px-4 rounded"
          onClick={search}
        >
          Search
        </button>
      </div>
      {!!options.length && (
        <ul className="divide-y border rounded border-border">
          {options.map((o, i) => (
            <li key={i}>
              <button
                type="button"
                className="text-left p-3 w-full hover:bg-surface-subtle text-body-md"
                onClick={() => {
                  choose(
                    { latitude: o.latitude, longitude: o.longitude },
                    o.address,
                  );
                  setQuery(o.address);
                }}
              >
                {o.address}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p role="status" className="text-body-sm text-text-secondary">
        {busy
          ? "Looking up address…"
          : notice || "Click the map, drag the pin or enter coordinates."}{" "}
        {photon ? (
          <a
            target="_blank"
            rel="noreferrer"
            className="underline"
            href="https://photon.komoot.io/"
          >
            Photon demo · OpenStreetMap
          </a>
        ) : (
          <a
            href="https://www.geoapify.com/"
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            Powered by Geoapify
          </a>
        )}
      </p>
      <MapCanvas pickup={pickup} point={point} onMove={(p) => choose(p)} />
      <div className="grid grid-cols-2 gap-3">
        {(["latitude", "longitude"] as const).map((n) => (
          <label key={n} className="text-label-md capitalize">
            {n}
            <input
              aria-label={n}
              className="company-input mt-1 font-mono"
              type="number"
              min={n === "latitude" ? -90 : -180}
              max={n === "latitude" ? 90 : 180}
              step="any"
              value={fields[n]}
              onChange={(e) => enter(n, e.target.value)}
            />
          </label>
        ))}
      </div>
      <div className="rounded bg-surface-subtle p-4">
        <p className="text-label-md">
          {pickup ? "Selected pickup address" : "Selected headquarters address"}
        </p>
        <p className="text-body-md text-text-secondary">
          {label ||
            manualAddress ||
            (pickup
              ? "Enter the pickup city, state and country."
              : "Enter the business address in your profile.")}
        </p>
      </div>
      <p className="text-body-sm text-text-secondary">
        {pickup
          ? "Choose below whether to share a public pin."
          : "Only an approximate map location is public. Your street address stays private."}
      </p>
      {error && !confirmed && (
        <p role="alert" className="text-body-sm text-error">
          {error}
        </p>
      )}
      <button
        type="button"
        disabled={!point || confirmed}
        onClick={() => {
          onConfirm(point);
          setConfirmed(true);
        }}
        className="company-button self-start"
      >
        {confirmed
          ? "Location confirmed"
          : pickup
            ? "Confirm pickup location"
            : "Confirm headquarters location"}
      </button>
    </section>
  );
}
