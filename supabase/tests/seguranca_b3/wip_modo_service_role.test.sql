-- B3 — teste do grant escala_wip_modo() → service_role. Termina em ROLLBACK. Só banco LOCAL (trava de nome).
-- Uso (WSL): psql -d <banco local> -v ON_ERROR_STOP=1 -v mig=<pendentes/...sql> -v rev=<rollbacks/...sql> -f wip_modo_service_role.test.sql
\set QUIET on
begin;
do $$ begin if current_database() !~ '^sittech_(f9_sec_|isolado_)' then raise exception 'TRAVA: só banco local de teste'; end if; end $$;
create temp table r (n serial, ok boolean, txt text); grant all on r to public; grant all on r_n_seq to public;
create or replace function pg_temp.chk(c boolean, t text) returns void language sql as $f$ insert into r(ok, txt) values (coalesce(c, false), t) $f$;
create or replace function pg_temp.como(p_role text, p_sub uuid) returns text language plpgsql as $f$
declare v text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_sub, 'role', p_role)::text, true);
  -- SQL dinâmico: a checagem de EXECUTE ocorre a cada chamada (expressão simples do plpgsql ficaria em cache entre papéis)
  execute format('set local role %I', p_role);
  begin execute 'select public.escala_wip_modo()' into v; exception when others then v := 'ERRO[' || sqlstate || ']'; end;
  reset role;
  return v;
end $f$;
create temp table imp as
  select p.oid::regprocedure::text f, coalesce(p.proacl::text, '') acl, md5(pg_get_functiondef(p.oid)) d from pg_proc p where p.pronamespace = 'public'::regnamespace;
create temp table tabs as
  select c.relname, r, has_table_privilege(r, c.oid, 'select') s, has_table_privilege(r, c.oid, 'insert,update,delete') w
    from pg_class c, unnest(array['anon','authenticated','service_role']) r where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','v');
create temp table dados as
  select (select md5(coalesce(string_agg(chave || '=' || valor::text, ',' order by chave), '')) from escala_parametros) par,
         (select count(*) from wip_controle) c, (select count(*) from wip_confirmacoes) cf, (select count(*) from wip_ajustes) aj, (select count(*) from wip_saldo_semanal) ss;
grant select on imp, tabs, dados to public;
select null from (select set_config('b3.admin', (select auth_user_id::text from usuarios where papel = 'admin' and ativo order by email limit 1), true)) x;
select pg_temp.chk(pg_temp.como('service_role', null) = 'ERRO[42501]', 'antes: service_role recebe 42501 (defeito da rota /api/escala/wip)');
select pg_temp.chk(pg_temp.como('authenticated', current_setting('b3.admin')::uuid) is not null and pg_temp.como('authenticated', current_setting('b3.admin')::uuid) !~ '^ERRO', 'antes: authenticated (admin) lê o modo');
select pg_temp.chk(pg_temp.como('anon', null) = 'ERRO[42501]', 'antes: anon recusado');

\i :mig
select pg_temp.chk(pg_temp.como('service_role', null) = (select coalesce((select valor #>> '{}' from escala_parametros where chave = 'wip_modo'), 'desligado')), 'depois: service_role lê exatamente o valor de wip_modo');
select pg_temp.chk(pg_temp.como('anon', null) = 'ERRO[42501]', 'depois: anon continua recusado');
select pg_temp.chk(not has_function_privilege('anon', 'public.escala_wip_modo()', 'execute') and has_function_privilege('authenticated', 'public.escala_wip_modo()', 'execute'), 'depois: anon sem / authenticated com EXECUTE (igual a antes)');
select pg_temp.chk((select count(*) from pg_proc p join imp on imp.f = p.oid::regprocedure::text where p.pronamespace = 'public'::regnamespace and (coalesce(p.proacl::text, '') <> imp.acl or md5(pg_get_functiondef(p.oid)) <> imp.d)) = 1
               and (select count(*) from imp) = (select count(*) from pg_proc where pronamespace = 'public'::regnamespace), 'depois: só 1 função muda de ACL (escala_wip_modo); nenhuma definição muda');
select pg_temp.chk(not exists (select 1 from pg_class c join tabs t on t.relname = c.relname where c.relnamespace = 'public'::regnamespace and (has_table_privilege(t.r, c.oid, 'select') <> t.s or has_table_privilege(t.r, c.oid, 'insert,update,delete') <> t.w)), 'depois: nenhum privilégio de tabela/view muda (anon/authenticated/service_role)');
select pg_temp.chk((select (par, c, cf, ak, ss)::text from (select (select md5(coalesce(string_agg(chave || '=' || valor::text, ',' order by chave), '')) from escala_parametros) par, (select count(*) from wip_controle) c, (select count(*) from wip_confirmacoes) cf, (select count(*) from wip_ajustes) ak, (select count(*) from wip_saldo_semanal) ss) x) = (select (par, c, cf, aj, ss)::text from dados), 'depois: parâmetros (flags) e estoque intermediário (wip_*) idênticos');

\i :rev
select pg_temp.chk(pg_temp.como('service_role', null) = 'ERRO[42501]', 'reversão: service_role volta a 42501');
select pg_temp.chk(not exists (select 1 from pg_proc p join imp on imp.f = p.oid::regprocedure::text where p.pronamespace = 'public'::regnamespace and (coalesce(p.proacl::text, '') <> imp.acl or md5(pg_get_functiondef(p.oid)) <> imp.d)), 'reversão: ACL e definições idênticas às de antes');
\set QUIET off
select case when ok then 'PASS: ' else 'FALHOU: ' end || txt from r order by n;
select 'TOTAL ' || count(*) filter (where ok) || '/' || count(*) from r;
rollback;
