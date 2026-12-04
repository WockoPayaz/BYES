begin;
set local plpgsql.check_asserts=on;
set local lock_timeout='4s';
create temp table pay_fixture as select gen_random_uuid() as leader,gen_random_uuid() as other,
 gen_random_uuid() as officer,gen_random_uuid() as finance,gen_random_uuid() as chief,
 gen_random_uuid() as team,gen_random_uuid() as second;
grant select on pay_fixture to authenticated;
insert into auth.users(id,email,email_confirmed_at) select id,id::text||'@example.invalid',now() from pay_fixture,
 lateral unnest(array[leader,other,officer,finance,chief]) id;
insert into byes_private.roles(user_id,role) select officer,'registration_officer'::public.staff_role from pay_fixture union all
 select finance,'finance_officer' from pay_fixture union all select chief,'super_admin' from pay_fixture;
insert into public.applications(id,event_id,leader_id,submitted_at,unit_pkr,team_count,reserved,registration_id,state,pricing_category)
 select team,e.id,leader,now(),2500,3,3,'TEST-'||team,'under_review','early' from pay_fixture,public.events e where edition=2026 union all
 select second,e.id,other,now(),3000,4,4,'TEST-'||second,'awaiting_payment'::public.application_state,'regular' from pay_fixture,public.events e where edition=2026;
create function pg_temp.who(actor uuid, aal text default 'aal2') returns void language sql as $$
 select set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated','aal',aal)::text,true)::text $$;
create function pg_temp.works(op text,args jsonb) returns boolean language plpgsql as $$
begin perform public.finance_action(op,args);return true;exception when others then return false;end $$;
set local role authenticated;
do $$ declare f pay_fixture; b jsonb; begin
 select * into f from pay_fixture;
 perform pg_temp.who(f.leader);
 assert not pg_temp.works('detail',jsonb_build_object('team',f.team));
 assert not pg_temp.works('bank','{}');
 perform pg_temp.who(f.chief,'aal1');assert not pg_temp.works('bank','{}');
 perform pg_temp.who(f.chief);
 b:=public.finance_action('bank');
 if b is null then perform pg_temp.who(f.other);assert public.finance_action('detail',jsonb_build_object('team',f.second))->'bank'='null'::jsonb;perform pg_temp.who(f.chief);end if;
 perform public.finance_action('set_bank',jsonb_build_object('version',b->>'id','bank','Synthetic only','holder','Fixture account',
  'iban','PK00TEST0000000000000000','instructions','Fixture instructions'));
