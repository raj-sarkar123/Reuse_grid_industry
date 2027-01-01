"use client";
import { useEffect, useRef, useState } from "react";
import type { Map as GLMap, Marker } from "maplibre-gl";
import { mapOptions } from "@/features/map/provider";
import { mapPair, type Point } from "./schema";
export default function MapCanvas({
  pickup = false,
  point,
  onMove,
}: {
  pickup?: boolean;
  point: Point | null;
  onMove?: (p: Point) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<GLMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const move = useRef(onMove);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const editable = !!onMove;
  useEffect(() => {
    move.current = onMove;
  }, [onMove]);
  useEffect(() => {
    let disposed = false;
    import("maplibre-gl")
      .then((gl) => {
        if (disposed || !host.current) return;
        gl.setWorkerUrl("/api/map-worker");
        const instance = new gl.Map({
          container: host.current,
          ...mapOptions,
          ...(!pickup &&
          mapOptions.style === "https://tiles.openfreemap.org/styles/positron"
            ? { style: "https://tiles.openfreemap.org/styles/bright" }
            : {}),
          center: [15, 20],
          zoom: 1.6,

          renderWorldCopies: false,
        });
        map.current = instance;
        instance.addControl(
          new gl.NavigationControl({ showCompass: false }),
          "top-right",
        );
        instance.on("error", () => {
          if (!disposed) setFailed(true);
        });
        instance.on("load", () => {
          if (!disposed) setFailed(false);
        });
        const pin = new gl.Marker({ draggable: editable, color: "#00694b" });
        marker.current = pin;
        function select(pos: { lat: number; lng: number }) {
          move.current?.({
            longitude: Number(pos.lng.toFixed(6)),
            latitude: Number(pos.lat.toFixed(6)),
          });
        }
        if (editable) {
          instance.on("click", (e) => select(e.lngLat.wrap()));
          pin.on("dragend", () => select(pin.getLngLat().wrap()));
        }
        setReady(true);
      })
      .catch(() => {
        if (!disposed) setFailed(true);
      });
    return () => {
      disposed = true;
      marker.current?.remove();
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
  }, [editable]);
  useEffect(() => {
    const instance = map.current,
      pin = marker.current;
    if (!ready || !instance || !pin) return;
    if (!point) {
      pin.remove();
      return;
    }
    const center = mapPair(point);
    pin.setLngLat(center).addTo(instance);
    instance.easeTo({
      center,
      zoom: editable ? Math.max(instance.getZoom(), 13) : 8,
      duration: 300,
    });
  }, [point, ready, editable]);
  return (
    <div>
      <div
        ref={host}
        aria-label={
          editable
            ? pickup
              ? "Select pickup on the map"
              : "Select headquarters on the map"
            : pickup
              ? "Material pickup location"
              : "Approximate company headquarters"
        }
        className="h-80 w-full rounded border border-border bg-surface-subtle overflow-hidden"
      />
      {failed && (
        <p role="status" className="text-body-sm text-warning">
          Some map data could not load.{" "}
          {editable ? "You can still enter coordinates." : ""}
        </p>
      )}
    </div>
  );
}
