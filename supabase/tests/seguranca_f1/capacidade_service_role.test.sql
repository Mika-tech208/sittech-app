-- F1 — teste da leitura por coluna do service_role (Capacidade protegida). Termina em ROLLBACK. Só banco LOCAL (trava de nome).
-- Uso (WSL): psql -d <banco local> -v ON_ERROR_STOP=1 -v mig=<pendentes/...sql> -v rev=<rollbacks/...sql> -f capacidade_service_role.test.sql
\set QUIET on
\o /dev/null
begin;
do $$ begin if current_database() !~ '^sittech_(f9_sec_|f10_|isolado_)' then raise exception 'TRAVA: só banco local de teste'; end if; end $$;
create temp table r (n serial, ok boolean, txt text); grant all on r to public; grant all on r_n_seq to public;
create or replace function pg_temp.chk(c boolean, t text) returns void language sql as $f$ insert into r(ok, txt) values (coalesce(c, false), t) $f$;
-- executa uma consulta como um papel; devolve 'OK:<n linhas>' ou 'ERRO[sqlstate]'
create or replace function pg_temp.como(p_role text, p_sql text) returns text language plpgsql as $f$
declare v bigint;
begin
  perform set_config('request.jwt.claims', json_build_object('role', p_role)::text, true);
  execute format('set local role %I', p_role);
  begin execute 'select count(*) from (' || p_sql || ') x' into v; reset role; return 'OK:' || v;
  exception when others then reset role; return 'ERRO[' || sqlstate || ']'; end;
end $f$;
-- retrato de TODOS os privilégios de coluna e de tabela dos três papéis, das funções e dos dados protegidos
create temp table colpriv as
  select c.relname, a.attname, ro, has_column_privilege(ro, c.oid, a.attnum, 'select') s, has_column_privilege(ro, c.oid, a.attnum, 'insert,update,references') w
    from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped, unnest(array['anon','authenticated','service_role']) ro
   where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','v','m');
create temp table tabpriv as
  select c.relname, ro, has_table_privilege(ro, c.oid, 'select') s, has_table_privilege(ro, c.oid, 'insert,update,delete,truncate') w
    from pg_class c, unnest(array['anon','authenticated','service_role']) ro where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','v','m');
create temp table funcs as
  select p.oid::regprocedure::text f, coalesce(p.proacl::text, '') acl, md5(pg_get_functiondef(p.oid)) d from pg_proc p where p.pronamespace = 'public'::regnamespace;
create temp table pol as select md5(string_agg(tablename||policyname||coalesce(qual,'')||coalesce(with_check,'')||array_to_string(roles,','), '|' order by tablename, policyname)) h from pg_policies where schemaname = 'public';
create temp table dados as select
  (select md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from public.fixed_costs t) fc,
  (select md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from public.variable_entries t) ve,
  (select md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from public.categorias t) ca,
  (select md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from public.configuracoes_empresa t) ce,
  (select md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from public.previsao_itens t) pi,
  (select md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from public.produtos t) pr,
  (select md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from public.funcionario_custos t) fk;
grant select on colpriv, tabpriv, funcs, pol, dados to public;

-- ANTES: o defeito
select pg_temp.chk(pg_temp.como('service_role', 'select id, descricao, valor, ativo from public.fixed_costs') = 'ERRO[42501]', 'antes: service_role recusado em fixed_costs (defeito F1)');
select pg_temp.chk(pg_temp.como('service_role', 'select id, nome from public.categorias') = 'ERRO[42501]', 'antes: service_role recusado em categorias');
select pg_temp.chk(pg_temp.como('service_role', 'select id, dias_uteis, dias_uteis_semana from public.configuracoes_empresa') = 'ERRO[42501]', 'antes: service_role recusado em configuracoes_empresa');
select null from (select set_config('f1.auth_antes', pg_temp.como('authenticated', 'select id, valor from public.fixed_costs') || '/' || pg_temp.como('authenticated', 'select id, nome from public.categorias') || '/' || pg_temp.como('authenticated', 'select id, valor from public.variable_entries'), true)) x;

