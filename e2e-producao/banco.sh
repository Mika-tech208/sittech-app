#!/bin/bash
# Recria sittech_e2e_fase7prod = cópia de sittech_e2e_integ_modelo (banco anonimizado) + perfil sintético. Só leitura nas telas da Frente B.
set -e
Q="psql -X -q -h /tmp -p 55432 -U postgres"
D=/mnt/c/dev/sittech-app/.worktrees/fase7-producao/e2e-producao
$Q -d postgres -c "drop database if exists sittech_e2e_fase7prod with (force)"
for i in 1 2 3 4 5 6 7 8 9 10; do $Q -d postgres -c "create database sittech_e2e_fase7prod template sittech_e2e_integ_modelo" && break; sleep 2; done
$Q -d sittech_e2e_fase7prod -v ON_ERROR_STOP=1 -f $D/perfis.sql
$Q -d sittech_e2e_fase7prod -c "notify pgrst, 'reload schema'"
echo ok
