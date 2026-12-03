-- =====================================================================================================
-- PROPOSTA V15 (alternativa A1) — preço de venda fora do alcance do operador      *** NÃO APLICADA ***
-- -----------------------------------------------------------------------------------------------------
-- Status: PROPOSTA. Só foi executada dentro de transações de teste (BEGIN … ROLLBACK) no banco isolado
-- `sittech_isolado`. Nada disto existe em DEV, Preview ou PROD.
-- PRÉ-REQUISITO: supabase/tests/seguranca/proposta-correcao.sql (etapas 1–3) já aplicada — usa autz_* e os
-- invólucros de editar_apontamento_producao / calcular_valor_atribuido_operacao criados lá.
-- Reversão: v15-reversao.sql (volta exatamente ao estado "proposta etapas 1–3"; testada em 04_reversao.test.sql).
-- Desenho e decisões: docs/precision-ui/seguranca/v15.md
--
-- Ideia: o preço é lido SÓ dentro de funções SECURITY DEFINER (que conferem identidade e permissão) e por
-- três views de preço filtradas por pode_ver_preco_venda(). O papel `authenticated` (usado pelo PostgREST
-- para TODOS os usuários) perde o SELECT das colunas de preço — RLS não esconde coluna, e privilégio de
-- coluna é por PAPEL (não por usuário), por isso a leitura legítima passa a ser pelas views.
-- Nenhum corpo de função de cálculo é alterado: as funções originais são renomeadas para <nome>__nucleo
-- (corpo byte a byte igual) e ganham um invólucro com o mesmo nome/assinatura/padrões.
--
-- Blocos:
--   A. pode_ver_preco_venda() + mascarar_preco_apontamento()
--   B. Lançamento: registrar_apontamento_producao[_retroativo], registrar_sem_producao[_retroativo] viram
--      invólucros DEFINER (autz_exigir 'producao_real_apontamento' + devolvem a linha sem o preço);
--      os *_core viram DEFINER e saem do alcance do navegador (só chamados por funções DEFINER).
--   C. Demais RPCs que leem/devolvem a linha do apontamento: editar/converter/editar_sem_producao/excluir
--   D. calcular_valor_atribuido_operacao: NULL para quem não pode ver preço (o valor é fração do preço)
--   F. obter_indicadores_producao: produto_valor_unitario = NULL para quem não pode ver preço (03/12)
--   E. Privilégio de coluna (authenticated perde SELECT do preço) + 3 views de preço para quem pode
-- =====================================================================================================

do $$ begin
  if current_database() !~ '^sittech_isolado(_[a-z0-9]+)?$'
     and coalesce(current_setting('sittech.aplicar_proposta_v15', true), '') <> 'sim' then
    raise exception 'PROPOSTA V15 NÃO APROVADA: este arquivo só roda no banco isolado (teste). Para aplicar de verdade, transforme em migration revisada.';
  end if;
  if to_regprocedure('public.autz_exigir(text,text[])') is null
     or to_regprocedure('public.editar_apontamento_producao__nucleo(uuid,uuid,uuid,numeric,numeric,text,text,jsonb)') is null
     or to_regprocedure('public.calcular_valor_atribuido_operacao__nucleo(uuid,uuid,text)') is null then
    raise exception 'V15 depende da proposta de autorização (proposta-correcao.sql, etapas 1–3) aplicada antes';
  end if;
end $$;

-- ---------------------------------------------------------------------------------------------------
-- A. Quem pode ver preço de venda
--    financeiro (pedido); produtos e previsao porque GRAVAM o preço (tela de Produtos edita valor_unitario;
--    a Previsão envia valor_unitario de cada item) — negar leitura a quem grava não reduz exposição e
--    quebraria a edição. Admin ativo sempre (autz_tem). Contexto interno (sem JWT / service_role) sempre.
-- ---------------------------------------------------------------------------------------------------
create function public.pode_ver_preco_venda() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select public.autz_contexto_interno()
      or (public.is_usuario_ativo() and public.autz_tem('financeiro', 'produtos', 'previsao'));
