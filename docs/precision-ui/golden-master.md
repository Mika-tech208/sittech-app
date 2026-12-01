# Golden master dos motores de cálculo — Sittech Gestão

Criado em 01/12/2026 no worktree `chore/precision-ui-fase0` (produção, commit `a414a62`). **Nenhum arquivo existente foi alterado**; nada foi corrigido. O objetivo é congelar o resultado **atual** dos motores para que qualquer mudança futura (inclusive a migração de interface "Precision UI") mostre exatamente o que mudou nos números.

## Como rodar

```
npx vitest run src/__golden__
```

- Resultado esperado: **5 arquivos, 72 testes, 72 snapshots** (em `src/__golden__/__snapshots__/`).
- Se um snapshot divergir, o vitest mostra o diff campo a campo. **Não** atualizar com `-u` sem antes entender a diferença: diferença em número é mudança de regra de negócio até prova em contrário.
- Cópias diagnósticas das falhas preexistentes (fora da coleta padrão, de propósito): `npx vitest run --config src/__golden__/diagnostico/vitest.diag.config.ts` (ver `falhas-preexistentes.md`).

## Estabilidade verificada

| Execução | Resultado | Snapshots |
|---|---|---|
| 1ª (gravação) | 72/72 | 72 gravados |
| 2ª (`CI=true`, não grava) | 72/72 | idênticos (SHA-256 dos 5 `.snap` iguais) |
| 3ª (`CI=true`) | 72/72 | idênticos |
| Extra: processo com `TZ=UTC` | 72/72 | idênticos (o golden força o fuso da fábrica) |

## Tratamento do que não é determinístico

| Elemento | Tratamento |
|---|---|
| Hora atual (`new Date()` padrão em Desvios, Funcionários, Validação, Visão Geral) | Relógio falso (`vi.useFakeTimers({ toFake: ["Date"] })`) em **2026-12-02T13:47:00Z** = qua 02/12/2026 10:47 em São Paulo, e o mesmo instante passado explicitamente como `agora`/`hoje`. |
| Fuso horário (Produção Real usa hora local: janelas, tempo restante) | `_ambiente.ts` fixa `process.env.TZ = "America/Sao_Paulo"` antes de qualquer `Date`. A Escala já usa `Intl` com `America/Sao_Paulo` e não depende disso. |
| IDs (`Math.random` nas fábricas dos testes existentes) | Fábricas próprias com ids sequenciais (`ap-0001`, `pa-0001`…). Nenhum `Math.random` no golden. |
| `Map`/`Set` nos resultados | Convertidos por `plano()` em objeto/array ordenado por chave (só quando a ordem de inserção não faz parte do contrato). `calcularApontadoReal` mantém os valores; só a ordem das chaves é normalizada. |
| Alocações/alertas grandes da Escala (semanas reais) | Snapshot do **resumo** + **SHA-256** de `alocacoes`, `alertas`, `resumoSlots` e o `hashDaSaida` oficial do projeto. Qualquer byte diferente muda o hash; o resumo mostra onde. Nos cenários sintéticos pequenos a saída é gravada **inteira**. |
| `pdf.ts` (data "gerado em") e `produtos/imagem.ts` (`Date.now()`) | Fora do escopo (texto/IO, não motor de cálculo). |
| Floats | Gravados **sem arredondar** (ex.: `624.9999…` vira `624` por `Math.floor`): o golden registra a precisão real que a tela recebe. |

Nada foi mascarado: nenhum campo numérico foi removido ou arredondado. Única omissão: o objeto `produto` (cadastro) repetido dentro de cada linha de `calcularAlocacaoSemanal` — o cadastro já está fixo na entrada.

## Cenários por arquivo

### `previsaoCapacidade.golden.test.ts` (11 testes) — Previsão semanal × capacidade
Entrada: 6 períodos reais (M1–M3 1,6/1,6/1,52 h; T1–T3 1,33 h), 5 dias, máquinas R1, R2 (Rosquear), P1 (Parafusar), E1 (Embalar), X9 inativa; produtos pA (Rosquear→Parafusar→Embalar, R$ 0,25), pB (Rosquear→Embalar, R$ 0,40), pSemRoteiro.

