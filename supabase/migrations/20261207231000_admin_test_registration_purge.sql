-- Test-record purge with durable private storage cleanup.
create table byes_private.registration_purge_files (
 team uuid not null,
 bucket text not null check(bucket in ('byes-age-proofs','byes-payment-receipts')),
 object_id uuid not null,
 created_at timestamptz not null default now(),
 primary key(bucket,object_id)
);
alter table byes_private.registration_purge_files enable row level security;
revoke all on byes_private.registration_purge_files from public,anon,authenticated;

create or replace function byes_private.lock_roster()
returns trigger language plpgsql set search_path='' as $$
declare state public.application_state;
begin
 if tg_op='UPDATE' and new.application_id<>old.application_id then raise exception 'Roster cannot be transferred'; end if;
 select a.state into strict state from public.applications a where a.id=case when tg_op='DELETE' then old.application_id else new.application_id end for update;
 -- Only the owner-executed, MFA-authorized purge of this exact team may bypass the locked roster.
 if tg_op='DELETE' and current_user='postgres' and byes_private.staff('super_admin')
   and current_setting('byes.test_purge_team',true)=old.application_id::text then return old; end if;
 if state not in ('draft','changes_required') then raise exception 'Roster is locked'; end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;

create or replace function byes_private.admin_test_purge(operation text,params jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.applications; members uuid[]; v_payment_ids uuid[]; notices uuid[]; target uuid; ver text; files jsonb; actor uuid:=auth.uid(); why text:=trim(params->>'reason');
begin
 if actor is null or not byes_private.staff('super_admin') then raise exception 'Super Admin with MFA required'; end if;
 if operation in ('cleanup','complete') then
   target:=nullif(params->>'team','')::uuid;
   if operation='complete' then
     delete from byes_private.registration_purge_files f
      where (target is null or f.team=target)
        and not exists(select from storage.objects o where o.bucket_id=f.bucket and o.name=f.object_id::text);
     return jsonb_build_object('pending',(select count(*) from byes_private.registration_purge_files f where target is null or f.team=target));
   end if;
   select coalesce(jsonb_agg(jsonb_build_object('bucket',f.bucket,'key',f.object_id)),'[]'::jsonb) into files
   from (select bucket,object_id from byes_private.registration_purge_files f where target is null or f.team=target order by created_at,bucket,object_id limit 100) f;
   return files;
 end if;
 if operation<>'delete' or operation is null then raise exception 'Unknown purge action'; end if;
 if params->>'test_only' is distinct from 'true' or coalesce(length(why),0) not between 1 and 500 then raise exception 'Test record attestation and reason required'; end if;
 target:=(params->>'team')::uuid;
 select x.* into a from public.applications x join public.events e on e.id=x.event_id where x.id=target and e.edition=2026 for update of x;
 if a.id is null then raise exception 'Application unavailable'; end if;
 if params->>'confirmation' is distinct from coalesce(a.registration_id,a.id::text) then raise exception 'Confirmation ID does not match'; end if;
 select a.updated_at::text||'/'||coalesce((select revision from byes_private.registration_details where team=a.id),0)::text into ver;
 if params->>'version' is distinct from ver then raise exception 'Application changed; reload'; end if;
 select coalesce(array_agg(id),'{}'::uuid[]) into members from public.participants where application_id=a.id;
 select coalesce(array_agg(id),'{}'::uuid[]) into v_payment_ids from byes_private.payments where application_id=a.id;
 if exists(select from byes_private.proof_queue where member=any(members) and due>clock_timestamp()-interval '2 minutes')
    or exists(select from byes_private.receipt_uploads where team=a.id and due>clock_timestamp()-interval '2 minutes') then
   raise exception 'An upload may still be active; retry after it expires';
 end if;
 select coalesce(array_agg(id),'{}'::uuid[]) into notices from public.notifications where application_id=a.id or announcement in(select id from byes_private.announcements where team=a.id);
 if exists(select from byes_private.mail_outbox where notice=any(notices) and lease is not null) then raise exception 'A notification is being processed; retry later'; end if;
 insert into byes_private.registration_purge_files(team,bucket,object_id)
 select a.id,'byes-age-proofs',object_id from byes_private.eligibility_documents where participant_id=any(members) and object_id is not null
 union select a.id,'byes-age-proofs',object_id from byes_private.proof_queue where member=any(members)
 union select a.id,'byes-payment-receipts',receipt_id from byes_private.payments where id=any(v_payment_ids) and receipt_id is not null
 union select a.id,'byes-payment-receipts',id from byes_private.receipt_uploads where team=a.id
 on conflict do nothing;
 delete from public.notifications where id=any(notices);
 delete from byes_private.announcements where team=a.id;
 delete from byes_private.arrivals where member=any(members);
 delete from byes_private.admission_passes where team=a.id;
 delete from byes_private.exceptional_refunds where payment=any(v_payment_ids);
 delete from byes_private.reviews where application_id=a.id or payment_id=any(v_payment_ids);
 delete from byes_private.payments where application_id=a.id;
 delete from byes_private.receipt_uploads where team=a.id;
 delete from byes_private.member_reviews where member=any(members);
 delete from byes_private.eligibility_documents where participant_id=any(members);
 delete from byes_private.proof_queue where member=any(members);
 perform set_config('byes.test_purge_team',a.id::text,true);
 delete from public.participants where application_id=a.id;
 perform set_config('byes.test_purge_team','',true);
 delete from byes_private.registration_details where team=a.id;
 delete from public.status_history where application_id=a.id;
 delete from public.applications where id=a.id;
 insert into byes_private.audit(actor,action,target,reason) values(actor,'application.test_deleted',a.id,why);
 return jsonb_build_object('deleted',true,'team',a.id);
end $$;
revoke all on function byes_private.admin_test_purge(text,jsonb) from public,anon,authenticated;
grant execute on function byes_private.admin_test_purge(text,jsonb) to authenticated;
create or replace function public.admin_test_purge(operation text,params jsonb default '{}'::jsonb)
returns jsonb language sql set search_path='' as $$
 select byes_private.admin_test_purge(operation,params)
$$;
revoke all on function public.admin_test_purge(text,jsonb) from public,anon,authenticated;
grant execute on function public.admin_test_purge(text,jsonb) to authenticated;
notify pgrst,'reload schema';
