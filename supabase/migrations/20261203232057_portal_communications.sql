alter table public.notifications add column read_at timestamptz, add column title text;
create table byes_private.announcements (
 id uuid primary key default gen_random_uuid(), event_id uuid not null references public.events,
 audience text not null check(audience in ('all','eligibility','payment','confirmed','team')),
 team uuid references public.applications, title text not null, body text not null, author uuid not null,
 created_at timestamptz not null default clock_timestamp(), published_at timestamptz
);
alter table public.notifications add column announcement uuid references byes_private.announcements;
create unique index announcement_recipient_once on public.notifications(announcement,recipient) where announcement is not null;
create table byes_private.mail_outbox (
 notice uuid primary key references public.notifications on delete cascade, kind text not null,
 status text not null default 'held' check(status in ('held','queued','sending','accepted','failed')),
 attempts int not null default 0, due timestamptz not null default now(), started timestamptz, lease uuid
);
create index mail_due on byes_private.mail_outbox(due) where status in ('queued','sending');
create table byes_private.mail_settings(enabled boolean primary key check(enabled));
alter table byes_private.mail_settings enable row level security;
alter table byes_private.mail_outbox enable row level security;
alter table byes_private.announcements enable row level security;
revoke all on byes_private.mail_settings,byes_private.mail_outbox,byes_private.announcements from public,anon,authenticated;

create function byes_private.enqueue_notice() returns trigger language plpgsql set search_path='' security definer as $$
begin
 insert into byes_private.mail_outbox(notice,kind,status) values(new.id,
 case when new.message_code='rejected' and exists(select from byes_private.payments where application_id=new.application_id) then 'payment_rejected' else new.message_code end,
 case when exists(select from byes_private.mail_settings) then 'queued' else 'held' end);
 return null;
end $$;
create trigger enqueue_notice after insert on public.notifications for each row execute function byes_private.enqueue_notice();
-- Pass 5 emits promotion and eligibility decisions. Pass 6 emits finance reviews.
create function byes_private.submission_notice() returns trigger language plpgsql set search_path='' as $$
begin
 if old.state<>new.state and ((new.state='submitted' and old.state<>'waitlisted') or new.state in ('under_review','payment_submitted')) then
 insert into public.notifications(recipient,application_id,message_code) values(new.leader_id,new.id,new.state::text);
 end if;return null;
end $$;
create trigger submission_notice after update of state on public.applications for each row execute function byes_private.submission_notice();
create function byes_private.refund_notice() returns trigger language plpgsql set search_path='' as $$
begin
 insert into public.notifications(recipient,application_id,message_code)
 select a.leader_id,a.id,'refund' from byes_private.payments p join public.applications a on a.id=p.application_id where p.id=new.payment;
 return null;
end $$;
create trigger refund_notice after insert on byes_private.exceptional_refunds for each row execute function byes_private.refund_notice();

