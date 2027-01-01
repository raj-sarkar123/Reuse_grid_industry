import type { GeoJSONSource, Map as GLMap } from "maplibre-gl";
import type { Pin, Headquarters } from "./query";
export function points(items: Pin[]) {
  return {
    type: "FeatureCollection" as const,
    features: items.map((p) => ({
      type: "Feature" as const,
      geometry: {
        type: "Point" as const,
        coordinates: [p.longitude, p.latitude],
      },
      properties: {
        slug: p.slug,
        label: (p.is_demo ? "DEMO · " : "") + p.quantity + " " + p.unit,
      },
    })),
  };
}
// The tip is at (24,60). The inner subpath is a true cutout.
async function artwork(color: string, selected = false, cluster = false) {
  const img = new Image();
  const body = "M24 60C20 52 3 37 3 23a21 21 0 1 1 42 0c0 14-17 29-21 37Z";
  const hole = "M24 12 35 18 35 29 24 35 13 29 13 18Z";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="180" viewBox="0 0 48 60">
 <defs><filter id="relief" x="-30%" y="-20%" width="160%" height="150%"><feDropShadow dx="0" dy="1.3" stdDeviation="1.25" flood-color="#102d26" flood-opacity=".32"/></filter></defs>
 <path filter="url(#relief)" d="${body}" stroke="${selected ? "#99f2bf" : "#fff"}" stroke-width="${selected ? 6 : 3}" fill="none" stroke-linejoin="round"/>
 <path fill="${color}" fill-rule="evenodd" d="${body}${cluster ? "" : hole}"/>
 ${cluster ? '<circle cx="24" cy="23" r="16" fill="#edfff4"/>' : '<path d="M14 18 24 24 34 18 M24 24v11" stroke="#104B38" stroke-width="2.5" fill="none"/>'}</svg>`;
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  await img.decode();
  return img;
}
// At shared coordinates the company pin leans right, with its tip still on the point.
async function office(shared: boolean) {
  const img = new Image();
  const x = shared ? 39 : 22;
  const tip = shared ? 1 : 22;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${shared ? 244 : 176}" height="224" viewBox="0 0 ${shared ? 61 : 44} 56">
 <defs><filter id="shadow" x="-30%" y="-20%" width="160%" height="150%"><feDropShadow dx="0" dy="1.6" stdDeviation="1.6" flood-color="#062c34" flood-opacity=".34"/></filter></defs>
 <g filter="url(#shadow)">
 <path fill="#006b78" stroke="#fff" stroke-width="1.8" stroke-linejoin="round" d="M${tip} 55 Q${x - 17} 35 ${x - 17} 21a17 17 0 1 1 34 0Q${x + 17} 35 ${tip} 55Z"/>
 <circle fill="#f2ffff" cx="${x}" cy="21" r="12"/>
 <path transform="translate(${x - 8} 13)" d="M1 15h14M3 15V2h7v13M10 6h3v9M6 5h1M6 8h1M6 11h1" stroke="#005663" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  await img.decode();
  return img;
}
export function sprites() {
  return Promise.all([
    artwork("#104B38"),
    artwork("#00985b", true),
    artwork("#11644a", false, true),
    office(false),
    office(true),
  ]);
}
export type Scene = {
  items: Pin[];
  selected?: Pin;
  companies: Headquarters[];
  companyId?: string;
  materialsVisible: boolean;
  companiesVisible: boolean;
};
function inventory(items: Pin[], selected?: Pin) {
  return points(
    selected
      ? items.filter((i) => i.slug !== selected.slug && !sharesPin(i, selected))
      : items,
  );
}
function offices(scene: Scene) {
  const pickups = new Set(
    scene.materialsVisible
      ? scene.items.map((i) => i.longitude + "," + i.latitude)
      : [],
  );
  return {
    type: "FeatureCollection" as const,
    features: scene.companies.map((c) => ({
      type: "Feature" as const,
      geometry: {
        type: "Point" as const,
        coordinates: [c.longitude, c.latitude],
      },
      properties: {
        id: c.id,
        shared: pickups.has(c.longitude + "," + c.latitude),
      },
    })),
  };
}
const materialLayers = [
  "clusters",
  "pins",
  "selection",
  "counts",
  "materials-labels",
  "chosen-labels",
];
function visibility(map: GLMap, ids: string[], visible: boolean) {
  for (const id of ids)
    if (map.getLayer(id))
      map.setLayoutProperty(id, "visibility", visible ? "visible" : "none");
}
function highlight(map: GLMap, id?: string) {
  map.setLayoutProperty("offices", "icon-size", [
    "case",
    ["==", ["get", "id"], id ?? ""],
    1,
    0.8,
  ]);
}
export function syncScene(map: GLMap, next: Scene, prev: Scene) {
  const changed = next.items !== prev.items;
  if (changed || next.selected !== prev.selected)
    show(map, next.items, next.selected);
  if (
    changed ||
    next.companies !== prev.companies ||
    next.materialsVisible !== prev.materialsVisible
  )
    map.getSource<GeoJSONSource>("headquarters")?.setData(offices(next));
  if (next.companyId !== prev.companyId) highlight(map, next.companyId);
  if (next.materialsVisible !== prev.materialsVisible)
    visibility(map, materialLayers, next.materialsVisible);
  if (next.companiesVisible !== prev.companiesVisible)
    visibility(map, ["offices"], next.companiesVisible);
}
export function installLayers(
  map: GLMap,
  images: Awaited<ReturnType<typeof sprites>>,
  scene: Scene,
) {
  ["rg-pin", "rg-active", "rg-cluster", "rg-office", "rg-shared"].forEach(
    (id, i) => {
      if (!map.hasImage(id))
        map.addImage(id, images[i], { pixelRatio: i >= 3 ? 4 : 3 });
    },
  );
  const add = (layer: Parameters<GLMap["addLayer"]>[0]) => {
    if (!map.getLayer(layer.id)) map.addLayer(layer);
  };
  if (!map.getSource("materials"))
    map.addSource("materials", {
      type: "geojson",
      data: inventory(scene.items, scene.selected),
      cluster: true,
      clusterRadius: 46,
      clusterMaxZoom: 14,
    });
  if (!map.getSource("chosen"))
    map.addSource("chosen", {
      type: "geojson",
      data: points(scene.selected ? [scene.selected] : []),
    });
  if (!map.getSource("headquarters"))
    map.addSource("headquarters", { type: "geojson", data: offices(scene) });

  for (const id of ["clusters", "pins", "selection"] as const) {
    const cluster = id === "clusters",
      selected = id === "selection";
    add({
      id,
      source: selected ? "chosen" : "materials",
      type: "symbol",
      filter: cluster ? ["has", "point_count"] : ["!", ["has", "point_count"]],
      layout: {
        "icon-image": cluster
          ? "rg-cluster"
          : selected
            ? "rg-active"
            : "rg-pin",
        "icon-size": cluster
          ? 1
          : [
              "interpolate",
              ["linear"],
              ["zoom"],
              2,
              selected ? 0.68 : 0.5,
              15,
              selected ? 0.86 : 0.66,
            ],
        "icon-anchor": "bottom",
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
        "icon-pitch-alignment": "viewport",
      },
    });
  }
  if (map.getStyle()?.glyphs) {
    add({
      id: "counts",
      source: "materials",
      type: "symbol",
      filter: ["has", "point_count"],
      layout: {
        "text-field": ["to-string", ["get", "point_count"]],
        "text-font": ["Noto Sans Regular"],
        "text-size": 13,
        "text-offset": [0, -2.84],
        "text-allow-overlap": true,
        "text-ignore-placement": true,
      },
      paint: { "text-color": "#103e30" },
    });

    for (const source of ["materials", "chosen"])
      add({
        id: source + "-labels",
        source,
        type: "symbol",
        filter: ["!", ["has", "point_count"]],
        layout: {
          "text-field": ["get", "label"],
          "text-font": ["Noto Sans Regular"],
          "text-size": 13,
          "text-offset": [0, source === "chosen" ? -4.6 : -3.8],
          "text-allow-overlap": source === "chosen",
        },
        paint: {
          "text-color": "#10563f",
          "text-halo-color": "white",
          "text-halo-width": 2,
        },
      });
  }
  add({
    id: "offices",
    type: "symbol",
    source: "headquarters",
    layout: {
      "icon-image": ["case", ["get", "shared"], "rg-shared", "rg-office"],
      "icon-anchor": ["case", ["get", "shared"], "bottom-left", "bottom"],
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
      "icon-pitch-alignment": "viewport",
    },
  });
  highlight(map, scene.companyId);
  if (!scene.materialsVisible) visibility(map, materialLayers, false);
  if (!scene.companiesVisible) visibility(map, ["offices"], false);
}
export function bindInteractions(
  map: GLMap,
  choose: (slug: string) => void,
  overlap: () => void,
  company: (id: string) => void,
) {
  map.on("click", async (e) => {
    if (!map.getLayer("offices")) return;
    const hits = map.queryRenderedFeatures(e.point, {
      layers: ["offices", "clusters", "pins", "selection"],
    });
    // Exclude the transparent part of a leaning sprite from material hit testing.
    const officeHit = hits.find((h) => {
      if (h.layer.id !== "offices" || h.geometry.type !== "Point") return false;
      if (!h.properties.shared) return true;
      const at = map.project([
        h.geometry.coordinates[0],
        h.geometry.coordinates[1],
      ]);
      return e.point.x - at.x > Math.min(19, (at.y - e.point.y) * 0.55);
    });
    if (officeHit) return company(officeHit.properties.id);
    const pickups = hits.filter((h) => h.layer.id !== "offices");
    const first = pickups[0];
    if (!first || first.geometry.type !== "Point") return;
    if (first.properties.cluster) {
      const source = map.getSource<GeoJSONSource>("materials");
      try {
        const zoom = await source?.getClusterExpansionZoom(
          first.properties.cluster_id,
        );
        if (zoom !== undefined && map.getSource("materials") === source)
          map.easeTo({
            center: [
              first.geometry.coordinates[0],
              first.geometry.coordinates[1],
            ],
            zoom: Math.max(map.getZoom() + 1, zoom),
          });
      } catch {
        /* A newer viewport replaced this cluster. */
      }
    } else if (pickups.length > 1) overlap();
    else choose(first.properties.slug);
  });
  for (const id of ["offices", "clusters", "pins", "selection"]) {
    map.on("mouseenter", id, () => {
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", id, () => {
      map.getCanvas().style.cursor = "";
    });
  }
}
export function sharesPin(item: Pin, selected: Pin) {
  return (
    item.longitude === selected.longitude && item.latitude === selected.latitude
  );
}
export function show(map: GLMap, items: Pin[], selected?: Pin) {
  map
    .getSource<GeoJSONSource>("materials")
    ?.setData(inventory(items, selected));
  map
    .getSource<GeoJSONSource>("chosen")
    ?.setData(points(selected ? [selected] : []));
}
