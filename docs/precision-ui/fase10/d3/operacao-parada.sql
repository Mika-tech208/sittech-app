-- D3 — a fábrica está parada? (SOMENTE LEITURA) Rodar imediatamente antes de aplicar. Todos os "ultimos_30min" devem ser 0.
select 'ULTIMO_LANCAMENTO|' || coalesce(to_char(max(criado_em) at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI'), '-') from public.apontamentos_producao
union all select 'APONT_30MIN|' || count(*) from public.apontamentos_producao where criado_em > now() - interval '30 minutes' or atualizado_em > now() - interval '30 minutes'
union all select 'HIST_30MIN|' || count(*) from public.apontamento_producao_historico where alterado_em > now() - interval '30 minutes'
union all select 'PARADAS_30MIN|' || count(*) from public.apontamento_paradas where criado_em > now() - interval '30 minutes'
union all select 'OCORR_ABERTAS_30MIN|' || count(*) from public.ocorrencias_maquina where criado_em > now() - interval '30 minutes'
union all select 'VERSOES_30MIN|' || count(*) from public.registro_versoes where registrado_em > now() - interval '30 minutes'
union all select 'SESSOES_APP_ATIVAS|' || count(*) from pg_stat_activity where usename = 'authenticator' and state = 'active' and pid <> pg_backend_pid()
union all select 'D3_JA_APLICADA|' || (to_regclass('public.auditoria_apontamentos') is not null)
union all select 'R2_APLICADA|' || (to_regprocedure('public.pode_ver_custo_operacional()') is not null);
