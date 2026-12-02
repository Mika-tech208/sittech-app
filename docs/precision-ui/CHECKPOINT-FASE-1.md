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

## Publicação e Fase 2: checkpoint de 02/12/2026, interrompido pelo limite de uso

**Publicado em produção:**
- Custos mensais: PR #30, merge `f5ae546`, deploy com sucesso. Smoke OK.
- Excluir apontamento: PR #31, merge `0ef9656`, deploy com sucesso. Smoke OK.
- O Preview da Vercel falha em todo PR desde o #27. É problema preexistente: provavelmente faltam as variáveis no ambiente Preview. Precisa de acesso ao painel da Vercel.

**Cadastro público:** **ABERTO** em PROD (`disable_signup:false`; confirmação de e-mail exigida). Lido pelo endpoint público `auth/v1/settings`. Contas: 5, todas com cadastro. **Aguarda autorização para desligar.**

**Reabrir período:** validado em `e2e/testes/fluxos-reabrir-periodo.e2e.ts` (4/4), com o período CONFIRMADO real de 06/11 M3 e o fechamento físico ligado só no banco local.
- Com as flags de PROD (desligadas), a edição de período confirmado é aceita: a correção é latente em PROD.
- **Ainda não publicado.** Próximo passo: branch `fix/reabrir-periodo` a partir de `origin/main` + cherry-pick de `d90b722`, build, PR e merge.

**Etapa 1 de segurança:** NÃO aplicada. Aguarda a decisão sobre o cadastro público.

**V15:** um agente estava trabalhando em `supabase/tests/seguranca/v15/`. Conferir o resultado.

**Arredondamento:** concluído (`docs/precision-ui/qualidade/arredondamento-possivel.md`). É erro de float; recomendação A, `floor(x+1e-9)`, que exige autorização.

**Fase 2 (Visão geral):** NÃO iniciada.

## Checkpoint 02/12 (fim do dia)
Ver RELATORIO-PUBLICACAO-SEGURANCA-FASE2.md. PROD = ad4e858 (3 correções). Etapa 1 aplicada em PROD. Fase 2 em `feat/precision-ui-visao-geral` (local). Serviços locais desligados.
