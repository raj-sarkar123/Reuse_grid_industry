"use client";
import { useEffect, useRef, useState } from "react";
import type { Map as GLMap, Marker } from "maplibre-gl";
import { exploreMapOptions } from "./provider";
import { installLayers, show } from "./layers";
import { readMap, viewport, type Bounds, type Pin } from "./query";
export function useCanvas(
  items: Pin[],
  selected: Pin | undefined,
  onMove: (b: Bounds, position: string | null) => void,
  onPick: (slug: string) => void,
  overlap: () => void,
) {
  const container = useRef<HTMLDivElement>(null);
  const ref = useRef<GLMap | null>(null);
  const user = useRef<Marker | null>(null);
  const privateView = useRef(false);
  const [ready, setReady] = useState(false);
  const [error, fail] = useState("");
  const [instance, setInstance] = useState(0);
  const events = useRef({ onMove, onPick, overlap });
  useEffect(() => {
    events.current = { onMove, onPick, overlap };
  });
  useEffect(() => {
    let dead = false;
    let timeout: ReturnType<typeof setTimeout>;
    const fallback = () => {
      if (!dead) fail("Map unavailable. Use List view or reload.");
    };
    import("maplibre-gl")
      .then((gl) => {
        if (dead || !container.current) return;
        gl.setWorkerUrl("/api/map-worker");
        const map = new gl.Map({
          ...exploreMapOptions,
          container: container.current,
          center: [15, 20],
          zoom: 1.3,
          maxZoom: 20,
          dragRotate: false,
          touchPitch: false,
        });
        ref.current = map;
        const update = () => {
          const b = map.getBounds(),
            center = map.getCenter().wrap();
          events.current.onMove(
            viewport(b.getWest(), b.getSouth(), b.getEast(), b.getNorth()),
            privateView.current
              ? null
              : [
                  center.lng.toFixed(5),
                  center.lat.toFixed(5),
                  map.getZoom().toFixed(3),
                ].join(","),
          );
        };
        const params = new URLSearchParams(location.search);
        const parts = readMap(params).position;
        if (parts) map.jumpTo({ center: [parts[0], parts[1]], zoom: parts[2] });
        map.on("moveend", update);
        update();
        timeout = setTimeout(fallback, 15000);
        map.on("error", () => {
          if (!dead)
            fail(
              "Some map tiles could not load. List view is still available.",
            );
        });
        map.once("style.load", async () => {
          if (dead) return;
          clearTimeout(timeout);
          try {
            await installLayers(
              map,
              (s) => events.current.onPick(s),
              () => events.current.overlap(),
              ()=>dead,
            );
            if(!dead)setReady(true);
          } catch {
            fallback();
          }
        });
        map.once("load", () => {
          if (!dead) fail("");
        });
      })
      .catch(fallback);
    return () => {
      dead = true;
      clearTimeout(timeout);
      user.current?.remove();
      user.current = null;
      ref.current?.remove();
      ref.current = null;
    };
  }, [instance]);
  useEffect(() => {
    if (ready && ref.current) show(ref.current, items, selected);
  }, [ready, items, selected]);
  // Keep the selected marker visible above the mobile sheet and between desktop panels.
  useEffect(() => {
    const map = ref.current;
    if (!map || !ready || !selected) return;
    function reveal() {
      if (!map || !selected) return;
      const { clientWidth: w, clientHeight: h } = map.getContainer();
      const at = map.project([selected.longitude, selected.latitude]);
      const x = w >= 1024 ? (w + 304 - 352) / 2 : w / 2;
      const y = w >= 1024 ? h / 2 : Math.max(120, h * 0.32);
      if (Math.abs(at.x - x) > 2 || Math.abs(at.y - y) > 2)
        map.panBy([at.x - x, at.y - y], { duration: 0 });
    }
    reveal();
    map.on("resize", reveal);
    return () => {
      map.off("resize", reveal);
    };
  }, [ready, selected?.slug]);
  function move(lon: number, lat: number, zoom: number, personal = false) {
    privateView.current = personal;
    if (!personal) {
      user.current?.remove();
      user.current = null;
    }
    ref.current?.jumpTo({ center: [lon, lat], zoom });
  }
  async function locate(lon: number, lat: number) {
    const gl = await import("maplibre-gl");
    if (!ref.current) return;
    user.current?.remove();
    user.current = new gl.Marker({ color: "#235db0" })
      .setLngLat([lon, lat])
      .addTo(ref.current);
    move(lon, lat, 12, true);
  }
  return {
    container,
    ref,
    ready,
    error,
    locate,
    move,
    retry: () => {
      setReady(false);
      fail("");
      setInstance((x) => x + 1);
    },
  };
}
