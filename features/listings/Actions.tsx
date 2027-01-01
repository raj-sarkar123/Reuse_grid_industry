"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { statuses } from "./schema";
export default function Actions({
  item,
  compact = false,
}: {
  compact?: boolean;
  item?: { id: string; title: string; version: number; status: string };
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [transitioning, transition] = useTransition();
  const [writing, setBusy] = useState(false);
  const busy = writing || transitioning;
  const [error, setError] = useState("");
  async function run(action: string) {
    if (busy) return;
    dialog.current?.close();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          target: item?.id,
          expected: item?.version,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message);
        setBusy(false);
        return;
      }
      const url = new URL(window.location.href);
      url.searchParams.delete("saved");
      if (data.pending) url.searchParams.set("pending", "1");
      else url.searchParams.delete("pending");
      const target = compact
        ? "/dashboard"
        : url.pathname + url.search + url.hash;
      transition(() => {
        if (target === location.pathname + location.search + location.hash)
          router.refresh();
        else router.replace(target, { scroll: false });
      });
      setBusy(false);
    } catch {
      setBusy(false);
      setError("Unable to confirm the change. Refresh to check the listing.");
    }
  }
  return (
    <div className="grid gap-2 text-label-md">
      {item ? (
        <>
          <div className="flex gap-3 items-center justify-between">
            <label className="min-w-0">
              <span className={compact ? "sr-only" : undefined}>
                Availability{compact ? " for " + item.title : ""}
              </span>
              <select
                className={
                  compact
                    ? "max-w-full w-28 py-1 px-2 capitalize rounded-sm border border-border text-label-md " +
                      (item.status === "available"
                        ? "bg-success-container text-on-success-container"
                        : item.status === "reserved"
                          ? "bg-surface-subtle text-warning"
                          : "bg-surface-subtle")
                    : "company-input mt-1 capitalize"
                }
                disabled={busy}
                value={item.status}
                onChange={(e) => run(e.target.value)}
              >
                {statuses.map((s) => (
                  <option key={s} value={s}>
                    {s === "available" && item.status !== "available"
                      ? "Publish as available"
                      : s}
                  </option>
                ))}
              </select>
            </label>
            {!compact && (
              <button
                className="text-error mt-4"
                disabled={busy}
                onClick={() => dialog.current?.showModal()}
              >
                Delete
              </button>
            )}
          </div>
          {!compact && (
            <dialog
              ref={dialog}
              className="m-auto max-w-sm w-[90vw] p-6 rounded-md backdrop:bg-black/50"
              aria-label="Confirm deletion"
            >
              <h2 className="text-headline-sm">Delete listing?</h2>
              <p className="my-4 break-words">
                Permanently delete “{item.title}” and its photos? Choose
                Archived instead to keep a private copy.
              </p>
              <div className="flex justify-end gap-5">
                <button onClick={() => dialog.current?.close()}>Cancel</button>
                <button className="text-error" onClick={() => run("delete")}>
                  Delete permanently
                </button>
              </div>
            </dialog>
          )}
        </>
      ) : (
        <button
          className="underline text-primary"
          disabled={busy}
          onClick={() => run("cleanup")}
        >
          Retry photo cleanup
        </button>
      )}
      {busy && <p role="status">Updating…</p>}
      {error && (
        <p className="text-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
