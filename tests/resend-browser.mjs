import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({channel:process.env.TEST_BROWSER || "chrome"});
try {
  const page = await browser.newPage({serviceWorkers:"block"});
  let requests=0;
  await page.route("**/*",route=>{
    const req=route.request();
    if(req.method()==="GET")return route.continue();
    if(new URL(req.url()).pathname!=="/api/auth/resend")return route.abort();
    requests++;
    if(requests===7) return route.fulfill({status:429,json:{error:"EMAIL_LIMIT"}});
    return route.fulfill({headers:requests===5?{"X-Resend-Cooldown":"120"}:{},json:{ok:true}});
  });
  await page.goto("http://localhost:3000/verify-email");
  await page.waitForLoadState("networkidle");
  await page.clock.install();
  const submit=page.locator("button[type=submit]");
  await page.locator("input[name=email]").fill("resend@example.invalid");
  for(let i=1;i<=5;i++){
    await submit.click();
    await page.waitForSelector(i===5?"button[type=submit]:disabled":"button[type=submit]:enabled");
    assert.equal(requests,i);
  }
  await page.getByText(/Retry in 120s/).waitFor();
  await page.clock.fastForward(118000);
  assert.ok(await submit.isDisabled());
  await page.clock.fastForward(3000);
  await page.waitForSelector("button[type=submit]:enabled");
  assert.equal(requests,5);
  await submit.click();
  await page.waitForSelector("button[type=submit]:enabled");
  assert.equal(requests,6);
  await submit.click();
  await page.getByText(/email sending limit/).waitFor();
  assert.equal(await page.getByText(/Retry in 60s/).count(),0);
  console.log("PASS five resends, timed unlock, manual resend, provider quota message without a false timer");
} finally {await browser.close()}
