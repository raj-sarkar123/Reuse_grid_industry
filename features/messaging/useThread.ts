"use client";
import { useEffect, useSyncExternalStore } from "react";
import { api, reason, AccessError } from "./client";
import { merge } from "./merge";
import type { Thread } from "./types";

type Snapshot = {
  draft: string;
  busy: boolean;
  sendError: string;
  data?: Thread;
  error: string;
  older: boolean;
};

// Each Inbox owns its entries. Requests can finish while a different thread is visible.
export class ThreadEntry {
  private snapshot: Snapshot = {
    draft: "",
    busy: false,
    sendError: "",
    error: "",
    older: false,
  };
  private listeners = new Set<() => void>();
  private flight?: Promise<void>;
  private queued = false;
  private wanted = 0;
  private seen = 0;
  private version = 0;
  private read = 0;
  private peerRead = 0;
  private checked = 0;
  private dirty = true;
  invalidate() {
    this.dirty = true;
    if (this.flight) this.queued = true;
  }
  private attempt?: { body: string; request_id: string };
  scroll?: number;
  write = (draft: string) => this.update({ draft });
  send = async () => {
    const body = this.snapshot.draft.trim();
    if (!body || this.snapshot.busy) return false;
    if (body !== this.attempt?.body)
      this.attempt = { body, request_id: crypto.randomUUID() };
    this.update({ busy: true, sendError: "" });
    try {
      await api({ action: "reply", thread: this.id, ...this.attempt });
      this.attempt = undefined;
      this.update({ draft: "" });
      await this.sync();
      return true;
    } catch (e) {
      if (e instanceof AccessError) this.reject(e);
      else this.update({ sendError: reason(e) });
      return false;
    } finally {
      this.update({ busy: false });
    }
  };
  constructor(readonly id: string) {}
  get = () => this.snapshot;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  private update(change: Partial<Snapshot>) {
    this.snapshot = { ...this.snapshot, ...change };
    this.listeners.forEach((fn) => fn());
  }
  private reject(e: unknown) {
    this.dirty = true;
    if (e instanceof AccessError) {
      this.version++;
      this.queued = false;
      this.attempt = undefined;
      this.write("");
      this.read = this.peerRead = this.seen = 0;
      this.update({ data: undefined, error: reason(e) });
    } else this.update({ error: reason(e) });
  }
  receipt(read = 0, peer = 0) {
    const data = this.snapshot.data;
    this.read = Math.max(this.read, read);
    this.peerRead = Math.max(this.peerRead, peer);
    if (data && (this.read > data.read || this.peerRead > data.peerRead))
      this.update({
        data: { ...data, read: this.read, peerRead: this.peerRead },
      });
  }
  open() {
    if (!this.flight && (this.dirty || Date.now() - this.checked > 60000))
      void this.sync();
  }
  sync = (seq?: number): Promise<void> => {
    if (seq && seq <= (this.snapshot.data?.messages.at(-1)?.seq ?? 0))
      return Promise.resolve();
    if (this.flight) {
      if (seq) this.wanted = Math.max(this.wanted, seq);
      else this.queued = true;
      return this.flight;
    }
    this.flight = this.fetchUpdates().finally(() => {
      this.flight = undefined;
      if (this.queued) return this.sync();
    });
    return this.flight;
  };
  private async fetchUpdates() {
    const version = this.version;
    try {
      do {
        this.queued = false;
        const newer = this.snapshot.data?.messages.at(-1)?.seq;
        const page = await api<Thread>({
          action: "history",
          thread: this.id,
          newer,
        });
        if (version !== this.version) {
          this.queued = false;
          return;
        }
        const old = this.snapshot.data;
        this.read = Math.max(this.read, page.read);
        this.peerRead = Math.max(this.peerRead, page.peerRead);
        const messages = merge(old?.messages ?? [], page.messages);
        this.checked = Date.now();
        this.dirty = false;
        this.update({
          data: { ...page, read: this.read, peerRead: this.peerRead, messages },
          error: "",
        });
        const last = messages.at(-1)?.seq ?? 0;
        if (this.wanted > last || (page.messages.length && page.latest > last))
          this.queued = true;
        this.wanted = 0;
      } while (this.queued);
    } catch (e) {
      this.queued = false;
      this.reject(e);
    }
  }
  loadOlder = async () => {
    const before = this.snapshot.data?.messages[0]?.seq;
    if (!before || before <= 1 || this.snapshot.older) return;
    const version = this.version;
    this.update({ older: true });
    try {
      const page = await api<Thread>({
        action: "history",
        thread: this.id,
        older: before,
      });
      const data = this.snapshot.data;
      if (data && version === this.version)
        this.update({
          data: { ...data, messages: merge(data.messages, page.messages) },
          error: "",
        });
    } catch (e) {
      this.reject(e);
    } finally {
      this.update({ older: false });
    }
  };
  mark = async () => {
    const seq = this.snapshot.data?.messages.at(-1)?.seq;
    if (
      !seq ||
      seq <= Math.max(this.seen, this.read) ||
      document.visibilityState !== "visible"
    )
      return;
    this.seen = seq;
    try {
      await api({ action: "seen", thread: this.id, seen: seq });
      this.receipt(seq);
    } catch (e) {
      if (this.seen === seq) this.seen = 0;
      this.reject(e);
    }
  };
}

export function useThread(entry: ThreadEntry) {
  const state = useSyncExternalStore(entry.subscribe, entry.get, entry.get);
  useEffect(() => {
    entry.open();
  }, [entry]);
  return {
    ...state,
    write: entry.write,
    send: entry.send,
    loadOlder: entry.loadOlder,
    sync: entry.sync,
    mark: entry.mark,
  };
}
