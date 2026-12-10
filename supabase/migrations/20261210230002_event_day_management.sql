-- Read model for the current admission desk. All browser access is through the role-gated RPC.
create view byes_private.event_day_roster with (security_invoker=true) as
select a.registration_id, d.name as team, p.full_name as participant, p.position,
       r.arrived_at, r.collected_at
from public.applications a
join public.events e on e.id=a.event_id and e.edition=2026
join byes_private.registration_details d on d.team=a.id
join public.participants p on p.application_id=a.id
left join byes_private.arrivals r on r.member=p.id
where a.state='confirmed'
  and a.team_count=(select count(*) from public.participants m where m.application_id=a.id)
  and exists(select from public.status_history h where h.application_id=a.id and h.current_state='confirmed')
  and exists(select from byes_private.payments pay join byes_private.reviews review on review.payment_id=pay.id
    where pay.application_id=a.id and review.outcome='confirmed' and pay.verified_reference is not null
      and pay.verified_pkr=a.total_pkr and not exists(select from byes_private.exceptional_refunds f where f.payment=pay.id));
revoke all on byes_private.event_day_roster from public,anon,authenticated;

create function byes_private.event_day(operation text, term text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb; needle text:=lower(trim(coalesce(term,'')));
begin
  if auth.uid() is null or not exists(select from public.my_staff_roles() r where r::text='check_in_officer') then
    raise exception 'Check-in permission required';
  end if;
  if length(needle)>160 then raise exception 'Search text too long'; end if;
  if operation='scan' then
    if needle !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then raise exception 'Invalid pass QR'; end if;
    if not exists(select from byes_private.admission_passes where token=needle::uuid) then raise exception 'Invalid pass QR'; end if;
    return byes_private.admission('scan',needle,null);
  elsif operation='search' then
    if not exists(select from public.applications a join public.events e on e.id=a.event_id
      where e.edition=2026 and a.registration_id=upper(needle)) then raise exception 'Registration ID not found'; end if;
    return byes_private.admission('search',needle,null);
  elsif operation='overview' then
    with teams as (
      select registration_id,team,count(*) as members,count(arrived_at) as present,count(collected_at) as cards,
        bool_or(strpos(lower(participant),needle)>0 or strpos(lower(team),needle)>0 or strpos(lower(registration_id),needle)>0) as matched
      from byes_private.event_day_roster group by registration_id,team
    )
    select jsonb_build_object('members',coalesce(sum(members),0),'present',coalesce(sum(present),0),'cards',coalesce(sum(cards),0),
      'teams',coalesce(jsonb_agg(to_jsonb(teams)-'matched' order by team,registration_id) filter(where matched),'[]'::jsonb))
    into result from teams;
  elsif operation in ('attendance_csv','cards_csv') then
    select coalesce(jsonb_agg(jsonb_build_array(registration_id,team,participant,
      case operation when 'attendance_csv' then arrived_at else collected_at end)
      order by registration_id,position,participant),'[]'::jsonb) into result from byes_private.event_day_roster;
    insert into byes_private.audit(actor,action,target)
      select auth.uid(),'admission.'||operation,id from public.events where edition=2026;
  else raise exception 'Unknown event-day operation'; end if;
  return result;
end $$;
create function public.event_day(operation text,term text default '') returns jsonb
language sql security invoker set search_path='' as $$select byes_private.event_day(operation,term)$$;
revoke all on function public.event_day(text,text),byes_private.event_day(text,text) from public,anon,authenticated;
grant execute on function public.event_day(text,text),byes_private.event_day(text,text) to authenticated;
notify pgrst,'reload schema';
