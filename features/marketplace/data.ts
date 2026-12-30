import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { z } from "zod";
import { publicClient } from "@/features/company/data";
import { getServerClient } from "@/lib/supabase/server";
import { throttle } from "@/lib/security/rate-limit";
import type { Listing } from "@/features/listings/schema";
import type { Filters, Results } from "./query";
export const base = process.env.AUTH_SITE_URL || "http://localhost:3000";
function report(operation: string, code?: string) {
  console.info(
    JSON.stringify({
      feature: "marketplace",
      operation,
      code: code && /^[A-Z0-9_]{2,25}$/.test(code) ? code : "UNAVAILABLE",
    }),
  );
  return "unavailable" as const;
}
export async function search(filters: Filters): Promise<Results | string> {
  try {
    const h = await headers();
    const wait =
      (await throttle("marketplace", h)) ||
      (await throttle("marketCategories", h));
    if (wait) return "Search limit reached. Try again in " + wait + " seconds.";
    const { data, error } = await (
      await getServerClient()
    ).rpc("market_search", {
      filters,
    });
    if (error || !data) {
      report("search", error?.code);
      return "Search is temporarily unavailable. Please try again.";
    }
    return data;
  } catch {
    report("search");
    return "Search is temporarily unavailable. Please try again.";
  }
}
export const product = cache(
  async (key: string): Promise<Listing | null | "limited" | "unavailable"> => {
    const legacy = z.uuid().safeParse(key).success;
    if (!legacy && !/^[a-z0-9-]{1,80}-[0-9a-f-]{36}$/.test(key)) return null;
    try {
      if (await throttle("marketDetail", await headers())) return "limited";
      const { data, error } = legacy
        ? await (await getServerClient()).rpc("listing_detail", { target: key })
        : await publicClient().rpc("market_material", { material_slug: key });
      if (error) return report("detail", error.code);
      return data;
    } catch {
      return report("detail");
    }
  },
);
