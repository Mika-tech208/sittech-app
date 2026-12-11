#!/bin/bash
# D6: cria cópias embaralhadas a partir de sittech_f10_desemp_base (que por sua vez é cópia de sittech_isolado).
set -e
D=$(dirname "$0")
for s in "$@"; do
  db=sittech_f10_desemp_s$s
  dropdb --if-exists -h /tmp -p 55432 -U postgres $db
  createdb -h /tmp -p 55432 -U postgres -T sittech_f10_desemp_base $db
  psql -h /tmp -p 55432 -U postgres -d $db -v ON_ERROR_STOP=1 -q -v semente=0.$s -f "$D/embaralhar.sql"
  echo "ok $db"
done
