#!/bin/bash
# D3 (Fase 10) — roda 01_d3_auditoria.test.sql numa cópia descartável de cada banco base:
#   sittech_f10_aud_base (PROD = main f10e322 + V15-4) e sittech_f10_aud_r2 (+ R2), e 03_ordem_r2.test.sql.
# Uso (WSL): bash executar.sh   (crie as bases antes com criar-base.sh e R2=1 criar-base.sh)
set -e
D=$(cd "$(dirname "$0")" && pwd); S=$D/../../..
MIG=$S/migrations/20261211100000_seguranca_d3_auditoria_apontamentos.sql
REV=$S/rollbacks/20261211100000_seguranca_d3_auditoria_apontamentos.sql
R2SQL=${R2SQL:-$S/migrations/20261203120200_seguranca_r2_custos_so_financeiro.sql}
R2REV=${R2REV:-$S/rollbacks/20261203120200_seguranca_r2_custos_so_financeiro.sql}
Q="psql -X -q -h /tmp -p 55432 -U postgres"
export PGOPTIONS="-c app.agora_teste=$(TZ=America/Sao_Paulo date +%F)T10:30:00-03:00"   # relógio das ausências (A3/A4) fixo em HOJE 10:30, via public._agora(); ver r2/_cenario_operador.sql
cd "$D"; mkdir -p saida; set +e
for BASE in ${BASES:-sittech_f10_aud_base sittech_f10_aud_r2}; do
  DB=${BASE}_t
  $Q -d postgres -c "drop database if exists $DB with (force)" -c "create database $DB template $BASE" >/dev/null
  $Q -d $DB -v ON_ERROR_STOP=1 -P pager=off -P format=unaligned -t -v migracao=$MIG -v reverter=$REV -f 01_d3_auditoria.test.sql > saida/01_$BASE.log 2>&1; rc=$?
  echo "$BASE rc=$rc PASS=$(grep -c 'PASS: ' saida/01_$BASE.log)"; grep -E 'FALHOU|ERROR' saida/01_$BASE.log | head -5
  $Q -d postgres -c "drop database if exists $DB with (force)" >/dev/null
done
DB=sittech_f10_aud_base_o
$Q -d postgres -c "drop database if exists $DB with (force)" -c "create database $DB template sittech_f10_aud_base" >/dev/null
$Q -d $DB -v ON_ERROR_STOP=1 -P pager=off -P format=unaligned -t -v migracao=$MIG -v reverter=$REV -v r2=$R2SQL -v r2rev=$R2REV -f 03_ordem_r2.test.sql > saida/03_ordem_r2.log 2>&1; rc=$?
echo "03_ordem_r2 rc=$rc PASS=$(grep -c 'PASS: ' saida/03_ordem_r2.log)"; grep -E 'FALHOU|ERROR' saida/03_ordem_r2.log | head -5
$Q -d postgres -c "drop database if exists $DB with (force)" >/dev/null
# 04: ciclo aplicar → gravar → reverter → gravar → reaplicar → gravar, com dados preservados (nas duas bases)
for BASE in ${BASES:-sittech_f10_aud_r2 sittech_f10_aud_base}; do
  DB=${BASE}_c
  $Q -d postgres -c "drop database if exists $DB with (force)" -c "create database $DB template $BASE" >/dev/null
  $Q -d $DB -v ON_ERROR_STOP=1 -P pager=off -P format=unaligned -t -v migracao=$MIG -v reverter=$REV -f 04_ciclo_reversao.test.sql > saida/04_ciclo_$BASE.log 2>&1; rc=$?
  echo "04_ciclo $BASE rc=$rc PASS=$(grep -c 'PASS: ' saida/04_ciclo_$BASE.log)"; grep -E 'FALHOU|ERROR' saida/04_ciclo_$BASE.log | head -5
  $Q -d postgres -c "drop database if exists $DB with (force)" >/dev/null
done
