-- Evento 06/11 — PRÉ-CHECAGEM (somente leitura). PROD: prod-leitura.ps1 -Arquivo <este arquivo> -SoValores
-- Tudo deve sair "OK". Qualquer "FALHA" = NÃO aplicar.
select 'ambiente: ' || current_database() || ' / agora SP ' || to_char(now() at time zone 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI');
select 'evento: ' || id || ' | ' || tipo || ' | status=' || status || ' | tentativas=' || tentativas
       || ' | criado_em=' || criado_em || ' | iniciado_em=' || coalesce(iniciado_em::text, 'null')
       || ' | processado_em=' || coalesce(processado_em::text, 'null') || ' | md5(erro)=' || md5(erro) || ' | payload=' || payload::text
  from escala_producao_eventos where id = '37d19647-f947-4cb7-a3f3-513e8a7cc777';
select case when count(*) = 1 then 'OK' else 'FALHA' end || ' linhas que serão afetadas (deve ser 1): ' || count(*)
  from escala_producao_eventos
 where id = '37d19647-f947-4cb7-a3f3-513e8a7cc777' and status = 'erro' and tentativas >= 3 and tipo = 'fechamento_fisico'
   and md5(erro) = 'a0fcf840c3f5850dbdb955f639647018'
   and payload->>'fechamento_id' = '7f0ebbf0-e4be-4617-9626-cb0ee309ede6' and payload->>'data' = '2026-11-06';
select case when f.semana_inicio = date '2026-11-02'
             and f.semana_inicio + 7 <= (now() at time zone 'America/Sao_Paulo')::date then 'OK' else 'FALHA' end
       || ' semana do fechamento encerrada: semana ' || f.semana_inicio || ', dia ' || f.data || ', período ' || f.periodo_id || ', fechado_em ' || f.fechado_em
  from escala_fechamentos f where f.id = '7f0ebbf0-e4be-4617-9626-cb0ee309ede6';
select case when public.escala_operacao_manual() then 'OK' else 'FALHA' end || ' modo manual (escala automática desligada): ' || public.escala_operacao_manual();
select 'modos: ' || string_agg(chave || '=' || valor::text, ', ' order by chave) from escala_parametros
 where chave in ('producao_real_modo', 'replanejamento_modo', 'escala_fechamento_fisico_modo', 'wip_modo');
select case when count(*) = 0 then 'OK' else 'FALHA' end || ' outros eventos pendentes/processando ligados a este fechamento: ' || count(*)
  from escala_producao_eventos
 where id <> '37d19647-f947-4cb7-a3f3-513e8a7cc777' and status in ('pendente', 'processando')
   and payload->>'fechamento_id' = '7f0ebbf0-e4be-4617-9626-cb0ee309ede6';
select case when count(*) = 1 then 'OK' else 'FALHA' end || ' avisos vermelhos (esgotados) hoje: ' || count(*) || ' -> ' || coalesce(string_agg(id::text, ','), '-')
  from escala_producao_eventos where status = 'erro' and tentativas >= 3 and tipo <> 'apontamento_periodo';
select 'contagem por status: ' || string_agg(status || '=' || n, ', ' order by status)
  from (select status, count(*) n from escala_producao_eventos group by status) s;
