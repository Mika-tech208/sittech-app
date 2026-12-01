-- 90 — Golden master de LEITURA: resultados de RPCs determinísticas sobre os dados restaurados, numa
-- semana fechada (16–22/11/2026; paradas/trechos em 26/10–01/11, semana com ocorrências). Cada linha "GM|..." vai para saida/golden_master.out e é comparada com
-- esperado/golden_master.out pelo executar.ps1. Sem nomes: só contagens, somas e hash (md5) do conteúdo.
begin;
\ir _comum.sql
\pset format unaligned
\pset tuples_only on
select pg_temp.como('admin');

with p as (select * from public.obter_paradas_producao('2026-10-26', '2026-11-01', null, null, null, null, null))
select 'GM|obter_paradas_producao|2026-10-26..11-01|linhas=' || count(*) || '|minutos=' || coalesce(sum(minutos), 0) || '|valor_atribuido=' || coalesce(round(sum(valor_atribuido_operacao), 4), 0)
       || '|md5=' || md5(coalesce(string_agg(row_to_json(p)::text, '|' order by row_to_json(p)::text), '')) from p;

with i as (select * from public.obter_indicadores_producao('2026-11-16', '2026-11-22', null, null, null, null, null))
select 'GM|obter_indicadores_producao|2026-11-16..22|linhas=' || count(*) || '|produzido=' || coalesce(sum(quantidade_produzida), 0) || '|refugo=' || coalesce(sum(quantidade_refugo), 0)
       || '|min_parados=' || coalesce(sum(minutos_parados), 0) || '|custo_op=' || coalesce(round(sum(custo_operacional_periodo_vigente), 4), 0)
       || '|md5=' || md5(coalesce(string_agg(row_to_json(i)::text, '|' order by row_to_json(i)::text), '')) from i;

with r as (select * from public.obter_realizado_previsao_por_semana('2026-11-16'))
select 'GM|obter_realizado_previsao_por_semana|2026-11-16|linhas=' || count(*) || '|qtd_boa=' || coalesce(sum(quantidade_boa), 0)
       || '|md5=' || md5(coalesce(string_agg(row_to_json(r)::text, '|' order by row_to_json(r)::text), '')) from r;

with r as (select * from public.obter_apontado_real_previsao_por_semana('2026-11-16'))
select 'GM|obter_apontado_real_previsao_por_semana|2026-11-16|linhas=' || count(*) || '|qtd_boa=' || coalesce(sum(quantidade_boa), 0) || '|n_apont=' || coalesce(sum(n_apontamentos), 0)
       || '|md5=' || md5(coalesce(string_agg(row_to_json(r)::text, '|' order by row_to_json(r)::text), '')) from r;

with t as (select * from public.obter_trechos_ocorrencia_sem_apontamento('2026-10-26', '2026-11-01', null, null, null, null, null))
select 'GM|obter_trechos_ocorrencia_sem_apontamento|2026-10-26..11-01|linhas=' || count(*) || '|minutos=' || coalesce(sum(minutos), 0)
       || '|md5=' || md5(coalesce(string_agg(row_to_json(t)::text, '|' order by row_to_json(t)::text), '')) from t;

-- mesma leitura pelo perfil comum (supervisão, sem producao_real_historico): registra a recusa
select pg_temp.como_teste();
select 'GM|comum|obter_indicadores_producao|' || pg_temp.valor_como('comum', '(select count(*) from public.obter_indicadores_producao(''2026-11-16'', ''2026-11-22'', null, null, null, null, null))');
select 'GM|comum|obter_paradas_producao|' || pg_temp.valor_como('comum', '(select count(*) from public.obter_paradas_producao(''2026-10-26'', ''2026-11-01'', null, null, null, null, null))');
select 'GM|anon|obter_indicadores_producao|' || pg_temp.valor_como('anon', '(select count(*) from public.obter_indicadores_producao(''2026-11-16'', ''2026-11-22'', null, null, null, null, null))');

rollback;
