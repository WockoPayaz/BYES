-- Bank revisions are append-only. Every submitted transfer retains its displayed revision.
create table byes_private.bank_versions (
 id uuid primary key default gen_random_uuid(), event_id uuid not null references public.events,
 bank text not null, holder text not null, iban text not null, account text, instructions text not null,
 created_at timestamptz not null default clock_timestamp()
);
create index bank_latest on byes_private.bank_versions(event_id,created_at desc);
alter table byes_private.payments alter column created_at set default clock_timestamp();
alter table byes_private.payments add column bank_version uuid references byes_private.bank_versions,
 add column reference text, add column amount numeric(14,2), add column paid_on date, add column method text,
 add column verified_reference text, add column verified_pkr bigint;
create index payment_references on byes_private.payments(upper(trim(reference)));
create unique index verified_reference_once on byes_private.payments(upper(trim(verified_reference))) where verified_reference is not null;
create unique index verified_team_once on byes_private.payments(application_id) where verified_reference is not null;
alter table byes_private.reviews add column reason text;
create table byes_private.exceptional_refunds (
 payment uuid primary key references byes_private.payments, amount numeric(14,2) not null check(amount>0),
 reason text not null, actor uuid not null, recorded_at timestamptz not null default clock_timestamp()
);
create table byes_private.receipt_uploads (
 id uuid primary key default gen_random_uuid(), team uuid references public.applications, version timestamptz not null,
 due timestamptz not null default clock_timestamp()+interval '1 hour'
);
create index receipt_pending on byes_private.receipt_uploads(team,due);
create index receipt_cleanup on byes_private.receipt_uploads(due);
alter table byes_private.bank_versions enable row level security;
alter table byes_private.exceptional_refunds enable row level security;
alter table byes_private.receipt_uploads enable row level security;
revoke all on byes_private.bank_versions,byes_private.exceptional_refunds,byes_private.receipt_uploads from public,anon,authenticated;

