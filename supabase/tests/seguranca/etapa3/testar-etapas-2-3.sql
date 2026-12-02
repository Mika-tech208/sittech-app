-- Teste das etapas 2 e 3 no banco ISOLADO (transação desfeita): parte do estado de PROD (etapa 1 aplicada).
\set ON_ERROR_STOP 1
begin;
do $$ begin if current_database() <> 'sittech_isolado' then raise exception 'TRAVA: só em sittech_isolado'; end if; end $$;
\ir ../etapa1/etapa1.sql
create temp table impressao(fase text, k text);
create or replace function pg_temp.foto(p text) returns void language sql as $f$
  insert into impressao
  select p, 'fn|'||pr.oid::regprocedure::text||'|'||md5(pg_get_functiondef(pr.oid))||'|'||coalesce(array_to_string(pr.proacl,','),'-') from pg_proc pr join pg_namespace n on n.oid=pr.pronamespace where n.nspname='public' and pr.prokind in ('f','p')
  union all select p, 'pol|'||tablename||'.'||policyname||'|'||md5(coalesce(qual,'')||coalesce(with_check,'')||cmd||array_to_string(roles,',')) from pg_policies where schemaname='public'
  union all select p, 'trg|'||event_object_table||'.'||trigger_name||'|'||md5(action_statement) from information_schema.triggers where trigger_schema='public'
  union all select p, 'grant|'||c.relname||'|'||coalesce(array_to_string(c.relacl,','),'-') from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('r','v');
$f$;
select pg_temp.foto('e1');
\ir ../etapa2/etapa2.sql
select pg_temp.foto('e2');
do $$ declare n int; begin select count(*) into n from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='public' and p.proname ilike '%autz%'; raise notice 'PASS etapa 2 aplicada: % funções de autorização', n; end $$;
\ir ../etapa3/etapa3.sql
do $$ declare n int; begin select count(*) into n from pg_policies where schemaname='public'; raise notice 'PASS etapa 3 aplicada: % políticas', n; end $$;
\ir ../etapa3/etapa3-reversao.sql
select pg_temp.foto('r3');
do $$ declare n int; begin
  select count(*) into n from ((select k from impressao where fase='e2' except select k from impressao where fase='r3') union all (select k from impressao where fase='r3' except select k from impressao where fase='e2')) x;
  if n <> 0 then raise exception 'FALHOU: reversão da etapa 3 difere do estado pós-etapa 2 em % itens', n; end if;
  raise notice 'PASS reversão da etapa 3 = estado após a etapa 2';
end $$;
\ir ../etapa2/etapa2-reversao.sql
select pg_temp.foto('r2');
do $$ declare n int; begin
  select count(*) into n from ((select k from impressao where fase='e1' except select k from impressao where fase='r2') union all (select k from impressao where fase='r2' except select k from impressao where fase='e1')) x;
  if n <> 0 then raise exception 'FALHOU: reversão da etapa 2 difere do estado de PROD (etapa 1) em % itens', n; end if;
  raise notice 'PASS reversão da etapa 2 = estado atual de PROD';
end $$;
rollback;
