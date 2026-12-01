-- Impressão digital simples do banco isolado (antes/depois da bateria). Somente leitura.
select 'apontamentos_producao=' || (select count(*) from apontamentos_producao)
    || ' produtos=' || (select count(*) from produtos)
    || ' previsao_itens=' || (select count(*) from previsao_itens)
    || ' ocorrencias_maquina=' || (select count(*) from ocorrencias_maquina)
    || ' auditoria=' || (select count(*) from auditoria)
    || ' usuarios=' || (select count(*) from usuarios)
    || ' funcionarios_ativos=' || (select count(*) from funcionarios where ativo)
    || ' escala_producao_eventos=' || (select count(*) from escala_producao_eventos)
    || ' escala_recurso_indisponivel=' || (select count(*) from escala_recurso_indisponivel)
    || ' registro_versoes=' || (select count(*) from registro_versoes)
    || ' ausencias=' || (select count(*) from ausencias_funcionarios)
    || ' previsao_encerramentos=' || (select count(*) from previsao_encerramentos)
    || ' md5_apontamentos=' || (select md5(coalesce(string_agg(id::text || quantidade_produzida::text || coalesce(atualizado_em::text, ''), ',' order by id), '')) from apontamentos_producao);
