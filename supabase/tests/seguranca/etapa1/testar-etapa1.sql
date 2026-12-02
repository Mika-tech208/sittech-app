-- Teste da etapa 1 no banco ISOLADO, tudo numa transação desfeita no final.
\set ON_ERROR_STOP 1
begin;
do $$ begin if current_database() <> 'sittech_isolado' then raise exception 'TRAVA: só em sittech_isolado'; end if; end $$;
create temp table antes as
  select 'grant|'||c.relname||'|'||r.rolname||'|'||concat_ws(',', case when has_table_privilege(r.oid,c.oid,'SELECT') then 'S' end, case when has_table_privilege(r.oid,c.oid,'INSERT') then 'I' end, case when has_table_privilege(r.oid,c.oid,'UPDATE') then 'U' end, case when has_table_privilege(r.oid,c.oid,'DELETE') then 'D' end, case when has_table_privilege(r.oid,c.oid,'TRUNCATE') then 'T' end, case when has_table_privilege(r.oid,c.oid,'REFERENCES') then 'R' end, case when has_table_privilege(r.oid,c.oid,'TRIGGER') then 'G' end) as k
    from pg_class c join pg_namespace n on n.oid=c.relnamespace cross join pg_roles r where n.nspname='public' and c.relkind in ('r','v','m') and r.rolname in ('anon','authenticated','service_role')
  union all select 'exec|'||p.oid::regprocedure::text||'|'||r.rolname||'|'||has_function_privilege(r.oid,p.oid,'EXECUTE') from pg_proc p join pg_namespace n on n.oid=p.pronamespace cross join pg_roles r where n.nspname='public' and r.rolname in ('anon','authenticated','service_role','public')
  union all select 'view|'||c.relname||'|'||coalesce(array_to_string(c.reloptions,','),'-') from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='v';
\ir etapa1.sql
do $$ declare n int; begin
  select count(*) into n from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='public' and has_function_privilege('anon', p.oid, 'execute');
  if n <> 0 then raise exception 'FALHOU: anon ainda executa % funções', n; end if;
  select count(*) into n from pg_class c join pg_namespace s on s.oid=c.relnamespace where s.nspname='public' and c.relkind='v' and 'security_invoker=true' = any(c.reloptions) and c.relname in ('escala_fechamentos_vigentes','escala_fechamento_estado','escala_contagens_fechamento_para_motor','escala_fechamento_duracao','escala_wip_erro','escala_wip_erro_dia','escala_wip_erro_maquina','escala_wip_erro_produto');
  if n <> 8 then raise exception 'FALHOU: % views com security_invoker (esperado 8)', n; end if;
  select count(*) into n from pg_class c join pg_namespace s on s.oid=c.relnamespace cross join pg_roles r where s.nspname='public' and c.relkind in ('r','v') and r.rolname in ('anon','authenticated') and has_table_privilege(r.oid,c.oid,'TRUNCATE');
  if n <> 0 then raise exception 'FALHOU: % TRUNCATE restantes', n; end if;
  select count(*) into n from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='public' and has_function_privilege('authenticated', p.oid, 'execute');
  raise notice 'PASS: anon 0 funções; 8 views invoker; 0 TRUNCATE; authenticated executa % funções', n;
end $$;
-- o servidor (service_role) continua lendo todas as views alteradas
set local role service_role;
select 'service_role lê', (select count(*) from escala_fechamentos_vigentes), (select count(*) from escala_fechamento_estado), (select count(*) from escala_contagens_fechamento_para_motor), (select count(*) from escala_fechamento_duracao), (select count(*) from escala_wip_erro), (select count(*) from escala_wip_erro_dia), (select count(*) from escala_wip_erro_maquina), (select count(*) from escala_wip_erro_produto);
reset role;
\ir etapa1-reversao.sql
do $$ declare n int; begin
  with depois as (
  select 'grant|'||c.relname||'|'||r.rolname||'|'||concat_ws(',', case when has_table_privilege(r.oid,c.oid,'SELECT') then 'S' end, case when has_table_privilege(r.oid,c.oid,'INSERT') then 'I' end, case when has_table_privilege(r.oid,c.oid,'UPDATE') then 'U' end, case when has_table_privilege(r.oid,c.oid,'DELETE') then 'D' end, case when has_table_privilege(r.oid,c.oid,'TRUNCATE') then 'T' end, case when has_table_privilege(r.oid,c.oid,'REFERENCES') then 'R' end, case when has_table_privilege(r.oid,c.oid,'TRIGGER') then 'G' end) as k
    from pg_class c join pg_namespace s on s.oid=c.relnamespace cross join pg_roles r where s.nspname='public' and c.relkind in ('r','v','m') and r.rolname in ('anon','authenticated','service_role')
  union all select 'exec|'||p.oid::regprocedure::text||'|'||r.rolname||'|'||has_function_privilege(r.oid,p.oid,'EXECUTE') from pg_proc p join pg_namespace s on s.oid=p.pronamespace cross join pg_roles r where s.nspname='public' and r.rolname in ('anon','authenticated','service_role','public')
  union all select 'view|'||c.relname||'|'||coalesce(array_to_string(c.reloptions,','),'-') from pg_class c join pg_namespace s on s.oid=c.relnamespace where s.nspname='public' and c.relkind='v')
  select count(*) into n from ((select k from antes except select k from depois) union all (select k from depois except select k from antes)) x;
  if n <> 0 then raise exception 'FALHOU: reversão difere do original em % itens', n; end if;
  raise notice 'PASS: reversão restaura privilégios e views idênticos ao original';
end $$;
rollback;
