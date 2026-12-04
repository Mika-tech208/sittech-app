# Fase 8 · Frente A — Auditoria transversal de consistência visual (Precision UI)

- **Data:** 04/12/2026. **Tipo:** somente leitura do código. Nada foi editado no produto, nenhum servidor foi iniciado e nenhum banco foi acessado.
- **Código auditado:** worktree `C:\dev\sittech-app\.worktrees\rc1`, branch `release/precision-ui-rc1`, commit `5e6656e` (candidata integrada). Os caminhos abaixo partem de `src/`.
- **Critérios usados:** `design-system.md` (tokens `--px-*`, componentes `components/precision`, "N/A nunca é 0", alvo ≥ 44 px, `pt-BR`), skill `sittech-marca` (verde só como acento, texto sobre verde `#1D1D1B`, sem azul/roxo, sem arco-íris) e skill `web-design-guidelines` (rótulos, `aria-*`, "…", `tabular-nums`, foco).
- **Método:** varreduras por padrão (`toFixed`, `toLocale*`, hex/rgba, classes de botão, estados) e leitura arquivo a arquivo das 25 telas. Toda linha citada foi conferida lendo o código. Os números de linha valem para `5e6656e`.

## Classificação

| Cat. | Significado | Como decidi |
|---|---|---|
| **(1)** | Correção segura, só de apresentação | O arquivo é `.css`, `.tsx` classificado como "apresentação pura" em `motores-protegidos.md`, ou arquivo novo de apresentação criado no redesign (ex.: `LinhaProduto.tsx`, `financeiro-ui/componentes.tsx`, `capacidade/components/*`). |
| **(2)** | Toca arquivo protegido (MISTO) | O arquivo está na lista MISTO de `motores-protegidos.md` (ex.: `SittechApp.tsx`, `PrevisaoSemanalPage.tsx`, `ApontamentoModal.tsx`). Só muda JSX/CSS, com diff de lógica vazio (§2 do manifesto) e rótulo `misto-revisado`. |
| **(3)** | Exige decisão | Muda comportamento (confirmação de exclusão), regra de exibição (N/A × —, tom de estado), nome de tela, ou arquivo `.ts` protegido em `lib/` ou nos formatadores. |

**Telas de outras frentes, para não duplicar:**
- **[OEE]:** Produtividade/OEE.
- **[DV]:** Desvios e Validação da previsão.
- **[MUR]:** Máquinas, Usuários e Relatórios.
- **[IFA]:** Início, Faturamento e Análise.

Achados nessas telas ficam registrados aqui só para referência. A correção é da frente dona.

**Telas aprovadas** (Visão geral, Produtos, Previsão, Capacidade, Escala, Apontamento, Custos mensais, Apontamentos realizados, Faltas e Ausências): só listo defeitos comprovados, sem redesign.

---

## 0. Achados transversais (afetam várias telas)

