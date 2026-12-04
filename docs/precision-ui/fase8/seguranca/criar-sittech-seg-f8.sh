#!/bin/bash
# Frente G (Fase 8): cria sittech_seg_f8 = cópia de sittech_isolado (backup de PROD 01/12) + migrations de origin/main f10e322
# (etapas 1–3 + V15-1 = estado de PROD em 04/12). Só socket unix local. Uso (WSL): bash criar-sittech-seg-f8.sh
set -e
DB=sittech_seg_f8
P=${P:-/mnt/c/dev/sittech-app/.worktrees/feat-v15/supabase}   # 3c8942f = mesma árvore de origin/main f10e322 em supabase/
Q="psql -X -q -h /tmp -p 55432 -U postgres"
$Q -d postgres -c "drop database if exists $DB with (force)" -c "create database $DB"
pg_dump -h /tmp -p 55432 -U postgres -d sittech_isolado -n public -n auth -n vault -n net -n extensions | $Q -d $DB >/tmp/seg-f8.log 2>&1 || true
echo "erros na copia: $(grep -c ERROR /tmp/seg-f8.log)"
for f in 20261202140000_seguranca_etapa1_privilegios 20261202185000_seguranca_etapa2_rpcs_auditoria 20261202185100_seguranca_etapa3_rls_por_modulo 20261203120000_seguranca_v15_1_preco_protegido; do
  $Q -d $DB -1 -v ON_ERROR_STOP=1 -f $P/migrations/$f.sql 2>&1 | grep -v NOTICE || true
done
echo pronto
