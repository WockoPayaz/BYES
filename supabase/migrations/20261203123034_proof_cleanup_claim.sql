create or replace function byes_private.proof_operation(operation text, owner_id uuid, person uuid,
  expected integer, object_key uuid, doc_kind text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.applications; d byes_private.registration_details; e public.events; key uuid; doc uuid; garbage jsonb;
begin
  if operation='garbage' then
    -- A finalization started before expiry may still hold its queue row.
    -- Skip it. Claim other rows inside this transaction before deleting bytes.
    with batch as (
      select object_id from byes_private.proof_queue where due<=clock_timestamp()
      order by due limit 20 for update skip locked
    ), claimed as (
      update byes_private.proof_queue q set member=null,revision=null
      from batch where q.object_id=batch.object_id returning q.object_id
    ) select coalesce(jsonb_agg(object_id),'[]'::jsonb) into garbage from claimed;
    return garbage;
  elsif operation='collected' then
    delete from byes_private.proof_queue where object_id=object_key and due<=clock_timestamp()
      and not exists(select from storage.objects where bucket_id='byes-age-proofs' and name=object_key::text);
    return 'true';
  end if;
  select t.* into a from public.applications t join public.participants p on p.application_id=t.id
    where p.id=person and t.leader_id=owner_id for update of t;
  if a.id is null or not exists(select from public.participants where id=person and application_id=a.id)
    then raise exception 'Document unavailable'; end if;
  if operation='preview' then
    select id,object_id into doc,key from byes_private.eligibility_documents where participant_id=person
      and validated_at is not null and purge_requested_at is null and object_id is not null limit 1;
    if key is null then raise exception 'Document unavailable'; end if;
    insert into byes_private.audit(actor,action,target) values(owner_id,'file.authorized',doc);
    return to_jsonb(key);
  end if;
  select * into strict e from public.events where id=a.event_id;
  select * into strict d from byes_private.registration_details where team=a.id;
  if a.state not in ('draft','changes_required') or not byes_private.accepting(e) then raise exception 'Application locked'; end if;
  if expected is distinct from d.revision then raise exception 'Draft changed'; end if;
  if operation='check' then return 'true'; end if;
  if operation='prepare' then
    if (select count(*) from byes_private.proof_queue where member=person and due>now())>=8
      then raise exception 'Uploads pending'; end if;
    insert into byes_private.proof_queue(member,revision) values(person,d.revision) returning object_id into key;
    return to_jsonb(key);
  elsif operation='finish' then
    delete from byes_private.proof_queue where object_id=object_key and member=person and revision=expected and due>clock_timestamp();
    if not found or not exists(select from storage.objects where bucket_id='byes-age-proofs' and name=object_key::text)
      then raise exception 'Upload incomplete'; end if;
    perform byes_private.detach_proof(person);
    insert into byes_private.eligibility_documents(participant_id,kind,object_id,validated_at)
      values(person,doc_kind,object_key,clock_timestamp());
  elsif operation='remove' then
    perform byes_private.detach_proof(person);
  else raise exception 'Unknown operation';
  end if;
  update byes_private.registration_details set revision=revision+1 where team=a.id;
  return to_jsonb(d.revision+1);
end $$;
