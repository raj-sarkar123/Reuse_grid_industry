import test from "node:test";
import assert from "node:assert/strict";
import {
  requestSchema,
  readMap,
  world,
  viewport,
} from "../features/map/query.ts";
import { points, show, syncScene } from "../features/map/layers.ts";
test("bounded map queries, shared filters and wrapped longitude", () => {
  const filters = {
    q: "Wire",
    country: "India",
    minQty: "1",
    pricing: "fixed",
    condition: "used",
  };
  const base = { ...world, filters };
  assert.ok(requestSchema.safeParse(base).success);
  assert.deepEqual(viewport(170, -20, 190, 20), {
    west: 170,
    east: -170,
    south: -20,
    north: 20,
  });
  assert.deepEqual(viewport(-260, -90, 260, 90), world);
  for (const patch of [
    { north: 91 },
    { south: 91 },
    { east: 181 },
    { north: NaN },
    { west: Infinity },
    { west: 180 },
    { cap: 501 },
    { cap: 0 },
    { filters: { page: "2" } },
    { filters: { pricing: "junk" } },
    { filters: { minQty: "-1" } },
    { filters: { q: ["x"] } },
    { focus: "../x" },
  ])
    assert.ok(!requestSchema.safeParse({ ...base, ...patch }).success);
  assert.equal(readMap(new URLSearchParams("q=test&q=foo")).invalid, true);
  assert.deepEqual(
    readMap(new URLSearchParams({ ...filters, view: "list" })).filters,
    filters,
  );
  const point = points([
    {
      slug: "a",
      longitude: 72,
      latitude: 19,
      is_demo: true,
      unit: "kg",
      quantity: 2,
    },
  ]).features[0];
  assert.deepEqual(point.geometry.coordinates, [72, 19]);
  assert.match(point.properties.label, /DEMO/);
});
test("map route rejects invalid bounds, oversized caps and cross-site requests", async () => {
  const base = process.env.TEST_ORIGIN || "http://localhost:3000";
  for (const [origin, body, status] of [
    [base, { ...world, north: 100, filters: {} }, 400],
    [base, { ...world, filters: {}, cap: 501 }, 400],
    ["https://example.org", world, 403],
  ]) {
    const r = await fetch(base + "/api/map", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    assert.equal(r.status, status);
    assert.match(r.headers.get("cache-control"), /no-store/);
  }
});

test("a selected pin owns the exact coordinate until cleared", () => {
  const layers = {};
  const map = {
    getSource: (key) => ({
      setData: (collection) => {
        layers[key] = collection.features.map((f) => f.properties.slug);
      },
    }),
  };
  const a = {
    slug: "first",
    longitude: 73.8,
    latitude: 18.6,
    quantity: 3,
    unit: "kg",
  };
  const rows = [
    a,
    { ...a, slug: "same" },
    { ...a, slug: "nearby", longitude: 73.9 },
  ];
  show(map, rows, a);
  assert.deepEqual(layers, { materials: ["nearby"], chosen: ["first"] });
  show(map, rows);
  assert.deepEqual(layers, {
    materials: ["first", "same", "nearby"],
    chosen: [],
  });
});

test("unchanged views and company selection leave material clusters intact", () => {
  const updates = [];
  const map = {
    getSource: (key) => ({ setData: () => updates.push(key) }),
    setLayoutProperty: () => {},
  };
  const scene = {
    items: [],
    companies: [],
    materialsVisible: true,
    companiesVisible: true,
  };
  syncScene(map, { ...scene }, scene);
  syncScene(map, { ...scene, companyId: "office" }, scene);
  assert.deepEqual(updates, []);
  syncScene(
    map,
    { ...scene, companies: [{ id: "office", longitude: 1, latitude: 2 }] },
    scene,
  );
  assert.deepEqual(updates, ["headquarters"]);
});
