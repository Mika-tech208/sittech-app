#!/bin/bash
# bash e2e-financeiro/f9/pw.sh <pasta-harness> <projeto> [args]  — roda um harness existente contra o bloco da Fase 9 refinos (Next 3103, gateway 54322).
FASE0="C:/dev/sittech-app/.worktrees/precision-ui-fase0"
H="$1"; P="$2"; shift; shift
E2E_BASE="${E2E_BASE:-http://127.0.0.1:3103}" E2E_GATEWAY="${E2E_GATEWAY:-http://127.0.0.1:54322}" PLAYWRIGHT_BROWSERS_PATH=0 NODE_PATH="$FASE0/node_modules" NO_COLOR=1 FORCE_COLOR= \
  node "$FASE0/node_modules/@playwright/test/cli.js" test -c "$H/playwright.config.ts" --project "$P" "$@"
