import type { LayerSpecification, MapOptions } from "maplibre-gl";
const positron = "https://tiles.openfreemap.org/styles/positron";
const style = process.env.NEXT_PUBLIC_MAP_STYLE_URL || positron;
const origin = new URL(style);
if (origin.protocol !== "https:" || origin.username || origin.password)
  throw Error("Invalid public map style");
export const mapOrigins = [
  origin.origin,
  ...(process.env.NEXT_PUBLIC_MAP_TILE_ORIGINS || "")
    .split(/\s+/)
    .filter(Boolean)
    .map((value) => {
      const url = new URL(value);
      if (url.protocol !== "https:") throw Error("Invalid public tile origin");
      return url.origin;
    }),
].join(" ");
type BaseOptions = Pick<
  MapOptions,
  "style" | "transformStyle" | "attributionControl"
>;
export const mapOptions: BaseOptions = {
  style,
  attributionControl: {
    compact: true,
    customAttribution: process.env.NEXT_PUBLIC_MAP_ATTRIBUTION?.replace(
      /[<>]/g,
      "",
    ),
  },
  transformStyle: (_, next) => ({
    ...next,
    layers: next.layers.filter(
      (l) =>
        ![
          "highway-shield-non-us",
          "highway-shield-us-interstate",
          "road_shield_us",
        ].includes(l.id),
    ),
  }),
};

// Positron paint overrides for Explore only. Keep the source style's filters,
// zoom thresholds, road casings, dashed boundaries and label placement.
const surfaces: Record<string, string> = {
  water: "#CDE7F5",
  landuse_residential: "#F5F4EF",
  building: "#EAE9E3",
  park: "#E9F1E6",
  landcover_wood: "#E0ECDF",
  road_area_pier: "#FCFAF5",
};
const lines: Record<string, string> = {
  waterway: "#A7D3EB",
  road_pier: "#FCFAF5",
  highway_path: "#E5E4DF",
  highway_minor: "#DCDDD9",
  highway_major_casing: "#CBCECC",
  highway_motorway_casing: "#C4C9C7",
  highway_motorway_bridge_casing: "#C4C9C7",
  highway_major_subtle: "rgba(183, 189, 188, 0.58)",
  highway_motorway_subtle: "rgba(170, 178, 177, 0.58)",
};
function explorePaint(layer: LayerSpecification): LayerSpecification {
  const { id } = layer;
  if (layer.type === "background" && id === "background")
    return {
      ...layer,
      paint: { ...layer.paint, "background-color": "#FCFAF5" },
    };
  if (layer.type === "fill" && Object.hasOwn(surfaces, id))
    return { ...layer, paint: { ...layer.paint, "fill-color": surfaces[id] } };
  if (layer.type === "line") {
    if (layer["source-layer"] === "boundary") {
      const regional = id === "boundary_3";
      return {
        ...layer,
        paint: {
          ...layer.paint,
          "line-color": regional ? "#CDD1CE" : "#ADB6B6",
          "line-width": regional
            ? ["interpolate", ["linear"], ["zoom"], 7, 0.7, 11, 1.1]
            : ["interpolate", ["linear"], ["zoom"], 3, 0.8, 5, 1, 12, 1.6],
        },
      };
    }
    if (Object.hasOwn(lines, id))
      return { ...layer, paint: { ...layer.paint, "line-color": lines[id] } };
  }
  if (layer.type === "symbol" && layer["source-layer"] === "place")
    return {
      ...layer,
      paint: {
        ...layer.paint,
        "text-color": "#303B3E",
        "text-halo-color": "#FFFDF9",
      },
    };
  return layer;
}

export const exploreMapOptions: BaseOptions = {
  ...mapOptions,
  transformStyle: (previous, next) => {
    const base = mapOptions.transformStyle!(previous, next);
    return style === positron
      ? { ...base, layers: base.layers.map(explorePaint) }
      : base;
  },
};
