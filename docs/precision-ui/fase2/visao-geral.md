# Fase 2 — Visão geral de Produção Real no Precision UI

Tela: `/producao-real/visao-geral` · Branch local `feat/precision-ui-visao-geral` (worktree `.worktrees/feat-visao-geral`), **sem push**.
Data: 02/12/2026 · Ambiente: local isolado (gateway 127.0.0.1:54321, banco anonimizado). Relógio do navegador fixo em 01/12/2026 10:30 (igual ao e2e).

## 1. O que mudou

| Commit | Conteúdo |
|---|---|
| `40c7b22` casca | `VisaoGeralPage.tsx`: conteúdo (abaixo da TopBar) envolto em `PrecisionRoot theme={tema}` + Archivo (`fonts.ts`); `PageHeader`, `InstrumentConsole`, duas colunas; erros em `Alert`, "Carregando…" em `LoadingState`. Novo `visaoGeral.css` (só layout, escopado em `[data-ui="precision"]` + prefixo `pxvg-`). |
| `14d515d` seções | Os 6 componentes de `visao-geral/components/` reescritos só no JSX. |

Arquivos tocados (todos só da Visão geral): `VisaoGeralPage.tsx`, `visaoGeral.css` (novo), `components/SaudeFabricaCards.tsx`, `OcorrenciasAbertasCard.tsx`, `SituacaoSemanaCard.tsx`, `ParadasResumoCard.tsx`, `RecursoPressionadoCard.tsx`, `PrincipaisAtencoes.tsx`.
**Não tocados:** `index.ts` (orquestrador), `types.ts`, hooks, `src/lib/**`, motores, Sidebar/TopBar/layout, `GlobalStyles` (as classes `stx-vg-*` antigas ficaram sem uso, mas não foram removidas — são do shell global), design system (`src/components/precision/**` sem nenhuma alteração).

Diff resumido da página: só o bloco de retorno autenticado com permissão mudou (linhas do conteúdo). Hooks, ordem de carregamento, `podeVer`, `useEffect` da busca de 28 dias, `useMemo` de `gerarVisaoGeralProducaoReal`, cálculo de meta da Sidebar (`metaSemanalFinal` etc.), telas de login/recuperação/`AcessoNegado`, `TopBarActions`, `AccountModal` e o modo privado estão idênticos.

## 2. Mapeamento V5 → componentes

| V5 (`telas5.js` → `visao()`) | Agora |
|---|---|
| `.ph` cabeçalho + subtítulo da janela + `.pill-s` "Semana atual" | `PageHeader` (title, subtitle = mesmo texto inline da janela, actions = `Badge`) |
| `.console.vg-c` (OEE hero + 3 leituras + Agora) | `InstrumentConsole` com `Metric` (OEE `size="hero"`) + `CapacityMeter onConsole` (sem valor duplicado; OEE com escala 100%) |
| `.c-ag` Agora | coluna do console (lista com marca vermelha); no 1920 é a 5ª coluna, em 1366/768 vira faixa inteira |
| `.s-sit` tabela | `Plate` + `SectionHeader` + `DataTable` (Produto = `th scope=row`; régua `CapacityMeter overflow="aboveForecast"`; estado em `Badge` com glifo; rotas alternativas = `IndicadorIndisponivel` existente) |
| `.s-gar` Recurso mais pressionado | `Plate` + `Metric size="lg"` (tom crítico e ▲ só se `pctUso > 100`, mesma condição de antes) + `CapacityMeter overflow="overload"` |
| `.s-pd` Paradas | `Plate` + `Metric`/`FinancialMetric` em grade 2×2 + lista de motivos com barra |
| `.s-at` Principais atenções | `Plate` + lista de `<button>` com `SeverityIndicator` |
| `.inv` barra "Investigar" | **não criada** (seria navegação nova); os links existentes ficaram nos cabeçalhos das placas |

Não usado da V5 por exigir texto novo: "clique numa linha para abrir…", "as 3 primeiras da fila de desvios", "semana atual" em Paradas, "Produtividade →/Paradas →/sem destino" nas atenções, "Causas · top 5 motivos", e a mudança do "Maior déficit" para a placa do Recurso (ficou na Situação da semana, texto idêntico).

