-- One communication owner per team. No change to eligibility or finance permissions.
create table byes_private.team_contact_claims (
 team uuid primary key references public.applications(id) on delete cascade,
 owner_id uuid not null references public.profiles(id) on delete cascade,
 version uuid not null default gen_random_uuid(),
 claimed_at timestamptz not null default clock_timestamp()
);
alter table byes_private.team_contact_claims enable row level security;
revoke all on byes_private.team_contact_claims from public,anon,authenticated;

create or replace function byes_private.team_contact(operation text, params jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); admin boolean:=byes_private.staff('super_admin');
 target uuid; requested uuid; a public.applications; existing byes_private.team_contact_claims;
 active_owner uuid; expected uuid; result jsonb; ids uuid[];
begin
 if actor is null or not (admin or byes_private.staff('registration_officer') or byes_private.staff('finance_officer')) then
   raise exception 'Authorized staff with MFA required'; end if;
 if operation='staff' then
   if not admin then raise exception 'Super Admin required'; end if;
   return (select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'label',u.email) order by u.email),'[]'::jsonb)
     from auth.users u where exists(select 1 from byes_private.roles r where r.user_id=u.id and r.role in ('super_admin','registration_officer','finance_officer')));
 end if;
 if operation='list' or operation='mine' then
   if operation='list' then
     if jsonb_typeof(params->'ids') is distinct from 'array' or jsonb_array_length(params->'ids')>20 then raise exception 'Invalid team list'; end if;
     select coalesce(array_agg(value::uuid),'{}'::uuid[]) into ids from jsonb_array_elements_text(params->'ids');
   end if;
   select coalesce(jsonb_agg(jsonb_build_object(
     'team',x.id,'code',x.registration_id,'name',coalesce(d.name,'Unnamed team'),'state',x.state,
     'owner',u.id,'ownerLabel',u.email,'version',case when u.id is not null then c.version end,
     'claimedAt',case when u.id is not null then c.claimed_at end,
     'canClaim',x.leader_id<>actor and x.state not in ('cancelled','rejected') and (admin or exists(select from byes_private.case_index v where v.id=x.id)),
     'phone',case when (admin or u.id=actor) and x.submitted_at is not null and x.state not in ('cancelled','rejected') then d.phone end
   ) order by x.created_at desc,x.id),'[]'::jsonb) into result
   from public.applications x join public.events e on e.id=x.event_id and e.edition=2026
   left join byes_private.registration_details d on d.team=x.id
   left join byes_private.team_contact_claims c on c.team=x.id
   left join auth.users u on u.id=c.owner_id and exists(select 1 from byes_private.roles r where r.user_id=u.id and r.role in ('super_admin','registration_officer','finance_officer'))
   where (operation='mine' and u.id=actor or operation='list' and x.id=any(ids)
     and (u.id=actor or exists(select from byes_private.case_index v where v.id=x.id)));
   return result;
 end if;
 if operation is null or operation not in ('claim','release','assign') then raise exception 'Unknown contact action'; end if;
 target:=(params->>'team')::uuid;
 select x.* into a from public.applications x join public.events e on e.id=x.event_id where x.id=target and e.edition=2026 for update of x;
 if a.id is null then raise exception 'Team unavailable'; end if;
 select * into existing from byes_private.team_contact_claims where team=a.id;
 if exists(select from byes_private.roles r where r.user_id=existing.owner_id and r.role in ('super_admin','registration_officer','finance_officer')) then active_owner:=existing.owner_id; end if;
 if not (admin or coalesce(active_owner=actor,false) or exists(select from byes_private.case_index v where v.id=a.id)) then raise exception 'Team unavailable'; end if;
 expected:=nullif(params->>'version','')::uuid;
 if expected is distinct from (case when active_owner is not null then existing.version end) then raise exception 'Assignment changed; refresh'; end if;
 if operation='release' then
   if active_owner is null or (active_owner<>actor and not admin) then raise exception 'Only the owner or Super Admin can release'; end if;
   delete from byes_private.team_contact_claims where team=a.id;
   insert into byes_private.audit(actor,action,target) values(actor,'contact.released',a.id);
   return 'true'::jsonb;
 end if;
 if a.state in ('cancelled','rejected') then raise exception 'Closed team cannot be claimed'; end if;
 if operation='claim' then
   if active_owner is not null then raise exception 'Team already claimed'; end if;
   requested:=actor;
 else
   if not admin then raise exception 'Super Admin required'; end if;
   requested:=(params->>'owner')::uuid;
   if not exists(select from byes_private.roles r where r.user_id=requested and r.role in ('super_admin','registration_officer','finance_officer')) then raise exception 'Choose authorized staff'; end if;
 end if;
 if requested=a.leader_id then raise exception 'Cannot claim your own application'; end if;
 insert into byes_private.team_contact_claims(team,owner_id) values(a.id,requested)
 on conflict(team) do update set owner_id=excluded.owner_id,version=gen_random_uuid(),claimed_at=clock_timestamp();
 insert into byes_private.audit(actor,action,target,reason) values(actor,case when operation='claim' then 'contact.claimed' else 'contact.assigned' end,a.id,requested::text);
 return 'true'::jsonb;
end $$;
revoke all on function byes_private.team_contact(text,jsonb) from public,anon,authenticated;
grant execute on function byes_private.team_contact(text,jsonb) to authenticated;
create or replace function public.team_contact(operation text,params jsonb default '{}'::jsonb)
returns jsonb language sql set search_path='' as $$ select byes_private.team_contact(operation,params) $$;
revoke all on function public.team_contact(text,jsonb) from public,anon,authenticated;
grant execute on function public.team_contact(text,jsonb) to authenticated;
notify pgrst,'reload schema';
