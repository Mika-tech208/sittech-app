#!/bin/bash
# CÓPIA (D3, Fase 10) do harness da Fase 6 (feat-apontamento 2de3b3a), com as portas/banco do bloco D3 e a base no estado de PROD.
# Fase 6 (Apontamento) — ambiente SÓ do Postgres isolado do WSL (/tmp:55432). Portas desta fase: PostgREST 54333 (gateway 54323, Next 3101).
#   bash ambiente.sh banco <22|30|50|0> -> recria sittech_f10_aud_e2e = cópia de sittech_e2e_integ_modelo + dados-sinteticos.sql (n máquinas; 0 = cópia pura, p/ a suíte antiga)
#   bash ambiente.sh postgrest          -> sobe o PostgREST 54333 sobre sittech_f10_aud_e2e (não derruba o de outros agentes)
#   bash ambiente.sh parar              -> derruba só o PostgREST desta fase
set -e
Q="psql -X -q -h /tmp -p 55432 -U postgres"
AQUI=$(cd "$(dirname "$0")" && pwd)
H=$HOME/pg-isolado-fase0
case "$1" in
  banco)
    N=${2:-22}
    $Q -d postgres -c "select pg_terminate_backend(pid) from pg_stat_activity where datname='sittech_f10_aud_e2e' and pid<>pg_backend_pid()" >/dev/null
    $Q -d postgres -c "drop database if exists sittech_f10_aud_e2e with (force)" -c "create database sittech_f10_aud_e2e template sittech_e2e_integ_modelo"
    # estado de PROD: + V15-4 (supabase/migrations desde a sec/r2-fase10) (o modelo anonimizado tem só até a V15-1); com .aplicar-d3 presente: + D3
    $Q -d sittech_f10_aud_e2e -1 -v ON_ERROR_STOP=1 -f "$AQUI/../supabase/migrations/20261203120100_seguranca_v15_4_revogacao_coluna_preco.sql" >/dev/null
    # PROD de 16/12: + R2 (aplicado em 15/12); SEM_R2=1 simula o R2 adiado
    if [ "$SEM_R2" != "1" ]; then $Q -d sittech_f10_aud_e2e -1 -v ON_ERROR_STOP=1 -f "$AQUI/../supabase/migrations/20261203120200_seguranca_r2_custos_so_financeiro.sql" >/dev/null; echo "R2 aplicada"; fi
    $Q -d sittech_f10_aud_e2e -1 -v ON_ERROR_STOP=1 -f "$AQUI/../supabase/migrations/20261204200000_seguranca_wip_modo_service_role.sql" >/dev/null; echo "B3 aplicada"
    if [ -f "$AQUI/.aplicar-d3" ]; then $Q -d sittech_f10_aud_e2e -1 -v ON_ERROR_STOP=1 -f "$AQUI/../supabase/migrations/20261211100000_seguranca_d3_auditoria_apontamentos.sql" >/dev/null; echo "D3 aplicada"; fi
    if [ "$N" != "0" ]; then $Q -d sittech_f10_aud_e2e -v ON_ERROR_STOP=1 -v n=$N -f "$AQUI/dados-sinteticos.sql"; else $Q -d sittech_f10_aud_e2e -c "notify pgrst, 'reload schema'"; fi
    ;;
  postgrest)
    SEG=$(grep '^E2E_JWT_SECRET=' /mnt/c/dev/sittech-app/.worktrees/precision-ui-fase0/e2e/.env.e2e.local | cut -d= -f2-)
    IP=$(ip -4 addr show eth0 | awk '/inet /{print $2}' | cut -d/ -f1)
    umask 077
    cat > $H/postgrest-f10aud.conf <<CONF
db-uri = "postgres://authenticator@/sittech_f10_aud_e2e?host=/tmp&port=55432"
db-schemas = "public"
db-anon-role = "anon"
db-pool = 10
jwt-secret = "$SEG"
server-host = "$IP"
server-port = 54333
log-level = "warn"
CONF
    if [ -f $H/postgrest-f10aud.pid ] && kill -0 $(cat $H/postgrest-f10aud.pid) 2>/dev/null; then kill $(cat $H/postgrest-f10aud.pid); sleep 1; fi
    nohup $H/bin/postgrest $H/postgrest-f10aud.conf > $H/postgrest-f10aud.log 2>&1 &
    echo $! > $H/postgrest-f10aud.pid
    for i in $(seq 1 30); do curl -s -o /dev/null http://$IP:54333/ && break; sleep 0.3; done
    curl -s -o /dev/null -w "postgrest apont http %{http_code} em $IP:54333\n" http://$IP:54333/
    ;;
  parar)
    if [ -f $H/postgrest-f10aud.pid ]; then kill $(cat $H/postgrest-f10aud.pid) 2>/dev/null || true; rm -f $H/postgrest-f10aud.pid; fi
    rm -f $H/postgrest-f10aud.conf; echo parado
    ;;
  *) echo "uso: ambiente.sh banco <n> | postgrest | parar"; exit 2;;
esac
