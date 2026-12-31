import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
export async function listingWorkflow({ db, rows, one, as, a, b, mine }) {
  await as(a);
  const org = await mine(),
    target = randomUUID();
  const p = {
    category_id: await one("select id from material_categories limit 1"),
    title: "Copper wire",
    description: "Dry sorted copper",
    condition: "unused",
    specifications: { composition: "Cu" },
    quantity: 1.2,
    unit: "kg",
    price: null,
    pricing_type: "contact",
    currency: "INR",
    status: "draft",
    pickup_city: "Mumbai",
    pickup_state: "Maharashtra",
    pickup_country: "India",
    confirmed: true,
    latitude: 19.1,
    longitude: 72.9,
  };
  const prepare = (v, count = 0, data = p) =>
    one("select prepare_listing($1,$2,$3,$4)", [target, v, data, count]);
  const finish = (v, token, ids, data = p) =>
    one("select finish_listing($1,$2,$3,$4,$5)", [target, v, data, token, ids]);
  const change = (v, s) =>
    rows("select manage_listing($1,$2,$3)", [target, v, s]);
  const read = () => one("select listing_detail($1)", [target]);
  const store = (key) =>
    rows("insert into storage.objects values ('material-images',$1)", [key]);
  const visible = () =>
    rows("select name from storage.objects where name like 'listings/%'");
  const cleanup = (batch = null, id = null) =>
    rows("select listing_cleanup($1,$2)", [batch, id]);
  const anon = () =>
    db.exec("reset role; set role anon;set test.actor='" + randomUUID() + "'");
  for (const patch of [
    { title: null },
    { quantity: 0 },
    { price: -1, pricing_type: "fixed" },
    { category_id: randomUUID() },
    { confirmed: false },
    { latitude: 92 },
    { longitude: null },
  ])
    await assert.rejects(prepare(0, 0, { ...p, ...patch }));
  const summary = () => one("select dashboard_summary()");
  const bad = await prepare(0, 2);
  assert.equal((await summary()).counts.total_listings, 0);
  await assert.rejects(prepare(0), /duplicate/);
  await store(bad.files[0].path);
  await assert.rejects(
    finish(
      0,
      bad.batch,
      bad.files.map((f) => f.id),
    ),
    /Missing photo/,
  );
  assert.equal(await read(), null);
  assert.equal((await cleanup(bad.batch, target)).length, 1);
  await rows("delete from storage.objects where name=$1", [bad.files[0].path]);
  assert.deepEqual(await cleanup(), []);
  const draft = await prepare(0);
  await finish(0, draft.batch, []);
  await assert.rejects(change(1, "available"), /Photos required/);
  const { files, batch } = await prepare(1, 2);
  await as(b);
  await assert.rejects(store(files[0].path), /row-level/);
  assert.equal(await read(), null);
  await assert.rejects(prepare(1), /changed/);
  await assert.rejects(change(1, "delete"), /changed/);
  await assert.rejects(finish(1, batch, []), /changed/);
  await as(a);
  for (const file of files) await store(file.path);
  const ids = files.map((f) => f.id);
  await finish(1, batch, ids);
  await assert.rejects(change(1, "available"), /changed/);
  await anon();
  assert.deepEqual(await visible(), []);
  await as(a);
  await finish(2, (await prepare(2)).batch, ids.slice().reverse(), {
    ...p,
    map_visibility: "exact",
    status: "available",
  });
  assert.equal((await mine()).longitude, org.longitude);
  await anon();
  assert.equal((await visible()).length, 2);
  assert.equal(
    (await rows("select * from company_materials($1)", [org.id]))[0].photo,
    ids[1],
  );
  await (
    await import("./market-db.mjs")
  ).marketTests({ db, rows, one, as, a, b, anon, target });
  const detail = await read();
  assert.deepEqual(detail.photos, ids.slice().reverse());
  assert.equal(detail.longitude, p.longitude);
  assert.equal(detail.latitude, p.latitude);
  assert.ok(!("created_by" in detail));
  await as(b);
  assert.deepEqual(await rows("select * from material_listings"), []);
  await rows("delete from storage.objects where name=$1", [files[0].path]);
  assert.equal((await visible()).length, 2);
  await as(a);
  await finish(3, (await prepare(3)).batch, [ids[1]], {
    ...p,
    map_visibility: "exact",
    status: "available",
  });
  const {
    recent: [current],
  } = await summary();
  assert.equal(current.photo, ids[1]);
  assert.equal(current.mapped, true);
  assert.equal((await cleanup()).length, 1);
  let version = 4;
  for (const status of ["reserved", "sold", "archived"]) {
    await change(version++, status);
    assert.equal((await read()).status, status);
    const { counts } = await summary();
    assert.equal(counts[status + "_listings"], 1);
    assert.equal(counts.available_listings, 0);
    assert.equal(counts.total_listings, 1);
    await anon();
    assert.equal(await read(), null);
    assert.deepEqual(await visible(), []);
    await as(a);
  }
  await change(version, "delete");
  assert.equal(await read(), null);
  assert.equal((await cleanup()).length, 2);
  await rows("delete from storage.objects where name like 'listings/%'");
  assert.deepEqual(await cleanup(), []);
}
