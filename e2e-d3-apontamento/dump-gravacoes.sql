-- Retrato NORMALIZADO do que a tela gravou (sem ids, sem carimbos de tempo, chaves trocadas por nomes). Só leitura.
-- psql -d sittech_f10_aud_e2e -v t0=<iso> -f dump-gravacoes.sql   → 1 linha JSON
do $$ begin if current_database() <> 'sittech_f10_aud_e2e' then raise exception 'TRAVA: só em sittech_f10_aud_e2e'; end if; end $$;
with ap as (
  select a.id, a.data, a.periodo_id, trim(m.nome) maquina, p.nome produto, re.ordem etapa_ordem, o.nome operacao, f.nome funcionario,
    a.quantidade_produzida, a.quantidade_refugo, a.periodo_inicio_vigente, a.periodo_fim_vigente, a.meta_periodo_vigente,
    a.custo_hora_operacao_vigente, a.valor_unitario_produto_vigente, a.observacao, u.email criado_por, a.status,
    a.motivo_sem_producao, a.descricao_sem_producao, a.criado_em, a.atualizado_em
  from apontamentos_producao a join maquinas m on m.id = a.maquina_id left join produtos p on p.id = a.produto_id
  left join roteiro_etapas re on re.id = a.etapa_id left join operacoes o on o.id = a.operacao_id
  left join funcionarios f on f.id = a.funcionario_id left join usuarios u on u.id = a.criado_por
), ap_norm as (select (to_jsonb(ap) - 'id' - 'criado_em' - 'atualizado_em') j, ap.* from ap)
select json_build_object(
  'apontamentos_total', (select count(*) from apontamentos_producao),
  'apontamentos_hash_nao_tocados', (select md5(coalesce(string_agg(j::text, '|' order by j::text), '')) from ap_norm where criado_em < (:'t0')::timestamptz and atualizado_em < (:'t0')::timestamptz),
  'apontamentos_tocados', (select coalesce(json_agg(j order by j::text), '[]') from ap_norm where criado_em >= (:'t0')::timestamptz or atualizado_em >= (:'t0')::timestamptz),
  'paradas_tocadas', (select coalesce(json_agg(x order by x::text), '[]') from (
      select jsonb_build_object('apontamento', a.data || ' ' || a.periodo_id || ' ' || a.maquina, 'motivo', mp.nome, 'ocorrencia', oc.descricao,
        'minutos', pa.minutos, 'descricao', pa.descricao, 'criado_por', u.email) x
      from apontamento_paradas pa left join ap a on a.id = pa.apontamento_id left join motivos_parada mp on mp.id = pa.motivo_id
      left join ocorrencias_maquina oc on oc.id = pa.ocorrencia_id left join usuarios u on u.id = pa.criado_por
      where pa.criado_em >= (:'t0')::timestamptz or pa.atualizado_em >= (:'t0')::timestamptz) s),
  'paradas_total', (select count(*) from apontamento_paradas),
  'historico_novo', (select coalesce(json_agg(x order by x::text), '[]') from (
      select jsonb_build_object('apontamento', coalesce(a.data || ' ' || a.periodo_id || ' ' || a.maquina, '(apagado)'), 'alterado_por', u.email, 'motivo', h.motivo,
        'anteriores', h.dados_anteriores - 'id' - 'criado_em' - 'atualizado_em' - 'idempotency_key' - 'hora_lancamento' - 'maquina_id' - 'produto_id' - 'etapa_id' - 'operacao_id' - 'funcionario_id' - 'criado_por',
        'novos', h.dados_novos - 'id' - 'criado_em' - 'atualizado_em' - 'idempotency_key' - 'hora_lancamento' - 'maquina_id' - 'produto_id' - 'etapa_id' - 'operacao_id' - 'funcionario_id' - 'criado_por') x
      from apontamento_producao_historico h left join ap a on a.id = h.apontamento_id left join usuarios u on u.id = h.alterado_por
      where h.alterado_em >= (:'t0')::timestamptz) s),
  'historico_total', (select count(*) from apontamento_producao_historico),
  'ocorrencias_tocadas', (select coalesce(json_agg(x order by x::text), '[]') from (
      select jsonb_build_object('maquina', trim(m.nome), 'tipo', oc.tipo, 'motivo', mp.nome, 'produto', p.nome, 'operacao', o.nome, 'funcionario', f.nome,
        'periodo_abertura', oc.periodo_id_abertura, 'descricao', oc.descricao, 'solucao', oc.descricao_solucao, 'aberta', oc.encerrada_em is null,
        'criado_por', u.email, 'encerrado_por', ue.email) x
      from ocorrencias_maquina oc join maquinas m on m.id = oc.maquina_id left join motivos_parada mp on mp.id = oc.motivo_id
      left join produtos p on p.id = oc.produto_id left join operacoes o on o.id = oc.operacao_id left join funcionarios f on f.id = oc.funcionario_id
      left join usuarios u on u.id = oc.criado_por left join usuarios ue on ue.id = oc.encerrado_por
      where oc.criado_em >= (:'t0')::timestamptz or oc.atualizado_em >= (:'t0')::timestamptz) s),
  'ocorrencias_abertas', (select count(*) from ocorrencias_maquina where encerrada_em is null),
  'aberturas_novas', (select coalesce(json_agg(x order by x::text), '[]') from (
      select jsonb_build_object('data', ab.data, 'periodo', ab.periodo_id, 'semana', ab.semana_inicio, 'aberto_por', u.email, 'dispositivo', ab.dispositivo,
        'janela_min', round(extract(epoch from ab.valido_ate - ab.aberto_em) / 60)) x
      from escala_fechamento_aberturas ab left join usuarios u on u.id = ab.aberto_por where ab.aberto_em >= (:'t0')::timestamptz) s),
  'fechamento_estado', (select coalesce(json_agg(x order by x::text), '[]') from (
      select jsonb_build_object('data', e.data, 'periodo', e.periodo_id, 'estado', e.estado, 'revisao', e.revisao) x from escala_fechamento_estado e) s)
);
