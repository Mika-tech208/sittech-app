# Consolidação da Fase 5 + Fase 6 (DEV) — relatório executivo (03/12/2026, 21:30)

**Nada do redesign foi publicado.** Produção = main `f10e322` (V15-1 + app V15 + Início protegido). A V15-4 não foi aplicada.

## Branches (todas locais, sem push)
| Frente | Branch | Tip | Base |
|---|---|---|---|
| Integração redesign × main | `feat/precision-ui-integracao` | 988cc99 | origin/main f10e322 |
| Produtos (refino) | `feat/precision-ui-produtos-refino` | f5a378e | 988cc99 |
| Previsão (refino) | `feat/precision-ui-previsao-refino` | 635c457 | 988cc99 |
| Capacidade (refino) | `feat/precision-ui-capacidade-refino` | 775d104 | 988cc99 |
| Escala (Fase 6) | `feat/precision-ui-escala` | e0f0886 | 988cc99 |
| Apontamento (Fase 6) | `feat/precision-ui-apontamento` | 1f22323 | 988cc99 |
| Segurança: ajustes E1/E2 | `sec/v15-ajustes` | 2bd0796 | origin/main |
| Segurança: R2 | `sec/r2-custos-historico` | 7c83c9c | origin/main |
| Correção: Analisar cobertura | `fix/previsao-analisar-cobertura` | 6ac0e77 | origin/main |
| Correção: Histórico semanal | `fix/previsao-historico-semanal` | 17d1c3d | origin/main |

Versões anteriores preservadas (previsao 6f8ec78, capacidade e6a8775, produtos 5201c55, navegacao 2edccfb).

## Resultados
| Módulo | Conteúdo × base | Gravações | e2e | Protegidos tocados | GO/NO-GO (DEV) |
|---|---|---|---|---|---|
| Integração | idêntico à main (diferenças só visuais / V15 / #34, documentadas) | — | todas as suítes; vitest 14 falhas preexistentes | 16 de apresentação | **GO** |
| Produtos | idêntico | CRUD/pausa/foto ok | 10/10 + 9/9 | 0 | **GO** (aprovação visual) |
| Previsão | idêntico em 12 cenários | ok; simulação 0 escritas antes de aplicar | 21/21 ×3 + 5/5 | 1 (JSX) | **GO**; tabela integrada = decisão |
| Capacidade | números idênticos (só pontuação pt-BR) | ok | 18/18 | 1 (2 linhas) | **GO** |
| Escala | idêntico | 11/11 blocos iguais; 409/503 preservados | 7/7 + 10/10 + antiga 8/8 | 4 mistos (apresentação) | **GO** (validar no tablet real) |
| Apontamento | idêntico, mesma ordem | 12 fluxos iguais; duplo toque = 1 linha | 40/40, toque 5/5 | 2 mistos (apresentação) | **GO condicionado**: validar em tablet real na fábrica |
| Correção Analisar cobertura | — | — | unit 4/4, e2e 3/3 ×3 | — | **GO para publicar** com autorização (defeito ativo em PROD, semana 23/11) |
| Correção Histórico semanal | — | — | unit 5/5, e2e 0/12 "—" | — | **GO para publicar** com autorização |
| V15-4 | — | — | 16/16 compatibilidade | — | **Aguarda** turno de 04/12 + autorização |
| R2 | — | — | 41/41 | — | **Aguarda** decisão (afeta 2 operadores) |
| sec/v15-ajustes | — | — | 6/6; admin idêntico em 41 telas | — | **Aguarda** autorização (0 contas afetadas hoje); `next build` ainda não rodado |

Comuns a todas: tsc 0 erros, `next build` ok (exceto o apontado), golden dos motores 74/74, nenhuma referência regravada automaticamente.

## Decisões necessárias
1. Previsão: **tabela única por produto** (V5), ganho de ~400 px, que exige juntar 2 componentes (protótipo).
2. Produtos: **roteiro compacto com "mostrar mais"**, que muda a interação (proposta com 12 capturas).
3. Apontamento:
   - manter ou retirar a contagem visual nova "N paradas agora";
   - registro: a legenda diz "Pendentes primeiro", mas a ordem é alfabética (comportamento preservado).
4. Publicação das 2 correções funcionais (recomendado: Analisar cobertura primeiro).
5. V15-4 após o turno de 04/12; R2; sec/v15-ajustes.
6. Capacidade: sobrecarga "34,9 h de 34,9 h · 100%" vem do arredondamento #34 do motor. A tolerância no motor seria uma tarefa separada.

## Riscos
- Validação em tablet real com luz de fábrica (Apontamento e Escala).
- O cabeçalho fixo de Produtos exigiu uma regra local, porque o CSS global impede o sticky. A correção global é uma tarefa separada.
- A ordem dos itens da Previsão depende da ordem física no banco (o hook não ordena). A correção é uma tarefa separada.
- Antes de publicar o redesign: regravar com aprovação as referências e2e afetadas pela pontuação pt-BR e pela V15.

## Evidências
- 20 imagens principais enviadas no chat.
- ZIP com 620 imagens: `C:\dev\Sittech-Fase5b-Fase6-evidencias.zip`.
- Documentos por módulo em `fase5b/`, `fase6/`, `integracao/`, `correcoes/` e `seguranca/AUDITORIA-PERFIS-POS-V15.md`.
