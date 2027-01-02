import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { chromium } from "playwright";

const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' });
try {
  const page = await browser.newPage();
  const code = ts.transpileModule(readFileSync("lib/upload-budget.ts","utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS }
  }).outputText;
  await page.addScriptTag({ content: "var exports = {};" + code });
  const result = await page.evaluate(async () => {
    const fit = exports.fitUploads;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 640;
    const ctx = canvas.getContext("2d");
    const pixels = ctx.createImageData(640,640);
    for (let i = 0; i < pixels.data.length; i++)
      pixels.data[i] = i % 4 === 3 ? 255 : Math.random()*255;
    ctx.putImageData(pixels,0,0);
    const png = new File([await new Promise(r => canvas.toBlob(r))],"photo.png",{type:"image/png"});
    const batch = Array(8).fill(png);
    const fitted = await fit(batch);
    for (const blob of fitted) (await createImageBitmap(blob)).close();
    const rejected = await fit([new File([new Uint8Array(5300000)],"bad.png",{type:"image/png"})])
      .then(() => false, () => true);
    return [rejected, (await fit([])).length, (await fit([png]))[0] === png,
      png.size*8 > 4000000, fitted.length, fitted.reduce((n,b)=>n+b.size,0)<=4000000];
  });
  assert.deepEqual(result, [true,0,true,true,8,true]);
  console.log("PASS upload budget, passthrough, oversize rejection and decoding");
} finally { await browser.close(); }
