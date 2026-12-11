#!/bin/bash
# D6: (re)sobe o PostgREST local na porta 54332 apontando para o banco $1. Segredo LOCAL lido de $2 (fora do repositório).
set -e
H=$HOME/pg-isolado-fase0; DB=$1; SEG=$(cat "$2")
CONF=$H/postgrest-d6.conf
umask 077
cat > $CONF <<C
db-uri = "postgres://authenticator@/$DB?host=/tmp&port=55432"
db-schemas = "public"
db-anon-role = "anon"
db-pool = 5
jwt-secret = "$SEG"
server-host = "127.0.0.1"
server-port = 54332
log-level = "warn"
C
[ -f $H/postgrest-d6.pid ] && kill $(cat $H/postgrest-d6.pid) 2>/dev/null || true
sleep 0.5
nohup $H/bin/postgrest $CONF > $H/postgrest-d6.log 2>&1 &
echo $! > $H/postgrest-d6.pid
for i in $(seq 1 40); do curl -s -o /dev/null http://127.0.0.1:54332/ && break; sleep 0.25; done
curl -s -o /dev/null -w "postgrest $DB http %{http_code}\n" http://127.0.0.1:54332/
