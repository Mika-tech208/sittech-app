# Lint preexistente — classificação por risco real (Fase 1 / Qualidade, Tarefa B)

Data: 02/12/2026 · worktree `chore/precision-ui-fase0` · **nenhum código corrigido** (só classificação).

Como foi gerado: ESLint (config do projeto, `eslint.config.mjs`) via API Node sobre os 771 arquivos de `git ls-files '*.ts' '*.tsx' '*.js' '*.mjs' '*.cjs'` (a linha de comando com todos os arquivos estoura o limite do Windows). Resultado: **46 erros e 46 avisos** — os 46 avisos = 42 avisos de regra + 4 avisos de ferramenta (1 "arquivo ignorado", `docs/replanejamento-restrito/sim_restrito_2610.ts`, e 3 "diretiva eslint-disable sem uso"). Nenhum achado vem dos testes alterados na Tarefa A.

Coluna **Tipo**: classificação de `docs/precision-ui/mistos-risco.csv` quando o arquivo está lá (MISTO = tela que mistura UI com regra/consulta); senão: hook de dados, script, protótipo (fora do build).

## Resumo por gravidade (46 erros)

| Gravidade | Erros | Onde |
|---|---|---|
| ALTO | **0** | nenhum erro com risco comprovado de bug em produção (ver "Por que não há ALTO") |
| MÉDIO | **18** | 6 páginas com busca única por flag + deps suprimidas; DatePicker/MonthPicker (estado derivado de prop); CoberturaEquipe (reset do rascunho); EscalaProducaoPage (efeito com efeito colateral); useEscalaTv (refs/`Date.now` no render ×5); `any` em script ×3 |
| BAIXO | **28** | busca padrão em hooks (×7), memoização não preservada pelo React Compiler (×5), aspas não escapadas (×6), `require` em script (×5), `prefer-const` (×2), protótipo de design (×2), AccountModal (×1) |

Total: 0 + 18 + 28 = 46.

### Por que não há ALTO

- `set-state-in-effect` (19 erros): conferido um a um. Nenhum faz laço — todos têm guarda (`jaBuscouUmaVez`, `drenou`, `pronto`, `buscou`) ou dependências estáveis (`useMemo`/`useState`). O caso mais suspeito, `CoberturaEquipe.tsx:145`, depende de `itens` que vêm de `useMemo` (`semanaAtualRec`) ou de `useState` (`itensSimulados`) em `PrevisaoSemanalPage.tsx:127/188` — não muda a cada render.
- `react-hooks/refs` + `purity` em `useEscalaTv.ts` (5): o critério lista "refs em render" como ALTO, mas aqui é a inicialização preguiçosa de ref (`if (!ref.current) ref.current = …`), padrão aceito pelo React; o valor só existe no modo simulação da TV. Classificado MÉDIO (frágil com renderização concorrente, sem bug observado).
- `preserve-manual-memoization` (5): as listas de dependências estão completas; o aviso só diz que o React Compiler desistiu de otimizar o componente. Sem dado velho → BAIXO.
- Os candidatos a "deps faltando → dado velho" são **avisos**, não erros, e também foram conferidos (abaixo): nenhum gera dado velho.

## Tabela — erros

