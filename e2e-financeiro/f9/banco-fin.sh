#!/bin/bash
# recria sittech_f9_ui_fin (modelo + semente sintética da Fase 7 com a trava renomeada) — rodar do Windows (Git Bash)
SC=$(mktemp -d); sed "s/sittech_e2e_fase7fin/sittech_f9_ui_fin/g" e2e-financeiro/dados-sinteticos.sql > $SC/s.sql
W=$(wsl -e wslpath -a "$(cygpath -w $SC/s.sql)")
wsl -e bash -lc "bash /mnt/c/dev/sittech-app/.worktrees/f9-refinos/e2e-financeiro/f9/ambiente.sh banco sittech_f9_ui_fin '$W'" 2>&1 | grep -v NOTICE; rm -rf $SC
