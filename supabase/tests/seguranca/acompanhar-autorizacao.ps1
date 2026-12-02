# Acompanhamento das políticas de segurança (etapas 1-3, aplicadas em 02/12/2026). SOMENTE LEITURA (usa prod-leitura.ps1).
# Compara a atividade de HOJE com a média dos 5 dias úteis anteriores. Queda forte num fluxo = possível bloqueio por permissão.
# Uso: powershell -File C:\dev\ferramentas\acompanhar-autorizacao.ps1
$sql = @"
with dias as (select d::date dia from generate_series(current_date - 14, current_date, interval '1 day') d where extract(isodow from d) < 6),
hoje as (select current_date dia),
base as (select dia from dias where dia < current_date order by dia desc limit 5),
m(fluxo, tabela_data) as (values ('apontamentos lançados','ap'),('apontamentos editados/excluídos (histórico)','hist'),('ocorrências abertas','oc'),('ausências registradas','aus'),('auditoria (logins etc.)','aud'))
select 'fluxo|hoje|media_5_dias_uteis' union all
select 'apontamentos lançados|'||(select count(*) from apontamentos_producao where criado_em::date=current_date)||'|'||round((select count(*) from apontamentos_producao where criado_em::date in (select dia from base))/5.0,1)
union all select 'edições/exclusões de apontamento|'||(select count(*) from apontamento_producao_historico where alterado_em::date=current_date)||'|'||round((select count(*) from apontamento_producao_historico where alterado_em::date in (select dia from base))/5.0,1)
union all select 'ocorrências abertas|'||(select count(*) from ocorrencias_maquina where criado_em::date=current_date)||'|'||round((select count(*) from ocorrencias_maquina where criado_em::date in (select dia from base))/5.0,1)
union all select 'ausências registradas|'||(select count(*) from ausencias_funcionarios where criado_em::date=current_date)||'|'||round((select count(*) from ausencias_funcionarios where criado_em::date in (select dia from base))/5.0,1)
union all select 'eventos da escala com erro (hoje)|'||(select count(*) from escala_producao_eventos where status='erro' and criado_em::date=current_date)||'|-'
union all select 'último lançamento|'||coalesce(to_char(max(criado_em) at time zone 'America/Sao_Paulo','DD/MM HH24:MI'),'-')||'|-' from apontamentos_producao;
"@
& "$PSScriptRoot\prod-leitura.ps1" -Sql $sql -SoValores
