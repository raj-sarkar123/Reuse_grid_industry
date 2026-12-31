"use client";
import { useEffect, useState } from "react";
import type { Area } from "./query";
export async function request<T>(
  body: string,
  signal: AbortSignal,
): Promise<T> {
  const response = await fetch("/api/map", {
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
export function useListings(body: string | null, delay = 400) {
  const [cycle, reload] = useState(0);
  const [data, setData] = useState<Area>();
  const [resolved, key] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    setError("");
    if (!body) {
      setBusy(false);
      setData(undefined);
      return;
    }
    const controller = new AbortController();
    setBusy(true);
    const timer = setTimeout(async () => {
      try {
        const next = await request<Area>(body, controller.signal);
        if (!controller.signal.aborted) {
          key(body);
          setData(next);
        }
      } catch (e) {
        if (!controller.signal.aborted) {
          setData(undefined);
          setError(e instanceof Error ? e.message : "Unable to load listings.");
        }
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }, delay);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [body, cycle, delay]);
  return {
    data: delay === 0 && resolved !== body ? undefined : data,
    busy,
    error,
    retry: () => reload((x) => x + 1),
  };
}
