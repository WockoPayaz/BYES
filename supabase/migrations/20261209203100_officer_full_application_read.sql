-- Give authorized MFA registration and finance staff consistent read access across application stages.
-- Review, payment, cancellation, deletion, settings and private storage write permissions are unchanged.
create or replace view byes_private.case_index as
SELECT a.id,
    a.event_id,
    a.leader_id,
    a.registration_id AS code,
    d.name,
    a.state,
    a.submitted_at,
    a.pricing_category AS pricing,
    a.unit_pkr,
    a.total_pkr,
    a.reserved,
    a.team_count,
    COALESCE(a.team_count::bigint, ( SELECT count(*) AS count
           FROM public.participants p
          WHERE p.application_id = a.id)) AS size,
        (SELECT p.full_name FROM public.participants p WHERE p.application_id=a.id AND p.is_leader) AS leader,
    (a.updated_at::text || '/'::text) || COALESCE(d.revision, 0)::text AS version,
    COALESCE(d.review_round, 1) AS round
   FROM public.applications a
     LEFT JOIN byes_private.registration_details d ON d.team = a.id
  WHERE (byes_private.staff('registration_officer') or byes_private.staff('finance_officer'));

CREATE OR REPLACE FUNCTION byes_private.admin_read(operation text, params jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    -- Role checked above. All saved roster fields are read-only for both officer roles.
    if true then
      select jsonb_agg(jsonb_build_object('id',p.id,'name',p.full_name,'dob',p.birth_date,'leader',p.is_leader,
        'institution',p.institution,'grade',p.grade,'enrollment',p.enrollment,'contact',case when p.is_leader then
          (select phone from byes_private.registration_details where team=c.id) else p.contact end,
        'age',extract(year from age((coalesce(c.submitted_at,now()) at time zone e.timezone)::date,p.birth_date)),
        'kind',(select d.kind from byes_private.eligibility_documents d where d.participant_id=p.id and
          d.validated_at is not null and d.purge_requested_at is null and d.object_id is not null limit 1),
        'history',coalesce((select jsonb_agg(to_jsonb(r)-'member' order by r.round desc)
          from byes_private.member_reviews r where r.member=p.id),'[]')) order by p.position,p.id)
      into members from public.participants p where p.application_id=c.id;
    end if;
    return (to_jsonb(c)-'leader_id'-'event_id')||jsonb_build_object('independent',c.leader_id<>auth.uid(),
      'members',coalesce(members,'[]'),'leader_email',(select u.email from auth.users u where u.id=c.leader_id),'leader_phone',(select d.phone from byes_private.registration_details d where d.team=c.id),'waitlist',(select waitlist_enabled from byes_private.event_settings where event_id=e.id));
  elsif operation='summary' then
    -- Registration and super administrators can see anonymous edition-wide totals.
    select jsonb_build_object('applications',count(*),'participants',coalesce(sum(n),0),
      'pending',count(*) filter(where state in ('submitted','under_review')),
      'early',count(*) filter(where pricing_category='early'),'regular',count(*) filter(where pricing_category='regular'),
      'statuses',(select jsonb_object_agg(state,n) from (select state,count(*) n from public.applications
        where event_id=e.id group by state) counts))
    into stats from (select a.*,coalesce(a.team_count,(select count(*) from public.participants p where p.application_id=a.id)) n
      from public.applications a where event_id=e.id) cases;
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
end $function$;

CREATE OR REPLACE FUNCTION byes_private.team_contact(operation text, params jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); admin boolean:=byes_private.staff('super_admin');
 target uuid; requested uuid; a public.applications; existing byes_private.team_contact_claims;
 active_owner uuid; expected uuid; result jsonb; ids uuid[];
begin
 if actor is null or not (admin or byes_private.staff('registration_officer') or byes_private.staff('finance_officer')) then
   raise exception 'Authorized staff with MFA required'; end if;
 if operation='staff' then
   if not admin then raise exception 'Super Admin required'; end if;
   return (select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'label',u.email) order by u.email),'[]'::jsonb)
     from auth.users u where exists(select 1 from byes_private.roles r where r.user_id=u.id and r.role in ('super_admin','registration_officer','finance_officer')));
 end if;
 if operation='list' or operation='mine' then
   if operation='list' then
     if jsonb_typeof(params->'ids') is distinct from 'array' or jsonb_array_length(params->'ids')>20 then raise exception 'Invalid team list'; end if;
     select coalesce(array_agg(value::uuid),'{}'::uuid[]) into ids from jsonb_array_elements_text(params->'ids');
   end if;
   select coalesce(jsonb_agg(jsonb_build_object(
     'team',x.id,'code',x.registration_id,'name',coalesce(d.name,'Unnamed team'),'state',x.state,
     'owner',u.id,'ownerLabel',u.email,'version',case when u.id is not null then c.version end,
     'claimedAt',case when u.id is not null then c.claimed_at end,
     'canClaim',x.leader_id<>actor and x.state not in ('cancelled','rejected') and (admin or exists(select from byes_private.case_index v where v.id=x.id)),
     'phone',case when (admin or u.id=actor) and x.state not in ('cancelled','rejected') then d.phone end
   ) order by x.created_at desc,x.id),'[]'::jsonb) into result
   from public.applications x join public.events e on e.id=x.event_id and e.edition=2026
   left join byes_private.registration_details d on d.team=x.id
   left join byes_private.team_contact_claims c on c.team=x.id
   left join auth.users u on u.id=c.owner_id and exists(select 1 from byes_private.roles r where r.user_id=u.id and r.role in ('super_admin','registration_officer','finance_officer'))
   where (operation='mine' and u.id=actor or operation='list' and x.id=any(ids)
     and (u.id=actor or exists(select from byes_private.case_index v where v.id=x.id)));
   return result;
 end if;
 if operation is null or operation not in ('claim','release','assign') then raise exception 'Unknown contact action'; end if;
 target:=(params->>'team')::uuid;
 select x.* into a from public.applications x join public.events e on e.id=x.event_id where x.id=target and e.edition=2026 for update of x;
 if a.id is null then raise exception 'Team unavailable'; end if;
 select * into existing from byes_private.team_contact_claims where team=a.id;
 if exists(select from byes_private.roles r where r.user_id=existing.owner_id and r.role in ('super_admin','registration_officer','finance_officer')) then active_owner:=existing.owner_id; end if;
 if not (admin or coalesce(active_owner=actor,false) or exists(select from byes_private.case_index v where v.id=a.id)) then raise exception 'Team unavailable'; end if;
 expected:=nullif(params->>'version','')::uuid;
 if expected is distinct from (case when active_owner is not null then existing.version end) then raise exception 'Assignment changed; refresh'; end if;
 if operation='release' then
   if active_owner is null or (active_owner<>actor and not admin) then raise exception 'Only the owner or Super Admin can release'; end if;
   delete from byes_private.team_contact_claims where team=a.id;
   insert into byes_private.audit(actor,action,target) values(actor,'contact.released',a.id);
   return 'true'::jsonb;
 end if;
 if a.state in ('cancelled','rejected') then raise exception 'Closed team cannot be claimed'; end if;
 if operation='claim' then
   if active_owner is not null then raise exception 'Team already claimed'; end if;
   requested:=actor;
 else
   if not admin then raise exception 'Super Admin required'; end if;
   requested:=(params->>'owner')::uuid;
   if not exists(select from byes_private.roles r where r.user_id=requested and r.role in ('super_admin','registration_officer','finance_officer')) then raise exception 'Choose authorized staff'; end if;
 end if;
 if requested=a.leader_id then raise exception 'Cannot claim your own application'; end if;
 insert into byes_private.team_contact_claims(team,owner_id) values(a.id,requested)
 on conflict(team) do update set owner_id=excluded.owner_id,version=gen_random_uuid(),claimed_at=clock_timestamp();
 insert into byes_private.audit(actor,action,target,reason) values(actor,case when operation='claim' then 'contact.claimed' else 'contact.assigned' end,a.id,requested::text);
 return 'true'::jsonb;
