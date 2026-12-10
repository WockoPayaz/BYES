import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";

export async function checkEventDay({
  query,
  connect,
  team,
  owner,
  officers,
  receipt,
  chief,
}) {
  const who = async (id, aal = "aal2") => {
    const conn = await connect();
    await conn.query("select set_config('request.jwt.claims',$1,false)", [
      JSON.stringify({ sub: id, aal }),
    ]);
    await conn.query("set role authenticated");
    return conn;
  };
  const desk = async (c, op, term = "") =>
    (await c.query("select public.event_day($1,$2) result", [op, term])).rows[0]
      .result;
  const admit = async (c, op, key, id = null) =>
    (await c.query("select public.admission($1,$2,$3) result", [op, key, id]))
      .rows[0].result;
  const registration = (
    await query("select registration_id from public.applications where id=$1", [
      team,
    ])
  ).rows[0].registration_id;
  await query(
    "insert into byes_private.registration_details(team,name) values($1,'Event desk QA') on conflict(team) do update set name=excluded.name",
    [team],
  );
  const superAdmin = await who(chief);
  await assert.rejects(
    desk(superAdmin, "attendance_csv"),
    /permission required/,
  );
  await query(
    "insert into byes_private.roles(user_id,role) values($1,'check_in_officer'),($2,'check_in_officer')",
    officers,
  );
  const [first, second] = await Promise.all(officers.map((id) => who(id)));
  await assert.rejects(
    desk(await who(officers[0], "aal1"), "cards_csv"),
    /permission required/,
  );
  await assert.rejects(
    desk(first, "search", registration),
    /verified payment required/,
  );
  await query(
    "update byes_private.payments set verified_reference='QA-ADMISSION',verified_pkr=(select total_pkr from public.applications where id=$2) where id=$1",
    [receipt, team],
  );
  const pass = await admit(await who(owner), "pass", team);
  await assert.rejects(desk(first, "scan", randomUUID()), /Invalid pass QR/);
  await assert.rejects(desk(first, "scan", "not a pass"), /Invalid pass QR/);
  await assert.rejects(
    desk(first, "search", "missing"),
    /Registration ID not found/,
  );
  const roster = await desk(first, "scan", pass.token);
  assert.deepEqual(
    await desk(second, "search", registration.toLowerCase()),
    roster,
  );
  assert.equal((await desk(first, "overview", "EVENT DESK")).teams.length, 1);
  assert.equal(
    (await desk(first, "overview", roster.members[0].name)).teams.length,
    1,
  );
  assert.equal((await desk(first, "overview", "no such name")).teams.length, 0);
  const member = roster.members[0].id;
  await assert.rejects(
    admit(second, "collect", registration, member),
    /Refresh attendance/,
  );
  // Hold the winner's transaction until PostgreSQL confirms that the other officer is waiting.
  for (const operation of ["attend", "collect"]) {
    await first.query("begin");
    let losing;
    try {
      await admit(first, operation, registration, member);
      losing = assert.rejects(
        admit(second, operation, registration, member),
        /Refresh attendance/,
      );
      let blocked = false;
      for (let i = 0; i < 100 && !blocked; i++) {
        blocked = (
          await query("select $1::int=any(pg_blocking_pids($2)) waiting", [
            first.processID,
            second.processID,
          ])
        ).rows[0].waiting;
        if (!blocked) await delay(10);
      }
      assert(blocked);
    } finally {
      await first.query("commit");
    }
    await losing;
  }
  const partial = await desk(second, "overview");
  assert.deepEqual(
    [partial.present, partial.members, partial.cards],
    [1, 3, 1],
  );
  for (const m of roster.members.slice(1))
    await admit(second, "attend", registration, m.id);
  assert.equal((await desk(first, "overview")).present, 3);
  for (const op of ["attendance_csv", "cards_csv"]) {
    const rows = await desk(first, op);
    assert.equal(rows.length, 3);
    assert.equal(
      rows.filter((r) => r[3]).length,
      op === "attendance_csv" ? 3 : 1,
    );
  }
  assert.equal(
    (
      await query(
        "select * from byes_private.audit where target=$1 and actor=$2 and action in ('admission.checked_in','admission.card_collected')",
        [member, officers[0]],
      )
    ).rowCount,
    2,
  );
  assert.equal(
    (
      await query(
        "select * from byes_private.audit where action in ('admission.attendance_csv','admission.cards_csv') and actor=$1",
        [officers[0]],
      )
    ).rowCount,
    2,
  );
  await query(
    "insert into byes_private.exceptional_refunds(payment,amount,reason,actor) values($1,1,'Fixture refund',$2)",
    [receipt, chief],
  );
  assert.equal((await desk(first, "overview")).members, 0);
  assert.deepEqual(await desk(second, "attendance_csv"), []);
  await assert.rejects(
    desk(first, "scan", pass.token),
    /verified payment required/,
  );
  console.log(
    "Event-day eligibility, searches, two-officer contention, exports and audit passed.",
  );
}
