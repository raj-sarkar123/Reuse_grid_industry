import "server-only";
import { z } from "zod";
import { notFound } from "next/navigation";
import { getServerClient } from "@/lib/supabase/server";
import type { Listing } from "./schema";
export async function detail(id: string, org?: string): Promise<Listing> {
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await getServerClient();
  const { data, error } = await db.rpc("listing_detail", { target: id });
  if (error) throw Error("Material unavailable");
  if (!data || (org && data.organization_id !== org)) notFound();
  return data;
}
export async function options() {
  const db = await getServerClient();
  const { data, error } = await db
    .from("material_categories")
    .select("id,name")
    .order("name");
  if (error || !data.length) throw Error("Categories unavailable");
  return {
    categories: data,
    photon:
      process.env.NODE_ENV === "development" && !process.env.GEOAPIFY_API_KEY,
  };
}
export const size = 9;
export async function inventory(org: string, status: string, page: number) {
  const db = await getServerClient();
  let query = db
    .from("material_listings")
    .select(
      "id,slug,title,version,status,quantity,unit,price,pricing_type,currency,pickup_city,pickup_state,pickup_country,created_at,is_demo,material_categories!inner(name),listing_images(id,position)",
      { count: "exact" },
    )
    .eq("organization_id", org)
    .gt("version", 0);
  if (status !== "all") query = query.eq("status", status);
  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .order("id")
    .range((page - 1) * size, page * size - 1);
  if (error) throw Error("Inventory unavailable");
  return {
    rows: data.map((r) => ({
      ...r,
      category: (Array.isArray(r.material_categories)
        ? r.material_categories[0]
        : r.material_categories
      )?.name,
      photo: r.listing_images.find(
        (i: { position: number }) => i.position === 0,
      )?.id,
    })),
    count: count ?? 0,
  };
}
