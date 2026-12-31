import assert from "node:assert/strict";
import { activitySchema, summarySchema } from "../features/dashboard/schema.ts";
export async function checkDashboard({ db, rows, one, as, a, b, c, id }) {
  await as(a);
  const summary = () => one("select dashboard_summary()");
  // JSON transport retains PostgreSQL microseconds, as in PostgREST.
  const activity = () =>
    one("select coalesce(json_agg(a),'[]') from dashboard_activity() a");
  const empty = summarySchema.parse(await summary());
  assert.deepEqual(empty.recent, []);
  assert.ok(Object.values(empty.counts).every((n) => n === 0));
  const events = await rows(
    "select * from organization_activity order by created_at desc,id desc",
  );
  assert.deepEqual(
    events.filter((r) => r.entity_type === "listing").map((r) => r.event_type),
    [
      "listing_deleted",
      "listing_archived",
      "listing_sold",
      "listing_reserved",
      "listing_updated",
      "listing_status_changed",
      "listing_updated",
      "listing_created",
    ],
  );
  assert.ok(events.some((r) => r.event_type === "organization_updated"));
  assert.ok(events.every((r) => r.actor_id === a && r.organization_id === id));
  assert.deepEqual(events[1].metadata, {
    title: "Copper wire",
    from_status: "sold",
    to_status: "archived",
  });
  assert.ok(
    !/address|token|email|phone|password|latitude|longitude|pickup|path/i.test(
      JSON.stringify(events.map((r) => r.metadata)),
    ),
  );
  const first = activitySchema.parse(await activity());
  assert.equal(first.length, 6);
  assert.equal(first[0].actor_name, "Test Owner");
  const next = await rows("select * from dashboard_activity($1,$2)", [
    first[4].created_at,
    first[4].id,
  ]);
  assert.deepEqual(
    [...first.slice(0, 5), ...next].map((r) => r.id),
    events.map((r) => r.id),
  );
  for (const sql of [
    "insert into organization_activity default values",
    "delete from organization_activity",
    "update organization_activity set metadata='{}'",
    "select record_company_activity()",
  ])
    await assert.rejects(rows(sql), /permission denied/);
  await as(b);
  assert.deepEqual(
    await rows("select * from organization_activity where organization_id=$1", [
      id,
    ]),
    [],
  );
  assert.ok((await activity()).every((r) => !r.metadata.title));
  await assert.rejects(
    rows("select dashboard_summary($1)", [id]),
    /does not exist/,
  );
  await as(c);
  assert.equal(await summary(), null);
  assert.deepEqual(await activity(), []);
  await db.exec("reset role;set role anon");
  await assert.rejects(summary(), /permission denied/);
  await assert.rejects(activity(), /permission denied/);
}
