import "server-only";
import { cookies } from "next/headers";
import { sessionClient } from "./session";
export async function getServerClient({
  writable = false,
  recovery = false,
  remember,
}: { writable?: boolean; recovery?: boolean; remember?: boolean } = {}) {
  const store = await cookies();
  return sessionClient(
    () => store.getAll(),
    (name, value, options) => {
      // Proxy persists refreshed cookies for read-only Server Components.
      if (writable) store.set(name, value, options);
    },
    recovery,
    remember,
  );
}
