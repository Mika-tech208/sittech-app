# D3 — ENSAIO GERAL local (WSL, Postgres isolado 55432): mesmo roteiro de PROD numa cópia de sittech_f10_aud_r2 (PROD esperado em 16/12).
# Antes: copiar para esta pasta d3-migration.sql e d3-rollback.sql (da sec/d3-publicacao). Nunca aponta para PROD.
set -e
A=$(cd "$(dirname "$0")" && pwd); cd /tmp   # roda de OUTRA pasta: prova que \ir acha os arquivos ao lado do wrapper
Q="psql -X -q -h /tmp -p 55432 -U postgres"
DB=sittech_f10_aud_ensaio
$Q -d postgres -c "drop database if exists $DB with (force)" -c "create database $DB template sittech_f10_aud_r2" >/dev/null
L="psql -X -At -q -h /tmp -p 55432 -U postgres -d $DB"
IMP=/mnt/c/dev/sittech-app/.worktrees/precision-ui-fase0/supabase/tests/seguranca/impressao-seguranca.sql
ESP=/mnt/c/dev/sittech-app/.worktrees/precision-ui-fase0/supabase/tests/seguranca/esperado-prod
d() { diff "$1" "$2" > /dev/null && echo 0 || diff "$1" "$2" | grep -c '^[<>]'; }
$L -f $IMP > $A/imp0.txt; echo "antes x esperado R2: $(d $A/imp0.txt $ESP/apos-v15-1-v15-4-r2.txt) difs em $(wc -l < $A/imp0.txt)"
$L -f $A/retrato-dados.sql > $A/dados0.txt
t0=$(date +%s.%N); $L -1 -v ON_ERROR_STOP=1 -f $A/aplicar-d3.sql 2>&1 | grep -v -e NOTICE -e skipping || true; t1=$(date +%s.%N); echo "aplicar: $(echo "$t1 - $t0" | bc) s"
$L -f $IMP > $A/imp1.txt; echo "depois x esperado R2+D3: $(d $A/imp1.txt $ESP/apos-v15-1-v15-4-r2-d3.txt) difs em $(wc -l < $A/imp1.txt)"
$L -f $A/retrato-dados.sql > $A/dados1.txt; echo "dados antes x depois: $(d $A/dados0.txt $A/dados1.txt) difs ($(wc -l < $A/dados1.txt) tabelas)"
$L -f $A/smoke-depois.sql
$L -c "insert into registro_versoes (tabela, registro_chave, op, linha) values ('apontamento_paradas', '00000000-0000-4000-8000-00000000e5a1', 'I', '{}'::jsonb)" >/dev/null
$L -f $A/retrato-dados.sql > $A/dados2.txt
t0=$(date +%s.%N); $L -1 -v ON_ERROR_STOP=1 -f $A/reverter-d3.sql 2>&1 | grep -v -e NOTICE -e skipping || true; t1=$(date +%s.%N); echo "reverter: $(echo "$t1 - $t0" | bc) s"
$L -f $IMP > $A/imp2.txt; echo "revertido x esperado R2: $(d $A/imp2.txt $ESP/apos-v15-1-v15-4-r2.txt) difs em $(wc -l < $A/imp2.txt)"
$L -f $A/retrato-dados.sql > $A/dados3.txt; echo "dados antes x depois da reversão: $(d $A/dados2.txt $A/dados3.txt) difs"
$L -1 -v ON_ERROR_STOP=1 -f $A/aplicar-d3.sql 2>&1 | grep -v -e NOTICE -e skipping || true
$L -f $IMP > $A/imp3.txt; echo "reaplicado x esperado R2+D3: $(d $A/imp3.txt $ESP/apos-v15-1-v15-4-r2-d3.txt) difs em $(wc -l < $A/imp3.txt)"
$L -f $A/retrato-dados.sql > $A/dados4.txt; echo "dados antes x depois de reaplicar: $(d $A/dados3.txt $A/dados4.txt) difs"
$Q -d postgres -c "drop database $DB with (force)" >/dev/null
