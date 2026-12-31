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
await db.exec("set role anon");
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
  let requests = 0;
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
  const count = requests;
  await btn("List view").click();
  await p
    .getByRole("region", { name: "Materials in view" })
    .getByRole("link")
    .first()
    .waitFor();
  assert.equal(requests, count);
  await btn("Map view").click();
  await btn("Use current location").click();
  await btn("Use my location").click();
  await p
    .getByText(
      /Location permission denied|Location unavailable|Location timed out/,
    )
    .waitFor();
  await btn("Dismiss").click();
  const center=await canvas.boundingBox();
  await canvas.click({position:{x:center.width/2,y:center.height/2-28}});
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
  await db.exec("reset role");
  await db.exec(readFileSync("supabase/seed.sql","utf8"));
  await db.exec("set role anon");
  await p.setViewportSize({width:1440,height:900});
  await p.goto(base+"/explore?viewpoint=10,10,1",{waitUntil:"domcontentloaded"});
  await p.getByText(/250\+ materials in view/).waitFor();
  await p.waitForTimeout(3000);
  await p.screenshot({path:"test-results/demo-world.png"});
  const demo=(await db.query("select market_search() as r")).rows[0].r.items.find(i=>i.is_demo);
  const image=await p.request.get(base+demo.image);
  assert.equal(image.status(),200);
  assert.match(image.headers()["content-type"],/image\/webp/);
  await p.goto(base+"/explore?material="+demo.slug,{waitUntil:"domcontentloaded"});
  await p.getByText("View Details").waitFor();
  await p.locator('aside[aria-label="Selected material"] img').evaluate(img=>img.decode());
  await p.screenshot({path:"test-results/demo-selected.png"});
  assert.deepEqual(errors, []);
  console.log("PASS", requests);
} finally {
  await browser.close();
  await db.close();
}
