-- =====================================================================================================
-- REVERSÃO da proposta-correcao.sql (volta o banco EXATAMENTE ao estado de 01/12/2026)   *** NÃO APLICADA ***
-- Testada em 03_proposta_reversao.test.sql: aplica proposta + reversão numa transação e compara a
-- "impressão digital" de políticas, privilégios efetivos, funções, views e gatilhos com a original.
-- Gerada a partir do catálogo do banco isolado (políticas e GRANTs originais copiados literalmente).
-- =====================================================================================================
do $$ begin
  if current_database() !~ '^sittech_isolado(_[a-z0-9]+)?$'
     and coalesce(current_setting('sittech.aplicar_proposta_autorizacao', true), '') <> 'sim' then
    raise exception 'REVERSÃO: só roda no banco isolado (teste) ou com aprovação explícita.';
  end if;
end $$;

-- 7. TRUNCATE/REFERENCES/TRIGGER de volta (default privileges e tabelas que tinham)
alter default privileges for role postgres in schema public grant truncate, references, trigger on tables to anon, authenticated;
grant references, trigger, truncate on public.apontamento_paradas to anon;
grant references, trigger, truncate on public.apontamento_paradas to authenticated;
grant references, trigger, truncate on public.apontamento_producao_historico to anon;
grant references, trigger, truncate on public.apontamento_producao_historico to authenticated;
grant references, trigger, truncate on public.apontamentos_producao to anon;
grant references, trigger, truncate on public.apontamentos_producao to authenticated;
grant references, trigger, truncate on public.auditoria to anon;
grant references, trigger, truncate on public.auditoria to authenticated;
grant references, trigger, truncate on public.ausencia_funcionario_historico to anon;
grant references, trigger, truncate on public.ausencia_funcionario_historico to authenticated;
grant references, trigger, truncate on public.ausencias_funcionarios to anon;
grant references, trigger, truncate on public.ausencias_funcionarios to authenticated;
grant references, trigger, truncate on public.categorias to anon;
grant references, trigger, truncate on public.categorias to authenticated;
grant references, trigger, truncate on public.configuracoes_empresa to anon;
grant references, trigger, truncate on public.configuracoes_empresa to authenticated;
grant references, trigger, truncate on public.escala_contagens_fechamento_para_motor to anon;
grant references, trigger, truncate on public.escala_contagens_fechamento_para_motor to authenticated;
grant references, trigger, truncate on public.escala_fechamento_duracao to anon;
grant references, trigger, truncate on public.escala_fechamento_duracao to authenticated;
grant references, trigger, truncate on public.escala_fechamento_estado to anon;
grant references, trigger, truncate on public.escala_fechamento_estado to authenticated;
grant references, trigger, truncate on public.escala_fechamentos_vigentes to anon;
grant references, trigger, truncate on public.escala_fechamentos_vigentes to authenticated;
grant references, trigger, truncate on public.escala_producao_alocacoes to anon;
grant references, trigger, truncate on public.escala_producao_alocacoes to authenticated;
grant references, trigger, truncate on public.escala_producao_dias to anon;
grant references, trigger, truncate on public.escala_producao_dias to authenticated;
grant references, trigger, truncate on public.escala_producao_eventos to anon;
grant references, trigger, truncate on public.escala_producao_eventos to authenticated;
grant references, trigger, truncate on public.escala_recurso_indisponivel to anon;
grant references, trigger, truncate on public.escala_recurso_indisponivel to authenticated;
grant references, trigger, truncate on public.escala_wip_erro to anon;
grant references, trigger, truncate on public.escala_wip_erro to authenticated;
grant references, trigger, truncate on public.escala_wip_erro_dia to anon;
grant references, trigger, truncate on public.escala_wip_erro_dia to authenticated;
grant references, trigger, truncate on public.escala_wip_erro_maquina to anon;
grant references, trigger, truncate on public.escala_wip_erro_maquina to authenticated;
grant references, trigger, truncate on public.escala_wip_erro_produto to anon;
grant references, trigger, truncate on public.escala_wip_erro_produto to authenticated;
grant references, trigger, truncate on public.faturamentos to anon;
grant references, trigger, truncate on public.faturamentos to authenticated;
grant references, trigger, truncate on public.fixed_costs to anon;
grant references, trigger, truncate on public.fixed_costs to authenticated;
grant references, trigger, truncate on public.funcionario_custos to anon;
grant references, trigger, truncate on public.funcionario_custos to authenticated;
grant references, trigger, truncate on public.funcionarios to anon;
grant references, trigger, truncate on public.funcionarios to authenticated;
grant references, trigger, truncate on public.funcionarios_elegibilidade to authenticated;
grant references, trigger, truncate on public.intelligence_audit_log to anon;
grant references, trigger, truncate on public.intelligence_audit_log to authenticated;
grant references, trigger, truncate on public.jornada_oficial_ausencias to anon;
grant references, trigger, truncate on public.jornada_oficial_ausencias to authenticated;
grant references, trigger, truncate on public.maquinas to anon;
grant references, trigger, truncate on public.maquinas to authenticated;
grant references, trigger, truncate on public.motivos_parada to anon;
grant references, trigger, truncate on public.motivos_parada to authenticated;
grant references, trigger, truncate on public.ocorrencias_maquina to anon;
grant references, trigger, truncate on public.ocorrencias_maquina to authenticated;
grant references, trigger, truncate on public.operacoes to anon;
grant references, trigger, truncate on public.operacoes to authenticated;
grant references, trigger, truncate on public.periodos to anon;
grant references, trigger, truncate on public.periodos to authenticated;
grant references, trigger, truncate on public.previsao_dias_produtivos to anon;
grant references, trigger, truncate on public.previsao_dias_produtivos to authenticated;
grant references, trigger, truncate on public.previsao_equipe_semana to anon;
grant references, trigger, truncate on public.previsao_equipe_semana to authenticated;
grant references, trigger, truncate on public.previsao_item_adicional_etapa to authenticated;
grant references, trigger, truncate on public.previsao_item_maquinas to anon;
grant references, trigger, truncate on public.previsao_item_maquinas to authenticated;
grant references, trigger, truncate on public.previsao_itens to anon;
grant references, trigger, truncate on public.previsao_itens to authenticated;
grant references, trigger, truncate on public.previsao_maquinas_indisponiveis to anon;
grant references, trigger, truncate on public.previsao_maquinas_indisponiveis to authenticated;
grant references, trigger, truncate on public.previsoes to anon;
grant references, trigger, truncate on public.previsoes to authenticated;
grant references, trigger, truncate on public.produtos to anon;
grant references, trigger, truncate on public.produtos to authenticated;
grant references, trigger, truncate on public.receitas to anon;
grant references, trigger, truncate on public.receitas to authenticated;
grant references, trigger, truncate on public.roteiro_etapa_maquinas to anon;
grant references, trigger, truncate on public.roteiro_etapa_maquinas to authenticated;
grant references, trigger, truncate on public.roteiro_etapas to anon;
grant references, trigger, truncate on public.roteiro_etapas to authenticated;
grant references, trigger, truncate on public.usuario_permissoes to anon;
grant references, trigger, truncate on public.usuario_permissoes to authenticated;
grant references, trigger, truncate on public.usuarios to anon;
grant references, trigger, truncate on public.usuarios to authenticated;
grant references, trigger, truncate on public.variable_entries to anon;
grant references, trigger, truncate on public.variable_entries to authenticated;
grant references, trigger, truncate on public.vw_alocacoes_canonicas to anon;
grant references, trigger, truncate on public.vw_alocacoes_canonicas to authenticated;
grant references, trigger, truncate on public.vw_apontamentos_canonicos to anon;
grant references, trigger, truncate on public.vw_apontamentos_canonicos to authenticated;
grant references, trigger, truncate on public.vw_producao_final_semana to anon;
grant references, trigger, truncate on public.vw_producao_final_semana to authenticated;
grant references, trigger, truncate on public.vw_producao_rota_semana to anon;
grant references, trigger, truncate on public.vw_producao_rota_semana to authenticated;
-- 6. EXECUTE de anon/PUBLIC de volta nas 34 funções que o tinham
grant execute on function public.apontamentos_trg_status_exclusivo() to public; revoke execute on function public.apontamentos_trg_status_exclusivo() from authenticated, service_role;
grant execute on function public.calcular_intersecao_parada_ocorrencia() to public; revoke execute on function public.calcular_intersecao_parada_ocorrencia() from authenticated, service_role;
grant execute on function public.escala_buffer_trg_catalogo() to public; revoke execute on function public.escala_buffer_trg_catalogo() from authenticated, service_role;
grant execute on function public.escala_distribuicao_valida(numeric,uuid,uuid,uuid,jsonb) to public; revoke execute on function public.escala_distribuicao_valida(numeric,uuid,uuid,uuid,jsonb) from authenticated, service_role;
grant execute on function public.escala_fechamento_fisico_modo() to public; revoke execute on function public.escala_fechamento_fisico_modo() from authenticated, service_role;
grant execute on function public.escala_fechamento_trg_imutavel() to public; revoke execute on function public.escala_fechamento_trg_imutavel() from authenticated, service_role;
grant execute on function public.escala_fluxo_trg_imutavel() to public; revoke execute on function public.escala_fluxo_trg_imutavel() from authenticated, service_role;
grant execute on function public.escala_producao_real_semanas_validas(jsonb) to public; revoke execute on function public.escala_producao_real_semanas_validas(jsonb) from authenticated, service_role;
grant execute on function public.escala_relatorio_pdfs_confere() to public; revoke execute on function public.escala_relatorio_pdfs_confere() from authenticated, service_role;
grant execute on function public.escala_relatorios_imutavel() to public; revoke execute on function public.escala_relatorios_imutavel() from authenticated, service_role;
grant execute on function public.escala_sombra_trg_imutavel() to public; revoke execute on function public.escala_sombra_trg_imutavel() from authenticated, service_role;
grant execute on function public.etapa_canonica_de(uuid) to public;
grant execute on function public.funcionario_situacao_append_only() to public; revoke execute on function public.funcionario_situacao_append_only() from authenticated, service_role;
grant execute on function public.funcionarios_guarda_situacao() to public; revoke execute on function public.funcionarios_guarda_situacao() from authenticated, service_role;
grant execute on function public.previsao_item_adicional_etapa_trg_encerrado() to public; revoke execute on function public.previsao_item_adicional_etapa_trg_encerrado() from authenticated, service_role;
grant execute on function public.previsao_itens_trg_encerrado() to public; revoke execute on function public.previsao_itens_trg_encerrado() from authenticated, service_role;
grant execute on function public.produto_canonico_de(uuid) to public;
grant execute on function public.produto_canonico_problemas(uuid) to public;
grant execute on function public.produto_canonico_trg_aresta() to public; revoke execute on function public.produto_canonico_trg_aresta() from authenticated, service_role;
grant execute on function public.produto_canonico_trg_etapa() to public; revoke execute on function public.produto_canonico_trg_etapa() from authenticated, service_role;
grant execute on function public.produto_canonico_trg_etapa_legado() to public; revoke execute on function public.produto_canonico_trg_etapa_legado() from authenticated, service_role;
grant execute on function public.produto_canonico_trg_imutavel() to public; revoke execute on function public.produto_canonico_trg_imutavel() from authenticated, service_role;
grant execute on function public.produto_unico_cutover_valido(jsonb) to public; revoke execute on function public.produto_unico_cutover_valido(jsonb) from authenticated, service_role;
grant execute on function public.registro_versoes_trg_imutavel() to public; revoke execute on function public.registro_versoes_trg_imutavel() from authenticated, service_role;
grant execute on function public.regularizacao_trg_imutavel() to public; revoke execute on function public.regularizacao_trg_imutavel() from authenticated, service_role;
grant execute on function public.rota_da_maquina(uuid,uuid) to public;
grant execute on function public.set_atualizado_em() to public; revoke execute on function public.set_atualizado_em() from authenticated, service_role;
grant execute on function public.upsert_previsao_semana(date,jsonb,jsonb,jsonb,jsonb,jsonb) to public; revoke execute on function public.upsert_previsao_semana(date,jsonb,jsonb,jsonb,jsonb,jsonb) from service_role;
grant execute on function public.validar_descricao_parada() to public; revoke execute on function public.validar_descricao_parada() from authenticated, service_role;
grant execute on function public.validar_motivo_tipo_ocorrencia() to public; revoke execute on function public.validar_motivo_tipo_ocorrencia() from authenticated, service_role;
grant execute on function public.validar_soma_paradas_periodo() to public; revoke execute on function public.validar_soma_paradas_periodo() from authenticated, service_role;
grant execute on function public.wip_hoje() to public; revoke execute on function public.wip_hoje() from authenticated, service_role;
grant execute on function public.wip_trg_controle() to public; revoke execute on function public.wip_trg_controle() from authenticated, service_role;
grant execute on function public.wip_trg_imutavel() to public; revoke execute on function public.wip_trg_imutavel() from authenticated, service_role;
-- 5. views voltam a rodar com o dono
alter view public.escala_fechamentos_vigentes reset (security_invoker);
alter view public.escala_fechamento_estado reset (security_invoker);
alter view public.escala_contagens_fechamento_para_motor reset (security_invoker);
alter view public.escala_fechamento_duracao reset (security_invoker);
alter view public.escala_wip_erro reset (security_invoker);
alter view public.escala_wip_erro_dia reset (security_invoker);
alter view public.escala_wip_erro_maquina reset (security_invoker);
alter view public.escala_wip_erro_produto reset (security_invoker);

