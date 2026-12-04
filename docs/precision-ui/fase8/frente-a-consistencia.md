# Fase 8 · Frente A: correções de consistência aplicadas (Precision UI)

- **Data:** 04/12/2026. **Branch:** `feat/fase8-a-consistencia`, criada de `release/precision-ui-rc1` (`5e6656e`), worktree `.worktrees/f8-a`.
- **Fonte:** `docs/precision-ui/fase8/FRENTE-A-AUDITORIA.md` (branch `chore/precision-ui-fase0`, commit `7c1f270`).
- **Escopo:** só achados da categoria (1) fora das telas das outras frentes ([OEE], [DV], [MUR], [IFA]) e fora de `SittechApp.tsx`. Telas aprovadas: só defeitos comprovados.
- **Regras seguidas:** nenhum cálculo, hook, regra, permissão, API, payload ou texto de dado alterado; nada removido; nenhum alvo de toque reduzido; só tokens e componentes do Precision UI (`Metric`, `MetricGroup`, `Button`, `--px-*`).
- Linhas abaixo: `antes` = linha em `5e6656e`; `depois` = linha nesta branch.

## 1. Aplicados (17 achados: 16 de cat. 1, sendo PR4 parcial, + FP4 de cat. 2)

| ID | Arquivo:linha (antes → depois) | Antes | Depois |
|---|---|---|---|
| FP3 | `producao-real/funcionarios/components/ResumoEquipeCards.tsx:31 → :26` | Selo "Atenção" com a classe `critico` (vermelho) | Classe `atencao` (âmbar), como em Desvios e Validação |
| FP4 (cat. 2, exceção justificada) | `funcionarios/components/CardsSinais.tsx:40 → :40` | `polaridade === "atencao" ? "critico" : "atingido"` | `polaridade === "atencao" ? "atencao" : "atingido"`. Sem isso, FP3 deixaria "Atenção" âmbar no resumo e vermelho nos cards da mesma tela. Arquivo MISTO (leve), mas a linha fica na zona de apresentação (a partir de :31, segundo o manifesto). O diff é só a string da classe. Rótulo: `misto-revisado` |
| FP10 | `ResumoEquipeCards.tsx:20-41 → :21-27` | Grade `stx-capacidade-reais-*` com `style={{ marginTop: 12 }}` | `MetricGroup variant="bare"` + 4 `Metric`. As mesmas contagens, calculadas da mesma forma (linhas 9-12 sem mudança). A margem foi para `analise.css` (`.pxan-func-resumo`) |
| FP5 | `funcionarios/components/DetalheFuncionario.tsx:33-35,43,45,47,57-59,92 → :41-42,51,53,55,65-67,101` | `formatarPercentualIndicador` ("98.3%") ao lado do texto fixo "Meta oficial: 100,0%" | `formatarPercentualBR` (o embrulho da Visão geral: mesmo `toFixed(1)` e mesmo "N/A", só com vírgula). O formatador compartilhado (`indicadores/format.ts`) não foi tocado (T1 continua cat. 3) |
| FP6 | `DetalheFuncionario.tsx:57,59 → :65,67` (+ componente `Seta` em :16-18) | "→" lido pelo leitor de tela | `<span aria-hidden="true">→</span>` + `<span className="px-sr-only"> para </span>`. A parte da qualidade passou de *template string* para JSX, com o mesmo texto visível |
| FP8 | `DetalheFuncionario.tsx:96,121 → :105,130` | `<button className="stx-btn-secondary">` | `<Button variant="secondary">` (tamanho md, 36 px, igual à altura de antes; ≥ 44 px em toque pelo DS) |
| FP7 | `funcionarios/components/ListaFuncionarios.tsx:39 → :39-43` | Linha `div onClick` sem acesso por teclado | O nome virou `<button type="button" class="pxan-linha-btn" aria-label="Ver análise de …">`. O clique continua tratado pela linha (o evento do botão sobe até ela), então não há chamada dupla nem handler novo. **Sem `aria-expanded`:** o detalhe substitui a lista em vez de expandir a linha, e o atributo ficaria incorreto |
| FP9 | `producao-real/analise.css:236-248` (novo bloco no fim) | Selos de Funcionários só por cor | Glifos ▲ ◆ ● (os mesmos de Desvios) só no escopo `.pxan-funcionarios`. O escopo `.pxan` geral e a Validação (V7, [DV]) ficaram de fora de propósito. O mesmo bloco tem `.pxan-func-resumo` (FP10) e `.pxan-linha-btn` (FP7: botão com aparência de texto e foco `--px-focus`) |
| PA5 | `paradas/components/AnaliseParadasPorRecurso.tsx:48,50 → :48,50` | Seletor Máquina/Operação/Produto só com a classe `active` | `aria-pressed` + `role="group" aria-label="Agrupar paradas por"` |
| PA6 | `AnaliseParadasPorRecurso.tsx:27-33,58-65 → mesmas linhas` | Grade de `div` sem semântica de tabela | Papéis ARIA (`table` com nome, `row`, `columnheader`, `rowheader`, `cell`) na mesma marcação, sem mudar o visual. A troca por `DataTable` fica para quando a tela de Paradas for tocada |
| A10 | `producao-real/apontamento.css:69,73,75 → :69,73,75-77` | `#FFFFFF`/`#B42318`, hover `#C42A1E`, foco `#F4F4F1` | `var(--px-on-red)`/`var(--px-red)`, hover `color-mix(in srgb, var(--px-red) 90%, var(--px-on-red))`, foco `var(--px-console-ink)`. No tema claro o botão fica com as mesmas cores. No escuro passa a seguir o vermelho do tema, como `.stx-ap-btn-danger.solido` |
| A13 | `producao-real/EscolhaFluxoModal.tsx:21,23 → :25,27` | Cartão sem `role`/`aria-modal`/nome | `role="dialog" aria-modal="true" aria-labelledby={useId()}`, apontando para o título "O que aconteceu neste período?" |
| PV8 | `previsao/components/DiasEEquipeSemana.tsx:55 → :57` | `horasPorDia.toFixed(2)h` e `horasPorMaquinaSemana.toFixed(2)h` (ponto) | `fixoBR(n, 2)` (mesmo `toFixed(2)`, vírgula pt-BR) |
| PV9 | `previsao/previsao.css:305-307` → novo bloco `:311-314` | `.stx-icon-btn` com 32 px também em toque | `@media (pointer: coarse)`: `min-width/min-height: var(--px-touch-target)` (44 px), escopado em `.pxpv-root`. O desktop não muda |
| PR3 | `produtos/components/ImagemProduto.tsx:41 → :42` | "Fechar foto" com 40×40 px, `#1D1D1B`/`#fff` | 44×44 px, `var(--px-console, #1D1D1B)`/`var(--px-console-ink, #fff)`. A reserva mantém o valor antigo fora do escopo Precision |
| PR4 (parcial) | `ImagemProduto.tsx:48,50 → :49,51` | Legenda `#fff` e `rgba(255,255,255,.66)` | `var(--px-console-ink, #fff)` e `var(--px-console-ink-2, rgba(255,255,255,.66))`. Ver o véu na seção 2 |
| VG2 (4 arquivos de cat. 1) | `visao-geral/components/OcorrenciasAbertasCard.tsx:31`, `PrincipaisAtencoes.tsx:42`, `RecursoPressionadoCard.tsx:25`, `SaudeFabricaCards.tsx:57` | "→" no texto do botão, lido pelo leitor de tela | `<span aria-hidden="true">→</span>`. O texto visível continua igual |

