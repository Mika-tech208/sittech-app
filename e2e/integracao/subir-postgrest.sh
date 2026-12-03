#!/bin/bash
# Sobe o PostgREST da integração (porta 54333, IP do WSL) sobre sittech_e2e_integ. NÃO derruba os PostgREST de outros agentes.
set -e
H=$HOME/pg-isolado-fase0
SEG=$(grep '^E2E_JWT_SECRET=' /mnt/c/dev/sittech-app/.worktrees/precision-ui-fase0/e2e/.env.e2e.local | cut -d= -f2-)
IP=$(ip -4 addr show eth0 | awk '/inet /{print $2}' | cut -d/ -f1)
umask 077
cat > $H/postgrest-integ.conf <<CONF
db-uri = "postgres://authenticator@/sittech_e2e_integ?host=/tmp&port=55432"
db-schemas = "public"
db-anon-role = "anon"
db-pool = 10
jwt-secret = "$SEG"
server-host = "$IP"
server-port = 54333
log-level = "warn"
CONF
if [ -f $H/postgrest-integ.pid ] && kill -0 $(cat $H/postgrest-integ.pid) 2>/dev/null; then kill $(cat $H/postgrest-integ.pid); sleep 1; fi
nohup $H/bin/postgrest $H/postgrest-integ.conf > $H/postgrest-integ.log 2>&1 &
echo $! > $H/postgrest-integ.pid
for i in $(seq 1 30); do curl -s -o /dev/null http://$IP:54333/ && break; sleep 0.3; done
curl -s -o /dev/null -w "postgrest integ http %{http_code} em $IP:54333\n" http://$IP:54333/
