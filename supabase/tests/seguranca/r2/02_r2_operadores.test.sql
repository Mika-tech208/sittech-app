-- R2 / 02 (04/12) — os 2 OPERADORES reais de PROD continuam trabalhando com V15-1 + V15-4 + R2.
-- Banco: cópia isolada com as MIGRATIONS de origin/main f10e322 (etapas 1–3 + V15-1 = PROD hoje). Termina em ROLLBACK.
-- Uso (WSL):
--   psql -d sittech_isolado_v15d -v ON_ERROR_STOP=1 -v v15_4=<.../pendentes/20261203120100_...sql> -v r2=<.../pendentes/20261203120200_...sql> \
--        -v r2_rev=<.../rollbacks/20261203120200_...sql> -v v15_4_rev=<.../rollbacks/20261203120100_...sql> -f 02_r2_operadores.test.sql
-- Perfis: 'comum' e 'comum2' são as 2 contas de operador do backup; as chaves são conferidas contra as de PROD
-- (leitura de 04/12: operador A = escala_fechamento + apontamento + realizados + ocorrências; operador B = ausências + apontamento
-- + realizados + ocorrências; nenhum tem histórico, Financeiro ou Custo por hora).
-- Prova:
--   (1) cada operador grava EXATAMENTE o mesmo (todas as colunas, inclusive custo/hora e preço congelados) e lê exatamente
--       o mesmo nas telas dele, antes (V15-1) e depois (V15-1 + V15-4 + R2);
--   (2) nenhuma ação dele é recusada depois que não fosse recusada antes;
--   (3) proteções comprovadas por consulta DIRETA como o papel authenticated com o JWT do operador (não pela tela):
--       colunas de custo e de preço, jsonb do histórico, função de custo/hora, views de preço;
--   (4) reversão (R2 → V15-4) devolve o catálogo de antes.
begin;
\ir ../v15/_v15_comum.sql

select pg_temp.chk((select chaves from perfil_chaves where perfil = 'comum') = '{ausencias_funcionarios,producao_real_apontamento,producao_real_apontamentos_realizados,producao_real_ocorrencias}'
               and (select chaves from perfil_chaves where perfil = 'comum2') = '{escala_fechamento,producao_real_apontamento,producao_real_apontamentos_realizados,producao_real_ocorrencias}',
  'pré: comum/comum2 têm EXATAMENTE as chaves dos 2 operadores de PROD (leitura 04/12)');
select pg_temp.chk(to_regprocedure('public.pode_ver_preco_venda()') is not null and has_column_privilege('authenticated', 'public.produtos', 'valor_unitario', 'select')
               and has_function_privilege('authenticated', 'public.calcular_custo_hora_operacao_vigente(uuid)', 'execute'),
  'pré: banco no estado de PROD hoje (V15-1 aplicada; coluna de preço e função de custo/hora ainda abertas)');

create temp table cen (rotulo text primary key, perfil text, retorno text, id uuid);
grant all on cen to public;
create or replace function pg_temp.cen_rpc(p_rotulo text, p_perfil text, p_expr text) returns void language plpgsql as $f$
declare v text;
begin
  v := pg_temp.valor_como(p_perfil, p_expr, false);
  insert into cen values (p_rotulo, p_perfil, v, case when v !~ '^ERRO' and split_part(v, '|', 2) ~ '^[0-9a-f-]{36}$' then split_part(v, '|', 2)::uuid end);
end $f$;
create or replace function pg_temp.rotular(j text) returns text language plpgsql as $f$
declare r record;
begin
  for r in select rotulo, id from cen where id is not null loop j := replace(j, r.id::text, '<' || split_part(r.rotulo, ' ', 1) || '>'); end loop;
  return j;
end $f$;

