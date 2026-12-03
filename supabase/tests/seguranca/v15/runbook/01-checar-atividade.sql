-- RUNBOOK V15 — passo 1: a operação está encerrada? (SOMENTE LEITURA; rodar com prod-leitura.ps1 -Arquivo)
-- Critério para seguir: 0 gravações nos últimos 30 min, 0 eventos da Escala pendentes/em processamento, nenhuma sessão de app ativa.
select 'agora (SP)|' || to_char(now() at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI')
union all select 'ultimo lancamento|' || coalesce(to_char(max(criado_em) at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI'), '-') from apontamentos_producao
union all select 'apontamentos criados/alterados 30 min|' || count(*) from apontamentos_producao where greatest(criado_em, coalesce(atualizado_em, criado_em)) > now() - interval '30 minutes'
union all select 'historico de apontamento 30 min|' || count(*) from apontamento_producao_historico where alterado_em > now() - interval '30 minutes'
union all select 'ocorrencias 30 min|' || count(*) from ocorrencias_maquina where greatest(criado_em, coalesce(atualizado_em, criado_em)) > now() - interval '30 minutes'
union all select 'ausencias 30 min|' || count(*) from ausencias_funcionarios where greatest(criado_em, coalesce(atualizado_em, criado_em)) > now() - interval '30 minutes'
union all select 'previsoes 30 min|' || count(*) from previsoes where coalesce(updated_at, created_at) > now() - interval '30 minutes'
union all select 'escala eventos pendentes/processando|' || count(*) from escala_producao_eventos where status not in ('processado', 'erro', 'ignorado', 'descartado')
union all select 'sessoes ativas (fora esta)|' || count(*) from pg_stat_activity where datname = current_database() and state = 'active' and pid <> pg_backend_pid() and usename not in ('supabase_admin');
