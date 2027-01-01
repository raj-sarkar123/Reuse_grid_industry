import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, cpSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import sharp from "sharp";

test("Module 08 SQL and distribution regenerate byte-for-byte", (t) => {
  const root = mkdtempSync(join(tmpdir(), "reusegrid-seed-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync("scripts", join(root, "scripts"), { recursive: true });
  for (const dir of ["supabase", "docs"]) mkdirSync(join(root, dir));
  execFileSync(process.execPath, ["scripts/generate-demo.mjs"], { cwd: root });
  for (const name of [
    "supabase/seed.sql",
    "supabase/cleanup-demo.sql",
    "supabase/demo-headquarters.sql",
    "docs/global-distribution.md",
  ]) {
    assert.ok(readFileSync(join(root, name)).equals(readFileSync(name)), name);
  }
  const rows = readFileSync("scripts/markets.txt", "utf8")
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((row) => row.split("|"));
  assert.equal(new Set(rows.map((r) => r[0])).size, 40);
  assert.equal(new Set(rows.map((r) => r[3])).size, 40);
  assert.equal(rows.filter((r) => Number(r[2]) >= 50).length, 10);
  assert.equal(rows.filter((r) => Number(r[2]) <= 10).length, 9);
  assert.equal(
    rows.some((r) => r[0] === "NOR"),
    false,
  );
  assert.notDeepEqual(rows[0][6], rows[1][6]);
  assert.equal(
    rows.reduce((sum, row) => sum + Number(row[2]), 0),
    1882,
  );
});

test("each catalog material has a decodable, bounded WebP", async () => {
  const products = readFileSync("scripts/materials.txt", "utf8")
    .trim()
    .split(/\r?\n/)
    .slice(1);
  assert.equal(products.length, 16);
  for (const [i] of products.entries()) {
    const img = sharp("public/demo/v1/" + (i + 1) + ".webp");
    const { width, height, format } = await img.metadata();
    assert.equal(format, "webp");
    assert.ok(width >= 280 && width <= 1024 && width === height);
    await img.raw().toBuffer();
  }
});
