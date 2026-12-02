create function byes_private.lock_roster() returns trigger language plpgsql set search_path='' as $$
declare state public.application_state;
begin
 if tg_op='UPDATE' and new.application_id<>old.application_id then raise exception 'Roster cannot be transferred'; end if;
 select a.state into strict state from public.applications a where a.id=case when tg_op='DELETE' then old.application_id else new.application_id end for update;
 if state not in ('draft','changes_required') then raise exception 'Roster is locked'; end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
create trigger lock_membership before insert or update or delete on public.participants for each row execute function byes_private.lock_roster();

create function byes_private.age_allowed(dob date, local_day date, maximum int) returns boolean
 language sql immutable strict set search_path='' as $$ select dob<=local_day and extract(year from age(local_day,dob))<=maximum $$;
create function byes_private.price_at(submitted timestamptz, cutoff timestamptz, early int, regular int)
 returns int language sql immutable strict set search_path='' as $$ select case when submitted<cutoff then early else regular end $$;

-- Internal operation for trusted writers running under a verified leader identity.
-- Intentionally no grant to API roles until the complete-application interface is ready.
create function byes_private.submit(team uuid) returns public.application_state language plpgsql security definer set search_path='' as $$
declare a public.applications; e public.events; settings byes_private.event_settings;
 n int; leaders int; valid boolean; used int; stamp timestamptz; day date; seq text; dest public.application_state;
begin
 select * into strict a from public.applications where id=team for update;
 if auth.uid() is distinct from a.leader_id then raise exception 'Owner required'; end if;
 if a.state not in ('draft','changes_required') then return a.state; end if;
 -- Updating the shared edition row serializes reservations, including stronger isolation levels.
 update public.events set updated_at=clock_timestamp() where id=a.event_id returning * into strict e;
 stamp:=clock_timestamp();
 select * into strict settings from byes_private.event_settings where event_id=e.id;
 if not e.registration_enabled or stamp<e.opens_at or stamp>=e.closes_at or settings.reservation_policy<>'on_submission' then raise exception 'Registration closed'; end if;
 day:=(coalesce(a.submitted_at,stamp) at time zone e.timezone)::date;
 select count(*),count(*) filter(where p.is_leader),bool_and(byes_private.age_allowed(p.birth_date,day,e.max_age)
 and exists(select 1 from byes_private.eligibility_documents d where d.participant_id=p.id and d.validated_at is not null and d.object_id is not null and d.purge_requested_at is null))
 into n,leaders,valid from public.participants p where p.application_id=team;
 if n not between e.min_team and e.max_team or leaders<>1 or valid is not true or (a.team_count is not null and n<>a.team_count)
 then raise exception 'Incomplete or ineligible roster'; end if;
 select coalesce(sum(reserved),0) into used from public.applications where event_id=e.id and id<>team;
 dest:='submitted';
 if used+n>e.capacity or (a.state='draft' and settings.waitlist_enabled and exists(select from public.applications where event_id=e.id and state='waitlisted')) then
   if not settings.waitlist_enabled then raise exception 'Capacity reached'; end if;
   dest:='waitlisted';
 end if;
 if a.registration_id is null then seq:=nextval('byes_private.team_numbers')::text; end if;
 update public.applications set state=dest,reserved=case when dest='submitted' then n else 0 end,team_count=n,
 submitted_at=coalesce(submitted_at,stamp),unit_pkr=coalesce(unit_pkr,byes_private.price_at(stamp,e.early_until,e.early_pkr,e.regular_pkr)),
 registration_id=coalesce(registration_id,'BYES'||right(e.edition::text,2)||'-'||lpad(seq,greatest(4,length(seq)),'0')) where id=team;
 return dest;
end $$;

create function byes_private.transition(team uuid,dest public.application_state) returns void language plpgsql security definer set search_path='' as $$
declare a public.applications; payment uuid; allowed boolean:=false;
begin
 select * into strict a from public.applications where id=team for update;
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if dest='cancelled' then
   allowed:=(a.leader_id=auth.uid() or byes_private.staff('super_admin')) and a.state not in ('confirmed','rejected','cancelled');
 elsif dest='payment_submitted' then
   allowed:=a.leader_id=auth.uid() and a.state in ('awaiting_payment','payment_changes_required');
 elsif a.leader_id<>auth.uid() then
   allowed:=(byes_private.staff('registration_officer') and ((a.state='submitted' and dest='under_review') or
     (a.state='under_review' and dest in ('changes_required','rejected','awaiting_payment'))))
     or (byes_private.staff('finance_officer') and a.state='payment_submitted' and dest in ('payment_changes_required','confirmed'));
 end if;
 if not allowed then raise exception 'Transition denied'; end if;
 if dest in ('payment_submitted','payment_changes_required','confirmed') then
   select p.id into strict payment from byes_private.payments p where p.application_id=team and p.validated_at is not null
    and not exists(select from byes_private.reviews r where r.payment_id=p.id) order by p.created_at desc limit 1;
 end if;
 if dest in ('changes_required','rejected','awaiting_payment','payment_changes_required','confirmed') then
   insert into byes_private.reviews(application_id,payment_id,reviewer,outcome) values(team,payment,auth.uid(),dest);
 end if;
 update public.applications set state=dest,reserved=case when dest in ('cancelled','rejected') then 0 else reserved end where id=team;
end $$;
create function byes_private.record_state() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' or old.state is distinct from new.state then
 insert into public.status_history(application_id,previous,current_state) values(new.id,old.state,new.state);
 insert into byes_private.audit(actor,action,target) values(auth.uid(),'application.'||new.state::text,new.id);
 end if;
 return null;
end $$;
create trigger record_state after insert or update on public.applications for each row execute function byes_private.record_state();
create function public.team_payment_instructions(team uuid) returns text language sql stable security definer set search_path='' as $$
 select s.payment_instructions from byes_private.event_settings s join public.applications a on a.event_id=s.event_id
 where a.id=team and a.leader_id=(select auth.uid()) and a.state in ('awaiting_payment','payment_changes_required','payment_submitted','confirmed')
$$;
revoke all on function public.team_payment_instructions(uuid) from public,anon,authenticated;
grant execute on function public.team_payment_instructions(uuid) to authenticated;
-- One-time operator-only bootstrap. Verify the UUID in Authentication > Users first.
create function byes_private.bootstrap_super_admin(target uuid) returns void language plpgsql set search_path='' as $$
begin
 lock table byes_private.roles in exclusive mode;
 if exists(select from byes_private.roles where role='super_admin') then raise exception 'Already bootstrapped'; end if;
 insert into byes_private.roles(user_id,role) values(target,'super_admin');
 insert into byes_private.audit(action,target) values('role.bootstrap',target);
end $$;
revoke all on all functions in schema byes_private from public,anon,authenticated;
grant execute on function byes_private.staff(public.staff_role) to authenticated;
create index review_app on byes_private.reviews(application_id);
create unique index payment_final_review on byes_private.reviews(payment_id) where payment_id is not null;
create index review_actor on byes_private.reviews(reviewer);
