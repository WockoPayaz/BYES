-- Waitlist participation is opt-in. Promotion preserves the original price and timestamp.
create index application_queue on public.applications(event_id, submitted_at, registration_id) where state='waitlisted';
create function byes_private.promote_next(edition_id uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare e public.events; a public.applications; used int;
begin
 if not byes_private.staff('registration_officer') then raise exception 'Registration officer with MFA required'; end if;
 update public.events set updated_at=clock_timestamp() where id=edition_id returning * into strict e;
 if not exists(select from byes_private.event_settings where event_id=e.id and waitlist_enabled) then raise exception 'Waitlist disabled'; end if;
 select * into a from public.applications where event_id=e.id and state='waitlisted' order by submitted_at,registration_id limit 1 for update;
 if not found then return null; end if;
 if a.leader_id=auth.uid() then raise exception 'Independent officer required'; end if;
 select coalesce(sum(reserved),0) into used from public.applications where event_id=e.id;
 if a.team_count+used>e.capacity then return null; end if;
 update public.applications set reserved=a.team_count,state='submitted' where id=a.id;
 return a.id;
end $$;
revoke all on function byes_private.promote_next(uuid) from public,anon,authenticated;
