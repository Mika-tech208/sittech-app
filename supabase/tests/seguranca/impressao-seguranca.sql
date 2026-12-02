-- Impressão digital de segurança (SOMENTE LEITURA): políticas, privilégios de tabela, EXECUTE de funções, definição das funções, views e RLS.
select 'pol|'||tablename||'.'||policyname||'|'||cmd||'|'||array_to_string(roles,',')||'|'||md5(coalesce(qual,'')||'#'||coalesce(with_check,'')) from pg_policies where schemaname='public'
union all
select 'grant|'||c.relname||'|'||r.rolname||'|'||concat_ws(',', case when has_table_privilege(r.oid,c.oid,'SELECT') then 'S' end, case when has_table_privilege(r.oid,c.oid,'INSERT') then 'I' end, case when has_table_privilege(r.oid,c.oid,'UPDATE') then 'U' end, case when has_table_privilege(r.oid,c.oid,'DELETE') then 'D' end, case when has_table_privilege(r.oid,c.oid,'TRUNCATE') then 'T' end)
  from pg_class c join pg_namespace n on n.oid=c.relnamespace cross join pg_roles r where n.nspname='public' and c.relkind in ('r','v','m') and r.rolname in ('anon','authenticated','service_role')
union all
select 'exec|'||p.oid::regprocedure::text||'|'||r.rolname||'|'||has_function_privilege(r.oid,p.oid,'EXECUTE')::text from pg_proc p join pg_namespace n on n.oid=p.pronamespace cross join pg_roles r where n.nspname='public' and r.rolname in ('anon','authenticated')
union all
select 'fn|'||p.oid::regprocedure::text||'|'||md5(pg_get_functiondef(p.oid)) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prokind in ('f','p')
union all
select 'view|'||c.relname||'|'||coalesce(array_to_string(c.reloptions,','),'-') from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='v'
union all
select 'trg|'||event_object_table||'.'||trigger_name||'|'||md5(action_statement) from information_schema.triggers where trigger_schema='public'
order by 1;