| ID | Onde | Tema | Problema | Correção proposta | Cat. |
|---|---|---|---|---|---|
| T1 | `features/producao-real/indicadores/format.ts:11` | pt-BR | `formatarPercentualIndicador` usa `toFixed(1)` e gera "101.2%". Ele alimenta 14 componentes de Produtividade, Paradas, Desvios, Validação e Funcionários (produção). Só a Visão geral corrige, com o embrulho `visao-geral/components/formatoBR.ts:13` | Trocar o separador na origem (`Intl` pt-BR, 1 casa) e remover o embrulho. Os testes guardiões de texto precisam ser revistos | 3 |
| T2 | `lib/performance.ts:30` | pt-BR | `formatarPerformancePct` também usa `toFixed(1)`, com ponto. Usado por `components/PerformanceIndicador.tsx` (Apontamento, Apontamentos realizados) | Mesma correção de T1 | 3 |
| T3 | `lib/format.ts:14` | Indisponível | `formatBRL` faz `Number(v) \|\| 0`, então `null`/`NaN` vira "R$ 0,00". Já existe `formatarBRLIndicador` (`indicadores/format.ts:32`), mas o legado não usa | Nas telas, tratar ausência como "—" antes de chamar `formatBRL` (a função compartilhada fica intocada) | 3 |
| T4 | 7 formatadores de percentual: `previsao/formatPct.ts:2`, `indicadores/format.ts:9`, `visao-geral/components/formatoBR.ts:10`, `lib/performance.ts:30`, `components/precision/Meter.tsx:6`, `escala/tv-metas/metasTv.ts:120`, `capacidade/apresentacao.ts:101` (`fixoBR`) | pt-BR | Regras diferentes de casas e separador para o mesmo papel | Adotar um formatador de apresentação único (ex.: o `formatPct` da Previsão) e migrar aos poucos | 3 |
| T5 | Indisponível × vazio | Regra | O DS diz "N/A" para indisponível. As telas misturam "N/A", "—" e "indisponível": `DrillDownParadasLista.tsx:115,150,152` ("—") × `:119-121` ("N/A") na mesma tabela; `ListaProdutosComDetalhe.tsx:51` ("indisponível"); Início, Custos e Custo por hora usam "—" para valor oculto | Documentar: "N/A" = não calculável; "—" = oculto por permissão ou campo vazio. Depois alinhar | 3 |
| T6 | Rótulo de estado indisponível | Regra | O mesmo estado `indisponivel_rotas` aparece como "Indicador indisponível" (`produto-canonico/components/IndicadorIndisponivel.tsx`, Validação) e "Estimativa indisponível" (`visao-geral/components/EstimativaIndisponivel.tsx:17`) | Escolher um rótulo e um componente | 3 |
| T7 | Cabeçalho de página | Hierarquia | 14 telas usam `PageHeader`. Sete ainda usam `h1` legado: `stx-title` em `ausencias/AusenciasPage.tsx:277`, `producao-real/ApontamentosRealizadosPage.tsx:251`, `relatorios/RelatoriosPage.tsx:174` e `legacy/SittechApp.tsx:1106` (Funcionários-cadastro, Usuários, Importar, Dados importados); `stx-prod-h1` em `maquinas/MaquinasPage.tsx:247` | Usar `PageHeader` (os arquivos são MISTO) | 2 |
| T8 | Título × rótulo do menu (`components/shell/navegacao/mapa.ts:58-92`) | Títulos | "Indicadores de Produção" (`IndicadoresProducaoPage.tsx:320`) × menu "Produtividade"; "Funcionários" (`producao-real/funcionarios/FuncionariosPage.tsx:215`) × "Funcionários (produção)"; "Validação da Previsão" (`ValidacaoPrevisaoPage.tsx:195`) × "Validação da previsão"; "Custo de funcionários" (`lib/constants.ts:34`, via `SittechApp.tsx:1107`) × "Funcionários"; `constants.ts:32` `TITULOS_ABA.inicio = "Visão geral"` (sem uso hoje, mas conflita com o módulo) | Alinhar o título ao rótulo do menu | 3 |
| T9 | Trilha (breadcrumb) | Breadcrumbs | Nenhuma tela passa `breadcrumb` ao `PageHeader`. A trilha vem da barra superior (`mapa.ts:159` `trilhaDe`). Está consistente, sem defeito. Recomendação: não acrescentar trilha nas páginas, para não duplicar | — | — |
| T10 | Estados de espera, vazio e erro | Estados | `LoadingState` só na Visão geral e em Produtos; `EmptyState` só em Capacidade e Produtos; `ErrorState` em nenhuma tela. As demais usam `div.stx-empty` ("Carregando…"/vazio) e `p.stx-save-error` sem `role="alert"` | Trocar pelos componentes do DS, tela a tela (ver seções) | 1/2 |
| T11 | Acesso restrito | Estados | `components/shell/AcessoNegado.tsx` (legado) é usado em 16 telas, fora do `PrecisionRoot`. Usuários tem um bloqueio ad hoc (`SittechApp.tsx:2159-2163`) | Decidir se o `AcessoNegado` ganha versão Precision (`ErrorState`/`Alert`) | 3 |
| T12 | Modais | Modais | `Dialog` do DS só em `escala/components/ModaisEscala.tsx`. Os outros 18 modais usam `stx-modal-backdrop`/`stx-ap-modal-card`. A maioria não tem `role="dialog"`, `aria-modal` nem nome (exceções: `FechamentoPeriodoModal.tsx:106`, `ProducaoRealPainelPage.tsx:661,734`) | Primeiro passo, sem risco: acrescentar `role="dialog" aria-modal="true" aria-labelledby`. A migração para `Dialog` fica para depois | 1/2 |
| T13 | Botões destrutivos (classes diferentes para o mesmo papel) | Botões | Seis formas para "excluir": `stx-icon-btn danger` com ✕ (Máquinas, Previsão, Funcionários-cadastro, Paradas manuais); `stx-ap-btn-danger` (Apontamentos realizados); `stx-btn-primary stx-ex-btn-perigo` (modal de unificar); `stx-btn-primary` verde para desativar (`FuncionarioSituacaoModal.tsx:140`); `Button variant="ghost"` (`produtos/components/LinhaProduto.tsx:174`); `IconButton tone="danger"` (`ProdutoForm.tsx:140`) | Padrão único: `Button variant="danger"` ou `IconButton tone="danger"`, nunca verde | 1/2 |
| T14 | Exclusão sem confirmação | Comportamento | Excluem na hora: produto (`ProdutosPage.tsx:202-204` → `useProdutos.ts:276`); máquina (`MaquinasPage.tsx:134-136`); item previsto (`ItensPrevistos.tsx:191`); item realizado (`PrevisaoSemanalPage.tsx:1163`); custo fixo (`SittechApp.tsx:451-453`); custo pontual (`:487-489`); faturamento (`:656-658`); apontamento extra (`PassoApontamentos.tsx:166`). O "Encerrar" da Previsão (`PrevisaoSemanalPage.tsx:341`) já confirma | Confirmação em 2 passos ou `Dialog`. Muda o fluxo, por isso exige decisão | 3 |
| T15 | Botões primário e secundário | Botões | Coexistem `Button` (DS), `stx-btn-primary/secondary` (75 usos), `stx-ap-btn-primary/secondary` (68), `stx-prev-pill-btn(-primary)` (15), `stx-apr-pill-btn(-primary)` (11), `stx-add-btn` (9) e `stx-prod-btn-primary` (1). Dentro do escopo Precision, os CSS de frente reestilizam as classes legadas, então o visual converge. A divergência é de código e de estados (`aria-pressed`, `disabled`) | Migrar para `Button` quando a tela for tocada, sem campanha isolada | 2 |
| T16 | Botões só com ícone | Ícones e a11y | ✕ ✎ ⏸ ▶ ⧉ ⇄ 🔑 ■ usados como caractere, só com `title`, sem `aria-label`: `SittechApp.tsx:1547-1548,1570,1617-1621,2264-2266`; `MaquinasPage.tsx:307-311`; `MaquinaForm.tsx:63-64`; `ItensPrevistos.tsx:189-191`; `PrevisaoSemanalPage.tsx:1162-1163`; `ParadasManuaisEditor.tsx:99-100` | `IconButton` com ícone lucide e `label` (ou ao menos `aria-label` mais `aria-hidden` no glifo) | 1/2 |
| T17 | Emoji ou glifo dentro de texto, sem `aria-hidden` | Ícones | 🔴: `StatusProgramacao.tsx:163`, `AbrirOcorrenciaModal.tsx:140`. 🔒: `ParadasManuaisEditor.tsx:90`. ⛔ ⚠: `ExcluirFuncionarioModal.tsx:319-320`. ⚠: `GradeEscala.tsx:106`, `ListaArquivo.tsx:65,83`, `ItensPrevistos.tsx:163,168`, `ProdutosProgramados.tsx:81`, `ProdutosProgramadosLegado.tsx:77`. "→" em botões e textos da Visão geral (6), `DetalheDesvio.tsx:26`, `DetalheFuncionario.tsx:57`, `DrillDownParadasLista.tsx:166` | Envolver em `<span aria-hidden="true">`. Trocar 🔴 (emoji colorido, fora da marca) por ▲ | 1/2 |
| T18 | Campos crus | Campos | `<select className="stx-select">` e `<input>` com `<label>` sem `htmlFor`: filtros de Produtividade, Paradas, Desvios, Apontamentos realizados, Ausências; formulários de Funcionários, Usuários, Máquinas, Apontamento e Regularização | `Select`/`Input` do DS (rótulo ligado), ou no mínimo `htmlFor`/`id` | 1/2 |
| T19 | Abas | Selecionado | Abas `stx-ind-tab` com `aria-pressed`, sem `tablist/tab`: Produtividade (`IndicadoresProducaoPage.tsx:390-395`), Paradas (`ParadasPage.tsx:380-385`), Validação (`ValidacaoPrevisaoPage.tsx:209-214`), Funcionários (produção) (`FuncionariosPage.tsx:231-236`) | `Tabs` do DS | 2 |
| T20 | Tabelas feitas de `div` | Tabelas | 9 "tabelas" em grade de `div`, sem `<table>`, `caption` nem `scope`, com linhas clicáveis `div onClick` sem teclado (detalhe na seção 2) | `DataTable`, ou `<button>` na 1ª célula com `aria-expanded` | 1/2 |
| T21 | Paleta dos gráficos | Cores | Os gráficos recharts usam `THEMES[tema]` (`lib/constants.ts:105,109`): accent `#3ECFA5`/`#1B8A6D` e blueprint `#2C8F73`. São dois verdes que não são `#30B09B`, em séries diferentes. Afeta Produtividade, Paradas e Análise de faturamento. Já estava registrado no relatório da Fase 7 (§6) | Paleta de gráfico derivada de `--px-*`, com verde em uma série só | 3 |

---

## 1. Por tela (25 módulos do inventário)

Legenda da coluna "Frente": **—** = sem outra frente ativa (a Frente A pode corrigir); **[OEE]/[DV]/[MUR]/[IFA]** = outra frente está refinando a tela.

### 1.1 Início — [IFA]
| ID | arquivo:linha | Tema | Problema | Correção | Cat. |
|---|---|---|---|---|---|
| I1 | `features/legacy/SittechApp.tsx:1123` | pt-BR | `percentualConcluidoSemana.toFixed(1)%` sai com ponto | Formatador pt-BR | 2 |
| I2 | `SittechApp.tsx:1170,1180` | pt-BR e ícone | Margem e crescimento com `toFixed(1)` (ponto); ▲/▼ como caractere | Formatador pt-BR e glifo com `aria-hidden` | 2 |
| I3 | `SittechApp.tsx:1189` | Indisponível | "Ponto de equilíbrio / mês" passa direto por `formatBRL`, então sem dados mostra "R$ 0,00"; Lucro e Bruto ao lado mostram "—" | "—" quando não houver base | 3 |
| I4 | `SittechApp.tsx:1252` | Indisponível | Custo/hora da empresa sem horas produtivas aparece como "R$ 0,00" | "—" | 3 |
| I5 | `SittechApp.tsx:782,1219` | pt-BR | Eixo dos gráficos com `(v/1000).toFixed(0)k` (inteiro, aceitável); ver também BI1 | — | — |