## 2. Não aplicados (com motivo)

| ID | Motivo |
|---|---|
| A9 (`apontamento.css:37,41,58,59,62`) | Os elementos ficam no console escuro (`.pxap-console`) nos dois temas. Os tokens propostos (`--px-amber`, `--px-ink-3`, `--px-red`, `--px-amber-wash`) valem `#8F5200`/`#62625C`/`#B42318` no tema claro, e o contraste sobre o console cairia. `.pxap-console` não remapeia esses tokens (o `.px-console` do DS remapeia). Criar tokens próprios de console seria um sistema paralelo. Fica para decisão: remapear os tokens em `.pxap-console` como faz `.px-console`. `#33332F` (hover) também não tem token: `--px-console-2` é a própria cor de base e o hover sumiria |
| PR4 (véu) | `--px-scrim` vale `rgba(15,15,14,.55)` no claro, contra `.88` hoje. O visualizador de foto da tela aprovada ficaria bem mais claro, o que é mudança visual e não correção. O véu ficou como está |
| PR5 (miniatura de 28 px) | Exige mudar a marcação da miniatura (classe, `overflow`, raio na imagem). Essa marcação está congelada pela régua de DOM dos componentes protegidos da Previsão (`previsao/__tests__/tabelaIntegradaBase.test.tsx`, 4 snapshots). A tentativa foi revertida para não alterar expectativa de teste. Precisa de decisão para atualizar a régua |
| PR2 (`LinhaProduto.tsx:174`) | Não é defeito: "Excluir" já ganha o tom de perigo no hover e no foco (`produtos.css:109`, `.pxpr-ac--excluir`). Trocar para `variant="danger"` deixaria o botão vermelho o tempo todo, um redesign da tela aprovada |
| C2 (`financeiro-ui/componentes.tsx:107,109`) | Os botões ‹ › já têm `aria-label` ("Mês anterior"/"Próximo mês"), então o nome acessível está certo. O arquivo também é usado por Faturamento e Início ([IFA]), e mexer nele agora arrisca conflito com aquela frente |
| Capacidade `apresentacao.ts:38,47,49` (versões antigas com `toFixed`) | Para corrigir, seria preciso **remover** funções, e o pedido proíbe remover. Ficam registradas |
| VG2 em `SituacaoSemanaCard.tsx:80` e `ParadasResumoCard.tsx:44` | Categoria (2): arquivos MISTO. Não tocados |
| Cat. 1 em telas de outras frentes: P5, P7 [OEE]; D4, D5, D6, V3, V5, V6, V7 [DV]; R2, R3, M4 [MUR] | Pertencem às frentes donas |
| Linhas "1/2" (T10, T12, T13, T16, T17, T18, T20) e toda a categoria (2) | Exigem tocar arquivos MISTO. A única exceção é FP4, justificada acima |
| Categoria (3) (T1-T8, T11, T14, T21, PA8, PA9 etc., incluindo exclusões sem confirmação e `formatarPercentualIndicador`) | Fora do escopo por decisão do pedido |

