# Plano de publicação futura — Precision UI (Fase 8)

> **Substituído em 07/12/2026 por `fase9/PLANO-PUBLICACAO-FASE9.md`.** Este documento fica só como histórico. A V15-4 foi publicada em 04/12, às 19:36.

**Não executado.** Cada passo marcado com 🔒 exige autorização explícita do usuário, dada no chat, para aquele passo.

## 1. Versão candidata
- Branch local `release/precision-ui-rc1`. Base: PROD `f10e322`, mais o redesign das Fases 2–7. Os refinos da Fase 8 entram por merge das branches `feat/fase8-*`. O tip final é o registrado no relatório da Fase 8.
- **Fica de fora** (em alterações independentes):
  - segurança: V15-4, R2, `sec/v15-ajustes` e o grant `escala_wip_modo`;
  - correções funcionais: `fix/previsao-analisar-cobertura` e `fix/previsao-historico-semanal`;
  - testes: o PR só de testes.

## 2. Dependências de banco
- **O redesign não tem migration.** Funciona com o banco atual (V15-1 aplicada) e também com a V15-4 aplicada. A compatibilidade foi provada na Fase 5, nas combinações app novo × V15-1 e app novo × V15-1+V15-4.
- **Pré-requisito de dados: nenhum.** Nenhuma flag muda.

## 3. Ordem segura (uma de cada vez, nunca no mesmo dia que outra mudança de banco)
| Ordem | Mudança | Tipo | Quando |
|---|---|---|---|
| 1 🔒 | `fix/previsao-analisar-cobertura` (defeito ativo em PROD) | correção funcional, só app | fora do turno |
| 2 🔒 | `fix/previsao-historico-semanal` | correção funcional, só app | fora do turno, outro dia ou depois de 1 validada |
| 3 🔒 | V15-4 (revogação da coluna de preço) | segurança, banco | com a operação encerrada; depois do turno de validação |
| 4 🔒 | grant `escala_wip_modo` → service_role | correção, banco (1 linha) | fora do turno |
| 5 🔒 | R2 e `sec/v15-ajustes` | segurança | conforme decisão do usuário |
| 6 🔒 | **Redesign (rc1)** | visual, só app | só depois do tablet homologado e das decisões pendentes; em dia de baixa produção, fora do turno |

Passo 0 🔒, antes do 6: enviar a branch rc1 ao GitHub para gerar um **Preview** da Vercel ligado ao banco de DEV. Isso não altera a produção e serve ao teste no tablet. O Preview falha desde o PR #27; corrigir isso é pré-requisito.

## 4. Backup (antes de cada passo)
- **App:** anotar o deploy de produção atual na Vercel, que é o ponto de Instant Rollback.
- **Banco** (só nos passos 3–5):
  - fazer o `pg_dump` completo pela ferramenta existente, salvo em `C:\dev\backups-prod\antes-<passo>-<data>`;
  - salvar a impressão digital do esquema, como nas etapas V15-1.

## 5. Validação de integridade (logo após cada passo)
- `prod-leitura.ps1` com `04-turno-validacao.sql`: todos os alertas devem ser 0.
- Impressão digital do esquema: só a diferença esperada.
- Na tela, por perfil:
  - admin: os mesmos números de antes;
  - operador: apontamento funcionando;
  - perfil sem Financeiro: nenhum R$.

## 6. Reversão
| Mudança | Como desfazer | Tempo |
|---|---|---|
| App (1, 2, 6) | Instant Rollback da Vercel para o deploy anotado | ~1 min |
| V15-4 | `supabase/rollbacks/` correspondente (grant de volta da coluna) | ~1 min |
| Grant wip | `revoke execute … from service_role` | ~1 min |
| R2 / v15-ajustes | rollback próprio de cada branch | ~1 min |

## 7. Testes pós-publicação (smoke, somente leitura em PROD)
- **Login e menu:** conferidos para os 5 usuários reais (3 admins e 2 operadores); o menu segue o perfil.
- **Telas:** Início, Previsão, Capacidade, Escala, Apontamento, Apontamentos realizados, Relatórios e Produtividade abrem sem erro no console.
- **Números:** comparar com a leitura feita antes da publicação:
  - previsto da semana;
  - realizado;
  - 3 itens da Escala.
- **Nenhum lançamento de teste em PROD.** O apontamento é validado pelo primeiro lançamento real do turno seguinte.

## 8. Critérios de interrupção (reverter imediatamente)
- Qualquer alerta ≠ 0 no `04-turno-validacao.sql`.
- Erro de permissão (42501, AUTZ, "permission denied") novo nos logs.
- Operador que não consegue lançar.
- Número diferente do registrado antes.
- Valor em R$ visível para um perfil sem Financeiro.

## 9. Validação durante o turno (dia seguinte a cada publicação)
- Verificações às 09:00, 13:30 e 16:30, com `acompanhar-autorizacao.ps1`, `04-turno-validacao.sql` e os logs do Supabase.
- Comparar o volume de lançamentos com a média dos 5 dias úteis.

## 10. Responsáveis e ações
| Quem | O quê |
|---|---|
| Mikael | Autorizar cada passo 🔒; homologar o tablet (roteiro em `ROTEIRO-TABLET.md`) ou designar quem faça; avisar a produção do horário |
| Claude Code | Backup, merge/PR, deploy autorizado, validação de integridade, smoke, monitoramento do turno e reversão, se algum critério for atingido |
