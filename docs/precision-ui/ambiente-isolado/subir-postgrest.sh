#!/bin/bash
# Sobe o PostgREST local (127.0.0.1:54331) sobre sittech_e2e. Config com segredo LOCAL copiada para o home do WSL (0600).
set -e
H=$HOME/pg-isolado-fase0; install -m 600 "$1" $H/postgrest.conf
pkill -f "$H/bin/postgrest" 2>/dev/null || true
nohup $H/bin/postgrest $H/postgrest.conf > $H/postgrest.log 2>&1 &
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:54331/ && break; sleep 0.3; done
curl -s -o /dev/null -w "postgrest http %{http_code}\n" http://127.0.0.1:54331/
