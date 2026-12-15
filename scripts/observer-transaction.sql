-- All identities, credits and admissions here are synthetic and rolled back.
begin;
set local plpgsql.check_asserts=on;
-- The worker tests cover real decoding. Here a binary fixture exercises the DB envelope.
select set_config('test.photo',replace(encode(decode('ffd8ff'||repeat('42',8192)||'ffd9','hex'),'base64'),E'\n',''),true) is not null;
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
set local role service_role;
do $$ begin
  assert public.register_observer('Sam Example','sam@example.invalid','03000000000','CNIC',current_setting('test.photo'),'2005-01-01')='closed';
end $$;
set local role anon;
do $$ begin
  assert not has_function_privilege('public.register_observer(text,text,text,text,text,text,text,text)','execute');
  assert to_regprocedure('public.register_observer(text,text,text)') is null;
  assert not has_function_privilege('public.observer_identity(uuid)','execute');
  assert not has_schema_privilege('byes_private','usage');
  assert not has_function_privilege('public.observer_admin(text,jsonb)','execute');
end $$;
reset role;
update public.events set registration_enabled=true, opens_at=null, early_until=now()-interval '1 day',
  closes_at=now()+interval '1 day' where edition=2026;
set local role service_role;
do $$ begin
  assert public.register_observer('   ','sam@example.invalid','03000000000','CNIC',current_setting('test.photo'),'2005-01-01')='invalid';
  assert public.register_observer('Sam','sam@invalid','03000000000','CNIC',current_setting('test.photo'),'2005-01-01')='invalid';
  assert public.register_observer('Sam','sam@example.invalid','----','CNIC',current_setting('test.photo'),'2005-01-01')='invalid';
  assert public.register_observer('Sam','sam@example.invalid','03000000000','CNIC',null,'2005-01-01')='invalid';
  assert public.register_observer('Sam','sam@example.invalid','03000000000','other',current_setting('test.photo'),'2005-01-01')='invalid';
  assert public.register_observer('Sam','sam@example.invalid','03000000000','Passport','not-a-photo-data','2005-01-01')='invalid';
  assert public.register_observer('Sam','sam@example.invalid','03000000000','CNIC',current_setting('test.photo'),'2005-02-31')='invalid';
  assert public.register_observer('Sam','sam@example.invalid','03000000000','CNIC',current_setting('test.photo'),'2099-01-01')='invalid';
  assert public.register_observer(' Sam Example ',' SAM+1@example.invalid ','+92 300-0000000','CNIC',current_setting('test.photo'),'2005-01-01','Sample College')='received';
  assert public.register_observer('Overwrite','sam+1@example.invalid','03009999999','CNIC',current_setting('test.photo'),'2005-03-01')='received';
  assert public.register_observer('Test','other@example.invalid','03000000000','Passport',current_setting('test.photo'),'2005-01-02')='received';
end $$;
reset role;
-- An earlier registration can only be completed by the holder of its one-time link.
insert into byes_private.observers(event_id,full_name,email,phone)
  select id,'Earlier','earlier@example.invalid','03001110000' from public.events where edition=2026;
create temp table earlier as select id from byes_private.observers where email='earlier@example.invalid';
grant select on earlier to authenticated;
select pg_temp.as_user(organizer) from observer_fixture;
set local role authenticated;
select set_config('test.completion',public.observer_identity(id)->>'completion_token',true) from earlier;
set local role service_role;
do $$ declare token text:=current_setting('test.completion'); begin
  assert public.register_observer('','','','B-form',current_setting('test.photo'),'2004-03-01',null,token)='invalid';
  assert public.register_observer('','other@example.invalid','','B-form',current_setting('test.photo'),'2004-03-01',null,token)='link_invalid';
  assert public.register_observer('','earlier@example.invalid','','B-form',current_setting('test.photo'),'2004-03-01',null,token)='received';
  assert public.register_observer('','earlier@example.invalid','','B-form',current_setting('test.photo'),'2004-03-01',null,token)='link_invalid';
end $$;
reset role;
update public.events set closes_at=now() where edition=2026;
set local role service_role;
do $$ begin
  assert public.register_observer('Sam','late@example.invalid','03000000000','CNIC',current_setting('test.photo'),'2005-01-01')='closed';
end $$;
reset role;
do $$ begin
  assert (select count(*)=3 and count(identity_ciphertext)=3 and count(photo_ciphertext)=3 from byes_private.observers);
  assert (select count(*)=1 from byes_private.observers where full_name='Earlier' and completion_code is null);
  assert (select count(*)=0 from public.applications);
end $$;
set local role authenticated;
do $$
declare f observer_fixture; entry jsonb; credit jsonb; pass jsonb; roster jsonb; other_id text;
begin
  assert not has_function_privilege('public.register_observer(text,text,text,text,text,text,text,text)','execute');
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
  assert not entry ?| array['document_type','photo','photo_ciphertext','birth_date','identity_ciphertext','completion_code'];
  assert public.observer_identity((entry->>'id')::uuid)=jsonb_build_object('document_type','CNIC',
    'photo',current_setting('test.photo'),'birth_date','2005-01-01','institution','Sample College');
  credit:=jsonb_build_object('id',entry->>'id','reference',' test-1 ','checked',true,'amount',2000);
  begin perform public.observer_admin('verify',credit); assert false;
    exception when raise_exception then assert sqlerrm='Observer action unavailable'; end;
  begin perform public.observer_admin('pass',credit); assert false;
    exception when raise_exception then assert sqlerrm='Observer action unavailable'; end;
  perform pg_temp.as_user(f.gate);
  begin perform public.observer_admission('search',entry->>'code'); assert false;
    exception when raise_exception then assert sqlerrm='Verified payment required'; end;
  perform pg_temp.as_user(f.finance);
  begin perform public.observer_identity((entry->>'id')::uuid); assert false;
    exception when raise_exception then assert sqlerrm='Observer access denied'; end;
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
  assert pass::text not like '%photo%';
  assert pass->>'token' like 'OBS-%' and pass->>'fee'='2000';
  assert pass=public.observer_admin('pass',credit);
  assert public.observer_admin('sent',credit)='true'::jsonb;
  assert public.observer_admin('list','{"stage":"sent"}')->>'total'='1';
  begin perform public.observer_admission('scan',pass->>'token'); assert false;
    exception when raise_exception then assert sqlerrm='Check-in permission required'; end;
  perform pg_temp.as_user(f.gate);
  roster:=public.observer_admission('scan',pass->>'token');
  assert roster::text not like '%photo%';
  assert roster=public.observer_admission('search',entry->>'code');
  assert roster->'members'->0->>'name'='Sam Example' and not (roster::text like '%@%');
  assert public.observer_admission('attend',entry->>'code',(entry->>'id')::uuid)->'members'->0->>'arrived' is not null;
  begin perform public.observer_admission('attend',entry->>'code',(entry->>'id')::uuid); assert false;
    exception when raise_exception then assert sqlerrm='Refresh attendance'; end;
end $$;
reset role;
do $$ begin assert (select count(*)=7 from byes_private.audit where action like 'observer.%'); end $$;
rollback;
