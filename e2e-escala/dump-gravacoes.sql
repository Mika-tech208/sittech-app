-- Dump NORMALIZADO das gravações da Escala no banco isolado (ids trocados por nomes; carimbos de tempo fora).
-- Usado para provar que antes (988cc99) e depois (redesign) gravam exatamente o mesmo.
select json_build_object(
  'alocacoes', (select json_agg(x order by x.data, x.periodo_id, x.funcionario) from (
      select a.data, a.periodo_id, f.nome funcionario, m.nome maquina, p.nome produto, o.nome operacao, a.pecas, a.origem,
             a.excecao_revezamento, a.motivo_excecao, a.motivo_sem_posto, a.distribuicao is not null as tem_distribuicao
      from escala_producao_alocacoes a join funcionarios f on f.id = a.funcionario_id left join maquinas m on m.id = a.maquina_id
      left join produtos p on p.id = a.produto_id left join operacoes o on o.id = a.operacao_id where a.data >= '2026-11-30') x),
  'dias', (select json_agg(json_build_object('data', d.data, 'versao', d.versao, 'periodos', d.periodos_snapshot) order by d.data) from escala_producao_dias d where d.data >= '2026-11-30'),
  'eventos', (select json_agg(x order by x.tipo, x.status, x.payload::text) from (
      select e.tipo, e.status, e.tentativas, pv.semana_inicio,
             (e.payload - 'funcionario_a' - 'funcionario_b' - 'a_antes' - 'b_antes' - 'maquina_id' - 'recurso_id' - 'id')
               || jsonb_build_object('fa', (select nome from funcionarios where id::text = e.payload->>'funcionario_a'),
                                     'fb', (select nome from funcionarios where id::text = e.payload->>'funcionario_b'),
                                     'maq', (select nome from maquinas where id::text = coalesce(e.payload->>'maquina_id', e.payload->'a_antes'->>'maquina_id'))) as payload
      from escala_producao_eventos e left join previsoes pv on pv.id = e.previsao_id
      where e.criado_em >= '2026-11-30' or pv.semana_inicio >= '2026-11-30') x),
  'indisponiveis', (select json_agg(x order by x.maquina, x.motivo, x.aberta) from (
      select m.nome maquina, r.motivo, r.observacao, r.origem_tipo, r.liberada_em is null as aberta, (r.criado_por is not null) as tem_autor, (r.liberado_por is not null) as tem_liberador
      from escala_recurso_indisponivel r join maquinas m on m.id = r.maquina_id) x),
  'relatorios', (select json_agg(x order by x.tipo, x.versao) from (
      select r.semana_inicio, r.tipo, r.versao, r.status, r.schema_versao, r.fonte_digest, r.periodos_considerados, r.fechamento_automatico,
             (r.conteudo #- '{geradoEm}' #- '{codigo}' #- '{id}') as conteudo, r.pdf_bytes > 1000 as pdf_ok
      from escala_relatorios r) x),
  'fechamentos', (select count(*) from escala_fechamento_aberturas)
);
