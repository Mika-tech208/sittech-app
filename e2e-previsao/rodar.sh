#!/bin/bash
# Roda um projeto do Playwright desta pasta com o Playwright do worktree precision-ui-fase0 (sem dependência nova).
#   bash e2e-previsao/rodar.sh <projeto> [filtro]
cd "$(dirname "$0")/.."
export PLAYWRIGHT_BROWSERS_PATH=0 NODE_PATH="C:/dev/sittech-app/.worktrees/precision-ui-fase0/node_modules" NO_COLOR=1
node "C:/dev/sittech-app/.worktrees/precision-ui-fase0/node_modules/@playwright/test/cli.js" test -c e2e-previsao/playwright.config.ts --project "$1" ${2:+-g "$2"} 2>&1 | grep -v "NO_COLOR\|trace-warnings"
