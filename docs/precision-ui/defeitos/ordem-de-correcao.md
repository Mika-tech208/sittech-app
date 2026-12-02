# Ordem recomendada de correção dos defeitos preexistentes

Diagnósticos e patches já prontos em `docs/precision-ui/defeitos/` (nenhum aplicado). Cada correção vai num PR próprio, **sem** mistura com redesign ou segurança, com o teste que reproduz o defeito invertido no mesmo PR.

| Ordem | Defeito | Por que nesta posição | Antes do piloto visual? | Prova de correção |
|---|---|---|---|---|
| 1 | **Custos mensais quebra ao abrir** (`f.nome.trim()` em custo fixo; `SittechApp.tsx:1350`, desde `45ff916`) | Tela inteira inacessível em PROD (14 custos fixos); correção de 3 linhas, risco mínimo | **Sim**: é bug de produção hoje e independe do redesign | `custosMensais.repro.test.tsx` (vitest) e `defeitos-preexistentes.e2e.ts` (Playwright) invertidos |
| 2 | **Excluir apontamento** visível à supervisão, mas o banco recusa | Regra correta: admin ou `producao_real_historico` (migrations e commits); corrigir a **tela**, não o banco | **Sim**: o piloto e a Fase 7 não podem reproduzir um botão que sempre falha | `fluxos-apontamento.e2e.ts` passa a esperar o botão ausente |
| 3 | **Reabrir período** oferecido a quem não tem `escala_fechamento` | Hoje latente (fechamento físico desligado em PROD); mesma natureza do item 2 | Recomendado junto com o item 2 (mesmo arquivo `ResumoApontamentoModal`) | teste de componente com perfil sem a permissão |
| 4 | **Testes preexistentes defeituosos** (14) | Não afetam usuários; limpam a linha de base. Corrigir o **teste** onde ele está errado (10), e a configuração dos 4 de relatórios | Não é bloqueador, mas recomendado antes da Fase 2 para "0 falhas" virar o critério | `npm test` sem falhas, sem mudar nenhuma expectativa de cálculo |
| 5 | Demais (auditoria inicial), em lotes pequenos | Sem urgência operacional | Não | — |

## Item 5, em detalhe

**Lote A, antes da tela correspondente ser redesenhada:**
- `/?aba=previsao` com variáveis inexistentes;
- "Exportar PDF" da Previsão gera .html;
- nome do PDF da escala diferente em 3 lugares;
- exclusões sem confirmação;
- formulários que limpam mesmo com erro;
- separador de milhar rejeitado.

**Lote B, decisões de regra que dependem de você:**
- margem da meta semanal (20% fixo × digitada);
- três regras diferentes de "última etapa" em empate;
- indisponibilidade de máquina tratada diferente entre Capacidade e Escala;
- `Math.floor` do "Possível";
- parada contada em dobro com vários lançamentos no período.

**Lote C, pequenos:**
- mensagem "perfil não encontrado" para usuário inativo, em vez de "inativo";
- senha mínima 4 × 6;
- sem "Esqueci minha senha";
- gatilho de `jornada_oficial_ausencias` com coluna inexistente.

## Recomendação

Os itens 1 a 3 são **pré-requisito do piloto visual**. A troca visual precisa reproduzir o comportamento atual, e reproduzir um botão que sempre falha ou uma tela que sempre quebra não faz sentido. O item 4 é recomendado e o 5 pode ser tratado depois.
