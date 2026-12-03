-- =====================================================================================================
-- REVERSÃO da PROPOSTA V15 — volta ao estado "proposta-correcao.sql (etapas 1–3) aplicada".
-- Testada em 04_reversao.test.sql (catálogo idêntico: políticas, privilégios de tabela E de coluna, funções,
-- views, gatilhos, default ACL). Não mexe em dados.
-- =====================================================================================================
do $$ begin
  if current_database() !~ '^sittech_isolado(_[a-z0-9]+)?$'
     and coalesce(current_setting('sittech.aplicar_proposta_v15', true), '') <> 'sim' then
    raise exception 'REVERSÃO V15: este arquivo só roda no banco isolado (teste).';
  end if;
end $$;

-- E. views de preço e privilégio de coluna (REVOKE de tabela também remove os GRANTs de coluna)
drop view if exists public.produtos_preco_venda, public.previsao_itens_preco_venda, public.apontamentos_producao_preco_venda;
do $$ declare t text; begin
  foreach t in array array['produtos', 'previsao_itens', 'apontamentos_producao', 'apontamento_producao_historico', 'apontamento_regularizacao_historica',
                           'escala_plano_versoes', 'escala_sombra_decisoes'] loop
    execute format('revoke select on public.%I from authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

-- F. obter_indicadores_producao (03/12): remove o invólucro e devolve o nome ao corpo original (EXECUTE de authenticated de antes)
drop function public.obter_indicadores_producao(date, date, uuid, uuid, uuid, uuid, text);
alter function public.obter_indicadores_producao__nucleo(date, date, uuid, uuid, uuid, uuid, text) rename to obter_indicadores_producao;
grant execute on function public.obter_indicadores_producao(date, date, uuid, uuid, uuid, uuid, text) to authenticated;

-- D. calcular_valor_atribuido_operacao: invólucro original da proposta (literal, bloco 4)
create or replace function public.calcular_valor_atribuido_operacao(p_produto_id uuid, p_operacao_id uuid, p_periodo_id text) returns numeric
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.autz_exigir('Usuário não tem permissão para consultar valor atribuído', 'custo_hora', 'financeiro', 'funcionarios',
    'producao_real_apontamento', 'producao_real_apontamentos_realizados', 'producao_real_historico', 'producao_real_ocorrencias');
  return public.calcular_valor_atribuido_operacao__nucleo(p_produto_id, p_operacao_id, p_periodo_id);
end $$;

-- C1. editar_apontamento_producao: invólucro original da proposta (literal, bloco 4b)
create or replace function public.editar_apontamento_producao(p_apontamento_id uuid, p_produto_id uuid, p_funcionario_id uuid,
  p_quantidade_produzida numeric, p_quantidade_refugo numeric, p_motivo text, p_observacao text default null, p_paradas jsonb default '[]'::jsonb)
returns public.apontamentos_producao language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.autz_exigir('Usuário não tem permissão para editar apontamentos', 'producao_real_apontamento', 'producao_real_apontamentos_realizados', 'producao_real_historico');
  return public.editar_apontamento_producao__nucleo(p_apontamento_id, p_produto_id, p_funcionario_id, p_quantidade_produzida,
    p_quantidade_refugo, p_motivo, p_observacao, p_paradas);
end $$;

-- C2–C4 e B2: remove o invólucro e devolve o nome ao corpo original (com o EXECUTE de authenticated de antes)
drop function public.converter_apontamento_sem_producao_para_producao(uuid, uuid, uuid, numeric, numeric, text, text, jsonb);
alter function public.converter_apontamento_sem_producao_para_producao__nucleo(uuid, uuid, uuid, numeric, numeric, text, text, jsonb) rename to converter_apontamento_sem_producao_para_producao;
grant execute on function public.converter_apontamento_sem_producao_para_producao(uuid, uuid, uuid, numeric, numeric, text, text, jsonb) to authenticated;

drop function public.editar_apontamento_sem_producao(uuid, text, text, text);
alter function public.editar_apontamento_sem_producao__nucleo(uuid, text, text, text) rename to editar_apontamento_sem_producao;
grant execute on function public.editar_apontamento_sem_producao(uuid, text, text, text) to authenticated;

drop function public.excluir_apontamento_producao(uuid);
alter function public.excluir_apontamento_producao__nucleo(uuid) rename to excluir_apontamento_producao;
grant execute on function public.excluir_apontamento_producao(uuid) to authenticated;

drop function public.registrar_apontamento_producao(uuid, uuid, uuid, numeric, numeric, uuid, text, jsonb);
alter function public.registrar_apontamento_producao__nucleo(uuid, uuid, uuid, numeric, numeric, uuid, text, jsonb) rename to registrar_apontamento_producao;
grant execute on function public.registrar_apontamento_producao(uuid, uuid, uuid, numeric, numeric, uuid, text, jsonb) to authenticated;

drop function public.registrar_apontamento_producao_retroativo(uuid, uuid, uuid, numeric, numeric, uuid, date, text, text, jsonb);
alter function public.registrar_apontamento_producao_retroativo__nucleo(uuid, uuid, uuid, numeric, numeric, uuid, date, text, text, jsonb) rename to registrar_apontamento_producao_retroativo;
grant execute on function public.registrar_apontamento_producao_retroativo(uuid, uuid, uuid, numeric, numeric, uuid, date, text, text, jsonb) to authenticated;

drop function public.registrar_sem_producao(uuid, text, uuid, text);
alter function public.registrar_sem_producao__nucleo(uuid, text, uuid, text) rename to registrar_sem_producao;
grant execute on function public.registrar_sem_producao(uuid, text, uuid, text) to authenticated;

drop function public.registrar_sem_producao_retroativo(uuid, text, uuid, date, text, text);
alter function public.registrar_sem_producao_retroativo__nucleo(uuid, text, uuid, date, text, text) rename to registrar_sem_producao_retroativo;
grant execute on function public.registrar_sem_producao_retroativo(uuid, text, uuid, date, text, text) to authenticated;

-- B1. núcleos compartilhados voltam a invoker e chamáveis pelo navegador (como hoje)
alter function public.registrar_apontamento_producao_core(uuid, uuid, uuid, numeric, numeric, uuid, text, date, time, text, time, time, jsonb) security invoker;
grant execute on function public.registrar_apontamento_producao_core(uuid, uuid, uuid, numeric, numeric, uuid, text, date, time, text, time, time, jsonb) to authenticated;
alter function public.registrar_sem_producao_core(uuid, text, uuid, text, date, time, text, time, time) security invoker;
grant execute on function public.registrar_sem_producao_core(uuid, text, uuid, text, date, time, text, time, time) to authenticated;

-- A. auxiliares
drop function public.mascarar_preco_apontamento(public.apontamentos_producao);
drop function public.pode_ver_preco_venda();
