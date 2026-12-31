import { z } from "zod";
import { statuses, pricing, units, currencies } from "../listings/schema.ts";
const timestamp = z.iso.datetime({ offset: true });
export const dashboardQuery = z
  .strictObject({
    status: z.enum(["verified", "created"]).optional(),
    before: timestamp.optional(),
    cursor: z.uuid().optional(),
  })
  .refine((q) => !!q.before === !!q.cursor);
const count = z.int().nonnegative();
const status = z.enum(statuses);
export const summarySchema = z.object({
  counts: z.object({
    total_listings: count,
    available_listings: count,
    reserved_listings: count,
    sold_listings: count,
    draft_listings: count,
    archived_listings: count,
  }),
  recent: z
    .array(
      z.object({
        id: z.uuid(),
        slug: z.string(),
        title: z.string(),
        category: z.string(),
        quantity: z.number(),
        unit: z.enum(units),
        price: z.number().nullable(),
        currency: z.enum(currencies),
        pricing_type: z.enum(pricing),
        status,
        created_at: timestamp,
        version: z.int().positive(),
        photo: z.uuid().nullable(),
        mapped: z.boolean(),
        is_demo: z.boolean(),
        pickup_city: z.string(),
      }),
    )
    .max(6),
});
export const activitySchema = z
  .array(
    z.object({
      id: z.uuid(),
      created_at: timestamp,
      actor_name: z.string().nullable(),
      event_type: z.enum([
        "listing_created",
        "listing_updated",
        "listing_status_changed",
        "listing_reserved",
        "listing_sold",
        "listing_archived",
        "listing_deleted",
        "organization_updated",
      ]),
      metadata: z.strictObject({
        title: z.string().optional(),
        from_status: status.optional(),
        to_status: status.optional(),
        quantity_changed: z.boolean().optional(),
      }),
    }),
  )
  .max(6);
export type Summary = z.infer<typeof summarySchema>;
export type Activity = z.infer<typeof activitySchema>[number];
export type Section<T> =
  { data: T; error?: never } | { error: string; data?: never };
export function olderLink(row: Activity) {
  return (
    "/dashboard?" +
    new URLSearchParams({ before: row.created_at, cursor: row.id }) +
    "#activity"
  );
}
