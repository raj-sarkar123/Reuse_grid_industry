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
export const membershipForRequest = cache(async () =>
  (await getServerClient())
    .from("organization_members")
    .select("organization_id,role")
    .maybeSingle(),
);
const readMine = cache(async () => {
  try {
    const db = await getServerClient();
    const { data, error } = await db.rpc("my_organization");
    if (error) {
      report("membership", error.code);
      return error.code === "PGRST202" ? ("setup" as const) : undefined;
    }
    if (data === null) {
      const { data: membership, error: membershipError } =
        await membershipForRequest();
      if (membershipError) return undefined;
      if (membership?.role === "member") return "member" as const;
      if (membership) return undefined;
      return null;
    }
    return privateSchema.parse(data);
  } catch {
    report("membership");
    return undefined;
  }
});
export const navigationIdentity = cache(async () => {
  const own = await readMine();
  if (own && typeof own === "object")
    return { name: own.name, id: own.id, editable: true };
  if (own === "member") {
    const { data } = await membershipForRequest();
    if (data)
      return {
        name: (await publicCompany(data.organization_id).catch(() => null))
          ?.name,
        id: data.organization_id,
        editable: false,
      };
  }
});
export async function editorCompany() {
  await requireVerifiedEmail("/company/profile");
  const company = await readMine();
  if (company === "member") redirect("/messages");
  if (company === "setup") redirect("/onboarding/company");
  if (company === undefined) throw Error("Company service unavailable");
  return company;
}
export async function workspace(path: string) {
  await requireVerifiedEmail(path);
  const company = await readMine();
  if (company === "member") redirect("/messages");
  if (company === undefined) throw Error("Company service unavailable");
  if (company === "setup") redirect("/onboarding/company");
  if (!company) redirect("/company/profile");
  return company;
}
export async function onboarding() {
  await requireVerifiedEmail("/onboarding/company");
  const company = await readMine();
  if (company === "member") redirect("/messages");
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
