-- Observers share the edition's opening window but do not reserve competition seats.
create table byes_private.observers (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events,
  code text not null unique default 'OBS-' || upper(left(replace(gen_random_uuid()::text,'-',''),12)),
  full_name text not null,
  email text not null,
  phone text not null,
  fee_pkr integer not null default 2000 check (fee_pkr = 2000),
  registered_at timestamptz not null default clock_timestamp(),
  verified_reference text unique,
  verified_at timestamptz,
  token uuid unique,
  sent_at timestamptz,
  arrived_at timestamptz,
  unique (event_id,email),
  check ((verified_reference is null) = (verified_at is null)),
  check ((token is null) = (verified_at is null)),
  check (verified_at is not null or (sent_at is null and arrived_at is null))
);
alter table byes_private.observers enable row level security;
revoke all on byes_private.observers from public, anon, authenticated;
create index observers_queue on byes_private.observers(event_id,registered_at,id);

-- Guest entry is write-only. Retries neither disclose nor replace anyone's details.
create function byes_private.register_observer(full_name text, email text, phone text)
returns text language plpgsql security definer set search_path='' as $$
declare
  edition public.events;
  person text := btrim(full_name);
  address text := lower(btrim(email));
  contact text := regexp_replace(phone, '[ ().-]', '', 'g');
begin
  if coalesce(length(person),0) not between 2 and 120 or person ~ '[[:cntrl:]]'
    or person !~ '[^[:space:]]'
    or coalesce(length(address),0) not between 5 and 254
    or address !~ '^[a-z0-9.!#$%&''*+/=?^_\x60{|}~-]+@[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'
    or length(phone)>32 or coalesce(contact,'') !~ '^\+?[0-9]{7,15}$'
  then return 'invalid'; end if;

  select e.* into edition from public.events e where e.edition=2026 for share;
  if not found or not byes_private.accepting(edition) then return 'closed'; end if;
  insert into byes_private.observers(event_id,full_name,email,phone)
  values (edition.id,person,address,contact) on conflict do nothing;
  return 'received';
end $$;

-- Resolve the private function at definition time. No private schema usage for anon.
create function public.register_observer(full_name text,email text,phone text)
returns text language sql security invoker set search_path=''
begin atomic
  select byes_private.register_observer(full_name,email,phone);
end;
revoke all on function public.register_observer(text,text,text),byes_private.register_observer(text,text,text) from public,anon,authenticated;
grant execute on function public.register_observer(text,text,text),byes_private.register_observer(text,text,text) to anon,authenticated;

