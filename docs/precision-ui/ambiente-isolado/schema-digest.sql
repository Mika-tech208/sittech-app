-- Impressão digital do esquema public (somente leitura). Uma linha por objeto: tipo|nome|md5
select 'col|'||table_name||'.'||column_name||'|'||md5(data_type||coalesce(column_default,'')||is_nullable)
  from information_schema.columns where table_schema='public'
union all
select 'fn|'||p.proname||'('||pg_get_function_identity_arguments(p.oid)||')|'||md5(pg_get_functiondef(p.oid))
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prokind in ('f','p')
union all
select 'pol|'||tablename||'.'||policyname||'|'||md5(coalesce(qual,'')||coalesce(with_check,'')||cmd||array_to_string(roles,','))
  from pg_policies where schemaname='public'
union all
select 'trg|'||event_object_table||'.'||trigger_name||'|'||md5(action_statement||event_manipulation)
  from information_schema.triggers where trigger_schema='public'
union all
select 'rls|'||relname||'|'||relrowsecurity::text from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r'
order by 1;
