import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

export async function checkRetries({ client, query, registration }) {
  const leader = randomUUID();
  await query("insert into auth.users(id) values($1)", [leader]);
  const connect = async (id) => {
    const connection = await client();
    await connection.query("set role authenticated");
    await connection.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({sub:id,aal:"aal2"})]);
    return connection;
  };
  const first = await connect(leader), second = await connect(leader), officer = await connect(registration);
  const rpc = async (connection, action, payload = {}, revision = null) =>
    (await connection.query("select public.registration($1,$2,$3) as snapshot", [action, revision, payload])).rows[0].snapshot;
  const detail = async team => (await officer.query("select public.admin_read('detail',$1) as item", [{team}])).rows[0].item;
  const authorize = async team => {
    const {version} = await detail(team);
    await officer.query("select public.admin_decide('authorize_retry',$1)", [{team,version,confirm:true,reason:"Fixture reviewed"}]);
  };
  let {application: app} = await rpc(first, "start");
  const initial = app.team;
  const ids = new Set([initial]), codes = new Set();
  for (let number = 2; number <= 4; number++) {
    if (number === 3) {
      await query("update public.applications set state='rejected' where id=$1", [app.team]);
    } else {
      if (number === 4) await query("insert into byes_private.payments(application_id,verified_pkr,verified_reference) values($1,7500,'fixture-retry')", [app.team]);
      await rpc(first, "cancel", {team: app.team, state: app.state}, app.revision);
    }
    const payload = {team: app.team};
    if (number > 2) {
      await assert.rejects(rpc(first,"restart",payload), /Staff authorization required/);
      await authorize(app.team);
    }
    if (number === 2) {
      await query("update public.events set registration_enabled=false");
      await assert.rejects(rpc(first, "restart",payload), /Registration closed/);
      await query("update public.events set registration_enabled=true");
    }
    await first.query("begin");
    const next = await rpc(first, "restart", payload);
    const racing = rpc(second, "restart", payload);
    const lostRace = assert.rejects(racing, /Application changed/);
    await first.query("commit");
    await lostRace;
    assert.equal(next.remaining, 4-number);
    assert.equal(next.application.state,"draft");
    assert.equal(next.application.total,null);
    assert.ok(next.application.members.every(member => !member.name && !member.kind));
    assert.ok(next.application.code);
    assert.ok(!ids.has(next.application.team) && !codes.has(next.application.code));
    ids.add(next.application.team);
    codes.add(next.application.code);
    assert.equal((await detail(app.team)).historical,true);
    assert.equal((await detail(next.application.team)).historical,false);
    await assert.rejects(rpc(second,"save",payload,0), /Draft unavailable/);
    app = next.application;
  }
  await rpc(first,"cancel",{team:app.team,state:app.state},app.revision);
  await assert.rejects(rpc(first,"restart",{team:app.team}), /Attempt limit reached/);
  assert.equal((await rpc(second,"start")).application.team, app.team);
  const rows = await query("select id,reserved from public.applications where leader_id=$1", [leader]);
  assert.equal(rows.rowCount,4);
  assert.ok(rows.rows.every(row => row.reserved === 0));
  assert.equal((await query("select from byes_private.payments where application_id=$1",[app.team])).rowCount,0);
  assert.ok((await query("select from public.status_history where application_id=$1",[initial])).rowCount >= 2);
  console.log("Four-attempt cap, concurrent retries, fresh drafts, stale writes, officer authorization and retained history passed.");
}
