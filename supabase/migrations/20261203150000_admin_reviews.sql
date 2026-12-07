-- Pass 5 uses the original application row as the common lock for leaders and staff.
alter table byes_private.registration_details add column review_round int not null default 1;
alter table public.applications add column pricing_category text check(pricing_category in ('early','regular'));
update public.applications a set pricing_category=case when a.submitted_at<e.early_until then 'early' else 'regular' end
from public.events e where a.event_id=e.id and a.submitted_at is not null;

create function byes_private.stamp_submission() returns trigger language plpgsql set search_path='' as $$
begin
  if old.submitted_at is null and new.submitted_at is not null then
    select case when new.submitted_at<e.early_until then 'early' else 'regular' end into new.pricing_category
    from public.events e where e.id=new.event_id;
  elsif old.state='changes_required' and new.state in ('submitted','waitlisted') then
    update byes_private.registration_details set review_round=review_round+1 where team=new.id;
  end if;
  return new;
end $$;
create trigger submission_snapshot before update on public.applications for each row execute function byes_private.stamp_submission();

create table byes_private.member_reviews (
  member uuid not null references public.participants, round int not null, reviewer uuid not null,
  decision text not null check(decision in ('approved','correction','ineligible')), reason text not null,
  decided_at timestamptz not null default clock_timestamp(), primary key(member,round)
);
alter table byes_private.member_reviews enable row level security;
revoke all on byes_private.member_reviews from public,anon,authenticated;
-- Fixed slots may correct the identity fields of the member named in this
-- round's request. Older team-wide correction requests retain their workflow.
create function byes_private.check_corrected_identity() returns trigger language plpgsql set search_path='' as $$
begin
  if (old.full_name,old.birth_date) is distinct from (new.full_name,new.birth_date) and exists(
    select from public.applications a join byes_private.registration_details d on d.team=a.id
    join public.participants p on p.application_id=a.id
    join byes_private.member_reviews r on r.member=p.id and r.round=d.review_round
    where a.id=new.application_id and a.state='changes_required' and r.decision='correction' and p.id<>new.id)
  then raise exception 'Correct the named participant only'; end if;
  return new;
end $$;
create trigger check_corrected_identity before update of full_name,birth_date on public.participants
for each row execute function byes_private.check_corrected_identity();
alter table byes_private.audit add column reason text;
create function byes_private.immutable_history() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'Audit history is immutable'; end $$;
create trigger immutable_audit before update or delete or truncate on byes_private.audit
for each statement execute function byes_private.immutable_history();

alter table public.notifications add column application_id uuid references public.applications,
  add column participant_name text, add column reason text;
create index notifications_application on public.notifications(application_id,created_at);
create or replace function byes_private.record_state() returns trigger language plpgsql set search_path='' as $$
declare explanation text:=nullif(current_setting('byes.review_reason',true),'');
  affected text:=nullif(current_setting('byes.review_name',true),'');
begin
  if tg_op='INSERT' or old.state is distinct from new.state then
    insert into public.status_history(application_id,previous,current_state) values(new.id,old.state,new.state);
    insert into byes_private.audit(actor,action,target,reason) values(auth.uid(),'application.'||new.state::text,new.id,explanation);
    if new.state in ('waitlisted','changes_required','awaiting_payment','rejected','cancelled') or
       (old.state='waitlisted' and new.state='submitted') then
      insert into public.notifications(recipient,application_id,message_code,participant_name,reason)
      values(new.leader_id,new.id,case when old.state='waitlisted' and new.state='submitted' then 'promoted' else new.state::text end,affected,explanation);
    end if;
  end if;
  return null;
end $$;