| # | Arquivo:linha | Regra | Tipo | Gravidade | Leitura do risco | Recomendação |
|---|---|---|---|---|---|---|
| 1 | src/features/producao-real/desvios/DesviosPage.tsx:107 | react-hooks/set-state-in-effect | MISTO (MÉDIO) | MÉDIO | busca única guardada por `jaBuscouUmaVez`, `exhaustive-deps` suprimido; sem laço, mas o padrão esconde dependências | corrigir junto da tela na fase visual |
| 2 | src/features/producao-real/funcionarios/FuncionariosPage.tsx:101 | react-hooks/set-state-in-effect | MISTO (MÉDIO) | MÉDIO | idem | corrigir junto da tela na fase visual |
| 3 | src/features/producao-real/indicadores/IndicadoresProducaoPage.tsx:163 | react-hooks/set-state-in-effect | MISTO (MÉDIO) | MÉDIO | idem; usa `filtrosAplicados` do 1º render (intencional) | corrigir junto da tela na fase visual |
| 4 | src/features/producao-real/paradas/ParadasPage.tsx:158 | react-hooks/set-state-in-effect | MISTO (MÉDIO) | MÉDIO | idem | corrigir junto da tela na fase visual |
| 5 | src/features/producao-real/validacao-previsao/ValidacaoPrevisaoPage.tsx:104 | react-hooks/set-state-in-effect | MISTO (MÉDIO) | MÉDIO | idem | corrigir junto da tela na fase visual |
| 6 | src/features/producao-real/visao-geral/VisaoGeralPage.tsx:91 | react-hooks/set-state-in-effect | MISTO (MÉDIO) | MÉDIO | idem | corrigir junto da tela na fase visual |
| 7 | src/components/shared/DatePicker.tsx:59 | react-hooks/set-state-in-effect | MISTO NOVO (MÉDIO) | MÉDIO | estado derivado de prop (`texto`/`mesVisivel` copiados de `value`): render duplo e texto digitado sobrescrito quando `value` muda | corrigir junto da tela na fase visual (componente compartilhado: testar todos os usos) |
| 8 | src/components/shared/MonthPicker.tsx:30 | react-hooks/set-state-in-effect | MISTO NOVO (MÉDIO) | MÉDIO | idem | idem |
| 9 | src/features/previsao/components/CoberturaEquipe.tsx:145 | react-hooks/set-state-in-effect | MISTO subestimado (ALTO) | MÉDIO | reseta rascunho/análise quando `itens` muda de referência — intencional, mas qualquer refetch da previsão descarta o que o usuário digitou | corrigir isolado (com teste RTL antes), não durante a troca visual |
| 10 | src/features/escala/EscalaProducaoPage.tsx:96 | react-hooks/set-state-in-effect | MISTO subestimado (ALTO) | MÉDIO | efeito dispara `processarPendentes()` (escrita/fila); guardado por `drenou`, mas no StrictMode de dev roda 2×; sem laço em produção | corrigir isolado |
| 11 | src/hooks/useEscalaTv.ts:44 | react-hooks/refs | hook de dados (TV) | MÉDIO | ref inicializada no render (padrão preguiçoso) | corrigir isolado (junto da próxima mudança da TV) |
| 12 | src/hooks/useEscalaTv.ts:44 | react-hooks/refs | hook de dados (TV) | MÉDIO | idem | idem |
| 13 | src/hooks/useEscalaTv.ts:44 | react-hooks/purity | hook de dados (TV) | MÉDIO | `Date.now()` no render para o offset da simulação | idem |
| 14 | src/hooks/useEscalaTv.ts:93 | react-hooks/refs | hook de dados (TV) | MÉDIO | `simulando: !!simRef.current` lido no render (não re-renderiza se mudar; hoje só é definido no 1º render) | idem |
| 15 | src/hooks/useEscalaTv.ts:93 | react-hooks/refs | hook de dados (TV) | MÉDIO | idem | idem |
| 16 | scripts/ativacao-0211/sanidade.ts:17 | @typescript-eslint/no-explicit-any | script | MÉDIO | `any` na leitura de `avaliacaoFluxo` (fronteira de dados), só em `console.log` de script | ignorar (ou tipar se o script voltar a ser usado) |
| 17 | scripts/ativacao-0211/sanidade.ts:17 | @typescript-eslint/no-explicit-any | script | MÉDIO | idem | idem |
| 18 | scripts/ativacao-0211/sanidade.ts:18 | @typescript-eslint/no-explicit-any | script | MÉDIO | idem | idem |
| 19 | src/hooks/useApontamentosRealizados.ts:172 | react-hooks/set-state-in-effect | hook de dados | BAIXO | busca ao ficar `pronto` (padrão comum; `buscar` liga `loading`) | ignorar até migrar busca de dados |
| 20 | src/hooks/useAusenciasFuncionarios.ts:180 | react-hooks/set-state-in-effect | hook de dados | BAIXO | idem | idem |
| 21 | src/hooks/useOcorrenciasAbertas.ts:75 | react-hooks/set-state-in-effect | hook de dados | BAIXO | idem, guardado por `buscou` | idem |
| 22 | src/hooks/useEscalaProducao.ts:174 | react-hooks/set-state-in-effect | hook de dados | BAIXO | `setLoading(true)` + `carregar()`, com limpeza `montado` | idem |
| 23 | src/hooks/useProdutosElegiveisPorMaquina.ts:35 | react-hooks/set-state-in-effect | hook de dados | BAIXO | reset quando não há máquina + busca | idem |
| 24 | src/hooks/useRealizadoPrevisao.ts:35 | react-hooks/set-state-in-effect | hook de dados | BAIXO | busca com flag `montado` | idem |
| 25 | src/hooks/useSidebarState.ts:81 | react-hooks/set-state-in-effect | hook de UI | BAIXO | leitura pós-montagem de propósito (evita divergência de hidratação) | ignorar |
| 26 | src/components/shell/AccountModal.tsx:39 | react-hooks/set-state-in-effect | MISTO (ALTO) | BAIXO | reset ao abrir o modal + leitura assíncrona de push | corrigir junto da tela na fase visual |
| 27 | src/features/producao-real/ProducaoRealPainelPage.tsx:204 | react-hooks/preserve-manual-memoization | MISTO (ALTO) | BAIXO | deps completas; só perde a otimização do React Compiler | corrigir junto da tela na fase visual |
| 28 | src/features/producao-real/ProducaoRealPainelPage.tsx:211 | react-hooks/preserve-manual-memoization | MISTO (ALTO) | BAIXO | idem | idem |
| 29 | src/features/producao-real/ProducaoRealPainelPage.tsx:237 | react-hooks/preserve-manual-memoization | MISTO (ALTO) | BAIXO | idem | idem |
| 30 | src/features/producao-real/ProducaoRealPainelPage.tsx:252 | react-hooks/preserve-manual-memoization | MISTO (ALTO) | BAIXO | idem | idem |
| 31 | src/features/producao-real/ProducaoRealPainelPage.tsx:268 | react-hooks/preserve-manual-memoization | MISTO (ALTO) | BAIXO | idem | idem |
| 32 | src/features/producao-real/funcionarios/components/DetalheFuncionario.tsx:65 | react/no-unescaped-entities | MISTO NOVO (MÉDIO) | BAIXO | aspas `"` no texto JSX | corrigir junto da tela na fase visual |
| 33 | src/features/producao-real/funcionarios/components/DetalheFuncionario.tsx:65 | react/no-unescaped-entities | MISTO NOVO (MÉDIO) | BAIXO | idem | idem |
| 34 | src/features/producao-real/funcionarios/components/DetalheFuncionario.tsx:84 | react/no-unescaped-entities | MISTO NOVO (MÉDIO) | BAIXO | idem | idem |
| 35 | src/features/producao-real/funcionarios/components/DetalheFuncionario.tsx:84 | react/no-unescaped-entities | MISTO NOVO (MÉDIO) | BAIXO | idem | idem |
| 36 | src/features/producao-real/validacao-previsao/components/RecursosEEvidencias.tsx:21 | react/no-unescaped-entities | UI | BAIXO | idem | corrigir junto da tela na fase visual |
| 37 | src/features/producao-real/validacao-previsao/components/RecursosEEvidencias.tsx:21 | react/no-unescaped-entities | UI | BAIXO | idem | idem |
| 38–42 | scripts/apontamento-simplificado/capturas.cjs:3 (×5) | @typescript-eslint/no-require-imports | script `.cjs` | BAIXO | `require` é o correto em CommonJS; regra não se aplica | ignorar (ou excluir `*.cjs` da regra) |
| 43 | scripts/produto-unico/e2e-planejamento.ts:132 | prefer-const | script | BAIXO | estilo | ignorar |
| 44 | scripts/produto-unico/gate-planejamento.ts:52 | prefer-const | script | BAIXO | estilo | ignorar |
| 45 | design_handoff_sittech_estudio/support.js:198 | react/no-deprecated | protótipo (fora do build; só citado em comentários) | BAIXO | `ReactDOM.render` no protótipo de design | ignorar (ou excluir a pasta do lint) |
| 46 | design_handoff_sittech_estudio/support.js:1215 | @next/next/no-assign-module-variable | protótipo | BAIXO | idem | idem |