## 3. Verificação

- `npx next typegen` ok; `npx tsc --noEmit` com **0 erros**.
- `eslint` nos 12 `.ts/.tsx` tocados: 4 erros `react/no-unescaped-entities` em `DetalheFuncionario.tsx:74,93`. Eles **já existem em `5e6656e`** (mesmo texto, antigas linhas 65 e 84) e ficaram fora desta mudança para não mexer em texto.
- `vitest run`: **14 falhas / 2.560 passam / 1 ignorado (2.575)**. São as 14 falhas preexistentes (relatórios 4, evals 2, funcionários 2, desvios 1, validação 4, visão geral 1). Nenhuma expectativa de teste foi alterada.
- Golden dos motores (`src/__golden__` de `chore/precision-ui-fase0`, copiado temporariamente e apagado depois): **6 arquivos / 74 testes passam**, sem snapshot gravado nem divergente.
- `next build`:
  - O Turbopack não aceita a junção de `node_modules` ("points out of the filesystem root"). Por isso a build foi feita com `next build --webpack`, como nas fases anteriores.
  - **A base `release/precision-ui-rc1` (`5e6656e`) não compila:** `SittechApp.tsx` importa `PrecisionRoot` e `archivo` duas vezes (linhas 66-67 e 79-80, sobra do merge da Fase 7). O `@ts-nocheck` esconde isso do `tsc`.
  - Para validar esta branch, as duas linhas duplicadas foram retiradas **só durante a build** e o arquivo foi restaurado logo depois (`git diff` vazio). Também foram usadas variáveis Supabase fictícias só no processo (`127.0.0.1:1`).
  - Resultado: compilou e gerou 43/43 páginas. **Pendência da RC1:** tirar o import duplicado em `SittechApp.tsx`. Isso é da frente [IFA]/integração, não desta frente.
- **Atualização depois do merge de `release/precision-ui-rc1` (`2d735c2`, com o `601ad04`, que corrige os imports duplicados, e a Frente B):**
  - O conflito em `analise.css` foi resolvido mantendo os dois blocos, primeiro o da Frente B e depois o da Frente A.
  - Testes repetidos sem nenhum ajuste temporário, com as mesmas variáveis Supabase fictícias só no processo:
    - `tsc`: 0 erros.
    - vitest: 14 falhas preexistentes / 2.560 passam.
    - golden: 74/74.
    - `next build --webpack`: ok, 43/43 páginas.
- Arquivos protegidos: o único MISTO tocado foi `CardsSinais.tsx` (1 linha, só a classe CSS, na zona de apresentação). Os outros `.tsx` tocados constam como "apresentação pura" em `motores-protegidos.md`, e os demais são `.css`. Nenhum `lib/`, hook, `calculations`, `format.ts`, API ou SQL foi alterado.
- **Não validado:** visual no navegador ou no tablet (fica para a homologação integrada). Os e2e não foram rodados (sem servidor). Os e2e de consistência (`e2e-producao/interacao.e2e.ts`) comparam classes `stx-capacidade-reais-*`/`stx-btn-secondary`, que em Funcionários passaram para `px-metric`/`px-btn`. Pode ser preciso ajustar a amostra desse e2e.
