import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getServerClient } from "@/lib/supabase/server";
import { validatedUser, isSession } from "@/lib/supabase/session";
import { destination } from "@/lib/security/redirects";
export const getCurrentUser = cache(async () => {
  if (!(await cookies()).getAll().some((c) => isSession(c.name))) return null;
  try {
    return await validatedUser(await getServerClient());
  } catch {
    return null;
  }
});
export async function isAuthenticated() {
  return Boolean(await getCurrentUser());
}
export async function requireAuthenticatedUser(path = "/dashboard") {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=" + encodeURIComponent(destination(path)));
  return user;
}
export async function requireVerifiedEmail(path?: string) {
  const user = await requireAuthenticatedUser(path);
  if (!user.email_confirmed_at) redirect("/verify-email");
  return user;
}
export type Profile = { id: string; full_name: string; created_at: string };
export async function getCurrentProfile(): Promise<Profile | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const client = await getServerClient();
  const { data, error } = await client
    .from("profiles")
    .select("id,full_name,created_at")
    .eq("id", user.id)
    .maybeSingle<Profile>();
  if (error) throw Error("Profile unavailable");
  return data;
}
