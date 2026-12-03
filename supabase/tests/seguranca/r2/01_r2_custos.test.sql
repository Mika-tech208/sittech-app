-- R2 / 01 — custos operacionais só para admin/financeiro/custo_hora (migration 20261203120200, INDEPENDENTE da V15).
-- Base: etapas 1–3 + V15-1 + V15-4 (estado depois da publicação completa da V15). Termina em ROLLBACK.
--   (1) admin, histórico+financeiro e histórico+custo/hora: obter_indicadores_producao e obter_paradas_producao idênticos (md5);
--   (2) histórico SEM financeiro/custo_hora: mesmas linhas e demais colunas; custos NULL;
--   (3) colunas de custo congeladas no apontamento: 42501 para o navegador; demais colunas legíveis;
--   (4) o lançamento do operador grava EXATAMENTE o mesmo (custo/hora congelado incluído) com e sem R2;
--   (5) reversão do R2 = catálogo idêntico ao "V15 completo".
--   (6) 04/12: calcular_custo_hora_operacao_vigente fora da chamada direta do navegador (42501 para todos os perfis),
--       e todo chamador interno dela é SECURITY DEFINER (o lançamento continua: ver (4)).
begin;
\ir ../v15/_v15_comum.sql

insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000a0021', 'seg-hist_fin@exemplo.invalid'),
                                          ('00000000-0000-4000-8000-0000000a0022', 'seg-hist_ch@exemplo.invalid');
insert into usuarios (id, auth_user_id, nome, email, papel, ativo) values
  ('00000000-0000-4000-8000-0000000b0021', '00000000-0000-4000-8000-0000000a0021', 'Teste seg hist_fin', 'seg-hist_fin@exemplo.invalid', 'usuario', true),
  ('00000000-0000-4000-8000-0000000b0022', '00000000-0000-4000-8000-0000000a0022', 'Teste seg hist_ch', 'seg-hist_ch@exemplo.invalid', 'usuario', true);
insert into usuario_permissoes (usuario_id, permissao) values
  ('00000000-0000-4000-8000-0000000b0021', 'producao_real_historico'), ('00000000-0000-4000-8000-0000000b0021', 'financeiro'),
  ('00000000-0000-4000-8000-0000000b0022', 'producao_real_historico'), ('00000000-0000-4000-8000-0000000b0022', 'custo_hora');
insert into perfis values ('hist_fin', '00000000-0000-4000-8000-0000000a0021', '00000000-0000-4000-8000-0000000b0021', 'authenticated'),
                          ('hist_ch', '00000000-0000-4000-8000-0000000a0022', '00000000-0000-4000-8000-0000000b0022', 'authenticated');

\ir ../proposta-correcao.sql
\ir ../v15/_v15_aplicar.sql

create temp table r2_expr (nome text primary key, expr text);
insert into r2_expr values
  ('ind_tudo',    '(select md5(coalesce(string_agg(to_jsonb(t)::text, ''|'' order by ordinality), '''')) from public.obter_indicadores_producao(''2000-01-01'', ''2100-01-01'') with ordinality t)'),
  ('ind_sem_cst', '(select md5(coalesce(string_agg((to_jsonb(t) - ''custo_hora_operacao_vigente'' - ''custo_operacional_periodo_vigente'' - ''custo_unitario_referencia_periodo_vigente'')::text, ''|'' order by ordinality), '''')) from public.obter_indicadores_producao(''2000-01-01'', ''2100-01-01'') with ordinality t)'),
  ('ind_custos',  '(select count(custo_hora_operacao_vigente) + count(custo_operacional_periodo_vigente) + count(custo_unitario_referencia_periodo_vigente) from public.obter_indicadores_producao(''2000-01-01'', ''2100-01-01''))'),
  ('par_tudo',    '(select md5(coalesce(string_agg(to_jsonb(t)::text, ''|'' order by ordinality), '''')) from public.obter_paradas_producao(''2000-01-01'', ''2100-01-01'') with ordinality t)'),
  ('par_sem_cst', '(select md5(coalesce(string_agg((to_jsonb(t) - ''custo_hora_operacao_vigente'')::text, ''|'' order by ordinality), '''')) from public.obter_paradas_producao(''2000-01-01'', ''2100-01-01'') with ordinality t)'),
  ('par_custos',  '(select count(custo_hora_operacao_vigente) from public.obter_paradas_producao(''2000-01-01'', ''2100-01-01''))'),
  ('ind_conj',    '(select md5(coalesce(string_agg(to_jsonb(t)::text, ''|'' order by to_jsonb(t)::text), '''')) from public.obter_indicadores_producao(''2000-01-01'', ''2100-01-01'') t)'),
  ('ind_conj_sc', '(select md5(coalesce(string_agg(x, ''|'' order by x), '''')) from (select (to_jsonb(t) - ''custo_hora_operacao_vigente'' - ''custo_operacional_periodo_vigente'' - ''custo_unitario_referencia_periodo_vigente'')::text x from public.obter_indicadores_producao(''2000-01-01'', ''2100-01-01'') t) y)'),
  ('col_custo',   '(select count(custo_hora_operacao_vigente) from public.apontamentos_producao)'),
  ('fn_custo',    '(select count(public.calcular_custo_hora_operacao_vigente(o.id)) from (select id from public.operacoes order by id limit 3) o)'),
  ('col_outras',  '(select count(*) from (select id, data, periodo_id, quantidade_produzida, meta_periodo_vigente, funcionario_id from public.apontamentos_producao) x)');