| Cenário | Funções | O que congela |
|---|---|---|
| Parâmetros de tempo | `calcularPeriodosComDuracao`, `calcularHorasPorDia`, `calcularDuracaoMediaPeriodo`, `calcularHorasPorMaquinaSemana`, `tempoPorPecaEtapa` | duração de cada período, horas/semana, tempo por peça de cada etapa |
| normal (cabe com folga): pA 20.000 + pB 8.000 | `calcularHorasPorMaquina`, `calcularAnaliseCapacidadeSemanal`, `calcularCapacidadeMaximaSemana`, `calcularUsoPorMaquina`, `calcularViabilidadeItem`, `calcularCapacidadeMaximaProduto`, `calcularAlocacaoSemanal`, `calcularObservacoesSetup`, `calcularFuncionariosNecessarios/TotalSemana`, ajuste p/ capacidade | % por máquina (sem teto), status, gargalos, atingível, **Possível** por item, R$ máximo, máquina limitante, períodos manhã/tarde, alocação greedy por lucro/hora, quantidades ajustadas |
| gargalo na Parafusadeira: pA 60.000 | idem | Possível reduzido (60.000 → 40.500), déficit em horas, re-análise após ajuste |
| máquina compartilhada disputada (R2): pA 45.000 + pB 30.000 | idem | divisão proporcional à folga, redução proporcional dos dois itens |
| etapa sem máquina + produto sem roteiro | idem | etapa sem seleção = "sem restrição"; item sem roteiro mantém o previsto |
| mesmo produto em dois itens | idem | agregação por produto e capacidade compartilhada |
| sem itens | idem | `temDados=false`, listas vazias |
| máquina indisponível (R2) | `calcularCapacidadeInicialPorMaquina`, `calcularAlocacaoSemanal` | capacidade inicial sem R2 e alocação resultante |
| seleções inválidas | `encontrarSelecoesInvalidas` | máquina de outra operação/inativa |
| resumo e histórico (Realizado manual) | `calcularResumoSemana`, `calcularHistoricoSemanas` | R$ previsto/realizado/% por semana |
| dias e equipe produtiva (semana 30/11) | `diasProdutivosPadrao`, `resolverDiasProdutivos`, `resolverEquipeProdutiva`, `resumirEquipe` | dias seg–sex, equipe (inativo fora) |

"Ajustar para capacidade" é lógica da tela (`PrevisaoSemanalPage.aplicarAjusteCapacidade`); o golden usa uma **réplica literal** (quantidade := `maximoPossivel` do item), documentada no próprio teste.

### `previsaoAndamento.golden.test.ts` (6 testes) — andamento, encerrado, excedente, N/A
Entrada: linhas agregadas da RPC de apontado real para pA (final coerente 18.000 + etapas intermediárias + 700 ambíguas por roteiro alterado), pB (9.500 > previsto 8.000 = **excedente**), pC (empate na última ordem = ambíguo), pD (sem roteiro), pE (**encerrado**: meta original 10.000, produziu 3.000; encerramento reaberto de pB é ignorado), pF (previsto 0 = % N/A), pZ (apontado sem previsão).

| Cenário | Funções | O que congela |
|---|---|---|
| apontado real | `calcularApontadoReal`, `totalApontadoReal` | só última etapa coerente conta; ambíguos reportados |
| semana em vigência | `aplicarEncerramentosAosItens`, `lerEncerramentos`, `previstoOriginal/OperacionalDoItem`, `calcularProdutosProgramados`, `calcularResumoProgramacaoPecas`, `calcularProdutosNaoPrevistos`, `metodologiaDaSemana` | Previsto/Possível/Apontado/Falta/Excedente/%/R$/cancelado por item; distribuição do apontado entre dois itens do mesmo produto |
| apontado indisponível | idem com mapa `null` | todos os campos dependentes = `null` (nunca 0) |
| rotas alternativas | `comPossivelIndisponivel` | Possível = `null`, total Possível = `null` |
| legado (< 26/10) | `calcularProdutosProgramadosLegado`, `calcularResumoProgramacaoPecasLegado`, `calcularProdutosNaoPrevistosLegado` | Realizado manual |
| histórico | `calcularHistoricoSemanal` | metodologia por semana; semana sem apontado carregado = `null` |

