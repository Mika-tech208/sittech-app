#!/bin/bash
# D3 (Fase 10): cria sittech_f10_aud_base = cópia de sittech_isolado (backup de PROD 01/12)
# + migrations da main simulada de 16/12 (origin/main + sec/r2-fase10 + sec/telas-fase10; a V15-4 já está em migrations/) = PROD até 14/12.
# Com R2=1 cria sittech_f10_aud_r2 = a mesma base + R2 (aplicado em 15/12) = PROD esperado na véspera da D3 (16/12).
# Só socket unix local. Uso (WSL): bash criar-base.sh   |   R2=1 bash criar-base.sh
set -e
P=${P:-/mnt/c/dev/sittech-app/.worktrees/d3-pub/supabase}
R2SQL=${R2SQL:-$P/migrations/20261203120200_seguranca_r2_custos_so_financeiro.sql}
if [ "$R2" = 1 ]; then DB=${DB:-sittech_f10_aud_r2}; else DB=${DB:-sittech_f10_aud_base}; fi
Q="psql -X -q -h /tmp -p 55432 -U postgres"
case "$DB" in sittech_f10_aud*) ;; *) echo "nome de banco recusado"; exit 1;; esac
$Q -d postgres -c "drop database if exists $DB with (force)" -c "create database $DB"
pg_dump -h /tmp -p 55432 -U postgres -d sittech_isolado -n public -n auth -n vault -n net -n extensions | $Q -d $DB >/tmp/f10-aud-$DB.log 2>&1 || true
echo "erros na copia: $(grep -c ERROR /tmp/f10-aud-$DB.log)"
for f in migrations/20261202140000_seguranca_etapa1_privilegios migrations/20261202185000_seguranca_etapa2_rpcs_auditoria migrations/20261202185100_seguranca_etapa3_rls_por_modulo migrations/20261203120000_seguranca_v15_1_preco_protegido migrations/20261203120100_seguranca_v15_4_revogacao_coluna_preco migrations/20261204200000_seguranca_wip_modo_service_role; do
  $Q -d $DB -1 -v ON_ERROR_STOP=1 -f $P/$f.sql 2>&1 | grep -v NOTICE || true
done
if [ "$R2" = 1 ]; then $Q -d $DB -1 -v ON_ERROR_STOP=1 -f $R2SQL 2>&1 | grep -v NOTICE || true; echo "R2 aplicada"; fi
echo "pronto: $DB"
