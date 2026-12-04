# Fase 6 aprovada → refinos + Fase 7 (DEV) — relatório executivo (04/12/2026)

**Nada do redesign foi publicado.** Produção = main `f10e322` (V15-1 + app V15). V15-4, R2 e `sec/v15-ajustes` não aplicados. Nenhuma flag alterada. Nenhum push.

## 1. Branches (todas locais)
| Frente | Branch | Tip | Base |
|---|---|---|---|
| Produtos — roteiro recolhível | `feat/precision-ui-produtos-refino` | 80c413a | 988cc99 |
| Previsão — tabela integrada | `feat/precision-ui-previsao-refino` | 0b2129c | 988cc99 |
| Capacidade — "100% no limite" | `feat/precision-ui-capacidade-refino` | eeed609 | 988cc99 |
| Escala — refino | `feat/precision-ui-escala` | a9d4a6d | 988cc99 |
| Apontamento — refino | `feat/precision-ui-apontamento` | 2de3b3a | 988cc99 |
| Fase 7 A (Início) + C (financeiro) | `feat/precision-ui-fase7-financeiro` | 27e664c | 988cc99 |
| Fase 7 B (produção) | `feat/precision-ui-fase7-producao` | 9b9f7ad | 988cc99 |
| Fase 7 D (cadastros) | `feat/precision-ui-fase7-cadastros` | 796051a | 988cc99 |
| Fase 7 E (operação) | `feat/precision-ui-fase7-operacao` | 371df49 | 2de3b3a |
| Segurança: ajustes E1/E2 | `sec/v15-ajustes` | 8ef7510 | origin/main |
| Segurança: R2 | `sec/r2-custos-historico` | 7c83c9c | origin/main |
| Correção: Analisar cobertura | `fix/previsao-analisar-cobertura` | 6ac0e77 | origin/main |
| Correção: Histórico semanal | `fix/previsao-historico-semanal` | 17d1c3d | origin/main |

Integração pendente: as branches da Fase 6/7 ainda não foram mescladas em `feat/precision-ui-integracao`. Conflito previsto em `SittechApp.tsx` (A, C e D mexem nele).

## 2. Resultados (números reais, por frente)
| Frente | Conteúdo antes × depois | Gravações no banco | Interação | Protegidos tocados (só apresentação) | GO/NO-GO (DEV) |
|---|---|---|---|---|---|
| Produtos (refino) | 10/10 | ok (CRUD) | roteiro 6/6 | 0 | **GO** |
| Previsão (tabela integrada) | 21/21 ×3 + tabela 9/9 ×3 | 4 upserts + 1 encerrar idênticos; simulação 0 escritas | refino 5/5 ×3 | 4 (JSX) | **GO** |
| Capacidade (refino) | 19/19 | ok | 1920/1366/768/390 | 0 | **GO** |
| Escala (refino) | 7/7 | 11/11 blocos | 12/12 | 1 | **GO** — tablet real obrigatório |
| Apontamento (refino) | 40/40 | 9/9 | 5/5; 0 alvos < 56/64 px; paradas 1/1 | 1 | **GO condicionado** — tablet real obrigatório |
| A — Início | 26/26 (A+C) | — | — | 1 (SittechApp, JSX + inicializador equivalente testado) | **GO** |
| C — Financeiro | (acima) | 3/3, 21 estados | rede 24/24 | +1 (CustoHoraPage) | **GO**, se aprovado "sem Financeiro → —" também para o perfil só Custo por hora |
| B — Produção | 20/20 | (só leitura) | 21/21 | 5 páginas (JSX) | **GO** |
| D — Cadastros | 43/43 | 23/23 retratos (20 fluxos) | — | 3 (JSX) | **GO** |
| E — Operação | 52/52 | 12/12 | 0 de 308 alvos < 56 px (antes 59) | 3 (JSX) | **GO** — tablet real |

Comuns: tsc 0 erros, `next build` ok, golden 74/74, vitest só as 14 falhas preexistentes (ver `qualidade/divergencia-testes-unitarios.md`), nenhuma referência regravada automaticamente (as alterações de harness estão justificadas em cada doc).

## 3. Inventário e preservação
- `fase7/INVENTARIO-25-MODULOS.md`: 25 itens de menu + Minha conta + Intelligence; nada sumiu para quem tem permissão.
- `fase7/MATRIZ-PRESERVACAO-FASE7.md`: 167 itens (48 financeiros), checklist usado pelas frentes.
- Modo TV e Sittech Intelligence: sem alteração.

## 4. Segurança (turno de 04/12)
- Turno em `seguranca/TURNO-V15-04-12.md` (09h/10:36 ok; 13:30 e 16:30 a registrar).
- Pacote `seguranca/PACOTE-AUTORIZACAO-V15-4.md` pronto; R2 provado contra os 2 operadores reais (60/60).
- Erro preexistente encontrado: `escala_wip_modo` sem EXECUTE para service_role (rota `/api/escala/wip` responde `modoWip:false`). Correção separada, aguarda autorização.

## 5. Decisões pendentes do usuário
1. PV1 — bloqueio próprio nas telas legadas (Custos, Funcionários, Faturamento, Análise, Importar), hoje protegidas só no banco + menu.
2. Perfil só "Custo por hora" na aba Custos: "—" (recomendado) ou valores.
3. Tolerância de arredondamento no motor da Capacidade (selo "Sobrecarga" no 100% exato).
4. R2 (custos para Histórico sem Financeiro).
5. F1 — perfil só Capacidade não alterna máquina (0 contas hoje).
6. Testes: levar à main os 2 commits só de testes (`d235df5`, `021f89a`) que zeram as 14 falhas; confirmar caso 14 = 625.

## 6. Riscos e problemas preexistentes registrados (não corrigidos)
- Ordem de empates instável em Desvios/Paradas/Funcionários/Validação; receita por peça em Economia varia por carregamento (`economico.ts:183`).
- Edição de apontamento em 06/11 M3 aceita para os operadores sem REABRIR (igual antes e depois) — conferir se é efeito da regularização histórica.
- Gráficos ainda na paleta antiga; formatação numérica sem pt-BR em pontos do legado.
- Ações não exercidas: criar usuário/redefinir senha (dependem do Auth real), atraso em aberto, PDF/verificação/Modo TV não revisados visualmente (código intocado).
- Validação em tablet real na fábrica (Escala, Apontamento, Operação).

## 7. Evidências
- 44 capturas em `C:\dev\Sittech-Fase7\` (por módulo); ZIP `C:\dev\Sittech-Fase7-evidencias.zip`.
- Docs por frente: `fase7/frente-a-inicio.md`, `frente-b-producao.md`, `frente-c-financeiro.md`, `frente-d-cadastros.md`, `frente-e-operacao.md`; refinos em `fase5b/` e `fase6/`.
