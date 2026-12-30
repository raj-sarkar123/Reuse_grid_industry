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
  return NextResponse.json(
    { error },
    {
      status,
      headers: {
        ...privateHeaders,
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
function providerError(error: { code?: string; status?: number }, mode: Mode) {
  if (error.status === 429) return failure("RATE_LIMIT_EXCEEDED", 429, 60);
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
    return done(mode === "signup" ? "/verify-email" : undefined);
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
    return done(destination(next));
  }
  const client = await getServerClient({
    writable: true,
    recovery,
    remember: false,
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
    if (error) return providerError(error, mode);
    return done(data.session ? "/dashboard" : "/verify-email");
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
  return error ? providerError(error, mode) : done();
}