end $function$;

CREATE OR REPLACE FUNCTION byes_private.review_proof(person uuid, verified_actor uuid, verified_aal text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare doc uuid;
begin
  if verified_aal is distinct from 'aal2' or verified_actor is null then raise exception 'MFA required'; end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',verified_actor,'aal',verified_aal)::text,true);
  if not (byes_private.staff('registration_officer') or byes_private.staff('finance_officer')) then raise exception 'Staff access denied'; end if;
  select d.id into strict doc from byes_private.eligibility_documents d join public.participants p on p.id=d.participant_id
    join public.applications a on a.id=p.application_id where p.id=person and a.leader_id<>verified_actor
    and exists(select 1 from public.events e where e.id=a.event_id and e.edition=2026) and d.validated_at is not null and d.purge_requested_at is null and d.object_id is not null;
  return byes_private.authorize_file('byes-age-proofs',doc);
end $function$;

CREATE OR REPLACE FUNCTION byes_private.authorize_file(kind text, record_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if kind='byes-age-proofs' then
 select d.object_id into result from byes_private.eligibility_documents d join public.participants p on p.id=d.participant_id
 join public.applications a on a.id=p.application_id where d.id=record_id and d.validated_at is not null
 and d.purge_requested_at is null and (a.leader_id=auth.uid() or byes_private.staff('super_admin') or (exists(select 1 from public.events e where e.id=a.event_id and e.edition=2026) and (byes_private.staff('registration_officer') or byes_private.staff('finance_officer'))));
 elsif kind='byes-payment-receipts' then
 select p.receipt_id into result from byes_private.payments p join public.applications a on a.id=p.application_id
 where p.id=record_id and p.validated_at is not null and (a.leader_id=auth.uid() or byes_private.staff('super_admin') or (a.state in ('payment_submitted','payment_changes_required','confirmed') and byes_private.staff('finance_officer')));
 end if;
 if result is null then raise exception 'File access denied'; end if;
 insert into byes_private.audit(actor,action,target) values(auth.uid(),'file.authorized',record_id);
 return result;
end $function$;
notify pgrst,'reload schema';
