"use client";
import Link from "next/link";
import NavigationHint from "@/components/NavigationHint";
import { usePathname } from "next/navigation";
import { MessageCircleMore } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { switchConversation } from "./client";
import type { Signal } from "./types";
export default function UnreadBadge() {
  const path = usePathname();
  const thread = path.match(/^\/messages\/([\da-f-]{36})$/i)?.[1];
  const [count, setCount] = useState(0),
    [offline, setOffline] = useState(false);
  // Retain org updates until the replacement stream has joined. Ignore old
  // thread messages and typing during the handoff. A gap requires a resync.
  const live = useRef<EventSource | undefined>(undefined);
  useEffect(
    () => () => {
      live.current?.close();
      live.current = undefined;
    },
    [],
  );
  useEffect(() => {
    let source: EventSource | undefined;
    const emit = (detail: Signal) =>
      window.dispatchEvent(new CustomEvent("rg-inbox", { detail }));
    function connect() {
      if (source && source !== live.current) source.close();
      const stream = new EventSource(
        "/api/messages/live" + (thread ? "?thread=" + thread : ""),
      );
      source = stream;
      stream.onmessage = (event) => {
        const detail = JSON.parse(event.data) as Signal;
        if (stream !== source) {
          if (stream === live.current && detail.kind === "change")
            emit({ ...detail, continuous: true });
          return;
        }
        if (detail.kind === "ready") {
          const previous = live.current;
          if (previous && previous !== stream) {
            detail.continuous = previous.readyState === EventSource.OPEN;
            previous.close();
          }
          live.current = stream;
        }
        if (detail.count !== undefined) setCount(detail.count);
        setOffline(false);
        emit(detail);
      };
      stream.onerror = () => {
        if (stream === live.current) live.current = undefined;
        if (stream !== source) {
          stream.close();
          return;
        }
        live.current?.close();
        live.current = undefined;
        setOffline(true);
        emit({ kind: "offline" });
      };
    }
    connect();
    const retry = () => {
      if (source?.readyState !== EventSource.OPEN) connect();
    };
    window.addEventListener("online", retry);
    window.addEventListener("rg-reconnect", connect);
    return () => {
      if (source !== live.current) source?.close();
      source = undefined;
      window.removeEventListener("online", retry);
      window.removeEventListener("rg-reconnect", connect);
    };
  }, [thread]);
  return (
    <Link
      href="/messages"
      onClick={thread ? switchConversation : undefined}
      title={offline ? "Live messages disconnected" : "Company messages"}
      aria-label={"Messages, " + count + " unread"}
      className="chat-link relative inline-grid place-items-center text-primary hover:bg-surface-subtle"
    >
      <MessageCircleMore size={20} />
      <NavigationHint />
      {count > 0 && (
        <span className="absolute -top-1 -right-1 rounded-full bg-primary px-1.5 text-white text-label-sm">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
