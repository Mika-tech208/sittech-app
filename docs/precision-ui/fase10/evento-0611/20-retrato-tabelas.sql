-- Evento 06/11 — RETRATO (somente leitura). Roda igual no DEV (psql) e em PROD (prod-leitura.ps1 -Arquivo ... -SoValores).
-- Saída: tabela | linhas | md5 do conteúdo (ordenado). Compare o antes e o depois: só a linha "eventos_alvo" pode mudar.
with r(tabela, linhas, hash) as (
  select 'eventos_alvo', count(*), md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from escala_producao_eventos t where id = '37d19647-f947-4cb7-a3f3-513e8a7cc777'
  union all select 'eventos_outros', count(*), md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from escala_producao_eventos t where id <> '37d19647-f947-4cb7-a3f3-513e8a7cc777'
  union all select 'escala_fechamentos', count(*), md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from escala_fechamentos t
  union all select 'escala_fechamento_plano', count(*), md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from escala_fechamento_plano t
  union all select 'escala_fechamento_buffers', count(*), md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from escala_fechamento_buffers t
  union all select 'escala_fechamento_reaberturas', count(*), md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from escala_fechamento_reaberturas t
  union all select 'escala_fechamento_log', count(*), md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from escala_fechamento_log t
  union all select 'escala_fechamento_aberturas', count(*), md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from escala_fechamento_aberturas t
  union all select 'escala_fechamento_trava', count(*), md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from escala_fechamento_trava t
  union all select 'escala_execucao_real_periodo', count(*), md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from escala_execucao_real_periodo t
  union all select 'periodos', count(*), md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from periodos t
  union all select 'apontamentos_producao', count(*), md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from apontamentos_producao t
  union all select 'apontamento_regularizacao_historica', count(*), md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from apontamento_regularizacao_historica t
  union all select 'escala_buffers_fisicos', count(*), md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from escala_buffers_fisicos t
  union all select 'wip_controle', count(*), md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from wip_controle t
  union all select 'wip_saldo_semanal', count(*), md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from wip_saldo_semanal t
  union all select 'wip_ajustes', count(*), md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from wip_ajustes t
  union all select 'wip_confirmacoes', count(*), md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from wip_confirmacoes t
  union all select 'escala_producao_dias', count(*), md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from escala_producao_dias t
  union all select 'escala_producao_alocacoes', count(*), md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from escala_producao_alocacoes t
  union all select 'escala_plano_versoes', count(*), md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from escala_plano_versoes t
  union all select 'escala_replanejamentos', count(*), md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from escala_replanejamentos t
  union all select 'escala_parametros', count(*), md5(coalesce(string_agg(t::text, '|' order by t::text), '')) from escala_parametros t
)
select tabela || ' | ' || linhas || ' | ' || hash from r order by tabela;
