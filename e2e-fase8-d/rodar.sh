#!/bin/bash
# bash e2e-fase8-d/rodar.sh <projeto> [antes|depois] [args extras do playwright]   (rodar a partir da raiz do worktree f8-d)
FASE0="C:/dev/sittech-app/.worktrees/precision-ui-fase0"
P="$1"; R="${2:-depois}"; shift; shift
PLAYWRIGHT_BROWSERS_PATH=0 NODE_PATH="$FASE0/node_modules" E2E_ROTULO="$R" NO_COLOR=1 FORCE_COLOR= \
  node "$FASE0/node_modules/@playwright/test/cli.js" test -c e2e-fase8-d/playwright.config.ts --project "$P" "$@"
