#!/bin/bash
# Fase 8 / Frente B: recria sittech_e2e_f8b = cópia de sittech_e2e_integ_modelo (anonimizado) + perfil sintético histprev (mesmo da Fase 7). Só leitura na tela.
set -e
Q="psql -X -q -h /tmp -p 55432 -U postgres"
D=/mnt/c/dev/sittech-app/.worktrees/f8-b/e2e-producao
$Q -d postgres -c "drop database if exists sittech_e2e_f8b with (force)"
for i in 1 2 3 4 5 6 7 8 9 10; do $Q -d postgres -c "create database sittech_e2e_f8b template sittech_e2e_integ_modelo" && break; sleep 2; done
$Q -d sittech_e2e_f8b -v ON_ERROR_STOP=1 -f $D/f8b/perfis.sql
$Q -d sittech_e2e_f8b -c "notify pgrst, 'reload schema'"
echo ok
