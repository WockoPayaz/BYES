-- Bind mutations to the draft the browser actually displayed. A session
-- switch in another tab must not redirect in-flight edits to a different team.
alter function byes_private.registration(text,integer,jsonb) rename to registration_data;
revoke execute on function byes_private.registration_data(text,integer,jsonb) from authenticated;
create function byes_private.registration(action text, expected integer, payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.applications;
begin
  if action in ('save','submit','cancel') then
    select t.* into a from public.applications t join public.events e on e.id=t.event_id
      where t.leader_id=auth.uid() and e.edition=2026 and t.id::text=payload->>'team' for update of t;
    if not found then raise exception 'Draft unavailable'; end if;
    if action='cancel' then
      if a.state<>'cancelled' then
        if a.state::text is distinct from payload->>'state' or expected is distinct from
          (select revision from byes_private.registration_details where team=a.id) then raise exception 'Draft changed'; end if;
        perform byes_private.transition(a.id,'cancelled');
        update byes_private.registration_details set revision=revision+1 where team=a.id;
      end if;
      return byes_private.registration_data('read',null,'{}');
    end if;
  end if;
  return byes_private.registration_data(action,expected,payload);
end $$;
revoke all on function byes_private.registration(text,integer,jsonb) from public,anon,authenticated;
grant execute on function byes_private.registration(text,integer,jsonb) to authenticated;
create or replace function public.registration(action text, expected integer default null, payload jsonb default '{}')
returns jsonb language sql security invoker set search_path='' as $$select byes_private.registration(action,expected,payload)$$;