-- sondas DIRETAS (consulta como o operador, papel authenticated): valor obtido ou ERRO[sqlstate]
create temp table sonda (fase text, perfil text, via text, valor text, primary key (fase, perfil, via));
grant all on sonda to public;
create or replace function pg_temp.sondar(p_fase text) returns void language plpgsql as $f$
declare p text; s record;
begin
  foreach p in array array['comum', 'comum2'] loop
    for s in select * from (values
      ('C1 apontamentos.custo_hora_operacao_vigente', '(select count(custo_hora_operacao_vigente) from public.apontamentos_producao)'),
      ('C2 apontamentos.custo_operacional_periodo_vigente', '(select count(custo_operacional_periodo_vigente) from public.apontamentos_producao)'),
      ('C3 apontamentos.custo_unitario_referencia_periodo_vigente', '(select count(custo_unitario_referencia_periodo_vigente) from public.apontamentos_producao)'),
      ('C4 calcular_custo_hora_operacao_vigente()', '(select count(public.calcular_custo_hora_operacao_vigente(o.id)) from (select id from public.operacoes order by id limit 3) o)'),
      ('C5 obter_indicadores_producao (custos)', '(select count(custo_hora_operacao_vigente) from public.obter_indicadores_producao(''2000-01-01'', ''2100-01-01''))'),
      ('C6 obter_paradas_producao (custos)', '(select count(custo_hora_operacao_vigente) from public.obter_paradas_producao(''2000-01-01'', ''2100-01-01''))'),
      ('P1 produtos.valor_unitario', '(select count(valor_unitario) from public.produtos)'),
      ('P2 previsao_itens.valor_unitario', '(select count(valor_unitario) from public.previsao_itens)'),
      ('P3 apontamentos.valor_unitario_produto_vigente', '(select count(valor_unitario_produto_vigente) from public.apontamentos_producao)'),
      ('P4 histórico jsonb dados_novos', '(select count(dados_novos) from public.apontamento_producao_historico)'),
      ('P5 regularização jsonb novo', '(select count(novo) from public.apontamento_regularizacao_historica)'),
      ('P6 escala_plano_versoes.entrada', '(select count(entrada) from public.escala_plano_versoes)'),
      ('P7 view produtos_preco_venda', '(select count(valor_unitario) from public.produtos_preco_venda)'),
      ('P8 view apontamentos_producao_preco_venda', '(select count(valor_unitario_produto_vigente) from public.apontamentos_producao_preco_venda)'),
      ('P9 select * produtos (= select=* do REST)', '(select count(*) from (select * from public.produtos) x)'),
      ('N1 colunas de trabalho do apontamento', '(select count(*) from (select id, data, periodo_id, maquina_id, produto_id, funcionario_id, quantidade_produzida, quantidade_refugo, status, meta_periodo_vigente, duracao_periodo_horas_vigente from public.apontamentos_producao) x)')
    ) t(via, expr) loop
      insert into sonda values (p_fase, p, s.via, left(regexp_replace(pg_temp.valor_como(p, s.expr, true), '\s+', ' ', 'g'), 100));
    end loop;
  end loop;
end $f$;
create or replace function pg_temp.so(p_fase text, p_perfil text, p_via text) returns text language sql as $f$
  select valor from sonda where fase = p_fase and perfil = p_perfil and via like p_via || ' %';
$f$;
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

-- ===== FASE A: estado de PROD hoje (V15-1) =====
select pg_temp.sondar('A');
create temp table imp_a as select item from pg_temp.impressao();
savepoint a1; \set op comum
\ir _cenario_operador.sql
\set capA_comum :cap
rollback to savepoint a1;
savepoint a2; \set op comum2
\ir _cenario_operador.sql
\set capA_comum2 :cap
rollback to savepoint a2;

-- ===== FASE B: V15-1 + V15-4 (supabase/pendentes de origin/main) + R2 (sec/r2-custos-historico) =====
\i :v15_4
\i :r2
select pg_temp.sondar('B');
savepoint b1; \set op comum
\ir _cenario_operador.sql
\set capB_comum :cap
rollback to savepoint b1;
savepoint b2; \set op comum2
\ir _cenario_operador.sql
\set capB_comum2 :cap
rollback to savepoint b2;

-- relatório (sem valores: só contagens, códigos de erro e md5)
select 'SONDA|' || perfil || '|' || via || '|A=' || max(valor) filter (where fase = 'A') || '|B=' || max(valor) filter (where fase = 'B') from sonda group by perfil, via order by perfil, via;
select 'RET|comum|A=' || ((:'capA_comum')::jsonb -> 'retornos')::text;
select 'RET|comum2|A=' || ((:'capA_comum2')::jsonb -> 'retornos')::text;
select 'CONGELADO|' || x.p || '|custo/hora não nulo A=' || ((x.a)::jsonb ->> 'custo_congelado_nao_nulo') || ' B=' || ((x.b)::jsonb ->> 'custo_congelado_nao_nulo')
       || '|preço não nulo A=' || ((x.a)::jsonb ->> 'preco_congelado_nao_nulo') || ' B=' || ((x.b)::jsonb ->> 'preco_congelado_nao_nulo')
  from (values ('comum', :'capA_comum', :'capB_comum'), ('comum2', :'capA_comum2', :'capB_comum2')) x(p, a, b);
select 'MD5|' || x.p || '|A=' || md5(x.a) || '|B=' || md5(x.b) from (values ('comum', :'capA_comum', :'capB_comum'), ('comum2', :'capA_comum2', :'capB_comum2')) x(p, a, b);

select 'DIFKEY|' || x.p || '|' || k.key || coalesce('|' || (select string_agg(k2.key, ',') from jsonb_each(case when jsonb_typeof(k.value) = 'object' then k.value else '{}' end) k2
         where k2.value is distinct from ((x.b)::jsonb -> k.key -> k2.key)), '')
  from (values ('comum', :'capA_comum', :'capB_comum'), ('comum2', :'capA_comum2', :'capB_comum2')) x(p, a, b), jsonb_each((x.a)::jsonb) k
 where k.value is distinct from ((x.b)::jsonb -> k.key);
