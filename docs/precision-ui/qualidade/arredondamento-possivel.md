# Arredondamento do "Possível" da Previsão — float × fração legítima

Data: 02/12/2026 · worktree `chore/precision-ui-fase0` · **nenhum código de produção alterado** · nada commitado · nenhum snapshot golden alterado.

## Conclusão em uma frase

O 624 do caso 14 é **erro de ponto flutuante**, não fração legítima: o valor matemático exato é **625** (inteiro). O `Math.floor` recebe `624.9999999999999` e corta 1 peça. Com os períodos reais da fábrica o defeito acontece em **~4% das configurações** (759 de 18.000 na varredura) e afeta o Possível da semana, a viabilidade do item ("consegue produzir até…"), o produto com rotas e, por consequência, o botão "Ajustar para capacidade" (grava `quantidade = maximoPossivel`).

## 1. Prova exata do caso 14

Insumos (fixture de `validacaoPrevisao.test.ts`): 3 períodos de 96 min (07:00–08:36, 08:36–10:12, 13:00–14:36), meta 100 por período em cada etapa, 1 máquina por etapa, 10 h restantes, 1000 peças previstas.

Aritmética racional (exata):

| grandeza | fórmula (código) | exato |
|---|---|---|
| duração do período | `minutos / 60` (`lib/calculations/periodos.ts:9`) | 96/60 = **8/5 h** |
| horas com meta | soma das durações (`tempoPorPecaEtapa`, `capacidade/calculations.ts:107-119`) | 24/5 h |
| tempo por peça | horas ÷ Σ metas | (24/5)/300 = **2/125 h** |
| horas necessárias | `quantidade × tempoPorPeca` (`calcularHorasPorMaquina`) | 1000 × 2/125 = **16 h** |
| razão da máquina | `H ÷ horasNecessarias` (`calcularCapacidadeMaximaSemana`) | 10/16 = **5/8** |
| Possível | `floor(quantidade × fatorItem)` (`calculations.ts:292`) | floor(625) = **625** |

O mesmo cálculo em double (valores reais, provados em `FLOAT-14 (origem)` e com a mantissa exata via BigInt):

| passo | double | observação |
|---|---|---|
| `96/60` | 1.600000000000000088817… (7205759403792794/2^52) | 1,6 não é representável; arredondado **para cima** |
| `d+d+d` | **4.800000000000001** (5404319552844596/2^50) | a soma cai 1 ulp **acima** do double mais próximo de 4,8 (`4.8` literal = 4.79999…98) |
| `/300` | 0.016000000000000004 | erro propagado |
| `1000×t` | **16.000000000000004** | 1 ulp acima de 16 |
| `10/h` | **0.6249999999999999** | 1 ulp abaixo de 5/8 |
| `1000×r` | **624.9999999999999** (5497558138879999/2^43) | `Math.floor` → **624** |

Origem: **a conversão de minutos para horas (`/60`) seguida da soma das durações dos períodos** em `tempoPorPecaEtapa`. Não há eficiência nem multiplicação por 60 envolvida; as divisões seguintes (÷ metas, ÷ horas necessárias) só propagam o erro. Contraprova no teste: com `4.8` literal a mesma conta dá 625.

Nota sobre o teste existente: o caso 14 espera **1000** porque supõe períodos de 1 h; com períodos de 1,6 h a regra dá **625** (ver `testes-corrigidos.md`). Mesmo com a proposta aplicada ele continua reprovado (simulado: "expected 625 to be 1000"), então o teste também precisa de ajuste (625) — decisão separada.

## 2. Casos de teste (`src/__golden__/arredondamento.investigacao.test.ts`)

Roda na suíte padrão (17 `it` + 2 `it.fails` que provam o defeito). Tabela: `DIAG_ARREDONDAMENTO=1 npx vitest run src/__golden__/arredondamento.investigacao.test.ts --silent=false`.

"Exato" = oráculo racional em BigInt a partir dos mesmos inteiros (minutos, metas, quantidades). Propostas aplicadas trocando `Math.floor` só durante a chamada da função real.

