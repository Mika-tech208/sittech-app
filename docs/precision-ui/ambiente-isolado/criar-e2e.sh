#!/bin/bash
# Cria sittech_e2e = c√≥pia ANONIMIZADA de sittech_isolado + role authenticator para o PostgREST local. S√≥ socket unix.
set -e
Q="psql -X -q -h /tmp -p 55432 -U postgres"
$Q -d postgres -c "select pg_terminate_backend(pid) from pg_stat_activity where datname='sittech_e2e' and pid<>pg_backend_pid()" >/dev/null
$Q -d postgres -c "drop database if exists sittech_e2e with (force)" -c "create database sittech_e2e"
# cÛpia por dump (n„o exige exclusividade sobre sittech_isolado, que outros testes podem estar usando)
pg_dump -h /tmp -p 55432 -U postgres -d sittech_isolado -n public -n auth -n vault -n net -n extensions | $Q -d sittech_e2e >/tmp/e2e-copia.log 2>&1 || true
echo "erros na copia: $(grep -c ERROR /tmp/e2e-copia.log)"
$Q -d sittech_e2e -v ON_ERROR_STOP=1 -f /mnt/c/dev/pg-isolado-fase0/e2e/anonimizar.sql
$Q -d sittech_e2e -v ON_ERROR_STOP=1 -f /mnt/c/dev/pg-isolado-fase0/e2e/auth-compat.sql
$Q -d postgres -c "do \$\$ begin if not exists (select 1 from pg_roles where rolname='authenticator') then create role authenticator login noinherit; end if; end \$\$" -c "grant anon, authenticated, service_role to authenticator"
$Q -d sittech_e2e -v ON_ERROR_STOP=1 -f /mnt/c/dev/sittech-app/.worktrees/precision-ui-fase0/e2e/ambiente/perfis-sinteticos.sql
$Q -d sittech_e2e -c "notify pgrst, 'reload schema'"
sleep 2
echo ok
