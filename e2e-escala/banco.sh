#!/bin/bash
# Recria sittech_e2e_escala = cópia de sittech_e2e_integ_modelo (+ dados sintéticos, salvo "limpo"). Uso: banco.sh [limpo]
set -e
Q="psql -X -q -h /tmp -p 55432 -U postgres"
D=/mnt/c/dev/sittech-app/.worktrees/feat-escala/e2e-escala
$Q -d postgres -c "drop database if exists sittech_e2e_escala with (force)"
for i in 1 2 3 4 5 6 7 8 9 10; do $Q -d postgres -c "create database sittech_e2e_escala template sittech_e2e_integ_modelo" && break; sleep 2; done
if [ "$1" != "limpo" ]; then $Q -d sittech_e2e_escala -v ON_ERROR_STOP=1 -f $D/dados-sinteticos.sql; fi
$Q -d sittech_e2e_escala -c "notify pgrst, 'reload schema'"
echo ok