| caso | classe | exato (racional) | bruto antes do floor | exato⌊⌋ | **atual** | A abs 1e-9 | B rel 1e-9 | C 6 casas |
|---|---|---|---|---|---|---|---|---|
| INT | inteiro exato | 1000 | 1000 | 1000 | 1000 | 1000 | 1000 | 1000 |
| FLOAT-14 | float | 625 | 624.9999999999999 | 625 | **624** | 625 | 625 | 625 |
| FLOAT-01x3 (períodos de 6 min = 0,1 h) | float | 3 | 2.999999999999999 | 3 | **2** | 3 | 3 | 3 |
| FLOAT-FABRICA (períodos reais, meta 60, 5 dias) | float | 1800 | 1799.9999999999998 | 1800 | **1799** | 1800 | 1800 | 1800 |
| ACIMA (10^6 + 1 pç na mesma máquina) | fração legítima | 10^12/1000001 | 999999.0000009999 | 999999 | 999999 | 999999 | 999999 | 999999 |
| ABAIXO-LEGIT (o item de 1 pç) | fração legítima | 1000000/1000001 | 0.999999000001 | 0 | 0 | 0 | 0 | 0 |
| ABAIXO-LEGIT-1e6 (10^6 pç + 1 pç ultrarrápida) | fração legítima | 10^16/(10^10+1) | 999999.9998999999 | 999999 | 999999 | 999999 | **1000000 ✗** | 999999 |
| FRACAO (90 min, meta 100) | fração legítima | 2000/3 | 666.666… | 666 | 666 | 666 | 666 | 666 |
| ALTA-SEMANA (meta 33.334, 2·10^6 previstas) | float, 10^6 | 1000020 | 1000019.9999999999 | 1000020 | **1000019** | 1000020 | 1000020 | 1000020 |
| ALTA-PRODUTO (`calcularCapacidadeMaximaProduto`, 6 máq.) | float, 10^6 | 1800180 | 1800179.9999999998 | 1800180 | **1800179** | 1800180 | 1800180 | 1800180 |
| MULTI-ETAPA-FLOAT (3 etapas, gargalo etapa 1) | float | 625 | 624.9999999999999 | 625 | **624** | 625 | 625 | 625 |
| MULTI-ETAPA-LEGIT (metas 100 e 99, gargalo etapa 2) | fração legítima | 2475/4 | 618.7499999999998 | 618 | 618 | 618 | 618 | 618 |
| COMPARTILHADO (2 produtos na mesma máquina, soma) | float | 625+625 | 624.9999999999999 | 1250 | **1248** | 1250 | 1250 | 1250 |
| ROTAS (`capacidadeProdutoUnico`, 2 rotas, soma) | float | 625+625 | 624.9999999999999 | 1250 | **1248** | 1250 | 1250 | 1250 |
| VARREDURA (períodos reais, metas 1..6000, 1–3 máq.) | divergências do exato | — | — | 0 | **759 / 18.000** | 0 | 0 | 0 |

Leitura:
- Todo caso em que o atual diverge do exato é **float**; em nenhum caso o código atual arredonda para cima.
- Quando o valor exato é inteiro com períodos de duração "quebrada" (96, 91, 80 min…), o risco é alto. Observação: com máquina dedicada e meta em todos os períodos, o exato é sempre inteiro (= dias × Σ metas × nº de máquinas) — justamente o caso mais comum é o mais exposto.
- Rotas e recurso compartilhado **acumulam** a perda (1 peça por rota/item).
- O "bruto" da MULTI-ETAPA-LEGIT (618.7499999999998) mostra que o erro existe também em frações legítimas, mas lá ele não muda o resultado.

## 3. Propostas avaliadas (nenhuma aplicada)

| proposta | regra | corrige os casos float? | arredonda fração legítima para cima? | golden masters |
|---|---|---|---|---|
| **A** tolerância absoluta | `Math.floor(x + 1e-9)` | sim, todos (inclusive 10^6; a varredura zera) | só se a falta for < 1e-9 peça — nenhum caso real | **0 snapshots mudam** |
| B tolerância relativa | `Math.floor(x + 1e-9·max(1,|x|))` | sim, todos | **sim**: ABAIXO-LEGIT-1e6 (999.999,9999 → 1.000.000) — em 10^6 a janela vira 0,001 peça | 0 snapshots mudam |
| C 6 casas | `Math.floor(Math.round(x·1e6)/1e6)` | sim, todos | só se a falta for < 5e-7 peça | 0 snapshots mudam |
| D racional/minutos inteiros | refazer a cadeia em minutos/BigInt | sim (é o oráculo) | nunca | não simulável sem reescrever; inviável no caminho com 2+ máquinas por etapa (pesos de folga `max(0.01, …)` são float por natureza) |

