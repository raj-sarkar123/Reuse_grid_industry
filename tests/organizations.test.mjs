import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
test("in-memory PostGIS transactions, ownership, storage and public projection", async (t) => {
  const db = new PGlite({ extensions: { postgis } });
  t.after(() => db.close());
  const rows = async (sql, args) => (await db.query(sql, args)).rows;
  const one = async (sql, args) => Object.values((await rows(sql, args))[0])[0];
  for (const f of [
    "tests/fixtures/supabase.sql",
    "supabase/schema.sql",
    "supabase/storage.sql",
  ])
    await db.exec(readFileSync(f, "utf8"));
  const [a, b, c] = [randomUUID(), randomUUID(), randomUUID()];
  for (const id of [a, b, c])
    await db.exec(
      `insert into auth.users values ('${id}',now(),'{"full_name":"Test Owner"}');insert into auth.sessions values ('${id}','${id}',null);`,
    );
  const as = (id) =>
    db.exec(`reset role;set role authenticated;set test.actor='${id}'`);
  const profile = {
    name: "Industrial Test",
    industry: "Metals",
    city: "Pune",
    state: "Maharashtra",
    country: "India",
    address: "Private address",
    latitude: 18.51234,
    longitude: 73.82345,
    email: "user@example.org",
    phone: "9876543210",
    created_by: b,
  };
  const create = (p = profile) =>
    one("select public.create_organization($1)", [p]);
  const mine = () => one("select public.my_organization()");
  await db.exec("set role anon");
  await assert.rejects(create(), /permission denied/);
  await as(a);
  await assert.rejects(
    create({ ...profile, latitude: 130 }),
    /Invalid location/,
  );
  await assert.rejects(create({ ...profile, name: "" }), /constraint/);
  assert.equal(await mine(), null);
  const id = await create();
  const company = await mine();
  assert.equal(company.id, id);
  assert.equal(company.longitude, profile.longitude);
  assert.equal(company.latitude, profile.latitude);
  assert.equal(await one("select created_by from organizations"), a);
  await assert.rejects(create(), /Already a member/);
  await assert.rejects(
    rows("update organizations set created_by=$1", [b]),
    /permission denied/,
  );
  await assert.rejects(
    rows("update organization_members set role='admin'"),
    /permission denied/,
  );
  await t.test(
    "Explore headquarters require explicit consent and round before filtering",
    async () => {
      const area = (bounds = [-180, -90, 180, 90]) =>
        rows("select * from get_map_companies($1,$2,$3,$4)", bounds);
      const preview = () => one("select map_company_preview($1)", [id]);
      await db.exec("begin");
      try {
        assert.deepEqual(await area(), []);
        await one("select update_organization($1)", [
          { ...profile, publish_contacts: true },
        ]);
        assert.equal(await preview(), null);
        await one("select update_organization($1)", [
          { ...profile, publish_headquarters: true },
        ]);
        assert.equal((await mine()).publish_headquarters, true);
        await db.exec("reset role;set role anon");
        assert.deepEqual(await area(), [
          { id, longitude: 73.8, latitude: 18.5 },
        ]);
        assert.deepEqual(await area([73.82, 18.51, 73.83, 18.52]), []);
        assert.deepEqual(await area([170, -30, -170, 30]), []);
        assert.equal((await preview()).available, 0);
        assert.ok(
          !/email|address|phone|created_by|longitude|latitude|location/.test(
            JSON.stringify(await preview()),
          ),
        );
        await as(a);
        await one("select update_organization($1)", [
          { ...profile, publish_headquarters: false },
        ]);
        assert.deepEqual(await area(), []);
        assert.equal(await preview(), null);
      } finally {
        await db.exec("rollback");
      }
      await assert.rejects(
        rows("delete from explore_headquarters"),
        /permission denied/,
      );
    },
  );
  const path = "organizations/" + id + "/logo.webp";
  const upload = (key) =>
    rows(
      "insert into storage.objects values ('material-images',$1) on conflict(bucket_id,name) do update set name=excluded.name",
      [key],
    );
  await upload(path);
  await upload(path);
  assert.equal(await one("select attach_company_logo()"), id);
  await as(b);
  assert.equal(await mine(), null);
  await assert.rejects(
    one("select update_organization($1)", [profile]),
    /Owner required/,
  );
  await assert.rejects(upload(path), /row-level security/);
  await assert.rejects(
    upload("organizations/" + id + "/x.png"),
    /row-level security/,
  );
  const second = await create();
  assert.notEqual((await mine()).slug, company.slug);
  await one("select update_organization($1)", [
    {
      ...profile,
      id,
      publish_contacts: true,
      latitude: -23.4,
      longitude: -123.4,
    },
  ]);
  assert.equal((await mine()).longitude, -123.4);
  assert.equal((await rows("select * from organizations")).length, 1);
  await db.exec("reset role;set role anon");
  await assert.rejects(
    rows("select * from organizations"),
    /permission denied/,
  );
  const view = await one("select public_company($1)", [id]);
  assert.equal(view.email, "");
  assert.equal(view.phone, "");
  assert.ok(!("address" in view));
  assert.equal(view.latitude, 18.5);
  assert.equal(view.longitude, 73.8);
  assert.equal(
    (await one("select public_company($1)", [second])).email,
    profile.email,
  );
  await db.exec(
    "reset role;alter table organization_members add constraint fail_insert check(user_id<>'" +
      c +
      "')",
  );
  await as(c);
  await assert.rejects(create(), /fail_insert/);
  await db.exec("reset role");
  assert.equal(Number(await one("select count(*) from organizations")), 2);
  await t.test(
    "Listing lifecycle, PostGIS, storage policies, conflicts and cleanup",
    async () =>
      (await import("./listing-workflow.mjs")).listingWorkflow({
        db,
        rows,
        one,
        as,
        a,
        b,
        mine,
      }),
  );
  await t.test("Dashboard history, cursor and isolation", async () =>
    (await import("./dashboard-db.mjs")).checkDashboard({
      db,
      rows,
      one,
      as,
      a,
      b,
      c,
      id,
    }),
  );
  await db.exec("reset role;delete from auth.sessions");
  await as(a);
  assert.equal(await mine(), null);
  assert.equal(await one("select dashboard_summary()"), null);
  assert.deepEqual(await rows("select * from dashboard_activity()"), []);
  await assert.rejects(create(), /Verified session required/);
});
