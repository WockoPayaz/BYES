-- Production version 20261208115144. Development used 20261208115005 and 20261208115051; reconcile history before CLI push.
-- Count named draft participants, not empty placeholder slots; exclude cancelled applications.
create or replace function public.registration_info()
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('capacity',capacity,'min',min_team,'max',max_team,'age',max_age,
 'early',early_pkr,'regular',regular_pkr,'earlyEnd',early_until,'close',closes_at,
 'available',byes_private.accepting(e),
 'confirmedSeats',coalesce((select sum(a.team_count) from public.applications a where a.event_id=e.id and a.state='confirmed'),0),
 'registeredSeats',coalesce((select sum(case when a.state='draft' or a.team_count is null then
 (select count(*) from public.participants p where p.application_id=a.id and nullif(trim(p.full_name),'') is not null)
 else a.team_count end) from public.applications a where a.event_id=e.id and a.state<>'cancelled'),0))
 from public.events e where edition=2026
$$;
notify pgrst,'reload schema';
