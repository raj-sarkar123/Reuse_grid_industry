import { readFile } from "node:fs/promises";
import path from "node:path";
// MapLibre 6 ships a separate module worker. Bundle it with the installed version.
export const dynamic = "force-static";
export async function GET() {
  const file = path.join(
    process.cwd(),
    "node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs",
  );
  return new Response(await readFile(file, "utf8"), {
    headers: {
      "Content-Type": "text/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