create function byes_private.observer_admin(operation text, params jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  organizer boolean := byes_private.staff('registration_officer');
  finance boolean := byes_private.staff('finance_officer');
  o byes_private.observers;
  result jsonb;
  search text := lower(btrim(coalesce(params->>'search','')));
  stage text := coalesce(params->>'stage','');
  ref text := upper(btrim(params->>'reference'));
begin
  if actor is null or not (organizer or finance) then
    raise exception 'Observer access denied';
  end if;

  if operation='list' then
    with matches as (
      select b.id,b.code,b.fee_pkr,b.registered_at,b.verified_at,b.sent_at,
        case when organizer then b.full_name end as full_name,
        case when organizer then b.email end as email,
        case when organizer then b.phone end as phone,
        case when finance then b.verified_reference end as reference
      from byes_private.observers b join public.events e on e.id=b.event_id
      where e.edition=2026
        and (search='' or strpos(lower(b.code),search)>0
          or (organizer and strpos(lower(concat_ws(' ',b.full_name,b.email,b.phone)),search)>0))
        and (stage='' or stage=case when b.sent_at is not null then 'sent'
          when b.verified_at is not null then 'paid' else 'pending' end)
    ), page as (
      select * from matches order by registered_at,id
      limit 20 offset 20*greatest(0,(params->>'page')::int)
    )
    select jsonb_build_object('total',(select count(*) from matches),
      'rows',coalesce((select jsonb_agg(page order by registered_at,id) from page),'[]'::jsonb))
    into result;
    return result;
  end if;

  select b.* into o from byes_private.observers b join public.events e on e.id=b.event_id
    where e.edition=2026 and b.id=(params->>'id')::uuid for update of b;
  if not found then raise exception 'Observer unavailable'; end if;

  if operation='verify' and finance and o.verified_at is null then
    if params->'checked' is distinct from 'true'::jsonb
      or (params->>'amount')::numeric is distinct from o.fee_pkr::numeric
      or coalesce(length(ref),0) not between 1 and 100 or ref ~ '[[:cntrl:]]'
      or exists(select from byes_private.payments p where upper(trim(p.verified_reference))=ref)
    then raise exception 'Check bank credit'; end if;
    update byes_private.observers set verified_at=clock_timestamp(),verified_reference=ref,
      token=gen_random_uuid() where id=o.id;
  elsif operation='pass' and organizer and o.verified_at is not null then
    result:=jsonb_build_object('observer',true,'registration',o.code,'team','Solo observer',
      'fee',o.fee_pkr,'confirmed',o.verified_at,'token','OBS-'||o.token,
      'members',jsonb_build_array(jsonb_build_object('name',o.full_name,'leader',false)));
  elsif operation='sent' and organizer and o.verified_at is not null and o.sent_at is null then
    update byes_private.observers set sent_at=clock_timestamp() where id=o.id;
  else
    raise exception 'Observer action unavailable';
  end if;
  insert into byes_private.audit(actor,action,target) values(actor,'observer.'||operation,o.id);
  return coalesce(result,'true'::jsonb);
end $$;
create function public.observer_admin(operation text,params jsonb)
returns jsonb language sql security invoker set search_path='' as $$
  select byes_private.observer_admin(operation,params)
$$;
revoke all on function public.observer_admin(text,jsonb),byes_private.observer_admin(text,jsonb) from public,anon,authenticated;
grant execute on function public.observer_admin(text,jsonb),byes_private.observer_admin(text,jsonb) to authenticated;

-- Only the check-in role may use observer codes. Return no contact or bank details.
create function byes_private.observer_admission(operation text,lookup text,member_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare o byes_private.observers;
begin
  if auth.uid() is null or operation is null or operation not in ('scan','search','attend')
    or not exists(select from public.my_staff_roles() r where r::text='check_in_officer')
  then raise exception 'Check-in permission required'; end if;
  if operation='scan' then
    select * into o from byes_private.observers where token=substr(lookup,5)::uuid for update;
  else
    select * into o from byes_private.observers where code=lookup for update;
  end if;
  if o.verified_at is null then raise exception 'Verified payment required'; end if;
  if operation='attend' then
    if o.arrived_at is not null or member_id is distinct from o.id then raise exception 'Refresh attendance'; end if;
    update byes_private.observers set arrived_at=clock_timestamp() where id=o.id returning * into o;
    insert into byes_private.audit(actor,action,target) values(auth.uid(),'observer.attend',o.id);
  end if;
  return jsonb_build_object('observer',true,'registration',o.code,'team','Solo observer','fee',o.fee_pkr,
    'members',jsonb_build_array(jsonb_build_object('id',o.id,'name',o.full_name,'leader',false,'arrived',o.arrived_at)));
end $$;
revoke all on function byes_private.observer_admission(text,text,uuid) from public,anon,authenticated;
grant execute on function byes_private.observer_admission(text,text,uuid) to authenticated;
create function public.observer_admission(operation text,lookup text,member_id uuid default null)
returns jsonb language sql security invoker set search_path='' as $$
  select byes_private.observer_admission(operation,lookup,member_id)
$$;
revoke all on function public.observer_admission(text,text,uuid) from public,anon,authenticated;
grant execute on function public.observer_admission(text,text,uuid) to authenticated;
notify pgrst,'reload schema';
