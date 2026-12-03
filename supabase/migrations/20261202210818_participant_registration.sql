-- Incomplete drafts have real, stable member IDs. Only the registration RPC
-- can edit them. Submission checks every field before invoking the seat ledger.
alter table public.participants alter column full_name drop not null, alter column birth_date drop not null,
  add column position smallint, add column enrollment text, add column grade text, add column contact text;
with numbered as (
  select id, row_number() over(partition by application_id order by is_leader desc, created_at,id) as n from public.participants
) update public.participants p set position=n.n from numbered n where p.id=n.id;
create unique index participants_slot on public.participants(application_id,position);

create table byes_private.registration_details(
  team uuid primary key references public.applications, name text not null default '',
  phone text not null default '', revision integer not null default 0, authority_at timestamptz
);
insert into byes_private.registration_details(team) select id from public.applications;
-- Each pending upload already has a garbage-collection record before Storage
-- receives bytes. Successful association consumes that record atomically.
create table byes_private.proof_queue(
  object_id uuid primary key default gen_random_uuid(), member uuid, revision integer,
  due timestamptz not null default clock_timestamp()+interval '1 hour'
);
create index proof_queue_due on byes_private.proof_queue(due);
alter table byes_private.registration_details enable row level security;
alter table byes_private.proof_queue enable row level security;
revoke all on byes_private.registration_details,byes_private.proof_queue from public,anon,authenticated;

create function byes_private.accepting(e public.events) returns boolean
language sql stable set search_path='' as $$
 select e.registration_enabled and (e.opens_at is null or now()>=e.opens_at) and now()<e.closes_at
$$;

create function byes_private.detach_proof(person uuid) returns void language plpgsql set search_path='' as $$
begin
  insert into byes_private.proof_queue(object_id,due)
    select object_id,clock_timestamp() from byes_private.eligibility_documents
    where participant_id=person and object_id is not null;
  delete from byes_private.eligibility_documents where participant_id=person;
end $$;

