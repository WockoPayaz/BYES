create function public.has_staff_assignment() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from byes_private.roles where user_id=(select auth.uid()))
$$;
revoke all on function public.has_staff_assignment() from public,anon,authenticated;
grant execute on function public.has_staff_assignment() to authenticated;

-- An authorized operator can activate an edition only through an audited action.
create function byes_private.set_registration(edition_id uuid, enabled boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if not byes_private.staff('super_admin') then raise exception 'Super administrator with MFA required'; end if;
 update public.events set registration_enabled=enabled where id=edition_id;
 if not found then raise exception 'Unknown edition'; end if;
 insert into byes_private.audit(actor,action,target) values(auth.uid(),case when enabled then 'registration.opened' else 'registration.closed' end,edition_id);
end $$;
revoke all on function byes_private.set_registration(uuid,boolean) from public,anon,authenticated;