## Avisos (42 de regra + 4 de ferramenta) — resumo

| Grupo | Qtde | Arquivos | Gravidade | Leitura / recomendação |
|---|---|---|---|---|
| `react-hooks/exhaustive-deps` "falta `getLucroHora`" | 2 | CapacidadeSemanalPage.tsx:122, PrevisaoSemanalPage.tsx:237 (MISTO ALTO) | BAIXO | `getLucroHora` é recriada a cada render, mas as deps já listam o que ela usa (`custoHoraPorOperacao`, `custoHoraEmpresa`, `periodosComDuracao`) → sem dado velho. Corrigir junto da tela (envolver em `useCallback`). |
| `react-hooks/exhaustive-deps` "`resultadosCapacidade` condicional" | 2 | PrevisaoSemanalPage.tsx:204 (MISTO ALTO) | MÉDIO | memos das linhas 212/228 recalculam a cada render (custo de CPU, não dado errado). Corrigir junto da tela. |
| `react-hooks/exhaustive-deps` (protótipo) | 1 | design_handoff…/support.js:192 | BAIXO | ignorar |
| `@typescript-eslint/no-unused-vars` | 33 | scripts (3), testes (14, incl. `visaoGeral.test.ts:93` preexistente e `src/__golden__/…`), protótipo (5), código (11: SittechApp ×3, deteccao.ts, janelas.ts, paradas/calculations.ts, forecastBuffer.ts, getFactoryOverview.ts, tools/index.ts, AccountModal.tsx, ProdutosPage.tsx) | BAIXO | ignorar; remover só quando o arquivo for tocado por outro motivo (vários são arquivos de motor — não abrir PR só para isso) |
| `@typescript-eslint/no-unused-expressions` | 2 | design_handoff…/support.js:826/829 | BAIXO | ignorar |
| `@next/next/no-img-element` | 2 | Sidebar.tsx:142/145 (MISTO ALTO) | BAIXO | `<img>` do logotipo; avaliar `next/image` na fase visual (marca Sittech) |
| Diretiva `eslint-disable` sem uso | 3 | scripts/previsao/e2e-encerramento.ts:1, intelligence/orchestrator.ts:70, producao-real/ResumoApontamentoModal.tsx:121 | BAIXO | remover a diretiva quando o arquivo for tocado |
| Arquivo ignorado | 1 | docs/replanejamento-restrito/sim_restrito_2610.ts | — | não é achado (padrão de ignore) |

## Ordem sugerida

1. Antes da fase visual, **isolados e com teste**: CoberturaEquipe:145 (rascunho), EscalaProducaoPage:96 (efeito com escrita), useEscalaTv (refs).
2. Na fase visual, ao tocar cada tela MISTO: busca única das 6 páginas de Produção Real, DatePicker/MonthPicker, aspas, memoização do Painel, `getLucroHora`/`resultadosCapacidade` da Previsão.
3. Ignorar: scripts, `.cjs`, protótipo `design_handoff_sittech_estudio` (sugestão: excluir a pasta e `*.cjs` da regra `no-require-imports` no `eslint.config.mjs`, com autorização).