grant select on r2_expr to public;
create temp table r2_med (fase text, perfil text, nome text, valor text, primary key (fase, perfil, nome));
grant all on r2_med to public;
create or replace function pg_temp.medir(p_fase text) returns void language plpgsql as $f$
declare p text; e record;
begin
  foreach p in array array['admin', 'hist_fin', 'hist_ch', 'so_historico', 'so_custo_hora', 'comum', 'so_ocorr'] loop
    for e in select * from r2_expr loop
      insert into r2_med values (p_fase, p, e.nome, pg_temp.valor_como(p, e.expr));
    end loop;
  end loop;
end $f$;
create or replace function pg_temp.v(p_fase text, p_perfil text, p_nome text) returns text language sql as $f$
  select valor from r2_med where fase = p_fase and perfil = p_perfil and nome = p_nome;
$f$;

-- impressão do catálogo (para a reversão)
create or replace function pg_temp.impressao() returns table (item text) language sql as $f$
  select 'FUN|' || p.oid::regprocedure::text || '|' || p.prosecdef || '|' || md5(pg_get_functiondef(p.oid)) || '|' || coalesce(p.proacl::text, '')
    from pg_proc p where p.pronamespace = 'public'::regnamespace
  union all
  select 'COL|' || c.relname || '|' || a.attname || '|' || r || '|' || has_column_privilege(r, c.oid, a.attnum, 'select')
    from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped, unnest(array['anon','authenticated','service_role']) r
   where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','v')
  union all
  select 'TAB|' || c.relname || '|' || r || '|' || has_table_privilege(r, c.oid, 'select')
    from pg_class c, unnest(array['anon','authenticated','service_role']) r where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','v');
$f$;

-- cenário de lançamento (o mesmo dos testes da V15), sem e com R2
create temp table cen (rotulo text primary key, perfil text, retorno text, id uuid);
grant all on cen to public;
create or replace function pg_temp.cen_rpc(p_rotulo text, p_perfil text, p_expr text) returns void language plpgsql as $f$
declare v text;
begin
  v := pg_temp.valor_como(p_perfil, p_expr, false);
  insert into cen values (p_rotulo, p_perfil, v, case when v !~ '^ERRO' and split_part(v, '|', 2) ~ '^[0-9a-f-]{36}$' then split_part(v, '|', 2)::uuid end);
end $f$;
create or replace function pg_temp.cen_captura() returns text language plpgsql as $f$
declare j text; r record;
begin
  select jsonb_build_object(
    'apontamentos', (select jsonb_agg(to_jsonb(a) - 'id' order by a.idempotency_key) from apontamentos_producao a where a.idempotency_key::text like '00000000-0000-4000-8000-0000000e000%'),
    'paradas', (select jsonb_agg(to_jsonb(p) - 'id' - 'apontamento_id' order by a.idempotency_key, p.minutos, p.descricao)
                  from apontamento_paradas p join apontamentos_producao a on a.id = p.apontamento_id where a.idempotency_key::text like '00000000-0000-4000-8000-0000000e000%'),
    'historico', (select jsonb_agg(to_jsonb(h) - 'id' - 'apontamento_id' order by h.alterado_em, coalesce(h.motivo, ''), h.dados_novos::text)
                    from apontamento_producao_historico h where h.apontamento_id in (select id from cen) or (h.dados_anteriores ->> 'apontamento_id')::uuid in (select id from cen)),
    'rastro', pg_temp.rastro(),
    'recusas', (select jsonb_object_agg(rotulo, retorno) from cen where retorno ~ '^ERRO'))::text into j;
  for r in select rotulo, id from cen where id is not null loop
    j := replace(j, r.id::text, '<' || split_part(r.rotulo, ' ', 1) || '>');
  end loop;
  return j;
end $f$;

savepoint sem_r2;
\ir ../v15/_cenario_lancamento.sql
\set cap_sem :cap
rollback to savepoint sem_r2;

select pg_temp.medir('v15');
create temp table imp_v15 as select item from pg_temp.impressao();

\ir migracoes/migrations/20261203120200_seguranca_r2_custos_so_financeiro.sql

select pg_temp.medir('r2');
savepoint com_r2;
\ir ../v15/_cenario_lancamento.sql
\set cap_com :cap
rollback to savepoint com_r2;

select 'R2|' || fase || '|' || perfil || '|' || nome || '|' || left(valor, 90) from r2_med order by perfil, nome, fase;

