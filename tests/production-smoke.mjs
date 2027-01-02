// Read-only checks against a local production server. Never submit credentials.
import assert from "node:assert/strict";
import { chromium } from "playwright";
const base = "http://127.0.0.1:3047";
for (const path of ["/", "/login", "/signup", "/robots.txt", "/sitemap.xml", "/revolta.webp", "/dashboard", "/messages", "/company/profile"]) {
  const response = await fetch(base + path, {redirect:"manual", signal:AbortSignal.timeout(30000)});
  console.log(path, response.status);
  if (["/dashboard","/messages","/company/profile"].includes(path)) {
    assert.ok([302,303,307,308].includes(response.status));
    assert.equal(new URL(response.headers.get("location"),base).pathname,"/login");
  } else {
    assert.equal(response.status,200);
    if (path === "/login") assert.match(response.headers.get("x-robots-tag") || "", /noindex/);
    if (path === "/sitemap.xml") {
      const xml = await response.text();
      assert.match(xml,/\/marketplace/);
      assert.doesNotMatch(xml,/dashboard|company\/profile|messages/);
    }
  }
  if (!response.bodyUsed) await response.body?.cancel();
}
const browser = await chromium.launch({channel:process.env.CHROME_CHANNEL || "chrome"});
try {
  for (const width of [390,1366]) {
    const page = await browser.newPage({ viewport: {width,height:800} });
    const errors = [];
    page.on("pageerror",error => errors.push(error.name));
    await page.addInitScript(() => {
      window.metrics = {lcp:0,shiftSum:0};
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) window.metrics.lcp = Math.round(entry.startTime);
      }).observe({type:"largest-contentful-paint",buffered:true});
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) if(!entry.hadRecentInput) window.metrics.shiftSum += entry.value;
      }).observe({type:"layout-shift",buffered:true});
    });
    await page.goto(base,{timeout:60000});
    await page.waitForTimeout(2000);
    const data = await page.evaluate(() => ({
      ...window.metrics,
      overflow:document.documentElement.scrollWidth-innerWidth,
      title:document.title,
      bytes:performance.getEntriesByType("resource").reduce((sum,e)=>sum+e.transferSize,0)
    }));
    console.log(width,JSON.stringify(data),errors);
    assert.match(data.title,/REVOLTA/);
    assert.equal(data.overflow,0);
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally {await browser.close();}
