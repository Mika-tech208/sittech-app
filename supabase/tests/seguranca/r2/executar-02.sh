#!/bin/bash
# R2 / 02 — operadores reais × V15-1 + V15-4 + R2. Uso (WSL): bash executar-02.sh
# Cria sittech_isolado_v15d = cópia de sittech_isolado + migrations de origin/main (etapas 1–3 + V15-1 = PROD hoje),
# roda o teste (transação desfeita) e apaga o banco. Arquivos aplicados: os EXATOS do pacote (worktrees abaixo).
set -e
DB=sittech_isolado_v15d; D=$(cd "$(dirname "$0")" && pwd)
P=${P:-/mnt/c/dev/sittech-app/.worktrees/feat-v15/supabase}   # 3c8942f = mesma árvore de origin/main f10e322
R=${R:-/mnt/c/dev/sittech-app/.worktrees/sec-r2/supabase}         # sec/r2-custos-historico
Q="psql -X -q -h /tmp -p 55432 -U postgres"
export PGOPTIONS="-c app.agora_teste=$(TZ=America/Sao_Paulo date +%F)T10:30:00-03:00"   # relógio das ausências fixo em HOJE 10:30 (ver _cenario_operador.sql)
$Q -d postgres -c "drop database if exists $DB with (force)" -c "create database $DB"
pg_dump -h /tmp -p 55432 -U postgres -d sittech_isolado -n public -n auth -n vault -n net -n extensions | $Q -d $DB >/tmp/iso-v15d.log 2>&1 || true
for f in 20261202140000_seguranca_etapa1_privilegios 20261202185000_seguranca_etapa2_rpcs_auditoria 20261202185100_seguranca_etapa3_rls_por_modulo 20261203120000_seguranca_v15_1_preco_protegido; do
  $Q -d $DB -1 -v ON_ERROR_STOP=1 -f $P/migrations/$f.sql 2>&1 | grep -v NOTICE || true
done
cd "$D"; mkdir -p saida; set +e
$Q -d $DB -v ON_ERROR_STOP=1 -P pager=off -P format=unaligned -t \
  -v v15_4=$P/pendentes/20261203120100_seguranca_v15_4_revogacao_coluna_preco.sql -v r2=$R/pendentes/20261203120200_seguranca_r2_custos_so_financeiro.sql \
  -v r2_rev=$R/rollbacks/20261203120200_seguranca_r2_custos_so_financeiro.sql -v v15_4_rev=$P/rollbacks/20261203120100_seguranca_v15_4_revogacao_coluna_preco.sql \
  -f 02_r2_operadores.test.sql > saida/02_r2_operadores.log 2>&1; rc=$?
echo "rc=$rc PASS=$(grep -c 'PASS: ' saida/02_r2_operadores.log)"; grep -E 'FALHOU|ERROR' saida/02_r2_operadores.log | head -5
$Q -d postgres -c "drop database if exists $DB with (force)"
