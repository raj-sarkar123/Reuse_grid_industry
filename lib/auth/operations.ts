import "server-only";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  schemas,
  type Failure,
  type Mode,
} from "@/features/account/validation";
import {
  authName,
  secureCookie,
  rememberName,
  privateHeaders,
  type Client,
} from "@/lib/supabase/session";
import { getServerClient } from "@/lib/supabase/server";
import { destination } from "@/lib/security/redirects";
import { authorizeRecovery } from "./recovery";
export function failure(error: Failure, status = 400, retry?: number) {
  const requestId = crypto.randomUUID();
  console.warn(JSON.stringify({ feature: "auth", requestId, code: error, status }));
  return NextResponse.json(
    { error },
    {
      status,
      headers: {
        ...privateHeaders,
        "X-Request-Id": requestId,
        ...(retry ? { "Retry-After": String(retry) } : {}),
      },
    },
  );
}
function done(next?: string) {
  return NextResponse.json({ ok: true, next }, { headers: privateHeaders });
}
async function clearCookies() {
  const jar = await cookies();
  for (const c of jar.getAll())
    if (c.name.startsWith(authName))
      jar.set(c.name, "", { ...secureCookie, maxAge: 0 });
}
export async function logout() {
  let revoked = false;
  try {
    const client = await getServerClient({ writable: true });
    revoked = !(await client.auth.signOut({ scope: "local" })).error;
  } catch {
  } finally {
    await clearCookies();
  }
  return revoked ? done("/") : failure("LOGOUT_FAILED", 503);
}
async function finishReset(client: Client, password: string) {
  if (!(await authorizeRecovery(client)))
    return failure("SESSION_EXPIRED", 401);
  const { error } = await client.auth.updateUser({ password });
  if (error) return providerError(error, "reset");
  try {
    await client.auth.signOut({ scope: "global" });
  } finally {
    await clearCookies();
  }
  return done("/login?status=reset");
}
function providerError(error: { code?: string; status?: number; message?:string }, mode: Mode, retryAfter?:string|null) {
  // AuthError does not retain HTTP headers. Some Auth endpoints return the
  // minimum interval only in the error text. Never echo provider text.
  const header = retryAfter?.trim();
  const delay = header && /^\d+$/.test(header) ? Number(header)
    : header ? Math.ceil((Date.parse(header)-Date.now())/1000) : 0;
  const seconds = Number(error.message?.match(/(\d+)\s+seconds?\b/i)?.[1]);
  const wait = Math.max(Number.isSafeInteger(delay) ? delay : 0, Number.isSafeInteger(seconds) ? seconds : 0, 0) || undefined;
  if (error.code === "over_email_send_rate_limit")
    return failure("EMAIL_LIMIT", 429, wait);
  // Supabase can return unexpected_failure for an SMTP rejection. Never
  // forward the raw provider message or mistake it for a successful signup.
  if (mode === "signup" || mode === "resend") {
    if (error.code === "email_address_invalid") return failure("EMAIL_ADDRESS_INVALID");
    if (error.code === "signup_disabled" || error.code === "email_provider_disabled")
      return failure("SIGNUP_DISABLED", 403);
    if (error.status !== 429 && (
      error.code === "email_address_not_authorized" ||
      /error sending (?:confirmation|verification) email|525\s+["']?5\.7\.1\s+unauthorized ip address/i.test(error.message ?? "")
    )) return failure("EMAIL_DELIVERY_FAILED", 502);
  }
  if (
    mode === "signup" &&
    [
      "email_exists",
      "user_already_exists",
      "already_confirmed",
      "email_verified",
    ].includes(error.code ?? "")
  )
    return failure("SIGNUP_CONFLICT", 409);
  if (error.status === 429) return failure("RATE_LIMIT_EXCEEDED", 429, wait);
  if (!error.status || error.status >= 500) return failure("UNAVAILABLE", 503);
  if (error.code === "weak_password") return failure("PASSWORD_TOO_WEAK");
  if (mode === "login")
    return error.code === "email_not_confirmed"
      ? failure("EMAIL_NOT_VERIFIED", 403)
      : failure("INVALID_CREDENTIALS", 401);
  if (mode === "reset") return failure("PASSWORD_RESET_FAILED");
  if (
    [
      "user_already_exists",
      "email_exists",
      "user_not_found",
      "email_verified",
      "already_confirmed",
    ].includes(error.code ?? "")
  )
    return mode === "signup" ? failure("UNAVAILABLE", 503) : done();
  return failure("UNAVAILABLE", 503);
}
export async function perform(mode: Mode, body: unknown, origin: string) {
  const recovery = mode === "forgot" || mode === "reset";
  if (recovery && (process.env.AUTH_SECRET?.length ?? 0) < 32)
    return failure("UNAVAILABLE", 503);
  const callback = origin + "/auth/callback";
  if (mode === "login") {
    const { email, password, remember, next } = schemas.login.parse(body);
    const client = await getServerClient({ writable: true, remember });
    const { error, data } = await client.auth.signInWithPassword({
      email,
      password,
    });
    if (error) return providerError(error, mode);
    if (!data.user.email_confirmed_at) {
      await client.auth.signOut({ scope: "local" });
      return failure("EMAIL_NOT_VERIFIED", 403);
    }
    const jar = await cookies();
    jar.set(rememberName, remember ? "1" : "", {
      ...secureCookie,
      maxAge: remember ? 2592000 : 0,
    });
    const membership = await client
      .from("organization_members")
      .select("organization_id")
      .maybeSingle();
    return done(
      !membership.error && !membership.data
        ? "/company/profile"
        : destination(next),
    );
  }
  let retryAfter: string | null = null;
  const client = await getServerClient({
    writable: true,
    recovery,
    remember: false,
    onThrottle: value => {retryAfter = value;},
  });
  if (mode === "reset")
    return finishReset(client, schemas.reset.parse(body).password);
  if (mode === "signup") {
    const { email, password, fullName } = schemas.signup.parse(body);
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: callback, data: { full_name: fullName } },
    });
    if (error) return providerError(error, mode,retryAfter);
    if (!data.user) return failure("UNAVAILABLE", 503);
    if (!data.session && data.user.identities?.length === 0)
      return failure("SIGNUP_CONFLICT", 409);
    return done(
      data.session && data.user.email_confirmed_at
        ? "/company/profile"
        : "/verify-email",
    );
  }
  const { email } = schemas[mode].parse(body);
  const { error } =
    mode === "forgot"
      ? await client.auth.resetPasswordForEmail(email, {
          redirectTo: callback + "?flow=recovery",
        })
      : await client.auth.resend({
          email,
          type: "signup",
          options: { emailRedirectTo: callback },
        });
  return error ? providerError(error, mode,retryAfter) : done();
}
