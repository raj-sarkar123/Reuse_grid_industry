import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import {
  recoveryName,
  secureCookie,
  validatedUser,
  type Client,
} from "@/lib/supabase/session";
function proof(token: string, expires: string) {
  const key = process.env.AUTH_SECRET;
  if (!key || key.length < 32) throw Error("Missing authentication secret");
  return createHmac("sha256", key)
    .update("recovery:" + expires + ":" + token)
    .digest("hex");
}
export async function markRecovery(token: string) {
  const expires = String(Date.now() + 600000);
  (await cookies()).set(
    recoveryName + "-proof",
    expires + "." + proof(token, expires),
    { ...secureCookie, maxAge: 600 },
  );
}
export async function authorizeRecovery(client: Client) {
  const value = (await cookies()).get(recoveryName + "-proof")?.value;
  if (!value) return false;
  const [expires, signature] = value.split(".");
  if (!Number.isSafeInteger(Number(expires)) || Number(expires) <= Date.now())
    return false;
  const result = await client.auth.getClaims();
  if (result.error || !result.data) return false;
  // The token is used only to bind the proof after verification, never as a source of user data.
  const token = (await client.auth.getSession()).data.session?.access_token;
  return Boolean(
    token &&
    /^[0-9a-f]{64}$/.test(signature) &&
    timingSafeEqual(
      Buffer.from(proof(token, expires)),
      Buffer.from(signature),
    ) &&
    (await validatedUser(client))?.email_confirmed_at,
  );
}
