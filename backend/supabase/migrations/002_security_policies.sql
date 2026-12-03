begin;
-- Clients can read their own data. All writes are mediated by the authenticated backend.
do $$
declare t text;
begin
 foreach t in array array['shops','products','stock','sales','suppliers','bills','bill_items','price_history','stock_movements','bill_flags','agent_actions','idempotency_keys'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon, authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('grant all on public.%I to service_role',t);
  if t='shops' then
   execute 'create policy owner_read on public.shops for select to authenticated using(owner_id=(select auth.uid()))';
  else
   execute format('create policy owner_read on public.%I for select to authenticated using(exists(select 1 from public.shops s where s.id=shop_id and s.owner_id=(select auth.uid())))',t);
  end if;
 end loop;
end $$;
-- Retry receipts contain internal request metadata; only server reads them.
revoke select on public.idempotency_keys from authenticated;
commit;
