"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Send, ArrowDown } from "lucide-react";
import { Avatar } from "./Avatar";
import { useTyping } from "./useTyping";
import { useThread, type ThreadEntry } from "./useThread";
import { switchConversation, when } from "./client";
import Photo from "../marketplace/Photo";
import { priceLabel } from "../listings/schema";
export default function Conversation({ entry }: { entry: ThreadEntry }) {
  const id = entry.id;
  const { typing, notify } = useTyping(id);
  const {
    data,
    error,
    older,
    loadOlder,
    sync,
    mark,
    send,
    busy,
    draft,
    write,
    sendError,
  } = useThread(entry);
  const [away, setAway] = useState(entry.scroll !== undefined);
  const region = useRef<HTMLDivElement>(null),
    follow = useRef(entry.scroll === undefined),
    position = useRef({ height: 0, top: 0, before: 0 });
  const first = data?.messages[0]?.seq,
    last = data?.messages.at(-1)?.seq;
  function bottom() {
    const box = region.current;
    if (!box) return;
    box.scrollTop = box.scrollHeight;
    follow.current = true;
    setAway(false);
    void mark();
  }
  useLayoutEffect(() => {
    const box = region.current;
    if (box && entry.scroll !== undefined) box.scrollTop = entry.scroll;
    return () => {
      if (box) entry.scroll = follow.current ? undefined : box.scrollTop;
    };
  }, [entry, !!data]);
  useLayoutEffect(() => {
    const box = region.current;
    if (!box) return;
    if (follow.current) bottom();
    else if (
      position.current.height &&
      first !== undefined &&
      first < position.current.before
    ) {
      box.scrollTop =
        position.current.top + box.scrollHeight - position.current.height;
      position.current.height = 0;
    }
  }, [first, last]);
  useEffect(() => {
    const show = () => {
      if (follow.current) void mark();
    };
    document.addEventListener("visibilitychange", show);
    return () => document.removeEventListener("visibilitychange", show);
  }, [mark]);
  function previous() {
    const box = region.current;
    if (!box || older || !first || first <= 1) return;
    position.current = {
      height: box.scrollHeight,
      top: box.scrollTop,
      before: first,
    };
    follow.current = false;
    void loadOlder();
  }
  return (
    <section
      aria-label="Active conversation"
      className="flex flex-col min-h-0 min-w-0"
    >
      <header className="flex gap-3 items-center px-4 py-3 border-b border-border">
        <Link
          aria-label="Back to conversations"
          href="/messages"
          onClick={switchConversation}
          className="text-primary md:hidden"
        >
          <ArrowLeft size={20} />
        </Link>
        {data && (
          <>
            <Avatar row={data} />
            <div className="min-w-0">
              <Link
                className="block text-title-md truncate hover:underline"
                href={"/companies/" + data.company}
              >
                {data.name}
              </Link>
              <p className="truncate text-body-sm text-text-secondary">
                {typing ? (
                  <span role="status" className="typing">
                    Typing<span>…</span>
                  </span>
                ) : (
                  data.subject
                )}
              </p>
            </div>
            <span className="ml-auto text-label-sm text-primary capitalize">
              {data.status}
            </span>
          </>
        )}
      </header>
      {error && (
        <p role="alert" className="px-4 py-2 text-body-sm text-error">
          {error}{" "}
          <button
            className="underline"
            onClick={() => {
              void sync();
              void mark();
            }}
          >
            Retry
          </button>
        </p>
      )}
      {!data && !error && (
        <p role="status" className="p-4">
          Opening conversation…
        </p>
      )}
      {data && (
        <>
          <div className="thread-band">
            {data.available && data.material.image && (
              <div className="thread-photo">
                <Photo src={data.material.image} alt="" eager />
              </div>
            )}
            <details className="thread-context">
              <summary>
                <span>
                  <strong>{data.material.title}</strong> ·{" "}
                  {data.material.category}
                  <br />
                  {data.material.quantity} {data.material.unit} ·{" "}
                  {priceLabel(data.material)}
                </span>
              </summary>
              <p>
                Supplier · {data.material.seller}
                <br />
                {data.subject} · {data.status}
              </p>
            </details>
            {data.available ? (
              <Link
                className="thread-link"
                href={"/materials/" + data.material.slug}
              >
                View material ↗
              </Link>
            ) : (
              <span className="thread-link">Listing unavailable</span>
            )}
          </div>
          <div
            ref={region}
            role="log"
            aria-label="Message history"
            className="overflow-y-auto flex-1 p-4 space-y-4 [overflow-anchor:none] bg-surface-subtle"
            onScroll={(e) => {
              const box = e.currentTarget;
              follow.current =
                box.scrollHeight - box.scrollTop - box.clientHeight < 40;
              setAway(!follow.current);
              if (follow.current) void mark();
              if (box.scrollTop < 12 && !follow.current) previous();
            }}
          >
            {(first ?? 0) > 1 && (
              <button
                className="block mx-auto text-primary text-label-md"
                disabled={older}
                onClick={previous}
              >
                {older ? "Loading…" : "Load earlier messages"}
              </button>
            )}
            {data.messages.map((m) => {
              const mine = m.sender === data.mine;
              return (
                <article
                  data-own={mine}
                  key={m.id}
                  className={
                    "w-fit max-w-[90%] md:max-w-[78%] rounded-md p-3 text-body-md [overflow-wrap:anywhere] " +
                    (mine
                      ? "ml-auto bg-primary text-on-primary"
                      : "bg-surface-card border border-border")
                  }
                >
                  <p className="text-label-sm mb-1">
                    {mine ? data.ownName : data.name}
                  </p>
                  {m.subject && <strong className="block">{m.subject}</strong>}
                  {m.quantity !== null && (
                    <p className="text-body-sm mb-2">
                      Requested · {m.quantity} {m.unit}
                    </p>
                  )}
                  <p className="whitespace-pre-wrap">{m.body}</p>
                  <footer className="text-label-sm text-right mt-2 opacity-90">
                    <time dateTime={m.created_at}>{when(m.created_at)}</time>
                    {mine && (m.seq <= data.peerRead ? " · Read" : " · Sent")}
                  </footer>
                </article>
              );
            })}
          </div>
          {away && (
            <button
              className="text-primary text-label-md py-1 flex items-center justify-center gap-2"
              onClick={bottom}
            >
              Latest messages <ArrowDown size={14} />
            </button>
          )}
          {data.status === "open" ? (
            <form
              className="border-t border-border p-3"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!draft.trim()) return;
                if (await send()) bottom();
              }}
            >
              {sendError && (
                <p role="alert" className="text-error text-body-sm">
                  {sendError}
                </p>
              )}
              <div className="flex items-center gap-2">
                <textarea
                  className="company-input resize-none flex-1 min-w-0"
                  aria-label="Message"
                  placeholder="Write a reply…"
                  rows={1}
                  required
                  maxLength={5000}
                  disabled={busy}
                  value={draft}
                  onChange={(e) => {
                    write(e.target.value);
                    if (e.target.value.trim()) notify();
                  }}
                />
                <button
                  className="company-button flex gap-2 items-center disabled:opacity-60"
                  disabled={busy || !draft.trim()}
                  aria-label="Send reply"
                >
                  <Send size={18} />
                  <span className="hidden sm:inline">
                    {busy ? "Sending…" : "Send"}
                  </span>
                </button>
              </div>
            </form>
          ) : (
            <p className="p-4 text-body-sm">This conversation is read-only.</p>
          )}
        </>
      )}
    </section>
  );
}
