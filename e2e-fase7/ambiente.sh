#!/bin/bash
# Fase 7 (Frentes D/E) — ambiente SÓ do Postgres isolado do WSL (/tmp:55432). Portas: PostgREST 54332, gateway 54322, Next 3103.
#   bash ambiente.sh banco <db> [semente.sql]  -> recria <db> (sufixo _fase7cad|_fase7op) = cópia de sittech_e2e_integ_modelo (+ semente opcional)
#   bash ambiente.sh postgrest <db>             -> sobe o PostgREST 54332 sobre <db>
#   bash ambiente.sh parar                      -> derruba só o PostgREST desta fase
set -e
Q="psql -X -q -h /tmp -p 55432 -U postgres"
H=$HOME/pg-isolado-fase0
DB="$2"
case "$DB" in *_fase7cad|*_fase7op|"") ;; *) echo "TRAVA: banco precisa terminar em _fase7cad ou _fase7op"; exit 3;; esac
case "$1" in
  banco)
    $Q -d postgres -c "select pg_terminate_backend(pid) from pg_stat_activity where datname='$DB' and pid<>pg_backend_pid()" >/dev/null
    $Q -d postgres -c "drop database if exists $DB with (force)" -c "create database $DB template sittech_e2e_integ_modelo"
    if [ -n "$3" ]; then $Q -d $DB -v ON_ERROR_STOP=1 -f "$3"; fi
    $Q -d $DB -c "notify pgrst, 'reload schema'"
    ;;
  postgrest)
    SEG=$(grep '^E2E_JWT_SECRET=' /mnt/c/dev/sittech-app/.worktrees/precision-ui-fase0/e2e/.env.e2e.local | cut -d= -f2-)
    IP=$(ip -4 addr show eth0 | awk '/inet /{print $2}' | cut -d/ -f1)
    umask 077
    cat > $H/postgrest-f7de.conf <<CONF
db-uri = "postgres://authenticator@/$DB?host=/tmp&port=55432"
db-schemas = "public"
db-anon-role = "anon"
db-pool = 10
jwt-secret = "$SEG"
server-host = "$IP"
server-port = 54332
log-level = "warn"
CONF
    if [ -f $H/postgrest-f7de.pid ] && kill -0 $(cat $H/postgrest-f7de.pid) 2>/dev/null; then kill $(cat $H/postgrest-f7de.pid); sleep 1; fi
    nohup $H/bin/postgrest $H/postgrest-f7de.conf > $H/postgrest-f7de.log 2>&1 &
    echo $! > $H/postgrest-f7de.pid
    for i in $(seq 1 30); do curl -s -o /dev/null http://$IP:54332/ && break; sleep 0.3; done
    curl -s -o /dev/null -w "postgrest f7de http %{http_code} em $IP:54332 ($DB)\n" http://$IP:54332/
    ;;
  parar)
    if [ -f $H/postgrest-f7de.pid ]; then kill $(cat $H/postgrest-f7de.pid) 2>/dev/null || true; rm -f $H/postgrest-f7de.pid; fi
    rm -f $H/postgrest-f7de.conf; echo parado
    ;;
  *) echo "uso: ambiente.sh banco <db> [semente] | postgrest <db> | parar"; exit 2;;
esac
