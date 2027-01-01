// Isolated browser integration. The viewport RPC runs against real in-memory PostGIS.
import { chromium } from "playwright";
import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";
import { readFileSync, mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const base = process.env.TEST_ORIGIN || "http://localhost:3000";
if (!["localhost", "127.0.0.1"].includes(new URL(base).hostname))
  throw Error("Local test only");
mkdirSync("test-results", { recursive: true });
const db = new PGlite({ extensions: { postgis } });
for (const path of [
  "tests/fixtures/supabase.sql",
  "supabase/schema.sql",
  "supabase/storage.sql",
])
  await db.exec(readFileSync(path, "utf8"));
const id = randomUUID();
await db.query(
  'insert into auth.users values ($1,now(),\'{"full_name":"Demo owner"}\')',
  [id],
);
await db.query(
  `insert into organizations(created_by,slug,name,industry,country,state,city,address,location)
values($1,'demo','DEMO supplier','Metals','India','Maharashtra','Pune','Private address',extensions.st_setsrid(extensions.st_makepoint(73,18),4326))`,
  [id],
);
await db.query(`insert into material_listings(organization_id,created_by,category_id,title,slug,description,condition,specifications,quantity,unit,price,currency,pricing_type,pickup_location,pickup_city,pickup_state,pickup_country,status,version,is_demo,map_visibility)
select o.id,o.created_by,(select id from material_categories limit 1),'Copper '||n,'demo-copper-'||n,'Copper for reuse','unused','{}',n,'kg',10,'INR','fixed',extensions.st_setsrid(extensions.st_makepoint(72.87+0.003*n,19.07),4326),'Mumbai','Maharashtra','India','available',1,true,'exact' from organizations o cross join generate_series(1,3)n`);
await db.exec(
  "update organizations set publish_headquarters=true;set role anon",
);
const browser = await chromium.launch({
  channel: process.env.TEST_BROWSER || "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    permissions: [],
  });
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e.message.slice(0, 120));
    errors.push(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 120));
  });
  let requests = 0,
    previews = 0,
    locations = 0;
  await p.route(base + "/api/map/companies", async (route) => {
    const { id, west, south, east, north } = route.request().postDataJSON();
    if (id) {
      previews++;
      const result = await db.query(
        "select map_company_preview($1) as preview",
        [id],
      );
      return route.fulfill({ json: result.rows[0].preview });
    }
    locations++;
    const result = await db.query(
      "select * from get_map_companies($1,$2,$3,$4)",
      [west, south, east, north],
    );
    await route.fulfill({
      json: {
        items: result.rows.slice(0, 200),
        truncated: result.rows.length > 200,
      },
    });
  });
  await p.route(base + "/api/map", async (route) => {
    const { west, south, east, north, filters, focus } = route
      .request()
      .postDataJSON();
    requests++;
    const res = await db.query(
      "select get_map_listings($1,$2,$3,$4,$5,250,$6) as area",
      [west, south, east, north, filters, focus ?? null],
    );
    if (filters.q === "delayed")
      await new Promise((done) => setTimeout(done, 2000));
    await route.fulfill({ json: res.rows[0].area });
  });
  p.setDefaultTimeout(18000);
  const btn = (name) => p.getByRole("button", { name, exact: true });
  await p.goto(base + "/explore?viewpoint=72.876,19.07,8", {
    timeout: 90000,
    waitUntil: "domcontentloaded",
  });
  await p.getByText(/3 materials in view/).waitFor();
  await p.waitForTimeout(3000);
  const canvas = p.locator(".maplibregl-canvas");
  await p.screenshot({ path: "test-results/map-explore.png" });
  console.log("Map controls ready", requests);
  await canvas.evaluate((el) => {
    window.firstCanvas = el;
  });
  const count = requests,
    initialLocations = locations;
  await btn("List view").click();
  await p
    .getByRole("region", { name: "Materials in view" })
    .getByRole("link")
    .first()
    .waitFor();
  assert.equal(requests, count);
  await btn("Map view").click();
  assert.equal(await canvas.evaluate((el) => el === window.firstCanvas), true);
  assert.equal(requests, count);
  assert.equal(locations, initialLocations);
  await btn("Use current location").click();
  await btn("Use my location").click();
  await p
    .getByText(
      /Location permission denied|Location unavailable|Location timed out/,
    )
    .waitFor();
  await btn("Dismiss").click();
  const center = await canvas.boundingBox();
  await canvas.click({
    position: { x: center.width / 2, y: center.height / 2 - 28 },
  });
  await p.waitForTimeout(1800);
  console.log("Cluster click", p.url());
  assert.ok(
    Number(new URL(p.url()).searchParams.get("viewpoint").split(",")[2]) > 8,
  );
  for (let i = 0; i < 4; i++) {
    const [lng, , zoom] = new URL(p.url()).searchParams
      .get("viewpoint")
      .split(",")
      .map(Number);
    const box = await canvas.boundingBox();
    const dx = ((72.876 - lng) * 512 * 2 ** zoom) / 360;
    await canvas.click({
      position: { x: box.width / 2 + dx, y: box.height / 2 - 19 },
    });
    await p.waitForTimeout(1600);
    if (await p.getByText("View Details").isVisible()) break;
  }
  await p.screenshot({ path: "test-results/map-selection.png" });
  await p.getByText("View Details").waitFor();
  await btn("Close preview").click();
  await p.mouse.move(700, 490);
  await p.mouse.down();
  await p.mouse.move(810, 500, { steps: 6 });
  await p.mouse.up();
  await p.waitForTimeout(1100);
  await btn("Zoom out").click();
  await p.waitForTimeout(900);
  await btn("Reset map").click();
  await p.waitForTimeout(800);
  await p.goto(base + "/explore?material=demo-copper-1&country=India", {
    waitUntil: "domcontentloaded",
  });
  await p.getByText("View Details").waitFor();
  assert.equal(
    await p.getByText("View Details").getAttribute("href"),
    "/materials/demo-copper-1",
  );
  assert.equal(new URL(p.url()).searchParams.get("country"), "India");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(750);
  await p.screenshot({ path: "test-results/map-phone.png" });
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    0,
  );
  await btn("Close preview").click();
  await btn("Show filters").click();
  await p.locator("[name=country]").fill("Canada");
  await btn("Apply filters").click();
  await p
    .getByText(/No materials match/)
    .first()
    .waitFor();
  await p.goBack();
  await p.getByText(/3 materials in view/).waitFor();
  // A previously requested, deliberately slow empty search must not overwrite a newer result.
  const search = p.getByRole("searchbox", { name: "Search materials" });
  const delayed = p.waitForRequest(
    (r) =>
      r.url() === base + "/api/map" && r.postDataJSON().filters.q === "delayed",
  );
  await search.fill("delayed");
  await search.press("Enter");
  await delayed;
  await search.fill("copper");
  await search.press("Enter");
  await p.waitForTimeout(2500);
  await p.getByText(/3 materials in view/).waitFor();
  await p.context().setGeolocation({ longitude: 72.876, latitude: 19.07 });
  await p.context().grantPermissions(["geolocation"], { origin: base });
  await btn("Use current location").click();
  await btn("Use my location").click();
  await p.locator(".maplibregl-marker").waitFor();
  assert.equal(new URL(p.url()).searchParams.has("viewpoint"), false);
  await p.setViewportSize({ width: 768, height: 900 });
  await p.waitForTimeout(650);
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    0,
  );
  await p.setViewportSize({ width: 1440, height: 900 });
  const checkHQ = async (shared) => {
    await p.goto(base + "/explore?viewpoint=73,18,10", {
      waitUntil: "domcontentloaded",
    });
    await btn("Company Headquarters").waitFor();
    const box = await canvas.boundingBox();
    const pos = {
      x: box.width / 2 + (shared ? 31 : 0),
      y: box.height / 2 - 28,
    };
    await p.mouse.move(box.x + pos.x, box.y + pos.y);
    await p
      .waitForFunction(
        () =>
          document.querySelector(".maplibregl-canvas")?.style.cursor ===
          "pointer",
        null,
        { timeout: 5000 },
      )
      .catch(() => {});
    await p.screenshot({ path: "test-results/hq-" + shared + ".png" });
    await canvas.click({ position: pos });
    await p.getByText("3 available listings").waitFor();
    assert.match(
      await p.getByText("View Company Profile").getAttribute("href"),
      /^\/companies\//,
    );
    assert.match(
      await p.getByText("View Company’s Materials").getAttribute("href"),
      /^\/marketplace\?company=/,
    );
    const before = previews;
    await btn("List view").click();
    await btn("Map view").click();
    await p.getByText("3 available listings").waitFor();
    assert.equal(previews, before);
    await btn("Company Headquarters").click();
    assert.equal(
      await btn("Material Pickup Location").getAttribute("aria-pressed"),
      "true",
    );
    assert.equal(await btn("Close company preview").count(), 0);
    console.log("HQ preview, shared coordinate", shared);
  };
  await checkHQ(false);
  await db.exec(
    "reset role; update material_listings set pickup_location=extensions.st_setsrid(extensions.st_makepoint(73,18),4326); set role anon",
  );
  await checkHQ(true);
  // Remove the three click-test points from this disposable in-memory database.
  await db.exec(
    "reset role; delete from material_listings where slug like 'demo-copper-%'",
  );
  await db.exec(readFileSync("supabase/seed.sql", "utf8"));
  await db.exec("set role anon");
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.goto(base + "/explore?viewpoint=10,10,1", {
    waitUntil: "domcontentloaded",
  });
  await p.getByText(/250\+ materials in view/).waitFor();
  await p.waitForTimeout(3000);
  await p.screenshot({ path: "test-results/demo-world.png" });
  const beforeToggle = requests;
  await btn("List view").click();
  const area = p.getByRole("region", { name: "Materials in view" });
  await area.getByRole("link").first().waitFor();
  assert.equal(await area.getByRole("link").count(), 24);
  await area
    .getByRole("button", { name: "Show more materials" })
    .scrollIntoViewIfNeeded();
  await area.getByRole("link").nth(24).waitFor();
  await btn("Map view").click();
  assert.equal(requests, beforeToggle);
  const demo = (
    await db.query("select market_search() as r")
  ).rows[0].r.items.find((i) => i.is_demo && i.image);
  const image = await p.request.get(base + demo.image);
  assert.equal(image.status(), 200);
  assert.match(image.headers()["content-type"], /image\/webp/);
  await p.goto(base + "/explore?material=" + demo.slug, {
    waitUntil: "domcontentloaded",
  });
  await p.getByText("View Details").waitFor();
  await p
    .locator('aside[aria-label="Selected material"] img')
    .evaluate((img) => img.decode());
  await p.getByText(/materials in view/).waitFor();
  await p.waitForTimeout(2600);
  await p.getByText(/more at this pin/).waitFor();
  await p.screenshot({ path: "test-results/demo-selected.png" });
  await p.getByText(/more at this pin/).click();
  const list = p.getByRole("region", { name: "Materials in view" });
  await list.waitFor();
  for (const width of [1260, 390]) {
    await p.setViewportSize({ width, height: 586 });
    assert.ok(
      await list.evaluate((region) => {
        const cards = Array.from(
          region.querySelectorAll(":scope > article > a.material-tile"),
        );
        return (
          cards.length > 3 &&
          region.scrollHeight > region.clientHeight &&
          cards.every(
            (card) =>
              card.clientHeight > 300 &&
              card.scrollHeight <= card.clientHeight + 1,
          )
        );
      }),
      "Full-height scrollable material cards at " + width,
    );
    const last = list.getByRole("link").last();
    // On short displays a card can be taller than the region. Scroll to its end.
    await last.evaluate((card) => card.scrollIntoView({ block: "end" }));
    assert.ok(
      await last.evaluate(
        (card) =>
          card.getBoundingClientRect().bottom <=
          card.closest("section").getBoundingClientRect().bottom + 1,
      ),
    );
  }
  await p.setViewportSize({ width: 1440, height: 900 });
  // Nested scales use real PostGIS results with the same 250-point cap.
  await db.exec(`reset role;
    insert into material_listings(organization_id,category_id,title,slug,description,condition,specifications,quantity,unit,price,currency,pricing_type,status,pickup_location,pickup_country,pickup_state,pickup_city,map_visibility,version,is_demo)
    select organization_id,category_id,title,'scale-'||n,description,condition,specifications,quantity,unit,price,currency,pricing_type,'available',pickup_location,pickup_country,pickup_state,pickup_city,map_visibility,1,true
    from (select *,row_number() over(order by id) rn from material_listings) s join generate_series(1,3118) n on s.rn=1+((n*541)%1882);
    create temp table ordered as select id,row_number() over(order by md5(slug)) n from material_listings;`);
  const sharp = (await import("sharp")).default;
  for (const size of [100, 500, 1000, 2000, 5000]) {
    await db.exec(
      `reset role; update material_listings l set status=case when n<=${size} then 'available' else 'draft' end from ordered where ordered.id=l.id;set role anon`,
    );
    await p.goto(base + "/explore?viewpoint=10,10,1", {
      waitUntil: "domcontentloaded",
    });
    await p
      .getByText(
        size === 100 ? /100 materials in view/ : /250\+ materials in view/,
      )
      .waitFor();
    let green = 0;
    const deadline = Date.now() + 30000;
    do {
      await p.waitForTimeout(900);
      const pixels = await sharp(
        await p.locator(".maplibregl-canvas").screenshot(),
      )
        .removeAlpha()
        .raw()
        .toBuffer();
      green = 0;
      for (let n = 0; n < pixels.length; n += 3)
        if (pixels[n] === 17 && pixels[n + 1] === 100 && pixels[n + 2] === 74)
          green++;
    } while (green <= 120 && Date.now() < deadline);
    assert.ok(green > 120, "No cluster pixels at " + size);
    console.log("Cluster scale", size, green);
  }
  assert.deepEqual(errors, []);
  console.log("PASS", requests);
} finally {
  await browser.close();
  await db.close();
}