### 1.2 Visão geral (aprovada)
| ID | arquivo:linha | Tema | Problema | Correção | Cat. |
|---|---|---|---|---|---|
| VG1 | `producao-real/visao-geral/VisaoGeralPage.tsx:211` | Subtítulo | O subtítulo mostra jargão interno ("composição dos domínios já existentes, nada recalculado aqui") | Deixar só a janela e as datas | 2 |
| VG2 | `visao-geral/components/{OcorrenciasAbertasCard:31, ParadasResumoCard:44, PrincipaisAtencoes:42, RecursoPressionadoCard:25, SaudeFabricaCards:57, SituacaoSemanaCard:80}` | Ícone | "→" no texto do botão, lido pelo leitor de tela | `<span aria-hidden>` | 1 (SituacaoSemanaCard e ParadasResumoCard: 2) |
| VG3 | `ParadasResumoCard.tsx:47`, `PrincipaisAtencoes.tsx:45` | Vazio | `p.pxvg-empty` solto, sem `EmptyState` | `EmptyState` compacto (opcional; a tela está aprovada) | 1/2 |

### 1.3 Produtos (aprovada)
| ID | arquivo:linha | Tema | Problema | Correção | Cat. |
|---|---|---|---|---|---|
| PR1 | `produtos/ProdutosPage.tsx:202-204` | Destrutivo | Exclui sem confirmação (T14) | Confirmar em `Dialog` | 3 |
| PR2 | `produtos/components/LinhaProduto.tsx:174` | Botão | Excluir é `Button variant="ghost"`, enquanto a remoção de etapa (`ProdutoForm.tsx:140`) usa `tone="danger"` | Tom de perigo no hover/ícone (`variant="danger"` com `size="sm"`) | 1 |
| PR3 | `produtos/components/ImagemProduto.tsx:41` | Toque e cor | Botão "Fechar foto" com 40×40 px e `#1D1D1B`/`#fff` inline | 44 px e `--px-console`/`--px-console-ink` | 1 |
| PR4 | `ImagemProduto.tsx:34,47,48,50` | Cor | Véu `rgba(29,29,27,.88)` e textos `#fff`/`rgba(255,255,255,.66)` inline | `--px-scrim` e `--px-console-ink(-2)` | 1 |
| PR5 | `ImagemProduto.tsx:73` | Toque | A miniatura clicável tem 28 px quando usada na Previsão (`NomeComFoto`) | Área de toque mínima de 44 px (padding ou pseudo-elemento) | 1 |
| PR6 | `produtos/ProdutosPage.tsx:399`, `LinhaProduto.tsx:229`, `produto-canonico/components/ValoresPorRota.tsx:31`, `RotasDoProduto.tsx:35` | pt-BR | Margem com `toFixed(0)%`. É inteiro, então está correto; só registro, sem defeito | — | — |

### 1.4 Previsão semanal (aprovada)
| ID | arquivo:linha | Tema | Problema | Correção | Cat. |
|---|---|---|---|---|---|
| PV1 | `previsao/components/AtingibilidadePrevisto.tsx:37,39,57` | **Marca** | Azul `#8db4ff`/`#9cbcff` e `rgba(120,170,255,…)` em "atingível no limite" e "cobertura". Nenhuma regra do `previsao.css` sobrescreve. É o único azul que chega à tela | `--px-amber`/`--px-amber-wash` (no limite) e neutro `--px-ink-2`/`--px-plate-2` (cobertura) | 2 |
| PV2 | `AtingibilidadePrevisto.tsx:38` | Marca | Badge "produtivo" com texto `#06281a` sobre o verde (o padrão é `#1D1D1B`) | `--px-on-green` | 2 |
| PV3 | `previsao/PrevisaoSemanalPage.tsx:964` | pt-BR | `percentualConcluido.toFixed(1)%` com ponto | `formatPct` | 2 |
| PV4 | `previsao/components/StatusProgramacao.tsx:89,106-107,144,150-151,165,169` | pt-BR | % e horas com `toFixed(1)` ("12.5h") | `formatPct`/`fixoBR`/`horasBR` | 2 |
| PV5 | `StatusProgramacao.tsx:163` | Ícone e marca | Emoji 🔴 | ▲ com `aria-hidden` (como na Capacidade) | 2 |
| PV6 | `StatusProgramacao.tsx:62` | Ícone | "✓/⚠" no texto duplica o ícone lucide da linha 58 | Tirar o glifo do texto | 2 |
| PV7 | `previsao/components/ItensPrevistos.tsx:359,361` | pt-BR | `toFixed(1)%` e `toFixed(1)h` com ponto | `fixoBR` | 2 |
| PV8 | `previsao/components/DiasEEquipeSemana.tsx:55` | pt-BR | `horasPorDia.toFixed(2)h` com ponto | `fixoBR(n,2)` | **1** |
| PV9 | `previsao/previsao.css:305-307` | Toque | `.stx-icon-btn` com 32×32 px e sem regra `pointer: coarse` (a de cadastros tem: `cadastros.css:127`) | `@media (pointer: coarse)` com 44 px | **1** |
| PV10 | `ItensPrevistos.tsx:189-191`, `PrevisaoSemanalPage.tsx:1162-1163` | Ícone | ■ ✎ ✕ só com `title` | `aria-label` | 2 |
| PV11 | `ItensPrevistos.tsx:191`, `PrevisaoSemanalPage.tsx:1163` | Destrutivo | Exclusão sem confirmação (T14) | Confirmar | 3 |
| PV12 | `ItensPrevistos.tsx:122,153`, `ProdutosProgramados.tsx:71`, `EstoqueIntermediario.tsx:127` | Cor | Badges com `rgba(…)` inline; em `EstoqueIntermediario.tsx:127`, `rgba(255,255,255,.06)` some no tema claro | `--px-plate-2`/`--px-red-wash` | 2 |
| PV13 | `ItensPrevistos.tsx:163,168`, `ProdutosProgramados.tsx:81`, `ProdutosProgramadosLegado.tsx:77` | Ícone | ⚠ sem `aria-hidden`; nos dois últimos o sentido fica só no `title` | `aria-hidden` mais `aria-label` | 2 |
| PV14 | `CoberturaEquipe.tsx:49-65` | Cor | `rgba` fixos no `<style>`. Na prática são sobrescritos por `previsao.css:402-417`, então não aparecem | Remover quando tocar o arquivo | 2 |

### 1.5 Capacidade semanal (aprovada)
Nenhum defeito comprovado. Os glifos têm `aria-hidden` e os números passam por `fixoBR`/`horasBR`. Registro: `capacidade/apresentacao.ts:38,47,49` ainda tem as versões antigas com `toFixed(1)` (`textoUsoOperacao`, `textoDetalheOperacao`), mas a tela usa as variantes `…BR`. Remover as antigas quando forem confirmadas sem uso (cat. 1). `CapacidadeSemanalPage.tsx:321` monta "R$ " à mão com `fixoBR(…,0)`; o resultado está certo, só fica registrado (cat. 2).

