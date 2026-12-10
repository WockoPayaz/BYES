create table public.study_resources (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  description text not null default '' check (char_length(description) <= 1000),
  category text not null check (category in ('guide', 'rules', 'reference')),
  url text not null check (char_length(url) <= 2048 and url ~ '^https://[A-Za-z0-9.-]+([/?#][^[:space:]]*)?$'),
  published boolean not null default false
);

alter table public.study_resources enable row level security;
revoke all on public.study_resources from public, anon, authenticated;
grant select on public.study_resources to anon, authenticated;
grant insert (title, description, category, url, published),
      update (title, description, category, url, published)
  on public.study_resources to authenticated;

create policy study_resources_public_read on public.study_resources
  for select to anon, authenticated using (published);
create policy study_resources_staff_read on public.study_resources
  for select to authenticated using ((select byes_private.staff('academics_manager')));
create policy study_resources_staff_insert on public.study_resources
  for insert to authenticated with check ((select byes_private.staff('academics_manager')));
create policy study_resources_staff_update on public.study_resources
  for update to authenticated
  using ((select byes_private.staff('academics_manager')))
  with check ((select byes_private.staff('academics_manager')));
