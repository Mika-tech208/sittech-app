# Falhas preexistentes — investigação (sem alterar nada)

Data: 01/12/2026. Worktree `chore/precision-ui-fase0` (commit `a414a62`). Linha de base: 14 testes falhando (`docs/precision-ui/evidencias/vitest-linha-de-base.json`). Este documento trata das **8 falhas** em 4 arquivos de Produção Real. As outras 6 (relatórios por caminho Windows; evals do Intelligence) não foram investigadas aqui.

## Conclusão

**As 8 falhas são defeitos preexistentes dos próprios testes (entrada ou expectativa erradas). Nenhuma depende de data/hora, fuso ou da máquina.** Elas falham desde o commit em que cada teste foi criado.

## Como foi verificado

1. **Fuso horário**: o arquivo original rodado com `TZ=America/Sao_Paulo` e com `TZ=UTC` → as mesmas 8 falhas.
2. **Relógio fixo**: cópias fiéis em `src/__golden__/diagnostico/*.diag.ts` (idênticas ao original + relógio falso na data de criação do teste) → as mesmas 8 falhas, mesmos valores.
   Rodar: `npx vitest run --config src/__golden__/diagnostico/vitest.diag.config.ts` (fora da coleta padrão para não deixar o golden vermelho).

   | Cópia | Relógio fixado em | Resultado |
   |---|---|---|
   | desvios.diag.ts | 2026-09-03T23:26:57Z (criação, `ccfc3a2`) | 1 falha (caso 13) |
   | funcionarios.diag.ts | 2026-09-03T23:58:05Z (`465d7b4`) | 2 falhas (casos 3 e 7) |
   | validacaoPrevisao.diag.ts | 2026-09-04T01:27:28Z (`c9dc43c`) | 4 falhas (14, 17, 39, 40) |
   | visaoGeral.diag.ts | 2026-09-04T11:12:22Z (`1ba37a3`) | 1 falha (11/12) |

3. **Código da época**: o projeto foi extraído (`git archive`, só leitura) nos commits de criação de cada teste e no último commit que tocou dois deles (`f176d5c`, 09/09), em pasta temporária fora do repositório, e os testes rodaram contra o código daquela época → **as mesmas falhas já existiam no dia em que os testes foram escritos**.

Observação: os testes já passam datas fixas às funções (`new Date(2026, 8, 3)` etc.); o `new Date()` padrão dessas funções não é usado por eles.

## Causa de cada falha

| Arquivo / caso | Valor obtido × esperado | Causa | Classificação |
|---|---|---|---|
| funcionarios — caso 3 (<100 min) | `suficiente=true` × `false` | o helper `nPeriodos` do teste sobrescreve `duracaoPeriodoHorasVigente: 1` **depois** de aplicar o override 0,1 h → a amostra tem 300 min, não 30 | defeito do teste (fixture) |
| funcionarios — caso 7 (<60 min) | `true` × `false` | mesmo helper (180 min em vez de 18) | defeito do teste (fixture) |
| validacaoPrevisao — caso 17 (<100 min) | `true` × `false` | mesmo padrão de helper `nPeriodos` | defeito do teste (fixture) |
| validacaoPrevisao — caso 39 | Performance 112,22 × 110 | o comentário do teste calcula Performance com peças **boas** (99/90); o motor oficial usa peças **produzidas** (101/90 = 112,2%), fórmula de `calcularPerformanceAgregada` | defeito do teste (expectativa ≠ regra oficial) |
| validacaoPrevisao — caso 40 | 121,21 × 120 | idem (produzida = boa/0,99) | defeito do teste (expectativa ≠ regra oficial) |
| validacaoPrevisao — caso 14 | 624 × 1000 | o teste supõe meta "por hora"; a meta é **por período** (1,6 h) → 10 h permitem 625 peças. Além disso, `tempoPorPeca = 4,8/300 = 0,016000000000000004` e `Math.floor(10/0,016…) = Math.floor(624,99999…) = 624` | defeito do teste **e** achado de precisão no motor (ver abaixo) |
| desvios — caso 13 | nenhum desvio de fluxo × 1 esperado | a etapa 2 do teste tem `minutosParados = 60` em período de 60 min → tempo produtivo 0 → Performance `null` (não conta como sinal "performance baixa"). Só 1 sinal (menor produção) < mínimo de 2 | defeito do teste (fixture) |
| visaoGeral — caso 11/12 | `maiorDeficit = null` × produto 1 | o teste não tem apontamentos → capacidade provável indisponível → `deficitProjetado = null` (regra: sem amostra, sem projeção) → nenhum "maior déficit" | defeito do teste (expectativa ≠ regra "sem amostra não projeta") |

## Achado de precisão (não corrigido)

`calcularCapacidadeMaximaSemana` (`src/features/capacidade/calculations.ts`) faz `Math.floor(it.quantidade * fatorItem)` e `calcularCapacidadeMaximaProduto` faz `Math.floor(maxPecas)` sem tolerância. Quando a divisão em ponto flutuante dá 624,9999999999999 em vez de 625, a tela mostra **1 peça a menos** no "Possível". Isso está registrado como está no golden (nenhum arredondamento foi mascarado). Decidir se vale corrigir é escolha de negócio — não foi alterado.

## Recomendação

Corrigir os 4 arquivos de teste (helper `nPeriodos` respeitando o override; expectativas de Performance com produzidas; meta por período no caso 14; fixture do caso 13; caso 11/12 com apontamentos suficientes) é trabalho separado, que **não** muda código de produção — exceto se a decisão sobre o `Math.floor` for corrigi-lo.
