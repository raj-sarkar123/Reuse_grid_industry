// Test the actual navigation tree without a live company session.
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import postcss from "postcss";
import tailwind from "tailwindcss";
import assert from "node:assert/strict";
import { add, bundle } from "./fixtures/components.mjs";
const req = createRequire(import.meta.url);
bundle.set(
  resolve("features/company/data.ts"),
  'exports.navigationIdentity=async()=>({name:"Northern Steel Works",id:"company-id"})',
);
bundle.set(resolve("lib/supabase/session.ts"), "exports.isSession=()=>true");
const entries = [
  req.resolve("react"),
  req.resolve("react-dom/client"),
  resolve("components/Navigation.tsx"),
  resolve("features/landing/Journey.tsx"),
];
entries.forEach(add);
const css = (
  await postcss([tailwind()]).process(
    readFileSync("styles/globals.css", "utf8"),
    { from: "styles/globals.css" },
  )
).css;
const script = `
const modules={${[...bundle].map(([k, v]) => JSON.stringify(k) + ":(module,exports,require)=>{" + v + "\n}").join(",")}},cache={};
function require(k){if(cache[k])return cache[k].exports;const m=cache[k]={exports:{}};modules[k](m,m.exports,require);return m.exports}
const [react,client,nav,journey]=${JSON.stringify(entries)},h=require(react).createElement;
modules["next/form"]=m=>m.exports="form";
modules["next/link"]=m=>m.exports=({children,prefetch,...props})=>h("a",props,children);
const linkModule=modules["next/link"];modules["next/link"]=m=>{linkModule(m);m.exports.useLinkStatus=()=>({pending:false})};
modules["next/navigation"]=m=>m.exports={usePathname:()=>"/dashboard"};
modules["next/headers"]=m=>m.exports={cookies:async()=>({getAll:()=>[{value:"fixture"}]})};
window.EventSource=class{constructor(){window.stream=this}close(){}};
const root=require(client).createRoot(document.getElementById("root"));
require(nav).default({active:"/dashboard"}).then(header=>root.render(h("div",{},header,h(require(journey).default))));
window.dispose=()=>root.unmount();
`;
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage();
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message) && console.log(e.message));
  await p.route("**/*", (r) =>
    r.fulfill({
      contentType: "text/html",
      body:
        "<!doctype html><style>" +
        css +
        "</style><body class='font-body'><div id='root'></div>",
    }),
  );
  await p.goto("http://localhost");
  await p.addScriptTag({ content: script });
  await p.waitForFunction(() => window.stream?.onmessage);
  await p.evaluate(() =>
    stream.onmessage({ data: JSON.stringify({ kind: "count", count: 3 }) }),
  );
  for (const width of [1440, 768, 390, 320]) {
    await p.setViewportSize({ width, height: 800 });
    await p.getByLabel("Messages, 3 unread").waitFor();
    assert.deepEqual(
      await p
        .locator("header a:visible")
        .evaluateAll((as) => as.map((a) => a.getAttribute("href"))),
      ["/", "/", "/explore", "/marketplace", "/messages", "/listings/new"],
    );
    await p.getByLabel("Navigation", { exact: true }).click();
    await p.waitForTimeout(500);
    assert.equal(
      await p.locator(".menu-company").innerText(),
      "Northern Steel Works",
    );
    assert.deepEqual(
      await p
        .locator("#mobile a")
        .evaluateAll((as) => as.map((a) => a.getAttribute("href"))),
      ["/dashboard", "/listings", "/companies/company-id"],
    );
    await p.getByLabel("Sign out").waitFor();
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.screenshot({ path: "test-results/account-" + width + ".png" });
    await p.keyboard.press("Escape");
  }
  await p.evaluate(() => {
    const queue = new Map();
    let id = 0;
    window.requestAnimationFrame = (fn) => {
      queue.set(++id, fn);
      return id;
    };
    window.cancelAnimationFrame = (i) => queue.delete(i);
    dispatchEvent(new Event("resize"));
    const stale = [...queue.values()];
    if (!stale.length) throw Error("No queued frame");
    dispose();
    dispatchEvent(new Event("scroll"));
    if (queue.size) throw Error("Leaked frame");
    stale.forEach((fn) => fn(0));
  });
  assert.deepEqual(errors, []);
  console.log("PASS navigation, company, badge and teardown");
} finally {
  await b.close();
}
