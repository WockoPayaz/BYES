-- Transactional contract tests for disposable PostgreSQL or the verified closed development edition.
begin;
set local lock_timeout='4s';
set local statement_timeout='40s';
set local plpgsql.check_asserts=on;
create temp table review_fixture as select gen_random_uuid() as leader,gen_random_uuid() as officer,
  gen_random_uuid() as chief,gen_random_uuid() as finance,gen_random_uuid() as team;
grant select on review_fixture to authenticated;
insert into auth.users(id,email,email_confirmed_at)
select u,u::text||'@example.invalid',now() from review_fixture f, lateral unnest(array[f.leader,f.officer,f.chief,f.finance]) u;
insert into byes_private.roles(user_id,role) select chief,'super_admin' from review_fixture;
insert into byes_private.roles(user_id,role) select officer,'registration_officer' from review_fixture;
insert into byes_private.roles(user_id,role) select finance,'finance_officer' from review_fixture;
insert into public.applications(id,event_id,leader_id) select team,e.id,leader from review_fixture,public.events e where edition=2026;
insert into byes_private.registration_details(team,name,phone) select team,'Synthetic Pass 5','03000000000' from review_fixture;
insert into public.participants(application_id,full_name,birth_date,position,is_leader,enrollment)
select team,'Synthetic reviewer fixture '||n,current_date-interval '18 years',n,n=1,'not_enrolled'
from review_fixture,generate_series(1,3) n;
update public.participants set contact='03000000000' where application_id=(select team from review_fixture);
insert into byes_private.eligibility_documents(participant_id,kind,validated_at)
select id,'B-form',now() from public.participants where application_id=(select team from review_fixture);
create function pg_temp.who(actor uuid, assurance text default 'aal2') returns text language sql as $$
select set_config('request.jwt.claims',jsonb_build_object('sub',actor,'aal',assurance,'role','authenticated')::text,true) $$;
create function pg_temp.detail() returns jsonb language sql as $$select public.admin_read('detail',jsonb_build_object('team',team)) from review_fixture$$;
create function pg_temp.decide(op text, member_id text default null, version text default null, explanation text default 'Synthetic review reason')
returns void language sql as $$select public.admin_decide(op,jsonb_build_object('team',team,'member',member_id,
  'version',coalesce(version,pg_temp.detail()->>'version'),'reason',explanation,'confirm',true)) from review_fixture$$;

