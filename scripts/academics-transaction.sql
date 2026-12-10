begin;
set local plpgsql.check_asserts=on;
create temp table academic_fixture as select gen_random_uuid() manager, gen_random_uuid()::text||'.pdf' path;
grant select on academic_fixture to authenticated,anon;
insert into auth.users(id,email,email_confirmed_at) select manager,manager::text||'@example.invalid',now() from academic_fixture;
insert into byes_private.roles(user_id,role) select manager,'academics_manager' from academic_fixture;
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',manager,'aal','aal1')::text,true) from academic_fixture;
do $$ begin
  begin
    insert into public.itinerary_sessions(title,kind,session_date,start_time) values('QA session','QA',current_date,'12:00');
    raise exception 'Missing MFA gate';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims',jsonb_build_object('sub',manager,'aal','aal2')::text,true) from academic_fixture;
insert into public.study_resources(competition,title,category,pdf_path)
  select 'CartCraft','QA fixture','guide',path from academic_fixture;
insert into public.itinerary_sessions(title,kind,session_date,start_time) values('QA session','QA',current_date,'12:00');
do $$ begin
  begin
    update public.study_resources set published=true where pdf_path=(select path from academic_fixture);
    raise exception 'Missing PDF gate';
  exception when raise_exception then if sqlerrm <> 'Upload the PDF before publishing' then raise; end if; end;
end $$;
insert into storage.objects(bucket_id,name) select 'byes-study-pdfs',path from academic_fixture;
set local role anon;
do $$ begin
  assert not exists(select from public.study_resources where pdf_path=(select path from academic_fixture));
  assert not exists(select from storage.objects where name=(select path from academic_fixture));
  assert not exists(select from public.itinerary_sessions where title='QA session');
end $$;
set local role authenticated;
update public.study_resources set published=true where pdf_path=(select path from academic_fixture);
update public.itinerary_sessions set published=true where title='QA session';
set local role anon;
do $$ begin
  assert exists(select from public.study_resources where pdf_path=(select path from academic_fixture));
  assert exists(select from storage.objects where name=(select path from academic_fixture));
  assert exists(select from public.itinerary_sessions where title='QA session');
end $$;
set local role authenticated;
update public.study_resources set published=false where pdf_path=(select path from academic_fixture) and revision=1;
update public.itinerary_sessions set title='QA updated session',published=false where title='QA session' and revision=1;
set local role anon;
do $$ begin
  assert not exists(select from storage.objects where name=(select path from academic_fixture));
  assert not exists(select from public.itinerary_sessions where title='QA updated session');
end $$;
rollback;
