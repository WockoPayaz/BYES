-- Trusted signing worker only. The caller must propagate a verified user's JWT.
create function byes_private.authorize_file(kind text, record_id uuid) returns uuid
 language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if kind='byes-age-proofs' then
 select d.object_id into result from byes_private.eligibility_documents d join public.participants p on p.id=d.participant_id
 join public.applications a on a.id=p.application_id where d.id=record_id and d.validated_at is not null
 and d.purge_requested_at is null and (a.leader_id=auth.uid() or byes_private.staff('super_admin') or (a.state in ('submitted','under_review','changes_required') and byes_private.staff('registration_officer')));
 elsif kind='byes-payment-receipts' then
 select p.receipt_id into result from byes_private.payments p join public.applications a on a.id=p.application_id
 where p.id=record_id and p.validated_at is not null and (a.leader_id=auth.uid() or byes_private.staff('super_admin') or (a.state in ('payment_submitted','payment_changes_required','confirmed') and byes_private.staff('finance_officer')));
 end if;
 if result is null then raise exception 'File access denied'; end if;
 insert into byes_private.audit(actor,action,target) values(auth.uid(),'file.authorized',record_id);
 return result;
end $$;
create function byes_private.purge_identity(doc uuid, finish boolean) returns uuid language plpgsql set search_path='' as $$
declare d byes_private.eligibility_documents;
begin
 select * into strict d from byes_private.eligibility_documents where id=doc for update;
 if d.deleted_at is not null then return null; end if;
 if finish then
   if d.purge_requested_at is null or exists(select from storage.objects where bucket_id='byes-age-proofs' and name=d.object_id::text)
   then raise exception 'Storage deletion outstanding'; end if;
   update byes_private.eligibility_documents set object_id=null,deleted_at=clock_timestamp() where id=doc;
 else
   update byes_private.eligibility_documents set purge_requested_at=coalesce(purge_requested_at,clock_timestamp()) where id=doc;
 end if;
 insert into byes_private.audit(actor,action,target) values(auth.uid(),case when finish then 'identity.deleted' else 'identity.purge_requested' end,doc);
 return d.object_id;
end $$;
revoke all on function byes_private.authorize_file(text,uuid),byes_private.purge_identity(uuid,boolean) from public,anon,authenticated;