$$;
revoke all on function public.pode_ver_preco_venda() from public, anon;
grant execute on function public.pode_ver_preco_venda() to authenticated, service_role;
comment on function public.pode_ver_preco_venda() is 'V15: true para admin/financeiro/produtos/previsao (ou chamada interna). A UI pode chamar para decidir se mostra R$.';

-- devolve a linha do apontamento sem o preço congelado para quem não pode ver (o GRAVADO não muda)
create function public.mascarar_preco_apontamento(p public.apontamentos_producao) returns public.apontamentos_producao
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if p.id is not null and not public.pode_ver_preco_venda() then
    p.valor_unitario_produto_vigente := null;
  end if;
  return p;
end $$;
revoke all on function public.mascarar_preco_apontamento(public.apontamentos_producao) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------
-- B. Lançamento
-- ---------------------------------------------------------------------------------------------------
-- B1. núcleos compartilhados (também chamados por registrar_apontamentos_fechamento, DEFINER): passam a
--     DEFINER e deixam de ser chamáveis pelo navegador (hoje qualquer login chama o core direto, pulando as
--     validações de data/período do retroativo). Corpo intacto.
alter function public.registrar_apontamento_producao_core(uuid, uuid, uuid, numeric, numeric, uuid, text, date, time, text, time, time, jsonb) security definer;
revoke all on function public.registrar_apontamento_producao_core(uuid, uuid, uuid, numeric, numeric, uuid, text, date, time, text, time, time, jsonb) from public, anon, authenticated;
alter function public.registrar_sem_producao_core(uuid, text, uuid, text, date, time, text, time, time) security definer;
revoke all on function public.registrar_sem_producao_core(uuid, text, uuid, text, date, time, text, time, time) from public, anon, authenticated;

-- B2. as 4 RPCs da tela: corpo original vira __nucleo (intocado); o invólucro confere identidade + chave
--     (a mesma que a RLS de INSERT da proposta exige: producao_real_apontamento) e devolve a linha mascarada.
alter function public.registrar_apontamento_producao(uuid, uuid, uuid, numeric, numeric, uuid, text, jsonb) rename to registrar_apontamento_producao__nucleo;
revoke all on function public.registrar_apontamento_producao__nucleo(uuid, uuid, uuid, numeric, numeric, uuid, text, jsonb) from public, anon, authenticated;
create function public.registrar_apontamento_producao(p_maquina_id uuid, p_produto_id uuid, p_funcionario_id uuid,
  p_quantidade_produzida numeric, p_quantidade_refugo numeric, p_idempotency_key uuid, p_observacao text default null, p_paradas jsonb default '[]'::jsonb)
returns public.apontamentos_producao language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.autz_exigir('Usuário não tem permissão para lançar apontamentos', 'producao_real_apontamento');
  return public.mascarar_preco_apontamento(public.registrar_apontamento_producao__nucleo(p_maquina_id, p_produto_id, p_funcionario_id,
    p_quantidade_produzida, p_quantidade_refugo, p_idempotency_key, p_observacao, p_paradas));
end $$;
revoke all on function public.registrar_apontamento_producao(uuid, uuid, uuid, numeric, numeric, uuid, text, jsonb) from public, anon;
grant execute on function public.registrar_apontamento_producao(uuid, uuid, uuid, numeric, numeric, uuid, text, jsonb) to authenticated;

alter function public.registrar_apontamento_producao_retroativo(uuid, uuid, uuid, numeric, numeric, uuid, date, text, text, jsonb) rename to registrar_apontamento_producao_retroativo__nucleo;
revoke all on function public.registrar_apontamento_producao_retroativo__nucleo(uuid, uuid, uuid, numeric, numeric, uuid, date, text, text, jsonb) from public, anon, authenticated;
create function public.registrar_apontamento_producao_retroativo(p_maquina_id uuid, p_produto_id uuid, p_funcionario_id uuid,
  p_quantidade_produzida numeric, p_quantidade_refugo numeric, p_idempotency_key uuid, p_data date, p_periodo_id text,
  p_observacao text default null, p_paradas jsonb default '[]'::jsonb)
