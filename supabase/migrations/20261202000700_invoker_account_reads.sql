-- Public account RPCs only need a caller-scoped read. Keep their implementation
-- under RLS even if another predicate in a public function changes later.
create policy own_role_assignment on byes_private.roles
  for select to authenticated using (user_id = (select auth.uid()));
grant select (user_id, role) on byes_private.roles to authenticated;

create policy approved_team_instructions on byes_private.event_settings
  for select to authenticated using (
    exists (
      select 1 from public.applications a
      where a.event_id = event_settings.event_id
        and a.leader_id = (select auth.uid())
        and a.state in ('awaiting_payment','payment_submitted','payment_changes_required','confirmed')
    )
  );
grant select (event_id, payment_instructions) on byes_private.event_settings to authenticated;

alter function public.has_staff_assignment() security invoker;
alter function public.my_staff_roles() security invoker;
alter function public.team_payment_instructions(uuid) security invoker;
