import { z } from "zod";
export const statuses = [
  "draft",
  "available",
  "reserved",
  "sold",
  "archived",
] as const;
export const units = [
  "kg",
  "tonnes",
  "litres",
  "pieces",
  "cubic metres",
  "units",
  "metres",
  "pallets",
] as const;
export const currencies = [
  "INR",
  "USD",
  "EUR",
  "GBP",
  "CAD",
  "AUD",
  "JPY",
  "AED",
] as const;
export const conditions = [
  "unused",
  "offcuts",
  "regrind",
  "used",
  "other",
] as const;
export const pricing = ["fixed", "negotiable", "contact"] as const;
export const specLabels = {
  subcategory: "Subcategory",
  composition: "Composition",
  technical: "Technical specifications",
  physical: "Physical properties",
  notes: "Additional notes",
};
const place = z.string().trim().min(1, "Required").max(100);
const amount = z
  .number("Enter a number")
  .min(0)
  .max(999999999999)
  .refine(
    (n) => /^\d+(\.\d{1,4})?$/.test(String(n)),
    "Use at most four decimal places",
  );
const spec = z.string().trim().max(800);
export const fields = z
  .strictObject({
    title: z.string().trim().min(3).max(150),
    category_id: z.uuid("Select a category"),
    description: z.string().trim().min(10).max(4000),
    condition: z.enum(conditions),
    specifications: z.strictObject({
      subcategory: spec.max(100),
      composition: spec,
      technical: spec,
      physical: spec,
      notes: spec,
    }),
    quantity: amount.refine((n) => n > 0, "Quantity must be greater than zero"),
    unit: z.enum(units),
    price: amount.nullable(),
    currency: z.enum(currencies),
    pricing_type: z.enum(pricing),
    status: z.enum(statuses),
    pickup_country: place,
    pickup_state: place,
    pickup_city: place,
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    confirmed: z.literal(true),
    map_visibility: z
      .enum(["hidden", "approximate", "exact"])
      .default("hidden"),
  })
  .refine((p) => (p.price === null) === (p.pricing_type === "contact"), {
    path: ["price"],
    message: "Enter a non-negative price or choose contact for price.",
  })
  .refine(
    (p) =>
      new TextEncoder().encode(JSON.stringify(p.specifications)).length <=
      11900,
    {
      path: ["specifications", "notes"],
      message: "Shorten the specifications.",
    },
  );
export type Fields = z.infer<typeof fields>;
export type Listing = Fields & {
  organization_id: string;
  id: string;
  version: number;
  photos: string[];
  category: string;
  is_demo: boolean;
  slug: string;
  company: import("../company/schema").PublicCompany;
};
export const submission = z
  .strictObject({
    target: z.uuid(),
    expected: z.int().nonnegative(),
    profile: fields,
    order: z.array(z.uuid().nullable()).max(8),
  })
  .refine((x) => x.profile.status === "draft" || x.order.length > 0);
export const management = z.union([
  z.strictObject({ action: z.literal("cleanup") }),
  z.strictObject({
    action: z.enum([...statuses, "delete"]),
    target: z.uuid(),
    expected: z.int().positive(),
  }),
]);
export function photoUrl(org: string, id: string, file: string) {
  return "/api/listing-image/" + org + "/" + id + "/" + file;
}
export function priceLabel(
  item: Pick<Fields, "price" | "pricing_type" | "currency" | "unit">,
) {
  return item.price === null
    ? "Contact for price"
    : item.currency +
        " " +
        item.price +
        " / " +
        item.unit +
        " · " +
        item.pricing_type;
}
