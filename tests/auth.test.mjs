import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
const base = process.env.TEST_ORIGIN || "http://localhost:3000";
test("anonymous auth forms and endpoint protection", async (t) => {
  const browser = await chromium.launch({
    channel: process.env.TEST_BROWSER || "chrome",
  });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const ctx = page.request;
  for (const path of [
    "/company",
    "/account",
    "/listings",
    "/listings/create",
    "/dashboard?tab=latest",
  ]) {
    const response = await ctx.get(base + path, { maxRedirects: 0 });
    assert.equal(response.status(), 307);
    const url = new URL(response.headers().location, base);
    assert.equal(url.pathname, "/login");
    assert.equal(url.searchParams.get("next"), path);
  }
  const publicPage = await ctx.get(base + "/marketplace");
  assert.equal(publicPage.status(), 200);
  assert.equal(publicPage.headers()["referrer-policy"], "no-referrer");
  const expired = await ctx.get(
    base + "/auth/callback?error=access_denied&flow=recovery",
    { maxRedirects: 0 },
  );
  assert.match(expired.headers().location, /forgot-password\?status=expired/);
  const csrf = await ctx.post(base + "/api/auth/logout", {
    headers: { origin: "https://example.org" },
    data: {},
  });
  assert.equal(csrf.status(), 403);
  await page.goto(base + "/signup");
  await page.waitForLoadState("networkidle");
  await page.locator("#email").fill("invalid");
  await page.locator("#password").fill("short");
  await page.locator("#confirm").fill("mismatch");
  await page.locator("button[type=submit]").click();
  await page.getByText("Passwords do not match.").waitFor();
  assert.equal(await page.locator("form").getByRole("alert").count(), 5);
  await page
    .getByRole("button", { name: "Show password", exact: true })
    .click();
  assert.equal(await page.locator("#password").getAttribute("type"), "text");
  await page.goto(base + "/login");
  await page.waitForLoadState("networkidle");
  await page.locator("#email").fill("test@example.org");
  await page.locator("#password").fill("sample only");
  // Hold and then cancel the request. No fabricated backend response.
  let attempts = 0;
  await page.route("**/api/auth/login", async (route) => {
    attempts++;
    await new Promise((resolve) => setTimeout(resolve, 800));
    await route.abort();
  });
  await page.locator("button[type=submit]").click();
  await page.getByText("Please wait…").waitFor();
  assert.ok(await page.locator("button[type=submit]").isDisabled());
  await page.locator("form").getByRole("alert").waitFor();
  assert.equal(attempts, 1);
});
test(
  "unconfigured local server rejects writes and returns Retry-After",
  { skip: process.env.TEST_UNCONFIGURED !== "1" },
  async () => {
    const post = (action, data) =>
      fetch(base + "/api/auth/" + action, {
        method: "POST",
        headers: { Origin: base, "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
    const response = await post("login", {
      email: "test@example.org",
      password: "test only",
    });
    assert.equal(response.status, 503);
    assert.equal((await response.json()).error, "UNAVAILABLE");
    let result;
    for (let i = 0; i < 4; i++) result = await post("forgot", {});
    assert.equal(result.status, 429);
    assert.ok(Number(result.headers.get("retry-after")) > 0);
  },
);
