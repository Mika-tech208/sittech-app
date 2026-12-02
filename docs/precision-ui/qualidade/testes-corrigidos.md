# Testes unitários preexistentes — correções (Fase 1 / Qualidade, Tarefa A)

Data: 02/12/2026 · worktree `chore/precision-ui-fase0` · nada commitado · **nenhum arquivo de produção alterado** (só `__tests__/*.test.ts`) · nenhum snapshot golden alterado.

Base do diagnóstico: `docs/precision-ui/defeitos/14-testes-reprovados.md`, `docs/precision-ui/falhas-preexistentes.md` e as cópias em `src/__golden__/diagnostico/`.

## Totais do `CI=true npx vitest run`

| Momento | Testes | Aprovados | Reprovados |
|---|---|---|---|
| Antes (início da tarefa) | 2561 | 2547 | **14** (as 14 preexistentes) |
| Depois | 2561 | 2558 | **3** |

Os 3 reprovados de "depois":

1. `validacaoPrevisao › caso 14` — **não corrigido de propósito** (ver abaixo: possível defeito do software).
2. `__linha_de_base__/permissoes.baseline.test.ts` — snapshot de linha de base "arquivos de UI que checam permissão".
3. `__linha_de_base__/defeitos/custosMensais.repro.test.tsx` — reprodução do defeito "Custos mensais lança TypeError".

Os itens 2 e 3 **não têm relação com esta tarefa**: passaram na rodada "antes" e passaram a falhar porque, durante a execução, entraram na branch os commits `681a4e0` (fix custos mensais), `0ea04f4` e `fd2d315` (permissões de apontamento). O teste de reprodução prova um defeito que agora foi corrigido, e o snapshot registra a lista de arquivos de UI que checam permissão, que mudou. Os dois são snapshots/linha de base — **não atualizei** (fora do escopo; precisa de decisão de quem fez esses commits).

## Tabela

