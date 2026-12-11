#!/bin/bash
# D6: cria as cópias próprias a partir de sittech_isolado (NUNCA altera a original).
set -e
P="psql -h /tmp -p 55432 -U postgres"
for db in sittech_f10_desemp_base; do
  $P -Atc "select 1 from pg_database where datname='$db'" | grep -q 1 && dropdb -h /tmp -p 55432 -U postgres $db
  createdb -h /tmp -p 55432 -U postgres -T sittech_isolado $db
done
$P -d sittech_f10_desemp_base -q -f "$(dirname "$0")/grants-locais.sql"
$P -d sittech_f10_desemp_base -Atc "select rolname from pg_roles where rolname in ('authenticator','anon','authenticated','service_role') order by 1"