## 3. Checklist do que foi preservado

- [x] **OEE, Performance, Disponibilidade, Qualidade**: mesmo `formatarPercentualIndicador` (ponto decimal, "N/A" se nulo); legendas "só períodos apontados" e "sem teto em 100%"; "Sem dados no período." quando `!temDados`.
- [x] **Ocorrências abertas (Agora)**: mesmo contador singular/plural, "Há {tempo}", "motivo · descrição", vazio "Nenhuma máquina parada agora.", botão "Ir para apontamento →" → `/producao-real`.
- [x] **Situação da semana**: mesmas linhas/ordem, `formatarPecas`, `%` com a MESMA expressão inline `(producaoAcabadaObservada / previsto) * 100` e `toFixed(1)`, "N/A" se previsto 0; rótulos de estado idênticos; rotas alternativas com a mensagem oficial; linha inteira clicável → `/producao-real/validacao-previsao` (verificado clicando na célula da régua, na célula do estado e com Tab+Enter); "Nenhuma previsão lançada para esta semana."
- [x] **Gargalo / recurso pressionado**: nome + " (gargalo)", `%` sem teto, legenda com `toFixed(1)` das horas e a ressalva ">100%"; `IndicadorIndisponivel` quando indisponível; vazio "Nenhum recurso pressionado calculado no momento."; "Ver →" → validação.
- [x] **Déficits**: "Maior déficit projetado (estimativa): {produto} — {n} peças" (texto idêntico).
- [x] **Desvios / Principais atenções**: `verNaOrigem` copiada sem mudança (rota + `dataInicial,dataFinal,produtoId,maquinaId,operacaoId`); cursor só quando há link; "Ver desvios →" → `/producao-real/desvios`; texto do vazio idêntico.
- [x] **Paradas**: minutos, custo do tempo ocioso, capacidade perdida "… pç", impacto "(parcial)" + "N parada(s) sem contexto econômico", máquina mais afetada, motivos com `percentualDoTotal.toFixed(0)%`; "Ver →" → `/producao-real/paradas?dataInicial&dataFinal`; vazio "0 min parado no período.".
- [x] **Impactos econômicos / ocultação financeira**: valores continuam vindo de `formatBRL` (mesmo `setModoPrivadoAtivo` global). Teste RTL temporário (apagado depois): no modo privado o texto vira "R$ ••••" e "812" não aparece no DOM. Não foi usado o `private` do `FinancialMetric` para não criar um segundo mecanismo.
- [x] **Links**: todos os destinos e query strings iguais (tabela §4).
- [x] **Filtros**: a tela não tem filtros nem lê parâmetros de URL (inventário 03 §3); com e sem `?dataInicial=…&dataFinal=…` o resultado é o mesmo, antes e depois.
- [x] **Permissões**: `producao_real_historico`, `AcessoNegado`, LoginScreen/Recovery intactos (código fora do bloco alterado).
- [x] **Estados/ressalvas**: "Carregando…", erros dos hooks (agora em `Alert` crítico, mesmo texto + prefixo "Crítico:" só para leitor de tela), rótulo da janela "… · composição dos domínios já existentes, nada recalculado aqui".
- [x] **Tema**: `PrecisionRoot theme={tema}` usando o `useTema()` que a página já tinha; o mecanismo global (`data-tema`, localStorage) não mudou. Só a área de conteúdo tem `data-ui="precision"`.

`mistos-risco`: `calcularMetaSemanalSidebar` (os `useMemo` da meta) e a montagem das query strings (`qs`, `verParadas`, `verNaOrigem`) ficaram com o MESMO código inline; nada foi para o design system.

## 4. Comparação antes × depois (mesmo banco, capturados em paralelo)

Antes = `http://127.0.0.1:3100` (código original); depois = `http://127.0.0.1:3101` (este branch). Viewport 1440×900, admin, filtro `?dataInicial=2026-11-23&dataFinal=2026-11-29` e sem filtro.