### 1.6 Escala de Produção (aprovada)
| ID | arquivo:linha | Tema | Problema | Correção | Cat. |
|---|---|---|---|---|---|
| E1 | `escala/components/RelatoriosEscalaModal.tsx:57-58` | Modal e botões | `stx-modal-*` com `stx-btn-*`; os outros modais da Escala usam `Dialog` e `Button`. Sem `aria-modal` | `Dialog` + `Button` (o visual já é igualado por `escala.css:258-273`) | 2 |
| E2 | `escala/components/GradeEscala.tsx:106` | Ícone | ⚠ sem `aria-hidden` | `<span aria-hidden>` | 2 |
| E3 | `escala/fechamento/SeloFechamento.tsx:9` | Cor | Fallback `#e5484d` (vermelho fora do token) | `var(--px-red)` | 2 |

### 1.7 Modo TV (sem alteração, só registro)
`escala/tv-metas/PainelMetasTv.tsx:25-26,44,56-73` e `escala/tv/EscalaTvPage.tsx:33` usam hex fixo (`#1D1D1B`, `#30B09B`, `#F2A93B`, `#fff`, `#383836`). As cores estão dentro da marca. Sem proposta: a tela está fora do escopo.

### 1.8 Relatórios — [MUR]
| ID | arquivo:linha | Tema | Problema | Correção | Cat. |
|---|---|---|---|---|---|
| R1 | `relatorios/RelatoriosPage.tsx:174` | Cabeçalho | `h1.stx-title` (T7) | `PageHeader` | 2 |
| R2 | `relatorios/ListaArquivo.tsx:65,83` | Ícone | ⚠ sem `aria-hidden` | `<span aria-hidden>` | 1 |
| R3 | `relatorios/estilos.ts:21` | Cor | `.primaria { color:#0b0b0b }`, sobrescrito em `operacao.css:122` | `var(--px-on-green)` | 1 |
| R4 | `producao-real/operacao.css:100,138-140` | Toque | Filtros com 38 px (44 px só com `pointer: coarse`) | Aceitável; confirmar no tablet | — |
| R5 | `app/relatorios/escala/verificar/[id]/page.tsx:21,25,35-36,52` | Estilo | Página pública toda em estilo inline (`system-ui`, `#111`, `#555`), com "ATENÇÃO:" em caixa alta no meio do título | Decidir se a página pública entra no escopo Precision | 3 |

### 1.9 Apontamento (aprovada; tela operacional, alvo de 56 px)
| ID | arquivo:linha | Tema | Problema | Correção | Cat. |
|---|---|---|---|---|---|
| A1 | `producao-real/fechamento/FechamentoPeriodoModal.tsx:119` | **Toque** | Chips de motivo `.stx-fech-chip` com cerca de 35 px (`padding:8px 12px`, sem `min-height`) | `min-height: var(--px-control-lg)` | 2 |
| A2 | `FechamentoPeriodoModal.tsx:171` | **Toque** | "Opções do administrador" com `padding:0`, cerca de 18 px | `min-height` de 44 px | 2 |
| A3 | `apontamento-simplificado/PassoApontamentos.tsx:191` | **Toque** | `.stx-apx-link` com cerca de 28 px ("Desfazer", "Alterar máquina…", "Remover…") | `min-height: var(--px-control-lg)` | 2 |
| A4 | `PassoApontamentos.tsx:188,195` | Toque | `.stx-apx-nao-btn` e `.stx-apx-barra button` com 48 px (o alvo é 56) | `var(--px-control-lg)` | 2 |
| A5 | `PassoApontamentos.tsx:137` | Indisponível | `fmt(l.produzido ?? 0)` mostra "0" quando o valor é nulo | "—" quando for nulo | 2 |
| A6 | `PassoApontamentos.tsx:166` | Destrutivo | "Remover este apontamento extra" age na hora, com visual de link neutro (T14) | Confirmar e usar tom de perigo | 3 |
| A7 | `fechamento/ReabrirPeriodo.tsx:33` | Cor | Borda `#d97706` (âmbar fora do token) | `var(--px-amber)` | 2 |
| A8 | `ReabrirPeriodo.tsx:36` | Campo | `<input>` sem classe e sem `aria-label`, só com placeholder | `stx-ap-input` + `aria-label="Motivo da reabertura"` | 2 |
| A9 | `producao-real/apontamento.css:37,41,58,59,62` | Cor | `#33332F`, `#F2A93B`, `rgba(242,169,59,.14)`, `#8A8A84`, `#E5534B` fixos; a legenda (`:104-107`) já usa tokens | `--px-console-2`, `--px-amber`, `--px-amber-wash`, `--px-ink-3`, `--px-red` | **1** |
| A10 | `apontamento.css:69,73,75` | Cor | Botão de ocorrência com `#FFFFFF`/`#B42318`/`#C42A1E`/`#F4F4F1` fixos | `--px-on-red`, `--px-red` e derivado de hover | **1** |
| A11 | `FechamentoPeriodoModal.tsx:107-123`, `PassoApontamentos.tsx:176-197` | Cor e estilo | `<style>` embutido com `rgba(128,128,128,…)` e fallback `#e5484d` | Levar para `apontamento.css` com tokens | 2 |
| A12 | `ApontamentoModal.tsx:155-156` (idem `SemProducaoModal:89`, `AbrirOcorrenciaModal:136`, `EncerrarOcorrenciaModal:62`, `PeriodoSeletorModal:40`) | Modal | Sem `role="dialog"`/`aria-modal`/nome (T12) | Acrescentar os atributos | 2 |
| A13 | `producao-real/EscolhaFluxoModal.tsx:20-21` | Modal | Idem A12 | Acrescentar os atributos | **1** |
| A14 | `ApontamentoModal.tsx:182,195,206,210,218` | Campo | `<label>` sem `htmlFor` | `htmlFor`/`id` | 2 |
| A15 | `ApontamentoModal.tsx:160` | pt-BR | `{quantidadeSalva} un.` sem separador de milhar ("1500 un.") | `toLocaleString("pt-BR")` | 2 |
| A16 | `ApontamentoModal.tsx:162` | pt-BR | `performance.toFixed(0)%`: inteiro, correto; só registro | — | — |
| A17 | `ParadasManuaisEditor.tsx:90,99-100,109,116` | Ícone e campo | 🔒 sem `aria-hidden`; ✎/✕ só com `title`; select "Motivo…" e input "Minutos" só com placeholder | `aria-hidden`/`aria-label` | 2 |
| A18 | `AbrirOcorrenciaModal.tsx:140` | Ícone e marca | Emoji "🔴 Máquina parada" | ■ com `aria-hidden` | 2 |

