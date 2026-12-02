-- APLICADA EM PRODUÇÃO em 02/12/2026 ~18:52 (transação única). PROD conferido idêntico ao estado testado (1285 itens).
-- ETAPA 3 de segurança: blocos 1 (RLS de escrita por módulo) e 2 (históricos com autor = usuário logado) de proposta-correcao.sql, sem alteração. Exige a etapa 2.
-- 1. RLS de escrita por módulo
--    leitura: qualquer usuário ativo (como hoje). Escrita: chave do módulo (admin sempre passa).
--    {} = só administrador.
--    Origem de cada chave = quem grava hoje pela UI/RPC (arquivo citado no relatório, seção 7).
-- ---------------------------------------------------------------------------------------------------
create temp table autz_mapa (tabela text primary key, ins text[], upd text[], del text[]) on commit drop;
insert into autz_mapa values
  -- roteiro: ProdutosPage/useProdutos + atualizar_produto_com_roteiro (invoker)
  ('roteiro_etapas',                 '{produtos}', '{produtos}', '{produtos}'),
  ('roteiro_etapa_maquinas',         '{produtos}', '{produtos}', '{produtos}'),
  -- previsão: upsert_previsao_semana (invoker) chamada por usePrevisoes (tela exige "previsao")
  ('previsoes',                      '{previsao}', '{previsao}', '{previsao}'),
  ('previsao_itens',                 '{previsao}', '{previsao}', '{previsao}'),
  ('previsao_item_maquinas',         '{previsao}', '{previsao}', '{previsao}'),
  ('previsao_maquinas_indisponiveis','{previsao}', '{previsao}', '{previsao}'),
  ('previsao_item_adicional_etapa',  '{previsao}', '{previsao}', '{previsao}'),
  ('previsao_equipe_semana',         '{previsao}', '{previsao}', '{previsao}'),
  ('previsao_dias_produtivos',       '{previsao}', '{previsao}', '{previsao}'),
  -- cadastros-base (useCadastrosBase): categoria nasce em Custos (financeiro/custo_hora); operação nasce em
  -- Produtos/Máquinas/Funcionários/Custo-hora; período e dias úteis só em Custo por hora; dias úteis/semana em Capacidade
  ('categorias',                     '{financeiro,custo_hora}', '{}', '{}'),
  ('operacoes',                      '{produtos,maquinas,funcionarios,custo_hora}', '{}', '{}'),
  ('periodos',                       '{}', '{custo_hora}', '{}'),
  ('configuracoes_empresa',          '{}', '{custo_hora,capacidade}', '{}'),
  -- motivos de parada: nenhuma tela grava hoje
  ('motivos_parada',                 '{}', '{}', '{}'),
  -- ocorrências: abrir (RPC) / encerrar_ocorrencia_maquina (invoker) — tela exige producao_real_ocorrencias
  ('ocorrencias_maquina',            '{producao_real_ocorrencias}', '{producao_real_ocorrencias}', '{}'),
  -- paradas do apontamento: registrar (invoker, apontamento), encerrar ocorrência (invoker), editar/converter (definer)
  ('apontamento_paradas',            '{producao_real_apontamento,producao_real_apontamentos_realizados,producao_real_ocorrencias,producao_real_historico}',
                                     '{producao_real_apontamento,producao_real_apontamentos_realizados,producao_real_ocorrencias,producao_real_historico}',
                                     '{producao_real_apontamento,producao_real_apontamentos_realizados,producao_real_ocorrencias,producao_real_historico}');

do $$ declare r record; begin
  for r in select * from autz_mapa loop
    execute format('drop policy if exists usuario_ativo_full_access on public.%I', r.tabela);
    execute format('create policy %I on public.%I for select to authenticated using ((select public.is_usuario_ativo()))', r.tabela || '_leitura_ativo', r.tabela);
    execute format('create policy %I on public.%I for insert to authenticated with check (%s)', r.tabela || '_inserir_modulo', r.tabela,
      case when cardinality(r.ins) = 0 then '(select public.is_admin())' else format('(select public.autz_tem(variadic %L::text[]))', r.ins) end);
    execute format('create policy %1$I on public.%2$I for update to authenticated using (%3$s) with check (%3$s)', r.tabela || '_alterar_modulo', r.tabela,
      case when cardinality(r.upd) = 0 then '(select public.is_admin())' else format('(select public.autz_tem(variadic %L::text[]))', r.upd) end);
    execute format('create policy %I on public.%I for delete to authenticated using (%s)', r.tabela || '_excluir_modulo', r.tabela,
      case when cardinality(r.del) = 0 then '(select public.is_admin())' else format('(select public.autz_tem(variadic %L::text[]))', r.del) end);
  end loop;
end $$;

-- apontamentos_producao: lançar = Apontamento; corrigir = Apontamento/Apontamentos realizados;
-- excluir = Histórico (a MESMA chave que excluir_apontamento_producao já exige). Leitura: inalterada.
drop policy if exists apontamentos_producao_insert on public.apontamentos_producao;
drop policy if exists apontamentos_producao_update on public.apontamentos_producao;
drop policy if exists apontamentos_producao_delete on public.apontamentos_producao;
create policy apontamentos_producao_inserir_modulo on public.apontamentos_producao for insert to authenticated
  with check ((select public.autz_tem('producao_real_apontamento')));
create policy apontamentos_producao_alterar_modulo on public.apontamentos_producao for update to authenticated
  using ((select public.autz_tem('producao_real_apontamento', 'producao_real_apontamentos_realizados')))
  with check ((select public.autz_tem('producao_real_apontamento', 'producao_real_apontamentos_realizados')));
create policy apontamentos_producao_excluir_modulo on public.apontamentos_producao for delete to authenticated
  using ((select public.autz_tem('producao_real_historico')));

-- ausências: mesma chave que as RPCs registrar/editar/atraso já exigem
drop policy if exists ausencias_funcionarios_insert on public.ausencias_funcionarios;
drop policy if exists ausencias_funcionarios_update on public.ausencias_funcionarios;
create policy ausencias_funcionarios_inserir_modulo on public.ausencias_funcionarios for insert to authenticated
  with check ((select public.autz_tem('ausencias_funcionarios')));
create policy ausencias_funcionarios_alterar_modulo on public.ausencias_funcionarios for update to authenticated
  using ((select public.autz_tem('ausencias_funcionarios'))) with check ((select public.autz_tem('ausencias_funcionarios')));

-- ---------------------------------------------------------------------------------------------------
-- 2. Históricos: só quem tem o módulo, e o autor gravado é obrigatoriamente o usuário logado
-- ---------------------------------------------------------------------------------------------------
drop policy if exists usuario_ativo_insert on public.apontamento_producao_historico;
create policy apontamento_producao_historico_inserir_autor on public.apontamento_producao_historico for insert to authenticated
  with check ((select public.autz_tem('producao_real_apontamento', 'producao_real_apontamentos_realizados', 'producao_real_historico'))
              and alterado_por = (select public.escala_usuario_atual()));
drop policy if exists ausencia_funcionario_historico_insert on public.ausencia_funcionario_historico;
create policy ausencia_funcionario_historico_inserir_autor on public.ausencia_funcionario_historico for insert to authenticated
  with check ((select public.autz_tem('ausencias_funcionarios')) and alterado_por = (select public.escala_usuario_atual()));

-- ---------------------------------------------------------------------------------------------------