create function byes_private.finance_action(operation text, params jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.applications; b byes_private.bank_versions; p byes_private.payments; r byes_private.reviews;
 e uuid; key uuid; actor uuid:=auth.uid(); note text:=trim(params->>'reason'); ref text:=trim(params->>'reference');
 n numeric; dest public.application_state; result jsonb; history jsonb; staff boolean:=byes_private.staff('finance_officer');
begin
 if actor is null then raise exception 'Sign in again'; end if;
 if operation in ('bank','set_bank') then
   if not byes_private.staff('super_admin') then raise exception 'Access denied'; end if;
   select id into strict e from public.events where edition=2026 for update;
   select * into b from byes_private.bank_versions where event_id=e order by created_at desc limit 1;
   if operation='bank' then return case when b.id is not null then to_jsonb(b) end; end if;
   if b.id is distinct from (params->>'version')::uuid then raise exception 'Bank settings changed'; end if;
   if coalesce(length(trim(params->>'bank')),0) not between 1 and 160 or coalesce(length(trim(params->>'holder')),0) not between 1 and 160
    or coalesce(params->>'iban','') !~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$' or length(coalesce(params->>'account',''))>60
    or coalesce(length(trim(params->>'instructions')),0) not between 1 and 2000 then raise exception 'Check bank details'; end if;
   insert into byes_private.bank_versions(event_id,bank,holder,iban,account,instructions) values(e,trim(params->>'bank'),trim(params->>'holder'),
    params->>'iban',nullif(trim(params->>'account'),''),trim(params->>'instructions')) returning * into b;
   insert into byes_private.audit(actor,action,target) values(actor,'bank.updated',b.id);
   return to_jsonb(b);
 end if;
 select * into a from public.applications where id=(params->>'team')::uuid for update;
 if a.id is null or a.state not in ('awaiting_payment','payment_changes_required','payment_submitted','confirmed','rejected')
  or (a.leader_id<>actor and not staff) then raise exception 'Payment unavailable'; end if;
 select * into b from byes_private.bank_versions where event_id=a.event_id order by created_at desc limit 1;
 if operation='detail' then
   if a.state='rejected' and not exists(select from byes_private.payments where application_id=a.id) then raise exception 'Payment unavailable'; end if;
   select coalesce(jsonb_agg(jsonb_build_object('id',pmt.id,'reference',pmt.reference,'amount',pmt.amount,'paid_on',pmt.paid_on,'method',pmt.method,
     'at',pmt.created_at,'outcome',rv.outcome,'reason',rv.reason,'reviewed',rv.created_at,'reviewer',case when staff then rv.reviewer end,'verified_reference',pmt.verified_reference,'verified',pmt.verified_pkr,'refund',f.amount,
     'bank',to_jsonb(v),'duplicate',staff and exists(select from byes_private.payments x where x.application_id<>a.id and upper(trim(x.reference))=upper(trim(pmt.reference))))
     order by pmt.created_at desc),'[]') into history from byes_private.payments pmt left join byes_private.bank_versions v on v.id=pmt.bank_version
     left join byes_private.reviews rv on rv.payment_id=pmt.id left join byes_private.exceptional_refunds f on f.payment=pmt.id where pmt.application_id=a.id;
   return jsonb_build_object('bank',case when a.state<>'rejected' and b.id is not null then to_jsonb(b) end,'history',history,'version',a.updated_at,'unit',a.unit_pkr,'total',a.total_pkr,'state',a.state);
 end if;
 if operation='preview' then
   select id,to_jsonb(receipt_id) into strict key,result from byes_private.payments where id=(params->>'payment')::uuid and application_id=a.id and validated_at is not null;
   insert into byes_private.audit(actor,action,target) values(actor,'receipt.preview',key);
   return result;
 end if;
 if operation in ('prepare','submit') then
   if actor<>a.leader_id or a.state not in ('awaiting_payment','payment_changes_required') or b.id is null
    or b.id is distinct from (params->>'bank')::uuid or a.updated_at is distinct from (params->>'version')::timestamptz then raise exception 'Refresh payment instructions'; end if;
   if operation='prepare' then
     if (select count(*) from byes_private.receipt_uploads where team=a.id and due>now())>=8 then raise exception 'Uploads pending'; end if;
     insert into byes_private.receipt_uploads(team,version) values(a.id,a.updated_at) returning id into key;
     return to_jsonb(key);
   end if;
   key:=(params->>'receipt')::uuid;
   delete from byes_private.receipt_uploads where id=key and team=a.id and version=a.updated_at and due>clock_timestamp();
   if not found or not exists(select from storage.objects where bucket_id='byes-payment-receipts' and name=key::text) then raise exception 'Upload incomplete'; end if;
   n:=(params->>'amount')::numeric;
   if coalesce(length(ref),0) not between 1 and 100 or n is null or not(n>0 and n<1000000000000 and n=round(n,2))
    or coalesce(params->>'method','') not in ('Bank transfer','JazzCash','Easypaisa')
    or nullif(params->>'date','') is null or (params->>'date')::date>(now() at time zone 'Asia/Karachi')::date then raise exception 'Check transfer fields'; end if;
   insert into byes_private.payments(application_id,receipt_id,validated_at,bank_version,reference,amount,paid_on,method)
   values(a.id,key,clock_timestamp(),b.id,ref,n,(params->>'date')::date,params->>'method');
   perform byes_private.transition(a.id,'payment_submitted');
   return 'true';
 end if;
 if not staff or a.leader_id=actor then raise exception 'Independent finance review required'; end if;
 select * into strict p from byes_private.payments where id=(params->>'payment')::uuid and application_id=a.id;
 if operation='refund' then
   n:=(params->>'amount')::numeric;
   if not byes_private.staff('super_admin') or a.state<>'confirmed' or p.verified_pkr is null or n is null
    or not(n>0 and n<=p.verified_pkr and n=round(n,2)) or coalesce(length(note),0) not between 1 and 1000 then raise exception 'Invalid refund record'; end if;
   insert into byes_private.exceptional_refunds(payment,amount,reason,actor) values(p.id,n,note,actor);
   insert into byes_private.audit(actor,action,target,reason) values(actor,'refund.recorded',p.id,note);
   return 'true';
 end if;
 if operation not in ('approve','correct','reject') or coalesce(length(note),0) not between 1 and 1000 then raise exception 'Review reason required'; end if;
 dest:=case operation when 'approve' then 'confirmed' when 'correct' then 'payment_changes_required' else 'rejected' end;
 select * into r from byes_private.reviews where payment_id=p.id;
 if r.id is not null then
   if r.outcome=dest and r.reviewer=actor and r.reason=note and (operation<>'approve' or (params->>'checked'='true' and p.verified_reference=ref and p.verified_pkr=(params->>'amount')::numeric)) then return 'true'; end if;
   raise exception 'Already reviewed';
 end if;
 if a.state<>'payment_submitted' or a.updated_at is distinct from (params->>'version')::timestamptz then raise exception 'Review changed'; end if;
 perform set_config('byes.review_reason',note,true);
 if operation='approve' then
   if (params->>'checked') is distinct from 'true' or coalesce(length(ref),0) not between 1 and 100 or a.total_pkr is null
    or (params->>'amount')::numeric is distinct from a.total_pkr::numeric then raise exception 'Verify bank credit against locked team fee'; end if;
   update byes_private.payments set verified_reference=ref,verified_pkr=a.total_pkr where id=p.id;
 end if;
 if operation='reject' then
   insert into byes_private.reviews(application_id,payment_id,reviewer,outcome,reason) values(a.id,p.id,actor,dest,note);
   update public.applications set state=dest,reserved=0 where id=a.id;
 else
   perform byes_private.transition(a.id,dest);
   update byes_private.reviews set reason=note where payment_id=p.id;
   insert into public.notifications(recipient,application_id,message_code,reason) values(a.leader_id,a.id,dest::text,note);
 end if;
 return 'true';
end $$;
create function public.finance_action(operation text, params jsonb default '{}') returns jsonb language sql security invoker set search_path='' as $$
 select byes_private.finance_action(operation,params)
$$;
revoke all on function public.finance_action(text,jsonb), byes_private.finance_action(text,jsonb) from public,anon,authenticated;
grant execute on function public.finance_action(text,jsonb), byes_private.finance_action(text,jsonb) to authenticated;

create function byes_private.finance_report(params jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not byes_private.staff('finance_officer') then raise exception 'Finance access required'; end if;
 with cases as materialized (
 select a.id,a.registration_id as code,d.name,a.state,a.team_count as size,a.pricing_category as pricing,a.total_pkr as due,
 p.created_at as received,p.reference,p.amount,p.verified_pkr as verified,f.amount as refunded,
 exists(select from byes_private.payments x where x.application_id<>a.id and upper(trim(x.reference))=upper(trim(p.reference))) as duplicate
 from public.applications a join public.events e on e.id=a.event_id left join byes_private.registration_details d on d.team=a.id
 left join lateral (select * from byes_private.payments where application_id=a.id order by created_at desc limit 1) p on true
 left join byes_private.exceptional_refunds f on f.payment=p.id
 where e.edition=2026 and (a.state in ('awaiting_payment','payment_submitted','payment_changes_required','confirmed') or (a.state='rejected' and p.id is not null))
 ), filtered as (
 select * from cases where (coalesce(params->>'state','')='' or state::text=params->>'state') and
 strpos(lower(concat_ws(' ',code,name,reference)),lower(trim(coalesce(params->>'q',''))))>0
 ), ordered as (
 select *,row_number() over(order by case when params->>'sort'='newest' then received end desc nulls last,
 case when params->>'sort'='name' then name end,received nulls last,code,id) as pos from filtered
 )
 select jsonb_build_object('metrics',(select jsonb_build_object('Verified revenue',coalesce(sum(verified),0),
 'Outstanding PKR',coalesce(sum(due) filter(where state in ('awaiting_payment','payment_submitted','payment_changes_required')),0),
 'Pending reviews',count(*) filter(where state='payment_submitted'),'Confirmed teams',count(*) filter(where state='confirmed'),
 'Confirmed participants',coalesce(sum(size) filter(where state='confirmed'),0),'Early bird PKR',coalesce(sum(verified) filter(where pricing='early'),0),
 'Regular PKR',coalesce(sum(verified) filter(where pricing='regular'),0),'Recorded refunds PKR',coalesce(sum(refunded),0)) from cases),
 'total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(to_jsonb(o)-'pos' order by pos) from ordered o
 where params->>'export'='true' or (pos between greatest(0,coalesce((params->>'page')::int,0))::bigint*20+1 and greatest(0,coalesce((params->>'page')::int,0))::bigint*20+20)),'[]'))
 into result;
 return result;
