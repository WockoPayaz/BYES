-- Reuse the normal named-correction workflow, including private proof uploads.
alter table byes_private.registration_details add column roster_correction boolean not null default false,
 add column roster_paid bigint not null default 0;

create function byes_private.roster_net(t uuid) returns bigint language sql stable set search_path='' as $$
 select p.verified_pkr+d.roster_paid from byes_private.payments p
 join byes_private.registration_details d on d.team=p.application_id
 join byes_private.reviews r on r.payment_id=p.id and r.outcome='confirmed'
 where p.application_id=t and p.verified_reference is not null
 and not exists(select from byes_private.exceptional_refunds f where f.payment=p.id)
$$;
revoke all on function byes_private.roster_net(uuid) from public,anon,authenticated;


create function byes_private.roster_open(a public.applications) returns boolean
language sql stable set search_path='' as $$
 select a.state='changes_required' and exists(select from byes_private.registration_details d where d.team=a.id and d.roster_correction)
$$;
revoke all on function byes_private.roster_open(public.applications) from public,anon,authenticated;

-- Keep the existing gate for all starts/retries and other applications.
do $migration$
declare f text; before_sql text; after_sql text;
begin
 for f,before_sql,after_sql in values
 ('registration_data','or not byes_private.accepting(e) then raise exception ''Draft unavailable''','or not (byes_private.accepting(e) or byes_private.roster_open(a)) then raise exception ''Draft unavailable'''),
 ('registration_data','if not byes_private.accepting(e) then raise exception ''Registration closed''; end if;
      if d.revision','if not (byes_private.accepting(e) or byes_private.roster_open(a)) then raise exception ''Registration closed''; end if;
      if d.revision'),
 ('registration_data','''open'',byes_private.accepting(e),','''open'',byes_private.accepting(e) or coalesce(byes_private.roster_open(a),false),'),
 ('proof_operation','or not byes_private.accepting(e) then','or not (byes_private.accepting(e) or byes_private.roster_open(a)) then'),
 ('submit','if not e.registration_enabled or stamp<e.opens_at or stamp>=e.closes_at or settings.', 'if ((not e.registration_enabled or stamp<e.opens_at or stamp>=e.closes_at) and not byes_private.roster_open(a)) or settings.'),
 ('stamp_submission','set review_round=review_round+1','set roster_correction=false,review_round=review_round+1'),
 ('finance_action','''history'',history,''version''','''history'',history,''net'',byes_private.roster_net(a.id),''version'''),
 ('finance_report','p.verified_pkr as verified','p.verified_pkr+d.roster_paid as verified'),
 ('finance_report','''Outstanding PKR'',coalesce(sum(due)', '''Roster credits PKR'',coalesce(sum(greatest(verified-due,0)) filter(where state=''confirmed''),0),''Outstanding PKR'',coalesce(sum(greatest(due-verified,0)) filter(where state=''confirmed''),0)+coalesce(sum(due)'),
 ('admission','p.verified_pkr=a.total_pkr','byes_private.roster_net(a.id) is not null'),
 ('admission','where id=member_id and application_id=a.id','where id=member_id and application_id=a.id and position*a.unit_pkr::bigint<=byes_private.roster_net(a.id)'),
 ('admission','where p.application_id=a.id;', 'where p.application_id=a.id and p.position*a.unit_pkr::bigint<=byes_private.roster_net(a.id);'),
 ('admission','<>a.team_count then','<>least(a.team_count,coalesce(byes_private.roster_net(a.id)/nullif(a.unit_pkr,0),a.team_count)) then'),
 ('admin_read','''members'',coalesce(members,','''net'',byes_private.roster_net(c.id),''min_team'',e.min_team,''max_team'',e.max_team,''rate'',coalesce(c.unit_pkr,byes_private.price_at(clock_timestamp(),e.early_until,e.early_pkr,e.regular_pkr)),''members'',coalesce(members,'),
 ('lock_roster','if state not in (''draft'',''changes_required'') then', $guard$if current_user='postgres' and current_setting('byes.roster_edit',true)=coalesce(new.application_id,old.application_id)::text
    and byes_private.staff('super_admin') then
    if tg_op='DELETE' then return old; end if;
    return new;
 end if;
 if state not in ('draft','changes_required') then$guard$)
 loop
   declare body text;
   begin
     select pg_get_functiondef(oid) into strict body from pg_proc where pronamespace='byes_private'::regnamespace and proname=f;
     if position(before_sql in body)=0 then raise exception 'Unexpected definition of %',f; end if;
     execute replace(body,before_sql,after_sql);
   end;
 end loop;
end $migration$;

create or replace view byes_private.event_day_roster as
select a.registration_id,d.name as team,p.full_name as participant,p.position,r.arrived_at,r.collected_at
from public.applications a join public.events e on e.id=a.event_id and e.edition=2026
join byes_private.registration_details d on d.team=a.id join public.participants p on p.application_id=a.id
left join byes_private.arrivals r on r.member=p.id
where a.state='confirmed' and a.team_count=(select count(*) from public.participants m where m.application_id=a.id)
and exists(select from public.status_history h where h.application_id=a.id and h.current_state='confirmed')
and p.position*a.unit_pkr::bigint<=byes_private.roster_net(a.id);

create function byes_private.edit_roster(params jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare
 a public.applications; e public.events; c byes_private.case_index; p public.participants;
 adding boolean:=params->>'operation'='add'; n int; slot int; label text:=trim(params->>'name');
 note text:=trim(params->>'reason'); msg text; net bigint; dob date; phone text:=trim(params->>'phone');
begin
 if not byes_private.staff('super_admin') then raise exception 'Super Admin required'; end if;
 if coalesce(params->>'operation','') not in ('add','remove','settle') or coalesce(length(note),0) not between 1 and 300 then raise exception 'Invalid request'; end if;
 select * into strict a from public.applications where id=(params->>'team')::uuid for update;
 select * into strict e from public.events where id=a.event_id and edition=2026 for update;
 select * into strict c from byes_private.case_index where id=a.id;
 if c.historical or a.leader_id=auth.uid() or c.version is distinct from params->>'version' then raise exception 'Refresh this application'; end if;
 if a.state not in ('draft','submitted','under_review','changes_required','awaiting_payment','waitlisted','confirmed')
 or (a.state<>'confirmed' and exists(select from byes_private.payments where application_id=a.id))
 or exists(select from byes_private.receipt_uploads where team=a.id and due>now())
 then raise exception 'Payment or application locked'; end if;
 net:=byes_private.roster_net(a.id);
 if a.state='confirmed' and net is null then raise exception 'Payment or application locked'; end if;
 if params->>'operation'='settle' then
   if a.state<>'confirmed' or net=a.total_pkr or a.total_pkr-net is distinct from (params->>'amount')::bigint
     or params->'checked' is distinct from 'true'::jsonb then raise exception 'Refresh this application'; end if;
   update byes_private.registration_details set roster_paid=roster_paid+a.total_pkr-net,revision=revision+1 where team=a.id;
   insert into byes_private.audit(actor,action,target,reason) values(auth.uid(),'roster.settle',a.id,format('Manual adjustment %s PKR. %s',a.total_pkr-net,note));
   return;
 end if;
 n:=c.size+case when adding then 1 else -1 end;
 if n not between e.min_team and e.max_team or c.size<>(select count(*) from public.participants where application_id=a.id)
 then raise exception 'Invalid team size'; end if;
 if adding and a.reserved>0 and (select sum(reserved) from public.applications where event_id=e.id)>=e.capacity then raise exception 'No seats available'; end if;
 perform set_config('byes.roster_edit',a.id::text,true);
 if adding then
   if coalesce(length(label),0) not between 1 and 160 or label !~ '[^[:space:]]' then raise exception 'Enter a member name'; end if;
   insert into public.participants(application_id,position,is_leader,full_name) values(a.id,n,false,label) returning * into p;
   if a.state='confirmed' then
     dob:=(params->>'dob')::date;
     if params->'checked' is distinct from 'true'::jsonb or not coalesce(isfinite(dob) and byes_private.age_allowed(dob,(a.submitted_at at time zone e.timezone)::date,e.max_age),false)
       or coalesce(phone,'') !~ '^[+0-9() .-]{7,40}$' or length(regexp_replace(phone,'[^0-9]','','g')) not between 7 and 15
       or coalesce(params->>'enrollment','') not in ('enrolled','private','not_enrolled')
       or length(coalesce(params->>'grade',''))>80 or length(coalesce(params->>'institution',''))>160
       or (params->>'enrollment'<>'not_enrolled' and coalesce(trim(params->>'grade'),'')='')
     then raise exception 'Check eligibility, contact and education'; end if;
     update public.participants set birth_date=dob,contact=phone,enrollment=params->>'enrollment',grade=nullif(trim(params->>'grade'),''),institution=nullif(trim(params->>'institution'),'') where id=p.id;
     insert into byes_private.member_reviews(member,round,reviewer,decision,reason) values(p.id,c.round,auth.uid(),'approved','Age proof checked manually. '||note);
   elsif a.state<>'draft' then
     msg:='Complete the added member’s details, upload their age proof and resubmit for review.';
     insert into byes_private.member_reviews(member,round,reviewer,decision,reason) values(p.id,c.round,auth.uid(),'correction',msg);
     perform set_config('byes.review_name',label,true);
     perform set_config('byes.review_reason',msg,true);
     if a.state='changes_required' then
       insert into public.notifications(recipient,application_id,message_code,participant_name,reason) values(a.leader_id,a.id,'changes_required',label,msg);
     end if;
   end if;
 else
   select * into strict p from public.participants where application_id=a.id and id=(params->>'member')::uuid and not is_leader;
   if exists(select from byes_private.arrivals where member=p.id) then raise exception 'Member already checked in'; end if;
   perform byes_private.detach_proof(p.id);
   update byes_private.proof_queue set member=null,revision=null,due=now() where member=p.id;
   insert into byes_private.audit(actor,action,target,reason)
     select auth.uid(),'roster.archived_review',a.id,to_jsonb(r)::text from byes_private.member_reviews r where member=p.id;
   delete from byes_private.member_reviews where member=p.id;
   delete from public.participants where id=p.id;
   for slot in (p.position+1)..c.size loop
     update public.participants set position=slot-1 where application_id=a.id and position=slot;
   end loop;
 end if;
 perform set_config('byes.roster_edit','',true);
 update byes_private.registration_details set revision=revision+1,
   roster_correction=roster_correction or (adding and a.state not in ('draft','confirmed')),resume_step=1 where team=a.id;
 if not found then raise exception 'Missing team details'; end if;
 update public.applications set team_count=case when a.state<>'draft' then n end,
 reserved=case when a.reserved>0 then n else 0 end,
 state=case when adding and a.state not in ('draft','confirmed') then 'changes_required'::public.application_state else a.state end
 where id=a.id;
 insert into byes_private.audit(actor,action,target,reason) values(auth.uid(),'roster.'||(params->>'operation'),a.id,
 format('Member %s. Size %s to %s. PKR %s to %s. %s',p.id,c.size,n,a.total_pkr,n*a.unit_pkr,note));
end $$;
create function public.edit_roster(params jsonb) returns void language sql security invoker set search_path='' as $$
 select byes_private.edit_roster(params)
$$;
revoke all on function public.edit_roster(jsonb),byes_private.edit_roster(jsonb) from public,anon;
grant execute on function public.edit_roster(jsonb),byes_private.edit_roster(jsonb) to authenticated;