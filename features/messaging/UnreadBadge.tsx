"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageCircleMore } from "lucide-react";
import { useEffect, useState } from "react";
import type { Signal } from "./types";
export default function UnreadBadge() {
  const path = usePathname();
  const thread = path.match(/^\/messages\/([\da-f-]{36})$/i)?.[1];
  const [count, setCount] = useState(0),
    [offline, setOffline] = useState(false);
  useEffect(() => {
    let source: EventSource | undefined;
    const emit = (detail: Signal) =>
      window.dispatchEvent(new CustomEvent("rg-inbox", { detail }));
    function connect() {
      source?.close();
      const stream = new EventSource(
        "/api/messages/live" + (thread ? "?thread=" + thread : ""),
      );
      source = stream;
      stream.onmessage = (event) => {
        if (stream !== source) return;
        const detail = JSON.parse(event.data) as Signal;
        if (detail.count !== undefined) setCount(detail.count);
        setOffline(false);
        emit(detail);
      };
      stream.onerror = () => {
        if (stream === source) {
          setOffline(true);
          emit({ kind: "offline" });
        }
      };
    }
    connect();
    const retry = () => {
      if (source?.readyState !== EventSource.OPEN) connect();
    };
    window.addEventListener("online", retry);
    window.addEventListener("rg-reconnect", connect);
    return () => {
      source?.close();
      source = undefined;
      window.removeEventListener("online", retry);
      window.removeEventListener("rg-reconnect", connect);
    };
  }, [thread]);
  return (
    <Link
      href="/messages"
      prefetch={false}
      title={offline ? "Live messages disconnected" : "Company messages"}
      aria-label={"Messages, " + count + " unread"}
      className="chat-link relative inline-grid place-items-center text-primary hover:bg-surface-subtle"
    >
      <MessageCircleMore size={20} />
      {count > 0 && (
        <span className="absolute -top-1 -right-1 rounded-full bg-primary px-1.5 text-white text-label-sm">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
