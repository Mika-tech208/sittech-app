# Recria o banco de testes de interface (sittech_e2e) a partir de sittech_isolado, anonimizado, com perfis sintéticos.
# Só mexe no banco LOCAL do WSL. Necessário antes de uma rodada completa (os fluxos gravam).
$ErrorActionPreference = "Stop"
wsl.exe -d Ubuntu-24.04 -- bash /mnt/c/dev/pg-isolado-fase0/e2e/criar-e2e.sh
wsl.exe -d Ubuntu-24.04 -- bash /mnt/c/dev/pg-isolado-fase0/e2e/conferir-anonimizacao.sh
