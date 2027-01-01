// Standalone, local-only PostGIS benchmark and lifecycle checks.
import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
const db = new PGlite({ extensions: { postgis } });
const run = (p) => db.exec(readFileSync(p, "utf8"));
const first = async (sql, args = []) =>
  Object.values((await db.query(sql, args)).rows[0])[0];
const count = async (sql) => Number(await first("select count(*) " + sql));
try {
  for (const p of [
    "tests/fixtures/supabase.sql",
    "supabase/schema.sql",
    "supabase/storage.sql",
  ])
    await run(p);
  const a = randomUUID();
  await db.exec(
    `insert into auth.users values ('${a}',now(),'{"full_name":"Owner"}');insert into auth.sessions values ('${a}','${a}',null);set test.actor='${a}';set role authenticated;`,
  );
  const org = await first("select create_organization($1)", [
    {
      name: "Test Foundry",
      industry: "Metal",
      city: "Pune",
      state: "Maharashtra",
      country: "India",
      address: "Private address",
      latitude: 18.51,
      longitude: 73.8,
    },
  ]);
  const before = await first("select my_organization()");
  await db.exec(`reset role;
insert into material_listings(organization_id,created_by,category_id,title,slug,description,condition,specifications,quantity,unit,currency,pricing_type,pickup_location,pickup_country,pickup_city,pickup_state,version)
select '${org}','${a}',id,'Real control','real-control','Control draft','unused','{}',4,'kg','INR','contact',extensions.st_setsrid(extensions.st_makepoint(73.8,18.5),4326),'India','Pune','Maharashtra',1 from material_categories limit 1;`);
  const control = await first(
    "select to_jsonb(l) from material_listings l where slug='real-control'",
  );
  for (let n = 1; n <= 2; n++) {
    await run("supabase/seed.sql");
    assert.equal(await count("from organizations where is_demo"), 40);
    assert.equal(await count("from material_listings where is_demo"), 1882);
    assert.equal(await count("from listing_images"), 1882);
    assert.equal(await count("from organization_activity"), 1883);
    console.log("pass seed", n);
  }
  assert.equal(
    await count(
      "from material_listings l join organizations o on o.id=l.organization_id join listing_images i on i.listing_id=l.id where o.is_demo and l.is_demo and l.created_by is null and o.created_by is null and l.quantity>0 and l.pickup_location<>o.location and extensions.st_srid(l.public_pickup_location::extensions.geometry)=4326 and i.position=0",
    ),
    1882,
  );
  assert.equal(
    await first(
      "select count(distinct title)::int from material_listings where is_demo",
    ),
    1882,
  );
  assert.equal(
    await first(
      "select count(distinct pickup_country)::int from material_listings",
    ),
    40,
  );
  assert.equal(
    await first(
      "select count(distinct category_id)::int from material_listings",
    ),
    10,
  );
  assert.equal(
    await first("select count(distinct path)::int from listing_images"),
    16,
  );
  assert.equal(
    await count(
      "from material_listings where status<>'available' and market_material(slug) is not null",
    ),
    0,
  );
  await run("supabase/demo-headquarters.sql");
  assert.equal(await count("from explore_headquarters"), 40);
  const id = await first(
    "select id from material_listings where status='available' limit 1",
  );
  await db.exec(
    "create temp table sample as select * from material_listings where is_demo;set role anon",
  );
  assert.equal((await first("select market_search()")).total, 1530);
  assert.equal(
    (await first("select listing_detail($1)", [id])).company.is_demo,
    true,
  );
  assert.equal(
    await first("select listing_file_access('demo/v1/1.webp','read')"),
    true,
  );
  await db.exec("set role authenticated");
  assert.deepEqual(await first("select my_organization()"), before);
  assert.equal(
    (await first("select dashboard_summary()")).counts.total_listings,
    1,
  );
  assert.equal(await count("from dashboard_activity()"), 1);
  await assert.rejects(first("select manage_listing($1,1,'sold')", [id]));
  await assert.rejects(db.exec("update organizations set name='spoof'"));
  await assert.rejects(
    db.exec(
      "insert into storage.objects values ('material-images','demo/v1/1.webp')",
    ),
  );
  await db.exec("reset role");
  for (let i = 0; i < 2; i++) await run("supabase/cleanup-demo.sql");
  assert.equal(await count("from material_listings"), 1);
  assert.equal(await count("from organizations"), 1);
  assert.equal(await count("from explore_headquarters"), 0);
  assert.equal(await count("from auth.users"), 1);
  assert.equal(await count("from organization_activity"), 1);
  assert.deepEqual(await first("select my_organization()"), before);
  assert.deepEqual(
    await first(
      "select to_jsonb(l) from material_listings l where slug='real-control'",
    ),
    control,
  );
  await db.exec("delete from material_listings where slug='real-control'");
  console.log("pass RLS and cleanup");
  let last = 0;
  for (const size of [100, 500, 1000, 2000, 5000]) {
    await db.exec(`reset role;
insert into material_listings(organization_id,created_by,category_id,title,slug,description,condition,specifications,quantity,unit,price,currency,pricing_type,status,pickup_location,pickup_country,pickup_state,pickup_city,map_visibility,version)
select '${org}','${a}',category_id,title,'fixture-'||n,description,condition,specifications,quantity,unit,price,currency,pricing_type,'available',pickup_location,pickup_country,pickup_state,pickup_city,map_visibility,1
from (select *,row_number() over(order by id) rn from sample) s join generate_series(${last + 1},${size}) n on s.rn=1+((n*541)%1882);
analyze material_listings;set role anon;set test.actor='${randomUUID()}';`);
    last = size;
    const timing = [];
    for (const [sql, check] of [
      [
        "market_search('{\"page\":2}')",
        (r) => r.total === size && r.items.length === 20,
      ],
      ['market_search(\'{"q":"steel"}\')', (r) => r.total > 0],
      [
        'market_search(\'{"country":"India"}\')',
        (r) => r.total > 0 && r.items.every((x) => x.country === "India"),
      ],
      [
        "get_map_listings(-180,-90,180,90,'{}',250)",
        (r) =>
          r.items.length === Math.min(250, size) && r.truncated === size > 250,
      ],
      [
        "get_map_listings(67,8,90,33,'{}',250)",
        (r) => r.items.length > 0 && r.items.length <= 250,
      ],
      [
        "dashboard_summary()",
        (r) => r.counts.total_listings === size && r.recent.length === 6,
      ],
      [
        "(select json_agg(a) from dashboard_activity() a)",
        (r) => r.length === 6,
      ],
    ]) {
      if (sql === "dashboard_summary()")
        await db.exec(`set role authenticated;set test.actor='${a}'`);
      const t = performance.now();
      const r = await first("select " + sql);
      assert.ok(check(r), sql + " " + size);
      timing.push((performance.now() - t).toFixed(1));
    }
    console.log(size, timing.join(" "));
  }
} catch (e) {
  console.error(e.message, e.detail, e.position, e.stack?.slice(0, 400));
  process.exitCode = 1;
} finally {
  await db.close();
}
