import { command } from "@/features/messaging/schema";
import { authorize, failure, problem } from "@/features/messaging/server";
import { privateHeaders } from "@/lib/supabase/session";
import { siteOrigin } from "@/lib/security/origin";
import { read } from "@/lib/security/read";
export async function POST(request: Request) {
  let operation = "parse";
  try {
    if (request.headers.get("origin") !== siteOrigin(request))
      return problem("Reload the page.", 403);
    if (
      request.headers.get("content-type")?.split(";")[0] !== "application/json"
    )
      return problem("JSON required.", 415);
    const raw = await read(request, 32768);
    if (!raw) return problem("Request too large.", 413);
    const parsed = command.safeParse(JSON.parse(raw.toString()));
    if (!parsed.success)
      return problem("Invalid message, identifier or quantity.", 400);
    const { action, ...args } = parsed.data;
    operation = action;
    const auth = await authorize(action);
    if (auth instanceof Response) return auth;
    const { db } = auth,
      q = parsed.data;
    const { data, error } = await (q.action === "inbox"
      ? db.rpc("chat_inbox", {
          search: q.search,
          before_time: q.cursor?.activity ?? null,
          before_id: q.cursor?.id ?? null,
        })
      : q.action === "history"
        ? db.rpc("chat_thread", args)
        : q.action === "seen"
          ? db.rpc("chat_read", args)
          : db.rpc("chat_send", args));
    if (error) return failure(action, error.code);
    if (action === "history" && !data)
      return problem("Conversation unavailable.", 404);
    return Response.json(data ?? null, { headers: privateHeaders });
  } catch (e) {
    return e instanceof SyntaxError
      ? problem("Invalid JSON.", 400)
      : failure(operation);
  }
}
