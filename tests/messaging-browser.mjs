// Local component integration. Network and Realtime events are simulated, not hosted.
import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import postcss from "postcss";
import tailwind from "tailwindcss";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { add, bundle } from "./fixtures/components.mjs";
const req = createRequire(import.meta.url);
const entries = [
  "react",
  "react-dom/client",
  "Inquiry",
  "Inbox",
  "UnreadBadge",
].map((p) =>
  p.startsWith("react")
    ? req.resolve(p)
    : resolve("features/messaging/" + p + ".tsx"),
);
entries.forEach(add);
const css = (
  await postcss([tailwind()]).process(
    readFileSync("styles/globals.css", "utf8"),
    { from: "styles/globals.css" },
  )
).css;
const item = {
  id: randomUUID(),
  title: "Copper wire offcuts",
  seller: "MillWorks",
  category: "Metal and Scrap",
  quantity: 250,
  unit: "kg",
  currency: "INR",
  pricing_type: "fixed",
  price: 45,
  slug: "wire",
  image: null,
};
const second = randomUUID(),
  thread = randomUUID(),
  now = new Date().toISOString();
const row = {
  id: thread,
  subject: "Inquiry",
  status: "open",
  name: item.seller,
  company: randomUUID(),
  title: item.title,
  activity: now,
  unread: 1,
  preview: "Interested",
};
const history = [],
  requests = [];
