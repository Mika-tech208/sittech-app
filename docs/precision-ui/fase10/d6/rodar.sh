#!/bin/bash
# D6: roda o harness num worktree ($1 = rótulo, $2 = caminho do worktree) para cada banco listado ($3...).
# Uso (Git Bash): rodar.sh main /c/dev/sittech-app/.worktrees/d6-main base s1 s2
set -e
ROT=$1; WT=$2; shift 2
D=$(cd "$(dirname "$0")" && pwd)
SP=${D6_SCRATCH:?defina D6_SCRATCH}
SEMANAS=2026-08-24,2026-08-31,2026-09-07,2026-09-14,2026-09-21,2026-09-28,2026-10-05,2026-10-12,2026-10-19,2026-10-26,2026-11-02,2026-11-09,2026-11-16,2026-11-23,2026-11-30
mkdir -p "$WT/src/__d6__" && cp "$D/harness.d6.test.ts" "$WT/src/__d6__/"
for b in "$@"; do
  wsl -e bash -lc "bash '/mnt/c${D#/c}/postgrest.sh' sittech_f10_desemp_$b '/mnt/c${SP#C:}/d6-segredo.txt'"
  (cd "$WT" && D6_SEGREDO="$SP/d6-segredo.txt" D6_SAIDA="$SP/$ROT-$b.json" D6_SEMANAS=$SEMANAS D6_FATORES=1,2,3,5 npx vitest run src/__d6__ 2>&1 | grep -E "Tests|FAIL|Error" )
done
wsl -e bash -lc 'kill $(cat ~/pg-isolado-fase0/postgrest-d6.pid) 2>/dev/null || true'
