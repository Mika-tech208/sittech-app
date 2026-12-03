-- REVERSÃO da etapa V15-4: devolve ao papel authenticated o SELECT de tabela inteira (estado da V15-1).
-- Trecho "E" de supabase/tests/seguranca/v15/v15-reversao.sql, sem o DROP das views (as views são da V15-1).
-- REVOKE de tabela também remove os GRANTs de coluna da V15-4. Não mexe em dados. Transação única, segundos.
do $$ declare t text; begin
  foreach t in array array['produtos', 'previsao_itens', 'apontamentos_producao', 'apontamento_producao_historico', 'apontamento_regularizacao_historica',
                           'escala_plano_versoes', 'escala_sombra_decisoes'] loop
    execute format('revoke select on public.%I from authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;
