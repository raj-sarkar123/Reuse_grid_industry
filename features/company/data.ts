import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { readPublicConfig } from "@/lib/supabase/config";
import { getServerClient } from "@/lib/supabase/server";
import { requireVerifiedEmail } from "@/lib/auth/guards";
import { privateSchema, publicSchema } from "./schema";
export function publicClient() {
  const { url, key } = readPublicConfig();
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
export function report(operation: string, code?: string) {
  console.error(
    JSON.stringify({
      feature: "company",
      operation,
      code: code && /^[A-Z0-9_]{2,25}$/.test(code) ? code : "UNAVAILABLE",
    }),
  );
}
const readMine = cache(async () => {
  try {
    const db = await getServerClient();
    const { data, error } = await db.rpc("my_organization");
    if (error) {
      report("membership", error.code);
      return error.code === "PGRST202" ? ("setup" as const) : undefined;
    }
    return data === null ? null : privateSchema.parse(data);
  } catch {
    report("membership");
    return undefined;
  }
});
export async function workspace(path: string) {
  await requireVerifiedEmail(path);
  const company = await readMine();
  if (company === undefined) throw Error("Company service unavailable");
  if (!company || company === "setup") redirect("/onboarding/company");
  return company;
}
export async function onboarding() {
  await requireVerifiedEmail("/onboarding/company");
  const company = await readMine();
  if (company === undefined) throw Error("Company service unavailable");
  if (company === "setup") return false;
  if (company) redirect("/dashboard");
  return true;
}
export async function publicCompany(id: string) {
  const { data, error } = await publicClient().rpc("public_company", {
    company_id: id,
  });
  if (error) {
    report("public-profile", error.code);
    throw Error("Company unavailable");
  }
  return data === null ? null : publicSchema.parse(data);
}
