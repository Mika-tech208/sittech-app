-- D3 — retrato dos DADOS (SOMENTE LEITURA): contagem + md5 das linhas inteiras das 6 tabelas, SEM as colunas novas da D3
-- (txid, origem, ator_papel, ator_chaves, autorizacao, apontamento_ref), para comparar antes × depois × reversão.
-- Uso: prod-leitura.ps1 -Arquivo <este arquivo> -SoValores   (rodar antes da D3, logo depois e, se houver, depois da reversão)
select 'DADOS|' || t || '|' || n || '|' || h from (
  select 'apontamentos_producao' t, count(*) n, md5(coalesce(string_agg((to_jsonb(x))::text, '|' order by x.id), '')) h from public.apontamentos_producao x
  union all select 'apontamento_paradas', count(*), md5(coalesce(string_agg((to_jsonb(x))::text, '|' order by x.id), '')) from public.apontamento_paradas x
  union all select 'ocorrencias_maquina', count(*), md5(coalesce(string_agg((to_jsonb(x))::text, '|' order by x.id), '')) from public.ocorrencias_maquina x
  union all select 'apontamento_producao_historico', count(*), md5(coalesce(string_agg((to_jsonb(x) - array['txid','apontamento_ref'])::text, '|' order by x.id), '')) from public.apontamento_producao_historico x
  union all select 'apontamento_regularizacao_historica', count(*), md5(coalesce(string_agg((to_jsonb(x) - 'txid')::text, '|' order by x.id), '')) from public.apontamento_regularizacao_historica x
  union all select 'registro_versoes', count(*), md5(coalesce(string_agg((to_jsonb(x) - array['txid','origem','ator_papel','ator_chaves','autorizacao'])::text, '|' order by x.id), '')) from public.registro_versoes x
) y order by 1;
