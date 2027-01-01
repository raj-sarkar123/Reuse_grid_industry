"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, reason, useSignal } from "./client";
import { merge } from "./merge";
import type { Thread } from "./types";
export function useThread(id: string) {
  const [data, set] = useState<Thread>(),
    [error, fail] = useState(""),
    [older, paging] = useState(false);
  const latest = useRef(0),
    seen = useRef(0),
    running = useRef(false),
    again = useRef(false),
    alive = useRef(false),
    loading = useRef(false);
  const sync = useCallback(async () => {
    if (running.current) {
      again.current = true;
      return;
    }
    running.current = true;
    try {
      do {
        again.current = false;
        const page = await api<Thread>({
          action: "history",
          thread: id,
          newer: latest.current || undefined,
        });
        if (!alive.current) return;
        latest.current = page.messages.at(-1)?.seq ?? latest.current;
        seen.current = Math.max(seen.current, page.read);
        set((old) => ({
          ...page,
          read: Math.max(old?.read ?? 0, page.read),
          peerRead: Math.max(old?.peerRead ?? 0, page.peerRead),
          messages: merge(old?.messages ?? [], page.messages),
        }));
        fail("");
        if (page.messages.length && page.latest > latest.current)
          again.current = true;
      } while (again.current && alive.current);
    } catch (e) {
      if (alive.current) {
        again.current = false;
        fail(reason(e));
      }
    } finally {
      running.current = false;
    }
  }, [id]);
  useEffect(() => {
    alive.current = true;
    void sync();
    return () => {
      alive.current = false;
    };
  }, [sync]);
  useSignal((event) => {
    if (event.kind === "ready" || (event.kind === "message" && event.id === id))
      void sync();
    if (event.kind === "change" && event.id === id) {
      seen.current = Math.max(seen.current, event.read ?? 0);
      set((old) =>
        old
          ? {
              ...old,
              read: Math.max(old.read, event.read ?? 0),
              peerRead: Math.max(old.peerRead, event.peerRead ?? 0),
            }
          : old,
      );
    }
  });
  async function loadOlder() {
    const before = data?.messages[0]?.seq;
    if (!before || before <= 1 || loading.current) return;
    loading.current = true;
    paging(true);
    try {
      const page = await api<Thread>({
        action: "history",
        thread: id,
        older: before,
      });
      set((old) =>
        old ? { ...old, messages: merge(old.messages, page.messages) } : old,
      );
      fail("");
    } catch (e) {
      fail(reason(e));
    } finally {
      paging(false);
      loading.current = false;
    }
  }
  const mark = useCallback(async () => {
    const seq = latest.current;
    if (!seq || seq <= seen.current || document.visibilityState !== "visible")
      return;
    seen.current = seq;
    try {
      await api({ action: "seen", thread: id, seen: seq });
      set((old) => (old ? { ...old, read: Math.max(old.read, seq) } : old));
    } catch (e) {
      if (seen.current === seq) seen.current = 0;
      fail(reason(e));
    }
  }, [id]);
  return { data, error, older, loadOlder, sync, mark };
}