### 1.10 Apontamentos realizados (aprovada)
| ID | arquivo:linha | Tema | Problema | Correção | Cat. |
|---|---|---|---|---|---|
| AR1 | `producao-real/ApontamentosRealizadosPage.tsx:251` | Cabeçalho | `h1.stx-title` (T7) | `PageHeader` | 2 |
| AR2 | `ApontamentosRealizadosPage.tsx:266-310` | Campo | Rótulos dos filtros sem `htmlFor` | `htmlFor`/`id` | 2 |
| AR3 | `ApontamentosRealizadosPage.tsx:352` | pt-BR | `${quantidadeProduzida} un. (refugo …)` sem separador de milhar | `toLocaleString("pt-BR")` | 2 |
| AR4 | `RegularizacaoHistoricaModal.tsx:182` | Destrutivo | O 1º passo do "Excluir" usa `stx-apr-pill-btn` neutro; no `ResumoApontamentoModal.tsx:309` o mesmo passo usa `stx-ap-btn-danger` | `stx-ap-btn-danger` | 2 |
| AR5 | `RegularizacaoHistoricaModal.tsx:143-146` | Modal e título | Sem `role="dialog"`; título num `<p>` em CAIXA ALTA | `role="dialog"` + `<h2>` em caixa normal | 2 |
| AR6 | `RegularizacaoHistoricaModal.tsx:165` | Selecionado | O seletor de período alterna classes sem `aria-pressed` | `aria-pressed` | 2 |
| AR7 | `RegularizacaoHistoricaModal.tsx:173` | Cor | `var(--stx-border, #8884)`: a variável não existe, então vale o fallback fixo | `var(--px-rule)` | 2 |
| AR8 | `RegularizacaoHistoricaModal.tsx:196` | Toque | Checkbox nativo "SEM PRODUÇÃO" com cerca de 16 px | Chip de 56 px (`stx-maquina-chip`) | 2 |
| AR9 | `RegularizacaoHistoricaModal.tsx:155-225` | Campo | Rótulos sem `htmlFor` | `htmlFor`/`id` | 2 |
| AR10 | `RegularizacaoHistoricaModal.tsx:176,193` | pt-BR | Produzido e refugo sem separador de milhar | `toLocaleString("pt-BR")` | 2 |

### 1.11 Faltas e Ausências (aprovada)
| ID | arquivo:linha | Tema | Problema | Correção | Cat. |
|---|---|---|---|---|---|
| FA1 | `ausencias/AusenciasPage.tsx:277` | Cabeçalho | `h1.stx-title` (T7) | `PageHeader` | 2 |
| FA2 | `AusenciasPage.tsx:344` | a11y | A linha "EM ABERTO" é clicável e tem `tabIndex`, mas não tem `role="button"` (a linha comum, `:365`, tem) | `role="button"` | 2 |
| FA3 | `AusenciasPage.tsx:290-307` | Campo | Rótulos dos filtros sem `htmlFor` | `htmlFor`/`id` | 2 |
| FA4 | `RegistrarAusenciaModal.tsx:351` | Tipografia | Placeholder "Motivo, contexto..." | "…" | 2 |
| FA5 | `AusenciaDetalheModal.tsx:105`, `RegistrarAusenciaModal.tsx:154,182,196` | Modal | Sem `role="dialog"`/`aria-modal` | Acrescentar | 2 |
| FA6 | `AusenciasPage.tsx:398` | pt-BR | `toFixed(0)%` com "—" para nulo: correto, só registro | — | — |

### 1.12 Produtividade — [OEE]
| ID | arquivo:linha | Tema | Problema | Correção | Cat. |
|---|---|---|---|---|---|
| P1 | `IndicadoresProducaoPage.tsx:320` | Título | "Indicadores de Produção" × menu "Produtividade" (T8); sem subtítulo | Decidir o nome; acrescentar subtítulo | 3 |
| P2 | `IndicadoresProducaoPage.tsx:330-375,384-385,322-324` | Filtros e botões | `select.stx-select` cru, rótulo sem `htmlFor`, Filtrar/Limpar com `stx-btn-*`, botão de mostrar filtros sem `aria-expanded` | `Select`/`Button` | 2 |
| P3 | `IndicadoresProducaoPage.tsx:390-395` | Abas | T19 | `Tabs` | 2 |
| P4 | `IndicadoresProducaoPage.tsx:398,401` | Erro e carregamento | `p.stx-save-error` sem `role="alert"`; `div.stx-empty` "Carregando…" | `ErrorState`/`LoadingState` | 2 |
| P5 | `indicadores/components/TabelaGrupos.tsx:23,71-74`, `EconomiaPorProduto.tsx:37,55-58` | Tabela | Grade de `div`; linha `div onClick` sem teclado | `DataTable` | 1 |
| P6 | `indicadores/components/EvolucaoDiariaChart.tsx:38-40,46`, `ParetoParadas.tsx:42-43,49,60-63` | Gráfico e tabela | Paleta `THEMES` (T21); grade de `div` | T21 / `DataTable` | 2 |
| P7 | `indicadores/components/ResumoCards.tsx:19,35,47`, `EconomiaCards.tsx:19` | Superfície e cor | KPIs em `stx-capacidade-reais-*` (a Visão geral usa `Metric`); `style` inline com `var(--accent)` | `Metric` | 1 |
| P8 | Toda a tela | pt-BR | Percentuais com ponto (T1) | T1 | 3 |

### 1.13 Desvios — [DV]
| ID | arquivo:linha | Tema | Problema | Correção | Cat. |
|---|---|---|---|---|---|
| D1 | `desvios/DesviosPage.tsx:216,247-249` | Subtítulo | A explicação fica num `<p>` dentro dos filtros; o `PageHeader` não tem `subtitle` | `subtitle` | 2 |
| D2 | `DesviosPage.tsx:218-245` | Filtros | Aplica o filtro na hora, enquanto Produtividade e Paradas exigem "Filtrar"; selects crus | Padronizar o comportamento (decisão) e usar `Select` | 3 |
| D3 | `DesviosPage.tsx:252,255` | Erro e carregamento | Igual a P4 | `ErrorState`/`LoadingState` | 2 |
| D4 | `desvios/components/DetalheDesvio.tsx:27` | pt-BR | `deltaPercentual.toFixed(1)` com ponto | Formatador pt-BR | 1 |
| D5 | `ResumoDesviosCards.tsx:34` × `FilaDesvios.tsx:32` | Estado | "Informativo" usa a classe `indisponivel` num lugar e `informativo` no outro, e `informativo` não tem regra de cor em `analise.css:178-181` | Uma classe só, ou `Badge tone="info"` | 1 |
| D6 | `DetalheDesvio.tsx:123,127`, `FilaDesvios.tsx:42` | Botões | `stx-btn-secondary` | `Button` | 1 |

