#!/bin/bash
# PostgREST do banco sittech_e2e_escala na porta 54333 (IP do WSL). "parar" encerra.
set -e
H=$HOME/pg-isolado-fase0
P=${ESC_PGRST_PORTA:-54333}  # refino (Fase 7): porta por variável; padrão 54333
SEG=$(grep '^E2E_JWT_SECRET=' /mnt/c/dev/sittech-app/.worktrees/precision-ui-fase0/e2e/.env.e2e.local | cut -d= -f2-)
IP=$(ip -4 addr show eth0 | awk '/inet /{print $2}' | cut -d/ -f1)
if [ "$1" = "parar" ]; then [ -f $H/postgrest-escala.pid ] && kill $(cat $H/postgrest-escala.pid) 2>/dev/null; rm -f $H/postgrest-escala.conf; echo parado; exit 0; fi
umask 077
cat > $H/postgrest-escala.conf <<CONF
db-uri = "postgres://authenticator@/sittech_e2e_escala?host=/tmp&port=55432"
db-schemas = "public"
db-anon-role = "anon"
db-pool = 10
jwt-secret = "$SEG"
server-host = "$IP"
server-port = $P
log-level = "warn"
CONF
if [ -f $H/postgrest-escala.pid ] && kill -0 $(cat $H/postgrest-escala.pid) 2>/dev/null; then kill $(cat $H/postgrest-escala.pid); sleep 1; fi
nohup setsid $H/bin/postgrest $H/postgrest-escala.conf > $H/postgrest-escala.log 2>&1 < /dev/null &
echo $! > $H/postgrest-escala.pid
for i in $(seq 1 30); do curl -s -o /dev/null http://$IP:$P/ && break; sleep 0.3; done
curl -s -o /dev/null -w "postgrest escala http %{http_code} em $IP:$P\n" http://$IP:$P/
