import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { readFileSync } from "node:fs";
import {
  profileSchema,
  mapPair,
  publicSchema,
} from "../features/company/schema.ts";
import { optimizeLogo } from "../features/company/logo.ts";
import { companyLimit } from "../lib/security/rate-limit.ts";
test("profile validation and public projection", () => {
  const input = {
    name: "Example Company",
    address: "Example street",
    industry: "Metal",
    country: "India",
    city: "Pune",
    state: "Maharashtra",
    latitude: 18.53,
    longitude: 73.81,
    website: "",
    phone: "",
    email: "",
    publish_contacts: false,
    description: "",
  };
  assert.deepEqual(mapPair(profileSchema.parse(input)), [73.81, 18.53]);
  for (const patch of [
    { name: "" },
    { country: " " },
    { state: "" },
    { industry: "" },
    { city: "" },
    { address: "" },
    { latitude: -91 },
    { longitude: 181 },
    { email: "bad" },
    { phone: "not valid" },
    { website: "javascript:alert(1)" },
    { created_by: "other" },
    { id: "other" },
  ]) {
    assert.ok(!profileSchema.safeParse({ ...input, ...patch }).success);
  }
  const safe = publicSchema.parse({
    ...input,
    id: crypto.randomUUID(),
    logo_path: null,
    updated_at: "now",
  });
  assert.ok(!("address" in safe));
});
test("logo decoding, signatures, MIME checks and limits", async () => {
  for (const kind of ["jpeg", "png", "webp"]) {
    const bytes = await sharp({
      create: { width: 1024, height: 512, channels: 3, background: "white" },
    })
      .toFormat(kind)
      .toBuffer();
    const webp = await optimizeLogo(bytes, "image/" + kind);
    const meta = await sharp(webp).metadata();
    assert.equal(meta.format, "webp");
    assert.equal(meta.width, 512);
    assert.equal(
      (await sharp(await optimizeLogo(bytes, "image/" + kind, 1600)).metadata())
        .width,
      1024,
    );
    await assert.rejects(
      optimizeLogo(bytes, kind === "png" ? "image/jpeg" : "image/png"),
    );
    await assert.rejects(optimizeLogo(bytes.subarray(0, 15), "image/" + kind));
  }
  await assert.rejects(optimizeLogo(Buffer.alloc(5242881), "image/webp"));
  await assert.rejects(
    optimizeLogo(
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
      "image/svg+xml",
    ),
  );
});
test("storage snapshot and policy migration agree", () =>
  assert.equal(
    readFileSync("supabase/storage.sql", "utf8"),
    readFileSync("supabase/migrations/0004_company_logos.sql", "utf8") +
      readFileSync("supabase/migrations/0006_listing_storage.sql", "utf8"),
  ));
test("local company limits isolate authenticated users", async () => {
  process.env.NODE_ENV = "development";
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  for (const [action, count] of [
    ["create", 3],
    ["update", 20],
    ["logo", 10],
    ["dashboard", 60],
    ["activity", 30],
    ["listingCreate", 10],
    ["listingUpdate", 30],
    ["listingUpload", 10],
    ["listingDelete", 10],
  ]) {
    for (let n = 0; n < count; n++)
      assert.equal(await companyLimit(action, "one"), 0);
    assert.ok((await companyLimit(action, "one")) > 0);
    assert.equal(await companyLimit(action, "two"), 0);
  }
  process.env.NODE_ENV = "production";
  await assert.rejects(companyLimit("create", "two"));
});
test("anonymous company writes and searches are refused", async () => {
  const base = process.env.TEST_ORIGIN || "http://localhost:3000";
  for (const action of ["create", "update", "logo", "geocode"]) {
    const result = await fetch(base + "/api/company/" + action, {
      method: "POST",
      headers: {
        Origin: base,
        "Content-Type": action === "logo" ? "image/png" : "application/json",
      },
      body: "{}",
    });
    assert.equal(result.status, 401);
  }
  const csrf = await fetch(base + "/api/company/update", {
    method: "POST",
    headers: {
      Origin: "https://example.org",
      "Content-Type": "application/json",
    },
    body: "{}",
  });
  assert.equal(csrf.status, 403);
});
