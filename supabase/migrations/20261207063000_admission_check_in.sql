-- Explicit assignment only. No implicit access for other staff or super admins.
alter type public.staff_role add value 'check_in_officer';

create table byes_private.admission_passes(
 team uuid primary key references public.applications,
 token uuid not null unique default gen_random_uuid()
);
create table byes_private.arrivals(
 member uuid primary key references public.participants,
 arrived_at timestamptz not null default clock_timestamp(),
 arrived_by uuid not null references auth.users,
 collected_at timestamptz,
 collected_by uuid references auth.users,
 check ((collected_at is null) = (collected_by is null))
);
alter table byes_private.admission_passes enable row level security;
alter table byes_private.arrivals enable row level security;
revoke all on byes_private.admission_passes,byes_private.arrivals from public,anon,authenticated;

create function byes_private.admission(operation text, lookup text, member_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid := auth.uid();
 a public.applications;
 pass_token uuid;
 roster jsonb;
 result jsonb;
begin
 if actor is null or operation is null or coalesce(length(lookup),0) not between 1 and 100
 then raise exception 'Admission unavailable'; end if;
 if operation='pass' then
   select * into a from public.applications where id=lookup::uuid and leader_id=actor for update;
 else
   if operation not in ('scan','search','attend','collect') or
      not exists(select from public.my_staff_roles() r where r::text='check_in_officer')
   then raise exception 'Check-in permission required'; end if;
   if operation='scan' then
     select x.* into a from public.applications x join byes_private.admission_passes t on t.team=x.id
      where t.token=lookup::uuid for update of x;
   else
     select * into a from public.applications where registration_id=upper(trim(lookup)) for update;
   end if;
 end if;
 if a.id is null or a.state is distinct from 'confirmed' or not exists(
   select from byes_private.payments p join byes_private.reviews r on r.payment_id=p.id
   where p.application_id=a.id and r.outcome='confirmed' and p.verified_reference is not null
     and p.verified_pkr=a.total_pkr and not exists(select from byes_private.exceptional_refunds f where f.payment=p.id)
 ) then raise exception 'Confirmed registration and verified payment required'; end if;
 select jsonb_build_object('registration',a.registration_id,'team',d.name,'fee',a.total_pkr,
   'confirmed',(select max(created_at) from public.status_history where application_id=a.id and current_state='confirmed'))
 into result from byes_private.registration_details d join public.events e on e.id=a.event_id
 where d.team=a.id and e.edition=2026;
 if result is null or result->>'confirmed' is null then raise exception 'Admission unavailable'; end if;

 if operation in ('attend','collect') then
   if not exists(select from public.participants where id=member_id and application_id=a.id)
     then raise exception 'Participant unavailable'; end if;
   if operation='attend' then
     insert into byes_private.arrivals(member,arrived_by) values(member_id,actor)
       on conflict (member) do nothing;
   else
     update byes_private.arrivals set collected_at=clock_timestamp(), collected_by=actor
       where member=member_id and collected_at is null;
   end if;
   if not found then raise exception 'Refresh attendance'; end if;
   insert into byes_private.audit(actor,action,target) values(actor,case operation when 'attend' then 'admission.checked_in' else 'admission.card_collected' end,member_id);
 end if;

 select jsonb_agg(jsonb_build_object('name',p.full_name,'leader',p.is_leader) ||
   case when operation='pass' then '{}'::jsonb else jsonb_build_object(
     'id',p.id,'arrived',c.arrived_at,'collected',c.collected_at) end order by p.position)
 into roster from public.participants p left join byes_private.arrivals c on c.member=p.id
 where p.application_id=a.id;
 if coalesce(jsonb_array_length(roster),0)<>a.team_count then raise exception 'Roster incomplete'; end if;
 if operation='pass' then
   insert into byes_private.admission_passes(team) values(a.id) on conflict(team) do nothing;
   select token into pass_token from byes_private.admission_passes where team=a.id;
   result:=result||jsonb_build_object('token',pass_token);
 end if;
 return result||jsonb_build_object('members',roster);
end $$;
create function public.admission(operation text,lookup text,member_id uuid default null)
returns jsonb language sql security invoker set search_path='' as $$
 select byes_private.admission(operation,lookup,member_id)
$$;
revoke all on function public.admission(text,text,uuid),byes_private.admission(text,text,uuid) from public,anon,authenticated;
grant execute on function public.admission(text,text,uuid),byes_private.admission(text,text,uuid) to authenticated;
notify pgrst,'reload schema';
