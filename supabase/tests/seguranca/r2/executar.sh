#!/bin/bash
# R2 — roda o teste no banco isolado indicado (padrão sittech_isolado). Uso (WSL): bash executar.sh [banco]
B=${1:-sittech_isolado}; D=$(cd "$(dirname "$0")" && pwd); cd "$D"
psql -X -q -h /tmp -p 55432 -U postgres -d "$B" -v ON_ERROR_STOP=1 -P pager=off -P format=unaligned -f 01_r2_custos.test.sql > saida/01_r2_custos.log 2>&1; rc=$?
echo "rc=$rc PASS=$(grep -c 'PASS: ' saida/01_r2_custos.log)"; grep -E 'FALHOU|ERROR' saida/01_r2_custos.log | head
