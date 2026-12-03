-- RUNBOOK V15 — complemento da impressao-seguranca.sql: privilégio POR COLUNA nas 7 tabelas da V15-4 (SOMENTE LEITURA).
-- Esperado após V15-1: todas "true". Após V15-4: as colunas de preço/jsonb listadas = "false", as demais = "true".
select 'col|' || c.relname || '.' || a.attname || '|' || has_column_privilege('authenticated', c.oid, a.attnum, 'select')
  from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
 where c.relnamespace = 'public'::regnamespace
   and c.relname in ('produtos', 'previsao_itens', 'apontamentos_producao', 'apontamento_producao_historico', 'apontamento_regularizacao_historica', 'escala_plano_versoes', 'escala_sombra_decisoes')
   and a.attname in ('valor_unitario', 'valor_unitario_produto_vigente', 'dados_anteriores', 'dados_novos', 'anterior', 'novo', 'entrada', 'entradas', 'id', 'nome', 'quantidade')
 order by 1;