select pg_temp.chk(pg_temp.v('v15', 'so_historico', 'ind_custos')::int > 0 and pg_temp.v('v15', 'so_historico', 'col_custo')::int > 0,
  'antes do R2 (prova): histórico SEM financeiro recebe custos em obter_indicadores_producao e na coluna do apontamento');
-- obter_indicadores_producao não tem ORDER BY (como hoje): o CONJUNTO de linhas é comparado (md5 ordenado); paradas também pela ordem
select pg_temp.chk(pg_temp.v('r2', p, n) = pg_temp.v('v15', p, n) and pg_temp.v('r2', p, n) !~ '^ERRO', 'R2: ' || p || ' idêntico em ' || n)
  from unnest(array['admin', 'hist_fin', 'hist_ch']) p, unnest(array['ind_conj', 'par_tudo']) n;
select pg_temp.chk(pg_temp.v('r2', 'so_historico', 'ind_custos') = '0' and pg_temp.v('r2', 'so_historico', 'par_custos') = '0',
  'R2: histórico SEM financeiro/custo_hora recebe custos NULL (indicadores e paradas)');
select pg_temp.chk(pg_temp.v('r2', 'so_historico', n) = pg_temp.v('v15', 'so_historico', n), 'R2: histórico SEM financeiro — demais colunas idênticas (' || n || ')')
  from unnest(array['ind_conj_sc', 'par_sem_cst']) n;
select pg_temp.chk(pg_temp.v('r2', p, 'col_custo') like 'ERRO[42501]%' and pg_temp.v('r2', p, 'col_outras') = pg_temp.v('v15', p, 'col_outras'),
  'R2: ' || p || ' — coluna de custo do apontamento recusada (42501); demais colunas iguais')
  from unnest(array['comum', 'so_historico', 'so_ocorr', 'admin']) p;
select pg_temp.chk(pg_temp.valor_como('so_historico', 'public.pode_ver_custo_operacional()') = 'false' and pg_temp.valor_como('hist_ch', 'public.pode_ver_custo_operacional()') = 'true'
               and pg_temp.valor_como('hist_fin', 'public.pode_ver_custo_operacional()') = 'true' and pg_temp.valor_como('admin', 'public.pode_ver_custo_operacional()') = 'true'
               and pg_temp.valor_como('anon', 'public.pode_ver_custo_operacional()') like 'ERRO[42501]%',
  'R2: pode_ver_custo_operacional — admin/financeiro/custo_hora true; histórico puro false; anon sem EXECUTE');
select pg_temp.chk((:'cap_sem')::jsonb -> 'recusas' = 'null'::jsonb and :'cap_sem' = :'cap_com',
  'R2: o lançamento/edição/conversão/exclusão do operador grava EXATAMENTE o mesmo (custo/hora congelado incluído)');
select pg_temp.chk(pg_temp.v('v15', 'comum', 'fn_custo')::int > 0 and pg_temp.v('v15', 'so_historico', 'fn_custo')::int > 0,
  'antes do R2 (prova): operador e histórico chamam calcular_custo_hora_operacao_vigente direto e recebem o custo/hora');
select pg_temp.chk(pg_temp.v('r2', p, 'fn_custo') like 'ERRO[42501]%', 'R2: ' || p || ' — calcular_custo_hora_operacao_vigente direto recusado (42501)')
  from unnest(array['comum', 'so_historico', 'so_ocorr', 'so_custo_hora', 'hist_fin', 'admin']) p;
select pg_temp.chk(not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname <> 'calcular_custo_hora_operacao_vigente'
                                  and p.prosrc ~ 'calcular_custo_hora_operacao_vigente' and not p.prosecdef),
  'R2: todo chamador interno de calcular_custo_hora_operacao_vigente é SECURITY DEFINER (não depende do EXECUTE do navegador)');
select pg_temp.chk(not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'obter_paradas_producao__nucleo'
                                  and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))),
  'R2: núcleo de obter_paradas_producao fora do navegador');

\ir migracoes/rollbacks/20261203120200_seguranca_r2_custos_so_financeiro.sql
create temp table imp_rev as select item from pg_temp.impressao();
select 'DIF|' || item from ((select item from imp_v15 except select item from imp_rev) union all (select item from imp_rev except select item from imp_v15)) x;
select pg_temp.chk(not exists (select item from imp_v15 except select item from imp_rev) and not exists (select item from imp_rev except select item from imp_v15),
  'REVERSÃO R2: catálogo idêntico ao da V15 completa (funções com definição/ACL, privilégios por coluna e de tabela)');
select pg_temp.medir('rev');
select pg_temp.chk(pg_temp.v('rev', p, n) = pg_temp.v('v15', p, n), 'REVERSÃO R2: ' || p || ' volta ao de antes (' || n || ')')
  from unnest(array['admin', 'so_historico', 'comum']) p, unnest(array['ind_conj', 'par_tudo', 'col_custo', 'fn_custo']) n;

rollback;
