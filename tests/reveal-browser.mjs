import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.goto("http://localhost:3000", { timeout: 60000 });
  await p.waitForSelector(".orbit[data-stage=ready]");
  await p.evaluate(() => {
    window.reveals = [];
    const original = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const animation = original.apply(this, args);
      if (this.matches(".editorial-heading [data-step]"))
        reveals.push(animation.effect.getTiming().delay);
      return animation;
    };
  });
  for (let i = 0; i < 2; i++) {
    await p.evaluate(() =>
      document
        .querySelector("#materials")
        .scrollIntoView({ behavior: "instant" }),
    );
    await p.waitForTimeout(1200);
    await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await p.waitForTimeout(350);
  }
  assert.deepEqual(await p.evaluate(() => reveals), [0,0,160,160]); // opacity and transform per line
  await p.evaluate(() => {
    scrollTo({ top: innerHeight * 2, behavior: "instant" });
    document
      .querySelector('nav[aria-label=Primary] a[href="/marketplace"]')
      .click();
  });
  await p.waitForURL("**/marketplace");
  await p.getByRole("link", { name: "Home", exact: true }).click();
  await p.waitForSelector(".orbit[data-stage=ready]");
  assert.deepEqual(errors, []);
  console.log("PASS staggered one-time reveal, route return, console");
} finally {
  await b.close();
}
