-- Feature gated. No writes to applications, payments, check-in or roles.
create table byes_private.tm_officers(user_id uuid primary key references auth.users(id) on delete cascade);
create table byes_private.tm_market(
 singleton boolean primary key default true check(singleton), state jsonb, serial bigint not null default 0);
insert into byes_private.tm_market default values;
create table byes_private.tm_log(
 seq bigint generated always as identity primary key, session_id uuid not null,
 operator_id uuid not null, action text not null, at_time timestamptz not null default clock_timestamp(), record jsonb not null);
alter table byes_private.tm_officers enable row level security;
alter table byes_private.tm_market enable row level security;
alter table byes_private.tm_log enable row level security;
revoke all on byes_private.tm_officers,byes_private.tm_market,byes_private.tm_log from public, anon, authenticated;
create view byes_private.tm_roster with(security_invoker=true) as
 select distinct a.leader_id, a.registration_id::text as id, r.team as name
 from public.applications a join public.events e on e.id=a.event_id and e.edition=2026
 join byes_private.event_day_roster r on r.registration_id=a.registration_id
 where a.state='confirmed';
revoke all on byes_private.tm_roster from public, anon, authenticated;

create function byes_private.tm_who(staff boolean) returns jsonb language plpgsql
security definer set search_path='' as $$
declare actor text;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 if staff then
  if auth.jwt()->>'aal'='aal2' and
   (exists(select from public.my_staff_roles() r where r::text='super_admin')
    or exists(select from byes_private.tm_officers where user_id=auth.uid())) then actor:='host'; end if;
 else
  select id into actor from byes_private.tm_roster where leader_id=auth.uid();
 end if;
 return jsonb_build_object('actor',actor,'uid',auth.uid());
end $$;
create function public.tm_identity(staff boolean) returns jsonb language sql security invoker set search_path='' as
$$ select byes_private.tm_who(staff) $$;
revoke all on function public.tm_identity(boolean),byes_private.tm_who(boolean) from public,anon,authenticated;
grant execute on function public.tm_identity(boolean),byes_private.tm_who(boolean) to authenticated;

-- Only the verified edge handler can call the storage RPC. The log retains past sessions.
create function byes_private.tm_store(op text,body jsonb) returns jsonb language plpgsql
security definer set search_path='' as $$
declare
 g byes_private.tm_market; t jsonb; new_state jsonb; receipt jsonb;
 idx integer; uid uuid:=(body->>'operator')::uuid; actor text:=body->>'actor'; ms bigint;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' or uid is null or actor is null then raise exception 'Server only'; end if;
 if actor<>'host' and not exists(select from byes_private.tm_roster r where r.id=actor and r.leader_id=uid)
 then raise exception 'Inactive team'; end if;
 if op='roster' and actor='host' then
  return coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'name',r.name) order by r.id) from byes_private.tm_roster r),'[]'::jsonb);
 end if;
 if op='read' then
  select * into strict g from byes_private.tm_market;
  -- A team read omits other teams’ ledgers, audit data and pending orders even in transit to the worker.
  if actor<>'host' and g.state is not null then
   g.state:=jsonb_set(g.state-'audit','{teams}',(select jsonb_agg(case when j->>'id'=actor then j else j-'order'-'ledger' end order by n) from jsonb_array_elements(g.state->'teams') with ordinality a(j,n)));
  end if;
  return jsonb_build_object('state',g.state,'serial',g.serial,'now',floor(extract(epoch from clock_timestamp())*1000)::bigint);
 end if;
 select * into strict g from byes_private.tm_market for update;
 ms:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
 if (g.state->>'id') is distinct from (body->>'session') or (g.state->>'version') is distinct from (body->>'version')
 then raise exception 'Stale session'; end if;
 if op='order' and actor<>'host' then
  select j,(n-1)::integer into strict t,idx from jsonb_array_elements(g.state->'teams') with ordinality a(j,n) where j->>'id'=actor;
  if g.state->>'phase'<>'open' or ms>=(g.state->>'deadline')::bigint
   or coalesce(t#>>'{order,ref}','') is distinct from (body->>'previous') then raise exception 'Closed or stale order'; end if;
  receipt:=body->'order';
  new_state:=jsonb_set(g.state,array['teams',idx::text,'order'],receipt);
  new_state:=jsonb_set(new_state,'{audit}',(g.state->'audit')||jsonb_build_array(receipt||jsonb_build_object('action','Order','team',actor,'round',g.state->'round','turn',g.state->'turn')));
 elsif op='commit' and actor='host' and g.serial=(body->>'serial')::bigint then
  new_state:=body->'state'; receipt:=new_state;
 else raise exception 'Refresh first'; end if;
 update byes_private.tm_market set state=new_state,serial=g.serial+1 where singleton;
 insert into byes_private.tm_log(session_id,operator_id,action,record)
 values((new_state->>'id')::uuid,uid,op,receipt);
 return jsonb_build_object('ok',true);
end $$;
create function public.tm_storage(op text,body jsonb) returns jsonb language sql security invoker set search_path='' as
$$ select byes_private.tm_store(op,body) $$;
revoke all on function byes_private.tm_store(text,jsonb),public.tm_storage(text,jsonb) from public,anon,authenticated;
grant usage on schema byes_private to service_role;
grant execute on function byes_private.tm_store(text,jsonb),public.tm_storage(text,jsonb) to service_role;
