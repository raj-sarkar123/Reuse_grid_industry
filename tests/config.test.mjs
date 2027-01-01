import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createBrowserClient } from "@supabase/ssr";
import { readPublicConfig } from "../lib/supabase/config.ts";
test("only publishable keys and secure project URLs are accepted", () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
  for (const key of ["", "sb_secret_invalid", "invalid"]) {
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = key;
    assert.throws(readPublicConfig);
  }
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test_only";
  const { url, key } = readPublicConfig();
  assert.ok(createBrowserClient(url, key).storage);
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://example.org";
  assert.throws(readPublicConfig);
});
test("baseline matches migration", () =>
  assert.equal(
    readFileSync("supabase/schema.sql", "utf8"),
    readFileSync("supabase/migrations/0001_postgis.sql", "utf8") +
      readFileSync("supabase/migrations/0002_auth_profiles.sql", "utf8") +
      readFileSync("supabase/migrations/0003_organizations.sql", "utf8") +
      readFileSync("supabase/migrations/0005_material_listings.sql", "utf8") +
      readFileSync("supabase/migrations/0007_marketplace.sql", "utf8") +
      readFileSync(
        "supabase/migrations/0008_marketplace_exclude_own.sql",
        "utf8",
      ) +
      readFileSync("supabase/migrations/0009_map_discovery.sql", "utf8") +
      readFileSync("supabase/migrations/0010_dashboard_activity.sql", "utf8") +
      readFileSync("supabase/migrations/0011_demo_inventory.sql", "utf8") +
      readFileSync(
        "supabase/migrations/0012_explore_headquarters.sql",
        "utf8",
      ) +
      readFileSync("supabase/migrations/0013_company_messaging.sql", "utf8"),
  ));
