-- Allow an independent registration officer to reject a draft using saved participant evidence.
-- No early approval, payment access, or client-side transition privileges are added.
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
    if a.state not in ('submitted','under_review') and not (a.state='changes_required' and operation='correction') and not (a.state='draft' and operation='ineligible') then raise exception 'Review unavailable'; end if;
    if a.state='submitted' then perform byes_private.transition(team,'under_review'); end if;
    if operation in ('approved','correction','ineligible') then
      select * into strict p from public.participants where id=(params->>'member')::uuid and application_id=team;
      if a.state='draft' and (nullif(trim(p.full_name),'') is null or not exists(select from byes_private.eligibility_documents d where d.participant_id=p.id and d.validated_at is not null and d.purge_requested_at is null and d.object_id is not null)) then raise exception 'A saved participant name and uploaded document are required for early rejection'; end if;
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

CREATE OR REPLACE FUNCTION byes_private.transition(team uuid, dest application_state)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a public.applications; payment uuid; allowed boolean:=false;
begin
 select * into strict a from public.applications where id=team for update;
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if dest='cancelled' then
   allowed:=(a.leader_id=auth.uid() or byes_private.staff('super_admin')) and a.state not in ('confirmed','rejected','cancelled');
 elsif dest='payment_submitted' then
   allowed:=a.leader_id=auth.uid() and a.state in ('awaiting_payment','payment_changes_required');
 elsif a.leader_id<>auth.uid() then
   allowed:=(byes_private.staff('registration_officer') and ((a.state='draft' and dest='rejected') or (a.state='submitted' and dest='under_review') or
     (a.state='under_review' and dest in ('changes_required','rejected','awaiting_payment'))))
     or (byes_private.staff('finance_officer') and a.state='payment_submitted' and dest in ('payment_changes_required','confirmed'));
 end if;
 if not allowed then raise exception 'Transition denied'; end if;
 if dest in ('payment_submitted','payment_changes_required','confirmed') then
   select p.id into strict payment from byes_private.payments p where p.application_id=team and p.validated_at is not null
    and not exists(select from byes_private.reviews r where r.payment_id=p.id) order by p.created_at desc limit 1;
 end if;
 if dest in ('changes_required','rejected','awaiting_payment','payment_changes_required','confirmed') then
   insert into byes_private.reviews(application_id,payment_id,reviewer,outcome) values(team,payment,auth.uid(),dest);
 end if;
 update public.applications set state=dest,reserved=case when dest in ('cancelled','rejected') then 0 else reserved end where id=team;
end $function$;
notify pgrst,'reload schema';
