import EmbeddedPostgres from "embedded-postgres";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { createServer } from "node:net";

const socket = createServer();
await new Promise(resolve=>socket.listen(0,"127.0.0.1",resolve));
const port=socket.address().port;
await new Promise(resolve=>socket.close(resolve));
const password=randomUUID();
const db=new EmbeddedPostgres({databaseDir:await mkdtemp(join(tmpdir(),"byes-synthetic-")),port,password,user:"postgres",persistent:false,
 postgresFlags:["-c","listen_addresses=127.0.0.1"],onLog:()=>{},onError:()=>{}});
const clients=[];
async function client(){
 const c=db.getPgClient(); await c.connect(); clients.push(c);return c;
}
const ids=Array.from({length:5},()=>randomUUID());
const [leaderA,leaderB,registration,finance,superAdmin]=ids;
const claims=(id,aal="aal2")=>JSON.stringify({sub:id,aal});
try {
 await db.initialise(); await db.start();
 const c=await client();
 const query=(sql,args)=>c.query(sql,args);
 // Disposable Supabase platform contracts; no remote URLs or account credentials are accepted.
 await query(`create role anon; create role authenticated; create schema auth; create schema storage;
 create table auth.users(id uuid primary key);
 create function auth.jwt() returns jsonb language sql stable as $$select nullif(current_setting('request.jwt.claims',true),'')::jsonb$$;
 create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
 grant usage on schema auth,storage to anon,authenticated;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);
 alter table storage.objects enable row level security;
 grant select,insert,update,delete on storage.objects to authenticated,anon;
 create policy permissive_fixture on storage.objects for all using(true) with check(true);`);
 for(const f of (await readdir("supabase/migrations")).sort()) await query(await readFile("supabase/migrations/"+f,"utf8"));
 await query(await readFile("supabase/seed.sql","utf8"));
 if(process.argv.includes("--types")){
   const output=execFileSync(process.execPath,["node_modules/@supabase/postgres-meta/dist/server/server.js"],{
     env:{...process.env,PG_META_GENERATE_TYPES:"typescript",PG_META_GENERATE_TYPES_INCLUDED_SCHEMAS:"public",PG_META_DB_PASSWORD:password,PG_META_DB_PORT:String(port)},encoding:"utf8"});
   assert(output.includes("export type Database"));await writeFile("src/auth/database.types.ts",output);
 }
 for(const id of ids)await query("insert into auth.users values($1)",[id]);
 await query("select byes_private.bootstrap_super_admin($1)",[superAdmin]);
 await assert.rejects(query("select byes_private.bootstrap_super_admin($1)",[leaderA]),/Already bootstrapped/);
 await query("insert into byes_private.roles values($1,'registration_officer'),($2,'finance_officer')",[registration,finance]);
 const event=(await query("select * from public.events")).rows[0];
 assert.equal(event.registration_enabled,false);
 const teams=[],docs=[];
 for(const leader of [leaderA,leaderB]){
   const team=(await query("insert into public.applications(event_id,leader_id) values($1,$2) returning id",[event.id,leader])).rows[0].id;
   teams.push(team);
   for(let i=0;i<3;i++){
    const p=(await query("insert into public.participants(application_id,full_name,birth_date,is_leader) values($1,'Fixture',current_date-interval '18 years',$2) returning id",[team,i===0])).rows[0].id;
    docs.push((await query("insert into byes_private.eligibility_documents(participant_id,kind,validated_at) values($1,'passport',now()) returning id",[p])).rows[0].id);
   }
 }
 await query("insert into storage.objects(bucket_id,name) values('byes-age-proofs','synthetic'),('byes-payment-receipts','synthetic')");
 for(const [i,id] of ids.entries()){
   await query("select set_config('request.jwt.claims',$1,false)",[claims(id)]);
   await query("set role authenticated");
   assert.equal((await query("select * from public.applications")).rowCount,i<2?1:2);
   assert.equal((await query("select * from public.participants")).rowCount,i<2?3:i===3?0:6);
   if(i<2)assert.equal((await query("select * from public.applications where id=$1",[teams[1-i]])).rowCount,0);
   for(const sql of ["update public.applications set unit_pkr=0","update public.applications set state='confirmed'","insert into byes_private.roles(user_id,role) values(auth.uid(),'super_admin')","select * from byes_private.event_settings","select * from byes_private.audit","select byes_private.submit(gen_random_uuid())"])
     await assert.rejects(query(sql),e=>e.code==="42501");
   assert.equal((await query("select * from storage.objects")).rowCount,0);
   await assert.rejects(query("insert into storage.objects(bucket_id,name) values('byes-age-proofs','fake')"),e=>e.code==="42501");
   assert.equal((await query("select public.team_payment_instructions($1) as instruction",[teams[0]])).rows[0].instruction,null);
   await query("reset role");
 }
 await query("set role anon");
 await assert.rejects(query("select * from public.participants"),e=>e.code==="42501");
 assert.equal((await query("select * from public.events")).rowCount,1);
 await query("reset role");
 await query("select set_config('request.jwt.claims',$1,false)",[claims(leaderA)]);
 await assert.rejects(query("select byes_private.submit($1)",[teams[0]]),/Registration closed/);
 await query("update public.events set capacity=3,registration_enabled=true,early_until=now()+interval '1 day',closes_at=now()+interval '2 days',min_team=4,max_team=5");
 await assert.rejects(query("select byes_private.submit($1)",[teams[0]]),/Incomplete/);
 await query("update public.events set min_team=3");
 const bounds=await query(`select byes_private.age_allowed('2006-12-16','2026-12-15',19) as last_day,
 byes_private.age_allowed('2006-12-15','2026-12-15',19) as birthday,
 byes_private.price_at('2026-12-15 23:59:59.999999+05','2026-12-16 00:00+05',2500,3000) as early,
 byes_private.price_at('2026-12-16 00:00+05','2026-12-16 00:00+05',2500,3000) as regular`);
 assert.deepEqual(bounds.rows[0],{last_day:true,birthday:false,early:2500,regular:3000});
 const submissions=await Promise.allSettled(teams.map(async(team,i)=>{
   const conn=await client();await conn.query("select set_config('request.jwt.claims',$1,false)",[claims(ids[i])]);
   await conn.query("select byes_private.submit($1)",[team]);
 }));
 assert.equal(submissions.filter(s=>s.status==="fulfilled").length,1);
 assert.match(submissions.find(s=>s.status==="rejected").reason.message,/Capacity reached/);
 const win=submissions.findIndex(s=>s.status==="fulfilled"),team=teams[win], owner=ids[win];
 const actor=id=>query("select set_config('request.jwt.claims',$1,false)",[claims(id)]);
 const move=state=>query("select byes_private.transition($1,$2)",[team,state]);
 await actor(owner);await assert.rejects(move("awaiting_payment"),/denied/);
 await actor(registration);await move("under_review");await move("awaiting_payment");
 await query("update byes_private.event_settings set payment_instructions='Fixture instructions'");
 await actor(ids[1-win]);assert.equal((await query("select public.team_payment_instructions($1) as x",[team])).rows[0].x,null);
 await actor(owner);assert.equal((await query("select public.team_payment_instructions($1) as x",[team])).rows[0].x,"Fixture instructions");
 const receipt=(await query("insert into byes_private.payments(application_id,validated_at) values($1,now()) returning id",[team])).rows[0].id;
 await move("payment_submitted");
 const file=(bucket,id)=>query("select byes_private.authorize_file($1,$2)",[bucket,id]);
 await actor(registration);await file("byes-age-proofs",docs[win*3]);await assert.rejects(file("byes-payment-receipts",receipt),/denied/);
 await actor(finance);await file("byes-payment-receipts",receipt);await assert.rejects(file("byes-age-proofs",docs[win*3]),/denied/);
 await move("confirmed");
 await assert.rejects(query("update public.participants set full_name='Changed' where application_id=$1",[team]),/locked/);
 await query("select set_config('request.jwt.claims',$1,false)",[claims(superAdmin,"aal1")]);
 assert.equal((await query("select * from public.my_staff_roles()")).rowCount,0);
 console.log("PostgreSQL migration, six-identity permissions, document isolation, transition, pricing and concurrent reservation checks passed.");
} finally {await Promise.all(clients.map(c=>c.end()));await db.stop()}