end $$;
create function public.finance_report(params jsonb default '{}') returns jsonb language sql stable security invoker set search_path='' as $$select byes_private.finance_report(params)$$;
revoke all on function public.finance_report(jsonb),byes_private.finance_report(jsonb) from public,anon,authenticated;
grant execute on function public.finance_report(jsonb),byes_private.finance_report(jsonb) to authenticated;

create function byes_private.receipt_cleanup(removed uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if removed is not null then
   delete from byes_private.receipt_uploads where id=removed and team is null and not exists(select from storage.objects where bucket_id='byes-payment-receipts' and name=removed::text);
   return 'true';
 end if;
 with batch as (select id from byes_private.receipt_uploads where due<=clock_timestamp() order by due limit 20 for update skip locked),
 claimed as (update byes_private.receipt_uploads q set team=null from batch where batch.id=q.id returning q.id)
 select coalesce(jsonb_agg(id),'[]') into result from claimed;
 return result;
end $$;
create function public.receipt_cleanup(removed uuid default null) returns jsonb language sql security invoker set search_path='' as $$select byes_private.receipt_cleanup(removed)$$;
revoke all on function public.receipt_cleanup(uuid),byes_private.receipt_cleanup(uuid) from public,anon,authenticated;
grant execute on function public.receipt_cleanup(uuid),byes_private.receipt_cleanup(uuid) to service_role;
