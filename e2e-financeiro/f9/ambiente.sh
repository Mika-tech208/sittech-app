#!/bin/bash
# Fase 9 (Frentes G/H/F2 — refinos) — ambiente SÓ do Postgres isolado do WSL (/tmp:55432). Portas do bloco: PostgREST 54332, gateway 54322, Next 3103.
#   bash ambiente.sh banco <db> [semente.sql ...]  -> recria <db> (prefixo sittech_f9_ui) = cópia de sittech_e2e_integ_modelo (+ sementes)
#   bash ambiente.sh postgrest <db>                -> sobe o PostgREST 54332 sobre <db>
#   bash ambiente.sh parar                         -> derruba só o PostgREST deste bloco
#   bash ambiente.sh apagar                        -> apaga todos os bancos sittech_f9_ui*
set -e
Q="psql -X -q -h /tmp -p 55432 -U postgres"
H=$HOME/pg-isolado-fase0
DB="$2"
case "$1" in banco|postgrest) case "$DB" in sittech_f9_ui*) ;; *) echo "TRAVA: banco precisa começar com sittech_f9_ui"; exit 3;; esac;; esac
case "$1" in
  banco)
    $Q -d postgres -c "drop database if exists $DB with (force)" -c "create database $DB template sittech_e2e_integ_modelo"
    shift 2
    for s in "$@"; do $Q -d $DB -v ON_ERROR_STOP=1 -f "$s"; done
    $Q -d $DB -c "notify pgrst, 'reload schema'"
    echo "banco $DB pronto"
    ;;
  postgrest)
    SEG=$(grep '^E2E_JWT_SECRET=' /mnt/c/dev/sittech-app/.worktrees/precision-ui-fase0/e2e/.env.e2e.local | cut -d= -f2-)
    IP=$(ip -4 addr show eth0 | awk '/inet /{print $2}' | cut -d/ -f1)
    umask 077
    cat > $H/postgrest-f9ui.conf <<CONF
db-uri = "postgres://authenticator@/$DB?host=/tmp&port=55432"
db-schemas = "public"
db-anon-role = "anon"
db-pool = 10
jwt-secret = "$SEG"
server-host = "$IP"
server-port = 54332
log-level = "warn"
CONF
    if [ -f $H/postgrest-f9ui.pid ] && kill -0 $(cat $H/postgrest-f9ui.pid) 2>/dev/null; then kill $(cat $H/postgrest-f9ui.pid); sleep 1; fi
    nohup $H/bin/postgrest $H/postgrest-f9ui.conf > $H/postgrest-f9ui.log 2>&1 &
    echo $! > $H/postgrest-f9ui.pid
    for i in $(seq 1 30); do curl -s -o /dev/null http://$IP:54332/ && break; sleep 0.3; done
    curl -s -o /dev/null -w "postgrest f9ui http %{http_code} em $IP:54332 ($DB)\n" http://$IP:54332/
    echo "$IP" > /mnt/c/dev/sittech-app/.worktrees/f9-refinos/e2e-financeiro/f9/.ip-wsl
    ;;
  parar)
    if [ -f $H/postgrest-f9ui.pid ]; then kill $(cat $H/postgrest-f9ui.pid) 2>/dev/null || true; rm -f $H/postgrest-f9ui.pid; fi
    rm -f $H/postgrest-f9ui.conf; echo parado
    ;;
  apagar)
    for d in $($Q -d postgres -Atc "select datname from pg_database where datname like 'sittech_f9_ui%'"); do $Q -d postgres -c "drop database $d with (force)"; echo "apagado $d"; done
    ;;
  *) echo "uso"; exit 2;;
esac
