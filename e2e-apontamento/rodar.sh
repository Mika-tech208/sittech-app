#!/bin/bash
# Roda um projeto do Playwright desta fase com o navegador do worktree precision-ui-fase0 (Git Bash).
#   bash e2e-apontamento/rodar.sh <projeto> [antes|depois] [args extras do playwright]
FASE0="C:/dev/sittech-app/.worktrees/precision-ui-fase0"
P="$1"; R="${2:-depois}"; shift; shift
cd "C:/dev/sittech-app/.worktrees/feat-apontamento"
PLAYWRIGHT_BROWSERS_PATH=0 NODE_PATH="$FASE0/node_modules" E2E_ROTULO="$R" NO_COLOR=1 FORCE_COLOR= \
  node "$FASE0/node_modules/@playwright/test/cli.js" test -c e2e-apontamento/playwright.config.ts --project "$P" "$@"
