create schema byes_private;
revoke all on schema byes_private from public, anon, authenticated;
create type public.staff_role as enum ('super_admin','registration_officer','finance_officer','academics_manager','content_manager','event_staff');
create type public.application_state as enum ('draft','submitted','under_review','changes_required','rejected','awaiting_payment','payment_submitted','payment_changes_required','confirmed','cancelled','waitlisted');

create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
create function byes_private.create_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into public.profiles(id) values(new.id); return new; end $$;
create trigger byes_profile after insert on auth.users for each row execute function byes_private.create_profile();
insert into public.profiles(id) select id from auth.users on conflict do nothing;
create table byes_private.roles (
 user_id uuid references public.profiles on delete cascade, role public.staff_role not null,
 created_at timestamptz not null default now(), primary key(user_id,role)
);
create table public.events (
 id uuid primary key default gen_random_uuid(), edition int not null unique, name text not null,
 registration_enabled boolean not null default false, opens_at timestamptz,
 early_until timestamptz not null, closes_at timestamptz not null,
 early_pkr integer not null check(early_pkr>=0), regular_pkr integer not null check(regular_pkr>=early_pkr),
 capacity int not null check(capacity>0), min_team int not null check(min_team>0),
 max_team int not null check(max_team>=min_team), max_age int not null check(max_age>=0),
 timezone text not null, contact text, check(early_until<=closes_at),
 check(opens_at is null or opens_at<closes_at)
);
insert into public.events(edition,name,early_until,closes_at,early_pkr,regular_pkr,capacity,min_team,max_team,max_age,timezone,contact)
 values(2026,'Balochistan Youth Entrepreneurship Summit','2026-12-16 00:00+05','2026-12-18 00:00+05',2500,3000,250,3,5,19,'Asia/Karachi','@balochistanyes');
create table byes_private.event_settings (
 event_id uuid primary key references public.events on delete restrict, payment_instructions text,
 reservation_policy text not null default 'on_submission' check(reservation_policy in ('on_submission','paused')),
 waitlist_enabled boolean not null default false
);
insert into byes_private.event_settings(event_id) select id from public.events where edition=2026;
create sequence byes_private.team_numbers;
create table public.applications (
 id uuid primary key default gen_random_uuid(), event_id uuid not null references public.events on delete restrict,
 leader_id uuid not null references public.profiles on delete restrict, state public.application_state not null default 'draft',
 registration_id text unique, submitted_at timestamptz, unit_pkr int check(unit_pkr>=0),
 team_count int check(team_count>0), total_pkr bigint generated always as (team_count::bigint * unit_pkr) stored,
 reserved int not null default 0 check(reserved>=0 and (reserved=0 or reserved=team_count)),
 unique(event_id,leader_id)
);
create index applications_leader on public.applications(leader_id);
create table public.participants (
 id uuid primary key default gen_random_uuid(), application_id uuid not null references public.applications on delete restrict,
 full_name text not null check(length(trim(full_name)) between 1 and 160),
 birth_date date not null, is_leader boolean not null default false, institution text
);
create unique index one_leader on public.participants(application_id) where is_leader;
create index participants_application on public.participants(application_id);
create table byes_private.eligibility_documents (
 id uuid primary key default gen_random_uuid(), participant_id uuid not null references public.participants on delete restrict,
 kind text not null check(kind in ('CNIC','B-form','passport')), object_id uuid unique default gen_random_uuid(),
 validated_at timestamptz, purge_requested_at timestamptz, deleted_at timestamptz,
 check ((deleted_at is null) = (object_id is not null))
);
create index documents_participant on byes_private.eligibility_documents(participant_id);
create table byes_private.payments (
 id uuid primary key default gen_random_uuid(), application_id uuid not null references public.applications on delete restrict,
 receipt_id uuid not null unique default gen_random_uuid(), validated_at timestamptz, created_at timestamptz not null default now()
);
create index payments_app on byes_private.payments(application_id);
create table public.status_history (
 id uuid primary key default gen_random_uuid(), application_id uuid not null references public.applications on delete restrict,
 previous public.application_state, current_state public.application_state not null, created_at timestamptz not null default now()
);
create index history_app on public.status_history(application_id);
create table byes_private.reviews (
 id uuid primary key default gen_random_uuid(), application_id uuid not null references public.applications on delete restrict,
 payment_id uuid references byes_private.payments on delete restrict,
 reviewer uuid not null references public.profiles on delete restrict, outcome public.application_state not null,
 created_at timestamptz not null default now()
);
create table public.notifications (
 id uuid primary key default gen_random_uuid(), recipient uuid not null references public.profiles on delete cascade,
 message_code text not null, created_at timestamptz not null default now()
);
create index notifications_recipient on public.notifications(recipient);
create table byes_private.audit (
 id uuid primary key default gen_random_uuid(), actor uuid, action text not null, target uuid not null,
 created_at timestamptz not null default clock_timestamp()
);
create function byes_private.touch() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=clock_timestamp(); return new; end $$;
do $$ declare t regclass; begin
 foreach t in array array['public.events'::regclass,'public.applications'::regclass,'public.participants'::regclass,'byes_private.event_settings'::regclass,'byes_private.eligibility_documents'::regclass] loop
 execute format('alter table %s add created_at timestamptz not null default now(), add updated_at timestamptz not null default now()',t);
 execute format('create trigger byes_touch before update on %s for each row execute function byes_private.touch()',t);
 end loop;
