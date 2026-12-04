#!/bin/bash
# Fase 6 (Apontamento) — ambiente SÓ do Postgres isolado do WSL (/tmp:55432). Portas desta fase: PostgREST 54332 (gateway 54322, Next 3103).
#   bash ambiente.sh banco <22|30|50|0> -> recria sittech_e2e_apont = cópia de sittech_e2e_integ_modelo + dados-sinteticos.sql (n máquinas; 0 = cópia pura, p/ a suíte antiga)
#   bash ambiente.sh postgrest          -> sobe o PostgREST 54332 sobre sittech_e2e_apont (não derruba o de outros agentes)
#   bash ambiente.sh parar              -> derruba só o PostgREST desta fase
set -e
Q="psql -X -q -h /tmp -p 55432 -U postgres"
AQUI=$(cd "$(dirname "$0")" && pwd)
H=$HOME/pg-isolado-fase0
case "$1" in
  banco)
    N=${2:-22}
    $Q -d postgres -c "select pg_terminate_backend(pid) from pg_stat_activity where datname='sittech_e2e_apont' and pid<>pg_backend_pid()" >/dev/null
    $Q -d postgres -c "drop database if exists sittech_e2e_apont with (force)" -c "create database sittech_e2e_apont template sittech_e2e_integ_modelo"
    if [ "$N" != "0" ]; then $Q -d sittech_e2e_apont -v ON_ERROR_STOP=1 -v n=$N -f "$AQUI/dados-sinteticos.sql"; else $Q -d sittech_e2e_apont -c "notify pgrst, 'reload schema'"; fi
    ;;
  postgrest)
    SEG=$(grep '^E2E_JWT_SECRET=' /mnt/c/dev/sittech-app/.worktrees/precision-ui-fase0/e2e/.env.e2e.local | cut -d= -f2-)
    IP=$(ip -4 addr show eth0 | awk '/inet /{print $2}' | cut -d/ -f1)
    umask 077
    cat > $H/postgrest-apont.conf <<CONF
db-uri = "postgres://authenticator@/sittech_e2e_apont?host=/tmp&port=55432"
db-schemas = "public"
db-anon-role = "anon"
db-pool = 10
jwt-secret = "$SEG"
server-host = "$IP"
server-port = 54332
log-level = "warn"
CONF
    if [ -f $H/postgrest-apont.pid ] && kill -0 $(cat $H/postgrest-apont.pid) 2>/dev/null; then kill $(cat $H/postgrest-apont.pid); sleep 1; fi
    nohup $H/bin/postgrest $H/postgrest-apont.conf > $H/postgrest-apont.log 2>&1 &
    echo $! > $H/postgrest-apont.pid
    for i in $(seq 1 30); do curl -s -o /dev/null http://$IP:54332/ && break; sleep 0.3; done
    curl -s -o /dev/null -w "postgrest apont http %{http_code} em $IP:54332\n" http://$IP:54332/
    ;;
  parar)
    if [ -f $H/postgrest-apont.pid ]; then kill $(cat $H/postgrest-apont.pid) 2>/dev/null || true; rm -f $H/postgrest-apont.pid; fi
    rm -f $H/postgrest-apont.conf; echo parado
    ;;
  *) echo "uso: ambiente.sh banco <n> | postgrest | parar"; exit 2;;
esac
