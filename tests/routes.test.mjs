import { chromium } from "playwright";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const routes = [
  "/",
  "/marketplace",
  "/explore",
  "/dashboard",
  "/messages",
  "/onboarding/company",
  "/company/profile",
  "/listings",
  "/listings/create",
  "/listings/new",
  "/listings/demo/edit",
  "/materials/demo",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
];
const base = process.env.TEST_ORIGIN || "http://localhost:3000";
test("Stitch route previews", async (t) => {
  const browser = await chromium.launch({
    channel: process.env.TEST_BROWSER || "chrome",
  });
  t.after(() => browser.close());
  mkdirSync("test-results", { recursive: true });
  const page = await browser.newPage();
  const failures = [];
  page.on("console", (msg) => {
    if (["error", "warning"].includes(msg.type()))
      failures.push(msg.location().url + " " + msg.text().slice(0, 250));
  });
  page.on("pageerror", (e) => failures.push(e.message));
  page.on("request", (req) => {
    if (new URL(req.url()).origin !== base && /^http/.test(req.url()))
      failures.push("External request");
  });
  for (const width of [1440, 390, 768, 320]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of routes.filter((path) => path !== "/explore")) {
      await t.test(width + " " + path, async () => {
        const response = await page.goto(base + path, { timeout: 60000 });
        assert.equal(response.status(), 200);
        await page.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all(
            Array.from(document.images, (img) => {
              const check = new Image();
              check.src = img.src;
              return check.decode();
            }),
          );
        });
        await page.waitForTimeout(160);
        const protectedPage =
          /^\/(dashboard|listings|company|onboarding|messages)/.test(path);
        const location = new URL(page.url());
        assert.equal(location.pathname, protectedPage ? "/login" : path);
        if (protectedPage)
          assert.equal(location.searchParams.get("next"), path);
        assert.match(response.headers()["content-security-policy"], /nonce-/);
        assert.equal(await page.locator("main h1").count(), 1);
        assert.equal(
          await page.locator('iframe, form[method="get"]').count(),
          0,
        );
        for (const href of await page
          .locator("a")
          .evaluateAll((nodes) => nodes.map((a) => a.pathname)))
          assert.ok(
            routes.includes(href) || /^\/materials\/[a-z0-9-]+$/.test(href),
            href,
          );
        if (
          path === "/marketplace" &&
          (await page.locator("#product-grid img").count())
        ) {
          // Check the real viewport before a full-page capture expands Chrome's paint area.
          const photos = page.locator("#product-grid img");
          await photos.first().evaluate((img) => img.decode());
          assert.equal(await photos.first().getAttribute("loading"), "eager");
          await page.keyboard.press("End");
          await photos.last().scrollIntoViewIfNeeded();
          await photos.last().evaluate((img) => img.decode());
          await page.keyboard.press("Home");
          await page.waitForFunction(() => scrollY === 0);
        }
        if (!protectedPage && [1440, 390].includes(width))
          await page.screenshot({
            path:
              "test-results/" +
              (path.slice(1).replaceAll("/", "-") || "landing") +
              "-" +
              width +
              ".png",
            fullPage: true,
          });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        );
        assert.equal(overflow, 0);
        assert.deepEqual(failures.splice(0), []);
      });
    }
  }
  await page.goto(base);
  const menu = page.getByRole("button", { name: "Navigation" });
  await menu.click();
  await page.keyboard.press("Escape");
  assert.equal(await menu.getAttribute("aria-expanded"), "false");
  await menu.click();
  assert.equal(await page.locator('#mobile a[href="/marketplace"]').count(), 0);
  await menu.click();
  await page
    .locator('nav[aria-label="Primary"] a[href="/marketplace"]')
    .click();
  await page.waitForURL(base + "/marketplace");
  await page.locator("#product-grid, #market-state").first().waitFor();
  assert.ok((await page.locator("#product-grid a").count()) <= 20);
  assert.deepEqual(failures, []);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('[name="q"]').fill("copper");
  await page.waitForURL(/q=copper/);
  await page.locator('[name="sort"]').selectOption("priceAsc");
  await page
    .getByText("Choose a currency before comparing prices.")
    .first()
    .waitFor();
  await page.locator('[name="currency"]').selectOption("INR");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await page.waitForURL(/sort=priceAsc/);
  assert.equal(new URL(page.url()).searchParams.get("currency"), "INR");
  await page.goBack();
  await page.waitForFunction(
    () => document.querySelector('[name="sort"]')?.value === "newest",
  );
  await page.goForward();
  await page.waitForFunction(
    () => document.querySelector('[name="currency"]')?.value === "INR",
  );
  await page.goto(base + "/materials/missing");
  await page.getByText(/Material not found or no longer available/).waitFor();
  assert.equal(
    (await page.goto(base + "/login")).headers()["x-robots-tag"],
    "noindex, nofollow",
  );
});