end $$;
create function public.my_staff_roles() returns setof public.staff_role language sql stable security definer set search_path='' as $$
 select role from byes_private.roles where user_id=(select auth.uid()) and (select auth.jwt()->>'aal')='aal2'
$$;
create function byes_private.staff(required public.staff_role) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from public.my_staff_roles() r where r in (required,'super_admin'))
$$;
do $$ declare t text; begin
 foreach t in array array['public.profiles','public.events','public.applications','public.participants','public.status_history','public.notifications','byes_private.roles','byes_private.event_settings','byes_private.eligibility_documents','byes_private.reviews','byes_private.payments','byes_private.audit'] loop
 execute 'alter table '||t||' enable row level security';
 execute 'revoke all on '||t||' from public,anon,authenticated';
 end loop;
end $$;
grant select on public.events to anon, authenticated;
create policy edition_read on public.events for select to anon,authenticated using(true);
grant select on public.profiles,public.applications,public.participants,public.status_history,public.notifications to authenticated;
create policy own_profile on public.profiles for select to authenticated using(id=(select auth.uid()));
create policy application_read on public.applications for select to authenticated using(leader_id=(select auth.uid()) or byes_private.staff('registration_officer') or byes_private.staff('finance_officer'));
create policy roster_read on public.participants for select to authenticated using(exists(select 1 from public.applications a where a.id=application_id and (a.leader_id=(select auth.uid()) or byes_private.staff('registration_officer'))));
create policy history_read on public.status_history for select to authenticated using(exists(select 1 from public.applications a where a.id=application_id));
create policy notification_read on public.notifications for select to authenticated using(recipient=(select auth.uid()));
revoke all on function public.my_staff_roles() from public,anon,authenticated;
grant execute on function public.my_staff_roles() to authenticated;
revoke all on all functions in schema byes_private from public,anon,authenticated;
grant usage on schema byes_private to authenticated;
grant execute on function byes_private.staff(public.staff_role) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('byes-age-proofs','byes-age-proofs',false,2097152,array['image/jpeg','image/png']),
 ('byes-payment-receipts','byes-payment-receipts',false,2097152,array['image/jpeg','image/png']);
-- Even unrelated permissive policies cannot enable these collections in Pass 3.
create policy byes_sealed_objects on storage.objects as restrictive for all to anon,authenticated
 using(bucket_id not in ('byes-age-proofs','byes-payment-receipts'))
 with check(bucket_id not in ('byes-age-proofs','byes-payment-receipts'));