### 1.14 Paradas — sem outra frente
| ID | arquivo:linha | Tema | Problema | Correção | Cat. |
|---|---|---|---|---|---|
| PA1 | `paradas/ParadasPage.tsx:302` | Subtítulo | `PageHeader` sem `subtitle` | Subtítulo curto | 2 |
| PA2 | `ParadasPage.tsx:304-306,312-366,374-375` | Filtros e botões | Igual a P2 | `Select`/`Button` | 2 |
| PA3 | `ParadasPage.tsx:380-385` | Abas | T19 | `Tabs` | 2 |
| PA4 | `ParadasPage.tsx:388,391` | Erro e carregamento | Igual a P4 | `ErrorState`/`LoadingState` | 2 |
| PA5 | `paradas/components/AnaliseParadasPorRecurso.tsx:50` | Selecionado | Seletor interno só com a classe `active`, sem `aria-pressed` | `aria-pressed` | **1** |
| PA6 | `AnaliseParadasPorRecurso.tsx:59` | Tabela | Grade de `div` sem `caption`/`scope` | `DataTable` | 1 |
| PA7 | `ParetoParadasSeletor.tsx:64,99-102` | Selecionado e tabela | Igual a PA5; linha `div onClick` sem teclado | `aria-pressed`; `<button>` | 2 |
| PA8 | `ParetoParadasSeletor.tsx:56` | **Indisponível = 0** | `p.baseConfiavel ? Math.round(p.valor) : 0`: a barra desenha 0 quando o valor é N/A | `null` (sem barra) e "N/A" no rótulo. Toca a série do gráfico, por isso exige decisão | 3 |
| PA9 | `DrillDownParadasLista.tsx:118` × `:158`; `ResumoParadasCards.tsx:9-14` | pt-BR | Três formatos de minutos: "1h05min", "65,0 min" e "125 min (2h5min)" | Um formato só (`formatarMinutos`) | 3 |
| PA10 | `DrillDownParadasLista.tsx:184` | Cor | `rgba(255,255,255,0.04)` inline, invisível no tema claro | `var(--px-plate-2)` | 2 |
| PA11 | `ResumoParadasCards.tsx:22`, `DrillDownParadasLista.tsx:113,176,181,192` | Caixa alta | "ESTIMADO(S)"/"ESTIMATIVA" no meio do texto e `periodoId.toUpperCase()` | `<strong>` ou `Badge` "Estimativa" | 2 |
| PA12 | `RecorrenciaParadas.tsx:25,39`, `EvolucaoTendenciaParadas.tsx:83-84` | Tabela e cor | Grade de `div`; `style` com `var(--warning)`/`var(--danger)` na linha inteira; paleta T21 | Tokens `--px-*` | 2 |
| PA13 | `SemProducaoResumoView.tsx:17`, `ParetoParadasSeletor.tsx:114`, `ParetoParadas.tsx:75` | Lista | "rótulo · número" em `stx-tabela-producao-linha` com `style` inline | Lista semântica (`<dl>`) | 2 |

### 1.15 Validação da previsão — [DV]
| ID | arquivo:linha | Tema | Problema | Correção | Cat. |
|---|---|---|---|---|---|
| V1 | `ValidacaoPrevisaoPage.tsx:195-199` | Título e subtítulo | "Previsão" com P maiúsculo (T8); subtítulo em `<p style={{marginBottom:8}}>` | `subtitle` do `PageHeader` | 2 |
| V2 | `ValidacaoPrevisaoPage.tsx:201,204,209-214` | Estados e abas | Igual a P3/P4 | `Tabs`/`ErrorState`/`LoadingState` | 2 |
| V3 | `validacao-previsao/components/ListaProdutosComDetalhe.tsx:66`, `RecursosEEvidencias.tsx:34-35`, `ResumoSemanaCards.tsx:22` | pt-BR | `toFixed(1)h` com ponto; a Visão geral mostra "12,5h" | `formatarDecimalBR` | 1 |
| V4 | `ListaProdutosComDetalhe.tsx:14` × `visao-geral/components/SituacaoSemanaCard.tsx:30` | Estado | "No ritmo" é verde aqui e neutro na Visão geral | Alinhar o tom | 3 |
| V5 | `RecursosEEvidencias.tsx:28,33`; `ListaProdutosComDetalhe.tsx:55,119-122` | Tabela e botões | Grade de `div`; cor inline; `stx-btn-secondary` | `DataTable`/`Button` | 1 |
| V6 | `ResumoSemanaCards.tsx:24,28` | Superfície e selo | `stx-capacidade-reais-*` e `stx-performance-badge` | `Metric`/`Badge` | 1 |
| V7 | `analise.css:221-223` | Ícone | Os glifos de severidade ▲ ◆ ● só existem no escopo `.pxan-desvios`; os selos da Validação ficam sem glifo (informação só por cor) | Estender a regra a `.pxan` | 1 |

### 1.16 Funcionários (produção) — sem outra frente
| ID | arquivo:linha | Tema | Problema | Correção | Cat. |
|---|---|---|---|---|---|
| FP1 | `producao-real/funcionarios/FuncionariosPage.tsx:215` | Título | "Funcionários" × menu "Funcionários (produção)" (T8); sem subtítulo | Decidir o nome | 3 |
| FP2 | `FuncionariosPage.tsx:221,224,231-236` | Estados e abas | Igual a P3/P4 | `Tabs`/`ErrorState`/`LoadingState` | 2 |
| FP3 | `funcionarios/components/ResumoEquipeCards.tsx:31` | **Estado e cor** | "Atenção" usa a classe `critico` (vermelho); em Desvios e Validação "Atenção" é `atencao` (âmbar) | Classe `atencao` | **1** |
| FP4 | `funcionarios/components/CardsSinais.tsx:40` | Estado e cor | Igual a FP3 (`polaridade === "atencao" ? "critico"`) | `atencao` | 2 |
| FP5 | `funcionarios/components/DetalheFuncionario.tsx:33-35` | pt-BR | Na mesma linha, "Meta oficial: 100,0%" (vírgula) ao lado de valores de `formatarPercentualIndicador` ("98.3%") | `formatarPercentualBR` (o embrulho que a Visão geral já usa) até T1 | **1** |
| FP6 | `DetalheFuncionario.tsx:57` | Ícone | "→" entre valores, sem `aria-hidden` | `<span aria-hidden>` | **1** |
| FP7 | `funcionarios/components/ListaFuncionarios.tsx:25,33-37` | Tabela e a11y | Grade de `div`; linha `div onClick` sem teclado e sem `aria-expanded` | `<button>` na 1ª célula com `aria-expanded` | **1** |
| FP8 | `DetalheFuncionario.tsx:96,121` | Botões | `stx-btn-secondary` | `Button variant="secondary"` | **1** |
| FP9 | `analise.css:221-223` | Ícone | Igual a V7 para os selos de Funcionários | Estender a regra | **1** |
| FP10 | `ResumoEquipeCards.tsx:20` | Superfície | `stx-capacidade-reais-*` × `Metric` da Visão geral | `Metric` | 1 |

### 1.17 Custos mensais (aprovada)
| ID | arquivo:linha | Tema | Problema | Correção | Cat. |
|---|---|---|---|---|---|
| C1 | `SittechApp.tsx:451-453` (botão `:1372`), `:487-489` (botão `:1458`) | Destrutivo | Exclusão de custo fixo e pontual sem confirmação (T14) | Confirmar | 3 |
| C2 | `features/financeiro-ui/componentes.tsx:107,109` | Ícone | Navegação de mês com ‹ › em caractere (também em Faturamento) | lucide `ChevronLeft/Right` com `aria-label` | **1** |

### 1.18 Custo por hora — sem outra frente
| ID | arquivo:linha | Tema | Problema | Correção | Cat. |
|---|---|---|---|---|---|
| CH1 | `custo-hora/CustoHoraPage.tsx:245,264-266,268` | pt-BR | `toFixed(2)h`/`toFixed(1)h` com ponto ("7.50h") | `fixoBR` + " h" | 2 |
| CH2 | `CustoHoraPage.tsx:274-275` | Indisponível | Sem funcionários ativos ou sem horas produtivas, "Custo médio" e "Custo/hora empresa" mostram "R$ 0,00" (T3) | "—" quando a base for 0 | 3 |