returns public.apontamentos_producao language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.autz_exigir('Usuário não tem permissão para lançar apontamentos', 'producao_real_apontamento');
  return public.mascarar_preco_apontamento(public.registrar_apontamento_producao_retroativo__nucleo(p_maquina_id, p_produto_id, p_funcionario_id,
    p_quantidade_produzida, p_quantidade_refugo, p_idempotency_key, p_data, p_periodo_id, p_observacao, p_paradas));
end $$;
revoke all on function public.registrar_apontamento_producao_retroativo(uuid, uuid, uuid, numeric, numeric, uuid, date, text, text, jsonb) from public, anon;
grant execute on function public.registrar_apontamento_producao_retroativo(uuid, uuid, uuid, numeric, numeric, uuid, date, text, text, jsonb) to authenticated;

alter function public.registrar_sem_producao(uuid, text, uuid, text) rename to registrar_sem_producao__nucleo;
revoke all on function public.registrar_sem_producao__nucleo(uuid, text, uuid, text) from public, anon, authenticated;
create function public.registrar_sem_producao(p_maquina_id uuid, p_motivo_sem_producao text, p_idempotency_key uuid, p_descricao_sem_producao text default null)
returns public.apontamentos_producao language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.autz_exigir('Usuário não tem permissão para lançar apontamentos', 'producao_real_apontamento');
  return public.mascarar_preco_apontamento(public.registrar_sem_producao__nucleo(p_maquina_id, p_motivo_sem_producao, p_idempotency_key, p_descricao_sem_producao));
end $$;
revoke all on function public.registrar_sem_producao(uuid, text, uuid, text) from public, anon;
grant execute on function public.registrar_sem_producao(uuid, text, uuid, text) to authenticated;

alter function public.registrar_sem_producao_retroativo(uuid, text, uuid, date, text, text) rename to registrar_sem_producao_retroativo__nucleo;
revoke all on function public.registrar_sem_producao_retroativo__nucleo(uuid, text, uuid, date, text, text) from public, anon, authenticated;
create function public.registrar_sem_producao_retroativo(p_maquina_id uuid, p_motivo_sem_producao text, p_idempotency_key uuid, p_data date,
  p_periodo_id text, p_descricao_sem_producao text default null)
returns public.apontamentos_producao language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.autz_exigir('Usuário não tem permissão para lançar apontamentos', 'producao_real_apontamento');
  return public.mascarar_preco_apontamento(public.registrar_sem_producao_retroativo__nucleo(p_maquina_id, p_motivo_sem_producao, p_idempotency_key,
    p_data, p_periodo_id, p_descricao_sem_producao));
end $$;
revoke all on function public.registrar_sem_producao_retroativo(uuid, text, uuid, date, text, text) from public, anon;
grant execute on function public.registrar_sem_producao_retroativo(uuid, text, uuid, date, text, text) to authenticated;

-- ---------------------------------------------------------------------------------------------------
-- C. Demais RPCs do apontamento
-- ---------------------------------------------------------------------------------------------------
-- C1. editar_apontamento_producao: mesmo invólucro da proposta (mesma checagem) + linha devolvida sem preço
create or replace function public.editar_apontamento_producao(p_apontamento_id uuid, p_produto_id uuid, p_funcionario_id uuid,
  p_quantidade_produzida numeric, p_quantidade_refugo numeric, p_motivo text, p_observacao text default null, p_paradas jsonb default '[]'::jsonb)
returns public.apontamentos_producao language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.autz_exigir('Usuário não tem permissão para editar apontamentos', 'producao_real_apontamento', 'producao_real_apontamentos_realizados', 'producao_real_historico');
  return public.mascarar_preco_apontamento(public.editar_apontamento_producao__nucleo(p_apontamento_id, p_produto_id, p_funcionario_id, p_quantidade_produzida,
    p_quantidade_refugo, p_motivo, p_observacao, p_paradas));
end $$;

