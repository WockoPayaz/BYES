import { execFileSync } from "node:child_process";
import { checkRetries } from "./reregistration-test.mjs";
import {checkEventDay} from "./event-day-db.mjs";
import {PDFDocument} from "pdf-lib";
import {backup,restore} from "./recovery.mjs";
import {randomBytes} from "node:crypto";
import { checkDataAPI } from "./test-data-api.mjs";
import EmbeddedPostgres from "embedded-postgres";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import assert from "node:assert/strict";
import { createServer } from "node:net";

async function availablePort() {
  const socket = createServer();
  await new Promise((resolve) => socket.listen(0, "127.0.0.1", resolve));
  const port = socket.address().port;
  await new Promise((resolve) => socket.close(resolve));
  return port;
}
const port = await availablePort();
const password = randomUUID();
const db = new EmbeddedPostgres({
  databaseDir: await mkdtemp(join(tmpdir(), "byes-synthetic-")),
  port,
  password,
  user: "postgres",
  persistent: false,
  postgresFlags: ["-c", "listen_addresses=127.0.0.1"],
  onLog: () => {},
  onError: () => {},
});
const clients = [];
async function client() {
  const c = db.getPgClient();
  await c.connect();
  clients.push(c);
  return c;
}
const ids = Array.from({ length: 5 }, () => randomUUID());
const [leaderA, leaderB, registration, finance, superAdmin] = ids;
const claims = (id, aal = "aal2") => JSON.stringify({ sub: id, aal });
try {
  await db.initialise();
  await db.start();
  const c = await client();
  const query = (sql, args) => c.query(sql, args);
  // Disposable Supabase platform contracts; no remote URLs or account credentials are accepted.
  await query(`create role anon; create role authenticated; create role service_role; create schema auth; create schema storage;
 create schema extensions;
 create extension pgcrypto with schema extensions;
 -- Local Vault stand-in. Only disposable test keys are used in this cluster.
 create schema vault;
 create table vault.decrypted_secrets(name text primary key, decrypted_secret text not null);
 create function vault.create_secret(text,text,text) returns uuid language sql as $$
   insert into vault.decrypted_secrets values ($2,$1) returning gen_random_uuid()
 $$;
 create table auth.users(id uuid primary key, email text default 'leader@example.invalid', email_confirmed_at timestamptz default now());
 create function auth.jwt() returns jsonb language sql stable as $$select nullif(current_setting('request.jwt.claims',true),'')::jsonb$$;
 create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
 grant usage on schema auth,storage to anon,authenticated;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);
 alter table storage.objects enable row level security;
 grant select,insert,update,delete on storage.objects to authenticated,anon;
 create policy permissive_fixture on storage.objects for all using(true) with check(true);`);
  for (const f of (await readdir("supabase/migrations")).sort())
    await query(await readFile("supabase/migrations/" + f, "utf8"));
  await query(await readFile("supabase/seed.sql", "utf8"));
  const pending = (await query("insert into byes_private.proof_queue(member,revision,due) values(gen_random_uuid(),0,now()) returning object_id")).rows[0].object_id;
  const finishing = await client();
  await finishing.query("begin");
  await finishing.query("select object_id from byes_private.proof_queue where object_id=$1 for update",[pending]);
  assert.deepEqual((await query("select public.proof_operation('garbage') as batch")).rows[0].batch,[]);
  await finishing.query("rollback");
  assert.deepEqual((await query("select public.proof_operation('garbage') as batch")).rows[0].batch,[pending]);
  assert.equal((await query("select member from byes_private.proof_queue where object_id=$1",[pending])).rows[0].member,null);
  await query("select public.proof_operation('collected',object_key=>$1)",[pending]);
  await query(await readFile("scripts/academics-transaction.sql", "utf8"));
  await query(await readFile("scripts/observer-transaction.sql", "utf8"));
  console.log("Observer intake, duplicates, role separation, payment, pass and check-in passed.");
  await query(await readFile("scripts/registration-transaction.sql", "utf8"));
  await query(await readFile("scripts/admin-transaction.sql", "utf8"));
  await query(await readFile("scripts/finance-transaction.sql", "utf8"));
  await query(await readFile("scripts/communications-transaction.sql","utf8"));
  console.log("Notifications, publication permissions, outbox leases, retry and duplicate prevention passed.");
  console.log("Payment gating, amount and duplicate checks, finance decisions, idempotence, refunds, reporting and capacity passed.");
  console.log("Admin roles, assurance, review rounds, stale writes, cancellation, promotion, notifications, payment gating, export and audit checks passed.");
  console.log("Registration RPC, persistent drafts, evidence association, optimistic revisions and idempotent submission passed.");
  for (const id of ids) await query("insert into auth.users values($1)", [id]);
  await query("select byes_private.bootstrap_super_admin($1)", [superAdmin]);
  await assert.rejects(
    query("select byes_private.bootstrap_super_admin($1)", [leaderA]),
    /Already bootstrapped/,
  );
  await query(
    "insert into byes_private.roles values($1,'registration_officer'),($2,'finance_officer')",
    [registration, finance],
  );
  const event = (await query("select * from public.events")).rows[0];
  assert.equal(event.registration_enabled, false);
  const teams = [],
    docs = [];
  for (const leader of [leaderA, leaderB]) {
    const team = (
      await query(
        "insert into public.applications(event_id,leader_id) values($1,$2) returning id",
        [event.id, leader],
      )
    ).rows[0].id;
    teams.push(team);
    if (teams.length === 1) {
      await query("begin");
      try {
        await query("insert into public.participants(application_id,position,full_name) values ($1,1,'Named fixture'),($1,2,null),($1,3,null)",[team]);
        const {registeredSeats,plannedSeats,confirmedSeats}=(await query("select public.registration_info() as info")).rows[0].info;
        assert.deepEqual([registeredSeats,plannedSeats,confirmedSeats],[1,3,0]);
      } finally { await query("rollback"); }
    }
    for (let i = 0; i < 3; i++) {
      const p = (
        await query(
          "insert into public.participants(application_id,full_name,birth_date,is_leader) values($1,'Fixture',current_date-interval '18 years',$2) returning id",
          [team, i === 0],
        )
      ).rows[0].id;
      docs.push(
        (
          await query(
            "insert into byes_private.eligibility_documents(participant_id,kind,validated_at) values($1,'passport',now()) returning id",
            [p],
          )
        ).rows[0].id,
      );
    }
  }
  await query(
    "insert into storage.objects(bucket_id,name) values('byes-age-proofs','synthetic'),('byes-payment-receipts','synthetic'),('byes-study-pdfs',gen_random_uuid()::text||'.pdf')",
  );
  const archive = join(tmpdir(), "byes-recovery-"+randomUUID());
  const archiveKey = randomBytes(32);
  const document = await PDFDocument.create();
  document.addPage();
  const pdfBytes = Buffer.from(await document.save());
  const storage = {from: bucket=>({download: async name=>({data:new Blob([bucket==="byes-study-pdfs"?pdfBytes:bucket+":"+name])})})};
  await backup(c,storage,archive,archiveKey);
  execFileSync(process.execPath, ["scripts/recovery.mjs", "verify", archive], {
    env: { ...process.env, BYES_BACKUP_KEY: archiveKey.toString("base64") },
  });
  await assert.rejects(restore(c,archive,randomBytes(32),()=>{}));
  const nextArchive = archive+"-next";
  const nextKey = randomBytes(32);
  await backup(c,null,nextArchive,nextKey,{dir:archive,key:archiveKey});
  const recovered=[];
  await restore(c,nextArchive,nextKey,({bucket_id,name},bytes)=>{
    if(bucket_id==="byes-study-pdfs")assert(bytes.equals(pdfBytes));
    else assert.equal(bytes.toString(),bucket_id+":"+name);
    recovered.push(bucket_id);
  });
  assert.deepEqual(recovered.sort(),["byes-age-proofs","byes-payment-receipts","byes-study-pdfs"]);
  assert.equal((await query("select * from byes_recovery.public_participants")).rowCount,6);
  assert.equal((await query("select * from byes_recovery.public_applications")).rowCount,2);
  assert.equal((await query("select * from byes_recovery.byes_private_roles")).rowCount,3);
  console.log("Encrypted restore passed for applications, participants, roles and all three synthetic private buckets. Incorrect key rejected.");
  for (const [i, id] of ids.entries()) {
    await query("select set_config('request.jwt.claims',$1,false)", [
      claims(id),
    ]);
    await query("set role authenticated");
    assert.equal((await query("select public.has_staff_assignment() as staff")).rows[0].staff, i >= 2);
    assert.equal((await query("select * from public.my_staff_roles()")).rowCount, i >= 2 ? 1 : 0);
    assert.equal(
      (await query("select * from public.applications")).rowCount,
      i < 2 ? 1 : i === 4 ? 2 : 0,
    );
    assert.equal(
      (await query("select * from public.participants")).rowCount,
      i < 2 ? 3 : i === 4 ? 6 : 0,
    );
    if (i < 2)
      assert.equal(
        (
          await query("select * from public.applications where id=$1", [
            teams[1 - i],
          ])
        ).rowCount,
        0,
      );
    for (const sql of [
      "update public.applications set unit_pkr=0",
      "update public.applications set state='confirmed'",
      "insert into byes_private.roles(user_id,role) values(auth.uid(),'super_admin')",
      "select * from byes_private.event_settings",
      "select * from byes_private.audit",
      "select byes_private.submit(gen_random_uuid())",
    ])
      await assert.rejects(query(sql), (e) => e.code === "42501");
    assert.equal((await query("select * from storage.objects")).rowCount, 0);
    await assert.rejects(
      query(
        "insert into storage.objects(bucket_id,name) values('byes-age-proofs','fake')",
      ),
      (e) => e.code === "42501",
    );
    assert.equal(
      (
        await query(
          "select public.team_payment_instructions($1) as instruction",
          [teams[0]],
        )
      ).rows[0].instruction,
      null,
    );
    await query("reset role");
  }
  if (process.env.BYES_POSTGREST)
    await checkDataAPI({
      binary: process.env.BYES_POSTGREST,
      dbPort: port,
      httpPort: await availablePort(),
      password,
      ids,
      teams,
      query,edgePort:await availablePort(),
    });
  // The optional browser flow used a disposable leader and an open edition.
  if(process.env.BYES_DENO && process.env.BYES_POSTGREST) {
    await query("update public.applications set state='cancelled',reserved=0 where leader_id<>all($1::uuid[])",[ids]);
    await query("update public.events set registration_enabled=false");
  }
  await query("set role anon");
  await assert.rejects(
    query("select * from public.participants"),
    (e) => e.code === "42501",
  );
  assert.equal((await query("select * from public.events")).rowCount, 1);
  await query("reset role");
  await query("select set_config('request.jwt.claims',$1,false)", [
    claims(leaderA),
  ]);
  await assert.rejects(
    query("select byes_private.submit($1)", [teams[0]]),
    /Registration closed/,
  );
  await query(
    "update public.events set capacity=3,registration_enabled=true,early_until=now()+interval '1 day',closes_at=now()+interval '2 days',min_team=4,max_team=5",
  );
  await assert.rejects(
    query("select byes_private.submit($1)", [teams[0]]),
    /Incomplete/,
  );
  await query("update public.events set min_team=3");
  const bounds =
    await query(`select byes_private.age_allowed('2006-12-16','2026-12-15',19) as last_day,
 byes_private.age_allowed('2006-12-15','2026-12-15',19) as birthday,
 byes_private.price_at('2026-12-15 23:59:59.999999+05','2026-12-16 00:00+05',2500,3000) as early,
 byes_private.price_at('2026-12-16 00:00+05','2026-12-16 00:00+05',2500,3000) as regular`);
  assert.deepEqual(bounds.rows[0], {
    last_day: true,
    birthday: false,
    early: 2500,
    regular: 3000,
  });
  const submissions = await Promise.allSettled(
    teams.map(async (team, i) => {
      const conn = await client();
      await conn.query("select set_config('request.jwt.claims',$1,false)", [
        claims(ids[i]),
      ]);
      await conn.query("select byes_private.submit($1)", [team]);
    }),
  );
  assert.equal(submissions.filter((s) => s.status === "fulfilled").length, 1);
  assert.match(
    submissions.find((s) => s.status === "rejected").reason.message,
    /Capacity reached/,
  );
  const win = submissions.findIndex((s) => s.status === "fulfilled"),
    team = teams[win],
    owner = ids[win];
  const actor = (id) =>
    query("select set_config('request.jwt.claims',$1,false)", [claims(id)]);
  const move = (state) =>
    query("select byes_private.transition($1,$2)", [team, state]);
  await actor(owner);
  await assert.rejects(move("awaiting_payment"), /denied/);
  const file = (bucket, id) =>
    query("select byes_private.authorize_file($1,$2)", [bucket, id]);
  await actor(registration);
  await move("under_review");
  await file("byes-age-proofs", docs[win * 3]);
  await move("awaiting_payment");
  await query(
    "update byes_private.event_settings set payment_instructions='Fixture instructions'",
  );
  await actor(ids[1 - win]);
  await query("set role authenticated");
  assert.equal(
    (await query("select public.team_payment_instructions($1) as x", [team]))
      .rows[0].x,
    null,
  );
  await actor(owner);
  assert.equal(
    (await query("select public.team_payment_instructions($1) as x", [team]))
      .rows[0].x,
    "Fixture instructions",
  );
  await query("reset role");
  const receipt = (
    await query(
      "insert into byes_private.payments(application_id,validated_at) values($1,now()) returning id",
      [team],
    )
  ).rows[0].id;
  await move("payment_submitted");

  await actor(registration);
  await file("byes-age-proofs", docs[win * 3]);
  await assert.rejects(file("byes-payment-receipts", receipt), /denied/);
  await actor(finance);
  await file("byes-payment-receipts", receipt);
  await file("byes-age-proofs", docs[win * 3]);
  await move("confirmed");
  await checkEventDay({query,connect:client,team,owner,officers:[registration,finance],receipt,chief:superAdmin});
  await assert.rejects(
    query(
      "update public.participants set full_name='Changed' where application_id=$1",
      [team],
    ),
    /locked/,
  );
  const waiting = teams[1 - win];
  await query("update byes_private.event_settings set waitlist_enabled=true");
  await actor(ids[1 - win]);
  assert.equal(
    (await query("select byes_private.submit($1) as state", [waiting])).rows[0]
      .state,
    "waitlisted",
  );
  await actor(registration);
  assert.equal(
    (
      await query("select byes_private.promote_next($1) as promoted", [
        event.id,
      ])
    ).rows[0].promoted,
    null,
  );
  await query(
    "update public.events set capacity=6,early_pkr=2700,regular_pkr=3300",
  );
  assert.equal(
    (
      await query("select byes_private.promote_next($1) as promoted", [
        event.id,
      ])
    ).rows[0].promoted,
    waiting,
  );
  const locked = (
    await query(
      "select unit_pkr,reserved from public.applications where id=$1",
      [waiting],
    )
  ).rows[0];
  assert.deepEqual(locked, { unit_pkr: 2500, reserved: 3 });
  await actor(ids[1 - win]);
  await query("select byes_private.transition($1,'cancelled')", [waiting]);
  assert.equal(
    (
      await query("select reserved from public.applications where id=$1", [
        waiting,
      ])
    ).rows[0].reserved,
    0,
  );
  const doc = docs[win * 3];
  const object = (
    await query("select byes_private.purge_identity($1,false) as name", [doc])
  ).rows[0].name;
  await actor(registration);
  await assert.rejects(file("byes-age-proofs", doc), /denied/);
  await query(
    "insert into storage.objects(bucket_id,name) values('byes-age-proofs',$1)",
    [object],
  );
  await assert.rejects(
    query("select byes_private.purge_identity($1,true)", [doc]),
    /outstanding/,
  );
  await query("delete from storage.objects where name=$1", [object]);
  await query("select byes_private.purge_identity($1,true)", [doc]);
  assert.equal(
    (
      await query(
        "select object_id from byes_private.eligibility_documents where id=$1",
        [doc],
      )
    ).rows[0].object_id,
    null,
  );
  await query("select set_config('request.jwt.claims',$1,false)", [
    claims(superAdmin, "aal1"),
  ]);
  assert.equal(
    (await query("select * from public.my_staff_roles()")).rowCount,
    0,
  );
  console.log(
    "PostgreSQL migration, six-identity permissions, document isolation, transition, pricing and concurrent reservation checks passed.",
  );
  await checkRetries({ client, query, registration });
} finally {
  await Promise.all(clients.map((c) => c.end()));
  await db.stop();
}
