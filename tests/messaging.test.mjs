import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID as uuid } from "node:crypto";
import { command } from "../features/messaging/schema.ts";
import { merge } from "../features/messaging/merge.ts";
import { subscribe } from "../features/messaging/subscription.ts";
import { destination } from "../lib/security/redirects.ts";
import { limits } from "../lib/security/rate-limit.ts";
test("strict inquiry, history and reply inputs", () => {
  const a = {
    action: "inquiry",
    listing: uuid(),
    request_id: uuid(),
    body: "  Need 12 kg  ",
    subject: "Inquiry",
  };
  assert.equal(command.parse(a).body, "Need 12 kg");
  assert.equal(command.parse({ ...a, quantity: "12.51" }).quantity, "12.51");
  for (const bad of [
    { listing: "bad" },
    { request_id: "" },
    { sender_organization_id: uuid() },
    { subject: " " },
    { body: "\n" },
    { body: "a".repeat(5001) },
    { subject: "a".repeat(161) },
    { quantity: "0" },
    { quantity: "2.55555" },
    { quantity: "-1" },
    { metadata: {} },
  ])
    assert.equal(command.safeParse({ ...a, ...bad }).success, false);
  assert.equal(
    command.safeParse({ action: "history", thread: uuid(), newer: 2, older: 5 })
      .success,
    false,
  );
  assert.equal(
    command.safeParse({
      action: "reply",
      thread: "fake",
      body: "hi",
      request_id: uuid(),
    }).success,
    false,
  );
  assert.equal(destination("/messages/" + a.listing), "/messages/" + a.listing);
  assert.equal(limits.inquiry[1], 60);
  assert.ok(limits.inquiry[0] <= 5 && limits.reply[0] <= 20);
});
test("out of order and repeated deliveries render one copy", () => {
  const rows = [
    { seq: 2, id: "b" },
    { seq: 3, id: "c" },
  ];
  assert.deepEqual(
    merge(rows, [...rows, { seq: 1, id: "a" }]).map((m) => m.seq),
    [1, 2, 3],
  );
});
test("Realtime uses one scoped channel, discards unrelated events and cleans up on reconnect", async () => {
  const events = [],
    hooks = [];
  let changed,
    closed = 0,
    failed = 0;
  const channel = {
    on: (_, options, cb) => hooks.push({ options, cb }),
    subscribe: (f) => (changed = f),
  };
  const db = {
    channel: () => channel,
    rpc: async () => ({ data: 2 }),
    removeChannel: async () => {
      closed++;
    },
    realtime: { disconnect() {} },
  };
  const start = (thread) =>
    subscribe(
      db,
      "org",
      thread,
      (e) => events.push(e),
      () => failed++,
    );
  const stop = start("thread");
  assert.deepEqual(
    hooks.map((h) => h.options.filter),
    ["organization_id=eq.org", "conversation_id=eq.thread"],
  );
  changed("SUBSCRIBED");
  await Promise.resolve();
  assert.equal(events.at(-1).count, 2);
  hooks[0].cb({ new: { organization_id: "other" } });
  hooks[1].cb({ new: { conversation_id: "other" } });
  assert.equal(events.length, 2);
  hooks[1].cb({ new: { conversation_id: "thread", body: "private" } });
  assert.deepEqual(events.at(-1), { kind: "message", id: "thread" });
  changed("CHANNEL_ERROR");
  assert.equal(failed, 1);
  stop();
  stop();
  hooks[1].cb({ new: { conversation_id: "thread" } });
  assert.equal(events.length, 3);
  assert.equal(closed, 1);
  const leave = start(null);
  assert.equal(hooks.length, 3);
  changed("SUBSCRIBED");
  leave();
  assert.equal(closed, 2);
});
test("message routes reject forged input and anonymous sessions", async () => {
  const base = process.env.TEST_ORIGIN || "http://localhost:3000";
  for (const [body, origin, status] of [
    [{ action: "inbox", search: "" }, base, 401],
    [{ action: "seen", thread: "no" }, base, 400],
    [{}, "https://example.org", 403],
  ]) {
    const result = await fetch(base + "/api/messages", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    assert.equal(result.status, status);
    assert.match(result.headers.get("cache-control"), /no-store/);
  }
  for (const [body, origin, status] of [
    [{ thread: uuid() }, base, 401],
    [{ thread: uuid(), body: "draft" }, base, 400],
    [{ thread: uuid() }, "https://example.org", 403],
  ]) {
    const response = await fetch(base + "/api/messages/typing", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    assert.equal(response.status, status);
    assert.match(response.headers.get("cache-control"), /no-store/);
  }
  const stream = await fetch(base + "/api/messages/live", {
    headers: { "sec-fetch-site": "cross-site" },
  });
  assert.equal(stream.status, 403);
});