end $$;
reset role;
update public.applications set state='awaiting_payment' where id=(select team from pay_fixture);
-- Storage metadata stands in for bytes only in this rollback-only SQL suite.
create function pg_temp.attempt(t uuid,actor uuid,amount int) returns uuid language plpgsql as $$
declare d jsonb; args jsonb; key uuid;
begin
 perform pg_temp.who(actor);d:=public.finance_action('detail',jsonb_build_object('team',t));
 args:=jsonb_build_object('team',t,'version',d->>'version','bank',d->'bank'->>'id');
 key:=(public.finance_action('prepare',args)#>>'{}')::uuid;
 args:=args||jsonb_build_object('receipt',key,'method','JazzCash','amount',amount,'date',(now() at time zone 'Asia/Karachi')::date,'reference','Test-'||(select team from pay_fixture));
 assert not pg_temp.works('submit',args);
 insert into storage.objects(bucket_id,name) values('byes-payment-receipts',key::text);
 assert not pg_temp.works('submit',args||'{"amount":-1}');
 assert not pg_temp.works('submit',args||'{"method":"invalid"}');
 assert not pg_temp.works('submit',args||'{"reference":" "}');
 perform public.finance_action('submit',args);
 assert not pg_temp.works('submit',args);
 return (public.finance_action('detail',args)->'history'->0->>'id')::uuid;
end $$;
do $$ declare f pay_fixture; pid uuid; second_id uuid; args jsonb; d jsonb; stats jsonb; base numeric; begin
 select * into f from pay_fixture;
 perform pg_temp.who(f.finance);
 base:=(public.finance_report()->'metrics'->>'Verified revenue')::numeric;
 pid:=pg_temp.attempt(f.team,f.leader,7100);
 perform pg_temp.who(f.chief);
 d:=public.finance_action('bank');
 perform public.finance_action('set_bank',d||jsonb_build_object('version',d->>'id','instructions','Updated fixture instructions'));
 assert not pg_temp.works('set_bank',d||jsonb_build_object('version',d->>'id'));
 perform pg_temp.who(f.leader);
 stats:=public.finance_action('detail',jsonb_build_object('team',f.team));
 assert stats->'history'->0->'bank'->>'id'=d->>'id';
 assert stats->'bank'->>'id'<>d->>'id';
 second_id:=pg_temp.attempt(f.second,f.other,12000);
 args:=jsonb_build_object('team',f.team,'payment',pid);
 assert not pg_temp.works('preview',args);
 perform pg_temp.who(f.officer);assert not pg_temp.works('preview',args);
 perform pg_temp.who(f.finance,'aal1');assert not pg_temp.works('detail',args);
 perform pg_temp.who(f.finance);d:=public.finance_action('detail',args);
 assert (d->'history'->0->>'duplicate')::boolean and d->>'total'='7500';
 args:=args||jsonb_build_object('version',d->>'version','reason','Fixture correction');
 perform public.finance_action('correct',args);
 assert not pg_temp.works('approve',args);
 pid:=pg_temp.attempt(f.team,f.leader,7500);
 perform pg_temp.who(f.finance);
 args:=jsonb_build_object('team',f.team,'payment',pid,'reason','Fixture bank credit','reference','Verified-'||f.team,'checked',true,'amount',7500);
 d:=public.finance_action('detail',args);args:=args||jsonb_build_object('version',d->>'version');
 assert not pg_temp.works('approve',args||'{"amount":1}');
 assert not pg_temp.works('approve',args||'{"checked":false}');
 perform public.finance_action('approve',args);perform public.finance_action('approve',args);
 stats:=public.finance_report();assert (stats->'metrics'->>'Verified revenue')::numeric=base+7500;
 assert (public.finance_report(jsonb_build_object('export',true,'state','confirmed','q','TEST-'||f.team))->'rows'->0->>'verified')::int=7500;
 assert exists(select from public.applications where id=f.team and reserved=3 and state='confirmed');
 assert (select count(*) from public.notifications where application_id=f.team and message_code='confirmed')=1;
 assert (select count(*) from public.notifications where application_id=f.team and message_code='payment_changes_required')=1;
 assert not pg_temp.works('refund',args);
 perform pg_temp.who(f.chief);
 perform public.finance_action('refund',args||'{"amount":100}');
 assert not pg_temp.works('refund',args||'{"amount":100}');
 assert (select count(*) from public.notifications where application_id=f.team and message_code='refund')=1;
 perform pg_temp.who(f.finance);
 d:=public.finance_action('detail',jsonb_build_object('team',f.second));
 args:=args||jsonb_build_object('team',f.second,'payment',second_id,'amount',12000,'version',d->>'version');
 assert not pg_temp.works('approve',args);
 perform public.finance_action('reject',args);
 assert exists(select from public.applications where id=f.second and state='rejected' and reserved=0);
 assert exists(select from byes_private.mail_outbox m join public.notifications n on n.id=m.notice where n.application_id=f.second and m.kind='payment_rejected');
end $$;
-- Isolate queue pagination from any operational rows.
create temp table page_fixture as select gen_random_uuid() as owner,gen_random_uuid() as team,n from generate_series(1,21) n;
insert into auth.users(id,email,email_confirmed_at) select owner,owner::text||'@example.invalid',now() from page_fixture;
insert into public.applications(id,event_id,leader_id,registration_id,state,unit_pkr,team_count)
 select p.team,e.id,p.owner,'PAGE-'||f.team||'-'||lpad(p.n::text,2,'0'),'awaiting_payment',3000,3
 from page_fixture p,pay_fixture f,public.events e where e.edition=2026;
set local role authenticated;
do $$ declare f pay_fixture; args jsonb; result jsonb; begin
 select * into f from pay_fixture;
 perform pg_temp.who(f.finance);
 args:=jsonb_build_object('q','PAGE-'||f.team,'state','awaiting_payment');
 result:=public.finance_report(args);assert result->>'total'='21' and jsonb_array_length(result->'rows')=20;
 result:=public.finance_report(args||'{"page":1}');assert jsonb_array_length(result->'rows')=1;
 assert jsonb_array_length(public.finance_report(args||'{"export":true}')->'rows')=21;
 perform pg_temp.who(f.officer);
 begin perform public.finance_report(args);raise exception 'Unexpected finance access';exception when raise_exception then if sqlerrm<>'Finance access required' then raise;end if;end;
end $$;
rollback;
