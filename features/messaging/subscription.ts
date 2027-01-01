import type { Client } from "@/lib/supabase/session";
import type { Signal } from "./types";
// One channel per stream. Never forward WAL records, user IDs or tokens to the browser.
export function subscribe(
  db: Client,
  org: string,
  thread: string | null,
  emit: (event: Signal) => void,
  failed: () => void,
) {
  let stopped = false,
    version = 0;
  async function refresh(signal: Signal) {
    const current = ++version;
    try {
      const { data, error } = await db.rpc("chat_unread");
      if (stopped || current !== version) return;
      if (error) return failed();
      emit({ ...signal, count: Number(data) });
    } catch {
      if (!stopped) failed();
    }
  }
  const channel = db.channel("inbox-" + crypto.randomUUID());
  channel.on(
    "postgres_changes",
    {
      event: "UPDATE",
      schema: "public",
      table: "conversation_members",
      filter: "organization_id=eq." + org,
    },
    ({ new: row }) => {
      if (!stopped && row.organization_id === org) {
        emit({
          kind: "change",
          id: row.conversation_id,
          activity: row.activity,
          unread: row.unread,
          peerRead: row.peer_read_seq,
          read: row.read_seq,
        });
        void refresh({ kind: "count" });
      }
    },
  );
  if (thread)
    channel.on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: "conversation_id=eq." + thread,
      },
      ({ new: row }) => {
        if (!stopped && row.conversation_id === thread)
          emit({
            kind: "message",
            id: thread,
            ...(Number.isSafeInteger(row.seq) ? { seq: row.seq } : {}),
          });
      },
    );
  channel.subscribe((state) => {
    if (stopped) return;
    if (state === "SUBSCRIBED") {
      emit({ kind: "ready" });
      void refresh({ kind: "count" });
    } else if (["CLOSED", "CHANNEL_ERROR", "TIMED_OUT"].includes(state))
      failed();
  });
  return () => {
    if (stopped) return;
    stopped = true;
    void db
      .removeChannel(channel)
      .finally(() => db.realtime.disconnect())
      .catch(() => {});
  };
}