-- C2. converter sem produção → produção (DEFINER; já confere producao_real_apontamentos_realizados no corpo)
alter function public.converter_apontamento_sem_producao_para_producao(uuid, uuid, uuid, numeric, numeric, text, text, jsonb) rename to converter_apontamento_sem_producao_para_producao__nucleo;
revoke all on function public.converter_apontamento_sem_producao_para_producao__nucleo(uuid, uuid, uuid, numeric, numeric, text, text, jsonb) from public, anon, authenticated;
create function public.converter_apontamento_sem_producao_para_producao(p_apontamento_id uuid, p_produto_id uuid, p_funcionario_id uuid,
  p_quantidade_produzida numeric, p_quantidade_refugo numeric, p_motivo text, p_observacao text default null, p_paradas jsonb default '[]'::jsonb)
returns public.apontamentos_producao language plpgsql security definer set search_path = public, pg_temp as $$
begin
  return public.mascarar_preco_apontamento(public.converter_apontamento_sem_producao_para_producao__nucleo(p_apontamento_id, p_produto_id, p_funcionario_id,
    p_quantidade_produzida, p_quantidade_refugo, p_motivo, p_observacao, p_paradas));
end $$;
revoke all on function public.converter_apontamento_sem_producao_para_producao(uuid, uuid, uuid, numeric, numeric, text, text, jsonb) from public, anon;
grant execute on function public.converter_apontamento_sem_producao_para_producao(uuid, uuid, uuid, numeric, numeric, text, text, jsonb) to authenticated;

-- C3. editar_apontamento_sem_producao (invoker, faz SELECT * do apontamento → precisa rodar como dono depois do
--     bloco E). Chave = a da RLS de UPDATE da proposta (apontamento ou realizados).
alter function public.editar_apontamento_sem_producao(uuid, text, text, text) rename to editar_apontamento_sem_producao__nucleo;
revoke all on function public.editar_apontamento_sem_producao__nucleo(uuid, text, text, text) from public, anon, authenticated;
create function public.editar_apontamento_sem_producao(p_apontamento_id uuid, p_motivo_sem_producao text, p_motivo text, p_descricao_sem_producao text default null)
returns public.apontamentos_producao language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.autz_exigir('Usuário não tem permissão para editar apontamentos', 'producao_real_apontamento', 'producao_real_apontamentos_realizados');
  return public.mascarar_preco_apontamento(public.editar_apontamento_sem_producao__nucleo(p_apontamento_id, p_motivo_sem_producao, p_motivo, p_descricao_sem_producao));
end $$;
revoke all on function public.editar_apontamento_sem_producao(uuid, text, text, text) from public, anon;
grant execute on function public.editar_apontamento_sem_producao(uuid, text, text, text) to authenticated;

