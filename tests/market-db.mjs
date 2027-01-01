import assert from "node:assert/strict";
export async function marketTests({ db, rows, one, as, a, b, anon, target }) {
  const search = (q = {}) => one("select market_search($1)", [q]);
  const read = (slug) => one("select market_material($1)", [slug]);
  const result = await search();
  assert.equal(result.total, 1);
  assert.equal((await read(result.items[0].slug)).company.email, "");
  assert.ok(!("address" in (await read(result.items[0].slug)).company));
  assert.equal((await read(result.items[0].slug)).latitude, 19.1);
  const { slug, image } = result.items[0];
  const org = (await read(slug)).company.id;
  assert.equal((await search({ company: org })).total, 1);
  assert.equal((await search({ company: b })).total, 0);
  assert.equal(await one("select available_material_count($1)", [org]), 1);
  await (
    await import("./map-db.mjs")
  ).checkMap({ db, one, rows, as, a, b, target, anon, slug });
  assert.match(image, /\?thumb$/);
  assert.equal((await read(slug)).photos.length, 2);
  assert.equal(await read("missing"), null);
  for (const q of [
    "Copper wire",
    "copp",
    "sorted",
    "Cu",
    result.items[0].category,
  ])
    assert.equal((await search({ q })).total, 1, q);
  for (const q of [
    {
      country: "INDIA",
      city: "mumbai",
      state: "Maharashtra",
      condition: "unused",
      unit: "kg",
      minQty: 1,
      maxQty: 2,
      category: result.categories.find(
        (x) => x.name === result.items[0].category,
      ).id,
    },
    { sort: "oldest" },
  ])
    assert.equal((await search(q)).total, 1);
  for (const q of [
    { city: "Other" },
    { q: "' OR 1=1 --" },
    { currency: "INR", minPrice: 0 },
    { minQty: 2 },
    { condition: "used" },
  ])
    assert.equal((await search(q)).total, 0);
  for (const q of [
    { minPrice: 1 },
    { sort: "priceAsc" },
    { sort: "title;delete" },
    { page: -1 },
    { status: "draft" },
  ])
    await assert.rejects(search(q));
  assert.ok(!JSON.stringify(result).includes("created_by"));
  await db.exec("reset role; begin");
  try {
    await rows(
      `insert into public.material_listings(organization_id,category_id,slug,title,description,condition,specifications,quantity,unit,price,currency,pricing_type,status,pickup_location,pickup_city,pickup_state,pickup_country,created_by,version)
 select organization_id,category_id,'test-'||n,'Zinc '||n,description,condition,specifications,n,unit,n,case when n%2=0 then 'USD' else 'INR' end,'fixed',case when n=42 then 'draft' when n=43 then 'sold' else 'available' end,pickup_location,pickup_city,pickup_state,pickup_country,created_by,1 from material_listings cross join generate_series(1,43) n where id=$1`,
      [target],
    );
    await db.exec("set role anon");
    const pages = await Promise.all(
      [1, 2, 3, 4].map((page) => search({ q: "zinc", page })),
    );
    assert.deepEqual(
      pages.map((p) => p.items.length),
      [20, 20, 1, 0],
    );
    assert.equal(
      new Set(pages.flatMap((p) => p.items.map((i) => i.slug))).size,
      41,
    );
    assert.deepEqual(pages[0], await search({ q: "zinc" }));
    assert.equal(pages[0].items[0].image, null);
    for (const n of [42, 43]) assert.equal(await read("test-" + n), null);
    assert.deepEqual(
      (
        await search({
          currency: "USD",
          minPrice: 3,
          maxPrice: 8,
          sort: "priceDesc",
        })
      ).items.map((x) => x.price),
      [8, 6, 4],
    );
    assert.equal(
      (await search({ currency: "INR", sort: "priceAsc" })).items[0].price,
      1,
    );
    for (const [sort, n] of [
      ["qtyAsc", 1],
      ["qtyDesc", 41],
    ])
      assert.equal((await search({ sort, q: "zinc" })).items[0].quantity, n);
    await db.exec("reset role");
    const plan = await rows(
      "explain (analyze,format json) select id from material_listings where status='available' and material_document(title,description,specifications) @@ to_tsquery('simple','zinc:*') order by created_at desc,id limit 20",
    );
    const info = plan[0]["QUERY PLAN"][0];
    console.log(
      "Market fixture plan",
      info.Plan["Actual Rows"],
      info["Execution Time"],
      JSON.stringify(info).match(/(Seq Scan|Index Scan|Bitmap Heap Scan)/g),
    );
    // Split the fixture between two companies and exercise both sides of the same search.
    await rows(
      `update material_listings set organization_id=(
      select organization_id from organization_members where user_id=$1
    ), created_by=$1 where title like 'Zinc %' and quantity <= 21`,
      [b],
    );
    await db.exec(
      "update material_listings set is_demo=true where title like 'Zinc %'",
    );
    await as(a);
    const dashboard = await one("select dashboard_summary()");
    const { summarySchema } = await import("../features/dashboard/schema.ts");
    summarySchema.parse(dashboard);
    assert.deepEqual(dashboard.counts, {
      total_listings: 23,
      available_listings: 21,
      draft_listings: 1,
      sold_listings: 1,
      reserved_listings: 0,
      archived_listings: 0,
    });
    assert.equal(dashboard.recent.length, 6);
    assert.ok(
      dashboard.recent.every(
        (r) => r.title === "Copper wire" || r.quantity > 21,
      ),
    );
    assert.equal((await search()).total, 21);
    assert.equal((await search({ q: "Copper wire" })).total, 0);
    assert.equal((await read(slug)).slug, slug);
    const first = await search({ q: "zinc", sort: "qtyAsc" });
    assert.deepEqual(
      first.items.map((i) => i.quantity),
      Array.from({ length: 20 }, (_, i) => i + 1),
    );
    const last = await search({ q: "zinc", sort: "qtyAsc", page: 2 });
    assert.equal(last.total, 21);
    assert.deepEqual(
      last.items.map((i) => i.quantity),
      [21],
    );
    await as(b);
    assert.equal(
      (await one("select dashboard_summary()")).counts.total_listings,
      21,
    );
    assert.equal((await search({ q: "Copper wire" })).total, 1);
    assert.equal((await search({ q: "zinc", minQty: 1, maxQty: 21 })).total, 0);
    assert.equal((await search({ q: "zinc" })).total, 20);
    await anon();
    assert.equal((await search()).total, 42);
  } finally {
    await db.exec("rollback");
    await anon();
  }
}