| Item | Antes | Depois | Referência gravada (01/12) |
|---|---|---|---|
| Performance | 101.2% | 101.2% | 105.5% |
| Disponibilidade | 100.0% | 100.0% | 100.0% |
| Qualidade | 100.0% | 100.0% | 100.0% |
| OEE | 101.2% | 101.2% | 105.5% |
| Caixa Amarela 4x2 | 70.500 · 26.5% · indisponível (rotas) | igual | igual |
| Plug Macho | 1.700 · 100.0% · Concluído | igual | igual |
| Conector 3" | 2.000 · 55.0% · indisponível | igual | igual |
| Pino | 54.000 · 29.8% · indisponível | igual | igual |
| Conector 1" (Produto Único) | 89.600 · 0.0% · indisponível | igual | igual |
| Luva 1.1/4" | 10.500 · 0.0% · indisponível | igual | igual |
| Atenções (ordem) | Parafusadeira 11, Embalagem 17, Parafusadeira Dupla | igual | Rosq. 5, Rosq. 3, Paraf. 11 |
| Agora | Nenhuma máquina parada agora. | igual | (linha filtrada) |
| Paradas | 0 min parado no período. | igual | igual |
| Recurso mais pressionado | indicador indisponível (rotas) | igual | igual |
| Com × sem filtro de URL | idênticos | idênticos | — |

**Por que a referência difere em Performance/OEE e atenções:** o banco compartilhado mudou entre 01/12 e agora (outra pessoa está rodando fluxos que gravam). Uma captura do "depois" feita mais cedo, quando o banco ainda estava no estado da referência, deu exatamente 105.5% / Rosq. 5, Rosq. 3, Paraf. 11 — igual à referência. Por isso a comparação válida é a feita **em paralelo** (colunas Antes × Depois), que não tem nenhuma diferença de número, texto de aviso ou destino.

Diferenças de texto encontradas (todas de apresentação, aceitas):
1. Linha da tabela sai junta no `innerText` ("Caixa Amarela 4x2⇥70.500") por ser `<table>` real — mesmos valores.
2. Legenda da tabela para leitor de tela "Situação da semana por produto" (`caption` oculta).
3. Marca "100%" da escala da régua do OEE.
4. Severidade agora também em texto: "▲ CRÍTICO" (antes só a cor do ponto). Mesma classificação do motor; nenhuma informação nova.
5. Glifo "✓" antes de "Concluído" (decorativo, `aria-hidden`).
6. Motivos de parada: antes uma linha "A 38% · B 29%", agora uma linha por motivo com barra (mesmos números). Não exercitado no banco atual (0 min de parada) — validado por teste RTL temporário.

Destinos de clique (antes × depois): idênticos — `/producao-real/indicadores?dataInicial=2026-11-30&dataFinal=2026-12-01`, `/producao-real/validacao-previsao` (6 linhas + "Ver validação" + "Ver →" do recurso), `/producao-real/desvios`, `/producao-real/paradas?dataInicial=2026-11-30&dataFinal=2026-12-01[&maquinaId=…]`, `/producao-real`. (Numa das varreduras automáticas o clique em "Ver produtividade" não registrou navegação por tempo; refeito isoladamente: navega para o destino acima.) Observação preexistente: depois de voltar de uma navegação, a ordem das 3 atenções às vezes muda (empate entre "Falta de operador"), igual nas duas versões.

## 5. Imagens

`docs/precision-ui/fase2/imagens/`: `antes-` e `depois-` × `1920`, `1366`, `768x1024` × `claro`, `escuro` (12 PNG, página inteira, capturados em paralelo com o mesmo banco).
Nota técnica: o gateway local só libera CORS para a porta 3100; para a 3101 a captura repassou as chamadas pelo Playwright sem cabeçalho Origin (o ambiente compartilhado não foi alterado). Sessão = estado salvo do admin E2E (nenhuma senha digitada ou exibida).

## 6. Avaliação honesta

