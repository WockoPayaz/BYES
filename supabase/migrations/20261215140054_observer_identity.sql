-- Keep identity data out of lists, payment review, check-in and pass generation.
-- The encryption key stays in Vault, separate from application table exports.
do $$
begin
  perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),
    'byes_observer_identity_2026','BYES 2026 observer identity encryption key');
end $$;

alter table byes_private.observers
  add column identity_ciphertext bytea,
  -- The photo can be purged independently when the appeals window expires.
  add column photo_ciphertext bytea,
  add column completion_code uuid unique,
  add constraint observer_completion_once check (completion_code is null or identity_ciphertext is null);

-- Replace both three-argument entry points so old clients cannot bypass validation.
drop function public.register_observer(text,text,text);
drop function byes_private.register_observer(text,text,text);

create function byes_private.register_observer(full_name text,email text,phone text,
  document_type text,photo text,birth_date text,institution text,completion_token text)
returns text language plpgsql security definer set search_path='' as $$
declare
  edition public.events;
  person text := btrim(full_name);
  address text := lower(btrim(email));
  contact text := regexp_replace(phone, '[ ().-]', '', 'g');
  jpeg bytea;
  encrypted_photo bytea;
  school text := nullif(btrim(institution),'');
  dob date;
  secret_key text;
  encrypted bytea;
  existing uuid;
begin
  if coalesce(length(address),0) not between 5 and 254
    or address !~ '^[a-z0-9.!#$%&''*+/=?^_\x60{|}~-]+@[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'
    or coalesce(document_type,'') not in ('CNIC','Passport','B-form')
    or coalesce(octet_length(photo),0) not between 16 and 2796204
    or coalesce(birth_date,'') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    or length(school)>160 or school ~ '[[:cntrl:]]'
  then return 'invalid'; end if;

  -- The worker decodes and re-encodes the image before calling this function.
  begin
    jpeg := decode(photo,'base64');
  exception when invalid_parameter_value then
    return 'invalid';
  end;
  if octet_length(jpeg)>2097152 or substring(jpeg,1,3)<>decode('ffd8ff','hex')
    or substring(jpeg,octet_length(jpeg)-1,2)<>decode('ffd9','hex') then return 'invalid'; end if;

  begin
    dob := birth_date::date;
  exception when invalid_datetime_format or datetime_field_overflow then
    return 'invalid';
  end;
  if dob < date '1900-01-01' or dob > (now() at time zone 'Asia/Karachi')::date then
    return 'invalid';
  end if;
  if completion_token is null and (
      coalesce(length(person),0) not between 2 and 120 or person ~ '[[:cntrl:]]'
      or person !~ '[^[:space:]]' or length(phone)>32 or coalesce(contact,'') !~ '^\+?[0-9]{7,15}$'
    ) then return 'invalid'; end if;

  select e.* into edition from public.events e where e.edition=2026 for share;
  if not found or not byes_private.accepting(edition) then return 'closed'; end if;
  if completion_token is not null then
    select b.id into existing from byes_private.observers b
      where b.event_id=edition.id and b.email=address and b.completion_code::text=completion_token
        and b.identity_ciphertext is null for update;
    if not found then return 'link_invalid'; end if;
  end if;

  select decrypted_secret into strict secret_key from vault.decrypted_secrets
    where name='byes_observer_identity_2026';
  encrypted := extensions.pgp_sym_encrypt(
    jsonb_build_object('document_type',document_type,'birth_date',dob,'institution',school)::text,
    secret_key,'cipher-algo=aes256');
  encrypted_photo := extensions.pgp_sym_encrypt_bytea(jpeg,secret_key,'cipher-algo=aes256');
  if existing is not null then
    update byes_private.observers set identity_ciphertext=encrypted,photo_ciphertext=encrypted_photo,
      completion_code=null where id=existing;
  else
    insert into byes_private.observers(event_id,full_name,email,phone,identity_ciphertext,photo_ciphertext)
      values (edition.id,person,address,contact,encrypted,encrypted_photo) on conflict do nothing;
  end if;
  return 'received';
end $$;

create function public.register_observer(full_name text,email text,phone text,
  document_type text,photo text,birth_date text,institution text default null,completion_token text default null)
returns text language sql security invoker set search_path=''
begin atomic
  select byes_private.register_observer(full_name,email,phone,document_type,photo,birth_date,institution,completion_token);
end;
revoke all on function public.register_observer(text,text,text,text,text,text,text,text),
  byes_private.register_observer(text,text,text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.register_observer(text,text,text,text,text,text,text,text),
  byes_private.register_observer(text,text,text,text,text,text,text,text) to service_role;

-- Single-record access only. A one-use link lets earlier observers complete
-- their own details without disclosing or replacing their original data.
create function byes_private.observer_identity(observer_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  o byes_private.observers;
  secret_key text;
begin
  if actor is null or not byes_private.staff('registration_officer') then
    raise exception 'Observer access denied';
  end if;
  select b.* into strict o from byes_private.observers b
    join public.events e on b.event_id=e.id where b.id=observer_id and e.edition=2026 for update of b;
  if o.identity_ciphertext is null then
    if o.completion_code is null then
      update byes_private.observers set completion_code=gen_random_uuid() where id=o.id
        returning completion_code into o.completion_code;
    end if;
    insert into byes_private.audit(actor,action,target) values(actor,'observer.completion_link',o.id);
    return jsonb_build_object('completion_token',o.completion_code);
  end if;
  select decrypted_secret into strict secret_key from vault.decrypted_secrets
    where name='byes_observer_identity_2026';
  insert into byes_private.audit(actor,action,target) values(actor,'observer.identity_viewed',o.id);
  return extensions.pgp_sym_decrypt(o.identity_ciphertext,secret_key)::jsonb
    || jsonb_build_object('photo',replace(encode(
      extensions.pgp_sym_decrypt_bytea(o.photo_ciphertext,secret_key),'base64'),E'\n',''));
end $$;
create function public.observer_identity(observer_id uuid)
returns jsonb language sql security invoker set search_path='' as $$
  select byes_private.observer_identity(observer_id)
$$;
revoke all on function public.observer_identity(uuid),byes_private.observer_identity(uuid) from public,anon,authenticated;
grant execute on function public.observer_identity(uuid),byes_private.observer_identity(uuid) to authenticated;
notify pgrst,'reload schema';
