-- REVERSÃO do R2: volta ao estado "V15-1 + V15-4". Aplicar ANTES de reverter a V15-4/V15-1. Não mexe em dados.
grant execute on function public.calcular_custo_hora_operacao_vigente(uuid) to authenticated;
grant select (custo_hora_operacao_vigente, custo_operacional_periodo_vigente, custo_unitario_referencia_periodo_vigente)
  on public.apontamentos_producao to authenticated;

drop function public.obter_paradas_producao(date, date, uuid, uuid, uuid, uuid, text);
alter function public.obter_paradas_producao__nucleo(date, date, uuid, uuid, uuid, uuid, text) rename to obter_paradas_producao;
grant execute on function public.obter_paradas_producao(date, date, uuid, uuid, uuid, uuid, text) to authenticated;

-- invólucro da V15-1, literal
create or replace function public.obter_indicadores_producao(p_data_inicial date, p_data_final date, p_produto_id uuid default null,
  p_maquina_id uuid default null, p_operacao_id uuid default null, p_funcionario_id uuid default null, p_periodo_id text default null)
returns table(apontamento_id uuid, data date, periodo_id text, periodo_nome text, status text, motivo_sem_producao text,
  produto_id uuid, produto_nome text, maquina_id uuid, maquina_nome text, operacao_id uuid, operacao_nome text,
  funcionario_id uuid, funcionario_nome text, etapa_id uuid, etapa_ordem integer, is_ultima_etapa boolean,
  quantidade_produzida numeric, quantidade_refugo numeric, meta_periodo_vigente numeric, duracao_periodo_horas_vigente numeric,
  minutos_parados numeric, custo_hora_operacao_vigente numeric, custo_operacional_periodo_vigente numeric,
  custo_unitario_referencia_periodo_vigente numeric, produto_valor_unitario numeric, etapa_maquinas_elegiveis integer)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_ver_preco boolean := public.pode_ver_preco_venda();
begin
  return query
  select n.apontamento_id, n.data, n.periodo_id, n.periodo_nome, n.status, n.motivo_sem_producao,
         n.produto_id, n.produto_nome, n.maquina_id, n.maquina_nome, n.operacao_id, n.operacao_nome,
         n.funcionario_id, n.funcionario_nome, n.etapa_id, n.etapa_ordem, n.is_ultima_etapa,
         n.quantidade_produzida, n.quantidade_refugo, n.meta_periodo_vigente, n.duracao_periodo_horas_vigente,
         n.minutos_parados, n.custo_hora_operacao_vigente, n.custo_operacional_periodo_vigente,
         n.custo_unitario_referencia_periodo_vigente,
         case when v_ver_preco then n.produto_valor_unitario end,
         n.etapa_maquinas_elegiveis
    from public.obter_indicadores_producao__nucleo(p_data_inicial, p_data_final, p_produto_id, p_maquina_id,
                                                   p_operacao_id, p_funcionario_id, p_periodo_id) n;
end $$;
comment on function public.obter_indicadores_producao(date, date, uuid, uuid, uuid, uuid, text) is
  'V15: mesmas linhas do núcleo; produto_valor_unitario = NULL para quem não pode ver preço (pode_ver_preco_venda()).';

drop function public.pode_ver_custo_operacional();