select 'LEIT|' || x.p || '|' || k.key || '|' || case when k.value ~ '^ERRO' then left(k.value, 140) else 'ok (' || length(k.value) || ' car.)' end
  from (values ('comum', :'capB_comum'), ('comum2', :'capB_comum2')) x(p, b), jsonb_each_text((x.b)::jsonb -> 'leituras') k order by 1;
-- (1) gravações e leituras idênticas
select pg_temp.chk(:'capA_comum' = :'capB_comum', 'R2×operador B (Ausências): gravações (todas as colunas, custo/hora e preço congelados) e leituras das telas IDÊNTICAS antes × depois');
select pg_temp.chk(:'capA_comum2' = :'capB_comum2', 'R2×operador A (Fechamento): gravações (todas as colunas, custo/hora e preço congelados) e leituras das telas IDÊNTICAS antes × depois');
-- (2) tudo o que o operador faz hoje continua sendo aceito (e as recusas por chave são as mesmas)
select pg_temp.chk(not exists (select 1 from jsonb_each_text((:'capB_comum')::jsonb -> 'retornos') where value <> 'ok'),
  'operador B: os 13 fluxos (S1–S9, A1–A4) aceitos com V15-1 + V15-4 + R2');
select pg_temp.chk(not exists (select 1 from jsonb_each_text((:'capB_comum2')::jsonb -> 'retornos') where key like 'S%' and value <> 'ok')
               and not exists (select 1 from jsonb_each_text((:'capB_comum2')::jsonb -> 'retornos') where key like 'A%' and value not like 'ERRO[P0001]: Usuário não tem permissão%'),
  'operador A: os 9 fluxos de apontamento/ocorrência aceitos; ausência recusada (sem a chave) — igual a hoje');
-- L3 (trechos de ocorrência) é da tela Paradas do HISTÓRICO, que o operador não tem: recusada hoje e depois, igual (controle negativo)
select pg_temp.chk(not exists (select 1 from jsonb_each_text((:'capB_comum')::jsonb -> 'leituras') where value ~ '^ERRO' and key not like 'L3 %')
               and not exists (select 1 from jsonb_each_text((:'capB_comum2')::jsonb -> 'leituras') where value ~ '^ERRO' and key not like 'L3 %'),
  'leituras das telas do operador (Realizados, painel, ausências, ocorrências, paradas do apontamento, período, cadastros): nenhuma recusa');
select pg_temp.chk(((:'capB_comum')::jsonb ->> 'custo_congelado_nao_nulo')::int >= 3 and ((:'capB_comum2')::jsonb ->> 'custo_congelado_nao_nulo')::int >= 3
               and ((:'capB_comum')::jsonb ->> 'preco_congelado_nao_nulo') = ((:'capB_comum')::jsonb ->> 'custo_congelado_nao_nulo'),
  'custo/hora e preço CONTINUAM congelados em todo apontamento de produção gravado pelo operador (lido como superusuário)');
-- (3) proteções por consulta direta como o operador (papel authenticated + JWT)
select pg_temp.chk(pg_temp.so('A', p, v) ~ '^[0-9]+$' and pg_temp.so('A', p, v)::int > 0, 'prova (hoje): ' || p || ' lê pela API ' || v)
  from unnest(array['comum', 'comum2']) p, unnest(array['C1', 'C2', 'C3', 'C4', 'P1', 'P2', 'P3', 'P4']) v;
select pg_temp.chk(pg_temp.so('B', p, v) like 'ERRO[42501]%', 'protegido (V15-4+R2): ' || p || ' recebe 42501 em ' || v)
  from unnest(array['comum', 'comum2']) p, unnest(array['C1', 'C2', 'C3', 'C4', 'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P9']) v;
select pg_temp.chk(pg_temp.so('B', p, v) = '0', 'protegido: ' || p || ' recebe 0 linhas em ' || v)
  from unnest(array['comum', 'comum2']) p, unnest(array['P7', 'P8']) v;
select pg_temp.chk(pg_temp.so('B', p, 'N1') = pg_temp.so('A', p, 'N1'), 'colunas de trabalho do apontamento continuam legíveis para ' || p)
  from unnest(array['comum', 'comum2']) p;
select pg_temp.chk(pg_temp.so('A', p, v) = pg_temp.so('B', p, v) and pg_temp.so('B', p, v) !~ '^[1-9]', 'indicadores/paradas (' || v || '): ' || p || ' sem custo antes e depois (' || pg_temp.so('B', p, v) || ')')
  from unnest(array['comum', 'comum2']) p, unnest(array['C5', 'C6']) v;

-- (4) reversão R2 → V15-4 = catálogo de antes
\i :r2_rev
\i :v15_4_rev
create temp table imp_rev as select item from pg_temp.impressao();
select 'DIF|' || item from ((select item from imp_a except select item from imp_rev) union all (select item from imp_rev except select item from imp_a)) x;
select pg_temp.chk(not exists (select item from imp_a except select item from imp_rev) and not exists (select item from imp_rev except select item from imp_a),
  'REVERSÃO R2 → V15-4: catálogo idêntico ao de PROD hoje (funções/ACL, privilégios por coluna e de tabela)');
rollback;
