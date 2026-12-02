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

## Pendências
1. Classificar os 17 testes de interface que falharam.
2. Fluxos que gravam, push simulado, tablet e Modo TV.
3. Fotos do catálogo.
4. Esclarecimentos de segurança e plano de remediação.
5. Ordem das correções e análise dos MISTOS.
6. Verificação final.
7. Relatório executivo.
