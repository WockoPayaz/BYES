create or replace function public.edition_controls(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare e public.events; n public.events; w boolean; used bigint; why text;
begin
 if not byes_private.staff('super_admin') then raise exception 'Super Admin with MFA required'; end if;
 select * into strict e from public.events where edition=2026 for update;
 select waitlist_enabled into strict w from byes_private.event_settings where event_id=e.id for update;
 select coalesce(sum(reserved),0) into used from public.applications where event_id=e.id;
 if payload is not null and payload <> '{}' then
  if payload ? 'registration_enabled' then raise exception 'Use the separate registration action'; end if;
  why:=trim(payload->>'reason');
  if payload->'confirmed' is distinct from 'true'::jsonb or coalesce(length(why),0) not between 1 and 500 or why !~ '[^[:space:]]' then raise exception 'Confirmation and reason required'; end if;
  if payload->>'version' is distinct from e.updated_at::text then raise exception 'Settings changed. Reload first.'; end if;
  n:=jsonb_populate_record(e,payload);
  if n.capacity<used or n.capacity<n.max_team or n.min_team<1 or n.max_team<n.min_team or n.max_age<1 or n.early_pkr<1 or n.regular_pkr<n.early_pkr or n.early_until>n.closes_at or n.opens_at>=n.closes_at or (n.registration_enabled and n.closes_at<=now()) then raise exception 'Check capacity, team limits, fees and deadlines'; end if;
  if (n.min_team,n.max_team,n.max_age) is distinct from (e.min_team,e.max_team,e.max_age) and exists(select from public.applications where event_id=e.id and submitted_at is not null) then raise exception 'Eligibility rules are locked after submission'; end if;
  if w and payload->'waitlist'='false' and exists(select from public.applications where event_id=e.id and state='waitlisted') then raise exception 'Resolve waiting teams first'; end if;
  update byes_private.event_settings set waitlist_enabled=coalesce((payload->>'waitlist')::boolean,w) where event_id=e.id returning waitlist_enabled into w;
  insert into byes_private.audit(actor,action,target,reason) values(auth.uid(),'edition.updated',e.id,why);
  update public.events set capacity=n.capacity,min_team=n.min_team,max_team=n.max_team,max_age=n.max_age,early_pkr=n.early_pkr,regular_pkr=n.regular_pkr,opens_at=n.opens_at,early_until=n.early_until,closes_at=n.closes_at where id=e.id returning * into e;
 end if;
 return to_jsonb(e)||jsonb_build_object('waitlist',w,'reserved',used,'version',e.updated_at::text);
end $$;
revoke all on function public.edition_controls(jsonb) from public,anon;
grant execute on function public.edition_controls(jsonb) to authenticated;

create function public.registration_info() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('capacity',capacity,'min',min_team,'max',max_team,'age',max_age,
 'early',early_pkr,'regular',regular_pkr,'earlyEnd',early_until,'close',closes_at,
 'available',byes_private.accepting(e)) from public.events e where edition=2026
$$;
revoke all on function public.registration_info() from public;
grant execute on function public.registration_info() to anon,authenticated;