**Fidelidade à V5:** alta na estrutura (cabeçalho, console grafite com OEE em destaque e réguas com marca de 100%, Agora no console, duas colunas com placas, tabela densa, severidades com glifo). Diferenças conscientes: sem a barra "Investigar" e sem os textos auxiliares da V5 (seriam texto/navegação novos); OEE com régua neutra (a V5 usa verde; aqui §13 da tela proíbe cor de julgamento); "Maior déficit" continua na Situação da semana; a barra superior e o menu continuam os do app atual (fora do escopo), então a página mistura a casca antiga com o conteúdo Precision.
**Experiência real:** a leitura principal (saúde + "agora") ficou numa única faixa escura, muito mais rápida de ler que a grade solta anterior; as linhas de produto ganharam régua com marca de 100% e estado com glifo. Ponto fraco: a mensagem oficial "INDICADOR TEMPORARIAMENTE INDISPONÍVEL…" ocupa 4 linhas na coluna Estado em 1366 e 768, deixando a tabela alta (mesma situação da V5); a área de canvas começa logo abaixo da TopBar, com o fundo do app ao redor da barra superior.

## 7. Validação

| Verificação | Resultado |
|---|---|
| `npx tsc --noEmit` | aprovado (após o build; antes dele só o erro conhecido de `LayoutProps`) |
| `npx eslint src/features/producao-real/visao-geral` | 1 erro + 1 aviso **preexistentes** (`set-state-in-effect` na linha do `useEffect` não alterada; variável sem uso no teste); nenhum novo |
| `npx vitest run src/features/producao-real/visao-geral src/components/precision` | 188 aprovados, 1 falha **preexistente** (`visaoGeral` caso 11/12, registrada em `falhas-preexistentes.md`) |
| `npm run build` | sem `.env.local` o build de produção não acha `NEXT_PUBLIC_SUPABASE_*` (falha de ambiente, preexistente, em `/escala-producao`); com o ambiente local carregado pelo `@next/env` (mesmo carregamento do `next dev`, sem exibir valores) → **aprovado**, `/producao-real/visao-geral` estática |
| Console do navegador | 0 erros de página nas 12 capturas; 0 requisições externas |

## 8. Pendências / riscos

- Paradas com dados, custo/impacto em R$ e o modo privado não aparecem no banco atual (0 min de parada): validados só por teste RTL temporário, não visualmente.
- Ocorrências abertas com itens e recurso pressionado com número (sem rotas alternativas) também não existem no banco atual — layout desses estados não foi visto no navegador.
- `position: relative` em `<tr>` (linha clicável) depende de navegador moderno (Chrome/Edge/Safari atuais ok).
- As classes `stx-vg-*` em `GlobalStyles` ficaram órfãs; removê-las é mudança do shell global (fora do escopo).
- O build exige variáveis públicas do Supabase; o pipeline (Vercel) já as tem.
- Nada publicado; branch só local.

## Avaliação técnica (02/12/2026, revisão independente das capturas)
- **Fidelidade à V5:** alta no que a tela já tinha:
  - console grafite com OEE, Performance, Disponibilidade e Qualidade, e réguas com marca de 100%;
  - painel "Agora", tabela "Situação da semana", "Recurso mais pressionado" e "Principais atenções" com severidade.
- **Diferenças intencionais (escopo):**
  - sem a barra de atalhos do topo da V5, porque seria navegação nova;
  - menu lateral atual, porque a navegação global é a Fase 3;
  - sem textos auxiliares novos.
- **Números, links e filtros:** idênticos ao original, no mesmo banco e no mesmo período.
- **Melhorar antes de expandir:**
  1. Em 768 px, o estado "INDICADOR TEMPORARIAMENTE INDISPONÍVEL…" quebra em 4 linhas. Opção: limitar a largura da coluna de estado e reduzir o corpo só nesse texto (é o mesmo texto, sem cortar).
  2. Validar com dados de paradas e ocorrências abertas (cenário que o banco atual não tem).
- **Decisão pendente:** a severidade escrita ("▲ CRÍTICO") além da cor. Não é indicador novo; melhora a acessibilidade.

## Refinamentos 02/12

Branch `feat/precision-ui-visao-geral` (worktree `feat-visao-geral`), commits locais `8c175c6` e `2178a6f`, sem push. Só apresentação em `src/features/producao-real/visao-geral/**`; nenhum hook, cálculo, link, filtro, permissão ou texto de motor alterado; design system intocado.