\i :mig
-- DEPOIS: exatamente as consultas da rota (lerCadastrosBase / lerCustosFixos), como o PostgREST as faz
select pg_temp.chk(pg_temp.como('service_role', 'select id, nome from public.categorias order by nome') = 'OK:' || (select count(*) from public.categorias), 'depois: service_role lê categorias (id, nome) — todas as linhas');
select pg_temp.chk(pg_temp.como('service_role', 'select id, dias_uteis, dias_uteis_semana from public.configuracoes_empresa limit 1') ~ '^OK:', 'depois: service_role lê configuracoes_empresa (dias úteis)');
select pg_temp.chk(pg_temp.como('service_role', 'select f.id, f.descricao, f.valor, f.ativo, c.nome from public.fixed_costs f left join public.categorias c on c.id = f.categoria_id order by f.created_at, f.id') = 'OK:' || (select count(*) from public.fixed_costs), 'depois: service_role lê custos fixos com o nome da categoria — todas as linhas');
select pg_temp.chk(pg_temp.como('service_role', 'select f.id, f.salario_base, k.id, k.descricao, k.valor from public.funcionarios f left join public.funcionario_custos k on k.funcionario_id = f.id order by f.created_at, f.id, k.id') ~ '^OK:', 'depois: service_role lê funcionários com seus custos (lerFuncionarios)');
-- menor privilégio
select pg_temp.chk(pg_temp.como('service_role', 'select * from public.fixed_costs') = 'ERRO[42501]', 'depois: service_role NÃO lê fixed_costs inteira (updated_at fora)');
select pg_temp.chk(pg_temp.como('service_role', 'select id, valor from public.variable_entries') = 'ERRO[42501]', 'depois: service_role continua SEM ler custos variáveis');
select pg_temp.chk(pg_temp.como('service_role', 'select updated_at from public.categorias') = 'ERRO[42501]' and pg_temp.como('service_role', 'select created_at from public.funcionario_custos') = 'ERRO[42501]', 'depois: colunas não concedidas continuam fechadas');
select pg_temp.chk(not has_table_privilege('service_role', 'public.fixed_costs', 'insert') and not has_table_privilege('service_role', 'public.fixed_costs', 'update') and not has_table_privilege('service_role', 'public.fixed_costs', 'delete')
               and not has_table_privilege('service_role', 'public.funcionario_custos', 'insert,update,delete') and not has_table_privilege('service_role', 'public.categorias', 'insert,update,delete') and not has_table_privilege('service_role', 'public.configuracoes_empresa', 'insert,update,delete'), 'depois: service_role sem escrita nas 4 tabelas');
select pg_temp.chk(not exists (select 1 from colpriv p join pg_class c on c.relname = p.relname and c.relnamespace = 'public'::regnamespace join pg_attribute a on a.attrelid = c.oid and a.attname = p.attname
                     where (has_column_privilege(p.ro, c.oid, a.attnum, 'select') <> p.s or has_column_privilege(p.ro, c.oid, a.attnum, 'insert,update,references') <> p.w)
                       and not (p.ro = 'service_role' and (p.relname, p.attname) in (('categorias','id'),('categorias','nome'),('configuracoes_empresa','id'),('configuracoes_empresa','dias_uteis'),('configuracoes_empresa','dias_uteis_semana'),
                                ('fixed_costs','id'),('fixed_costs','descricao'),('fixed_costs','categoria_id'),('fixed_costs','valor'),('fixed_costs','ativo'),('fixed_costs','created_at'),
                                ('funcionario_custos','id'),('funcionario_custos','funcionario_id'),('funcionario_custos','descricao'),('funcionario_custos','valor')))),
               'depois: nenhum outro privilégio de coluna muda (anon, authenticated, service_role em todas as tabelas/views)');
