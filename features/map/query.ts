import { z } from "zod";
import { query, type Card, type Results } from "../marketplace/query.ts";
export const world = { west: -180, east: 180, south: -90, north: 90 };
export type Bounds = typeof world;
const lat = z.number().min(-90).max(90),
  lon = z.number().min(-180).max(180);
export const slug = z
  .string()
  .max(120)
  .regex(/^[a-z0-9-]+$/);
export const mapFilters = query.refine(
  (f) => !f.page,
  "Map requests cannot be paged",
);
export const companyRequest = z.union([
  z.strictObject({ id: z.uuid() }),
  z
    .strictObject({ west: lon, south: lat, east: lon, north: lat })
    .refine(
      (b) =>
        b.north > b.south &&
        b.west !== b.east &&
        !(b.west === 180 && b.east === -180),
    ),
]);
export type Headquarters = { id: string; longitude: number; latitude: number };
export type Companies = { items: Headquarters[]; truncated: boolean };
export type CompanyPreview = {
  id: string;
  name: string;
  industry: string;
  summary: string;
  city: string;
  country: string;
  is_demo: boolean;
  logo_version: string | null;
  available: number;
};
export const requestSchema = z
  .strictObject({
    west: lon,
    east: lon,
    south: lat,
    north: lat,
    filters: mapFilters,
    cap: z.int().min(1).max(500).optional(),
    focus: slug.optional(),
  })
  .refine(
    (b) =>
      b.north > b.south &&
      b.east !== b.west &&
      !(b.west === 180 && b.east === -180),
  );
export const placeRequest = z.strictObject({
  text: z.string().trim().min(3).max(150),
});
export type Pin = Card & {
  preview?: boolean;
  latitude: number;
  longitude: number;
  companyId: string;
  id: string;
  precision: "exact" | "approximate";
};
export type Area = {
  items: Pin[];
  categories: Results["categories"];
  truncated: boolean;
  total: number;
};
const wrap = (x: number) => ((((x + 180) % 360) + 360) % 360) - 180;
export function viewport(w: number, s: number, e: number, n: number): Bounds {
  const round = (x: number) => Number(x.toFixed(6));
  const full = e - w >= 360;
  return {
    west: full ? -180 : round(wrap(w)),
    east: full ? 180 : round(e === 180 ? 180 : wrap(e)),
    north: Math.min(90, round(n)),
    south: Math.max(-90, round(s)),
  };
}
export function readMap(raw: URLSearchParams) {
  const params = new URLSearchParams(raw);
  const list = params.get("view") === "list";
  const material = slug.safeParse(params.get("material")).data;
  const camera = params.get("viewpoint")?.split(",").map(Number);
  const position =
    camera?.length === 3 &&
    lon.safeParse(camera[0]).success &&
    lat.safeParse(camera[1]).success &&
    camera[2] >= 0 &&
    camera[2] <= 20
      ? camera
      : null;
  for (const key of ["view", "material", "viewpoint"]) params.delete(key);
  const result = mapFilters.safeParse(Object.fromEntries(params));
  return {
    filters: result.data ?? {},
    list,
    material,
    position,
    invalid:
      !result.success ||
      new Set(params.keys()).size !== params.size ||
      (!!raw.get("material") && !material) ||
      (!!raw.get("viewpoint") && !position),
  };
}
