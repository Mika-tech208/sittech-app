# V15-4 aplicada em PROD — registro (04/12/2026)

**Autorização:** pedido da Fase 9, Frente A: "Autorizo expressamente a aplicação da V15-4 em produção, desde que todos os critérios técnicos e operacionais abaixo sejam cumpridos."
**Escopo:** só a V15-4 (revogação do SELECT nas colunas de preço para anon/authenticated). Nenhuma outra mudança foi feita: sem deploy, sem flag, sem R2, sem redesign.

## Critérios antes de aplicar (todos atendidos)
| # | Critério | Evidência (19:35) |
|---|---|---|
| 1–2 | Operação encerrada; nenhuma sessão ou lançamento ativo | último lançamento 16:55; 0 gravações em 30 min (apontamentos, histórico, ocorrências, ausências, previsões); 0 eventos da Escala pendentes; 0 sessões ativas |
| 3–5 | Banco, deploy e grants sem mudança posterior | impressão de segurança = `esperado-prod/apos-v15-1.txt`: **0 diferenças em 1327 itens**; produção Vercel = f10e322 (app V15, compatível), sucesso |
| 6 | Backup | `C:\dev\backups-prod\antes-v15-4-preco-20261204-*` (`public.dump` 5,1 MB + `migrations-e-cron.dump`) |
| 7–8 | Scripts | arquivo aplicado = `supabase/pendentes/20261203120100_…` de f10e322 (0 diferenças com a main); reversão em `supabase/rollbacks/` com o mesmo nome, testada no isolado em 04/12 (pacote §d.6) |
| 9 | Preços congelados | hashes (contagem + md5) de `apontamentos_producao` (7092 linhas, preço e custo/hora congelados), `produtos` (20), `previsao_itens` (162) e jsonb do histórico (195) gravados antes |
| 10–12 | Admin, Financeiro e operadores; testes de segurança | provados no isolado (pacote §a–c: 197/198 telas, 60/60 operadores, 16/16 fluxos); smoke de leitura em PROD antes e depois (abaixo) |

## Aplicação
- **19:36:20–19:36:21**, `prod-executar.ps1 -Acao arquivo`: transação única, saída `DO / DO`, código 0.

## Verificação depois (19:37–19:50)
| Verificação | Resultado |
|---|---|
| Impressão de segurança × `apos-v15-1-v15-4.txt` | **0 diferenças em 1327 itens** |
| Privilégio por coluna × `apos-v15-1-v15-4-colunas.txt` | **0 diferenças** (`false` nas 9 colunas de preço) |
| Smoke (papel simulado) | operador: coluna de preço → **ERRO 42501** (antes lia 20), views 0 linhas, 834 apontamentos de 7 dias legíveis; admin: views 20 produtos / 162 itens (igual a antes), coluna direta 42501 (esperado: o app lê pelas views) |
| Preços congelados | **hashes idênticos** antes × depois nas 4 tabelas |
| App em PROD, como admin (só leitura) | Início, Produtos (preços e margens por rota visíveis), Previsão, Capacidade, Escala, Apontamentos realizados, Produtividade (Economia com valores), Relatórios, Visão geral: **0 respostas ≠ 200** |
| Logs Postgres "permission denied" (última hora) | só `escala_wip_modo` (18:59 e 19:37): erro preexistente da Frente B3, não relacionado |

Observações:
- "Realizado R$ 0,00" no Início vem do lançamento manual legado de "realizado" (0 itens nesta semana; só existem 6 itens "previsto"). Não é efeito da V15-4.
- O aviso "Uma atualização automática da escala não pôde ser processada" é antigo: último evento com erro em 06/11, antes do modo manual.

## Pendências
- Perfil Financeiro e operadores na tela real: não há credencial de teste em PROD. A cobertura vem da prova no isolado e do smoke por papel. O primeiro turno (segunda, 07/12) confirma pelo uso real. Verificações recomendadas às 09:00, 13:30 e 16:30, sem agendamento automático configurado.
- No git: mover o arquivo de `supabase/pendentes/` para `supabase/migrations/` num PR próprio, sem mudança de app.

## Reversão (se algum critério do turno falhar)
```powershell
& powershell -NoProfile -ExecutionPolicy Bypass -File C:\dev\ferramentas\prod-executar.ps1 -Acao arquivo -Arquivo "C:\dev\sittech-app\.worktrees\feat-v15\supabase\rollbacks\20261203120100_seguranca_v15_4_revogacao_coluna_preco.sql"
```
Depois, conferir que a impressão volta a `apos-v15-1.txt` com 0 diferenças.
