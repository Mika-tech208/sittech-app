-- RUNBOOK V15 — §3 turno de validação (04/12/2026: 09:00, 13:30, 16:30). SOMENTE LEITURA.
-- Uso (PROD):    powershell -File C:\dev\ferramentas\prod-leitura.ps1 -Arquivo <este arquivo> -SoValores
-- Uso (isolado): psql -v dia=2026-12-01 -f 04-turno-validacao.sql   (sem -v dia = hoje em America/Sao_Paulo)
-- Saída: uma linha por verificação, "secao|item|valor". Itens marcados ALERTA devem dar 0; qualquer outro valor = parar e
-- investigar (runbook §3/§6). Não imprime preço, custo nem valor em R$: só contagens, horários e ids.
-- Não grava nada (só SELECT; no PROD a sessão já abre em modo somente leitura).
\if :{?dia}
\else
\set dia ''
\endif
with p as (
  select coalesce(nullif(:'dia', '')::date, (now() at time zone 'America/Sao_Paulo')::date) dia
), j as (  -- janela do dia em horário de São Paulo
  select dia, (dia::timestamp at time zone 'America/Sao_Paulo') ini, ((dia + 1)::timestamp at time zone 'America/Sao_Paulo') fim from p
),
ap as (  -- apontamentos LANÇADOS no dia (inclui retroativos lançados hoje)
  select a.*, pr.valor_unitario preco_atual, pr.updated_at produto_atualizado_em
    from apontamentos_producao a join j on a.criado_em >= j.ini and a.criado_em < j.fim
    left join produtos pr on pr.id = a.produto_id
),
hi as (
  select h.* from apontamento_producao_historico h join j on h.alterado_em >= j.ini and h.alterado_em < j.fim
),
linhas(ordem, linha) as (
  -- 0. contexto
  select 0, '0 contexto|agora (SP)|' || to_char(now() at time zone 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI')
  union all select 1, '0 contexto|dia analisado|' || to_char((select dia from p), 'DD/MM/YYYY')
  union all select 2, '0 contexto|V15-1 aplicada (pode_ver_preco_venda + 3 views)|' ||
    ((to_regprocedure('public.pode_ver_preco_venda()') is not null) and (select count(*) from pg_views where schemaname = 'public' and viewname like '%preco_venda') = 3)::text
  union all select 3, '0 contexto|coluna produtos.valor_unitario legível por authenticated (true = V15-4 NÃO aplicada)|' ||
    has_column_privilege('authenticated', 'public.produtos', 'valor_unitario', 'select')::text
  union all select 4, '0 contexto|R2 aplicada (pode_ver_custo_operacional existe)|' || (to_regprocedure('public.pode_ver_custo_operacional()') is not null)::text

  -- 1. apontamentos do dia e preço congelado
  union all select 10, '1 apontamentos|lançados no dia (total)|' || count(*) from ap
  union all select 11, '1 apontamentos|lançados no dia por status|' || coalesce((select string_agg(status || '=' || n, ', ' order by status) from (select coalesce(status, '(nulo)') status, count(*) n from ap group by 1) s), '-')
  union all select 12, '1 apontamentos|retroativos lançados no dia (data < dia)|' || count(*) from ap where data < (select dia from p)
  union all select 13, '1 apontamentos|lançados por faixa (até 09h / 09–13h30 / 13h30–16h30 / depois)|' ||
    count(*) filter (where (criado_em at time zone 'America/Sao_Paulo')::time < '09:00') || ' / ' ||
    count(*) filter (where (criado_em at time zone 'America/Sao_Paulo')::time >= '09:00' and (criado_em at time zone 'America/Sao_Paulo')::time < '13:30') || ' / ' ||
    count(*) filter (where (criado_em at time zone 'America/Sao_Paulo')::time >= '13:30' and (criado_em at time zone 'America/Sao_Paulo')::time < '16:30') || ' / ' ||
    count(*) filter (where (criado_em at time zone 'America/Sao_Paulo')::time >= '16:30') from ap
  union all select 14, '1 apontamentos|último lançamento (SP)|' || coalesce(to_char(max(criado_em) at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI'), '-') from ap
  union all select 15, '1 apontamentos|média de lançamentos nos 5 dias úteis anteriores|' ||
    round((select count(*) from apontamentos_producao a, p
            where (a.criado_em at time zone 'America/Sao_Paulo')::date in (
              select d::date from generate_series(p.dia - 14, p.dia - 1, interval '1 day') d where extract(isodow from d) < 6 order by d desc limit 5)) / 5.0, 1)
  union all select 16, '1 apontamentos|preço congelado = preço vigente do produto|' || count(*) from ap where valor_unitario_produto_vigente = preco_atual
  union all select 17, '1 apontamentos|ALERTA preço congelado nulo (produto com preço)|' || count(*) from ap where valor_unitario_produto_vigente is null and preco_atual is not null and coalesce(status, '') <> 'sem_producao'
  union all select 18, '1 apontamentos|preço congelado diferente, produto alterado DEPOIS do lançamento (esperado)|' || count(*) from ap
    where valor_unitario_produto_vigente is distinct from preco_atual and valor_unitario_produto_vigente is not null and produto_atualizado_em > criado_em
  union all select 19, '1 apontamentos|ALERTA preço congelado diferente SEM alteração do produto depois|' || count(*) from ap
    where valor_unitario_produto_vigente is distinct from preco_atual and valor_unitario_produto_vigente is not null and (produto_atualizado_em is null or produto_atualizado_em <= criado_em)
  union all select 20, '1 apontamentos|ids com ALERTA de preço (até 10)|' || coalesce((select string_agg(left(id::text, 8), ' ') from (select id from ap
    where (valor_unitario_produto_vigente is distinct from preco_atual and (produto_atualizado_em is null or produto_atualizado_em <= criado_em))
       or (valor_unitario_produto_vigente is null and preco_atual is not null and coalesce(status, '') <> 'sem_producao') limit 10) x), '-')
  union all select 21, '1 apontamentos|ALERTA custo/hora congelado nulo em produção (lançamento sem custo)|' || count(*) from ap
    where coalesce(status, '') <> 'sem_producao' and custo_hora_operacao_vigente is null
  union all select 22, '1 apontamentos|ALERTA preço congelado zero (produto com preço > 0)|' || count(*) from ap where valor_unitario_produto_vigente = 0 and preco_atual > 0

  -- 2. edições, exclusões e histórico
  union all select 30, '2 historico|edições no dia (dados_novos preenchido)|' || count(*) from hi where dados_novos is not null
  union all select 31, '2 historico|exclusões no dia (dados_novos nulo)|' || count(*) from hi where dados_novos is null
  union all select 32, '2 historico|média de edições+exclusões nos 5 dias úteis anteriores|' ||
    round((select count(*) from apontamento_producao_historico h, p
            where (h.alterado_em at time zone 'America/Sao_Paulo')::date in (
              select d::date from generate_series(p.dia - 14, p.dia - 1, interval '1 day') d where extract(isodow from d) < 6 order by d desc limit 5)) / 5.0, 1)
  union all select 33, '2 historico|ALERTA edição mudou o preço congelado sem trocar o produto|' || count(*) from hi
    where dados_novos is not null and dados_anteriores ->> 'produto_id' is not distinct from dados_novos ->> 'produto_id'
      and dados_anteriores ->> 'valor_unitario_produto_vigente' is distinct from dados_novos ->> 'valor_unitario_produto_vigente'
  union all select 34, '2 historico|ALERTA edição apagou o preço congelado (tinha e ficou nulo)|' || count(*) from hi
    where dados_novos is not null and dados_anteriores ->> 'valor_unitario_produto_vigente' is not null and dados_novos ->> 'valor_unitario_produto_vigente' is null
  union all select 35, '2 historico|ALERTA histórico sem autor|' || count(*) from hi where alterado_por is null
  union all select 36, '2 historico|exclusões sem motivo|' || count(*) from hi where dados_novos is null and coalesce(trim(motivo), '') = ''
  union all select 37, '2 historico|regularizações históricas no dia (por ação)|' || coalesce((select string_agg(acao || '=' || n, ', ' order by acao) from (
      select r.acao, count(*) n from apontamento_regularizacao_historica r, j where r.em >= j.ini and r.em < j.fim group by 1) s), '0')

  -- 3. ocorrências e ausências
  union all select 40, '3 ocorrencias|abertas no dia|' || count(*) from ocorrencias_maquina o, j where o.aberta_em >= j.ini and o.aberta_em < j.fim
  union all select 41, '3 ocorrencias|encerradas no dia|' || count(*) from ocorrencias_maquina o, j where o.encerrada_em >= j.ini and o.encerrada_em < j.fim
  union all select 42, '3 ocorrencias|em aberto agora|' || count(*) from ocorrencias_maquina where encerrada_em is null
  union all select 43, '3 ocorrencias|alteradas no dia (atualizado_em)|' || count(*) from ocorrencias_maquina o, j where o.atualizado_em >= j.ini and o.atualizado_em < j.fim
  union all select 44, '3 ocorrencias|ausências registradas no dia|' || count(*) from ausencias_funcionarios a, j where a.criado_em >= j.ini and a.criado_em < j.fim

  -- 4. previsões
  union all select 50, '4 previsoes|semanas com previsão alterada no dia|' || coalesce((select string_agg(to_char(semana_inicio, 'DD/MM'), ' ' order by semana_inicio) from previsoes pv, j
      where coalesce(pv.updated_at, pv.created_at) >= j.ini and coalesce(pv.updated_at, pv.created_at) < j.fim), '-')
  union all select 51, '4 previsoes|itens gravados no dia (registrado_em/adicional)|' || count(*) from previsao_itens i, j
    where (i.registrado_em >= j.ini and i.registrado_em < j.fim) or (i.adicional_atualizado_em >= j.ini and i.adicional_atualizado_em < j.fim)
  union all select 52, '4 previsoes|ALERTA itens da semana corrente/futuras com preço nulo ou zero|' || count(*) from previsao_itens i join previsoes pv on pv.id = i.previsao_id, p
    where pv.semana_inicio >= date_trunc('week', p.dia)::date and coalesce(i.valor_unitario, 0) = 0
  union all select 53, '4 previsoes|itens da semana corrente/futuras com preço ≠ produto (informativo)|' || count(*) from previsao_itens i join previsoes pv on pv.id = i.previsao_id join produtos pr on pr.id = i.produto_id, p
    where pv.semana_inicio >= date_trunc('week', p.dia)::date and i.valor_unitario is distinct from pr.valor_unitario

  -- 5. produtos
  union all select 60, '5 produtos|ativos|' || count(*) from produtos where ativo
  union all select 61, '5 produtos|alterados no dia (updated_at)|' || count(*) from produtos pr, j where pr.updated_at >= j.ini and pr.updated_at < j.fim
  union all select 62, '5 produtos|criados no dia|' || count(*) from produtos pr, j where pr.created_at >= j.ini and pr.created_at < j.fim
  union all select 63, '5 produtos|ALERTA ativos sem preço (nulo ou zero)|' || count(*) from produtos where ativo and coalesce(valor_unitario, 0) = 0

  -- 6. Escala
  union all select 70, '6 escala|eventos criados no dia por status|' || coalesce((select string_agg(status || '=' || n, ', ' order by status) from (
      select e.status, count(*) n from escala_producao_eventos e, j where e.criado_em >= j.ini and e.criado_em < j.fim group by 1) s), '0')
  union all select 71, '6 escala|eventos pendentes/processando agora|' || count(*) from escala_producao_eventos where status not in ('processado', 'erro', 'ignorado', 'descartado')
  union all select 72, '6 escala|pendente mais antigo (SP)|' || coalesce(to_char(min(criado_em) at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI'), '-') from escala_producao_eventos where status not in ('processado', 'erro', 'ignorado', 'descartado')
  union all select 73, '6 escala|último evento processado (SP)|' || coalesce(to_char(max(processado_em) at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI'), '-') from escala_producao_eventos where status = 'processado'
  union all select 74, '6 escala|replanejamentos no dia (por resultado)|' || coalesce((select string_agg(coalesce(resultado, '(nulo)') || '=' || n, ', ') from (
      select r.resultado, count(*) n from escala_replanejamentos r, j where r.criado_em >= j.ini and r.criado_em < j.fim group by 1) s), '0')
  union all select 75, '6 escala|fechamentos de período no dia|' || count(*) from escala_fechamentos f, j where f.fechado_em >= j.ini and f.fechado_em < j.fim

  -- 7. erros
  union all select 80, '7 erros|ALERTA eventos da Escala com erro no dia|' || count(*) from escala_producao_eventos e, j where e.status = 'erro' and coalesce(e.processado_em, e.criado_em) >= j.ini and coalesce(e.processado_em, e.criado_em) < j.fim
  union all select 81, '7 erros|mensagens de erro da Escala no dia (até 3, 80 car.)|' || coalesce((select string_agg(left(regexp_replace(erro, '\s+', ' ', 'g'), 80), ' || ') from (
      select e.erro from escala_producao_eventos e, j where e.status = 'erro' and coalesce(e.processado_em, e.criado_em) >= j.ini and coalesce(e.processado_em, e.criado_em) < j.fim order by e.criado_em desc limit 3) x), '-')
  union all select 82, '7 erros|ALERTA erros de permissão (42501/AUTZ/permission denied) nos eventos da Escala no dia|' || count(*) from escala_producao_eventos e, j
    where coalesce(e.processado_em, e.criado_em) >= j.ini and coalesce(e.processado_em, e.criado_em) < j.fim and e.erro ~* '(42501|AUTZ_|permission denied|sem permiss)'
  union all select 83, '7 erros|ALERTA replanejamentos com erro no dia|' || count(*) from escala_replanejamentos r, j where r.criado_em >= j.ini and r.criado_em < j.fim and r.erro is not null
  union all select 84, '7 erros|auditoria do dia (por ação)|' || coalesce((select string_agg(acao || '=' || n, ', ') from (
      select a.acao, count(*) n from auditoria a, j where a.quando >= j.ini and a.quando < j.fim group by 1 order by 2 desc limit 8) s), '0')
  union all select 85, '7 erros|lembrete|logs do Postgres (42501/AUTZ_/permission denied) só no painel Supabase > Logs > Postgres'
)
select linha from linhas order by ordem;
