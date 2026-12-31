import assert from "node:assert/strict";
export async function checkMap({
  db,
  one,
  rows,
  as,
  a,
  b,
  target,
  anon,
  slug,
}) {
  const world = [-180, -90, 180, 90];
  const area = (bounds = world, filters = {}, cap = 250, focus = null) =>
    one("select get_map_listings($1,$2,$3,$4,$5,$6,$7)", [
      ...bounds,
      filters,
      cap,
      focus,
    ]);
  const detail = () => one("select market_material($1)", [slug]);
  const india = [72, 19, 73, 20];
  const m = await area(india);
  assert.equal(m.total, 1);
  assert.equal(m.items[0].longitude, 72.9);
  assert.equal(m.items[0].latitude, 19.1);
  assert.equal(m.items[0].precision, "exact");
  assert.deepEqual(
    (
      await area(world, {
        q: "copper",
        pricing: "contact",
        country: "india",
        city: "Mumbai",
        category: m.categories.find((x) => x.name === m.items[0].category).id,
      })
    ).items,
    m.items,
  );
  for (const f of [
    { pricing: "fixed" },
    { q: "steel" },
    { condition: "used" },
    { minQty: 12 },
    { country: "Canada" },
  ])
    assert.equal((await area(india, f)).total, 0);
  assert.equal((await area(world, {}, 1, slug)).items[0].id, target);
  assert.equal((await area([19, 72, 20, 73])).total, 0);
  assert.ok(!JSON.stringify(m).includes("pickup_location"));
  for (const bad of [
    [1, 2, 1, 3],
    [-200, 0, 2, 49],
    [-2, 20, 5, 10],
    [0, -20, 50, 95],
    [0, 0, Infinity, 20],
    [NaN, 0, 50, 20],
  ])
    await assert.rejects(area(bad));
  await assert.rejects(area(world, {}, 501));
  for (const malformed of [
    { city: ["Mumbai"] },
    { minQty: "NaN" },
    { unit: "unknown" },
    { pricing: "bad" },
    { condition: "wrong" },
    { currency: "money" },
    { sort: "desc;--" },
  ])
    await assert.rejects(area(world, malformed));
  await assert.rejects(
    one("select discovery_rows('{}',false,null,null,null,null,20,null)"),
    /permission denied/,
  );
  await as(a);
  assert.equal((await area()).total, 0);
  assert.equal((await area(world, {}, 1, slug)).total, 0);
  await anon();
  assert.equal((await area(world, {}, 1, slug)).items[0].slug, slug);
  await as(b);
  assert.equal((await area()).total, 1);
  await db.exec("reset role;begin");
  try {
    const update = async (mode) => {
      await rows(
        "update material_listings set map_visibility=$1, pickup_location=extensions.st_setsrid(extensions.st_makepoint(72.93456,19.11234),4326)::extensions.geography where id=$2",
        [mode, target],
      );
    };
    await update("hidden");
    await anon();
    assert.equal((await area()).total, 0);
    assert.equal((await detail()).latitude, null);
    assert.equal((await detail()).longitude, null);
    await db.exec("reset role");
    await update("approximate");
    await anon();
    assert.equal((await detail()).latitude, 19.1);
    assert.equal((await area(india)).items[0].longitude, 72.9);
    assert.ok(!JSON.stringify(await detail()).includes("72.93456"));
    await as(a);
    assert.equal(
      (await one("select listing_detail($1)", [target])).longitude,
      72.93456,
    );
    await db.exec("reset role");
    await rows(
      `insert into public.material_listings(organization_id,category_id,slug,title,description,condition,specifications,quantity,unit,price,currency,pricing_type,status,pickup_location,pickup_city,pickup_state,pickup_country,created_by,version,map_visibility)
 select organization_id,category_id,'test-map-'||n,'Wire '||n,description,condition,specifications,n,unit,n,currency,'fixed',case when n=1 then 'draft' when n=2 then 'sold' when n=3 then 'archived' when n=4 then 'reserved' else 'available' end,extensions.st_setsrid(extensions.st_makepoint(case when n%2=0 then -179.5 else 179.5 end,-16.1+n*0.001),4326)::extensions.geography,'Island','East','Fiji',created_by,1,'exact' from material_listings cross join generate_series(1,55) n where id=$1`,
      [target],
    );
    await anon();
    const wrap = [170, -20, -170, -10];
    const wrapped = await area(wrap);
    assert.equal(wrapped.total, 51);
    assert.equal((await area([170, -20, 180, -10])).total, 26);
    assert.equal((await area([-180, -20, -170, -10])).total, 25);
    assert.equal((await area(wrap, {}, 5)).items.length, 5);
    assert.equal((await area(wrap, {}, 5)).truncated, true);
    assert.equal((await area(world, {}, 1, "test-map-1")).items.length, 0);
    await db.exec("reset role;set local enable_seqscan=off");
    const plan = await rows(
      "explain (analyze,format json) select id from material_listings where status='available' and public_pickup_location is not null and extensions.st_intersects(public_pickup_location::extensions.geometry,extensions.st_makeenvelope(72,19,73,20,4326))",
    );
    assert.match(JSON.stringify(plan), /listing_public_bounds/);
  } finally {
    await db.exec("rollback");
    await anon();
  }
}
