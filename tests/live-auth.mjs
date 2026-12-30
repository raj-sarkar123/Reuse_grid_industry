// Run explicitly against a sandbox project with two verified disposable accounts.
import test from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";
import { readPublicConfig } from "../lib/supabase/config.ts";
const site = process.env.AUTH_SITE_URL;
const { url, key } = readPublicConfig();
if (
  process.env.RUN_AUTH_INTEGRATION !== "yes" ||
  !site ||
  !["localhost", "127.0.0.1"].includes(new URL(site).hostname)
)
  throw Error("Use a local app with a dedicated Supabase test project");
function account(id) {
  const email = process.env["TEST_EMAIL_" + id],
    password = process.env["TEST_PASSWORD_" + id];
  if (!email || !password) throw Error("Two test accounts are required");
  return { email, password };
}
test("two authenticated users have separate profiles and sessions", async (t) => {
  const ids = [];
  const clients = [];
  for (const id of ["A", "B"]) {
    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.auth.signInWithPassword(account(id));
    assert.ok(!error && data.user);
    ids.push(data.user.id);
    clients.push(client);
    t.after(() => client.auth.signOut({ scope: "local" }));
  }
  assert.notEqual(ids[0], ids[1]);
  for (const [index, client] of clients.entries()) {
    const profiles = await client.from("profiles").select("id,full_name");
    assert.ok(
      !profiles.error &&
        profiles.data?.length === 1 &&
        profiles.data[0].id === ids[index],
    );
    assert.ok((await client.rpc("has_active_session")).data === true);
  }
  const first = clients[0];
  const signed = await first.auth.getSession();
  assert.ok(signed.data.session);
  const access = signed.data.session.access_token;
  assert.ok(!(await first.auth.signOut({ scope: "local" })).error);
  const revoked = createClient(url, key, { accessToken: async () => access });
  const active = await revoked.rpc("has_active_session");
  assert.ok(active.error || active.data === false);
  const after = await revoked.from("profiles").select("id");
  assert.ok(after.error || after.data?.length === 0);
});
test("real app login, return path, public page and logout", async (t) => {
  const browser = await chromium.launch({
    channel: process.env.TEST_BROWSER || "chrome",
  });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.goto(site + "/company/profile");
  await page.waitForLoadState("networkidle");
  const user = account("A");
  await page.locator("#email").fill(user.email);
  await page.locator("#password").fill(user.password);
  await page.locator("button[type=submit]").click();
  await page.waitForURL(
    (url) =>
      url.pathname === "/company/profile" ||
      url.pathname === "/onboarding/company",
  );
  assert.ok(
    (await page.context().cookies()).some(
      (c) => c.name.startsWith("rg-auth") && c.httpOnly,
    ),
  );
  await page.goto(site + "/marketplace");
  assert.equal(page.url(), site + "/marketplace");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(site + "/");
  await page.goto(site + "/dashboard");
  assert.equal(new URL(page.url()).pathname, "/login");
});
