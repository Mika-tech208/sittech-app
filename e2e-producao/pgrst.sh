#!/bin/bash
# PostgREST da Frente B (Fase 7) na porta 54334, banco sittech_e2e_fase7prod. Uso: pgrst.sh [parar]
set -e
H=$HOME/pg-isolado-fase0; DB=sittech_e2e_fase7prod
SEG=$(grep '^E2E_JWT_SECRET=' /mnt/c/dev/sittech-app/.worktrees/precision-ui-fase0/e2e/.env.e2e.local | cut -d= -f2-)
IP=$(ip -4 addr show eth0 | awk '/inet /{print $2}' | cut -d/ -f1)
PID=$H/postgrest-f7prod.pid
if [ -f $PID ] && kill -0 $(cat $PID) 2>/dev/null; then kill $(cat $PID); sleep 1; fi
if [ "$1" = "parar" ]; then rm -f $H/postgrest-f7prod.conf $PID; echo parado; exit 0; fi
umask 077
cat > $H/postgrest-f7prod.conf <<CONF
db-uri = "postgres://authenticator@/$DB?host=/tmp&port=55432"
db-schemas = "public"
db-anon-role = "anon"
db-pool = 10
jwt-secret = "$SEG"
server-host = "$IP"
server-port = 54334
log-level = "warn"
CONF
nohup setsid $H/bin/postgrest $H/postgrest-f7prod.conf > $H/postgrest-f7prod.log 2>&1 < /dev/null &
echo $! > $PID
for i in $(seq 1 30); do curl -s -o /dev/null http://$IP:54334/ && break; sleep 0.3; done
curl -s -o /dev/null -w "postgrest $DB http %{http_code} em $IP:54334\n" http://$IP:54334/
echo "IP=$IP"
