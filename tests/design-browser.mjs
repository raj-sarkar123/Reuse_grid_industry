// Visual regression checks on read-only public pages. No changes to company records.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const base = process.env.TEST_ORIGIN || "http://localhost:3000";
if (!["localhost", "127.0.0.1"].includes(new URL(base).hostname))
  throw new Error("Local test only");
mkdirSync("test-results", { recursive: true });
const browser = await chromium.launch({
  channel: process.env.TEST_BROWSER || "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 820 } });
  p.setDefaultTimeout(30000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  async function check(name) {
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(700);
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      0,
      name,
    );
    await p.screenshot({ path: "test-results/ui-" + name + ".png" });
  }
  async function checkMapDestination() {
    const link = p.getByRole("link", { name: /View on Google Maps/ }).first();
    const url = new URL(await link.getAttribute("href"));
    assert.equal(url.origin + url.pathname, "https://www.google.com/maps/search/");
    assert.equal(url.searchParams.get("api"), "1");
    assert.ok(url.searchParams.get("query")?.trim());
    assert.equal(await link.getAttribute("target"), "_blank");
    assert.match(await link.getAttribute("rel"), /noopener/);
  }
  await p.goto(base);
  await p.waitForSelector('.orbit[data-stage="ready"]');
  const globe = p.locator(".planet canvas");
  await check("earth");
  const sphere = await globe.boundingBox();
  assert.ok(
    Math.abs(sphere.x + sphere.width / 2 - 683) < 1 &&
      Math.abs(sphere.y + sphere.height / 2 - 410) < 1,
  );
  await globe.press("ArrowRight");
  await p.waitForFunction(
    () =>
      Number(document.querySelector("canvas").getAttribute("aria-valuenow")) >
      84,
  );
  await globe.press("Home");
  assert.match(
    await p.getByRole("link", { name: "Explore Mumbai" }).getAttribute("href"),
    /^\/explore\?viewpoint=72.88/,
  );
  await p.getByText("Scroll to discover").click();
  await p.waitForSelector(".site-bar[data-solid]");
  await p.waitForTimeout(850);
  await p.getByRole("button", { name: "Next photograph" }).click();
  await p.getByText("02 / 02").waitFor();
  await check("works");
  await p.getByRole("button", { name: "Previous photograph" }).click();
  await p.locator(".figures").scrollIntoViewIfNeeded();
  await p.waitForTimeout(1500);
  assert.deepEqual(await p.locator(".figures dd").allTextContents(), [
    "1,284",
    "418",
    "34",
    "8",
  ]);
  assert.equal(await p.locator("#faq details").count(), 6);
  const questions = p.locator("#faq summary");
  await questions.first().click();
  await p.locator("#faq details[open] p").waitFor();
  await questions.nth(1).click();
  assert.equal(await p.locator("#faq details[open]").count(), 1);
  await questions.nth(1).click();
  assert.equal(await p.locator("#faq details[open]").count(), 0);
  for (const [step, progress] of [
    [1, 0.37],
    [2, 0.7],
    [3, 0.94],
  ]) {
    await p.evaluate((t) => {
      const el = document.getElementById("journey");
      scrollTo({
        top: el.offsetTop + t * (el.offsetHeight - innerHeight),
        behavior: "instant",
      });
    }, progress);
    await p.waitForSelector('[data-step-index="' + step + '"]');
    await check("delivery" + step);
  }
  for (const [width, height] of [
    [390, 844],
    [320, 600],
    [768, 1024],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await check("planet" + width);
    await p.evaluate(() => {
      const el = document.getElementById("journey");
      scrollTo({
        top: el.offsetTop + 0.47 * (el.offsetHeight - innerHeight),
        behavior: "instant",
      });
    });
    await check("trip" + width);
    assert.equal(
      await p.evaluate(() => {
        const rect = (s) => document.querySelector(s).getBoundingClientRect();
        const crosses = (a, b) =>
          a.left < b.right &&
          a.right > b.left &&
          a.top < b.bottom &&
          a.bottom > b.top;
        return (
          crosses(rect(".origin"), rect(".manifest h2")) ||
          crosses(rect(".destination"), rect(".shipment-copy")) ||
          crosses(rect(".origin"), rect(".dispatch-art"))
        );
      }),
      false,
      "Waypoint clearance at " + width,
    );
  }
  await p.setViewportSize({ width: 1366, height: 820 });
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.reload();
  await p.waitForSelector(".orbit[data-stage=ready]");
  assert.equal(
    await p
      .locator(".planet")
      .first()
      .evaluate((el) => getComputedStyle(el).animationName),
    "none",
  );
  await p.goto(base + "/marketplace");
  const material = p.locator("#product-grid a").first();
  if (await material.count()) {
    await p.locator("#product-grid .quick-look").first().click();
    await p.locator(".lot-preview[open]").waitFor();
    await p.keyboard.press("Escape");
    await p.goto(base + (await material.getAttribute("href")));
    await p.locator("main h1").waitFor();
    await check("public-material");
    await checkMapDestination();
    const button = p.getByRole("button", { name: "Contact Seller" });
    if (await button.count()) {
      await button.click();
      await p.getByRole("dialog").waitFor();
      await p.keyboard.press("Escape");
    }
    const company = p.locator("main a[href^='/companies/']").first();
    const url = await company.getAttribute("href");
    await p.setViewportSize({ width: 360, height: 780 });
    await check("material-phone");
    await p.goto(base + url);
    await p.locator("main h1").waitFor();
    await check("company-phone");
    await checkMapDestination();
    await p.setViewportSize({ width: 1366, height: 820 });
    await check("company");
  }
  await p.goto(base);
  await p.waitForSelector(".orbit[data-stage=ready]");
  await p.getByRole("link", { name: "Explore Mumbai" }).click();
  await p.waitForURL("**/explore?viewpoint=*");
  await p.locator(".maplibregl-canvas").waitFor();
  const filters = p.getByRole("button", { name: "Show filters" });
  await filters.click();
  await check("map-drawer");
  await p.keyboard.press("Escape");
  await p.locator("#map-drawer").waitFor({ state: "hidden" });
  await filters.click();
  await p.getByRole("button", { name: "25 km", exact: true }).click();
  await p.waitForFunction(
    () =>
      Number(
        new URL(location.href).searchParams.get("viewpoint")?.split(",")[2],
      ) > 11,
  );
  await p.locator("#map-drawer").waitFor({ state: "hidden" });
  assert.deepEqual(errors, []);
  console.log(
    "PASS globe, delivery stages, photo controls, reduced motion and available quick views and public detail routes",
  );
} finally {
  await browser.close();
}
