# Checkpoint — Fase 1 (retomada)

Atualizado em 02/12/2026. Branch local `chore/precision-ui-fase0`. Nada foi enviado ao GitHub.

## Commits locais
`ff98f3e`, `f7be7ea` (Fase 0) · `99408b3` (A) · `1e1caf5` (D) · `0ec8c02` (C)

## Sem commit
`e2e/`, mudanças do `package.json`/lock (Playwright 1.65.1) e `iniciar.sh` (sem TCP).

## Ambiente local (só nesta máquina)
- **Postgres** (WSL): `wsl.exe -d Ubuntu-24.04 -- bash /mnt/c/dev/pg-isolado-fase0/iniciar.sh`. Socket `/tmp:55432`, bancos `sittech_isolado` e `sittech_e2e` (anonimizado).
- **PostgREST**: `wsl.exe -d Ubuntu-24.04 -- bash /mnt/c/dev/pg-isolado-fase0/e2e/subir-postgrest.sh /mnt/c/dev/sittech-app/.worktrees/precision-ui-fase0/e2e/.local/postgrest.conf`
- **Gateway**: `node e2e/ambiente/gateway.mjs` (porta 54321)
- **Next**: `npx next dev -p 3100 -H 127.0.0.1`. Usa `.env.development.local`, gerado por `e2e/ambiente/preparar.mjs`.
- **Recriar o banco de testes**: `wsl.exe -d Ubuntu-24.04 -- bash /mnt/c/dev/pg-isolado-fase0/e2e/criar-e2e.sh`
- **Rodar os testes de interface**: `$env:PLAYWRIGHT_BROWSERS_PATH='0'; npx playwright test -c e2e/playwright.config.ts`

## Situação em 02/12/2026
**A Fase 1 está concluída. Os detalhes estão em `RELATORIO-EXECUTIVO-FASE-1.md`.**

Os serviços locais foram desligados e os dados preservados. Para religar:
1. Postgres (`iniciar.sh`).
2. PostgREST (`subir-postgrest.sh`).
3. Gateway (`node e2e/ambiente/gateway.mjs`).
4. Next (`npx next dev -p 3100 -H 127.0.0.1`).
5. Testes: `npm run e2e`.

## Estabilização (02/12/2026)
Concluída. Detalhes em `RELATORIO-ESTABILIZACAO.md`.
- **Branches de publicação (locais):** `fix/custos-mensais` e `fix/permissoes-ui-apontamento`.
- **Pendências:** suas autorizações (relatório §10).
