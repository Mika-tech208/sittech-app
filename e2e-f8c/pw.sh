#!/bin/bash
# Executor dos testes da Frente B (Fase 7). Uso: bash e2e-f8c/pw.sh <login|estado|interacao|capturas> [antes|depois] [args extras do Playwright]
F0=C:/dev/sittech-app/.worktrees/precision-ui-fase0
cd /c/dev/sittech-app/.worktrees/f8-c
export PLAYWRIGHT_BROWSERS_PATH=0 NODE_PATH="$F0/node_modules" E2E_BASE="${E2E_BASE:-http://127.0.0.1:3101}" E2E_PREFIXO="${2:-depois}"
P=$1; shift; shift
node "$F0/node_modules/@playwright/test/cli.js" test -c e2e-f8c/playwright.config.ts --project "$P" --update-snapshots=none "$@"