### 1.19 Faturamento mensal — [IFA]
| ID | arquivo:linha | Tema | Problema | Correção | Cat. |
|---|---|---|---|---|---|
| F1 | `SittechApp.tsx:1658,1790,1814` | pt-BR | `toFixed(1)%` com ponto | Formatador pt-BR | 2 |
| F2 | `SittechApp.tsx:656-658` (botão `:1725`) | Destrutivo | Exclusão sem confirmação | Confirmar | 3 |
| F3 | `SittechApp.tsx:1741` | Ícone | "↺" como caractere no texto do botão | `Button icon={<RotateCcw/>}` | 2 |

### 1.20 Análise de faturamento — [IFA]
| ID | arquivo:linha | Tema | Problema | Correção | Cat. |
|---|---|---|---|---|---|
| BI1 | `SittechApp.tsx:90,1876,1956` | pt-BR | `toFixed(1)%` no tooltip e margem com ponto; eixo "1.5k" | Formatador pt-BR | 2 |
| BI2 | `SittechApp.tsx:1929` | Cor | `#7C8B93`/`#5C6B73` (cinza-azulado) na série "Custo fixo" | Token neutro `--px-ink-3` (T21) | 2 |
| BI3 | `SittechApp.tsx:746,783,815` | Cor | Cursor do tooltip com `rgba` fixo | Token | 2 |
| BI4 | `SittechApp.tsx:1855,1862,1866` | Campo | Rótulo `px-field__label` sem `htmlFor` | `htmlFor`/`id` | 2 |

### 1.21 Máquinas — [MUR]
| ID | arquivo:linha | Tema | Problema | Correção | Cat. |
|---|---|---|---|---|---|
| M1 | `maquinas/MaquinasPage.tsx:244-251` | Cabeçalho | `stx-prod-header`/`stx-prod-h1`; a contagem aparece acima do título; o botão é `stx-prod-btn-primary` | `PageHeader` + `Button` | 2 |
| M2 | `MaquinasPage.tsx:134-136,310` | Destrutivo | Excluir sem confirmação | Confirmar | 3 |
| M3 | `MaquinasPage.tsx:307-311` | Ícone | ⏸ ▶ ✎ ✕ ▲/▼ como caractere, só com `title`; a linha expansível não tem `aria-expanded` | `IconButton` lucide | 2 |
| M4 | `maquinas/components/MaquinaForm.tsx:30-52,63-64` | Campo e ícone | Rótulos sem `htmlFor`; ✓ ✕ crus | `Input`/`Select`/`IconButton` | 1 |
| M5 | `MaquinasPage.tsx:280,282,296-297,317` | Estados e selo | `div.stx-empty`; `stx-badge blueprint` "pausada" em minúscula; `style={{margin:0}}` | `EmptyState`/`Badge` | 2 |

### 1.22 Funcionários (cadastro) — sem outra frente
| ID | arquivo:linha | Tema | Problema | Correção | Cat. |
|---|---|---|---|---|---|
| FC1 | `SittechApp.tsx:1106` + `lib/constants.ts:34` | Título | `h1.stx-title` "Custo de funcionários" × menu "Funcionários" (T7, T8) | `PageHeader` com o nome do menu | 3 |
| FC2 | `SittechApp.tsx:1495` | Hierarquia | `stx-panel-title` "Funcionários" repete o título | Virar subtítulo | 2 |
| FC3 | `SittechApp.tsx:1499,1573,1578-1581` | Botões | `stx-add-btn blueprint`, `stx-btn-*` e margens inline; Custos usa `Button` | `Button` | 2 |
| FC4 | `SittechApp.tsx:1594` | Filtro e seleção | Ativos/Inativos/Todos alterna `stx-btn-primary`/`secondary`, sem `aria-pressed`; o BI usa `pxf-segmento` com `aria-pressed` (`:1848`) | Mesmo segmento do BI | 2 |
| FC5 | `SittechApp.tsx:1619-1620` | Caixa alta e destrutivo | "DESATIVAR/REATIVAR FUNCIONÁRIO" em caixa alta; desativar usa `secondary` | Caixa normal; `variant="danger"` para desativar | 2 |
| FC6 | `SittechApp.tsx:1547-1548,1570,1617-1621` | Ícone | ✓ ✕ ⧉ ✎ ⇄ só com `title` | `IconButton` | 2 |
| FC7 | `SittechApp.tsx:1505-1568` | Campo | `stx-input`/`stx-select` com rótulo sem `htmlFor` | `Input`/`Select` | 2 |
| FC8 | `SittechApp.tsx:1554,1562` | Tipografia | "férias...", "13º..." | "…" | 2 |
| FC9 | `SittechApp.tsx:1587-1589,1608` | Estados e selo | `div.stx-empty`; `stx-badge` | `EmptyState`/`Badge` | 2 |
| FC10 | `features/funcionarios/FuncionarioSituacaoModal.tsx:140` | Destrutivo e marca | "DESATIVAR FUNCIONÁRIO" em `stx-btn-primary` (verde) para uma ação destrutiva | `variant="danger"`, caixa normal | 2 |
| FC11 | `features/funcionarios/ExcluirFuncionarioModal.tsx:328-333` × `:210` | Destrutivo | "Unificar e remover" em verde; "Remover cadastro" com `stx-ex-btn-perigo` | Perigo nos dois | 2 |
| FC12 | `ExcluirFuncionarioModal.tsx:331`, `FuncionarioSituacaoModal.tsx:139` | Estado | Desabilitado simulado com `style={{opacity:.45, cursor:"not-allowed"}}` | `disabled` real | 2 |
| FC13 | `FuncionarioSituacaoModal.tsx:77,103,114,135` × `ExcluirFuncionarioModal` (`stx-ex-erro`) | Erro | Erros com `style` inline num modal e classe no outro | `Alert tone="critical"` | 2 |
| FC14 | `ExcluirFuncionarioModal.tsx:267-268` | Tabela | `<table>` sem `caption` e `th` sem `scope` | `caption` + `scope="col"` | 2 |
| FC15 | `ExcluirFuncionarioModal.tsx:297` | **Indisponível = 0** | `(p.valor ?? 0)` mostra "R$ 0,00" quando não há valor | "—" | 2 |
| FC16 | `ExcluirFuncionarioModal.tsx:19,25,32,37,319-320` | Cor e ícone | `rgba(…)` e `#fff` no `<style>`; emojis ⛔ ⚠ | Tokens; `Alert` | 2 |

### 1.23 Usuários — [MUR]
| ID | arquivo:linha | Tema | Problema | Correção | Cat. |
|---|---|---|---|---|---|
| U1 | `SittechApp.tsx:1106,2169` | Cabeçalho | `h1.stx-title` + `stx-panel-title` "Usuários com acesso ao sistema" | `PageHeader` com subtítulo | 2 |
| U2 | `SittechApp.tsx:2171,2210-2215` | Botões e espaçamento | `stx-add-btn`; `padding`/`margin` inline | `Button size="sm"` | 2 |
| U3 | `SittechApp.tsx:2183-2199,2271` | Campo | `input`/`select` crus, rótulo sem `htmlFor` | `Input`/`Select` | 2 |
| U4 | `SittechApp.tsx:2256` | Cor e caixa | Badge "inativo" em minúscula com `rgba(217,83,79,.15)` inline; Funcionários usa "Inativo" | `Badge tone="critical"` "Inativo" | 2 |
| U5 | `SittechApp.tsx:2264-2266` | Ícone | 🔑 ⏸ ▶ ✎ só com `title` | `IconButton` | 2 |
| U6 | `SittechApp.tsx:2246` | Carregamento | Mostra "Nenhum usuário cadastrado ainda." enquanto carrega | `LoadingState` antes do vazio | 3 (depende de um sinal de carregamento no hook) |
| U7 | `SittechApp.tsx:2159-2163` | Acesso restrito | Bloqueio ad hoc com `stx-section`, diferente do `AcessoNegado` | T11 | 3 |
| U8 | `SittechApp.tsx:2199,2271` × `components/shell/AccountModal.tsx:83` | Texto | A senha pede "mínimo 6 caracteres" aqui e "mínimo 4" em Minha conta | Unificar o texto **e** a regra (decisão de segurança) | 3 |