**O que mudou**
1. **Rotas alternativas:** na coluna Estado (Situação da semana) e no Recurso mais pressionado, a mensagem longa virou o selo neutro **"ⓘ Estimativa indisponível"** (contorno tracejado, tom de tinta; diferente de "0", de "— Sem produção" e de erro vermelho/âmbar). A mensagem ORIGINAL (`MENSAGEM_INDICADOR_INDISPONIVEL`, string não alterada) fica integral no `Tooltip` do design system, ligada por `aria-describedby`: abre com o mouse, com o foco (Esc fecha) e com toque (toque alterna; tocar fora fecha). Na tabela a dica abre alinhada à direita; no celular (<768) abre logo abaixo do selo, porque a rolagem horizontal da tabela cortaria a dica. Componente local `components/EstimativaIndisponivel.tsx`.
2. **Console:** sem ocorrências abertas, "Agora" vira uma linha só (título · "Nenhuma máquina parada agora." · link). Altura do console: 289 → 261 px em 1366; 390 → 362 px em 768.
3. **Vírgula decimal:** OEE, Performance, Disponibilidade, Qualidade, % realizado vs. previsto, % do recurso pressionado e horas restantes/necessárias. `components/formatoBR.ts` embrulha `formatarPercentualIndicador` (mesmo `toFixed(1)`, mesmo "N/A") e só troca o separador. **Não alterado (texto pronto de motor):** `justificativaSeveridade` das Principais atenções (ex.: "≥50%") e o rótulo da janela; `percentualDoTotal.toFixed(0)` das Paradas não tem decimal.
4. **R$:** só aparece nas leituras de Paradas, que já usam `FinancialMetric` (`px-money__symbol` em largura normal). O banco local não tem paradas, então não foi visto no navegador (coberto pelo componente do DS). A "Meta semanal" em R$ é do menu lateral (fora desta tela).
5. **OEE/Performance > 100%:** confirmado em 105,5% — valor real, régua `aboveReference` grafite passando a marca de 100%, sem tom crítico nem limite. Nada mudou.
6. **1366 / 768:** coluna "Realizado vs. previsto" de 34% para 28% e selo de uma linha: a tabela da Situação da semana caiu de 4 linhas por estado para 1; em 768 só "Conector 1" (Produto Único)" quebra em 2 linhas. Sem rolagem horizontal da página em 1366, 768 e 375.

**Evidências**
- Texto da tela antes × depois (Playwright, mesmo banco anonimizado, sem filtro e com `?dataInicial=2026-11-23&dataFinal=2026-11-29`): diferenças só no separador decimal (`105.5%`→`105,5%`, `26.5%`→`26,5%` etc.), na troca da mensagem longa pelo selo e na ordem "mensagem/link" do Agora. Nenhum número, produto ou link mudou. Obs.: esta tela sempre mostra a semana atual; os parâmetros de data não alteram o conteúdo (mesmo texto com e sem filtro, antes e depois).
- Interação (Playwright): hover abre/sai fecha; foco abre, Esc fecha mantendo o foco; clique no selo não navega (a linha clicável continua só no produto); toque em 768 e 375 abre, novo toque fecha, toque fora fecha; dica com o texto original integral; 0 erros de página.
- `npx vitest run src/features/producao-real/visao-geral src/components/precision`: 192 aprovados, 1 falha **preexistente** (caso 11/12); +4 testes novos (`__tests__/refinamentos.test.tsx`).
- `npx tsc --noEmit`: aprovado. `npx eslint src/features/producao-real/visao-geral`: só o erro e o aviso preexistentes.
- Sessão salva do admin E2E estava expirada; novo login local com o usuário de teste (senha lida do `.env.e2e.local`, não exibida), sessão guardada só na pasta temporária. `next dev` 3101 encerrado. Capturas finais não gravadas (ficam para a navegação nova).

**Pendências:** ver o selo e o tooltip no tema claro e com paradas/ocorrências reais quando houver dados; em 768 a coluna Performance do console continua com área livre abaixo da régua (consequência da grade 2×2 com OEE em destaque; não mexido para não mudar a hierarquia).
