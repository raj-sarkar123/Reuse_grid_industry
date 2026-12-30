import test from "node:test";
import assert from "node:assert/strict";
import { query, href } from "../features/marketplace/query.ts";
import { throttle } from "../lib/security/rate-limit.ts";
test("market query validation and stable links", () => {
  const filters = {
    q: "Copper & steel",
    currency: "INR",
    minPrice: "0",
    unit: "kg",
    sort: "priceDesc",
    page: "2",
    city: "Mumbai",
  };
  assert.deepEqual(
    Object.fromEntries(
      new URL(href(query.parse(filters)), "https://example.org").searchParams,
    ),
    filters,
  );
  for (const input of [
    { q: "*" },
    { sort: "random" },
    { q: ["a", "b"] },
    { minPrice: "1" },
    { sort: "priceDesc" },
    { minQty: "2", maxQty: "1" },
    { minQty: "-1" },
    { currency: "BAD" },
    { category: "junk" },
    { country: "x".repeat(101) },
    { condition: "invalid" },
    { unit: "xx" },
    { page: "-5" },
    { page: "100001" },
    { page: "1;drop table" },
    { status: "draft" },
  ])
    assert.equal(query.safeParse(input).success, false);
});
test("market windows isolate IP addresses and operations", async () => {
  process.env.NODE_ENV = "development";
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  process.env.AUTH_TRUSTED_IP_HEADER = "x-client-ip";
  const ip = (n) => new Headers({ "x-client-ip": "192.0.2." + n });
  for (const [name, n] of [
    ["marketplace", 30],
    ["marketCategories", 30],
    ["marketDetail", 60],
  ]) {
    for (let i = 0; i < n; i++) assert.equal(await throttle(name, ip(1)), 0);
    assert.ok((await throttle(name, ip(1))) > 0);
    assert.equal(await throttle(name, ip(2)), 0);
  }
});
