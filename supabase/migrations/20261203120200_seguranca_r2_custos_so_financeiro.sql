-- R2 de segurança (INDEPENDENTE da V15; NÃO aplicar sem decisão do usuário): custos operacionais só para
-- admin, Financeiro ou Custo por hora. Hoje quem tem Produção Real (histórico/ocorrências/apontamento…) sem
-- Financeiro recebe custo/hora e custo operacional por apontamento em obter_indicadores_producao,
-- obter_paradas_producao e nas colunas congeladas de apontamentos_producao.
-- Exige: V15-1 (invólucro de obter_indicadores_producao) e V15-4 (privilégio POR COLUNA em apontamentos_producao).
-- Muda o que perfis de Produção Real sem Financeiro/Custo por hora veem: Economia (custo/peça, custo total),
-- Paradas (custo ocioso), Desvios de custo passam a "não disponível" (as telas já tratam NULL). Admin, Financeiro e
-- Custo por hora: idêntico. Nenhum motor, nenhum dado gravado muda.
-- 04/12 (rebase sobre origin/main f10e322): fica em supabase/pendentes/ junto da V15-4, da qual depende.
-- Também fecha a chamada DIRETA de calcular_custo_hora_operacao_vigente(operacao) pelo navegador (antes executável por
-- quem tinha qualquer chave de Produção Real, inclusive o operador): o núcleo do lançamento
-- (registrar_apontamento_producao_core), a edição, a conversão, a regularização e calcular_valor_atribuido_operacao__nucleo
-- são SECURITY DEFINER (dono postgres) e continuam chamando a função normalmente; nenhuma tela a chama direto.
-- Reversão: supabase/rollbacks/20261203120200_seguranca_r2_custos_so_financeiro.sql (antes de reverter a V15-4/V15-1).

do $$ begin
  if to_regprocedure('public.pode_ver_preco_venda()') is null
     or to_regprocedure('public.obter_indicadores_producao__nucleo(date,date,uuid,uuid,uuid,uuid,text)') is null then
    raise exception 'R2 depende da V15-1 aplicada antes';
  end if;
  if has_table_privilege('authenticated', 'public.apontamentos_producao', 'select') then
    raise exception 'R2 depende da V15-4 aplicada antes (apontamentos_producao com privilégio por coluna)';
  end if;
  if to_regprocedure('public.pode_ver_custo_operacional()') is not null then
    raise exception 'R2 já aplicada (pode_ver_custo_operacional existe)';
  end if;
end $$;

create function public.pode_ver_custo_operacional() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select public.autz_contexto_interno()
      or (public.is_usuario_ativo() and public.autz_tem('financeiro', 'custo_hora'));
$$;
revoke all on function public.pode_ver_custo_operacional() from public, anon;
grant execute on function public.pode_ver_custo_operacional() to authenticated, service_role;
comment on function public.pode_ver_custo_operacional() is 'R2: true para admin/financeiro/custo_hora (ou chamada interna).';

-- 1. obter_indicadores_producao: mesmo invólucro da V15-1 + custos NULL para quem não pode ver custo
create or replace function public.obter_indicadores_producao(p_data_inicial date, p_data_final date, p_produto_id uuid default null,
  p_maquina_id uuid default null, p_operacao_id uuid default null, p_funcionario_id uuid default null, p_periodo_id text default null)
returns table(apontamento_id uuid, data date, periodo_id text, periodo_nome text, status text, motivo_sem_producao text,
  produto_id uuid, produto_nome text, maquina_id uuid, maquina_nome text, operacao_id uuid, operacao_nome text,
  funcionario_id uuid, funcionario_nome text, etapa_id uuid, etapa_ordem integer, is_ultima_etapa boolean,
  quantidade_produzida numeric, quantidade_refugo numeric, meta_periodo_vigente numeric, duracao_periodo_horas_vigente numeric,
  minutos_parados numeric, custo_hora_operacao_vigente numeric, custo_operacional_periodo_vigente numeric,
  custo_unitario_referencia_periodo_vigente numeric, produto_valor_unitario numeric, etapa_maquinas_elegiveis integer)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_ver_preco boolean := public.pode_ver_preco_venda(); v_ver_custo boolean := public.pode_ver_custo_operacional();
