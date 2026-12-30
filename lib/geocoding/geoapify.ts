import { z } from "zod";
import { coordinates, placeSchema } from "@/features/company/schema";
export const query = z.union([
  z.strictObject({ text: z.string().trim().min(3).max(250) }),
  coordinates.strict(),
]);
export async function geocode(input: z.infer<typeof query>, key: string) {
  const search = "text" in input;
  const url = new URL(
    "https://api.geoapify.com/v1/geocode/" + (search ? "search" : "reverse"),
  );
  const params = url.searchParams;
  params.set("format", "json");
  params.set("limit", search ? "5" : "1");
  if (search) params.set("text", input.text);
  else {
    params.set("lat", String(input.latitude));
    params.set("lon", String(input.longitude));
  }
  params.set("apiKey", key);
  const res = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(7000),
    redirect: "error",
  });
  if (res.status === 429) return null;
  if (!res.ok) throw Error("Provider unavailable");
  const raw = z
    .object({
      results: z.array(
        z.object({ lat: z.number(), lon: z.number(), formatted: z.string() }),
      ),
    })
    .parse(await res.json());
  return raw.results
    .slice(0, 5)
    .map((r) =>
      placeSchema.parse({
        latitude: r.lat,
        longitude: r.lon,
        address: r.formatted,
      }),
    );
}
