import { z } from "zod";
import {
  conditions,
  currencies,
  pricing,
  units,
  type Fields,
} from "../listings/schema.ts";
export const labels = {
  unused: "New surplus",
  used: "Reusable",
  offcuts: "Scrap",
  regrind: "Processed",
  other: "Unknown",
};
export const sorts = {
  newest: "Newest first",
  oldest: "Oldest first",
  priceAsc: "Price · low to high",
  priceDesc: "Price · high to low",
  qtyAsc: "Quantity · low to high",
  qtyDesc: "Quantity · high to low",
};
const term = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/[\p{L}\p{N}]/u);
const decimal = z
  .string()
  .regex(/^\d{1,12}(?:\.\d{1,4})?$/)
  .refine((v) => Number(v) <= 999999999999);
export const query = z
  .strictObject({
    pricing: z.enum(pricing).optional(),
    q: term.optional(),
    category: z.uuid().optional(),
    company: z.uuid().optional(),
    country: term.optional(),
    state: term.optional(),
    city: term.optional(),
    condition: z.enum(conditions).optional(),
    minQty: decimal.optional(),
    maxQty: decimal.optional(),
    unit: z.enum(units).optional(),
    minPrice: decimal.optional(),
    maxPrice: decimal.optional(),
    currency: z.enum(currencies).optional(),
    sort: z.enum(Object.keys(sorts) as (keyof typeof sorts)[]).optional(),
    page: z
      .string()
      .regex(/^(?:[1-9]\d{0,4}|100000)$/)
      .optional(),
  })
  .refine(
    (x) =>
      !!x.currency ||
      !(x.minPrice || x.maxPrice || x.sort?.startsWith("price")),
    "Choose a currency before comparing prices.",
  )
  .refine(
    (x) =>
      !(
        Number(x.minQty) > Number(x.maxQty) ||
        Number(x.minPrice) > Number(x.maxPrice)
      ),
    "Minimum must not exceed maximum.",
  );
export type Filters = z.infer<typeof query>;
export function href(filters: Filters) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(filters))
    if (v && !(k === "page" && v === "1") && !(k === "sort" && v === "newest"))
      params.set(k, v);
  return "/marketplace" + (params.size ? "?" + params : "");
}
export type Card = Pick<
  Fields,
  | "title"
  | "price"
  | "currency"
  | "pricing_type"
  | "quantity"
  | "unit"
  | "condition"
> & {
  slug: string;
  company: string;
  category: string;
  city: string;
  country: string;
  image: string | null;
  is_demo: boolean;
};
export type Results = {
  categories: { id: string; name: string }[];
  total: number;
  items: Card[];
};