-- Callers receive only their stage's cases. The aggregate seat ledger contains no personal details.
create view byes_private.case_index as
select a.id,a.event_id,a.leader_id,a.registration_id as code,d.name,a.state,
  a.submitted_at,a.pricing_category as pricing, a.unit_pkr,a.total_pkr,a.reserved,
  a.team_count,coalesce(a.team_count,(select count(*) from public.participants p where p.application_id=a.id)) as size,
  case when byes_private.staff('super_admin') or (byes_private.staff('registration_officer') and a.state in ('submitted','under_review','changes_required','waitlisted')) then
    (select p.full_name from public.participants p where p.application_id=a.id and p.is_leader) end as leader,
  a.updated_at::text||'/'||coalesce(d.revision,0)::text as version,coalesce(d.review_round,1) as round
from public.applications a left join byes_private.registration_details d on d.team=a.id
where byes_private.staff('super_admin')
  or (a.state in ('submitted','under_review','changes_required','waitlisted') and byes_private.staff('registration_officer'))
  or (a.state in ('awaiting_payment','payment_submitted','payment_changes_required','confirmed') and byes_private.staff('finance_officer'));
revoke all on byes_private.case_index from public,anon,authenticated;

create function byes_private.admin_read(operation text, params jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare e public.events; c byes_private.case_index; result jsonb; members jsonb; stats jsonb;
  review boolean:=byes_private.staff('registration_officer'); admin boolean:=byes_private.staff('super_admin');
  page_num int:=greatest(0,coalesce((params->>'page')::int,0)); sorting text:=coalesce(params->>'sort','oldest');
  q text:=lower(trim(coalesce(params->>'q','')));
begin
  if not (review or byes_private.staff('finance_officer')) then raise exception 'Staff access denied'; end if;
  select * into strict e from public.events where edition=2026;
  if operation='edition' then
    if not admin then raise exception 'Super administrator required'; end if;
    return jsonb_build_object('id',e.id,'enabled',e.registration_enabled,'version',e.updated_at::text);
  elsif operation='staff' then
    if not admin then raise exception 'Super administrator required'; end if;
    return (select coalesce(jsonb_agg(to_jsonb(s) order by email),'[]') from
      (select r.user_id as id,u.email,array_agg(r.role order by r.role) roles from byes_private.roles r
       join auth.users u on u.id=r.user_id group by r.user_id,u.email) s);
  elsif operation='detail' then
    select * into strict c from byes_private.case_index where id=(params->>'team')::uuid and event_id=e.id;
    if review and (admin or c.state in ('submitted','under_review','changes_required','waitlisted')) then
      select jsonb_agg(jsonb_build_object('id',p.id,'name',p.full_name,'dob',p.birth_date,'leader',p.is_leader,
        'institution',p.institution,'grade',p.grade,'enrollment',p.enrollment,'contact',case when p.is_leader then
          (select phone from byes_private.registration_details where team=c.id) else p.contact end,
        'age',extract(year from age((c.submitted_at at time zone e.timezone)::date,p.birth_date)),
        'kind',(select d.kind from byes_private.eligibility_documents d where d.participant_id=p.id and
          d.validated_at is not null and d.purge_requested_at is null and d.object_id is not null limit 1),
        'history',coalesce((select jsonb_agg(to_jsonb(r)-'member' order by r.round desc)
          from byes_private.member_reviews r where r.member=p.id),'[]')) order by p.position,p.id)
      into members from public.participants p where p.application_id=c.id;
    end if;
    return (to_jsonb(c)-'leader_id'-'event_id')||jsonb_build_object('independent',c.leader_id<>auth.uid(),
      'members',coalesce(members,'[]'),'waitlist',(select waitlist_enabled from byes_private.event_settings where event_id=e.id));
  elsif operation='summary' then
    -- Registration and super administrators can see anonymous edition-wide totals.
    select jsonb_build_object('applications',count(*),'participants',coalesce(sum(n),0),
      'pending',count(*) filter(where state in ('submitted','under_review')),
      'early',count(*) filter(where pricing_category='early'),'regular',count(*) filter(where pricing_category='regular'),
      'statuses',(select jsonb_object_agg(state,n) from (select state,count(*) n from public.applications
        where event_id=e.id and (review or state in ('awaiting_payment','payment_submitted','payment_changes_required','confirmed')) group by state) counts))
    into stats from (select a.*,coalesce(a.team_count,(select count(*) from public.participants p where p.application_id=a.id)) n
      from public.applications a where event_id=e.id and (review or state in ('awaiting_payment','payment_submitted','payment_changes_required','confirmed'))) cases;
    return stats||(select jsonb_build_object('confirmed',coalesce(sum(reserved) filter(where state='confirmed'),0),
      'reserved',coalesce(sum(reserved) filter(where state<>'confirmed'),0),'available',e.capacity-coalesce(sum(reserved),0))
      from public.applications where event_id=e.id);
  elsif operation not in ('list','export') or operation is null then raise exception 'Unknown read'; end if;

  with filtered as (
    select id,code,name,state,submitted_at,pricing,size,leader from byes_private.case_index
    where event_id=e.id and (q='' or strpos(lower(concat_ws(' ',name,code,id::text,leader)),q)>0)
      and (nullif(params->>'state','') is null or state::text=params->>'state')
      and (not coalesce((params->>'queue')::boolean,false) or state in ('submitted','under_review'))
      and (nullif(params->>'size','') is null or size=nullif(params->>'size','')::int)
      and (nullif(params->>'pricing','') is null or pricing=params->>'pricing')
      and (nullif(params->>'from','') is null or (submitted_at at time zone e.timezone)::date>=nullif(params->>'from','')::date)
      and (nullif(params->>'until','') is null or (submitted_at at time zone e.timezone)::date<=nullif(params->>'until','')::date)
  ), ordered as (
    select *,row_number() over(order by case when sorting='name' then lower(name) end,
      case when sorting='newest' then submitted_at end desc nulls last, submitted_at nulls last,id) as n from filtered
  )
  select jsonb_build_object('total',count(*),'rows',coalesce(jsonb_agg(
    case when operation='export' then to_jsonb(o)-'id'-'leader'-'n' else to_jsonb(o)-'n' end order by n)
    filter(where operation='export' or n between page_num::bigint*20+1 and page_num::bigint*20+20),'[]')) into result from ordered o;
  return result;
end $$;

create function byes_private.admin_decide(operation text, params jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare a public.applications; c byes_private.case_index; p public.participants; reason text:=trim(params->>'reason');
  team uuid:=(params->>'team')::uuid; next_team uuid; active_round int; edition_id uuid;
begin
  if not byes_private.staff('registration_officer') then raise exception 'Staff access denied'; end if;
  if params->'confirm' is distinct from 'true'::jsonb or coalesce(length(reason),0) not between 1 and 500 then raise exception 'Confirmation and reason required'; end if;
  select id into strict edition_id from public.events where edition=2026;
  if operation='promote' then perform 1 from public.events where id=edition_id for update; end if;
  select * into strict a from public.applications where id=team and event_id=edition_id for update;
  select * into strict c from byes_private.case_index where id=team;
  if c.version is distinct from params->>'version' then raise exception 'Application changed'; end if;
  if a.leader_id=auth.uid() then raise exception 'Independent officer required'; end if;
  insert into byes_private.registration_details(team) values(a.id) on conflict do nothing;
  active_round:=c.round;
  perform set_config('byes.review_reason',reason,true);
  if operation in ('approved','correction','ineligible','approve_team','reject') then
    if a.state not in ('submitted','under_review') then raise exception 'Review unavailable'; end if;
    if a.state='submitted' then perform byes_private.transition(team,'under_review'); end if;
    if operation in ('approved','correction','ineligible') then
      select * into strict p from public.participants where id=(params->>'member')::uuid and application_id=team;
      if operation='approved' and not exists(select from byes_private.eligibility_documents where participant_id=p.id
          and validated_at is not null and purge_requested_at is null and object_id is not null) then raise exception 'Document unavailable'; end if;
      insert into byes_private.member_reviews(member,round,reviewer,decision,reason) values(p.id,active_round,auth.uid(),operation,reason);
      insert into byes_private.audit(actor,action,target,reason) values(auth.uid(),'member.'||operation,p.id,reason);
      perform set_config('byes.review_name',p.full_name,true);
      if operation='correction' then perform byes_private.transition(team,'changes_required');
      elsif operation='ineligible' then perform byes_private.transition(team,'rejected'); end if;
    elsif operation='approve_team' then
      if a.team_count is null or a.team_count<>(select count(*) from public.participants p2 join byes_private.member_reviews r
        on r.member=p2.id and r.round=active_round and r.decision='approved' where p2.application_id=team and
        exists(select from byes_private.eligibility_documents d where d.participant_id=p2.id and d.validated_at is not null and d.object_id is not null and d.purge_requested_at is null))
        then raise exception 'Verify every participant first'; end if;
      perform byes_private.transition(team,'awaiting_payment');
    else perform byes_private.transition(team,'rejected'); end if;
  elsif operation='cancel' and byes_private.staff('super_admin') then perform byes_private.transition(team,'cancelled');
  elsif operation='promote' and a.state='waitlisted' then
    next_team:=byes_private.promote_next(edition_id);
    if next_team is distinct from team then raise exception 'Oldest whole team must fit'; end if;
  else raise exception 'Action unavailable'; end if;
  update byes_private.registration_details d set revision=d.revision+1 where d.team=a.id;
  perform set_config('byes.review_reason','',true);
  perform set_config('byes.review_name','',true);
end $$;

create function byes_private.admin_role(target uuid, assignment public.staff_role, enabled boolean, expected public.staff_role[], reason text, confirmed boolean)
returns void language plpgsql security definer set search_path='' as $$
declare existing public.staff_role[];
begin
  if not byes_private.staff('super_admin') then raise exception 'Super administrator required'; end if;
  lock table byes_private.roles in exclusive mode;
  if not byes_private.staff('super_admin') or target=auth.uid() then raise exception 'Independent super administrator required'; end if;
  if confirmed is not true or coalesce(length(trim(reason)),0) not between 1 and 500 or enabled is null then raise exception 'Confirmation and reason required'; end if;
  if not exists(select from auth.users where id=target and email_confirmed_at is not null) then raise exception 'Verified account required'; end if;
  select coalesce(array_agg(role order by role),'{}') into existing from byes_private.roles where user_id=target;
  if existing is distinct from expected or (assignment=any(existing))=enabled then raise exception 'Assignment changed'; end if;
  if enabled then insert into byes_private.roles(user_id,role) values(target,assignment);
  else
    if assignment='super_admin' and (select count(*) from byes_private.roles where role='super_admin')<=1 then raise exception 'Last super administrator'; end if;
    delete from byes_private.roles where user_id=target and role=assignment;
  end if;
  insert into byes_private.audit(actor,action,target,reason) values(auth.uid(),
    'role.'||case when enabled then 'grant.' else 'revoke.' end||assignment::text,target,trim(reason));
end $$;

create function public.admin_read(operation text, params jsonb default '{}') returns jsonb language sql stable security invoker set search_path='' as $$
 select byes_private.admin_read(operation,params) $$;
create function public.admin_decide(operation text, params jsonb) returns void language sql security invoker set search_path='' as $$
 select byes_private.admin_decide(operation,params) $$;
create or replace function byes_private.set_registration(edition_id uuid, enabled boolean) returns void language plpgsql security definer set search_path='' as $$
begin
  if not byes_private.staff('super_admin') then raise exception 'Super administrator with MFA required'; end if;
  update public.events set registration_enabled=enabled where id=edition_id;
  if not found then raise exception 'Unknown edition'; end if;
  insert into byes_private.audit(actor,action,target,reason) values(auth.uid(),
    case when enabled then 'registration.opened' else 'registration.closed' end,edition_id,nullif(current_setting('byes.review_reason',true),''));
end $$;
create function byes_private.admin_registration(enabled boolean, version text, reason text, confirmed boolean)
returns void language plpgsql security definer set search_path='' as $$
declare e public.events;
begin
  if not byes_private.staff('super_admin') then raise exception 'Super administrator required'; end if;
  if confirmed is not true or coalesce(length(trim(reason)),0) not between 1 and 500 or enabled is null then raise exception 'Confirmation and reason required'; end if;
  select * into strict e from public.events where edition=2026 for update;
  if e.updated_at::text is distinct from version or e.registration_enabled=enabled then raise exception 'Edition changed'; end if;
  perform set_config('byes.review_reason',trim(reason),true);
  perform byes_private.set_registration(e.id,enabled);
  perform set_config('byes.review_reason','',true);
end $$;
create function public.admin_registration(enabled boolean,version text,reason text,confirmed boolean) returns void language sql security invoker set search_path='' as $$
 select byes_private.admin_registration(enabled,version,reason,confirmed) $$;
create function public.admin_role(target uuid,assignment public.staff_role,enabled boolean,expected public.staff_role[],reason text,confirmed boolean)
returns void language sql security invoker set search_path='' as $$ select byes_private.admin_role(target,assignment,enabled,expected,reason,confirmed) $$;

-- The worker verifies this exact bearer with Auth before passing its signed sub and aal.
-- API callers cannot invoke this bridge or receive its object key.
create function byes_private.review_proof(person uuid,verified_actor uuid,verified_aal text) returns uuid
language plpgsql security definer set search_path='' as $$
declare doc uuid;
begin
  if verified_aal is distinct from 'aal2' or verified_actor is null then raise exception 'MFA required'; end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',verified_actor,'aal',verified_aal)::text,true);
  if not byes_private.staff('registration_officer') then raise exception 'Staff access denied'; end if;
  select d.id into strict doc from byes_private.eligibility_documents d join public.participants p on p.id=d.participant_id
    join public.applications a on a.id=p.application_id where p.id=person and a.leader_id<>verified_actor
    and a.state in ('submitted','under_review','changes_required') and d.validated_at is not null and d.purge_requested_at is null and d.object_id is not null;
  return byes_private.authorize_file('byes-age-proofs',doc);
end $$;
create function public.review_proof(person uuid,verified_actor uuid,verified_aal text) returns uuid language sql security invoker set search_path='' as $$
 select byes_private.review_proof(person,verified_actor,verified_aal) $$;
do $$ declare f regprocedure; begin
 foreach f in array array['byes_private.admin_read(text,jsonb)'::regprocedure,'public.admin_read(text,jsonb)'::regprocedure,
 'byes_private.admin_decide(text,jsonb)'::regprocedure,'public.admin_decide(text,jsonb)'::regprocedure,
 'byes_private.admin_registration(boolean,text,text,boolean)'::regprocedure,'public.admin_registration(boolean,text,text,boolean)'::regprocedure,
 'byes_private.admin_role(uuid,public.staff_role,boolean,public.staff_role[],text,boolean)'::regprocedure,
 'public.admin_role(uuid,public.staff_role,boolean,public.staff_role[],text,boolean)'::regprocedure] loop
   execute format('revoke all on function %s from public,anon,authenticated',f);
   execute format('grant execute on function %s to authenticated',f);
 end loop;
end $$;
revoke all on function byes_private.check_corrected_identity(),byes_private.stamp_submission(),byes_private.immutable_history(),public.review_proof(uuid,uuid,text),byes_private.review_proof(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.review_proof(uuid,uuid,text),byes_private.review_proof(uuid,uuid,text) to service_role;

create or replace function public.registration(action text, expected integer default null, payload jsonb default '{}')
returns jsonb language plpgsql security invoker set search_path='' as $$
declare snapshot jsonb; notices jsonb;
begin
  snapshot:=byes_private.registration(action,expected,payload);
  select jsonb_agg(jsonb_build_object('id',id,'at',created_at,'code',message_code,'member',participant_name,'reason',reason)
    order by created_at desc,id) into notices from public.notifications
    where recipient=auth.uid() and application_id=(snapshot->'application'->>'team')::uuid;
  return snapshot||jsonb_build_object('notices',coalesce(notices,'[]'));
end $$;