Margem de A: o erro observado é de poucos ulps (≈1e-13 em 625, ≈2e-10 em 1,8·10^6). 1e-9 absoluto cobre até ~10^7 peças/semana com folga; acima disso (ulp ≈ 2e-9) A deixaria de cobrir — irrelevante para a fábrica. A também é o padrão **já usado no próprio código** (Escala: `sugestaoWip.ts:87/98/105`, `sugestaoAdicional.ts:87/110`, `forecastBuffer.ts:641`, `planejadorFuturo.ts:156` com 1e-6, `atingibilidade.ts:270` com `ceil(x - 1e-9)`).

Impacto nos golden masters (simulação, sem tocar no código real):
`CI=true ARREDONDAMENTO_PROPOSTA=<A_abs1e9|B_rel1e9|C_6casas> npx vitest run --config src/__golden__/diagnostico/vitest.arredondamento.config.ts`
— o setup (`src/__golden__/diagnostico/arredondamento.setup.ts`) envolve as funções exportadas de `capacidade/calculations`, `produto-canonico/capacidadeRotas` e `validacao-previsao/capacidadeProvavel`, trocando `Math.floor` durante cada chamada (inclusive quando chamadas por outros módulos).
- Resultado A, B e C: **6/6 arquivos, 74/74 testes passam — nenhum número golden muda**.
- Sentinela `Z_sentinela` (`floor(x+0,5)`): 9 testes reprovam → a simulação de fato alcança os motores.
- Mesma simulação nos testes unitários dos motores (`ARREDONDAMENTO_INCLUDE=…capacidade, produto-canonico, validacao-previsao, previsao`): só o caso 14 continua reprovado, agora com **625** (esperava 1000).

## 4. Recomendação

**Proposta A — `Math.floor(x + 1e-9)`**, num helper único (ex.: `pecasInteiras(x)` em `src/lib/calculations/`), aplicado só onde um valor de **capacidade em peças** vira inteiro:

1. `src/features/capacidade/calculations.ts:292` — `calcularCapacidadeMaximaSemana` (Possível da semana; alimenta "Ajustar para capacidade" e a capacidade teórica da Validação da Previsão).
2. `src/features/capacidade/calculations.ts:361` — `calcularCapacidadeMaximaProduto` (viabilidade do item: "consegue produzir até…", "faltam …").
3. `src/features/capacidade/calculations.ts:528` — `calcularAlocacaoSemanal` (`maxPecas` da alocação sugerida; mesmo padrão).
4. `src/features/produto-canonico/capacidadeRotas.ts:44` e `:48` — capacidade por rota e do trecho comum.
5. `src/features/producao-real/validacao-previsao/capacidadeProvavel.ts:280` — capacidade provável (mesma forma; produto de fatores observados).
6. `src/features/escala/atingibilidade.ts:279` — `reduzir_quantidade` (opcional, mesma natureza).

Não mexer: `Math.floor` de divisões inteiras de períodos (`calculations.ts:50,53,59,318,329,438`), `:551` (`maquinasIntegrais`, exibição), formatação de horas/minutos, sorteios/hash da Escala, `desdobrarPrevisao.ts:15` (já fecha a soma exata com o resto), `linhas.ts:37` (entrada digitada).

Por que não B: é a única que arredonda indevidamente uma fração legítima nos testes. Por que não C: equivalente a A na prática, porém mais opaca e com custo de `Math.round(x·1e6)`. Por que não D: correta, mas exige reescrever a cadeia (minutos inteiros e pesos de folga), com risco maior que o benefício.

Impacto esperado: +1 peça (e o R$ correspondente) onde hoje o Possível perde uma por arredondamento; nenhum golden muda; o teste caso 14 continua precisando de ajuste do esperado para 625. **Exige autorização** (código de produção, Previsão em PROD).

## Arquivos desta investigação

- `src/__golden__/arredondamento.investigacao.test.ts` (novo, coletado pela suíte; não altera nada)
- `src/__golden__/diagnostico/arredondamento.setup.ts` e `vitest.arredondamento.config.ts` (novos; só rodam com a config própria)
