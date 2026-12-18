-- The PDF labels this amount PAYMENT VERIFIED, so use actual net funds.
do $$
declare body text;
begin
 select pg_get_functiondef(oid) into strict body from pg_proc where pronamespace='byes_private'::regnamespace and proname='admission';
 if position('''fee'',a.total_pkr' in body)=0 then raise exception 'Unexpected admission function'; end if;
 execute replace(body,'''fee'',a.total_pkr','''fee'',byes_private.roster_net(a.id)');
end $$;