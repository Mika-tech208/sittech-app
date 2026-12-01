# Fase 0 — Ambiente, isolamento, backups e recuperação

Data: 01/12/2026. Escopo: somente leitura em PROD; gravações apenas no banco isolado local.

## 1. Versão de referência

| Item | Valor | Evidência |
|---|---|---|
| Versão publicada em Production (Vercel) | `a414a62` (merge do PR #29), deploy com sucesso em 30/11/2026 20:35Z | API de deployments do GitHub (status `success`, ambiente Production) |
| `origin/main` | `a414a62` | `git rev-parse origin/main` |
| Commit `614de16` citado no pedido | árvore idêntica a `a414a62` (`git diff 614de16 a414a62` vazio) — `a414a62` é a referência correta por ser o que está publicado | `git diff --stat` |
| Worktree desta fase | `.worktrees/precision-ui-fase0`, branch `chore/precision-ui-fase0`, sem upstream, sem push | `git status` |
| Ponto de recuperação de código | tag **local** `precision-ui/linha-de-base-20261201` → `a414a62` (não enviada ao GitHub) | `git tag -l` / `git ls-remote` = 0 |
| Alterações preexistentes no checkout principal | nenhuma (árvore limpa) | `git status` |

## 2. Ambientes e bancos

| Ambiente | Banco | Uso nesta fase |
|---|---|---|
| PROD | Supabase `qcmo…` | **Somente leitura** (`prod-leitura.ps1`, trava read-only como 1º comando da sessão) e um `pg_dump` (backup, leitura) |
| DEV / Preview | Supabase `zjwc…` | Não usado para testes de gravação (esquema diverge de PROD, ver §3) |
| **Isolado (novo)** | Postgres 16 no WSL, `127.0.0.1:55432`, banco `sittech_isolado` | Restaurado do backup de PROD de hoje; único lugar com gravações de teste, sempre em transação com `rollback` |
| `.env.local` do worktree | aponta para DEV (conferido sem exibir valores; nenhuma referência ao ref de PROD) | — |
| Testes unitários (vitest) | não acessam banco nem rede (funções puras, mocks) | código dos testes |

**Garantia de que os testes não usam PROD:** o vitest roda em memória; os testes de banco só conectam por socket local `/tmp:55432` dentro do WSL; nenhum script desta fase lê a senha de PROD (o único uso foi o `pg_dump` do backup, feito pela ferramenta existente).

## 3. Diferenças DEV × PROD (impressão digital de esquema, 01/12)

O registro de migrations de PROD não é confiável (79 entradas, última `20261105200000`, embora migrations posteriores tenham sido aplicadas manualmente). Por isso a comparação foi feita objeto a objeto (colunas, funções, políticas, gatilhos, RLS).

- **Só em PROD:** tabela `escala_antecipacoes` (+RLS e gatilho append-only); funções `escala_antecipacao_registrar`, `escala_antecipacoes_append_only`, `escala_aplicar_recalculo_antecipacao`, `obter_trechos_ocorrencia_sem_apontamento`.
- **Só em DEV:** coluna `previsoes.modelo_rotas`; funções `escala_causas_indisponibilidade_semana`, `produto_etapa_final`, `rls_auto_enable`; gatilhos de rotas (`trg_produto_de_rotas_guard`, `trg_previsao_*_rotas`, `trg_roteiro_etapas_validar_rotas`, `trg_apontamentos_etapa_do_produto_rotas`).
- **Diferentes nos dois:** `escala_trg_parametros()`, `obter_paradas_producao(...)`, política `apontamentos_producao_select`.

Conclusão: **DEV não serve como réplica de PROD** para golden master de banco ou testes de gravação. Daí o banco isolado.

## 4. Banco isolado (cópia fiel de PROD)

Scripts em `docs/precision-ui/ambiente-isolado/` (sem segredos):

| Script | Função |
|---|---|
| `iniciar.sh` | cria/sobe o cluster Postgres 16 do WSL só em `127.0.0.1:55432` |
| `prelude.sql` | stubs mínimos do Supabase: roles `anon/authenticated/service_role/supabase_admin`, `auth.uid()/role()/jwt()` lendo `request.jwt.*`, `auth.users`, `vault`/`net` vazios |
| `restaurar.sh` | recria `sittech_isolado` a partir do dump convertido em SQL; recompõe `auth.users` a partir de `usuarios.auth_user_id` e reaplica a FK |
| `conferir.sh` + `schema-digest.sql` | gera a impressão digital do esquema e contagens |

Conferência (01/12 ~09:50):
- Impressão digital: **1.452 objetos idênticos** a PROD, nenhum só de um lado.
- Contagens iguais a PROD (lidas em PROD somente leitura): apontamentos_producao 6.587, produtos 20, previsoes 15, escala_producao_dias 14, funcionarios 17.
- Erros de restauração: 2, ambos esperados e tratados (`schema public already exists`; FK de `usuarios` reaplicada após recompor `auth.users`).

Limites do isolado: Postgres 16 (PROD é 17); sem Auth/GoTrue, PostgREST, Storage, pg_cron e `net.http_post` reais. Portanto valida regras de banco (RPC, gatilhos, RLS), **não** a aplicação Next.js ponta a ponta.

## 5. Backups disponíveis

| Backup | Conteúdo | SHA-256 |
|---|---|---|
| `C:\dev\backups-prod\fase0-precision-ui-20261201-0943\public.dump` | esquema `public` completo (estrutura + dados), formato custom, 4,9 MB | `ae8d7548…a3c907d5` |
| `…\fase0-precision-ui-20261201-0943\migrations-e-cron.dump` | `supabase_migrations` + `cron` | `1758a9ec…b0f0f81fddf`(ver arquivo) |
| `C:\dev\backups-prod\prod-antes-2026120111…-1651` e anteriores | backups de 30/11 antes das últimas migrations | — |
| `C:\dev\backups-dev\dev-antes-*` | backups do DEV | — |

Validação do backup de hoje: `pg_restore --list` (1.341 entradas, 81 tabelas com dados) **e restauração real** no banco isolado com esquema e contagens idênticos a PROD → **procedimento de restauração testado sem tocar em PROD**.

Não cobertos por estes dumps: `auth.users` (contas/senhas, gerenciadas pelo Supabase), Storage (bucket `produtos-imagens`), variáveis de ambiente da Vercel. Para esses, a recuperação depende dos backups automáticos do Supabase e do histórico da Vercel.

## 6. Procedimento de recuperação (para a implementação futura)

Princípio: a troca visual não deve gravar dados nem mudar banco. Se mesmo assim algo der errado:

1. **Código (minutos):** na Vercel, *Instant Rollback* para o deploy de `a414a62` (ou o último bom). Alternativa: `git revert` do merge e novo deploy. A tag local `precision-ui/linha-de-base-20261201` marca o ponto exato.
2. **Banco (só se uma entrega tiver alterado dados — não previsto):** não restaurar o dump inteiro sobre PROD (apagaria lançamentos feitos depois). Restaurar o dump no banco isolado, extrair só as linhas afetadas e corrigir com script revisado, autorizado e em transação única.
3. **Verificação após recuperação:** golden master (`src/__golden__`), testes de linha de base (`src/__linha_de_base__`), testes SQL em `supabase/tests/linha-de-base/` contra o isolado e conferência visual das telas críticas.

**Restauração sobre PROD não foi executada** (proibido nesta fase).
