#!/bin/bash
# Integração Precision UI × main (03/12) — bancos SÓ do Postgres isolado do WSL (/tmp:55432).
#   bash criar-banco.sh modelo                 -> sittech_e2e_integ_modelo = cópia de sittech_e2e + etapas 1–3 + V15-1 (migrations da main) + perfis
#   bash criar-banco.sh suite <dados.sql|->    -> sittech_e2e_integ = cópia do modelo (+ dados sintéticos da suíte, trava de nome trocada p/ o integ)
set -e
Q="psql -X -q -h /tmp -p 55432 -U postgres"
MIG=/mnt/c/dev/sittech-app/.worktrees/feat-integracao/supabase/migrations
AQUI=$(dirname "$0")
case "$1" in
  modelo)
    $Q -d postgres -c "drop database if exists sittech_e2e_integ_modelo with (force)" -c "create database sittech_e2e_integ_modelo"
    pg_dump -h /tmp -p 55432 -U postgres -d sittech_e2e -n public -n auth -n vault -n net -n extensions | $Q -d sittech_e2e_integ_modelo >/tmp/integ-copia.log 2>&1 || true
    echo "erros na copia: $(grep -c ERROR /tmp/integ-copia.log)"
    for m in 20261202140000_seguranca_etapa1_privilegios 20261202185000_seguranca_etapa2_rpcs_auditoria 20261202185100_seguranca_etapa3_rls_por_modulo 20261203120000_seguranca_v15_1_preco_protegido; do
      $Q -d sittech_e2e_integ_modelo -v ON_ERROR_STOP=1 -1 -f $MIG/$m.sql >/tmp/integ-$m.log 2>&1 && echo "migration ok: $m" || { echo "FALHOU: $m"; tail -5 /tmp/integ-$m.log; exit 1; }
    done
    $Q -d sittech_e2e_integ_modelo -v ON_ERROR_STOP=1 -f $AQUI/perfis-integracao.sql
    ;;
  suite)
    $Q -d postgres -c "select pg_terminate_backend(pid) from pg_stat_activity where datname='sittech_e2e_integ' and pid<>pg_backend_pid()" >/dev/null
    $Q -d postgres -c "drop database if exists sittech_e2e_integ with (force)" -c "create database sittech_e2e_integ template sittech_e2e_integ_modelo"
    if [ -n "$2" ] && [ "$2" != "-" ]; then
      sed -E "s/sittech_e2e_(produtos|previsao|capacidade)/sittech_e2e_integ/g" "$2" > /tmp/integ-dados.sql
      $Q -d sittech_e2e_integ -v ON_ERROR_STOP=1 -f /tmp/integ-dados.sql >/dev/null
    fi
    $Q -d sittech_e2e_integ -c "notify pgrst, 'reload schema'"
    ;;
  *) echo "uso: criar-banco.sh modelo | suite <dados.sql|->"; exit 2;;
esac
echo ok