do $$ begin assert (select not registration_enabled from public.events where edition=2026); end $$;
update public.events set registration_enabled=true,opens_at=null,early_until=now()+interval '1 day',closes_at=now()+interval '2 days' where edition=2026;
update byes_private.event_settings set payment_instructions='Synthetic bank instructions' where event_id=(select id from public.events where edition=2026);
select pg_temp.who(leader,'aal1') from review_fixture;
savepoint early_review;
set local role authenticated;
select pg_temp.who(officer) from review_fixture;
select pg_temp.decide('ineligible',pg_temp.detail()->'members'->0->>'id');
do $$ begin assert pg_temp.detail()->>'state'='rejected' and pg_temp.detail()->>'reserved'='0'; end $$;
rollback to early_review;
select byes_private.submit(team) from review_fixture;
set local role authenticated;
do $$ declare f review_fixture; d jsonb; old_version text; member text; res jsonb; initial_stamp text; next_revision int; begin
 select * into f from review_fixture;
 assert public.team_payment_instructions(f.team) is null;
 begin perform public.admin_read('summary');raise exception 'Unauthorized summary accepted';
 exception when raise_exception then if sqlerrm<>'Staff access denied' then raise;end if;end;
 perform pg_temp.who(f.officer,'aal1');
 begin perform public.admin_read('list');raise exception 'AAL1 accepted';
 exception when raise_exception then if sqlerrm<>'Staff access denied' then raise;end if;end;
 perform pg_temp.who(f.chief);
 assert public.registration_info()->>'available'='true';
 begin perform public.edition_controls(jsonb_build_object('registration_enabled',false,'version',public.edition_controls('{}')->>'version','reason','test','confirmed',true));raise exception 'unexpected activation'; exception when others then assert sqlerrm='Use the separate registration action'; end;
 perform public.edition_controls(jsonb_build_object('version',public.edition_controls('{}')->>'version','reason','rollback test','confirmed',true,'capacity',251));
 assert public.edition_controls('{}')->>'capacity'='251';
 perform public.admin_registration(false,public.admin_read('edition')->>'version','Temporary rollback-only check',true);
 assert public.admin_read('edition')->>'enabled'='false';
 perform public.admin_registration(true,public.admin_read('edition')->>'version','Restore rollback fixture',true);
 begin perform public.admin_role(f.chief,'super_admin',false,array['super_admin']::public.staff_role[],'test',true);raise exception 'Self edit accepted';
 exception when raise_exception then if sqlerrm<>'Independent super administrator required' then raise;end if;end;
 perform public.admin_role(f.finance,'event_staff',true,array['finance_officer']::public.staff_role[],'test assignment',true);
 begin perform public.admin_role(f.finance,'event_staff',true,array['finance_officer']::public.staff_role[],'test assignment',true);raise exception 'Duplicate role accepted';
 exception when raise_exception then if sqlerrm<>'Assignment changed' then raise;end if;end;
 perform public.admin_role(f.finance,'event_staff',false,array['finance_officer','event_staff']::public.staff_role[],'test revocation',true);
 perform pg_temp.who(f.finance);
 assert public.admin_read('list',jsonb_build_object('q',f.team))->>'total'='1';
 assert jsonb_array_length(pg_temp.detail()->'members')=3;
 perform public.team_contact('claim',jsonb_build_object('team',f.team));
 assert public.team_contact('mine','{}')->0->>'team'=f.team::text;
 begin perform pg_temp.decide('approved',pg_temp.detail()->'members'->0->>'id');raise exception 'Finance reviewed eligibility';
 exception when raise_exception then if sqlerrm<>'Staff access denied' then raise;end if;end;
 perform pg_temp.who(f.officer);
 d:=pg_temp.detail();member:=d->'members'->0->>'id';initial_stamp:=d->>'submitted_at';
 assert d->'members'->0->>'age'='18';
 assert public.admin_read('list',jsonb_build_object('q',f.team,'size','3','state','submitted','pricing','early','from',(now() at time zone 'Asia/Karachi')::date,'queue',true))->>'total'='1';
 assert public.admin_read('list',jsonb_build_object('q',f.team,'size','4'))->>'total'='0';
 res:=public.admin_read('export',jsonb_build_object('q',f.team))->'rows'->0;
 assert res ? 'code' and not (res ?| array['id','members','leader','dob','contact','object_id']);
 old_version:=d->>'version';
 begin perform pg_temp.decide('approve_team');raise exception 'Partial team accepted';
 exception when raise_exception then if sqlerrm<>'Verify every participant first' then raise;end if;end;
 begin perform pg_temp.decide('approved',member,null,' ');raise exception 'Empty reason accepted';
 exception when raise_exception then if sqlerrm<>'Confirmation and reason required' then raise;end if;end;
 perform pg_temp.decide('approved',member);
 begin perform pg_temp.decide('approved',member,old_version);raise exception 'Stale decision accepted';
 exception when raise_exception then if sqlerrm<>'Application changed' then raise;end if;end;
 perform pg_temp.decide('correction',d->'members'->1->>'id',null,'Upload a readable birth date.');
 perform pg_temp.decide('correction',d->'members'->2->>'id',null,'Replace the blurred image.');
 assert pg_temp.detail()->>'state'='under_review';
 perform pg_temp.decide('send_corrections');
 perform pg_temp.who(f.leader,'aal1');
 res:=public.registration('read');
 assert res->'corrections' @> '[{"member":"Synthetic reviewer fixture 2","reason":"Upload a readable birth date."},{"member":"Synthetic reviewer fixture 3","reason":"Replace the blurred image."}]';
 assert res->'application'->'timeline'->-1->>'state'='changes_required';
 assert public.team_payment_instructions(f.team) is null;
 next_revision:=(res->'application'->>'revision')::int;
 begin perform public.registration('save',next_revision,jsonb_build_object('team',f.team,'name','Synthetic Pass 5','phone','03000000000','members',
   jsonb_set(res->'application'->'members','{0,name}','"Different person"')));raise exception 'Unrequested replacement accepted';
 exception when raise_exception then if sqlerrm<>'Correct the named participant only' then raise;end if;end;
 res:=public.registration('save',next_revision,jsonb_build_object('team',f.team,'name','Synthetic Pass 5','phone','03000000000','members',
   jsonb_set(res->'application'->'members','{1,name}','"Corrected synthetic member"')));
 next_revision:=(res->'application'->>'revision')::int;
 res:=public.registration('submit',next_revision,jsonb_build_object('team',f.team,'authority',true));
 assert res->'application'->>'submitted'=initial_stamp and res->'application'->>'total'='7500';
 perform pg_temp.who(f.officer);
 d:=pg_temp.detail(); assert d->>'round'='2' and jsonb_array_length(d->'members'->0->'history')=1;
 for member in select value->>'id' from jsonb_array_elements(d->'members') loop perform pg_temp.decide('approved',member);end loop;
 perform pg_temp.decide('approve_team');
 perform pg_temp.who(f.finance);
 assert jsonb_array_length(pg_temp.detail()->'members')=3;
 perform pg_temp.who(f.leader,'aal1');
 assert public.team_payment_instructions(f.team)='Synthetic bank instructions';
 assert exists(select from public.notifications where application_id=f.team and message_code='awaiting_payment');
 perform pg_temp.who(f.chief);perform pg_temp.decide('cancel');
 assert pg_temp.detail()->>'reserved'='0';
