#!/bin/bash
# PostgREST da Frente B (Fase 7) na porta 54333, banco sittech_e2e_f8c. Uso: pgrst.sh [parar]
set -e
H=$HOME/pg-isolado-fase0; DB=sittech_e2e_f8c
SEG=$(grep '^E2E_JWT_SECRET=' /mnt/c/dev/sittech-app/.worktrees/precision-ui-fase0/e2e/.env.e2e.local | cut -d= -f2-)
IP=$(ip -4 addr show eth0 | awk '/inet /{print $2}' | cut -d/ -f1)
PID=$H/postgrest-f8c.pid
if [ -f $PID ] && kill -0 $(cat $PID) 2>/dev/null; then kill $(cat $PID); sleep 1; fi
if [ "$1" = "parar" ]; then rm -f $H/postgrest-f8c.conf $PID; echo parado; exit 0; fi
umask 077
cat > $H/postgrest-f8c.conf <<CONF
db-uri = "postgres://authenticator@/$DB?host=/tmp&port=55432"
db-schemas = "public"
db-anon-role = "anon"
db-pool = 10
jwt-secret = "$SEG"
server-host = "$IP"
server-port = 54333
log-level = "warn"
CONF
nohup setsid $H/bin/postgrest $H/postgrest-f8c.conf > $H/postgrest-f8c.log 2>&1 < /dev/null &
echo $! > $PID
for i in $(seq 1 30); do curl -s -o /dev/null http://$IP:54333/ && break; sleep 0.3; done
curl -s -o /dev/null -w "postgrest $DB http %{http_code} em $IP:54333\n" http://$IP:54333/
echo "IP=$IP"
