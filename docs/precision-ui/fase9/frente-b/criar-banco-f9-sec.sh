#!/bin/bash
# Fase 9 / Frente B — monta o banco LOCAL sittech_f9_sec_<sufixo> (WSL, só socket /tmp:55432). Nunca toca PROD.
# Base = cópia ANONIMIZADA sittech_e2e_integ_modelo (impressão = esperado-prod/apos-v15-1.txt, conferido)
#        + V15-4 (supabase/pendentes de origin/main f10e322) = estado de PROD desde 04/12 19:36.
# Extras opcionais (arquivos SQL, em ordem) depois da base: ex. R2, grant WIP.
# Uso: bash criar-banco-f9-sec.sh <sufixo> [arquivo.sql ...]
set -e
SUF=${1:?sufixo}; shift
DB=sittech_f9_sec_$SUF
case "$DB" in sittech_f9_sec_*) ;; *) echo "TRAVA: nome"; exit 1;; esac
BASE=/mnt/c/dev/sittech-app/.worktrees/sec-wip-grant/supabase   # f10e322 (= origin/main)
D=$(cd "$(dirname "$0")" && pwd)
Q="psql -X -q -h /tmp -p 55432 -U postgres"
$Q -d postgres -c "drop database if exists $DB with (force)" -c "create database $DB template sittech_e2e_integ_modelo"
$Q -d $DB -1 -v ON_ERROR_STOP=1 -f $BASE/pendentes/20261203120100_seguranca_v15_4_revogacao_coluna_preco.sql 2>&1 | grep -v NOTICE || true
$Q -d $DB -1 -v ON_ERROR_STOP=1 -f "$D/perfis-f9-sec.sql"
for f in "$@"; do $Q -d $DB -1 -v ON_ERROR_STOP=1 -f "$f" 2>&1 | grep -v NOTICE || true; done
$Q -d $DB -c "notify pgrst, 'reload schema'" >/dev/null
echo "ok $DB"