begin
  return query
  select n.apontamento_id, n.data, n.periodo_id, n.periodo_nome, n.status, n.motivo_sem_producao,
         n.produto_id, n.produto_nome, n.maquina_id, n.maquina_nome, n.operacao_id, n.operacao_nome,
         n.funcionario_id, n.funcionario_nome, n.etapa_id, n.etapa_ordem, n.is_ultima_etapa,
         n.quantidade_produzida, n.quantidade_refugo, n.meta_periodo_vigente, n.duracao_periodo_horas_vigente,
         n.minutos_parados,
         case when v_ver_custo then n.custo_hora_operacao_vigente end,
         case when v_ver_custo then n.custo_operacional_periodo_vigente end,
         case when v_ver_custo then n.custo_unitario_referencia_periodo_vigente end,
         case when v_ver_preco then n.produto_valor_unitario end,
         n.etapa_maquinas_elegiveis
    from public.obter_indicadores_producao__nucleo(p_data_inicial, p_data_final, p_produto_id, p_maquina_id,
                                                   p_operacao_id, p_funcionario_id, p_periodo_id) n;
end $$;
comment on function public.obter_indicadores_producao(date, date, uuid, uuid, uuid, uuid, text) is
  'V15 + R2: mesmas linhas do núcleo; produto_valor_unitario NULL sem pode_ver_preco_venda(); custos NULL sem pode_ver_custo_operacional().';

-- 2. obter_paradas_producao: corpo original vira __nucleo (intocado); invólucro com o mesmo nome/assinatura
alter function public.obter_paradas_producao(date, date, uuid, uuid, uuid, uuid, text) rename to obter_paradas_producao__nucleo;
revoke all on function public.obter_paradas_producao__nucleo(date, date, uuid, uuid, uuid, uuid, text) from public, anon, authenticated;
create function public.obter_paradas_producao(p_data_inicial date, p_data_final date, p_produto_id uuid default null,
  p_maquina_id uuid default null, p_operacao_id uuid default null, p_funcionario_id uuid default null, p_periodo_id text default null)
returns table(parada_id uuid, apontamento_id uuid, data date, periodo_id text, minutos numeric, motivo_id uuid, motivo_nome text,
  motivo_categoria text, origem text, produto_id uuid, produto_nome text, maquina_id uuid, maquina_nome text, operacao_id uuid,
  operacao_nome text, funcionario_id uuid, funcionario_nome text, custo_hora_operacao_vigente numeric, meta_periodo_vigente numeric,
  duracao_periodo_horas_vigente numeric, descricao_problema text, descricao_solucao text, ocorrencia_id uuid,
  ocorrencia_aberta_em timestamp with time zone, ocorrencia_encerrada_em timestamp with time zone, valor_atribuido_operacao numeric)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_ver_custo boolean := public.pode_ver_custo_operacional();
begin
  return query
  select n.parada_id, n.apontamento_id, n.data, n.periodo_id, n.minutos, n.motivo_id, n.motivo_nome, n.motivo_categoria, n.origem,
         n.produto_id, n.produto_nome, n.maquina_id, n.maquina_nome, n.operacao_id, n.operacao_nome, n.funcionario_id, n.funcionario_nome,
         case when v_ver_custo then n.custo_hora_operacao_vigente end,
         n.meta_periodo_vigente, n.duracao_periodo_horas_vigente, n.descricao_problema, n.descricao_solucao, n.ocorrencia_id,
         n.ocorrencia_aberta_em, n.ocorrencia_encerrada_em, n.valor_atribuido_operacao
    from public.obter_paradas_producao__nucleo(p_data_inicial, p_data_final, p_produto_id, p_maquina_id,
                                               p_operacao_id, p_funcionario_id, p_periodo_id) n;
end $$;
revoke all on function public.obter_paradas_producao(date, date, uuid, uuid, uuid, uuid, text) from public, anon;
grant execute on function public.obter_paradas_producao(date, date, uuid, uuid, uuid, uuid, text) to authenticated;

-- 3. colunas de custo congeladas no apontamento: fora do papel authenticated (nenhuma tela as lê direto; as RPCs
--    DEFINER e o servidor, service_role, continuam lendo)
revoke select (custo_hora_operacao_vigente, custo_operacional_periodo_vigente, custo_unitario_referencia_periodo_vigente)
  on public.apontamentos_producao from authenticated;

-- 4. custo/hora da operação: fora da chamada direta do navegador (os núcleos DEFINER continuam chamando)
revoke execute on function public.calcular_custo_hora_operacao_vigente(uuid) from authenticated;
