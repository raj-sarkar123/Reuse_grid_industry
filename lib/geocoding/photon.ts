import { z } from "zod";
// Photon permits very occasional demo searches only. Never select this in production.
const feature = z.object({
  geometry: z.object({ coordinates: z.tuple([z.number(), z.number()]) }),
  properties: z.record(z.string(), z.unknown()),
});
export async function photon(
  input: { text: string } | { latitude: number; longitude: number },
) {
  if (process.env.NODE_ENV !== "development") throw Error("Development only");
  const search = "text" in input;
  const url = new URL(
    "https://photon.komoot.io/" + (search ? "api" : "reverse"),
  );
  const params = url.searchParams;
  params.set("limit", search ? "5" : "1");
  params.set("lang", "en");
  if (search) params.set("q", input.text);
  else {
    params.set("lat", String(input.latitude));
    params.set("lon", String(input.longitude));
  }
  const res = await fetch(url, {
    headers: { "User-Agent": "ReUseGrid/0.3 (local headquarters picker)" },
    signal: AbortSignal.timeout(9000),
    cache: "no-store",
    redirect: "error",
  });
  if (res.status === 429) return null;
  if (!res.ok) throw Error("Photon unavailable");
  return z
    .object({ features: z.array(feature) })
    .parse(await res.json())
    .features.map(({ geometry, properties: p }) => {
      const [longitude, latitude] = geometry.coordinates;
      const fields = [
        p.name,
        p.housenumber,
        p.street,
        p.district,
        p.city,
        p.state,
        p.postcode,
        p.country,
      ].filter((x): x is string => typeof x === "string" && !!x);
      return { longitude, latitude, address: [...new Set(fields)].join(", ") };
    })
    .filter(
      (p) =>
        p.address && Math.abs(p.latitude) <= 90 && Math.abs(p.longitude) <= 180,
    );
}
