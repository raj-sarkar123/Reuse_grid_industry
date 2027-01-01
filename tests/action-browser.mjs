import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.TEST_BROWSER || "chrome",
});
try {
  const p = await browser.newPage({
    viewport: { width: 1280, height: 850 },
    reducedMotion: "reduce",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const palettes = [];
  for (const [route, selector] of [
    ["/", "a[aria-label='List Material']"],
    ["/login", "form button[type=submit]"],
    ["/marketplace", "button[type=submit].company-button"],
  ]) {
    await p.goto("http://localhost:3000" + route, { timeout: 60000 });
    const control = p.locator(selector).first();
    await control.waitFor();
    const color = () =>
      control.evaluate((el) => getComputedStyle(el).backgroundColor);
    const normal = await color();
    if (route === "/marketplace") {
      const map = p.locator(".directory > header > a");
      assert.equal(await map.evaluate(el=>getComputedStyle(el).backgroundColor),normal);
      assert.equal(await map.locator("svg").evaluate(el=>getComputedStyle(el).color),await map.evaluate(el=>getComputedStyle(el).color));
    }
    assert.equal(normal, "rgb(120, 232, 175)", route);
    await control.hover();
    const hover = await color();
    await p.mouse.down();
    const pressed = await color();
    await p.mouse.move(0, 0);
    await p.mouse.up();
    console.log(route, normal, hover, pressed);
    assert.notEqual(normal, hover);
    assert.notEqual(hover, pressed);
    palettes.push([normal, hover, pressed]);
    if (route === "/login") {
      await control.evaluate((el) => {
        el.disabled = true;
      });
      assert.notEqual(await color(), normal);
    }
    if (route === "/") {
      await p.waitForSelector(".orbit[data-stage=ready], .orbit[data-stage=fallback]");
      const nav = p.locator('nav[aria-label="Primary"]');
      for (const width of [1440,1280,1024,1000]) {
        await p.setViewportSize({width,height:800});
        const box = await nav.boundingBox();
        const actions = await p.locator(".nav-actions").boundingBox();
        assert.ok(Math.abs(box.x + box.width/2 - width/2) < 1, "centered "+width);
        assert.ok(box.x + box.width <= actions.x && actions.x+actions.width <= width,"fit "+width);
      }
      await p.evaluate(()=>scrollTo(0,360));
      await p.waitForFunction(()=> document.querySelector(".brand-block").getBoundingClientRect().bottom < 0);
      assert.ok((await nav.boundingBox()).y>=0);
      await p.evaluate(()=>scrollTo(0,0));
      await p.setViewportSize({ width: 320, height: 700 });
      const last = p.locator("#faq summary").last();
      await last.click();
      await p.locator("#faq details[open] p").waitFor();
      assert.equal(
        await p.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
        0,
      );
      await p.setViewportSize({ width: 1280, height: 850 });
    }
  }
  assert.deepEqual(palettes[0], palettes[1]);
  assert.deepEqual(palettes[0], palettes[2]);
  assert.deepEqual(errors, []);
  console.log(
    "PASS consistent primary actions, hover, press, disabled and mobile FAQ",
    palettes[0],
  );
} finally {
  await browser.close();
}
