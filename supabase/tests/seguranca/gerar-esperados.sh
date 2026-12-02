#!/bin/bash
# Gera, no banco ISOLADO (transações desfeitas), a impressão esperada de PROD após etapa 1, 1+2 e 1+2+3.
set -e
S=/mnt/c/dev/sittech-app/.worktrees/precision-ui-fase0/supabase/tests/seguranca; O=$S/esperado-prod; mkdir -p $O
Q="psql -X -At -q -h /tmp -p 55432 -U postgres -d sittech_isolado -v ON_ERROR_STOP=1"
for etapas in "1" "1 2" "1 2 3"; do
  f=$O/apos-etapa-${etapas// /-}.txt
  { echo "begin;"; for e in $etapas; do echo "\ir $S/etapa$e/etapa$e.sql"; done; echo "\o $f"; echo "\ir $S/impressao-seguranca.sql"; echo "\o"; echo "rollback;"; } > /tmp/gera.sql
  $Q -f /tmp/gera.sql > /dev/null
  echo "$f: $(wc -l < $f)"
done
