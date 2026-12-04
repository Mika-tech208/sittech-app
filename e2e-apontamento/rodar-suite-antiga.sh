#!/bin/bash
# Roda a CÓPIA da suíte antiga (fluxos-apontamento + fluxos-reabrir-periodo) contra este ambiente (3103/54322/sittech_e2e_apont),
# com o banco recriado como cópia PURA do modelo (sem os dados sintéticos desta fase). Referências: as da Fase 1 (não regravadas).
#   1) node <fase0>/e2e/integracao/copiar-suite-antiga.mjs e2e-apontamento/.suite-antiga  (+ trava dos .sql trocada p/ sittech_e2e_apont)
#   2) bash e2e-apontamento/rodar-suite-antiga.sh
FASE0="C:/dev/sittech-app/.worktrees/precision-ui-fase0"
AQUI="C:/dev/sittech-app/.worktrees/feat-apontamento/e2e-apontamento"
MSYS_NO_PATHCONV=1 wsl.exe -d Ubuntu-24.04 -- bash /mnt/c/dev/sittech-app/.worktrees/feat-apontamento/e2e-apontamento/ambiente.sh banco 0 >/dev/null
sleep 4
cd "$AQUI/.suite-antiga"
export MSYS2_ENV_CONV_EXCL="E2E_MOTORES_WSL"
PLAYWRIGHT_BROWSERS_PATH=0 NODE_PATH="$FASE0/node_modules" E2E_GATEWAY=http://127.0.0.1:54322 E2E_BASE=http://127.0.0.1:3103 \
E2E_DB=sittech_e2e_apont E2E_REFS="$FASE0/e2e/.referencias" E2E_APP_DIR="C:/dev/sittech-app/.worktrees/feat-apontamento" \
E2E_MOTORES_WSL=/mnt/c/dev/sittech-app/.worktrees/feat-apontamento/e2e-apontamento/.suite-antiga/motores E2E_RESULTADO="$AQUI/.suite-antiga/resultado.json" \
  node "$FASE0/node_modules/@playwright/test/cli.js" test -c playwright.config.ts --project desktop-fluxos --project tablet-fluxos --no-deps \
  --update-snapshots=none testes/fluxos-apontamento.e2e.ts testes/fluxos-reabrir-periodo.e2e.ts "$@"
