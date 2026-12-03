-- READ-ONLY verification, NOT a migration. Optional SQL Editor catalog evidence.
-- Contains no DDL, INSERT, UPDATE, DELETE, or function calls that mutate data.
with expected(name) as (values
 ('shops'),('products'),('stock'),('sales'),('suppliers'),('bills'),('bill_items'),
 ('price_history'),('stock_movements'),('bill_flags'),('agent_actions'),('idempotency_keys'))
select jsonb_build_object(
 'tables',(select jsonb_agg(jsonb_build_object('name',e.name,'exists',c.oid is not null,'rls_enabled',c.relrowsecurity,'rls_forced',c.relforcerowsecurity))
           from expected e left join pg_namespace n on n.nspname='public' left join pg_class c on c.relnamespace=n.oid and c.relname=e.name and c.relkind='r'),
 'policies',(select jsonb_agg(to_jsonb(p)) from pg_policies p where schemaname='public' and tablename in(select name from expected)),
 'constraints',(select jsonb_agg(jsonb_build_object('table',cl.relname,'name',c.conname,'type',c.contype,'validated',c.convalidated,'definition',pg_get_constraintdef(c.oid)))
                from pg_constraint c join pg_class cl on cl.oid=c.conrelid join pg_namespace n on n.oid=cl.relnamespace where n.nspname='public' and cl.relname in(select name from expected)),
 'indexes',(select jsonb_agg(to_jsonb(i)) from pg_indexes i where schemaname='public' and tablename in(select name from expected)),
 'functions',(select jsonb_agg(jsonb_build_object('name',p.proname,'arguments',pg_get_function_identity_arguments(p.oid),'security_definer',p.prosecdef,'config',p.proconfig,'definition',pg_get_functiondef(p.oid),
                 'anon_execute',has_function_privilege('anon',p.oid,'EXECUTE'),'authenticated_execute',has_function_privilege('authenticated',p.oid,'EXECUTE'),'service_execute',has_function_privilege('service_role',p.oid,'EXECUTE')))
              from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in('ensure_shop','shop_execute','decimal_json','seed_synthetic_demo')),
 'table_grants',(select jsonb_agg(to_jsonb(g)) from information_schema.role_table_grants g where table_schema='public' and table_name in(select name from expected) and grantee in('anon','authenticated','service_role'))
) as smartshop_schema_verification;
