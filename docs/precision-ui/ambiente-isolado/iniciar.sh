#!/bin/bash
# Sobe um Postgres 16 ISOLADO (só 127.0.0.1:55432, socket /tmp) para testes da Fase 0. Nunca conecta a PROD.
set -e
P=/usr/lib/postgresql/16/bin
D=$HOME/pg-isolado-fase0
if [ ! -d "$D/data" ]; then
  mkdir -p "$D"
  $P/initdb -D "$D/data" -U postgres -A trust -E UTF8 --locale=C.UTF-8 >/dev/null
fi
$P/pg_ctl -D "$D/data" -o "-p 55432 -c listen_addresses=127.0.0.1 -k /tmp" -l "$D/pg.log" status >/dev/null 2>&1 || \
  $P/pg_ctl -D "$D/data" -o "-p 55432 -c listen_addresses=127.0.0.1 -k /tmp" -l "$D/pg.log" -w start >/dev/null
psql -h /tmp -p 55432 -U postgres -Atc "select version()"
