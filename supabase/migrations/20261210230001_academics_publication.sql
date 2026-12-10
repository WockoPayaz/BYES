alter table public.study_resources
  alter column url drop not null,
  add column competition text check (competition in ('Investomania','Marketing Madness','CartCraft')),
  add column pdf_path text unique check (pdf_path ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}[.]pdf$'),
  add column revision integer not null default 0,
  add constraint study_resource_source check (num_nonnulls(url,pdf_path) = 1);
grant insert (competition,pdf_path), update (competition,pdf_path) on public.study_resources to authenticated;

create table public.itinerary_sessions (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 160),
  session_date date not null,
  start_time time(0) not null,
  kind text not null check (length(trim(kind)) between 1 and 80),
  published boolean not null default false,
  revision integer not null default 0
);
alter table public.itinerary_sessions enable row level security;
revoke all on public.itinerary_sessions from public,anon,authenticated;
grant select on public.itinerary_sessions to anon,authenticated;
grant insert (title,session_date,start_time,kind,published), update (title,session_date,start_time,kind,published)
  on public.itinerary_sessions to authenticated;
create policy itinerary_public on public.itinerary_sessions for select to anon,authenticated using (published);
create policy itinerary_staff on public.itinerary_sessions for all to authenticated
  using ((select byes_private.staff('academics_manager'))) with check ((select byes_private.staff('academics_manager')));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values ('byes-study-pdfs','byes-study-pdfs',false,5242880,array['application/pdf']);
-- Row visibility also governs access to the corresponding private object.
create policy study_pdf_read on storage.objects for select to anon,authenticated
  using (bucket_id='byes-study-pdfs' and exists(select from public.study_resources r where r.pdf_path=name));
create policy study_pdf_read_guard on storage.objects as restrictive for select to anon,authenticated
  using (bucket_id<>'byes-study-pdfs' or exists(select from public.study_resources r where r.pdf_path=name));
create policy study_pdf_upload on storage.objects for insert to authenticated
  with check (bucket_id='byes-study-pdfs' and (select byes_private.staff('academics_manager'))
    and exists(select from public.study_resources r where r.pdf_path=name and not r.published));
create policy study_pdf_upload_guard on storage.objects as restrictive for insert to authenticated
  with check (bucket_id<>'byes-study-pdfs' or ((select byes_private.staff('academics_manager'))
    and exists(select from public.study_resources r where r.pdf_path=name and not r.published)));
create policy study_pdf_no_anon_insert on storage.objects as restrictive for insert to anon with check (bucket_id<>'byes-study-pdfs');
create policy study_pdf_immutable on storage.objects as restrictive for update to anon,authenticated
  using (bucket_id<>'byes-study-pdfs') with check (bucket_id<>'byes-study-pdfs');
create policy study_pdf_keep on storage.objects as restrictive for delete to anon,authenticated using (bucket_id<>'byes-study-pdfs');

create function byes_private.academic_revision() returns trigger language plpgsql set search_path='' as $$
begin
  if tg_op='INSERT' then
    if new.published then raise exception 'Save a draft before publishing'; end if;
  else
    if new.published and (to_jsonb(new)-'published') is distinct from (to_jsonb(old)-'published') then
      raise exception 'Save edits as a draft before publishing';
    end if;
    new.revision := old.revision + 1;
  end if;
  return new;
end $$;
create trigger academic_revision before insert or update on public.study_resources
  for each row execute function byes_private.academic_revision();
create trigger itinerary_revision before insert or update on public.itinerary_sessions
  for each row execute function byes_private.academic_revision();
create function byes_private.validate_resource_publication() returns trigger language plpgsql set search_path='' as $$
begin
  if new.competition is null then raise exception 'Choose a competition'; end if;
  if new.pdf_path is not null and not exists(select from storage.objects where bucket_id='byes-study-pdfs' and name=new.pdf_path) then
    raise exception 'Upload the PDF before publishing';
  end if;
  return new;
end $$;
create trigger validate_resource_publication before update on public.study_resources
  for each row when (new.published) execute function byes_private.validate_resource_publication();
