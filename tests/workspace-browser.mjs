// Visual-only workspace harness. No auth override or writes to a project.
import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import postcss from "postcss";
import tailwind from "tailwindcss";
import assert from "node:assert/strict";
import { add, bundle } from "./fixtures/components.mjs";
const req = createRequire(import.meta.url);
const entries = [
  req.resolve("react"),
  req.resolve("react-dom/client"),
  ...[
    "company/Dashboard",
    "company/CompanyProfile",
    "listings/NewListing",
    "listings/Actions",
    "company/Summary",
  ].map((file) => resolve("features/" + file + ".tsx")),
];
entries.forEach(add);
const css = (
  await postcss([tailwind()]).process(
    readFileSync("styles/globals.css", "utf8"),
    { from: "styles/globals.css" },
  )
).css;
const company = {
  id: randomUUID(),
  name: "Northern Steel Works",
  industry: "Manufacturing",
  city: "Pune",
  country: "India",
  state: "Maharashtra",
  address: "Industrial Road",
  longitude: 73,
  latitude: 18,
  logo_path: null,
  description: "Industrial steel fabrication",
  website: "",
  email: "",
  phone: "",
  publish_contacts: false,
};
const categories = [{ id: randomUUID(), name: "Metal and Scrap" }];
const listing = {
  id: randomUUID(),
  created_at: new Date().toISOString(),
  title: "Stainless steel sheet offcuts",
  category_id: categories[0].id,
  category: categories[0].name,
  quantity: 700,
  unit: "kg",
  price: 54,
  currency: "INR",
  pricing_type: "fixed",
  status: "available",
  photos: [],
  version: 1,
  slug: "steel",
  pickup_city: "Pune",
  longitude: 73,
  latitude: 18,
};
const dashboard = {
  company,
  companyId: company.id,
  summary: {
    data: {
      counts: {
        total_listings: 24,
        available_listings: 12,
        reserved_listings: 2,
        sold_listings: 6,
        draft_listings: 3,
        archived_listings: 1,
      },
      recent: [listing],
    },
  },
  activity: {
    data: [
      {
        id: randomUUID(),
        created_at: listing.created_at,
        event_type: "listing_created",
        metadata: { title: listing.title, to_status: "available" },
      },
    ],
  },
  older: false,
};
const app = `
const modules={${[...bundle].map(([p, src]) => JSON.stringify(p) + ":(module,exports,require)=>{" + src + "\n}").join(",")}},cache={};
function require(key){if(cache[key])return cache[key].exports;const m=cache[key]={exports:{}};modules[key](m,m.exports,require);return m.exports}
const [react,client,dash,profile,editor,actions,summary]=${JSON.stringify(entries)};
const h=require(react).createElement,root=require(client).createRoot(document.getElementById("root"));
modules["next/navigation"]=m=>m.exports={useRouter:()=>({refresh(){},replace(){}})};
modules["next/link"]=m=>m.exports=({children,href,...a})=>h("a",{...a,href},children);
modules["next/image"]=m=>m.exports="img";
modules["next/dynamic"]=m=>m.exports=()=>()=>h("div",{className:"h-80 bg-surface-subtle"},"Map viewport");
const data=${JSON.stringify({ company, listing, dashboard, categories })};
const c=(id,props)=>h(require(id).default,props);
window.render=name=>root.render(h("div",{key:name},name==="dashboard"?c(dash,data.dashboard):name==="delete"?c(actions,{item:data.listing}):name==="profile"||name==="onboard"?h("main",{className:"company-shell"},name==="profile"&&c(summary,{company:data.company,owner:true}),c(profile,{company:name==="profile"?data.company:undefined})):c(editor,{categories:data.categories,listing:name==="edit"?data.listing:undefined})));
`;
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage();
  mkdirSync("test-results", { recursive: true });
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e.message.slice(0, 160));
    errors.push(e.message);
  });
  await p.route("**/*", (route) =>
    route.request().url().endsWith("/revolta.webp")
      ? route.fulfill({ path: "public/revolta.webp" })
      : route.request().url().endsWith("/industry/works.webp")
        ? route.fulfill({ path: "public/industry/works.webp" })
        : route.fulfill({
            contentType: "text/html",
            body:
              "<!doctype html><style>" +
              css +
              '</style><body class="bg-surface text-on-surface font-body"><div id="root"></div></body>',
          }),
  );
  await p.goto("http://localhost");
  await p.addScriptTag({ content: app });
  p.setDefaultTimeout(6000);
  for (const name of [
    "dashboard",
    "profile",
    "onboard",
    "new",
    "edit",
    "delete",
  ]) {
    await p.evaluate((name) => window.render(name), name);
    if (name === "delete") {
      await p.getByText("Delete", { exact: true }).click();
      await p.getByRole("dialog").waitFor();
    } else await p.locator("main").waitFor();
    for (const width of [1366, 768, 390, 320]) {
      await p.setViewportSize({ width, height: 850 });
      await p.waitForTimeout(width === 1366 ? 780 : 150);
      assert.equal(
        await p.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
        0,
        name + " width " + width,
      );
      if (name === "onboard" || name === "profile") {
        const save = p.getByRole("button", {
          name: name === "profile" ? "Save changes" : "Save company profile",
        });
        for (const fraction of [0, 0.5, 1, 0]) {
          await p.evaluate(f => window.scrollTo({top: f * document.documentElement.scrollHeight, behavior:"instant"}), fraction);
          assert.ok(await save.evaluate(el => {
            const r = el.getBoundingClientRect();
            return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
          }), name + " save uncovered at " + width + " scroll " + fraction);
        }
        const box = await save.boundingBox();
        assert.ok(box && box.y >= 0 && box.y + box.height <= 851, "Visible save at " + width);
        assert.equal(await save.getAttribute("type"), "submit");
        if (name === "onboard" && width === 320) {
          await save.click();
          await p.getByText(/Review the highlighted fields/).waitFor();
        }
      }
      if (name === "dashboard" && width === 1366) {
        assert.equal(await p.locator(".dash-side").count(), 0);
        assert.equal(await p.locator(".identity a").evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(120, 232, 175)");
        const hero = await p.locator(".identity").boundingBox();
        assert.ok(hero.width > width * 0.92);
        assert.equal(await p.locator("#activity").count(), 1);
      }
      if (width === 1366 || width === 390)
        await p.screenshot({
          path: "test-results/ui-" + name + width + ".png",
        });
    }
    if (name === "profile" || name === "onboard") {
      for (const width of [1366, 390, 320]) {
        await p.setViewportSize({width, height: 620});
        await p.getByLabel("latitude", {exact:true}).fill(String(20 + width / 10000));
        await p.getByLabel("longitude", {exact:true}).fill("85.71");
        const confirm = p.getByRole("button", {name:"Confirm headquarters location"});
        await p.evaluate(() => window.scrollTo({top: document.body.scrollHeight, behavior:"instant"}));
        await confirm.click({timeout:3000});
        await p.getByRole("button", {name:"Location confirmed"}).waitFor();
      }
      await p.evaluate(() => window.scrollTo({top:0,behavior:"instant"}));
    }
    if (name === "delete") await p.getByText("Cancel").click();
    if (name === "new") {
      await p.getByText("Save draft").click();
      await p.locator("[data-listing-error]").first().waitFor();
    }
    console.log(name, "passed");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
