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

## Checkpoint 02/12 17:05 (limite de uso)
- PROD: 6075079 (arredondamento) + correções anteriores; etapa 1 aplicada; cadastro público desligado.
- Etapas 2 e 3: NÃO aplicadas. Às 17:05 ainda havia atividade (último apontamento 16:55, 22 gravações em 30 min, 1 sessão ativa).
- Para aplicar, quando a atividade parar:
  1. Checar a atividade com a consulta somente leitura do checkpoint.
  2. Fazer backup.
  3. `prod-executar.ps1 -Acao arquivo etapa2/etapa2.sql`.
  4. Comparar `impressao-seguranca.sql` com `esperado-prod/apos-etapa-1-2.txt`.
  5. Aplicar a etapa 3 e comparar com `apos-etapa-1-2-3.txt`.
- Reversões: `etapa3-reversao.sql`, depois `etapa2-reversao.sql`.
- V15: branch local `feat/v15-preco-protegido` (46594bc), não publicar ainda.
- Fase 2: branch local `feat/precision-ui-visao-geral`, aguarda aprovação visual.

## Checkpoint 02/12 ~19:00
Etapas 2 e 3 APLICADAS em PROD (ver seguranca/RELATORIO-ETAPAS-2-3.md; PR #35). Pendentes: V15 (branch local), Fase 2 (aprovação visual).

## Checkpoint 02/12 (noite)
Imagens da Visão geral reenviadas (C:\dev\Sittech-Visao-Geral-avaliacao). Acompanhamento de segurança, plano V15 e riscos em seguranca/ACOMPANHAMENTO-V15-RISCOS.md. Aguardando aprovação visual.

## Checkpoint 02/12 (Fase 3 iniciada)
Worktrees em andamento:
- feat-visao-geral: refinamentos da Visão geral.
- feat-navegacao: branch feat/precision-ui-navegacao, navegação global, porta 3102.
- feat-v15: ocultar a coluna financeira, porta 3103, banco sittech_e2e_v15 próprio.

Gateway local aceita as portas 3100 a 3103. Depois: integrar os refinamentos da Visão geral na branch da navegação, validar, capturar as imagens e gerar o ZIP.

## Checkpoint 02/12 (Fase 3 concluída em DEV)
Branch feat/precision-ui-navegacao (navegação + refinamentos). Relatório: fase3/RELATORIO-FASE-3.md. Aguarda avaliação visual. V15 ajustada (ecd8f2c, b7fddce), não publicada.

## Checkpoint 03/12 09:30 (Fase 4 iniciada)
Frentes em andamento:
- feat-navegacao: refinamentos e atualização da suíte antiga (3100/3102).
- feat-produtos: porta 3101, gateway 54323, PostgREST 54333, banco sittech_e2e_produtos.
- Investigação da meta semanal no Início: banco sittech_e2e_inicio.
- V15 pendências: porta 3103, gateway 54322, PostgREST 54332, banco sittech_e2e_v15b.

Acompanhamento de segurança 09:18 OK. Próximos horários: 13:30 e 16:30.

## Checkpoint 03/12 (Fase 4 concluída em DEV)
Branch `feat/precision-ui-produtos` (Produtos e navegação refinada). Relatório: fase4/RELATORIO-FASE-4.md. Aguarda avaliação visual. Não iniciar a Previsão.

## Checkpoint 03/12 15:20 (Fase 5 iniciada)
- Fase 4 aprovada tecnicamente; imagens de Produtos enviadas; melhorias futuras em BACKLOG-MELHORIAS-FUTURAS.md.
- Frentes: V15+Início (feat-v15, 3103/3104, 54322/54332), Previsão (feat-previsao, 3101, 54323/54333), Capacidade (feat-capacidade, 3102, 54324/54334).
- V15 em PROD: etapa 1 (banco) e 2 (deploy) só com a operação encerrada; etapa 4 (revogação) aguarda autorização.
- Acompanhamento 15:15: 87 lançamentos (média 130,6), último 14:22, 0 edições/exclusões, 0 erros na Escala.

## Checkpoint 03/12 ~19:00 (Fase 5 concluída em DEV; V15-1 + app em PROD)
- V15-1 aplicada em PROD (backup antes-v15-1-preco-*); app V15 + Início no ar (PR #36, f10e322). V15-4 em supabase/pendentes, aguarda autorização após o turno de 04/12. R2 pendente.
- Previsão (feat/precision-ui-previsao) e Capacidade (feat/precision-ui-capacidade) prontas em DEV; aguardam avaliação visual. Relatório: fase5/RELATORIO-FASE-5.md.

## Checkpoint 03/12 ~18:50 (consolidação da Fase 5 + Fase 6 iniciadas)
- Onda 1 (em andamento): integração redesign × main/V15 em feat/precision-ui-integracao (3101/54323/54333); auditoria por perfil pós-V15 + R2 (sec/*, 3103-3104/54322/54332); correções fix/previsao-analisar-cobertura e fix/previsao-historico-semanal (3102/54324/54334).
- Onda 2 (depois da integração): refinamentos de Produtos, Previsão (ergonomia/menos rolagem) e Capacidade, a partir de feat/precision-ui-integracao.
- Onda 3: Fase 6 (Escala de Produção e Apontamento) em DEV.
- 04/12: acompanhamento V15 às 09:00, 13:30, 16:30 (runbook §3 + 04-turno-validacao.sql). V15-4 só com autorização.

## Checkpoint 03/12 noite (onda 1 concluída, onda 2 em andamento)
- feat/precision-ui-integracao 988cc99 = main f10e322 + redesign + regras V15 (doc integracao/INTEGRACAO-MAIN.md).
- sec/v15-ajustes 2bd0796 (E1/E2: custo/margem só admin ou Financeiro+Custo/hora); sec/r2-custos-historico 7c83c9c (R2 em supabase/pendentes; afeta os 2 operadores). Auditoria: seguranca/AUDITORIA-PERFIS-POS-V15.md. SQL do turno: v15/runbook/04-turno-validacao.sql (prod-leitura exige -ExecutionPolicy Bypass).
- fix/previsao-analisar-cobertura 6ac0e77 (ocorre em PROD, semana 23/11); fix/previsao-historico-semanal 17d1c3d.
- Onda 2: ref-produtos (3101), ref-previsao (3102), ref-capacidade (3103), branches feat/precision-ui-*-refino a partir de 988cc99. Depois: Fase 6.

## Checkpoint 03/12 21:30 (ondas 1-3 concluídas em DEV)
Relatório: fase6/RELATORIO-FASE-5B-6.md (branches, GO/NO-GO, decisões). Próximo: acompanhamento V15 em 04/12 09:00/13:30/16:30 com v15/runbook/04-turno-validacao.sql (prod-leitura com -ExecutionPolicy Bypass) + logs Supabase; depois apresentar resultados e pedir autorização da V15-4. Nada do redesign publicado.