### 1.24 Importar dados — sem outra frente
| ID | arquivo:linha | Tema | Problema | Correção | Cat. |
|---|---|---|---|---|---|
| IM1 | `SittechApp.tsx:1106` | Cabeçalho | `h1.stx-title` (T7) | `PageHeader` | 2 |
| IM2 | `SittechApp.tsx:1981,1989,2000,2030,2052,2074` | Espaçamento | `gridTemplateColumns`, `marginBottom`, `minHeight`, `marginTop` inline | Classes e `gap` | 2 |
| IM3 | `SittechApp.tsx:1990-1992,2031,2053,2075` | Botões | `stx-btn-*` | `Button` | 2 |
| IM4 | `SittechApp.tsx:2028,2050,2072` | Tipografia | Placeholders com "..." | "…" | 2 |

### 1.25 Dados importados — sem outra frente
| ID | arquivo:linha | Tema | Problema | Correção | Cat. |
|---|---|---|---|---|---|
| DI1 | `SittechApp.tsx:1106` × `:2152` | Hierarquia | O título "Dados importados" se repete no `h1` e no cartão | `PageHeader` com o cartão sem título | 2 |

### Superfícies globais (fora dos 25, para referência)
| ID | arquivo:linha | Tema | Problema | Correção | Cat. |
|---|---|---|---|---|---|
| MC1 | `components/shell/AccountModal.tsx:71-73` | Modal | `stx-modal-*` sem `role="dialog"`/`aria-modal`/Esc | `Dialog` | 2 |
| MC2 | `AccountModal.tsx:77-90,101,111` | Campo, texto e erro | Rótulos sem `htmlFor`; "Aguarde..."; erro com cor e tamanho inline | `Input`, "…", `Alert` | 2 |
| GS1 | `components/shell/GlobalStyles.tsx` (69 hex) | Cor | Paleta "Estúdio" legada (`--accent` `#3ECFA5` etc.), ainda base das classes `stx-*` fora do escopo Precision | Só ao aposentar o legado (pós-RC) | 3 |

---

## 2. Totais

| Categoria | Achados |
|---|---|
| **(1)** Correção segura, só apresentação | **32** (20 fora das telas de outras frentes) |
| **(2)** Toca arquivo protegido (MISTO): só apresentação, com cuidado | **113** |
| **(3)** Exige decisão | **32** |
| **Total** | **177** |

A contagem é feita por ID das tabelas. Linhas "1/2" contam como (2), e VG2 conta como (1). Os 6 registros sem defeito ("—") ficam de fora. Por frente: [OEE] 8, [DV] 13, [MUR] 17 e [IFA] 11, total de 49. Os outros 128 estão nas telas sem outra frente e nos achados transversais.

## 3. Prioridade sugerida para a Frente A (categoria 1, fora das telas das outras frentes)

1. **FP3** `producao-real/funcionarios/components/ResumoEquipeCards.tsx:31`: "Atenção" em vermelho (`critico`). Trocar a classe para `atencao`.
2. **FP5** `funcionarios/components/DetalheFuncionario.tsx:33-35`: "100,0%" ao lado de "98.3%". Usar `formatarPercentualBR`.
3. **FP7** `funcionarios/components/ListaFuncionarios.tsx:33-37`: linha `div onClick` sem teclado. Colocar `<button aria-expanded>` na 1ª célula.
4. **FP9** `producao-real/analise.css:221-223`: glifo de severidade só em Desvios. Estender ▲ ◆ ● a `.pxan` (os selos de Funcionários hoje dependem só da cor).
5. **PA5** `paradas/components/AnaliseParadasPorRecurso.tsx:50`: seletor sem `aria-pressed`. Acrescentar o atributo.
6. **A9/A10** `producao-real/apontamento.css:37,41,58,59,62,69,73,75`: hex fixos. Trocar pelos tokens `--px-amber`, `--px-amber-wash`, `--px-ink-3`, `--px-red`, `--px-on-red`, `--px-console-2`.
7. **PV9** `previsao/previsao.css:305-307`: `.stx-icon-btn` com 32 px em toque. Acrescentar `@media (pointer: coarse)` com 44 px, igual a `cadastros.css:127`.
8. **PV8** `previsao/components/DiasEEquipeSemana.tsx:55`: `toFixed(2)h` com ponto. Usar `fixoBR(n,2)`.
9. **PR3/PR4** `produtos/components/ImagemProduto.tsx:34-50`: "Fechar foto" com 40 px e cores inline. 44 px e tokens `--px-scrim`/`--px-console*`.
10. **A13** `producao-real/EscolhaFluxoModal.tsx:20-21`: modal sem `role="dialog"`/`aria-modal`/`aria-labelledby`. Acrescentar os atributos.

Também na categoria 1, com menor impacto: FP6, FP8, FP10, PR2, PR5, C2. Os itens de categoria 1 em telas de outras frentes (P5, P7, D4–D6, V3, V5–V7, R2, R3, M4) ficam com as frentes donas.

## 4. Pendências de decisão (resumo da categoria 3)

1. **Confirmação de exclusão** (T14: produto, máquina, itens da Previsão, custos, faturamento, apontamento extra). É a de maior risco operacional.
2. **Formatador único de percentual e horas em pt-BR** (T1, T2, T4), com ajuste dos testes guardiões de texto.
3. **Regra "N/A" × "—" × "indisponível"** (T5, T6) e o tratamento de `formatBRL(null)` → "R$ 0,00" (T3, I3, I4, CH2).
4. **Nomes das telas** iguais ao menu (T8: Produtividade, Funcionários (produção), Validação da previsão, Funcionários).
5. **Barra em zero para valor N/A** no Pareto de Paradas (PA8) e formato único de minutos (PA9).
6. **Paleta dos gráficos** (T21, BI2) e versão Precision do `AcessoNegado` (T11).
7. **Senha mínima** de 4 × 6 caracteres (U8): é regra de segurança, não só texto.
8. **Tons de estado**: "No ritmo" verde × neutro (V4); comportamento dos filtros (aplicar na hora × botão "Filtrar", D2).

## 5. Limitações

- Leitura estática do código: não abri navegador nem tablet. As alturas de toque foram calculadas pelo CSS (padding + fonte), não medidas.
- `GlobalStyles.tsx` (2.674 linhas) só foi lido nos trechos citados.
- A classificação MISTO segue o manifesto de 01/12. Arquivos criados depois (ex.: `LinhaProduto.tsx`, `financeiro-ui/componentes.tsx`, `capacidade/components/*`, `EstimativaIndisponivel.tsx`) foram tratados como apresentação, porque não têm sinal de lógica. Conferir com o adendo da Fase 1 antes de mexer.