### `custosProdutoCanonico.golden.test.ts` (10 testes) — custos, margem, lucro/hora, rotas
Entrada: 6 funcionários (1 inativo, com VT/VR/INSS), custos fixos (1 inativo), 8,8 h × 25 dias; produto canônico Conector 3/4" com o **modelo real de PROD** (`produto-canonico/__tests__/fixture.ts`, importado sem alteração), produto linear, produto com prejuízo, sem roteiro e valor 0.

| Cenário | Funções | O que congela |
|---|---|---|
| custo/hora | `calcularCustoHoraEOperacoes`, `calcularCustoMensalFuncionario`, `calcularMetaFaturamento` (20% e 95% = inválida) | custo/hora empresa e por operação, rateio, meta mensal/semanal |
| margem por produto | `calcularIndicadoresProducao`, `calcularMargemProduto` | custo, margem R$/%, tempo, **lucro/hora** (inclusive prejuízo, valor 0, sem roteiro) |
| ordenação | `ordenarProdutosPorLucroHora`, `analisarIntegridadeRoteiro` | ordem e integridade |
| margem por rota | `roteiroDaRota`, `margemPorRota` | custo/margem/lucro-hora de cada rota × soma serial (errada) do roteiro inteiro; rota inativa |
| capacidade do produto único | `capacidadeProdutoUnico` | normal, sem M8, sem Rosqueadeira, sem nenhuma rota |
| viabilidade | `viabilidadeItemComRotas` | canônico × linear |
| divisão de demanda | `dividirDemandaPorCapacidade`, `itensParaAnalise`, `calcularHorasPorMaquina`, `calcularCapacidadeMaximaSemana` | divisão por rota, itens virtuais, horas por máquina sem carga dobrada, Possível |
| divisão lida do plano | `saidasDasRotas`, `divisaoEntreRotas` | peças por rota/dia; sem modelo/sem linhas = `temDados=false` |
| mapeamento | `producaoFinalBoa`, `demandaRestante`, `rotaDaMaquina`, `problemasDoModelo` | produção final, restante (nunca negativo) |
| N/A / indisponível | `indicadorOuIndisponivel`, `idsComRotasAlternativas`, `modeloTemRotasAlternativas`, `INDISPONIVEL` | sentinela e que o cálculo linear **nem roda** |

### `escala.golden.test.ts` (26 testes) — geração de escala
Entrada: `cenariosGolden()` do projeto (importado sem alteração): 5 semanas reais × N = 14/16/18, ausências, recursos indisponíveis, histórico de equidade, regeração com prefixo congelado, 3 sintéticos; mais 3 cenários pequenos próprios (2 etapas/3 pessoas; gargalo impossível; máquina indisponível a partir de 01/12 10:00 + ausência).

| Cenário | Funções | O que congela |
|---|---|---|
| cada cenário golden | `gerarEscala`, `hashDaSaida` (oficial), `analisarAtingibilidade`, `calcularCobertura`, `resumirPessoasComPosto` | hash oficial; nº de alocações, peças por pool, sem-posto por motivo, peças restantes, alertas por tipo, hashes; atingibilidade completa (status, faltas, valor em risco, diagnóstico global, por produto); % de cobertura |
| sintéticos pequenos | idem | resultado **completo** do motor, atingibilidade e cobertura completas |
| produção realizada | `visivelNoCorte`, `boasPorPool`, `restantePorPool` | só períodos ≤ corte e lançados até o corte; refugo e sem produção não somam; restante nunca negativo (excedente vira 0) |

