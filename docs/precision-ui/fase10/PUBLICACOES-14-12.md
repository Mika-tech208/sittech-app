# Publicações de 14/12/2026 (autorizadas pelo usuário em 14/12)

Ordem: PR #38 → PR #39 → grant B3 (+ PR #40 de registro). Uma de cada vez, com conferência antes e depois.

## Condições antes de publicar (17:30–17:34, PROD só leitura)
- 132 lançamentos no dia; último às 16:58; 0 lançamentos e 0 alterações nos 30 min anteriores.
- 0 ocorrências abertas; 0 eventos da Escala pendentes.
- Sessões renovadas nos 45 min anteriores: TV do painel (admin, passiva), um Android (usuário, 16:53) e o PC do admin; nenhuma em uso ativo às 17:34.
- Produção antes: main d840cab, deployment dpl_4DPnv6oTrPw536BDWtXcBasueiaT (reversão de código: `vercel rollback` para ele, ou revert do merge).

## 1. PR #38 — telas complementares V15 + PV1 (merge a26d04c, 17:31)
- Deployment dpl_wyVM7Nr2PBpmXT1reQMD8b4mXY3d (produção).
- Smoke como admin no Chrome: Previsão, Produtos (16 ativos com valores), Capacidade (semana 07/12 mostra "indisponível para produto com rotas alternativas" — comportamento anterior, não deste PR), Custo por hora, Início; 0 erros de console.

## 2. PR #39 — aviso de atualização (merge cdf00f3, 17:34)
- Deployment dpl_79qXkedqmtQQjCDdSQvSDrPnyhsX; `/api/versao` devolve o id; nenhum aviso falso na versão nova.
- Teste com perfil operacional (antes, no Preview do PR com o Operador 1 de teste, 14/12 ~11h): formulário "Informar máquina parada" preenchido e NÃO gravado → nova versão publicada → aviso apareceu no rodapé sem fechar o formulário → "Recarregar" pediu confirmação e manteve o texto → "Voltar e gravar" → formulário cancelado → "Recarregar" recarregou 1 vez, sem aviso depois, operador continuou logado. Nenhuma ocorrência criada no DEV.
- Teste em PROD com aba antiga (17:36, admin): aba aberta na versão do PR #39 recebeu o aviso após o deploy do PR #40; "Depois" escondeu e o aviso voltou na checagem seguinte; "Recarregar" (sem dado digitado) recarregou 1 vez; sem aviso depois; sem loop; 0 erros de console. Nenhum dado digitado em PROD.
- Observação: a TV do painel (passiva) também mostrará o aviso no rodapé após cada publicação, até alguém recarregar a TV. Não recarrega sozinha.
- Limitação: em PROD não há contas de operador de teste (regra); o teste com perfil operacional foi feito no Preview de homologação.

## 3. Grant B3 — EXECUTE de escala_wip_modo() para service_role (17:35)
- Pré-condições confirmadas (só leitura): wip_modo = "ativo" (ligado em 21/10 13:23Z; a coluna atualizado_em não é atualizada em UPDATE, por isso mostra 20/10); producao_real_modo, replanejamento_modo, escala_fechamento_fisico_modo, apontamento_simplificado_modo = desligado; escala_operacao_manual() = true; 0 controles de estoque; 0 eventos pendentes; rota GET /api/escala/wip só lê.
- Backup: C:\dev\backups-prod\grant-wip-20261214\backup-1735 (public 5.467 KB + migrations/cron 149 KB).
- Reversão testada no DEV (grant → chamada como service_role → revoke → ACL idêntica à original).
- Aplicado: `DO` (guardas) + `GRANT`. Depois: service_role t, authenticated t, anon f; ACL só ganhou service_role; todas as flags, controles (0), eventos (0) e cron (33 ativos) idênticos.
- Previsão em PROD: bloco "Estoque intermediário · nenhum controle" reapareceu (efeito exclusivo da permissão).
- Registro: PR #40 (merge d269e4b) move a migration de `supabase/pendentes` para `supabase/migrations`; nenhum workflow aplica migrations automaticamente.

## Depois de tudo (17:37)
- 12 alertas do roteiro de turno = 0; lançamentos do dia inalterados (132).
- rc3 atualizada: 181f5d1 (merge da main; conflito em SittechApp.tsx resolvido mantendo a versão da rc3, mesma regra) — tsc 0; vitest 2.676 testes: 2.675 ok, 1 pulado (captura), 0 falhas.

## Pendências
- R2 (15/12), D3 (16/12), Next.js + testes + lint + mensagem de conta desativada (17/12), rc3 + homologação definitiva + relatório (18/12).
- `supabase/pendentes` ainda lista a V15-4, que já está aplicada em PROD (conferido pelo roteiro de turno): registrar junto com a próxima publicação.
