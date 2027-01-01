import { companyRequest } from "@/features/map/query";
import { publicClient } from "@/features/company/data";
import { read } from "@/lib/security/read";
import { siteOrigin } from "@/lib/security/origin";
import { privateHeaders } from "@/lib/supabase/session";
const send = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: privateHeaders });
export async function POST(request: Request) {
  try {
    if (request.headers.get("origin") !== siteOrigin(request))
      return send({ message: "Reload the page." }, 403);
    if (
      request.headers.get("content-type")?.split(";")[0] !== "application/json"
    )
      return send({ message: "JSON required." }, 415);
    const raw = await read(request, 1024);
    if (!raw) return send({ message: "Invalid request." }, 413);
    const parsed = companyRequest.safeParse(JSON.parse(raw.toString()));
    if (!parsed.success)
      return send({ message: "Invalid company or bounds." }, 400);
    const q = parsed.data,
      db = publicClient();
    const { data, error } = await (
      "id" in q
        ? db.rpc("map_company_preview", { company: q.id })
        : db.rpc("get_map_companies", q)
    ).abortSignal(request.signal);
    if (error) {
      if (error.code === "PGRST202")
        return send(
          { message: "Company pins need database migration 0012." },
          503,
        );
      throw Error();
    }
    if ("id" in q)
      return data
        ? send(data)
        : send({ message: "This headquarters is no longer shared." }, 404);
    return send({ items: data.slice(0, 200), truncated: data.length > 200 });
  } catch (e) {
    if (e instanceof SyntaxError)
      return send({ message: "Invalid JSON." }, 400);
    if (!request.signal.aborted)
      console.warn(
        JSON.stringify({
          feature: "map",
          operation: "companies",
          code: "UNAVAILABLE",
        }),
      );
    return send(
      { message: "Company locations are temporarily unavailable." },
      503,
    );
  }
}