### `producaoReal.golden.test.ts` (19 testes) — Produção Real
Entrada: `producaoRealFixture.ts` — 2 semanas geradas por fórmula (ref. 23–27/11; atual 30/11–02/12 até M2), R1/E1 (pA) e R2 (pB), 4 funcionários em rodízio, paradas manuais a cada 4º período, **queda de performance em R1**, **refugo 6% em R2**, **sem produção em R2** (falta de material / falta de operador) e **ocorrência em R1 01/12 atravessando M1→M2→M3** (M2 sem apontamento = trecho estimado). Previsão 30/11: pA 70.000, pB 20.000, Realizado manual 5.000.

| Cenário | Funções | O que congela |
|---|---|---|
| fixture | — | volume e 1º/último apontamento (garante entrada inalterada) |
| por apontamento | `calcularPerformance/Disponibilidade/Qualidade/OEEApontamento`, `calcularCapacidadePerdidaApontamento` | P, A, Q, OEE (sem teto), capacidade perdida; `null` em sem produção |
| resumo | `calcularResumoIndicadores`, `calcularPerformanceAgregada` | produção acabada (só última etapa, boas), processada, refugo, OEE semana atual × referência; vazio |
| agrupamentos/Pareto | `agruparPor*`, `calcularParetoParadas` | indicadores por dia/máquina/produto/operação/funcionário |
| textos | `formatarPercentualIndicador`, `formatarPecas`, `formatarMinutos`, `formatarBRLIndicador` | texto exibido (separado dos números) |
| economia | `calcularResumoEconomico`, `calcularEconomicoPorProduto`, `detectarPossivelRestricaoOperacional` | custo industrial, margem, restrição; versão com rotas alternativas (indisponível) |
| paradas | `calcularResumoParadas`, `calcularParetoParadasPorMetrica` (4 métricas), `calcularRecorrenciaParadas`, `calcularComparativoTendenciaParadas`, `calcularSemProducaoResumo`, `calcularImpactoEconomicoResumo`, `agruparParadasPorMaquina` | minutos, custo ocioso, capacidade perdida, valor não realizado, impacto estimado, tendência |
| ocorrência atravessando períodos | `agruparParadasPorOcorrencia` | 1 card, 3 segmentos (2 reais + 1 estimado), duração real pela janela, custo só do real |
| desvios | `calcularJanelaOperacional/Estrutural`, `gerarFilaDesvios` (com e sem rotas alternativas) | janelas no instante golden, **fila priorizada**, severidade, confiança, magnitude, evidências |
| funcionários | `gerarAnaliseFuncionarios` | amostras, baselines de pares, cobertura |
| validação da previsão | `calcularTempoRestanteSemana`, `gerarValidacaoPrevisao` (normal; R2 indisponível; sem apontamentos; rotas alternativas) | horas restantes, realizado oficial × produção acabada, capacidade teórica/provável, estado (atenção/inviável/indisponível_rotas), projeção e déficit |
| visão geral | `gerarVisaoGeralProducaoReal` (com previsão + ocorrência aberta; sem previsão; vazio; rotas alternativas), `recortarUltimos14Dias` | composição completa das faixas (saúde, situação da semana, maior déficit, atenções) |

## Domínios não cobertos (e por quê)

- **Simulação** (`escala/simulacaoRestrita.ts`, `escala/fluxo/simulador.ts`) e o **pipeline da sombra/corte** (`sombraCorte`, `fluxo/*`): já têm golden próprio no projeto (`fluxo/__tests__/golden.test.ts` com fixtures reais de PROD e `gerarEscalaAntes`); reproduzir aqui duplicaria sem ganho. A cobertura da equipe (`calcularCobertura`) está incluída.
- **Fechamento/relatório PDF da Escala, TV, Intelligence**: geração de texto/HTML/IO, não motor numérico; o relatório PDF tem data de geração.
- **Funções que leem banco** (`lerModelosCanonicos`, `lerGuardaProdutos`, RPCs): proibido acessar banco/rede; as entradas usadas são as formas já agrupadas que essas leituras devolvem.
- **WIP/adicional por etapa** (`adicionalWip`, `wipSaldo`, `sugestaoWip`): fora da lista pedida; cobertos pelos testes existentes do projeto.
