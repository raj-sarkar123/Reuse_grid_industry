import "server-only";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { readPublicConfig } from "./config";
export const authName =
  process.env.NODE_ENV === "production" ? "__Host-rg-auth" : "rg-auth";
export const recoveryName = authName + "-reset";
export const rememberName = authName + "-remember";
export const secureCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};
export const privateHeaders = {
  "Cache-Control": "private, no-store, max-age=0, must-revalidate",
  Pragma: "no-cache",
  Expires: "0",
};
export const isSession = (name: string) =>
  name === authName || name.startsWith(authName + ".");
type Entry = { name: string; value: string };
export function sessionClient(
  read: () => Entry[],
  write: (name: string, value: string, options: CookieOptions) => void,
  recovery = false,
  remember = read().some((c) => c.name === rememberName && c.value === "1"),
  onThrottle?: (retryAfter: string | null) => void,
) {
  const { url, key } = readPublicConfig();
  return createServerClient(url, key, {
    ...(onThrottle ? {global: {fetch: async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
      const response = await fetch(input,init);
      if(response.status === 429) onThrottle(response.headers.get("retry-after"));
      return response;
    }}} : {}),
    cookieOptions: {
      name: recovery ? recoveryName : authName,
      ...secureCookie,
    },
    cookies: {
      getAll: read,
      setAll(entries) {
        for (const { name, value, options } of entries) {
          const attributes = { ...options, ...secureCookie };
          if (value && options.maxAge !== 0) {
            if (name.includes("code-verifier")) attributes.maxAge = 3600;
            else if (recovery) attributes.maxAge = 600;
            else if (remember) attributes.maxAge = 2592000;
            else {
              delete attributes.maxAge;
              delete attributes.expires;
            }
          }
          write(name, value, attributes);
        }
      },
    },
  });
}
export type Client = ReturnType<typeof sessionClient>;
export async function validatedUser(client: Client) {
  const {
    data: { user },
    error,
  } = await client.auth.getUser();
  if (error || !user) return null;
  const active = await client.rpc("has_active_session");
  return !active.error && active.data === true ? user : null;
}