-- C4. excluir_apontamento_producao (invoker, SELECT * do apontamento). O núcleo já confere identidade e
--     producao_real_historico com as mensagens de hoje — o invólucro só troca o contexto para o dono.
alter function public.excluir_apontamento_producao(uuid) rename to excluir_apontamento_producao__nucleo;
revoke all on function public.excluir_apontamento_producao__nucleo(uuid) from public, anon, authenticated;
create function public.excluir_apontamento_producao(p_apontamento_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.excluir_apontamento_producao__nucleo(p_apontamento_id);
end $$;
revoke all on function public.excluir_apontamento_producao(uuid) from public, anon;
grant execute on function public.excluir_apontamento_producao(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------------
-- D. valor atribuído = preço × fração do custo padrão; somado nas etapas do roteiro devolve o preço.
--    Mesma checagem da proposta; quem não pode ver preço recebe NULL (o mesmo "não disponível" que a função já
--    devolve quando não consegue resolver). obter_paradas_producao/obter_trechos_* (DEFINER) herdam a máscara.
-- ---------------------------------------------------------------------------------------------------
create or replace function public.calcular_valor_atribuido_operacao(p_produto_id uuid, p_operacao_id uuid, p_periodo_id text) returns numeric
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.autz_exigir('Usuário não tem permissão para consultar valor atribuído', 'custo_hora', 'financeiro', 'funcionarios',
    'producao_real_apontamento', 'producao_real_apontamentos_realizados', 'producao_real_historico', 'producao_real_ocorrencias');
  if not public.pode_ver_preco_venda() then
    return null;
  end if;
  return public.calcular_valor_atribuido_operacao__nucleo(p_produto_id, p_operacao_id, p_periodo_id);
end $$;

-- ---------------------------------------------------------------------------------------------------
-- F. obter_indicadores_producao (03/12): devolvia produto_valor_unitario (= preço congelado no apontamento) a
--    QUALQUER um com producao_real_historico, inclusive sem financeiro. Mesmo padrão dos blocos B–D: o corpo
--    original vira <nome>__nucleo (byte a byte igual; continua conferindo producao_real_historico com a mesma
--    mensagem) e um invólucro DEFINER com o mesmo nome/assinatura/padrões devolve as MESMAS linhas, na mesma
--    ordem, trocando só produto_valor_unitario por NULL para quem não pode ver preço (pode_ver_preco_venda()).
--    NULL = "não disponível", o mesmo que a coluna já traz em sem_producao/produto sem preço; a tela oculta.
--    Custos (custo_hora_operacao_vigente, custo_operacional_periodo_vigente, custo_unitario_referencia_periodo_vigente)
--    NÃO mudam: não derivam do preço; restringi-los a financeiro é o risco R2 (decisão de negócio à parte).
-- ---------------------------------------------------------------------------------------------------
alter function public.obter_indicadores_producao(date, date, uuid, uuid, uuid, uuid, text) rename to obter_indicadores_producao__nucleo;
revoke all on function public.obter_indicadores_producao__nucleo(date, date, uuid, uuid, uuid, uuid, text) from public, anon, authenticated;
create function public.obter_indicadores_producao(p_data_inicial date, p_data_final date, p_produto_id uuid default null,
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
revoke all on function public.obter_indicadores_producao(date, date, uuid, uuid, uuid, uuid, text) from public, anon;
grant execute on function public.obter_indicadores_producao(date, date, uuid, uuid, uuid, uuid, text) to authenticated;
comment on function public.obter_indicadores_producao(date, date, uuid, uuid, uuid, uuid, text) is
  'V15: mesmas linhas do núcleo; produto_valor_unitario = NULL para quem não pode ver preço (pode_ver_preco_venda()).';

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

-- Views de preço (dono = postgres; não são security_invoker de propósito: o papel authenticated não tem mais a
-- coluna). Cada uma reaplica a regra de linhas da tabela de origem + quem pode ver preço. security_barrier
-- impede que um filtro do chamador rode antes do WHERE.
create view public.produtos_preco_venda with (security_barrier = true) as
  select p.id as produto_id, p.valor_unitario
    from public.produtos p
   where (select public.pode_ver_preco_venda());
create view public.previsao_itens_preco_venda with (security_barrier = true) as
  select i.id as item_id, i.previsao_id, i.valor_unitario
    from public.previsao_itens i
   where (select public.autz_contexto_interno() or (public.is_usuario_ativo() and public.autz_tem('financeiro', 'previsao')));
create view public.apontamentos_producao_preco_venda with (security_barrier = true) as
  select a.id as apontamento_id, a.valor_unitario_produto_vigente
    from public.apontamentos_producao a
   where (select public.pode_ver_preco_venda())
     and (select public.autz_contexto_interno() or public.autz_tem('producao_real_apontamento', 'producao_real_historico',
                                                                   'producao_real_ocorrencias', 'producao_real_apontamentos_realizados'));
revoke all on public.produtos_preco_venda, public.previsao_itens_preco_venda, public.apontamentos_producao_preco_venda from public, anon, authenticated;
grant select on public.produtos_preco_venda, public.previsao_itens_preco_venda, public.apontamentos_producao_preco_venda to authenticated, service_role;
comment on view public.produtos_preco_venda is 'V15: preço de venda por produto — linhas só para pode_ver_preco_venda()';
comment on view public.previsao_itens_preco_venda is 'V15: preço do item da previsão — linhas só para admin/financeiro/previsao';
comment on view public.apontamentos_producao_preco_venda is 'V15: preço congelado no apontamento — linhas só para pode_ver_preco_venda() com chave de Produção Real (ou admin)';