select pg_temp.chk((select count(*) from colpriv p join pg_class c on c.relname = p.relname and c.relnamespace = 'public'::regnamespace join pg_attribute a on a.attrelid = c.oid and a.attname = p.attname
                     where has_column_privilege(p.ro, c.oid, a.attnum, 'select') <> p.s) = 15, 'depois: exatamente 15 colunas passam a ser legíveis (todas do service_role)');
select pg_temp.chk(not exists (select 1 from tabpriv t join pg_class c on c.relname = t.relname and c.relnamespace = 'public'::regnamespace
                     where has_table_privilege(t.ro, c.oid, 'select') <> t.s or has_table_privilege(t.ro, c.oid, 'insert,update,delete,truncate') <> t.w), 'depois: nenhum privilégio de TABELA muda (anon/authenticated/service_role)');
select pg_temp.chk((select count(*) from pg_proc p join funcs f on f.f = p.oid::regprocedure::text where p.pronamespace = 'public'::regnamespace and (coalesce(p.proacl::text, '') <> f.acl or md5(pg_get_functiondef(p.oid)) <> f.d)) = 0
               and (select count(*) from funcs) = (select count(*) from pg_proc where pronamespace = 'public'::regnamespace), 'depois: nenhuma função (motores, RPCs, D3) muda');
select pg_temp.chk((select h from pol) = (select md5(string_agg(tablename||policyname||coalesce(qual,'')||coalesce(with_check,'')||array_to_string(roles,','), '|' order by tablename, policyname)) from pg_policies where schemaname = 'public'), 'depois: nenhuma política RLS muda');
select pg_temp.chk(pg_temp.como('authenticated', 'select id, valor from public.fixed_costs') || '/' || pg_temp.como('authenticated', 'select id, nome from public.categorias') || '/' || pg_temp.como('authenticated', 'select id, valor from public.variable_entries') = current_setting('f1.auth_antes'), 'depois: authenticated com exatamente o mesmo resultado de antes (R2/RLS intactas)');
select pg_temp.chk(pg_temp.como('anon', 'select id from public.fixed_costs') = 'ERRO[42501]' and pg_temp.como('anon', 'select id from public.categorias') = 'ERRO[42501]', 'depois: anon continua recusado');
select pg_temp.chk((select (fc, ve, ca, ce, pi, pr, fk)::text from dados) = (select (
  (select md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from public.fixed_costs t), (select md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from public.variable_entries t),
  (select md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from public.categorias t), (select md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from public.configuracoes_empresa t),
  (select md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from public.previsao_itens t), (select md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from public.produtos t), (select md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from public.funcionario_custos t))::text),
  'depois: custos, categorias, configuração, preços congelados (previsao_itens) e produtos e custos de funcionários idênticos');

-- REVERSÃO volta exatamente ao retrato de antes
\i :rev
select pg_temp.chk(not exists (select 1 from colpriv p join pg_class c on c.relname = p.relname and c.relnamespace = 'public'::regnamespace join pg_attribute a on a.attrelid = c.oid and a.attname = p.attname
                     where has_column_privilege(p.ro, c.oid, a.attnum, 'select') <> p.s or has_column_privilege(p.ro, c.oid, a.attnum, 'insert,update,references') <> p.w), 'reversão: todos os privilégios de coluna idênticos aos de antes');
select pg_temp.chk(pg_temp.como('service_role', 'select id, valor from public.fixed_costs') = 'ERRO[42501]', 'reversão: defeito volta (service_role recusado)');
\i :mig
select pg_temp.chk(pg_temp.como('service_role', 'select f.id, f.valor, c.nome from public.fixed_costs f left join public.categorias c on c.id = f.categoria_id') ~ '^OK:', 'reaplicação: funciona de novo');

\o
\set QUIET off
select n, case when ok then 'ok  ' else 'FALHA' end, txt from r order by n;
select 'RESUMO: ' || count(*) filter (where ok) || '/' || count(*) from r;
rollback;