create function byes_private.portal_action(operation text, args jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.applications; result jsonb;
begin
 select * into strict a from public.applications where id=(args->>'team')::uuid and leader_id=auth.uid();
 if operation in ('read','unread','read_all') then
 update public.notifications set read_at=case when operation<>'unread' then coalesce(read_at,clock_timestamp()) end
 where application_id=a.id and recipient=auth.uid() and (operation='read_all' or id=(args->>'id')::uuid);
 return 'true';
 elsif operation='confirmation' and a.state='confirmed' then
 select jsonb_build_object('event',e.name,'edition',e.edition,'team',d.name,'registration',a.registration_id,'participants',a.team_count,
 'fee',a.total_pkr,'confirmed',(select max(created_at) from public.status_history where application_id=a.id and current_state='confirmed'))
 into result from public.events e join byes_private.registration_details d on d.team=a.id where e.id=a.event_id;
 return result;
 elsif operation='verification' then
 select coalesce(jsonb_object_agg(r.member,r.decision),'{}') into result from byes_private.member_reviews r
 join public.participants p on p.id=r.member join byes_private.registration_details d on d.team=p.application_id and r.round=d.review_round where d.team=a.id;
 return result;
 end if;raise exception 'Action unavailable';
end $$;

create or replace function public.registration(action text,expected integer default null,payload jsonb default '{}') returns jsonb language plpgsql security invoker set search_path='' as $$
declare snapshot jsonb; notices jsonb; team uuid;
begin
 snapshot:=byes_private.registration(action,expected,payload);team:=(snapshot->'application'->>'team')::uuid;
 select jsonb_agg(jsonb_build_object('id',id,'at',created_at,'code',message_code,'member',participant_name,'reason',reason,'read',read_at,'title',title)
 order by created_at desc,id) into notices from public.notifications where recipient=auth.uid() and application_id=team;
 return snapshot||jsonb_build_object('notices',coalesce(notices,'[]'),'verification',case when team is not null then byes_private.portal_action('verification',jsonb_build_object('team',team)) end);
end $$;

create function byes_private.audience(d byes_private.announcements) returns setof public.applications language sql stable set search_path='' as $$
 select a.* from public.applications a where a.event_id=d.event_id and case d.audience when 'all' then a.submitted_at is not null
 when 'eligibility' then a.state in ('submitted','under_review') when 'payment' then a.state in ('awaiting_payment','payment_changes_required')
 when 'confirmed' then a.state='confirmed' when 'team' then a.id=d.team end
$$;
create function byes_private.communications(operation text,args jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare d byes_private.announcements; eid uuid; result jsonb; count_sent int;
begin
 if not byes_private.staff('super_admin') then raise exception 'Super Admin required'; end if;
 select id into strict eid from public.events where edition=2026;
 if operation='list' then
 select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]') into result from (
 select a.*, (select count(*) from public.notifications n where n.announcement=a.id) as recipients,
 (select jsonb_object_agg(status,num) from (select m.status,count(*) num from public.notifications n join byes_private.mail_outbox m on m.notice=n.id where n.announcement=a.id group by m.status) g) as delivery,
 (select jsonb_agg(jsonb_build_object('action',action,'at',created_at,'actor',actor) order by created_at) from byes_private.audit where target=a.id) as history
 from byes_private.announcements a where event_id=eid) x;return result;
 elsif operation='draft' then
 if coalesce(length(trim(args->>'title')),0) not between 1 and 140 or coalesce(length(trim(args->>'body')),0) not between 1 and 3000 then raise exception 'Title and message required';end if;
 insert into byes_private.announcements(event_id,audience,team,title,body,author) values(eid,args->>'audience',
 case when args->>'audience'='team' then (select id from public.applications where event_id=eid and registration_id=trim(args->>'code')) end,
 trim(args->>'title'),trim(args->>'body'),auth.uid()) returning * into d;
 if d.audience='team' and d.team is null then raise exception 'Unknown registration ID';end if;
 insert into byes_private.audit(actor,action,target) values(auth.uid(),'announcement.draft',d.id);return to_jsonb(d.id);
 end if;
 select * into strict d from byes_private.announcements where id=(args->>'id')::uuid and event_id=eid for update;
 if operation='preview' then return to_jsonb((select count(*) from byes_private.audience(d)));end if;
 if operation is distinct from 'publish' or args->'confirm' is distinct from 'true'::jsonb then raise exception 'Confirm publication';end if;
 if d.published_at is null then
 insert into public.notifications(recipient,application_id,message_code,title,reason,announcement)
 select leader_id,id,'announcement',d.title,d.body,d.id from byes_private.audience(d);
 get diagnostics count_sent=row_count;
 if count_sent=0 or count_sent is distinct from (args->>'count')::int then raise exception 'Refresh recipient count';end if;
 update byes_private.announcements set published_at=clock_timestamp() where id=d.id;
 insert into byes_private.audit(actor,action,target) values(auth.uid(),'announcement.publish',d.id);
 end if;return 'true';
end $$;

create function byes_private.mail_job(operation text,args jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare m byes_private.mail_outbox; email text;
begin
 if operation='claim' then
 if not exists(select from byes_private.mail_settings) then return null; end if;
 update byes_private.mail_outbox set status='failed',lease=null where status in ('queued','sending') and due<=now() and (started<now()-interval '22 hours' or attempts>=8);
 select * into m from byes_private.mail_outbox where status in ('queued','sending') and due<=now() order by due,notice limit 1 for update skip locked;
 if not found then return null;end if;
 select u.email into email from auth.users u join public.notifications n on n.recipient=u.id where n.id=m.notice and u.email_confirmed_at is not null;
 if email is null then update byes_private.mail_outbox set status='failed' where notice=m.notice;return null;end if;
 update byes_private.mail_outbox set status='sending',attempts=attempts+1,started=coalesce(started,now()),due=now()+interval '2 minutes',lease=gen_random_uuid() where notice=m.notice returning * into m;
 return jsonb_build_object('id',m.notice,'lease',m.lease,'email',email,'kind',m.kind);
 end if;
 if operation not in ('accepted','retry','failed') then raise exception 'Unknown operation';end if;
 update byes_private.mail_outbox set status=case operation when 'retry' then 'queued' else operation end,
 due=now()+make_interval(secs=>greatest(2^attempts::int*30,least(86400,coalesce((args->>'delay')::int,0)))::int),lease=null
 where notice=(args->>'id')::uuid and lease=(args->>'lease')::uuid and status='sending';
 return to_jsonb(found);
end $$;

do $$ declare name text; role_name text;begin
 foreach name in array array['portal_action','communications','mail_job'] loop
 role_name:=case when name='mail_job' then 'service_role' else 'authenticated' end;
 execute format('create function public.%I(operation text,args jsonb default ''{}'') returns jsonb language sql security invoker set search_path='''' as %L',name,format('select byes_private.%I(operation,args)',name));
 execute format('revoke all on function public.%I(text,jsonb),byes_private.%I(text,jsonb) from public,anon,authenticated',name,name);
 execute format('grant execute on function public.%I(text,jsonb),byes_private.%I(text,jsonb) to %I',name,name,role_name);
 end loop;
end $$;
revoke all on function byes_private.audience(byes_private.announcements),byes_private.submission_notice(),byes_private.refund_notice(),byes_private.enqueue_notice() from public,anon,authenticated;
