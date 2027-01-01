"use client";
import { useEffect, useRef, useState } from "react";
import type { Area } from "./query";
export async function request<T>(
  body: string,
  signal: AbortSignal,
  path = "/api/map",
): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    signal,
    cache: "no-store",
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.message || "Map service unavailable.");
  return result;
}
// A cache belongs to one mounted query, never to the server or another session.
export function useListings<T = Area>(
  body: string | null,
  delay = 400,
  path = "/api/map",
  scope = "",
) {
  const cache = useRef(new Map<string, { until: number; data: T }>());
  const [cycle, reload] = useState(0);
  const [state, set] = useState<{
    key: string | null;
    scope?: string;
    data?: T;
    error?: string;
    pending: boolean;
  }>({ key: null, pending: false });
  const started = useRef(false);
  useEffect(() => {
    if (!body) {
      set({ key: null, pending: false });
      return;
    }
    const entry = cache.current.get(body);
    if (entry && entry.until > Date.now()) {
      set({ key: body, scope, data: entry.data, pending: false });
      return;
    }
    cache.current.delete(body);
    const controller = new AbortController();
    const { signal } = controller;
    set((old) => ({
      key: body,
      scope,
      data: delay && old.scope === scope ? old.data : undefined,
      pending: true,
    }));
    async function load(key: string) {
      started.current = true;
      try {
        const data = await request<T>(key, signal, path);
        if (signal.aborted) return;
        if (delay) {
          const saved = cache.current;
          if (saved.size >= 6) saved.delete(saved.keys().next().value!);
          saved.set(key, { until: Date.now() + 15000, data });
        }
        set({ key, scope, data, pending: false });
      } catch (e) {
        if (!signal.aborted)
          set((old) => ({
            key,
            scope,
            data: old.data,
            pending: false,
            error: e instanceof Error ? e.message : "Map service unavailable.",
          }));
      }
    }
    // Initial and point lookups run immediately. Debounce only changed viewports.
    const timer =
      started.current && delay
        ? setTimeout(() => void load(body), delay)
        : undefined;
    if (timer === undefined)
      queueMicrotask(() => {
        if (!signal.aborted) void load(body);
      });
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [body, cycle, delay, path, scope]);
  const matches = state.key === body;
  return {
    data:
      body && scope === state.scope && (matches || delay)
        ? state.data
        : undefined,
    busy: !!body && (!matches || state.pending),
    error: matches ? (state.error ?? "") : "",
    retry: () => {
      if (body) cache.current.delete(body);
      reload((x) => x + 1);
    },
  };
}
