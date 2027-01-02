import { z } from "zod";
import { authorize, failure, problem } from "@/features/messaging/server";
import { typingTopic } from "@/features/messaging/typing";
import { subscribe } from "@/features/messaging/subscription";
import { siteOrigin } from "@/lib/security/origin";
import { privateHeaders } from "@/lib/supabase/session";
export const runtime = "nodejs";
export const maxDuration = 300;
export async function GET(request: Request) {
  try {
    const origin = request.headers.get("origin");
    if (
      (origin && origin !== siteOrigin(request)) ||
      request.headers.get("sec-fetch-site") !== "same-origin"
    )
      return problem("Same origin required.", 403);
    const thread = new URL(request.url).searchParams.get("thread");
    if (thread !== null && !z.uuid().safeParse(thread).success)
      return problem("Invalid conversation.", 400);
    const result = await authorize("stream");
    if (result instanceof Response) return result;
    const { db, org } = result;
    if (thread) {
      const { data, error } = await db
        .from("conversation_members")
        .select("conversation_id")
        .eq("conversation_id", thread)
        .eq("organization_id", org)
        .maybeSingle();
      if (error || !data) return problem("Conversation unavailable.", 404);
    }
    // The user and active database session have already been verified by authorize.
    const session = (await db.auth.getSession()).data.session;
    if (!session) return problem("Sign in again.", 401);
    await db.realtime.setAuth(session.access_token);
    let close = () => {};
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        let stopTyping = () => {};
        let ended = false,
          stop = () => {};
        const encode = new TextEncoder();
        const send = (s: string) => {
          if (!ended)
            try {
              controller.enqueue(encode.encode(s));
            } catch {
              close();
            }
        };
        // Transport keepalive only. No timer reads the database.
        const heartbeat = setInterval(() => send(": keepalive\n\n"), 20000);
        const expiry = setTimeout(
          () => close(),
          Math.min(240000, Math.max(0, (session.expires_at ?? 0) * 1000 - Date.now())),
        );
        close = () => {
          if (ended) return;
          ended = true;
          clearInterval(heartbeat);
          clearTimeout(expiry);
          request.signal.removeEventListener("abort", close);
          stopTyping();
          stop();
          try {
            controller.close();
          } catch {
            /* reader cancelled */
          }
        };
        if (request.signal.aborted) return close();
        request.signal.addEventListener("abort", close, { once: true });
        send("retry: 4000\n\n");
        try {
          stop = subscribe(
            db,
            org,
            thread,
            (event) => send("data: " + JSON.stringify(event) + "\n\n"),
            () => queueMicrotask(close),
          );
        } catch {
          close();
        }
        // A failed optional broadcast must never disconnect Postgres Changes.
        const topic = thread && typingTopic(thread, org);
        if (!ended && topic && thread) {
          try {
            const pulse = db.channel(topic);
            stopTyping = () => {
              void db.removeChannel(pulse).catch(() => {});
            };
            pulse
              .on("broadcast", { event: "typing" }, () =>
                send(
                  "data: " +
                    JSON.stringify({ kind: "typing", id: thread }) +
                    "\n\n",
                ),
              )
              .subscribe();
          } catch {
            stopTyping();
          }
        }
      },
      cancel() {
        close();
      },
    });
    return new Response(stream, {
      headers: {
        ...privateHeaders,
        "Content-Type": "text/event-stream",
        "X-Accel-Buffering": "no",
        "Cache-Control": "private, no-store, no-transform",
      },
    });
  } catch {
    return failure("stream");
  }
}
