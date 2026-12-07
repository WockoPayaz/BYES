begin;
set local plpgsql.check_asserts=on;
create temp table comm_fixture as select gen_random_uuid() leader,gen_random_uuid() chief,gen_random_uuid() team;
grant select on comm_fixture to authenticated;
insert into auth.users(id,email,email_confirmed_at) select id,id::text||'@example.invalid',now() from comm_fixture,lateral unnest(array[leader,chief]) id;
insert into byes_private.roles(user_id,role) select chief,'super_admin' from comm_fixture;
insert into public.applications(id,event_id,leader_id,state,submitted_at,registration_id,team_count,unit_pkr)
 select team,id,leader,'payment_submitted',now(),'TEST-'||team,3,2500 from comm_fixture,public.events where edition=2026;
insert into byes_private.registration_details(team,name) select team,'Fixture team' from comm_fixture;
do $$ declare f comm_fixture; d byes_private.announcements; category text; stage public.application_state; expected boolean; begin
 select * into f from comm_fixture;select event_id into d.event_id from public.applications where id=f.team;
 d.team:=f.team;
 foreach stage in array array['submitted','under_review','awaiting_payment','payment_changes_required','payment_submitted','confirmed']::public.application_state[] loop
 update public.applications set state=stage where id=f.team;
 foreach category in array array['all','team','eligibility','payment','confirmed'] loop
 d.audience:=category;
 expected:=category in ('all','team') or (category='eligibility' and stage in ('submitted','under_review')) or (category='payment' and stage in ('awaiting_payment','payment_changes_required')) or (category='confirmed' and stage='confirmed');
 assert exists(select from byes_private.audience(d) where id=f.team)=expected;
 end loop;
 end loop;
 update public.applications set state='payment_submitted' where id=f.team;
 assert (select count(*) from public.notifications where application_id=f.team and message_code='submitted')=1;
 assert (select count(*) from public.notifications where application_id=f.team and message_code='payment_submitted')=2;
 assert not exists(select from byes_private.mail_outbox m join public.notifications n on n.id=m.notice where n.application_id=f.team and m.status<>'held');
end $$;
insert into byes_private.mail_settings values(true) on conflict do nothing;
create function pg_temp.who(actor uuid,aal text default 'aal2') returns void language sql as $$select set_config('request.jwt.claims',jsonb_build_object('sub',actor,'aal',aal)::text,true)$$;
set local role authenticated;
do $$ declare f comm_fixture; d uuid; args jsonb; notice uuid; begin
 select * into f from comm_fixture;args:=jsonb_build_object('team',f.team);
 perform pg_temp.who(f.leader);
 begin perform public.communications('publish',jsonb_build_object('confirm',true));raise exception 'Unauthorized publication';exception when raise_exception then if sqlerrm<>'Super Admin required' then raise;end if;end;
 begin perform public.portal_action('confirmation',args);raise exception 'Unauthorized document';exception when raise_exception then if sqlerrm<>'Action unavailable' then raise;end if;end;
 perform pg_temp.who(f.chief,'aal1');
 begin perform public.communications('list');raise exception 'AAL1 permitted';exception when raise_exception then if sqlerrm<>'Super Admin required' then raise;end if;end;
 perform pg_temp.who(f.chief);
 d:=(public.communications('draft',jsonb_build_object('audience','team','code','TEST-'||f.team,'title','Fixture announcement','body','Fixture message'))#>>'{}')::uuid;
 assert public.communications('preview',jsonb_build_object('id',d))='1';
 perform public.communications('publish',jsonb_build_object('id',d,'confirm',true,'count',1));
 perform public.communications('publish',jsonb_build_object('id',d,'confirm',true,'count',1));
 begin perform public.portal_action('read_all',args);raise exception 'Cross team allowed';exception when no_data_found then null;end;
 perform pg_temp.who(f.leader);
 assert (select count(*) from public.notifications where announcement=d)=1;
 select id into notice from public.notifications where announcement=d;
 perform public.portal_action('read_all',args);
 assert exists(select from public.notifications where id=notice and read_at is not null);
 perform public.portal_action('unread',args||jsonb_build_object('id',notice));
 assert exists(select from public.notifications where id=notice and read_at is null);
end $$;
reset role;
do $$ declare job jsonb; begin
 if exists(select from byes_private.mail_outbox where status in ('queued','sending') and notice not in(select n.id from public.notifications n,comm_fixture f where n.application_id=f.team)) then raise exception 'Active delivery queue; stop fixture';end if;
 job:=public.mail_job('claim');assert job->>'kind'='announcement';
 assert public.mail_job('claim') is null;
 assert (public.mail_job('retry',job||'{"delay":999999999999}'))::boolean;
 assert public.mail_job('claim') is null;
 assert (select due=now()+interval '24 hours' from byes_private.mail_outbox where notice=(job->>'id')::uuid);
 update byes_private.mail_outbox set due=now() where notice=(job->>'id')::uuid;
 job:=public.mail_job('claim');assert (public.mail_job('accepted',job))::boolean;
 assert not (public.mail_job('accepted',job))::boolean;
end $$;
update public.applications set state='confirmed' where id=(select team from comm_fixture);
set local role authenticated;
do $$ declare f comm_fixture; doc jsonb; begin
 select * into f from comm_fixture;perform pg_temp.who(f.leader);
 doc:=public.portal_action('confirmation',jsonb_build_object('team',f.team));
 assert doc->>'registration'='TEST-'||f.team and doc->>'participants'='3' and doc->>'fee'='7500';
 assert not(doc ?| array['email','dob','members','receipt']);
 perform pg_temp.who(f.chief);
 begin perform public.portal_action('confirmation',jsonb_build_object('team',f.team));raise exception 'Foreign document';exception when no_data_found then null;end;
end $$;
rollback;
