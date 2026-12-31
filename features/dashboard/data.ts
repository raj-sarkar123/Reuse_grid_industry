import "server-only";
import type { z } from "zod";
import { requireVerifiedEmail } from "@/lib/auth/guards";
import { workspace, report } from "@/features/company/data";
import { companyLimit } from "@/lib/security/rate-limit";
import { getServerClient } from "@/lib/supabase/server";
import {
  activitySchema,
  summarySchema,
  type dashboardQuery,
  type Section,
} from "./schema";

export async function dashboard(query: z.infer<typeof dashboardQuery>) {
  const user = await requireVerifiedEmail("/dashboard");
  const company = await workspace("/dashboard");
  const db = await getServerClient();
  async function read<T>(
    limit: "dashboard" | "activity",
    schema: z.ZodType<T>,
    params?: Record<string, string>,
  ): Promise<Section<T>> {
    const operation =
      limit === "dashboard" ? "dashboard_summary" : "dashboard_activity";
    try {
      const wait = await companyLimit(limit, user.id);
      if (wait) {
        report(operation, "RATE_LIMITED");
        return {
          error: "Too many requests. Try again in " + wait + " seconds.",
        };
      }
      const { data, error } = await db.rpc(operation, params);
      if (error) {
        report(operation, error.code);
        if (error.code === "PGRST202")
          return {
            error:
              "Dashboard setup is pending. Apply migration 0010 in Supabase.",
          };
      } else return { data: schema.parse(data) };
    } catch {
      report(operation);
    }
    return { error: "Couldn’t load this section. Please try again." };
  }
  const [summary, activity] = await Promise.all([
    read("dashboard", summarySchema),
    read(
      "activity",
      activitySchema,
      query.before && query.cursor
        ? { before_time: query.before, before_id: query.cursor }
        : undefined,
    ),
  ]);
  return { company, summary, activity, older: !!query.before };
}
