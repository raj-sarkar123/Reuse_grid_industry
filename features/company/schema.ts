import { z } from "zod";
const text = (max = 100, min = 1) =>
  z
    .string()
    .trim()
    .min(min, min === 1 ? "Required." : `Enter at least ${min} characters.`)
    .max(max)
    .regex(/^[^\p{Cc}]*$/u, "Remove control characters.");
export const coordinates = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});
export type Point = z.infer<typeof coordinates>;
export function mapPair(point: Point): [number, number] {
  return [point.longitude, point.latitude];
}
const contact = {
  website: z
    .string()
    .trim()
    .max(500)
    .refine(
      (v) =>
        !v || (/^https?:\/\/[^\s@]+$/.test(v) && z.url().safeParse(v).success),
      "Use a complete http or https URL.",
    ),
  email: z
    .string()
    .trim()
    .max(254)
    .refine(
      (v) => !v || z.email().safeParse(v).success,
      "Enter a valid business email.",
    ),
  phone: z
    .string()
    .trim()
    .refine(
      (v) =>
        !v ||
        (/^[+0-9 ()-]{7,30}$/.test(v) && v.replace(/\D/g, "").length >= 7),
      "Enter a valid phone number.",
    ),
};
const details = {
  name: text(120, 2),
  industry: text(),
  country: text(),
  state: text(),
  city: text(),
  description: z.string().trim().max(2000),
  ...contact,
  ...coordinates.shape,
};
export const profileSchema = z.strictObject({
  ...details,
  address: text(300, 3),
  publish_contacts: z.boolean(),
});
export type ProfileInput = z.infer<typeof profileSchema>;
const record = {
  id: z.uuid(),
  logo_path: z.string().nullable(),
  updated_at: z.string(),
};
export const publicSchema = z.object({ ...details, ...record });
export const privateSchema = profileSchema.extend({
  ...record,
  slug: z.string(),
});
export type Company = z.infer<typeof privateSchema>;
export type PublicCompany = z.infer<typeof publicSchema>;
export const logoLimit = 5 * 1024 * 1024;
export const logoTypes = ["image/jpeg", "image/png", "image/webp"];
export function logoUrl(company: PublicCompany) {
  return company.logo_path
    ? "/api/company-logo/" +
        company.id +
        "?v=" +
        encodeURIComponent(company.updated_at)
    : null;
}
export function completion(company: Company) {
  return Math.round(
    (100 *
      [
        company.name,
        company.industry,
        company.address,
        company.city,
        company.state,
        company.country,
        Number.isFinite(company.longitude) && Number.isFinite(company.latitude),
        company.website,
        company.email,
        company.description,
        company.phone,
        company.logo_path,
      ].filter(Boolean).length) /
      12,
  );
}
export const placeSchema = coordinates.extend({
  address: z.string().max(1000),
});
export type Place = z.infer<typeof placeSchema>;
