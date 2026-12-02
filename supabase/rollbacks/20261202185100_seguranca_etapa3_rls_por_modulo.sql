-- REVERSÃO da etapa 3 (trecho 1/2 de proposta-reversao.sql: recria as políticas originais literalmente).
-- 1/2. políticas da proposta removidas; originais recriadas literalmente
do $$ declare r record; begin
  for r in select tablename, policyname from pg_policies where schemaname = 'public'
            and (policyname like '%\_leitura\_ativo' or policyname like '%\_inserir\_modulo' or policyname like '%\_alterar\_modulo' or policyname like '%\_excluir\_modulo'
                 or policyname in ('apontamento_producao_historico_inserir_autor', 'ausencia_funcionario_historico_inserir_autor')) loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;create policy usuario_ativo_full_access on public.apontamento_paradas as permissive for all to authenticated using (is_usuario_ativo()) with check (is_usuario_ativo());
create policy usuario_ativo_insert on public.apontamento_producao_historico as permissive for insert to authenticated with check (is_usuario_ativo());
create policy apontamentos_producao_delete on public.apontamentos_producao as permissive for delete to authenticated using (is_usuario_ativo());
create policy apontamentos_producao_insert on public.apontamentos_producao as permissive for insert to authenticated with check (is_usuario_ativo());
create policy apontamentos_producao_update on public.apontamentos_producao as permissive for update to authenticated using (is_usuario_ativo()) with check (is_usuario_ativo());
create policy ausencia_funcionario_historico_insert on public.ausencia_funcionario_historico as permissive for insert to authenticated with check (is_usuario_ativo());
create policy ausencias_funcionarios_insert on public.ausencias_funcionarios as permissive for insert to authenticated with check (is_usuario_ativo());
create policy ausencias_funcionarios_update on public.ausencias_funcionarios as permissive for update to authenticated using (is_usuario_ativo()) with check (is_usuario_ativo());
create policy usuario_ativo_full_access on public.categorias as permissive for all to authenticated using (is_usuario_ativo()) with check (is_usuario_ativo());
create policy usuario_ativo_full_access on public.configuracoes_empresa as permissive for all to authenticated using (is_usuario_ativo()) with check (is_usuario_ativo());
create policy usuario_ativo_full_access on public.motivos_parada as permissive for all to authenticated using (is_usuario_ativo()) with check (is_usuario_ativo());
create policy usuario_ativo_full_access on public.ocorrencias_maquina as permissive for all to authenticated using (is_usuario_ativo()) with check (is_usuario_ativo());
create policy usuario_ativo_full_access on public.operacoes as permissive for all to authenticated using (is_usuario_ativo()) with check (is_usuario_ativo());
create policy usuario_ativo_full_access on public.periodos as permissive for all to authenticated using (is_usuario_ativo()) with check (is_usuario_ativo());
create policy usuario_ativo_full_access on public.previsao_dias_produtivos as permissive for all to authenticated using (is_usuario_ativo()) with check (is_usuario_ativo());
create policy usuario_ativo_full_access on public.previsao_equipe_semana as permissive for all to authenticated using (is_usuario_ativo()) with check (is_usuario_ativo());
create policy usuario_ativo_full_access on public.previsao_item_adicional_etapa as permissive for all to authenticated using (is_usuario_ativo()) with check (is_usuario_ativo());
create policy usuario_ativo_full_access on public.previsao_item_maquinas as permissive for all to authenticated using (is_usuario_ativo()) with check (is_usuario_ativo());
create policy usuario_ativo_full_access on public.previsao_itens as permissive for all to authenticated using (is_usuario_ativo()) with check (is_usuario_ativo());
create policy usuario_ativo_full_access on public.previsao_maquinas_indisponiveis as permissive for all to authenticated using (is_usuario_ativo()) with check (is_usuario_ativo());
create policy usuario_ativo_full_access on public.previsoes as permissive for all to authenticated using (is_usuario_ativo()) with check (is_usuario_ativo());
create policy usuario_ativo_full_access on public.roteiro_etapa_maquinas as permissive for all to authenticated using (is_usuario_ativo()) with check (is_usuario_ativo());
create policy usuario_ativo_full_access on public.roteiro_etapas as permissive for all to authenticated using (is_usuario_ativo()) with check (is_usuario_ativo());

