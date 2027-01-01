import "server-only";
import { getServerClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import {
  isSession,
  validatedUser,
  privateHeaders,
} from "@/lib/supabase/session";
import { companyLimit } from "@/lib/security/rate-limit";
import type { Command } from "./schema";
export const problem = (message: string, status: number, wait?: number) =>
  Response.json(
    { message },
    {
      status,
      headers: {
        ...privateHeaders,
        ...(wait ? { "Retry-After": String(wait) } : {}),
      },
    },
  );
export function failure(action: string, code = "UNAVAILABLE") {
  console.warn(JSON.stringify({ feature: "messaging", action, code }));
  if (code === "PGRST202" || code === "42P01")
    return problem("Messaging needs database migration 0013.", 503);
  if (code === "P0429")
    return problem("Too many messages. Try again in a minute.", 429, 60);
  if (code === "P0409")
    return problem(
      "Choose another company’s available listing with an active seller.",
      409,
    );
  if (code === "P0410") return problem("This conversation is read-only.", 409);
  if (code === "42501") return problem("Conversation unavailable.", 404);
  if (code === "22023") return problem("Check the message and quantity.", 400);
  return problem("Messaging is temporarily unavailable. Please retry.", 503);
}
export async function authorize(action: Command["action"] | "stream" | "typing") {
  if (!(await cookies()).getAll().some((c) => isSession(c.name) && c.value))
    return problem("Sign in to continue.", 401);
  const db = await getServerClient({ writable: true });
  const user = await validatedUser(db);
  if (!user?.email_confirmed_at)
    return problem("Sign in with a verified email to continue.", 401);
  const wait = await companyLimit(action, user.id);
  if (wait) return problem("Please retry in " + wait + " seconds.", 429, wait);
  const { data: org, error } = await db.rpc("chat_org");
  if (error) return failure(action, error.code);
  if (!org)
    return problem("Complete your company profile to start messaging.", 403);
  return { db, org: org as string };
}
