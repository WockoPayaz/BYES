-- Drafts visible in Applications for both officer roles; preserve existing private document and decision boundaries.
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
           FROM participants p
          WHERE p.application_id = a.id)) AS size,
        CASE
            WHEN byes_private.staff('super_admin'::staff_role) OR byes_private.staff('registration_officer'::staff_role) AND (a.state = ANY (ARRAY['submitted'::application_state, 'under_review'::application_state, 'changes_required'::application_state, 'waitlisted'::application_state])) THEN ( SELECT p.full_name
               FROM participants p
              WHERE p.application_id = a.id AND p.is_leader)
            ELSE NULL::text
        END AS leader,
    (a.updated_at::text || '/'::text) || COALESCE(d.revision, 0)::text AS version,
    COALESCE(d.review_round, 1) AS round
   FROM applications a
     LEFT JOIN byes_private.registration_details d ON d.team = a.id
  WHERE (a.state='draft' AND (byes_private.staff('registration_officer') OR byes_private.staff('finance_officer'))) OR byes_private.staff('super_admin'::staff_role) OR (a.state = ANY (ARRAY['submitted'::application_state, 'under_review'::application_state, 'changes_required'::application_state, 'waitlisted'::application_state])) AND byes_private.staff('registration_officer'::staff_role) OR (a.state = ANY (ARRAY['awaiting_payment'::application_state, 'payment_submitted'::application_state, 'payment_changes_required'::application_state, 'confirmed'::application_state])) AND byes_private.staff('finance_officer'::staff_role);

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
        where event_id=e.id and (review or state in ('draft','awaiting_payment','payment_submitted','payment_changes_required','confirmed')) group by state) counts))
    into stats from (select a.*,coalesce(a.team_count,(select count(*) from public.participants p where p.application_id=a.id)) n
      from public.applications a where event_id=e.id and (review or state in ('draft','awaiting_payment','payment_submitted','payment_changes_required','confirmed'))) cases;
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
notify pgrst,'reload schema';
