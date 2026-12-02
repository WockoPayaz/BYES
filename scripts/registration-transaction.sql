-- Synthetic integration checks. All changes, including the open edition visible
-- only inside this transaction, roll back. Run against a verified development DB.
begin;
set local lock_timeout='4s';
set local statement_timeout='30s';
create temporary table pass4_fixture as select gen_random_uuid() as leader, gen_random_uuid() as other;
insert into auth.users(id,email,email_confirmed_at)
  select leader,leader::text||'@example.invalid',now() from pass4_fixture union all
  select other,other::text||'@example.invalid',now() from pass4_fixture;
select set_config('request.jwt.claims',json_build_object('sub',leader,'aal','aal1','role','authenticated')::text,true) from pass4_fixture;
set local role authenticated;
do $$ begin
  if (public.registration('read')->>'open')::boolean then raise exception 'Expected closed edition'; end if;
  begin perform public.registration('start'); raise exception 'Closed draft accepted';
  exception when raise_exception then if sqlerrm<>'Registration closed' then raise; end if; end;
end $$;
reset role;
update public.events set registration_enabled=true,opens_at=null,
 early_until=now()+interval '1 day',closes_at=now()+interval '2 days' where edition=2026;
set local role authenticated;
do $$
declare s jsonb; a jsonb; roster jsonb; p jsonb; i int; second jsonb;
begin
  s:=public.registration('start'); a:=s->'application';
  if (a->>'revision')::int<>0 or jsonb_array_length(a->'members')<>3 or a->>'total' is not null
    then raise exception 'Invalid initial draft'; end if;
  if public.registration('start')->'application'->>'team'<>a->>'team' then raise exception 'Duplicate draft'; end if;
  for i in 1..5 loop
    p:=jsonb_build_object('name','Synthetic member '||i,'dob',to_char((now() at time zone 'Asia/Karachi')::date-interval '19 years','YYYY-MM-DD'),
      'enrollment',(array['enrolled','private','not_enrolled','enrolled','private'])[i],
      'grade',case when i<>3 then 'Year 12' end,'institution',case when i in (1,4) then 'Fixture '||i end,'contact','03000000000');
    roster:=coalesce(roster,'[]'::jsonb)||jsonb_build_array(p);
  end loop;
  foreach i in array array[2,6] loop
    begin perform public.registration('save',0,jsonb_build_object('members',(select jsonb_agg(p) from generate_series(1,i))));
      raise exception 'Wrong size accepted';
    exception when raise_exception then if sqlerrm<>'Invalid team size' then raise; end if; end;
  end loop;
  second:=public.registration('save',0,jsonb_build_object('name','Fixture','phone','03000000000','members',roster,'unit_pkr',1,'state','confirmed'));
  if second->'application'->>'state'<>'draft' or second->>'unit'<>'2500' or second->'application'->'members'->0->>'id'<>a->'members'->0->>'id'
    then raise exception 'Unstable draft'; end if;
  begin perform public.registration('save',0,'{}'); raise exception 'Stale overwrite accepted';
  exception when raise_exception then if sqlerrm<>'Draft changed' then raise; end if; end;
  s:=public.registration('save',1,jsonb_build_object('name','Fixture','phone','03000000000','members',roster-4));
  if public.registration('read')->'application' is distinct from s->'application' then raise exception 'Draft recovery'; end if;
  begin perform public.registration('submit',2,'{"authority":true}'); raise exception 'Missing evidence accepted';
  exception when raise_exception then if sqlerrm<>'Incomplete or ineligible roster' then raise; end if; end;
end $$;
reset role;
do $$
declare f pass4_fixture; person uuid; object_key uuid; rev integer:=2; initial_key uuid;
begin
 select * into f from pass4_fixture;
 for person in select p.id from public.participants p join public.applications a on a.id=p.application_id where a.leader_id=f.leader order by p.position loop
   begin perform public.proof_operation('prepare',f.other,person,rev); raise exception 'Foreign upload accepted';
   exception when raise_exception then if sqlerrm<>'Document unavailable' then raise; end if; end;
   -- First request loses its connection before a storage write.
   initial_key:=(public.proof_operation('prepare',f.leader,person,rev)#>>'{}')::uuid;
   begin perform public.proof_operation('finish',f.leader,person,rev,initial_key,'CNIC'); raise exception 'Interrupted upload accepted';
   exception when raise_exception then if sqlerrm<>'Upload incomplete' then raise; end if; end;
   object_key:=(public.proof_operation('prepare',f.leader,person,rev)#>>'{}')::uuid;
   -- Storage contract fixture, inside this rolled-back transaction only.
   insert into storage.objects(bucket_id,name) values('byes-age-proofs',object_key::text);
   perform public.proof_operation('finish',f.leader,person,rev,object_key,'B-form');
   rev:=rev+1;
   if public.proof_operation('preview',f.leader,person)#>>'{}'<>object_key::text then raise exception 'Missing preview'; end if;
 end loop;
end $$;
set local role authenticated;
do $$ declare a jsonb; b jsonb;
begin
 begin perform public.proof_operation('garbage'); raise exception 'Privileged RPC exposed';
 exception when insufficient_privilege then null; end;
 begin perform public.registration('submit',6,'{}'); raise exception 'Authority omitted';
 exception when raise_exception then if sqlerrm<>'Authority required' then raise; end if; end;
 a:=public.registration('submit',6,'{"authority":true}')->'application';
 b:=public.registration('submit',6,'{"authority":true}')->'application';
 if a is distinct from b or a->>'state'<>'submitted' or a->>'total'<>'10000' or jsonb_array_length(a->'timeline')<>2
 then raise exception 'Submission, fees or idempotency'; end if;
 if public.team_payment_instructions((a->>'team')::uuid) is not null then raise exception 'Premature payment'; end if;
end $$;
reset role;
select set_config('request.jwt.claims',json_build_object('sub',other,'aal','aal1','role','authenticated')::text,true) from pass4_fixture;
set local role authenticated;
do $$ begin if public.registration('read')->'application'<>'null'::jsonb then raise exception 'Cross-team disclosure'; end if; end $$;
rollback;
