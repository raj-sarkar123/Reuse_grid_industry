import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.TEST_BROWSER || "chrome",
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
  });
  let submissions = 0;
  await page.route("**/*", async (route) => {
    const request = route.request();
    if (request.method() === "GET") return route.continue();
    if (new URL(request.url()).pathname !== "/api/auth/signup")
      return route.abort();
    submissions++;
    if (submissions > 1) return route.abort();
    await new Promise((resolve) => setTimeout(resolve, 350));
    return route.fulfill({
      status: 429,
      headers: { "Retry-After": "2" },
      json: { error: "EMAIL_LIMIT" },
    });
  });
  await page.goto("http://localhost:3000/signup");
  await page.waitForLoadState("networkidle");
  for (const [name, value] of Object.entries({
    fullName: "Example Buyer",
    email: "example@example.invalid",
    password: "Example1-Only",
    confirm: "Example1-Only",
  }))
    await page.locator("input[name=" + name + "]").fill(value);
  await page.locator("input[name=terms]").check();
  const submit = page.locator("button[type=submit]");
  await page.locator("form").evaluate((form) => {
    form.requestSubmit();
    form.requestSubmit();
  });
  await page.getByText(/email sending limit/).waitFor();
  assert.equal(await submit.isDisabled(), true);
  await page.locator("button[type=submit]:enabled").waitFor({ timeout: 6000 });
  assert.equal(submissions, 1);
  await submit.click();
  await page.getByText(/Registration could not be confirmed/).waitFor();
  assert.equal(submissions, 2);
  assert.equal(
    await page.locator("input[name=email]").inputValue(),
    "example@example.invalid",
  );
  console.log(
    "PASS signup double submit, cooldown, manual retry and network interruption",
  );
} finally {
  await browser.close();
}
