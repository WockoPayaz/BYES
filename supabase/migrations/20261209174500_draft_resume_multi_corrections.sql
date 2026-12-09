-- Persist wizard stage; queue multiple member corrections before returning an application.
alter table byes_private.registration_details add column resume_step integer check(resume_step between 0 and 3);
CREATE OR REPLACE FUNCTION byes_private.admin_decide(operation text, params jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a public.applications; c byes_private.case_index; p public.participants; reason text:=trim(params->>'reason');
  team uuid:=(params->>'team')::uuid; next_team uuid; active_round int; edition_id uuid; correction_row record;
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
  if operation in ('approved','correction','ineligible','approve_team','reject','send_corrections') then
    if a.state not in ('submitted','under_review') and not (a.state='changes_required' and operation='correction') then raise exception 'Review unavailable'; end if;
    if a.state='submitted' then perform byes_private.transition(team,'under_review'); end if;
    if operation in ('approved','correction','ineligible') then
      select * into strict p from public.participants where id=(params->>'member')::uuid and application_id=team;
      if operation='approved' and not exists(select from byes_private.eligibility_documents where participant_id=p.id
          and validated_at is not null and purge_requested_at is null and object_id is not null) then raise exception 'Document unavailable'; end if;
      insert into byes_private.member_reviews(member,round,reviewer,decision,reason) values(p.id,active_round,auth.uid(),operation,reason);
      insert into byes_private.audit(actor,action,target,reason) values(auth.uid(),'member.'||operation,p.id,reason);
      perform set_config('byes.review_name',p.full_name,true);
      if operation='correction' then
        if a.state='changes_required' then
          insert into public.notifications(recipient,application_id,message_code,participant_name,reason) values(a.leader_id,a.id,'changes_required',p.full_name,reason);
        end if;
      elsif operation='ineligible' then perform byes_private.transition(team,'rejected'); end if;
    elsif operation='send_corrections' then
      if not exists(select 1 from byes_private.member_reviews mr join public.participants m on m.id=mr.member where m.application_id=team and mr.round=active_round and mr.decision='correction') then raise exception 'No corrections recorded'; end if;
      perform set_config('byes.review_reason','Review all participant correction requests below.',true);
      perform set_config('byes.review_name','',true);
      perform byes_private.transition(team,'changes_required');
      update byes_private.registration_details set resume_step=1 where registration_details.team=a.id;
      for correction_row in select m.full_name,mr.reason from public.participants m join byes_private.member_reviews mr on mr.member=m.id where m.application_id=team and mr.round=active_round and mr.decision='correction' order by m.position loop
        insert into public.notifications(recipient,application_id,message_code,participant_name,reason) values(a.leader_id,a.id,'changes_required',correction_row.full_name,correction_row.reason);
      end loop;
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
end $function$;

CREATE OR REPLACE FUNCTION byes_private.check_corrected_identity()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if (old.full_name,old.birth_date) is distinct from (new.full_name,new.birth_date) and exists(
    select from public.applications a join byes_private.registration_details d on d.team=a.id
    join public.participants p on p.application_id=a.id
    join byes_private.member_reviews r on r.member=p.id and r.round=d.review_round
    where a.id=new.application_id and a.state='changes_required' and r.decision='correction'  ) and not exists(select 1 from byes_private.member_reviews r join byes_private.registration_details d on d.team=new.application_id where r.member=new.id and r.round=d.review_round and r.decision='correction')
  then raise exception 'Correct the named participant only'; end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION byes_private.registration_data(action text, expected integer, payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  owner_id uuid:=auth.uid(); email_address text; e public.events; a public.applications;
  d byes_private.registration_details; members jsonb; item jsonb; roster jsonb; timeline jsonb; corrections jsonb;
  n integer; idx integer; person uuid; entry public.participants;
begin
  select u.email into email_address from auth.users u where u.id=owner_id and u.email_confirmed_at is not null;
  if email_address is null then raise exception 'Verified account required'; end if;
  select * into strict e from public.events where edition=2026;
  if action='start' then
    if not byes_private.accepting(e) then raise exception 'Registration closed'; end if;
    insert into public.applications(event_id,leader_id) values(e.id,owner_id) on conflict do nothing;
  elsif action not in ('read','save','submit','step') or action is null then raise exception 'Unknown operation';
  end if;
  select * into a from public.applications where event_id=e.id and leader_id=owner_id for update;
  if action='start' then
    insert into byes_private.registration_details(team) values(a.id) on conflict do nothing;
    if found then
      insert into public.participants(application_id,position,is_leader)
        select a.id,i,i=1 from generate_series(1,e.min_team) i;
    end if;
  end if;
  select * into d from byes_private.registration_details where team=a.id;
  if action='step' then
    if a.id is null or a.id::text is distinct from payload->>'team' or a.state not in ('draft','changes_required') or not byes_private.accepting(e) then raise exception 'Draft unavailable'; end if;
    if d.revision is distinct from expected then raise exception 'Draft changed'; end if;
    if coalesce(payload->>'step','') not in ('0','1','2','3') then raise exception 'Invalid step'; end if;
    update byes_private.registration_details set resume_step=(payload->>'step')::int where team=a.id;
  end if;
  if action in ('save','submit') then
    if a.id is null then raise exception 'Draft unavailable'; end if;
    if action='submit' and a.submitted_at is not null and a.state<>'changes_required' then
      null; -- A lost response can be replayed, including after closure.
    else
      if a.state not in ('draft','changes_required') then raise exception 'Application locked'; end if;
      if not byes_private.accepting(e) then raise exception 'Registration closed'; end if;
      if d.revision is distinct from expected then raise exception 'Draft changed'; end if;
      if action='save' then
        members:=payload->'members';
        if jsonb_typeof(members) is distinct from 'array' or octet_length(payload::text)>16000 then raise exception 'Invalid draft'; end if;
        n:=jsonb_array_length(members);
        if n not between e.min_team and e.max_team or (a.team_count is not null and n<>a.team_count) then raise exception 'Invalid team size'; end if;
        if length(coalesce(payload->>'name',''))>120 or length(coalesce(payload->>'phone',''))>40 then raise exception 'Invalid team details'; end if;
        for idx in 1..n loop
          item:=members->(idx-1);
          if jsonb_typeof(item) is distinct from 'object' or length(item->>'name')>160 or length(item->>'institution')>160
            or length(item->>'grade')>80 or length(item->>'contact')>40
            or coalesce(item->>'enrollment','') not in ('','enrolled','private','not_enrolled') then raise exception 'Invalid member details'; end if;
          insert into public.participants(application_id,position,is_leader,full_name,birth_date,institution,enrollment,grade,contact)
            values(a.id,idx,idx=1,nullif(trim(item->>'name'),''),nullif(item->>'dob','')::date,nullif(trim(item->>'institution'),''),
              nullif(item->>'enrollment',''),nullif(trim(item->>'grade'),''),nullif(trim(item->>'contact'),''))
          on conflict(application_id,position) do update set full_name=excluded.full_name,birth_date=excluded.birth_date,
            institution=excluded.institution,enrollment=excluded.enrollment,grade=excluded.grade,contact=excluded.contact;
        end loop;
        for person in select id from public.participants where application_id=a.id and position>n loop
          perform byes_private.detach_proof(person);
          delete from public.participants where id=person;
        end loop;
        update byes_private.registration_details set name=trim(coalesce(payload->>'name','')),
          phone=trim(coalesce(payload->>'phone','')),revision=revision+1 where team=a.id;
      else
        if payload->'authority' is distinct from 'true'::jsonb then raise exception 'Authority required'; end if;
        if d.name='' or d.phone !~ '^[+0-9() .-]{7,40}$' or length(regexp_replace(d.phone,'[^0-9]','','g')) not between 7 and 15 then raise exception 'Team details incomplete'; end if;
        for entry in select * from public.participants where application_id=a.id loop
          if entry.full_name is null or entry.birth_date is null or not isfinite(entry.birth_date) or entry.enrollment is null
            or (entry.enrollment<>'not_enrolled' and entry.grade is null)
            or (not entry.is_leader and (entry.contact is null or entry.contact !~ '^[+0-9() .-]{7,40}$' or length(regexp_replace(entry.contact,'[^0-9]','','g')) not between 7 and 15))
          then raise exception 'Member details incomplete'; end if;
        end loop;
        perform byes_private.submit(a.id);
        update byes_private.registration_details set authority_at=clock_timestamp(),revision=revision+1 where team=a.id;
      end if;
    end if;
  end if;
  if a.id is not null then
    select * into a from public.applications where id=a.id;
    select * into strict d from byes_private.registration_details where team=a.id;
    select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',coalesce(p.full_name,''),'dob',coalesce(to_char(p.birth_date,'YYYY-MM-DD'),''),
      'institution',coalesce(p.institution,''),'enrollment',coalesce(p.enrollment,''),'grade',coalesce(p.grade,''),
      'contact',coalesce(p.contact,''),'kind',(select doc.kind from byes_private.eligibility_documents doc where doc.participant_id=p.id
       and doc.validated_at is not null and doc.object_id is not null and doc.purge_requested_at is null limit 1)) order by p.position),'[]'::jsonb)
      into roster from public.participants p where p.application_id=a.id;
    select jsonb_agg(jsonb_build_object('state',current_state,'at',created_at) order by created_at,id) into timeline
      from public.status_history where application_id=a.id;
    if a.state='changes_required' then
      select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'member',p.full_name,'reason',mr.reason) order by p.position),'[]'::jsonb) into corrections from public.participants p join byes_private.member_reviews mr on mr.member=p.id and mr.round=d.review_round and mr.decision='correction' where p.application_id=a.id;
    end if;
  end if;
  return jsonb_build_object('email',email_address,'open',byes_private.accepting(e),'min',e.min_team,'max',e.max_team,
    'unit',coalesce(a.unit_pkr,byes_private.price_at(clock_timestamp(),e.early_until,e.early_pkr,e.regular_pkr)),
    'corrections',coalesce(corrections,'[]'::jsonb),'application',case when a.id is not null then jsonb_build_object('team',a.id,'code',a.registration_id,'state',a.state,
    'submitted',a.submitted_at,'total',a.total_pkr,'revision',d.revision,'resumeStep',d.resume_step,'name',d.name,'phone',d.phone,'members',roster,'timeline',timeline) end);
exception when invalid_datetime_format or datetime_field_overflow then raise exception 'Invalid birth date';
end $function$;
notify pgrst,'reload schema';
