import { z } from "zod";
import { authorize, failure, problem } from "@/features/messaging/server";
import { typingTopic } from "@/features/messaging/typing";
import { siteOrigin } from "@/lib/security/origin";
import { privateHeaders } from "@/lib/supabase/session";
import { read } from "@/lib/security/read";

export async function POST(request: Request) {
  try {
    if (request.headers.get("origin") !== siteOrigin(request))
      return problem("Same origin required.", 403);
    if (request.headers.get("content-type") !== "application/json")
      return problem("JSON required.", 415);
    const body = await read(request, 128);
    const parsed = z
      .strictObject({ thread: z.uuid() })
      .safeParse(JSON.parse(body?.toString() || "null"));
    if (!parsed.success) return problem("Invalid conversation.", 400);
    const auth = await authorize("typing");
    if (auth instanceof Response) return auth;
    const { thread } = parsed.data,
      { org, db } = auth;
    const { data, error } = await db
      .from("conversations")
      .select("buyer_organization_id,seller_organization_id")
      .eq("id", thread)
      .eq("status", "open")
      .maybeSingle();
    if (error || !data) return problem("Conversation unavailable.", 404);
    const { buyer_organization_id: buyer, seller_organization_id: seller } =
      data;
    if (org !== buyer && org !== seller)
      return problem("Conversation unavailable.", 404);
    const topic = typingTopic(thread, org === buyer ? seller : buyer);
    if (topic) {
      const result = await db
        .channel(topic)
        .httpSend("typing", { active: true }, { timeout: 2500 });
      if (!result.success) return failure("typing");
    }
    return new Response(null, { status: 204, headers: privateHeaders });
  } catch (e) {
    return e instanceof SyntaxError
      ? problem("Invalid JSON.", 400)
      : failure("typing");
  }
}
