"use client";
import { createBrowserClient } from "@supabase/ssr";
import { readPublicConfig } from "./config";
export function getBrowserClient() {
  const { url, key } = readPublicConfig();
  // Public reads only. The authenticated session is owned by server handlers.
  return createBrowserClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
