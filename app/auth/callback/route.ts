import { NextResponse } from "next/server";
import { getServerClient } from "@/lib/supabase/server";
import { privateHeaders } from "@/lib/supabase/session";
import { markRecovery } from "@/lib/auth/recovery";
import { siteOrigin } from "@/lib/security/origin";
import { failure } from "@/lib/auth/operations";
export async function GET(request: Request) {
  let origin: string;
  try {
    origin = siteOrigin(request);
  } catch {
    return failure("UNAVAILABLE", 503);
  }
  const params = new URL(request.url).searchParams;
  const recovery = params.get("flow") === "recovery";
  const send = (path: string) =>
    NextResponse.redirect(new URL(path, origin), {
      status: 303,
      headers: privateHeaders,
    });
  const expired = () =>
    send((recovery ? "/forgot-password" : "/verify-email") + "?status=expired");
  const code = params.get("code");
  if (params.has("error") || !code || !/^[-\w]{8,512}$/.test(code))
    return expired();
  try {
    const client = await getServerClient({
      writable: true,
      recovery,
      remember: false,
    });
    let recoveryEvent = false;
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") recoveryEvent = true;
    });
    const flowId = params.get("sb_flow_id") ?? undefined;
    const { data, error } = await client.auth
      .exchangeCodeForSession(code, {
        flowId,
      })
      .finally(() => subscription.unsubscribe());
    if (error || !data.session || !data.user.email_confirmed_at)
      return expired();
    // Recovery has its own PKCE verifier and short-lived cookie namespace.
    if (recovery) {
      if (!recoveryEvent) return expired();
      await markRecovery(data.session.access_token);
      return send("/reset-password");
    }
    const { data: membership, error: lookup } = await client
      .from("organization_members")
      .select("organization_id")
      .maybeSingle();
    return send(
      membership && !lookup ? "/dashboard?status=verified" : "/company/profile",
    );
  } catch {
    return expired();
  }
}