end $$;
reset role;
-- Exercise waitlist ordering, rejection and audit mutation protection using this same isolated fixture.
update byes_private.event_settings set waitlist_enabled=true where event_id=(select id from public.events where edition=2026);
update public.applications set state='changes_required' where id=(select team from review_fixture);
update public.applications set state='waitlisted',reserved=0 where id=(select team from review_fixture);
set local role authenticated;
select pg_temp.who(officer) from review_fixture;
select pg_temp.decide('promote');
do $$ declare d jsonb:=pg_temp.detail();begin
 assert d->>'reserved'='3';
 perform pg_temp.decide('ineligible',d->'members'->0->>'id',null,'Synthetic ineligibility');
end $$;
reset role;
do $$ declare f review_fixture; begin
 select * into f from review_fixture;
 assert exists(select from public.applications where id=f.team and reserved=0 and state='rejected');
 assert exists(select from byes_private.audit where actor=f.officer and target=f.team and action='application.rejected' and reason='Synthetic ineligibility' and created_at is not null);
 assert exists(select from public.notifications where recipient=f.leader and message_code='promoted');
 begin delete from byes_private.audit where false;raise exception 'Audit deletable';
 exception when raise_exception then if sqlerrm<>'Audit history is immutable' then raise;end if;end;
end $$;
-- A full second page with a stable tiebreak, scoped to a unique fixture prefix.
create temp table page_accounts as select gen_random_uuid() id,n from generate_series(1,21) n;
insert into auth.users(id,email,email_confirmed_at) select id,id::text||'@example.invalid',now() from page_accounts;
insert into public.applications(event_id,leader_id) select e.id,p.id from public.events e,page_accounts p where edition=2026;
insert into byes_private.registration_details(team,name) select a.id,'Pagination-'||f.team||'-'||lpad(p.n::text,2,'0')
from public.applications a join page_accounts p on p.id=a.leader_id cross join review_fixture f;
select pg_temp.who(chief) from review_fixture;
set local role authenticated;
do $$ declare filters jsonb; first_page jsonb; last_page jsonb;
begin
 select jsonb_build_object('q','Pagination-'||team,'sort','name') into filters from review_fixture;
 first_page:=public.admin_read('list',filters);last_page:=public.admin_read('list',filters||'{"page":1}');
 assert first_page->>'total'='21' and jsonb_array_length(first_page->'rows')=20;
 assert right(first_page->'rows'->0->>'name',2)='01' and right(last_page->'rows'->0->>'name',2)='21' and jsonb_array_length(last_page->'rows')=1;
end $$;
-- Only the disposable pagination fixture is eligible for this exercise.
do $$ declare target uuid; detail jsonb; request jsonb; begin
  select (public.admin_read('list', jsonb_build_object('q','Pagination-'||team,'sort','name'))->'rows'->0->>'id')::uuid into strict target from review_fixture;
  detail := public.admin_read('detail',jsonb_build_object('team',target));
  request := jsonb_build_object('team',target,'version',detail->>'version','reason','Disposable fixture','test_only',true);
  begin
    perform public.admin_test_purge('delete',request||jsonb_build_object('confirmation','wrong'));
    raise exception 'Incorrect confirmation accepted';
  exception when raise_exception then if sqlerrm <> 'Confirmation ID does not match' then raise; end if; end;
  assert (public.admin_test_purge('delete',request||jsonb_build_object('confirmation',coalesce(detail->>'code',target::text)))->>'deleted')::boolean;
end $$;
rollback;