| # | Teste | Causa (por que a expectativa antiga estava errada) | Mudança no teste | Regra oficial (código de produção) / evidência |
|---|---|---|---|---|
| 1–4 | `relatorios/__tests__/arquivo.test.ts` (4 testes: sidebar→/relatorios, API exige permissão, relatório final automático, VERIFICAR) | O Vite (plugin `vite:asset-import-meta-url`, ambiente jsdom) reescreve `new URL("<literal>", import.meta.url)` para `http://localhost/src/...`; `existsSync`/`readFileSync` recebem URL http e falham. Não é Windows. | Caminhos resolvidos pelo sistema de arquivos: `caminho(rel) = path.resolve(dirname(fileURLToPath(import.meta.url)), rel)`; os 4 literais e o helper `fonte` usam `caminho`. **Nenhuma asserção mudou** (mesmos caminhos relativos, mesmos `toContain`/`toBe`). | Sonda `src/__golden__/diagnostico/urlprobe.diag.ts`; arquivo isolado: 11/11 aprovados. |
| 5 | `intelligence/evals › caso 7 (id 24)` | Exigia que a descrição de `get_downtime_analysis` não contivesse "faturamento"; a descrição cita a palavra justamente para **negar**: "Nunca converte capacidade perdida em faturamento — isso não é suportado." | Critério novo `prometeTermo(descricao, termo)`: quebra a descrição em orações (`. ; ! ? —` ou quebra de linha); se uma oração cita o termo (palavra inteira) **sem** "nunca"/"jamais" antes dele na mesma oração, é promessa → falha. Verificação mantida (`prometeTermo(...) === false`) + autoverificação do critério no próprio teste (frase que promete → detectada; "Nunca inventa dados. Estima o faturamento perdido." → detectada como promessa). | `src/features/intelligence/tools/getDowntimeAnalysis.ts:78`. A negação é proteção de segurança e foi mantida. |
| 6 | `intelligence/evals › caso 8 (ids 34-36)` | Idem: proibia a substring "roi"/"lucro perdido"; `getEconomicSummary.ts:76` diz "NUNCA suporta faturamento perdido, lucro perdido, ROI ou margem recuperável". (Substring "roi" também pegaria palavras como "constroi".) | Mesmo `prometeTermo` para "roi" e "lucro perdido", com autoverificação ("Calcula o ROI e o lucro perdido." → promessa). | `src/features/intelligence/tools/getEconomicSummary.ts:76`. |
| 7 | `desvios › caso 13` | Fixture com etapa 2 `minutosParados: 60` em período de 1 h → tempo produtivo 0 → Performance não mensurável (`null`), então o sinal "Performance baixa" que o próprio comentário do teste pretende nunca existe; sobra 1 sinal < mínimo de 2. | `minutosParados: 10` (parada menor que o período). Performance = 20 / (100×50/60) ≈ 24% < 90% → 2 sinais, como o comentário descreve. Asserções iguais. | `src/features/producao-real/calculations.ts:31-32` (`calcularQuantidadeTeorica`: `tempoProdutivoMinutos <= 0 → null`); limiar em `indicadores/economico.ts` (`performancePct < LIMIAR_PERFORMANCE_BAIXA` soma sinal; mínimo 2 de 3). |
| 8 | `funcionarios › caso 3` | Helper `nPeriodos` aplicava `duracaoPeriodoHorasVigente: 1` **depois** do `...over`, anulando o override 0,1 h → amostra 300 min em vez dos 30 min do comentário. | Helper: `apontamento({ duracaoPeriodoHorasVigente: 1, ...over, ... })` (padrão 1 h, override do caso prevalece). | `src/features/producao-real/funcionarios/amostra.ts` (`minutosProdutivos = Σ duracaoPeriodoHorasVigente × 60`; `minutos < minMinutos → insuficiente`). |
| 9 | `funcionarios › caso 7` | Mesmo helper (180 min em vez de 18). | Mesmo ajuste do helper. | Idem. |
| 10 | `validacaoPrevisao › caso 17` | Mesmo padrão de helper `nPeriodos` (300 min em vez de 30). | Mesmo ajuste do helper. | Idem (`calcularFatorProvavelContexto` usa a mesma amostra). |
| 11 | `validacaoPrevisao › caso 39` | O comentário calculava Performance com peças **boas** (99/90 = 110%); a regra oficial usa peças **produzidas**, e a fixture (produzida 101) dava 112,2%. | Fixture ajustada à regra oficial mantendo os percentuais declarados: produzida = 90×1,10 = 99, refugo 2 → Q = 97/99 ≈ 98%. **Asserções iguais** (P≈110, A≈90, Q≈98, OEE≈97,02). | `src/features/producao-real/indicadores/calculations.ts:200-221` — `calcularPerformanceAgregada`: "Performance agregada = soma(produzida) / soma(teórica) × 100 … (regra confirmada)". É também a definição padrão de OEE (P usa total produzido; Q = boas/produzidas). |
| 12 | `validacaoPrevisao › caso 40` | Idem (produzida = boa/0,99 → 121,2%). | produzida = 98×1,20 = 117,6; boa = produzida×0,99. Asserções iguais (P≈120, A≈98, Q≈99, OEE≈116,42). | Idem. |
| 13 | `visaoGeral › caso 11/12` | Sem nenhum apontamento não há capacidade provável → `projecaoFinal`/`deficitProjetado = null` → não existe "maior déficit". A expectativa `toBeCloseTo(100000, -2)` supunha capacidade provável 0. | Fixture: histórico suficiente (5 períodos de 1 h por produto, semana anterior, dentro dos 14 dias) para os dois produtos. A asserção aproximada foi trocada pelo cálculo esperado exato da regra: `deficit = 100000 − capacidadeProvavelRestante(prod-1)` (via `gerarValidacaoPrevisao`, mesma função oficial) + `> 50000` (maior que o produto 2 inteiro). Mantidas: não nulo, `produtoId = prod-1`, `< 150000`. | `src/features/producao-real/validacao-previsao/index.ts:101-108` (sem insumos → `deficitProjetado: null`) e `:131-132` (`projecaoFinal = acabado + provável`; `deficit = max(0, previsto − projecaoFinal)`); `visao-geral/index.ts:95-104` (maior déficit = 1 item, nunca soma). |

## Não corrigido

| Teste | Por quê |
|---|---|
| `validacaoPrevisao › caso 14` (obtido 624, esperado 1000) | Duas causas sobrepostas. (1) Defeito do teste: supõe meta "por hora", mas a meta é **por período** (`tempoPorPecaEtapa`, `src/features/capacidade/calculations.ts:107-119`: horas dos períodos ÷ peças da meta); com períodos de 1,6 h, 10 h permitem **625**. (2) **Possível defeito do software**: o código devolve **624**, porque `4,8/300 = 0,016000000000000004` e `Math.floor(it.quantidade * fatorItem)` (`calculations.ts:292`) arredonda 624,9999… para baixo — 1 peça a menos no "Possível". Trocar para 625 continua falhando; trocar para 624 consagraria o erro de arredondamento; trocar a fixture para períodos de 1 h esconderia o caso. Pela regra da tarefa (qualquer dúvida → não alterar), **ficou como está**. Decisão de negócio pendente: aplicar tolerância (ex.: `Math.floor(x + 1e-9)`) no motor — exige autorização, é código de produção. |

## Arquivos alterados (só testes)

- `src/features/relatorios/__tests__/arquivo.test.ts`
- `src/features/intelligence/evals/__tests__/evals.test.ts`
- `src/features/producao-real/desvios/__tests__/desvios.test.ts`
- `src/features/producao-real/funcionarios/__tests__/funcionarios.test.ts`
- `src/features/producao-real/validacao-previsao/__tests__/validacaoPrevisao.test.ts`
- `src/features/producao-real/visao-geral/__tests__/visaoGeral.test.ts`

As cópias diagnósticas em `src/__golden__/diagnostico/` não foram tocadas (continuam reproduzindo o estado antigo, de propósito).
