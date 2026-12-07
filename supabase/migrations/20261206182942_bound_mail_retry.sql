create or replace function byes_private.mail_job(operation text,args jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare m byes_private.mail_outbox; email text;
begin
 if operation='claim' then
 if not exists(select from byes_private.mail_settings) then return null; end if;
 update byes_private.mail_outbox set status='failed',lease=null where status in ('queued','sending') and due<=now() and (started<now()-interval '22 hours' or attempts>=8);
 select * into m from byes_private.mail_outbox where status in ('queued','sending') and due<=now() order by due,notice limit 1 for update skip locked;
 if not found then return null;end if;
 select u.email into email from auth.users u join public.notifications n on n.recipient=u.id where n.id=m.notice and u.email_confirmed_at is not null;
 if email is null then update byes_private.mail_outbox set status='failed' where notice=m.notice;return null;end if;
 update byes_private.mail_outbox set status='sending',attempts=attempts+1,started=coalesce(started,now()),due=now()+interval '2 minutes',lease=gen_random_uuid() where notice=m.notice returning * into m;
 return jsonb_build_object('id',m.notice,'lease',m.lease,'email',email,'kind',m.kind);
 end if;
 if operation not in ('accepted','retry','failed') then raise exception 'Unknown operation';end if;
 update byes_private.mail_outbox set status=case operation when 'retry' then 'queued' else operation end,
 due=now()+make_interval(secs=>greatest(30 * (1 << least(attempts,8)),least(86400,coalesce((args->>'delay')::numeric,0))::int)),lease=null
 where notice=(args->>'id')::uuid and lease=(args->>'lease')::uuid and status='sending';
 return to_jsonb(found);
end $$;
