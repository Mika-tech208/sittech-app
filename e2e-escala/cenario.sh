#!/bin/bash
# Aplica um cenário variante: cenario.sh legado|fechamento-ativo|avisos|restaurar
set -e
D=/mnt/c/dev/sittech-app/.worktrees/feat-escala/e2e-escala
F=$D/cenario-$1.sql; [ "$1" = "restaurar" ] && F=$D/restaurar-cenario.sql
psql -X -q -h /tmp -p 55432 -U postgres -d sittech_e2e_escala -v ON_ERROR_STOP=1 -f $F
echo "cenario $1 ok"
