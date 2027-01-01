import { useEffect, useRef, useState } from "react";
import { useSignal } from "./client";
export function useTyping(id: string) {
  const [typing, set] = useState(false);
  const timeout = useRef<number | undefined>(undefined),
    next = useRef(0);
  useEffect(() => () => clearTimeout(timeout.current), [id]);
  useSignal((signal) => {
    if (
      signal.kind === "offline" ||
      (signal.id === id && signal.kind === "message")
    ) {
      clearTimeout(timeout.current);
      set(false);
    } else if (signal.id === id && signal.kind === "typing") {
      clearTimeout(timeout.current);
      set(true);
      timeout.current = window.setTimeout(() => set(false), 5000);
    }
  });
  function notify() {
    if (Date.now() < next.current || !navigator.onLine) return;
    next.current = Date.now() + 3000;
    void fetch("/api/messages/typing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ thread: id }),
    }).catch(() => {});
  }
  return { typing, notify };
}
