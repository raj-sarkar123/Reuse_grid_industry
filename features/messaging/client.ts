"use client";
import { useEffect, useRef, useState } from "react";
import type { Command } from "./schema";
import type { Signal } from "./types";
export class AccessError extends Error {}
export function switchConversation(
  e: import("react").MouseEvent<HTMLAnchorElement>,
) {
  if (
    e.defaultPrevented ||
    e.button !== 0 ||
    e.metaKey ||
    e.ctrlKey ||
    e.shiftKey ||
    e.altKey
  )
    return;
  e.preventDefault();
  const path = e.currentTarget.pathname;
  if (path !== location.pathname) window.history.pushState(null, "", path);
}
export async function api<T>(
  command: Command,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch("/api/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(30000)]) : AbortSignal.timeout(30000),
  });
  const result = await response.json();
  if ([401, 403, 404].includes(response.status))
    throw new AccessError(result.message || "Conversation unavailable.");
  if (!response.ok)
    throw Error(result.message || "Could not complete your request.");
  return result;
}
export const reason = (error: unknown) =>
  error instanceof Error ? error.message : "Connection unavailable. Try again.";
export function useSignal(handler: (signal: Signal) => void) {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    const handle = (e: Event) => ref.current((e as CustomEvent<Signal>).detail);
    window.addEventListener("rg-inbox", handle);
    return () => window.removeEventListener("rg-inbox", handle);
  }, []);
}
export function useSubmit() {
  const attempt = useRef({ key: "", id: "" }),
    locked = useRef(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function send(
    input:
      | Omit<Extract<Command, { action: "inquiry" }>, "request_id">
      | Omit<Extract<Command, { action: "reply" }>, "request_id">,
  ) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    const key = JSON.stringify(input);
    if (attempt.current.key !== key)
      attempt.current = { key, id: crypto.randomUUID() };
    try {
      const result = await api<string>({
        ...input,
        request_id: attempt.current.id,
      });
      attempt.current.key = "";
      return result;
    } catch (e) {
      setError(reason(e));
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return { busy, error, send };
}
export function when(stamp: string) {
  return new Date(stamp).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