-- 4. invólucros removidos; corpo original volta ao nome original com o ACL original {postgres, authenticated}
drop function public.abrir_ocorrencia_maquina(uuid, uuid, uuid, uuid, text);
alter function public.abrir_ocorrencia_maquina__nucleo(uuid, uuid, uuid, uuid, text) rename to abrir_ocorrencia_maquina;
grant execute on function public.abrir_ocorrencia_maquina(uuid, uuid, uuid, uuid, text) to authenticated;
drop function public.editar_apontamento_producao(uuid, uuid, uuid, numeric, numeric, text, text, jsonb);
alter function public.editar_apontamento_producao__nucleo(uuid, uuid, uuid, numeric, numeric, text, text, jsonb) rename to editar_apontamento_producao;
grant execute on function public.editar_apontamento_producao(uuid, uuid, uuid, numeric, numeric, text, text, jsonb) to authenticated;
drop function public.calcular_valor_atribuido_operacao(uuid, uuid, text);
alter function public.calcular_valor_atribuido_operacao__nucleo(uuid, uuid, text) rename to calcular_valor_atribuido_operacao;
grant execute on function public.calcular_valor_atribuido_operacao(uuid, uuid, text) to authenticated;
drop function public.calcular_custo_hora_operacao_vigente(uuid);
alter function public.calcular_custo_hora_operacao_vigente__nucleo(uuid) rename to calcular_custo_hora_operacao_vigente;
grant execute on function public.calcular_custo_hora_operacao_vigente(uuid) to authenticated;

-- 3. auditoria sem carimbo
drop trigger if exists trg_auditoria_carimbar_autor on public.auditoria;
drop function if exists public.auditoria_carimbar_autor();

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

-- 0. auxiliares
drop function if exists public.autz_exigir(text, text[]);
drop function if exists public.autz_tem(text[]);
drop function if exists public.autz_contexto_interno();