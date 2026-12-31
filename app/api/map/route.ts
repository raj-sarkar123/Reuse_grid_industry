import { publicClient } from "@/features/company/data";
import { getServerClient } from "@/lib/supabase/server";
import { privateHeaders } from "@/lib/supabase/session";
import { siteOrigin } from "@/lib/security/origin";
import { read } from "@/lib/security/read";
import { providerBudget, throttle } from "@/lib/security/rate-limit";
import { requestSchema, placeRequest } from "@/features/map/query";
import { geocode } from "@/lib/geocoding/geoapify";
import { photon } from "@/lib/geocoding/photon";
function respond(data: unknown, status = 200, wait?: number) {
  return Response.json(data, {
    status,
    headers: {
      ...privateHeaders,
      ...(wait ? { "Retry-After": String(wait) } : {}),
    },
  });
}
export async function POST(request: Request) {
  const started = Date.now();
  let operation = "viewport";
  try {
    if (request.headers.get("origin") !== siteOrigin(request))
      return respond({ message: "Reload the page." }, 403);
    if (
      request.headers.get("content-type")?.split(";")[0] !== "application/json"
    )
      return respond({ message: "JSON required." }, 415);
    const bytes = await read(request, 8192);
    if (!bytes) return respond({ message: "Invalid map request." }, 413);
    const body = JSON.parse(bytes.toString());
    const place = placeRequest.safeParse(body);
    if (place.success) operation = "place";
    const wait = await throttle(
      place.success ? "mapPlace" : "mapViewport",
      request.headers,
    );
    if (wait)
      return respond(
        {
          message: "Request limit reached. Try again in " + wait + " seconds.",
        },
        429,
        wait,
      );
    if (place.success) {
      const key = process.env.GEOAPIFY_API_KEY;
      if (!key && process.env.NODE_ENV !== "development")
        return respond(
          { message: "Place search unavailable. Pan the map instead." },
          503,
        );
      const delay = await providerBudget();
      if (delay)
        return respond(
          { message: "Place search is busy. Try again later." },
          429,
          delay,
        );
      const places = key
        ? await geocode(place.data, key)
        : await photon(place.data);
      return places
        ? respond(places)
        : respond({ message: "Place search is busy." }, 429);
    }
    const result = requestSchema.safeParse(body);
    if (!result.success)
      return respond({ message: "Invalid bounds or filters." }, 400);
    const maximum = Math.min(
      500,
      Math.max(1, parseInt(process.env.MAP_MAX_RESULTS || "250", 10) || 250),
    );
    const db = await getServerClient({ writable: true });
    const { data, error } = await db
      .rpc("get_map_listings", {
        ...result.data,
        cap: Math.min(maximum, result.data.cap ?? maximum),
      })
      .abortSignal(request.signal);
    if (error || !data) throw Error();
    console.info(
      JSON.stringify({
        feature: "map",
        operation,
        count: data.total,
        ms: Date.now() - started,
      }),
    );
    // Explicit public permalink only. Never add owner inventory to viewport discovery.
    if (result.data.focus && data.items.length === 0) {
      const preview = await publicClient()
        .rpc("get_map_listings", { ...result.data, cap: 1 })
        .abortSignal(request.signal);
      if (preview.error) throw Error();
      if (preview.data?.items.length)
        return respond({
          ...preview.data,
          items: [{ ...preview.data.items[0], preview: true }],
        });
    }
    return respond(data);
  } catch (e) {
    if (e instanceof SyntaxError)
      return respond({ message: "Invalid JSON." }, 400);
    if (!request.signal.aborted)
      console.warn(
        JSON.stringify({ feature: "map", operation, code: "UNAVAILABLE" }),
      );
    return respond(
      {
        message:
          "Unable to load " +
          (operation === "place" ? "places" : "materials") +
          ". Please retry.",
      },
      503,
    );
  }
}
