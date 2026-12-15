#!/bin/bash
# R2 / 03 — R2 sobre a base atual de PROD (V15-1 + V15-4). Uso (WSL): bash executar-03.sh
# Cria sittech_isolado_f9secr2op = cópia de sittech_isolado + migrations de origin/main (etapas 1–3 + V15-1) + V15-4 (pendentes),
# roda o teste (transação desfeita) e apaga o banco. Arquivos: os EXATOS de origin/main f10e322 e de sec/r2-custos-historico.
set -e
DB=sittech_isolado_f9secr2op; D=$(cd "$(dirname "$0")" && pwd)
P=${P:-/mnt/c/dev/sittech-app/.worktrees/sec-wip-grant/supabase}   # worktree em f10e322 (= origin/main)
R=${R:-/mnt/c/dev/sittech-app/.worktrees/sec-r2/supabase}           # sec/r2-custos-historico
Q="psql -X -q -h /tmp -p 55432 -U postgres"
export PGOPTIONS="-c app.agora_teste=$(TZ=America/Sao_Paulo date +%F)T10:30:00-03:00"   # relógio das ausências fixo em HOJE 10:30 (ver _cenario_operador.sql)
$Q -d postgres -c "drop database if exists $DB with (force)" -c "create database $DB"
pg_dump -h /tmp -p 55432 -U postgres -d sittech_isolado -n public -n auth -n vault -n net -n extensions | $Q -d $DB >/tmp/f9sec-r2op.log 2>&1 || true
for f in migrations/20261202140000_seguranca_etapa1_privilegios migrations/20261202185000_seguranca_etapa2_rpcs_auditoria migrations/20261202185100_seguranca_etapa3_rls_por_modulo migrations/20261203120000_seguranca_v15_1_preco_protegido pendentes/20261203120100_seguranca_v15_4_revogacao_coluna_preco; do
  $Q -d $DB -1 -v ON_ERROR_STOP=1 -f $P/$f.sql 2>&1 | grep -v NOTICE || true
done
cd "$D"; mkdir -p saida; set +e
$Q -d $DB -v ON_ERROR_STOP=1 -P pager=off -P format=unaligned -t \
  -v r2=$R/pendentes/20261203120200_seguranca_r2_custos_so_financeiro.sql -v r2_rev=$R/rollbacks/20261203120200_seguranca_r2_custos_so_financeiro.sql \
  -f 03_r2_sobre_v15_4.test.sql > saida/03_r2_sobre_v15_4.log 2>&1; rc=$?
echo "rc=$rc PASS=$(grep -c 'PASS: ' saida/03_r2_sobre_v15_4.log) FALHOU=$(grep -c 'FALHOU' saida/03_r2_sobre_v15_4.log)"; grep -E 'FALHOU|ERROR' saida/03_r2_sobre_v15_4.log | head -5
$Q -d postgres -c "drop database if exists $DB with (force)"