create function byes_private.registration(action text, expected integer, payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  owner_id uuid:=auth.uid(); email_address text; e public.events; a public.applications;
  d byes_private.registration_details; members jsonb; item jsonb; roster jsonb; timeline jsonb;
  n integer; idx integer; person uuid; entry public.participants;
begin
  select u.email into email_address from auth.users u where u.id=owner_id and u.email_confirmed_at is not null;
  if email_address is null then raise exception 'Verified account required'; end if;
  select * into strict e from public.events where edition=2026;
  if action='start' then
    if not byes_private.accepting(e) then raise exception 'Registration closed'; end if;
    insert into public.applications(event_id,leader_id) values(e.id,owner_id) on conflict do nothing;
  elsif action not in ('read','save','submit') or action is null then raise exception 'Unknown operation';
  end if;
  select * into a from public.applications where event_id=e.id and leader_id=owner_id for update;
  if action='start' then
    insert into byes_private.registration_details(team) values(a.id) on conflict do nothing;
    if found then
      insert into public.participants(application_id,position,is_leader)
        select a.id,i,i=1 from generate_series(1,e.min_team) i;
    end if;
  end if;
  select * into d from byes_private.registration_details where team=a.id;
  if action in ('save','submit') then
    if a.id is null then raise exception 'Draft unavailable'; end if;
    if action='submit' and a.submitted_at is not null and a.state<>'changes_required' then
      null; -- A lost response can be replayed, including after closure.
    else
      if a.state not in ('draft','changes_required') then raise exception 'Application locked'; end if;
      if not byes_private.accepting(e) then raise exception 'Registration closed'; end if;
      if d.revision is distinct from expected then raise exception 'Draft changed'; end if;
      if action='save' then
        members:=payload->'members';
        if jsonb_typeof(members) is distinct from 'array' or octet_length(payload::text)>16000 then raise exception 'Invalid draft'; end if;
        n:=jsonb_array_length(members);
        if n not between e.min_team and e.max_team or (a.team_count is not null and n<>a.team_count) then raise exception 'Invalid team size'; end if;
        if length(coalesce(payload->>'name',''))>120 or length(coalesce(payload->>'phone',''))>40 then raise exception 'Invalid team details'; end if;
        for idx in 1..n loop
          item:=members->(idx-1);
          if jsonb_typeof(item) is distinct from 'object' or length(item->>'name')>160 or length(item->>'institution')>160
            or length(item->>'grade')>80 or length(item->>'contact')>40
            or coalesce(item->>'enrollment','') not in ('','enrolled','private','not_enrolled') then raise exception 'Invalid member details'; end if;
          insert into public.participants(application_id,position,is_leader,full_name,birth_date,institution,enrollment,grade,contact)
            values(a.id,idx,idx=1,nullif(trim(item->>'name'),''),nullif(item->>'dob','')::date,nullif(trim(item->>'institution'),''),
              nullif(item->>'enrollment',''),nullif(trim(item->>'grade'),''),nullif(trim(item->>'contact'),''))
          on conflict(application_id,position) do update set full_name=excluded.full_name,birth_date=excluded.birth_date,
            institution=excluded.institution,enrollment=excluded.enrollment,grade=excluded.grade,contact=excluded.contact;
        end loop;
        for person in select id from public.participants where application_id=a.id and position>n loop
          perform byes_private.detach_proof(person);
          delete from public.participants where id=person;
        end loop;
        update byes_private.registration_details set name=trim(coalesce(payload->>'name','')),
          phone=trim(coalesce(payload->>'phone','')),revision=revision+1 where team=a.id;
      else
        if payload->'authority' is distinct from 'true'::jsonb then raise exception 'Authority required'; end if;
        if d.name='' or d.phone !~ '^[+0-9() .-]{7,40}$' or length(regexp_replace(d.phone,'[^0-9]','','g')) not between 7 and 15 then raise exception 'Team details incomplete'; end if;
        for entry in select * from public.participants where application_id=a.id loop
          if entry.full_name is null or entry.birth_date is null or not isfinite(entry.birth_date) or entry.enrollment is null
            or (entry.enrollment<>'not_enrolled' and entry.grade is null)
            or (not entry.is_leader and (entry.contact is null or entry.contact !~ '^[+0-9() .-]{7,40}$' or length(regexp_replace(entry.contact,'[^0-9]','','g')) not between 7 and 15))
          then raise exception 'Member details incomplete'; end if;
        end loop;
        perform byes_private.submit(a.id);
        update byes_private.registration_details set authority_at=clock_timestamp(),revision=revision+1 where team=a.id;
      end if;
    end if;
  end if;
  if a.id is not null then
    select * into a from public.applications where id=a.id;
    select * into strict d from byes_private.registration_details where team=a.id;
    select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',coalesce(p.full_name,''),'dob',coalesce(to_char(p.birth_date,'YYYY-MM-DD'),''),
      'institution',coalesce(p.institution,''),'enrollment',coalesce(p.enrollment,''),'grade',coalesce(p.grade,''),
      'contact',coalesce(p.contact,''),'kind',(select doc.kind from byes_private.eligibility_documents doc where doc.participant_id=p.id
       and doc.validated_at is not null and doc.object_id is not null and doc.purge_requested_at is null limit 1)) order by p.position),'[]'::jsonb)
      into roster from public.participants p where p.application_id=a.id;
    select jsonb_agg(jsonb_build_object('state',current_state,'at',created_at) order by created_at,id) into timeline
      from public.status_history where application_id=a.id;
  end if;
  return jsonb_build_object('email',email_address,'open',byes_private.accepting(e),'min',e.min_team,'max',e.max_team,
    'unit',coalesce(a.unit_pkr,byes_private.price_at(clock_timestamp(),e.early_until,e.early_pkr,e.regular_pkr)),
    'application',case when a.id is not null then jsonb_build_object('team',a.id,'code',a.registration_id,'state',a.state,
    'submitted',a.submitted_at,'total',a.total_pkr,'revision',d.revision,'name',d.name,'phone',d.phone,'members',roster,'timeline',timeline) end);
