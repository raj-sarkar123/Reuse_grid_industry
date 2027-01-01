import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";
import { readFileSync } from "node:fs";
import { randomUUID as uuid } from "node:crypto";
import assert from "node:assert/strict";
const db = new PGlite({ extensions: { postgis } });
const one = async (q, args = []) =>
  Object.values((await db.query(q, args)).rows[0])[0];
try {
  await db.exec(readFileSync("tests/fixtures/supabase.sql", "utf8"));
  await db.exec("create publication supabase_realtime");
  await db.exec(readFileSync("supabase/schema.sql", "utf8"));
  assert.equal(
    await one(
      "select count(*)::int from pg_publication_tables where pubname='supabase_realtime'",
    ),
    2,
  );
  const [buyer, seller, third, staff, missing] = Array.from({ length: 5 }, () =>
    uuid(),
  );
  const as = (user) =>
    db.exec("reset role;set test.actor='" + user + "';set role authenticated");
  const orgs = [];
  for (const id of [buyer, seller, third, staff, missing]) {
    await db.exec(
      "reset role;insert into auth.users values ('" +
        id +
        "',now(),jsonb_build_object('full_name','Demo Member'));insert into auth.sessions values ('" +
        id +
        "','" +
        id +
        "',null)",
    );
    if (orgs.length < 3) {
      await as(id);
      orgs.push(
        await one("select create_organization($1)", [
          {
            name: ["North Mill", "Reclaim Factory", "Other Mill"][orgs.length],
            industry: "Metals",
            country: "India",
            state: "MH",
            city: "Pune",
            address: "Private address",
            latitude: 18,
            longitude: 73,
          },
        ]),
      );
    }
  }
  await db.exec("reset role");
  await db.query("insert into organization_members values($1,$2,'member')", [
    orgs[0],
    staff,
  ]);
  const item = async (i) =>
    one(
      `insert into material_listings(organization_id,created_by,category_id,title,slug,description,condition,specifications,quantity,unit,currency,pricing_type,status,pickup_location,pickup_country,pickup_city,pickup_state,version)
select $1,$2,id,'Copper wire',$3,'Surplus wire','unused','{}',100,'kg','INR','contact','available',extensions.st_setsrid(extensions.st_makepoint(73,18),4326),'India','Pune','MH',1 from material_categories limit 1 returning id`,
      [orgs[1], seller, "wire-" + i],
    );
  const lot = await item(1),
    second = await item(2);
  const ask = (id = uuid(), listing = lot, body = "hello") =>
    one("select chat_send($1,$2,$3,null,'Order',12.5)", [id, body, listing]);
  const inbox = (q = "") => one("select chat_inbox($1)", [q]);
  const unread = () => one("select chat_unread()::int");
  await as(missing);
  await assert.rejects(ask(), /Company required/);
  await as(seller);
  await assert.rejects(ask(), /Ineligible/);
  await as(buyer);
  for (const body of [" ", "\t", "a".repeat(5001)])
    await assert.rejects(ask(uuid(), lot, body), /Invalid/);
  const key = uuid();
  const [thread, retry] = await Promise.all([ask(key), ask(key)]);
  assert.equal(thread, retry);
  const detail = (before = null, after = null) =>
    one("select chat_thread($1,$2,$3)", [thread, before, after]);
  const reply = (body = "reply") =>
    one("select chat_send($1,$2,null,$3)", [uuid(), body, thread]);
  const read = (seq) => one("select chat_read($1,$2)", [thread, seq]);
  assert.equal((await detail()).messages.length, 1);
  assert.equal((await detail()).messages[0].quantity, 12.5);
  assert.equal(await ask(), thread);
  assert.notEqual(await ask(uuid(), second), thread);
  assert.equal((await inbox("factory")).length, 2);
  assert.equal((await inbox("copper")).length, 2);
  assert.equal((await inbox("absent")).length, 0);
  assert.equal(await unread(), 0);
  await as(seller);
  assert.equal(await unread(), 3);
  await read(1);
  assert.equal(await unread(), 2);
  await read(2);
  await read(1);
  assert.equal(await unread(), 1);
  await reply();
  await as(third);
  assert.equal(await detail(), null);
  assert.equal((await inbox()).length, 0);
  for (const table of ["messages", "conversations", "conversation_members"])
    assert.equal(await one("select count(*)::int from " + table), 0);
  await assert.rejects(reply(), /Not found/);
  await assert.rejects(read(1), /Not found/);
  await as(staff);
  assert.equal(await unread(), 1);
  assert.equal((await detail()).peerRead, 2);
  await read(3);
  await reply();
  await as(buyer);
  assert.equal(await unread(), 0);
  assert.equal((await detail()).messages[3].sender, orgs[0]);
  for (const q of [
    "delete from messages",
    "update messages set body='spoof'",
    "insert into conversation_members default values",
    "insert into messages default values",
    "update conversations set status='open'",
  ])
    await assert.rejects(db.exec(q), /permission denied/);
  await db.exec("set role anon");
  await assert.rejects(detail(), /permission denied/);
  await db.exec("reset role");
  await db.query(
    "insert into messages(conversation_id,seq,sender_organization_id,sender_user_id,request_id,body) select $1,n,$2,$3,gen_random_uuid(),'history' from generate_series(5,54)n",
    [thread, orgs[0], buyer],
  );
  await db.query(
    "update conversations set last_seq=54,status='closed' where id=$1",
    [thread],
  );
  await as(seller);
  assert.deepEqual(
    (await detail()).messages.map((x) => x.seq),
    Array.from({ length: 40 }, (_, i) => i + 15),
  );
  assert.equal((await detail(15)).messages.length, 14);
  assert.equal((await detail(null, 51)).messages.length, 3);
  await assert.rejects(reply(), /Read only/);
  await as(buyer);
  await assert.rejects(reply(), /Slow down/);
  await db.exec(
    "reset role;update messages set created_at=created_at-interval '2 minutes'",
  );
  await as(buyer);
  assert.equal(await ask(), thread);
  await db.exec("reset role;update conversations set status='archived'");
  await as(buyer);
  await assert.rejects(ask(), /Read only/);
  await db.exec("reset role;update material_listings set status='sold'");
  await as(buyer);
  await assert.rejects(ask(), /Ineligible/);
  await db.exec("reset role");
  for (let i = 3; i <= 23; i++) {
    const extra = await item(i);
    await as(buyer);
    await ask(uuid(), extra);
    await db.exec(
      "reset role;update messages set created_at=created_at-interval '2 minutes' where subject is not null",
    );
  }
  await as(buyer);
  const page = await inbox();
  assert.equal(page.length, 21);
  const tail = await one("select chat_inbox('', $1, $2)", [
    page[19].activity,
    page[19].id,
  ]);
  assert.equal(tail.length, 3);
  assert.equal(tail[0].id, page[20].id);
  await db.exec("reset role;delete from material_listings");
  await as(buyer);
  assert.equal((await detail()).material.id, lot);
  assert.equal((await detail()).available, false);
  await assert.rejects(ask(), /Ineligible/);
  await db.exec("reset role;delete from auth.sessions");
  await as(buyer);
  assert.equal(await detail(), null);
  console.log(
    "PASS messaging transactions, pagination, RLS, membership, statuses, publication and unread state",
  );
} catch (e) {
  console.error(e.message, e.detail, e.where, e.stack?.slice(0, 490));
  process.exitCode = 1;
} finally {
  await db.close();
}
