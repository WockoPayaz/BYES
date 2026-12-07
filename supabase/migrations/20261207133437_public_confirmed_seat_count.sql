-- Hosted production version: 20261207133437; development applied as 20261207133415.
-- Reconcile development migration history before CLI db push.
-- Counts paid/confirmed participants only; the existing reservation and intake rules are unchanged.
create or replace function public.registration_info()
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('capacity',capacity,'min',min_team,'max',max_team,'age',max_age,
 'early',early_pkr,'regular',regular_pkr,'earlyEnd',early_until,'close',closes_at,
 'available',byes_private.accepting(e),
 'confirmedSeats',coalesce((select sum(a.team_count) from public.applications a where a.event_id=e.id and a.state='confirmed'),0))
 from public.events e where edition=2026
$$;
notify pgrst,'reload schema';
