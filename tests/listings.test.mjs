import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { fields, submission } from "../features/listings/schema.ts";
test("listing inputs, required fields, contact price, coordinates and photo limits", () => {
  const profile = {
    title: "Clean rubber",
    category_id: randomUUID(),
    description: "Rubber offcuts",
    specifications: {
      subcategory: "",
      composition: "",
      technical: "",
      physical: "",
      notes: "",
    },
    condition: "used",
    quantity: 2.3,
    unit: "kg",
    price: 0,
    currency: "INR",
    pricing_type: "fixed",
    status: "available",
    latitude: 18,
    longitude: 72,
    pickup_country: "India",
    pickup_city: "Mumbai",
    pickup_state: "Maharashtra",
    confirmed: true,
  };
  const save = { target: randomUUID(), expected: 0, profile, order: [null] };
  assert.ok(submission.safeParse(save).success);
  assert.ok(
    fields.safeParse({ ...profile, price: null, pricing_type: "contact" })
      .success,
  );
  for (const patch of [
    { quantity: 0 },
    { quantity: -1 },
    { quantity: 0.12345 },
    { price: -1 },
    { price: null },
    { pricing_type: "contact" },
    { currency: "BAD" },
    { title: " " },
    { category_id: "invalid" },
    { latitude: null },
    { longitude: -181 },
    { confirmed: false },
    { organization_id: randomUUID() },
    { specifications: { bad: true } },
  ])
    assert.equal(fields.safeParse({ ...profile, ...patch }).success, false);
  for (const order of [[], Array(9).fill(null)])
    assert.equal(submission.safeParse({ ...save, order }).success, false);
});
test("anonymous and cross-site listing requests cannot mutate inventory", async () => {
  const base = process.env.TEST_ORIGIN || "http://localhost:3000";
  for (const origin of [base, "https://example.org"]) {
    const res = await fetch(base + "/api/listings", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: "{}",
    });
    assert.equal(res.status, origin === base ? 401 : 403);
  }
});
