-- All identities, credits and admissions here are synthetic and rolled back.
begin;
set local plpgsql.check_asserts=on;
create temp table observer_fixture as select gen_random_uuid() as organizer, gen_random_uuid() as finance,
  gen_random_uuid() as gate, gen_random_uuid() as other_user;
insert into auth.users(id) select unnest(array[organizer,finance,gate,other_user]) from observer_fixture;
insert into byes_private.roles(user_id,role) select organizer,'registration_officer' from observer_fixture;
insert into byes_private.roles(user_id,role) select finance,'finance_officer' from observer_fixture;
insert into byes_private.roles(user_id,role) select gate,'check_in_officer' from observer_fixture;
grant select on observer_fixture to authenticated;
create function pg_temp.as_user(actor uuid, assurance text default 'aal2') returns text language sql as $$
  select set_config('request.jwt.claims',jsonb_build_object('sub',actor,'aal',assurance)::text,true)
$$;
set local role anon;
do $$ begin
  assert public.register_observer('Sam Example','sam@example.invalid','03000000000')='closed';
  assert not has_schema_privilege('byes_private','usage');
  assert not has_function_privilege('public.observer_admin(text,jsonb)','execute');
end $$;
reset role;
update public.events set registration_enabled=true, opens_at=null, early_until=now()-interval '1 day',
  closes_at=now()+interval '1 day' where edition=2026;
set local role anon;
do $$ begin
  assert public.register_observer('   ','sam@example.invalid','03000000000')='invalid';
  assert public.register_observer('Sam','sam@invalid','03000000000')='invalid';
  assert public.register_observer('Sam','sam@example.invalid','----')='invalid';
  assert public.register_observer(' Sam Example ',' SAM+1@example.invalid ','+92 300-0000000')='received';
  assert public.register_observer('Overwrite','sam+1@example.invalid','03009999999')='received';
  assert public.register_observer('Test','other@example.invalid','03000000000')='received';
end $$;
reset role;
update public.events set closes_at=now() where edition=2026;
set local role anon;
do $$ begin
  assert public.register_observer('Sam','late@example.invalid','03000000000')='closed';
end $$;
reset role;
do $$ begin
  assert (select count(*)=2 from byes_private.observers);
  assert (select count(*)=0 from public.applications);
end $$;
set local role authenticated;
do $$
declare f observer_fixture; entry jsonb; credit jsonb; pass jsonb; roster jsonb; other_id text;
begin
  select * into f from observer_fixture;
  perform pg_temp.as_user(f.other_user);
  begin perform public.observer_admin('list','{}'); assert false;
    exception when raise_exception then assert sqlerrm='Observer access denied'; end;
  perform pg_temp.as_user(f.organizer,'aal1');
  begin perform public.observer_admin('list','{}'); assert false;
    exception when raise_exception then assert sqlerrm='Observer access denied'; end;
  perform pg_temp.as_user(f.organizer);
  assert not has_table_privilege('byes_private.observers','select');
  entry:=public.observer_admin('list','{"search":"SAM+1"}')->'rows'->0;
  assert entry->>'full_name'='Sam Example' and entry->>'phone'='+923000000000';
  assert entry->>'email'='sam+1@example.invalid' and entry->>'fee_pkr'='2000' and not entry?'token';
  credit:=jsonb_build_object('id',entry->>'id','reference',' test-1 ','checked',true,'amount',2000);
  begin perform public.observer_admin('verify',credit); assert false;
    exception when raise_exception then assert sqlerrm='Observer action unavailable'; end;
  begin perform public.observer_admin('pass',credit); assert false;
    exception when raise_exception then assert sqlerrm='Observer action unavailable'; end;
  perform pg_temp.as_user(f.gate);
  begin perform public.observer_admission('search',entry->>'code'); assert false;
    exception when raise_exception then assert sqlerrm='Verified payment required'; end;
  perform pg_temp.as_user(f.finance);
  assert public.observer_admin('list','{"search":"sam+1"}')->>'total'='0';
  assert public.observer_admin('list',jsonb_build_object('search',entry->>'code'))->'rows'->0->>'email' is null;
  begin perform public.observer_admin('verify',credit||'{"amount":1999}'); assert false;
    exception when raise_exception then assert sqlerrm='Check bank credit'; end;
  assert public.observer_admin('verify',credit)='true'::jsonb;
  other_id:=public.observer_admin('list','{"stage":"pending"}')->'rows'->0->>'id';
  begin perform public.observer_admin('verify',credit||jsonb_build_object('id',other_id,'reference','TEST-1')); assert false;
    exception when unique_violation then null; end;
  begin perform public.observer_admin('pass',credit); assert false;
    exception when raise_exception then assert sqlerrm='Observer action unavailable'; end;
  perform pg_temp.as_user(f.organizer);
  pass:=public.observer_admin('pass',credit);
  assert pass->>'token' like 'OBS-%' and pass->>'fee'='2000';
  assert pass=public.observer_admin('pass',credit);
  assert public.observer_admin('sent',credit)='true'::jsonb;
  assert public.observer_admin('list','{"stage":"sent"}')->>'total'='1';
  begin perform public.observer_admission('scan',pass->>'token'); assert false;
    exception when raise_exception then assert sqlerrm='Check-in permission required'; end;
  perform pg_temp.as_user(f.gate);
  roster:=public.observer_admission('scan',pass->>'token');
  assert roster=public.observer_admission('search',entry->>'code');
  assert roster->'members'->0->>'name'='Sam Example' and not (roster::text like '%@%');
  assert public.observer_admission('attend',entry->>'code',(entry->>'id')::uuid)->'members'->0->>'arrived' is not null;
  begin perform public.observer_admission('attend',entry->>'code',(entry->>'id')::uuid); assert false;
    exception when raise_exception then assert sqlerrm='Refresh attendance'; end;
end $$;
reset role;
do $$ begin assert (select count(*)=5 from byes_private.audit where action like 'observer.%'); end $$;
rollback;