const app = `
const modules={${[...bundle].map(([p, src]) => JSON.stringify(p) + ":(module,exports,require)=>{" + src + "\n}").join(",")}},cache={};
function require(key){
 if(cache[key])return cache[key].exports;
 const m=cache[key]={exports:{}};modules[key](m,m.exports,require);return m.exports
}
const [react,client,ask,inbox,badge]=${JSON.stringify(entries)};
const h=require(react).createElement,root=require(client).createRoot(document.getElementById("root"));
modules["next/link"]=m=>m.exports=({children,href,...a})=>h("a",{...a,href},children);
const linkModule=modules["next/link"];modules["next/link"]=m=>{linkModule(m);m.exports.useLinkStatus=()=>({pending:false})};
modules["next/navigation"]=m=>m.exports={usePathname:()=>location.pathname,useRouter:()=>({push:path=>{history.pushState(null,"",path);render()}})};
modules["next/image"]=m=>m.exports="img";
window.EventSource=class{static OPEN=1;readyState=1;constructor(url){window.stream=this;this.url=url}close(){this.closed=true}};
function render(){root.render(h("div",{},h("header",{style:{height:65}},h(require(badge).default)),location.pathname==="/" ? h(require(ask).default,{item:${JSON.stringify(item)},access:"ready"}):h(require(inbox).default,{thread:location.pathname.split("/")[2]})))}
const push = history.pushState.bind(history);
history.pushState = (...args) => { push(...args); render(); };
window.addEventListener("popstate",render);
render()`;
new (await import("node:vm")).Script(app);
const browser = await chromium.launch({
  channel: process.env.TEST_BROWSER || "chrome",
});
try {
  mkdirSync("test-results", { recursive: true });
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message.slice(0, 180));
  });
  let pulse;
  let first = true;
  await p.route("**/*", async (route) => {
    const request = route.request();
    if (request.url().endsWith("/api/messages/typing")) {
      pulse = request.postDataJSON();
      return route.fulfill({ status: 204 });
    }
    if (request.url().endsWith("/api/messages")) {
      const q = request.postDataJSON();
      requests.push(q);
      if (q.action === "inquiry") {
        if (first) {
          first = false;
          return route.abort();
        }
      }
      if (["reply", "inquiry"].includes(q.action))
        history.push({
          seq: history.length + 1,
          id: randomUUID(),
          body: q.body,
          sender: "mine",
          created_at: now,
          quantity: q.quantity ?? null,
          unit: item.unit,
        });
      const json =
        q.action === "inbox"
          ? [
              row,
              {
                ...row,
                id: second,
                name: "North Metals",
                preview: "Second inquiry",
              },
            ]
          : q.action === "history"
            ? {
                ...row,
                id: q.thread,
                read: 0,
                peerRead: 0,
                latest: q.thread === second ? 1 : history.length,
                messages:
                  q.thread === second
                    ? [{ ...history[0], body: "Second material" }]
                    : history.filter((m) => m.seq > (q.newer || 0)),
                mine: "mine",
                ownName: "Buyer",
                material: item,
                available: true,
              }
            : thread;
      return route.fulfill({ json });
    }
    return route.fulfill({
      contentType: "text/html",
      body:
        "<!doctype html><html><head><style>" +
        css +
        '</style></head><body><div id="root"></div></body></html>',
    });
  });
  async function open(path) {
    await p.goto("http://localhost" + path);
    await p.addScriptTag({ content: app });
  }
  await open("/");
  await p.getByRole("button", { name: "Contact Seller" }).click();
  await p.locator("[name=quantity]").fill("12");
  await p.locator("[name=body]").fill("Can you supply <script>test</script>?");
  await p.screenshot({ path: "test-results/msg-inquiry.png" });
  await p.getByText("Send Inquiry").click();
  await p.getByRole("alert").waitFor();
  await p.getByText("Send Inquiry").click();
  await p.getByText("Can you supply", { exact: false }).waitFor();
  assert.equal(requests[0].request_id, requests[1].request_id);
  assert.equal(requests[0].listing, item.id);
  assert.equal(await p.locator("article script").count(), 0);
  assert.equal(await p.locator(".new-inquiry").evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(120, 232, 175)");
  assert.equal(new URL(p.url()).pathname, "/messages/" + thread);
  await p.getByLabel("Message", { exact: true }).fill("Thank you");
  const send = p.getByLabel("Send reply");
  await p.waitForFunction(() => getComputedStyle(document.querySelector('button[aria-label="Send reply"]')).backgroundColor === "rgb(120, 232, 175)");
  await send.click();
  await p.evaluate(
    (id) =>
      window.stream.onmessage({ data: JSON.stringify({ kind: "typing", id }) }),
    thread,
  );
  await p.getByText("Typing…").waitFor();
  assert.deepEqual(pulse, { thread });
  await p.getByText("Thank you").waitFor();
  await p.evaluate(() => window.stream.onerror());
  await p.getByText(/Live updates interrupted/).waitFor();
  history.push({
    seq: 3,
    id: randomUUID(),
    body: "Yes, available Friday.",
    sender: row.company,
    created_at: now,
    quantity: null,
  });
  await p.getByText(/Live updates interrupted/).click();
  await p.evaluate((id) => {
    const fire = (e) => window.stream.onmessage({ data: JSON.stringify(e) });
    fire({ kind: "ready" });
    fire({ kind: "message", id });
    fire({ kind: "message", id });
    fire({ kind: "count", count: 2 });
  }, thread);
  await p.getByText("Yes, available Friday.").waitFor();
  await p.getByLabel("Messages, 2 unread").waitFor();
  await p.getByText("Typing…").waitFor({ state: "hidden" });
  await p.getByText("Interested").waitFor();
  assert.equal(await p.locator("article").count(), 3);
  assert.equal(
    requests.filter((q) => q.action === "history" && !q.newer).length,
    1,
  );
  await p.waitForTimeout(550);
  await p.screenshot({ path: "test-results/msg-desktop.png" });
  const reply = p.getByLabel("Message", { exact: true });
  await reply.fill("Draft for first supplier");
  const before = requests.filter((q) => q.action === "inbox").length;
  const select = async (id) => {
    await p.locator('a[href="/messages/' + id + '"]').click();
    await p.waitForFunction((id) => window.stream.url.endsWith(id), id);
    await p.evaluate(() =>
      window.stream.onmessage({ data: JSON.stringify({ kind: "ready" }) }),
    );
  };
  await select(second);
  await p.getByText("Second material", { exact: true }).waitFor();
  assert.equal(await reply.inputValue(), "");
  const initial = requests.filter((q) => q.action === "history").length;
  await select(thread);
  await p.getByText("Yes, available Friday.").waitFor();
  assert.equal(await reply.inputValue(), "Draft for first supplier");
  await p.waitForTimeout(200);
  assert.equal(requests.filter((q) => q.action === "history").length, initial);
  assert.equal(requests.filter((q) => q.action === "inbox").length, before);
  console.log(
    "PASS cached switch with draft, zero extra history or inbox requests",
  );
  await select(second);
  history.push({
    ...history[0],
    id: randomUUID(),
    seq: 4,
    body: "Updated pickup slot",
  });
  await p.evaluate(
    (id) =>
      window.stream.onmessage({
        data: JSON.stringify({
          kind: "change",
          id,
          activity: "updated",
          unread: 1,
        }),
      }),
    thread,
  );
  await select(thread);
  await p.getByText("Updated pickup slot").waitFor();
  assert.equal(requests.filter((q) => q.action === "history").at(-1).newer, 3);
  assert.equal(
    requests.filter((q) => q.action === "history" && !q.newer).length,
    2,
  );
  await p.setViewportSize({ width: 390, height: 760 });
  await p.getByLabel("Back to conversations").waitFor();
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    0,
  );
  await p.screenshot({ path: "test-results/msg-mobile.png" });
  await open("/messages");
  await p.getByText("Interested").waitFor();
  assert.equal(await p.getByLabel("Active conversation").count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "PASS inquiry retry, history, composer, reconnect, event deduplication, mobile layout",
  );
} finally {
  await browser.close();
}
