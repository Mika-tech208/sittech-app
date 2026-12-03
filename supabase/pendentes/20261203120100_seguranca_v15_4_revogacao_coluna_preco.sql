-- ETAPA V15-4 de segurança (revogação final) — SÓ APLICAR COM AUTORIZAÇÃO, depois de:
--   (1) V15-1 (20261203120000) aplicada e (2) o app da branch de segurança publicado e estável por 1 turno.
-- Com o app ANTIGO no ar esta etapa QUEBRA a lista de Produtos e a Previsão para todos (o app antigo lê a coluna).
-- Origem: bloco E de supabase/tests/seguranca/v15/v15-proposta.sql (branch chore/precision-ui-fase0), sem alteração
-- de conteúdo; a trava "só no banco isolado" foi retirada.
-- O papel authenticated perde o SELECT das colunas de preço (privilégio de coluna = por PAPEL; vale para tabela,
-- embed, filtro, ordenação e RETURNING). A leitura legítima passa a ser só pelas 3 views da V15-1.
-- Reversão: supabase/rollbacks/20261203120100_seguranca_v15_4_revogacao_coluna_preco.sql (devolve o SELECT de tabela).

do $$ begin
  if to_regprocedure('public.pode_ver_preco_venda()') is null
     or to_regclass('public.produtos_preco_venda') is null
     or to_regclass('public.previsao_itens_preco_venda') is null
     or to_regclass('public.apontamentos_producao_preco_venda') is null then
    raise exception 'V15-4 depende da V15-1 (pode_ver_preco_venda e as 3 views de preço) aplicada antes';
  end if;
end $$;

-- ---------------------------------------------------------------------------------------------------
-- E. Coluna de preço fora do papel authenticated (vale para tabela, embed, filtro, ordenação, RETURNING)
--    Tabelas: produtos.valor_unitario, previsao_itens.valor_unitario, apontamentos_producao.valor_unitario_produto_vigente,
--    e os jsonb de histórico que guardam a linha inteira (inclusive o preço congelado):
--    apontamento_producao_historico.dados_anteriores/dados_novos e apontamento_regularizacao_historica.anterior/novo
--    (nenhuma tela lê essas tabelas direto; as funções que leem são DEFINER).
--    03/12: também escala_plano_versoes.entrada e escala_sombra_decisoes.entrada/entradas (entrada do motor, com preço).
--    INSERT/UPDATE/DELETE não mudam (quem grava o preço continua gravando).
-- ---------------------------------------------------------------------------------------------------
do $$ declare r record; v_cols text; begin
  for r in select * from (values
      ('produtos',                            array['valor_unitario']),
      ('previsao_itens',                      array['valor_unitario']),
      ('apontamentos_producao',               array['valor_unitario_produto_vigente']),
      ('apontamento_producao_historico',      array['dados_anteriores', 'dados_novos']),
      ('apontamento_regularizacao_historica', array['anterior', 'novo']),
      -- 03/12: a ENTRADA do motor da Escala (pools com valorUnitario) gravada nas versões do plano e nas decisões
      -- sombra era legível por quem tem só escala_producao (varredura 07). Nenhuma tela lê essas colunas (só o
      -- servidor, como service_role); as demais colunas continuam legíveis.
      ('escala_plano_versoes',                array['entrada']),
      ('escala_sombra_decisoes',              array['entrada', 'entradas'])) t(tabela, ocultas) loop
    select string_agg(quote_ident(attname), ', ' order by attnum) into v_cols
      from pg_attribute where attrelid = ('public.' || r.tabela)::regclass and attnum > 0 and not attisdropped and attname <> all (r.ocultas);
    execute format('revoke select on public.%I from anon, authenticated', r.tabela);
    execute format('grant select (%s) on public.%I to authenticated', v_cols, r.tabela);
  end loop;
end $$;
