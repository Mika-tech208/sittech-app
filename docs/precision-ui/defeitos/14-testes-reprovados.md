# As 14 falhas da suíte existente — revisão individual (Fase 1 / Frente D)

Data: 01/12/2026 · base `a414a62` · nenhum teste original foi editado; nenhuma expectativa mudou.

## Resultado da revisão

- **Correção de classificação:** as 4 falhas de `relatorios/__tests__/arquivo.test.ts` **não são de Windows**. A causa é o Vite reescrever `new URL("<literal>", import.meta.url)` no ambiente `jsdom` — comportamento que não depende do sistema operacional. Reclassificadas como **configuração/defeito do teste** (o teste usa um padrão que o ambiente de teste do projeto reescreve). Muito provavelmente falham também no Mac/Linux (não foi possível rodar num Mac aqui; o código do plugin não tem nenhum ramo por SO).
- As outras 10 classificações de `falhas-preexistentes.md` / `linha-de-base.md` foram **confirmadas**.
- Nenhuma das 14 é regressão funcional: todas falham desde o commit em que o teste foi criado.

## Evidência — relatórios (4)

1. Plugin `vite:asset-import-meta-url` (`node_modules/vite/dist/node/chunks/node.js`, Vite 8.2.2): aplica-se a `environment.config.consumer === "client"` (o ambiente `jsdom` do vitest 4) e troca **todo** `new URL('<literal>', import.meta.url)` por `new URL("/src/…", '' + import.meta.url)`. Não há ramo por sistema operacional.
2. Sonda `src/__golden__/diagnostico/urlprobe.diag.ts` (aprovada): a mesma URL montada **com variável** dá `file:///…/src/app/relatorios/page.tsx` e o arquivo existe; montada **com literal** dá `http://localhost:3000/src/app/relatorios/page.tsx`.
3. Isso explica exatamente o padrão das 4 falhas: `fonte(rel)` (variável) funciona; os 4 `new URL("…", import.meta.url)` literais quebram — `existsSync(http:…)` → `false` ("expected false to be true", 2 testes) e `readFileSync(http:…)` → "The URL must be of scheme file" (2 testes).
4. Cópia `src/__golden__/diagnostico/arquivo.diag.ts`: o original byte a byte, trocando **só** os 4 literais por `u(rel)` = `new URL(rel, pathToFileURL(<caminho do original>))` (+ imports relativos → `@/features/relatorios/…`, mesmo módulo) → **11/11 aprovados**. Todas as asserções de conteúdo continuam iguais, então o software atende ao que o teste quer verificar.
5. Código da época: `git archive 916a4d7` (commit que criou o teste, 26/10) rodado em pasta temporária → as mesmas **4 falhas**.

Rodar: `npx vitest run --config src/__golden__/diagnostico/vitest.diag.config.ts` (fora da coleta padrão).

## Tabela por teste

| # | Teste | Causa | Evidência | Classificação | Ação recomendada |
|---|---|---|---|---|---|
| 1 | relatorios › "o item do sidebar aponta para /relatorios…" | `existsSync(new URL("../../../app/relatorios/page.tsx", import.meta.url))` reescrito para `http:` → `false` | sonda + cópia 11/11 + `916a4d7` | Configuração / defeito do teste (**não** Windows) | trocar os literais por `fileURLToPath`/`path.resolve(__dirname, …)` ou `/* @vite-ignore */`; ou rodar o arquivo com `// @vitest-environment node` (ele não usa DOM). Só com autorização (edita teste existente) |
| 2 | relatorios › "a API do arquivo exige a mesma permissão…" | `readFileSync(new URL("../../../../supabase/migrations/…sql", import.meta.url))` → "must be of scheme file" | idem | idem | idem |
| 3 | relatorios › "relatório final automático aparece na lista…" | mesmo literal da migration | idem | idem | idem |
| 4 | relatorios › "VERIFICAR abre a página pública correta…" | `existsSync(new URL(".../verificar/[id]/page.tsx", import.meta.url))` → `false` | idem | idem | idem |
| 5 | intelligence/evals › caso 7 (id 24) | exige que a descrição de `get_downtime_analysis` não contenha "faturamento"; a descrição contém justamente a negação: "…Nunca converte capacidade perdida em faturamento — isso não é suportado." (`tools/getDowntimeAnalysis.ts:78`) | teste e descrição nasceram juntos em `45d295b` (08/09) → falha desde a criação | Defeito do teste (checagem por substring não distingue negação) | reescrever o critério (ex.: proibir promessa, aceitar frase de negação explícita). A descrição está correta e é proteção de segurança — **não** remover a negação |
| 6 | intelligence/evals › caso 8 (ids 34-36) | exige que nenhuma descrição contenha "roi"; `getEconomicSummary.ts:76`: "NUNCA suporta faturamento perdido, lucro perdido, ROI ou margem recuperável…" | idem `45d295b` | Defeito do teste | idem |
| 7 | desvios › caso 13 | etapa 2 com `minutosParados: 60` e `duracaoPeriodoHorasVigente: 1` (`desvios.test.ts:229`) → tempo produtivo 0 → Performance `null` → só 1 dos 2 sinais | cópia com relógio fixo + código da época (Fase 0) reproduzidas de novo hoje | Defeito do teste (fixture) | fixture com parada < 60 min |
| 8 | funcionarios › caso 3 | helper `nPeriodos` (`funcionarios.test.ts:42-45`) aplica `duracaoPeriodoHorasVigente: 1` **depois** do `...over` → amostra 300 min, não 30 | confirmado na leitura do helper + cópia diag | Defeito do teste (helper) | helper respeitar o override |
| 9 | funcionarios › caso 7 | mesmo helper (180 min em vez de 18) | idem | Defeito do teste (helper) | idem |
| 10 | validacaoPrevisao › caso 14 | teste supõe meta por hora; `PERIODOS` do teste têm 1,6 h (`validacaoPrevisao.test.ts:45-49`) → meta por período → 625; e `Math.floor(624,999…)` = 624 | cópia diag | Defeito do teste **+** achado de precisão (`Math.floor` sem tolerância, ver `falhas-preexistentes.md`) | corrigir expectativa; decidir à parte sobre a tolerância (regra de negócio) |
| 11 | validacaoPrevisao › caso 17 | mesmo padrão de helper `nPeriodos` (linha 33-35) | idem | Defeito do teste (helper) | helper |
| 12 | validacaoPrevisao › caso 39 | comentário calcula Performance com peças boas (99/90); `calcularPerformanceAgregada` (`indicadores/calculations.ts:205-221`) usa **produzidas** (101/90 = 112,2%) | leitura da fórmula + cópia diag | Defeito do teste (expectativa ≠ regra oficial) | expectativa com produzidas |
| 13 | validacaoPrevisao › caso 40 | idem (produzida = boa/0,99 → 121,2%) | idem | Defeito do teste | idem |
| 14 | visaoGeral › caso 11/12 | sem apontamentos → provável indisponível → `deficitProjetado = null` → sem "maior déficit" | cópia diag | Defeito do teste (regra "sem amostra não projeta") | fixture com amostra suficiente |

## Resumo da classificação

| Classe | Testes |
|---|---|
| Ambiente Windows | **0** (era 4 — reclassificado) |
| Configuração do ambiente de teste × padrão usado no teste | 4 (relatórios) |
| Defeito do teste (expectativa, fixture ou helper) | 10 (2 evals + 8 Produção Real) |
| Regressão funcional | **0** |

Regra mantida para as próximas fases: qualquer falha além destas 14 é regressão. Corrigir qualquer um destes testes altera um teste existente e precisa de autorização.
