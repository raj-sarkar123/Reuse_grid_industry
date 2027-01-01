"use client";
import { useEffect, useState, useMemo } from "react";
import { Plus, MessageCircleMore, MessagesSquare, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThreadEntry } from "./useThread";
import {
  api,
  reason,
  useSignal,
  when,
  switchConversation,
  AccessError,
} from "./client";
import { Avatar } from "./Avatar";
import Conversation from "./Conversation";
import type { Row } from "./types";
export default function Inbox() {
  const thread = usePathname().split("/")[2];
  const [cache] = useState(() => new Map<string, ThreadEntry>());
  const active = useMemo(
    () => (thread ? (cache.get(thread) ?? new ThreadEntry(thread)) : undefined),
    [thread, cache],
  );
  useEffect(() => {
    if (!active) return;
    cache.delete(active.id);
    cache.set(active.id, active);
    for (const [id, entry] of cache) {
      if (cache.size <= 20) break;
      if (!entry.get().busy && !entry.get().draft) cache.delete(id);
    }
  }, [cache, active]);
  const [search, query] = useState(""),
    [rows, setRows] = useState<Row[]>([]),
    [more, setMore] = useState(false);
  const [cursor, page] = useState<Row>(),
    [busy, pending] = useState(true),
    [error, fail] = useState(""),
    [refresh, reload] = useState(0),
    [offline, lost] = useState(false);
  function reset() {
    page(undefined);
    reload((n) => n + 1);
  }
  useSignal((event) => {
    if (event.kind === "offline") lost(true);
    if (event.kind === "ready") {
      lost(false);
      if (!event.continuous) {
        for (const entry of cache.values()) entry.invalidate();
        void active?.sync();
        reset();
      }
    }
    const entry = event.id ? cache.get(event.id) : undefined;
    if (event.kind === "message" && entry) {
      if (entry === active) void entry.sync(event.seq);
      else entry.invalidate();
    }
    if (event.kind === "change") {
      entry?.receipt(event.read, event.peerRead);
      const row = rows.find((x) => x.id === event.id);
      // Receipts do not change the latest message or the search ordering.
      if (row && event.activity === row.activity) {
        if (event.unread !== undefined && event.unread !== row.unread)
          setRows((old) =>
            old.map((r) =>
              r.id === row.id ? { ...r, unread: event.unread ?? r.unread } : r,
            ),
          );
      } else {
        if (entry && entry !== active) entry.invalidate();
        if (entry === active && event.continuous) void entry?.sync();
        reset();
      }
    }
  });
  useEffect(() => {
    const controller = new AbortController();
    pending(true);
    const timer = setTimeout(
      async () => {
        try {
          const entries = await api<Row[]>(
            {
              action: "inbox",
              search: search.trim(),
              cursor: cursor
                ? { activity: cursor.activity, id: cursor.id }
                : undefined,
            },
            controller.signal,
          );
          if (controller.signal.aborted) return;
          const next = entries.slice(0, 20);
          setRows((old) =>
            cursor
              ? [...old, ...next.filter((r) => !old.some((o) => r.id === o.id))]
              : next,
          );
          setMore(entries.length > 20);
          fail("");
        } catch (e) {
          if (!controller.signal.aborted) {
            if (e instanceof AccessError) {
              cache.clear();
              setRows([]);
            }
            fail(reason(e));
          }
        } finally {
          if (!controller.signal.aborted) pending(false);
        }
      },
      cursor || !search ? 0 : 220,
    );
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [cursor, search, refresh]);
  return (
    <main className="messages w-full mx-auto p-2 sm:p-5 lg:p-8 flex flex-col h-[calc(100dvh-65px)] min-h-0">
      {offline && (
        <button
          onClick={() => window.dispatchEvent(new Event("rg-reconnect"))}
          className="text-body-sm text-error underline"
        >
          Live updates interrupted · Retry
        </button>
      )}

      <div className="inbox-frame bg-surface-card border border-border rounded-md grid md:grid-cols-[clamp(18rem,29vw,30rem)_minmax(0,1fr)] grid-rows-1 overflow-hidden flex-1 min-h-0 shadow-sm">
        <section
          aria-label="Conversations"
          className={
            (thread ? "hidden md:flex" : "flex") +
            " flex-col min-h-0 border-r border-border"
          }
        >
          <div className="inbox-heading flex items-center gap-3 mb-3 px-2">
            <MessageCircleMore className="text-primary" size={22} />
            <h1 className="text-headline-sm">Messages</h1>
            <Link
              prefetch={false}
              className="company-button new-inquiry ml-auto inline-flex gap-1 items-center text-label-md text-primary"
              href="/marketplace"
              title="Select a material, then contact its seller"
            >
              <Plus size={15} />
              New inquiry
            </Link>
          </div>
          <label className="m-4 flex items-center gap-2 rounded border border-border px-3 py-2 text-text-secondary">
            <Search size={17} />
            <input
              type="search"
              maxLength={100}
              aria-label="Search conversations"
              placeholder="Company or material"
              value={search}
              onChange={(e) => {
                query(e.target.value);
                page(undefined);
              }}
              className="w-full min-w-0 text-body-sm bg-transparent border-0 p-0"
            />
          </label>
          <div className="overflow-y-auto flex-1" aria-busy={busy}>
            {error && (
              <p role="alert" className="p-4 text-error text-body-sm">
                {error}{" "}
                <button className="underline" onClick={reset}>
                  Retry
                </button>
              </p>
            )}
            {rows.map((row) => (
              <Link
                key={row.id}
                href={"/messages/" + row.id}
                onClick={switchConversation}
                prefetch={false}
                aria-current={thread === row.id ? "page" : undefined}
                className={
                  "flex gap-3 p-4 border-t border-border border-l-[3px] hover:bg-surface-subtle " +
                  (thread === row.id
                    ? "border-l-primary bg-success-container"
                    : "border-l-transparent")
                }
              >
                <Avatar row={row} />
                <div className="min-w-0 flex-1 text-body-sm">
                  <div className="flex items-center gap-2">
                    <strong className="truncate">{row.name}</strong>
                    {row.unread > 0 && (
                      <span
                        className="ml-auto bg-primary text-on-primary rounded-full text-label-sm px-2"
                        aria-label={row.unread + " unread"}
                      >
                        {row.unread}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-primary text-label-md">
                    {row.title}
                  </p>
                  <p className="truncate text-text-secondary">{row.preview}</p>
                  <div className="flex justify-between text-label-sm mt-2 text-text-secondary">
                    <span className="capitalize">{row.status}</span>
                    <time dateTime={row.activity}>{when(row.activity)}</time>
                  </div>
                </div>
              </Link>
            ))}
            {busy && !rows.length && (
              <p className="p-4" role="status">
                Loading conversations…
              </p>
            )}
            {!busy && !error && !rows.length && (
              <div className="p-6 text-center text-body-md">
                <strong>{search ? "No matches" : "Your inbox is empty"}</strong>
                <p className="mt-2 text-text-secondary">
                  {search
                    ? "Try a company or material name."
                    : "Open an available material and select Contact Seller to start an inquiry."}
                </p>
                <Link
                  className="text-primary underline inline-block mt-4"
                  href="/marketplace"
                >
                  Browse materials
                </Link>
              </div>
            )}
            {more && (
              <button
                className="w-full p-3 text-primary text-label-md"
                disabled={busy}
                onClick={() => page(rows.at(-1))}
              >
                Load more conversations
              </button>
            )}
          </div>
        </section>
        {active ? (
          <Conversation key={thread} entry={active} />
        ) : (
          <div className="hidden md:flex flex-col gap-3 items-center justify-center bg-surface-subtle text-center p-6">
            <MessagesSquare size={42} className="text-primary" />
            <h2 className="text-headline-sm">Select a conversation</h2>
            <p className="text-body-md text-text-secondary">
              Review a material inquiry and reply on behalf of your company.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