exception when invalid_datetime_format or datetime_field_overflow then raise exception 'Invalid birth date';
end $$;
create function public.registration(action text, expected integer default null, payload jsonb default '{}') returns jsonb
language sql security invoker set search_path='' as $$ select byes_private.registration(action,expected,payload) $$;
revoke all on function byes_private.accepting(public.events),byes_private.detach_proof(uuid),
  byes_private.registration(text,integer,jsonb),public.registration(text,integer,jsonb) from public,anon,authenticated;
grant execute on function byes_private.registration(text,integer,jsonb),public.registration(text,integer,jsonb) to authenticated;

-- Only the document worker calls this RPC. It supplies the owner ID obtained
-- from Auth.getUser(bearer), never an ID supplied by the browser.
create function byes_private.proof_operation(operation text, owner_id uuid, person uuid,
  expected integer, object_key uuid, doc_kind text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.applications; d byes_private.registration_details; e public.events; key uuid; doc uuid;
begin
  if operation='garbage' then
    return (select coalesce(jsonb_agg(object_id),'[]'::jsonb) from
      (select object_id from byes_private.proof_queue where due<=clock_timestamp() order by due limit 20) q);
  elsif operation='collected' then
    delete from byes_private.proof_queue where object_id=object_key and due<=clock_timestamp()
      and not exists(select from storage.objects where bucket_id='byes-age-proofs' and name=object_key::text);
    return 'true';
  end if;
  select t.* into a from public.applications t join public.participants p on p.application_id=t.id
    where p.id=person and t.leader_id=owner_id for update of t;
  if a.id is null or not exists(select from public.participants where id=person and application_id=a.id)
    then raise exception 'Document unavailable'; end if;
  if operation='preview' then
    select id,object_id into doc,key from byes_private.eligibility_documents where participant_id=person
      and validated_at is not null and purge_requested_at is null and object_id is not null limit 1;
    if key is null then raise exception 'Document unavailable'; end if;
    insert into byes_private.audit(actor,action,target) values(owner_id,'file.authorized',doc);
    return to_jsonb(key);
  end if;
  select * into strict e from public.events where id=a.event_id;
  select * into strict d from byes_private.registration_details where team=a.id;
  if a.state not in ('draft','changes_required') or not byes_private.accepting(e) then raise exception 'Application locked'; end if;
  if expected is distinct from d.revision then raise exception 'Draft changed'; end if;
  if operation='check' then return 'true'; end if;
  if operation='prepare' then
    if (select count(*) from byes_private.proof_queue where member=person and due>now())>=8
      then raise exception 'Uploads pending'; end if;
    insert into byes_private.proof_queue(member,revision) values(person,d.revision) returning object_id into key;
    return to_jsonb(key);
  elsif operation='finish' then
    delete from byes_private.proof_queue where object_id=object_key and member=person and revision=expected and due>clock_timestamp();
    if not found or not exists(select from storage.objects where bucket_id='byes-age-proofs' and name=object_key::text)
      then raise exception 'Upload incomplete'; end if;
    perform byes_private.detach_proof(person);
    insert into byes_private.eligibility_documents(participant_id,kind,object_id,validated_at)
      values(person,doc_kind,object_key,clock_timestamp());
  elsif operation='remove' then
    perform byes_private.detach_proof(person);
  else raise exception 'Unknown operation';
  end if;
  update byes_private.registration_details set revision=revision+1 where team=a.id;
  return to_jsonb(d.revision+1);
end $$;
create function public.proof_operation(operation text, owner_id uuid default null, person uuid default null,
  expected integer default null, object_key uuid default null, doc_kind text default null) returns jsonb
language sql security invoker set search_path='' as $$
  select byes_private.proof_operation(operation,owner_id,person,expected,object_key,doc_kind)
$$;
revoke all on function public.proof_operation(text,uuid,uuid,integer,uuid,text),
  byes_private.proof_operation(text,uuid,uuid,integer,uuid,text) from public,anon,authenticated;
grant usage on schema byes_private to service_role;
grant execute on function public.proof_operation(text,uuid,uuid,integer,uuid,text),
  byes_private.proof_operation(text,uuid,uuid,integer,uuid,text) to service_role;
