#!/bin/bash
# Sobe o Postgres 16 ISOLADO da Fase 0/1. SEM TCP (listen_addresses=''): só o socket unix /tmp/.s.PGSQL.55432,
# acessível apenas dentro do WSL. Contém cópia de dados de PROD: confidencial. Nunca conecta a PROD.
set -e
P=/usr/lib/postgresql/16/bin
D=$HOME/pg-isolado-fase0
if [ ! -d "$D/data" ]; then
  mkdir -p "$D"; chmod 700 "$D"
  $P/initdb -D "$D/data" -U postgres -A trust -E UTF8 --locale=C.UTF-8 >/dev/null
fi
chmod 700 "$D" "$D/data"
OPTS="-p 55432 -c listen_addresses= -k /tmp -c unix_socket_permissions=0700"
$P/pg_ctl -D "$D/data" status >/dev/null 2>&1 || $P/pg_ctl -D "$D/data" -o "$OPTS" -l "$D/pg.log" -w start >/dev/null
psql -h /tmp -p 55432 -U postgres -Atc "select version()"
