# Fase 1 — Arquivos MISTOS: risco na troca visual e como comparar comportamento

Escrito em 01/12/2026 no worktree `chore/precision-ui-fase0`. O código de referência é o commit `a414a62`. Só leitura e documentação: nenhum arquivo existente foi alterado, nada foi refatorado e nada foi executado contra banco ou servidor.

- **Entrada:** os 71 MISTOS de `motores-protegidos.md` (41 fortes e 30 leves, achados por heurística). Cada um foi relido no código.
- **Varredura extra:** procurei sinais de lógica nos outros 69 `.tsx` de `src/**`: Supabase, fetch, hooks de dados, motores, `temPermissao`, timers, `localStorage`/`sessionStorage`, `router.push` com query string, validações e `Math`/`toFixed`.
- **Planilha:** a mesma tabela, legível por máquina, está em `mistos-risco.csv` (85 linhas: as 71 originais e mais 14 novas).

## 1. Critério de risco (explícito)

| Risco | Critério (basta um) |
|---|---|
| **ALTO** | (1) **grava** ou dispara efeito no servidor: RPC de escrita, POST, `upsertSemana`, push, fila da Escala, `window.location.reload`; (2) **decide permissão ou visibilidade de uma ação** dentro do componente, por botão ou item de menu, e não só pela trava da página inteira; (3) contém **regra de negócio não trivial** no `.tsx`: fórmula com mais de uma operação, escolha de caminho (rota, legado ou indisponível), janela de tempo ou polling que comanda um fluxo. |
| **MÉDIO** | Validação de formulário (`podeSalvar`) ou estado de fluxo em etapas; leitura assíncrona (GET/polling) sem gravação; filtros feitos no navegador; contrato de URL de *drill-down*; razão ou percentual simples (`a/b·100`) calculado no `.tsx`; chamada direta a um motor já testado dentro do render; trava de página padrão (`if (!temPermissao) <AcessoNegado/>`). |
| **BAIXO** | Formatação, arredondamento de exibição, largura de barra, soma ou contagem de valores já prontos, timer só visual, preferência de UI guardada no navegador. |

Como trocar a tela em cada caso:

- **(a) extrair** para uma função pura testada: em PR **anterior**, de refatoração, sem nenhuma mudança visual;
- **(b) casca:** o mesmo hook e os mesmos handlers, trocando só o JSX/CSS;
- **(c) não tocar:** fica fora da migração visual, ou só depois de uma decisão sua.

## 2. Resultado da reavaliação

| | ALTO | MÉDIO | BAIXO | Total |
|---|---|---|---|---|
| 71 MISTOS listados | **34** | 29 | 8 | 71 |
| MISTOS novos (não listados) | 0 | 9 | 5 | 14 |

**Reclassificações em relação à heurística da Fase 0**

- **"leve" que é, de fato, ALTO (9):**
  - `CapacidadeSemanalPage` grava `maquinasIndisponiveis`;
  - `EscalaProducaoPage` drena a fila da Escala, gera, troca, bloqueia e libera;
  - `SittechApp` faz CRUD de usuários, permissões, custos, funcionários e faturamento, além de importação, backup e ponto de equilíbrio;
  - `CoberturaEquipe` faz POST de análise com debounce e salva a carga adicional;
  - `EstoqueIntermediario` confirma, ajusta e cria controles de estoque em processo (WIP);
  - `ItensPrevistos` aplica a guarda de produtos que podem ser previstos e calcula a viabilidade;
  - `PassoApontamentos` salva os apontamentos do fechamento;
  - `FechamentoPeriodoModal` faz abrir, confirmar e *retry*, com polling;
  - `RelatoriosPage` gera uma nova versão de PDF.
- **"forte" que, na troca visual, é MÉDIO (14):**
  - por quê: são leituras ou motores já cobertos pelo golden, sem gravação nem permissão por ação;
  - quais: `VisaoGeralPage`, `DesviosPage`, `FuncionariosPage`, `IndicadoresProducaoPage`, `ParadasPage`, `ValidacaoPrevisaoPage`, `DrillDownParadasLista`, `RecorrenciaParadas`, `SemProducaoResumoView`, `CampoImagemProduto`, `UnificarConectorBanner` (a gravação fica na página), `VerificarArquivo`, `SeloFechamento` e `EscalaTvPage`.
- **Não são MISTOS de produção (2):**
  - `src/app/dev/apontamento-simplificado/page.tsx` e `src/app/dev/fechamento/page.tsx` são *harnesses* de DEV que só trocam `window.fetch` por respostas simuladas;
  - ficam como **BAIXO, (c)**;
  - são úteis como fixture para comparar telas antes e depois.

**MISTOS novos encontrados (14)**

- **9 MÉDIO:**
  - `DatePicker` e `MonthPicker` (`src/components/shared`) aplicam máscara e limites `min`/`max`, e ao sair do campo voltam ao valor anterior (`DatePicker.tsx:122-145`);
  - oito componentes montam a URL de *drill-down* (o contrato com a tela de destino): `SaudeFabricaCards.tsx:23`, `PrincipaisAtencoes.tsx:24-30`, `DetalheDesvio.tsx:82-88`, `DetalheFuncionario.tsx:21`, `ListaProdutosComDetalhe.tsx:21,119-122` e `IntelligenceEvidenceList.tsx:37`;
  - `DiasEEquipeSemana.tsx:35,82` chama `resumirEquipe` e bloqueia funcionário inativo.
- **5 BAIXO:**
  - `RecursoPressionadoCard` e `OcorrenciasAbertasCard` (`toFixed` e navegação fixa);
  - `IntelligenceLoading` (relógio de 1 s);
  - `ImagemProduto` (tecla Esc);
  - `Recolhivel` (`sessionStorage`).

Conferidos e **não** MISTOS: `LoginScreen`, `RecoveryPasswordScreen`, `ProdutoForm` e `MaquinaForm` (só recebem callbacks); `AjustarCapacidadeModal` (só `ehIndisponivel`); as páginas de 5 a 10 linhas em `src/app/**`.

## 3. Achados transversais (valem para várias telas)

**T1 — "Meta semanal" da Sidebar: a fórmula se repete em 15 telas e não é a mesma em todas (defeito preexistente)**

- **Onde se repete:**
  - 13 telas usam `calcularMetaFaturamento(custo, 20)` com a margem **fixa em 20** e `resumoSemana.valorPrevisto`;
  - exemplos: `VisaoGeralPage.tsx:104`, `ProdutosPage.tsx:124`, `CapacidadeSemanalPage.tsx:105`, `ProducaoRealPainelPage.tsx:159`.
- **Onde diverge:**
  - `PrevisaoSemanalPage.tsx:247-253` e `SittechApp.tsx:849-877` usam `toNumber(margemDesejada)`, a margem configurada;
  - quando não há previsto lançado, **o card pode mostrar valores diferentes conforme a tela aberta**.
- **O hook `useMetaSemanalShell`** (`src/hooks/useMetaSemanalShell.ts`) já reúne a versão com margem 20. Hoje só `EscalaProducaoPage` e `RelatoriosPage` o usam.
- **Pré-requisito:**
  - extrair `calcularMetaSemanalSidebar({ fixedCosts, funcionarios, previsoes, semanaISO, margemPct }) → { metaSemanalFinal, metaSemanalUsaPrevisto, metaInvalida }`;
  - cada tela continua passando a **sua** margem (20 ou `margemDesejada`);
  - não trocar as páginas pelo hook, porque ele dispara outra cascata de `useCadastrosBase`/`useFuncionarios`/`usePrevisoes`/`useCustos` e isso muda as requisições de rede;
  - **unificar a margem é decisão de negócio sua** e fica fora da troca visual.

**T2 — "Casca" de página duplicada (≈15 páginas)**

- **O que se repete em cada página:**
  - hooks carregados em **cascata** (cada um espera o anterior: `useCadastrosBase` → `useFuncionarios` → `useMaquinas` → `useProdutos` → `usePrevisoes` → `useCustos`);
  - tela de Recovery e tela de Login ou carregando;
  - trava de permissão da página com `AcessoNegado`;
  - `onNavigateTab = router.push('/?aba=…')` e `onMetaClick = router.push('/')`.
- **Pré-requisito:** criar `PaginaProtegida({ permissao, carregando, auth, children })`, que só monta o JSX dessas três saídas. A ordem dos hooks continua dentro de cada página.
- **Comparação:** RTL renderizando cada página com os hooks simulados, verificando qual tela aparece em cada estado (recovery, carregando, não autenticado, sem permissão, ok) e a **ordem dos `enabled`** passados aos hooks.

**T3 — URL de *drill-down* (8 componentes)**

- `URLSearchParams` com `dataInicial`, `dataFinal`, `produtoId`, `maquinaId` e `operacaoId`, montado à mão em cada lugar;
- quem recebe: `IndicadoresProducaoPage.tsx:125-131`, `ParadasPage.tsx:121` e `FuncionariosPage.tsx:112-118`;
- **pré-requisito:** `montarQueryDrillDown(filtros): string`, com teste de igualdade de string contra a montagem atual.

**T4 — "Agora" não é igual em todas as telas**

- `VisaoGeralPage.tsx:111` congela `agora` na montagem;
- `ValidacaoPrevisaoPage.tsx:113` usa `new Date()` dentro do `useMemo`, ou seja, recalcula a cada mudança de dependência;
- `EvolucaoTendenciaParadas.tsx:25-29` usa `toISOString()` (**UTC**): depois das 21h em São Paulo, "hoje" já é o dia seguinte;
- `PeriodoSeletorModal.tsx:24-25` congela data e hora de SP na abertura;
- a nova interface precisa **reproduzir** cada comportamento; corrigir é decisão à parte.

**T5 — Sentinelas e textos que são regra**

- "N/A" para denominador zero (`SituacaoSemanaCard.tsx:62`, `ProdutosProgramadosLegado.tsx:58`);
- "—" para indisponível (`Sidebar.tsx:319`, `ProdutosPage.tsx:419-425`);
- `IndicadorIndisponivel` em produto com rotas alternativas;
- `StatusProgramacao.tsx:106-107` divide **sem** proteger o zero; o comportamento atual precisa ser preservado e o caso deve ganhar teste antes da troca.

## 4. Ferramentas de comparação disponíveis (verificado em `package.json`)

| Técnica | Situação |
|---|---|
| Golden de funções puras | `src/__golden__/*.golden.test.ts`, com 72 snapshots (ver `golden-master.md`) |
| Testes de componente | `@testing-library/react` 16, `jsdom` e `vitest` **já instalados**; há 19 `.test.tsx` existentes (citados abaixo) |
| Comparar chamadas | `vi.mock("@/services/supabase-client")`, `vi.mock("@/lib/escala/disparar")`, `vi.mock("./api")`; verificar `toHaveBeenCalledWith` com **os mesmos argumentos** e a mesma ordem antes e depois |
| Playwright (fluxo E2E) | **Não está em `a414a62`.** No worktree há, sem commit e vindos de outra sessão, `@playwright/test 1.65.1` em `package.json` e a pasta `e2e/`. Estes cenários só passam a valer depois que isso for revisado e entrar no repositório. Até lá, a parte E2E fica manual no navegador |
| Comparar payloads de rede | Gravar, no banco isolado, o fluxo da tela antiga e da nova. A Fase 0 documenta esse banco em `ambiente-e-recuperacao.md` e `testes-gravacao-e-rls.md`. A gravação pode ser feita via Chrome DevTools (HAR) ou `page.on('request')`. Depois, comparar URL, método e corpo JSON normalizado (sem `idempotency_key`/`chave`/UUID e sem horários). Os harnesses `/dev/fechamento` e `/dev/apontamento-simplificado` permitem comparar o fluxo do tablet sem banco |

Padrão do teste de componente "antes = depois":

1. escrever o teste contra o `.tsx` **atual** e deixá-lo verde no PR de extração;
2. o PR visual não pode alterar esse teste, a não ser seletores por texto/papel (`getByRole`) quando o rótulo for igual;
3. medir chamadas, argumentos, textos de regra (N/A, —, ENCERRADO) e números formatados.

## 5. Inventário por fase da migração

Legenda das colunas: **Lógica** (arquivo:linha), **R** (risco), **T** (forma de trocar: a/b/c), **Comparação**.

### Fase 2 — Visão geral (piloto)

| Arquivo | Lógica | R | T | Comparação |
|---|---|---|---|---|
| `producao-real/visao-geral/VisaoGeralPage.tsx` | Cascata de 6 hooks :61-75; `podeVer` = `producao_real_historico` :83 e trava :152; busca única da janela :89-94; meta da Sidebar (T1) :96-106; `agora` congelado :111; `gerarVisaoGeralProducaoReal` :114-121 | MÉDIO | b (+T1, T2) | Golden `producaoReal.golden.test.ts` (cenários "visão geral"; os casos 11/12 de `visaoGeral.test.ts` já falham, ver `falhas-preexistentes.md`). RTL: simular hooks e verificar argumentos de `gerarVisaoGeralProducaoReal` e `janelaHook.buscar(JANELA_HISTORICA_BUSCA_DIAS)` chamado **1 vez**. Playwright: números das 5 faixas iguais; mesmas RPCs `obter_*` na mesma quantidade |
| `visao-geral/components/SituacaoSemanaCard.tsx` | `pct = producaoAcabadaObservada/previsto·100` ou `null` :52; barra limitada a 100 :60; "N/A" :62; navegação :35,55 | MÉDIO | a: `percentualRealizadoPrevisto(item): number \| null` | RTL com `previsto` 0 e maior que 0: texto "N/A" e "x,y%". Golden `producaoReal` (forecast) |
| `visao-geral/components/ParadasResumoCard.tsx` | *Drill-down* :28-31 (T3); fatia com `flex: Math.max(pct,1)` :81; legenda `%` :85 | MÉDIO | a (T3) | RTL: `router.push` com a URL exata |
| *novos:* `SaudeFabricaCards.tsx`, `PrincipaisAtencoes.tsx` (MÉDIO, T3); `RecursoPressionadoCard.tsx`, `OcorrenciasAbertasCard.tsx` (BAIXO) | URLs de *drill-down*; `toFixed(1)` de horas | — | a / b | RTL `router.push` |

**Pré-requisitos (PRs de refatoração antes do visual):**

1. `calcularMetaSemanalSidebar` (T1), com teste de igualdade contra as 15 telas;
2. `montarQueryDrillDown` (T3);
3. `percentualRealizadoPrevisto`;
4. teste RTL da `VisaoGeralPage` com os hooks simulados.

### Fase 3 — Navegação global

| Arquivo | Lógica | R | T | Comparação |
|---|---|---|---|---|
| `components/shell/Sidebar.tsx` | **Visibilidade do menu por permissão** :159-283 (grupos `financeiro`/`funcionarios`/`produtos`/`maquinas`/`custo_hora`, `previsao`/`capacidade`, `escala_producao`/`_tv`, `escala_relatorios`, `producao_real_*`, `ausencias_funcionarios`, combinação `previsao && producao_real_historico` :280); card de meta só com `financeiro` e "—" se `metaInvalida` :315-322; menu da conta (clique fora e Esc) :70-87 | **ALTO** | a: `itensMenuVisiveis(usuario): {grupo, chave, href \| aba}[]`; b para o JSX | RTL por perfil (admin, `PRESET_SUPERVISAO_PRODUCAO`, só financeiro, só apontamento): snapshot da **lista de itens e destinos**. Também `__linha_de_base__/permissoes.baseline.test.ts` |
| `components/shell/AccountModal.tsx` | Assinatura push: `suportaPush`, `subscriptionLocalExiste` :37-42; `ativarNotificacoes(usuario.id)` / `desativarNotificacoes` :45-61; troca de senha via `onSalvar` | **ALTO** | b | RTL com `@/lib/push/browserPush` simulado: mesma chamada e argumento; mensagem de erro igual |
| `intelligence/components/IntelligenceTrigger.tsx` | Visível só com `producao_real_historico` :21,34; atalho Ctrl/⌘+K :23-32 | **ALTO** | b | RTL: perfil sem permissão retorna `null`; Ctrl+K alterna o painel |
| `legacy/SittechApp.tsx` (2.310 linhas, `@ts-nocheck`) | `?aba=` :137; redireciono por perfil :169-170; CRUD de usuários e permissões :262-303; custos fixos/variáveis :407-465; funcionários :532; `ehAdmin` decide desativar/unificar :556-562,1610-1612; faturamento :614-637; meta com `margemDesejada` :849; **ponto de equilíbrio `custo/0,91`** e `/(52/12)` :854-855; crescimento % mês a mês :862-870; backup :906-922; importação que cria funcionários e receitas :949-990 | **ALTO** | **c** em bloco; migrar aba por aba (cada aba vira rota própria com extração prévia) | `__linha_de_base__/defeitos/custosMensais.repro.test.tsx`; por aba: Playwright com valor exibido e corpo de cada gravação (hooks `custosHook`/`faturamentosHook`/`usuariosHook` simulados em RTL) |
| `funcionarios/ExcluirFuncionarioModal.tsx` (aberto só pelo legado) | `carregarResumo` :60-66; `simularExclusao` com decisões :89-111; `removerCadastroVazio` :118; `executarExclusao(..., plano.assinatura)` :129 | **ALTO** | b | `funcionarios/__tests__/exclusao.test.ts`; RTL: `executarExclusao` recebe a **mesma assinatura** do plano simulado |
| `funcionarios/FuncionarioSituacaoModal.tsx` | `carregarResumo` + `listarSituacao` :30; `desativar`/`reativarFuncionario(id, data, motivo)` :50 | **ALTO** | b | `situacao.test.ts`; RTL com a API simulada |
| `app/dev/intelligence/page.tsx` | Harness: `getSession` + `fetch('/api/intelligence/chat')` :51-64; trava :42 | ALTO (DEV) | c | Fora da migração |
| *novos:* `shared/DatePicker.tsx`, `shared/MonthPicker.tsx` (MÉDIO); `IntelligenceEvidenceList.tsx` (MÉDIO); `IntelligenceLoading.tsx` (BAIXO) | Máscara/min/max/reversão :122-145; *drill-down* :37; relógio de 1 s :28-36 | — | b | RTL: digitar `31/12/2026` com `max` menor não chama `onChange`; `IntelligenceEvidenceList.test.tsx` existente |

**Pré-requisitos:**

1. `itensMenuVisiveis` extraída e testada por perfil;
2. T1 aplicado à Sidebar (ela recebe `metaSemanalFinal` pronto; manter assim);
3. **decisão sua** sobre as abas legadas `?aba=` (hoje sem trava própria; ver `plano-arquitetura` §4);
4. `SittechApp` **não** entra na troca visual da navegação: só a Sidebar e o Shell.

### Fase 4 — Produtos

| Arquivo | Lógica | R | T | Comparação |
|---|---|---|---|---|
| `produtos/ProdutosPage.tsx` | Custo/hora por operação :104-107; **ordenação por lucro/hora** (melhor rota no produto único, senão `calcularMargemProduto`) :132-139; margem por linha :377; texto do fluxo (metas por período e máquinas) :397-402; "—" sem roteiro :419-425; cores só para produto ativo :379-381; `submitProduto` (validação nome/valor :169; atualizar/criar; **depois** foto salvar/remover, sem atomicidade) :168-184; criar operação :161-166; ativar/remover :197-203; trava `produtos` :241 | **ALTO** | a: `ordenarProdutosDaTabela(produtos, modelos, custos, periodos)`, `textoFluxoProduto(p, maquinas, periodos)`, `salvarProdutoComFoto(deps, form, roteiro, escolhaImagem)`; b para o JSX | Golden `custosProdutoCanonico.golden.test.ts` (`calcularMargemProduto`, `margemPorRota`, `ordenarProdutosPorLucroHora`); `produtos/__tests__/calculations.test.ts`. RTL: `criarProduto`/`atualizarProduto`/`salvarImagem`/`removerImagem` com o mesmo corpo e a mesma ordem. Playwright: ordem das linhas e valores das colunas custo/margem/lucro-hora |
| `produtos/components/CampoImagemProduto.tsx` | `validarArquivoImagem` :27; object URL criada/revogada :20-21 | MÉDIO | b | `produtos/__tests__/imagem.test.tsx` (existente) |
| `produto-canonico/components/ValoresPorRota.tsx` | Destaca a melhor rota por `Math.max(lucroHora)` :23; texto `%`/R$ :31 | MÉDIO | b | `ValoresPorRota.test.tsx` (existente) |
| `produto-canonico/components/RotasDoProduto.tsx` | Lista "a, b e c" :24; margem `toFixed(0)` :35 | BAIXO | b | `RotasDoProduto.test.tsx` (existente) |
| *novo:* `produtos/components/ImagemProduto.tsx` | Esc fecha o zoom :13-16 | BAIXO | b | `imagem.test.tsx` |

**Pré-requisitos:**

1. `ordenarProdutosDaTabela` e `textoFluxoProduto`;
2. `salvarProdutoComFoto`, que mantém a não atomicidade atual (decisão registrada no plano, §4);
3. teste RTL do formulário com os hooks simulados.

### Fase 5 — Previsão

| Arquivo | Lógica | R | T | Comparação |
|---|---|---|---|---|
| `previsao/PrevisaoSemanalPage.tsx` (963 linhas) | `realizadoPorProduto` :158-164; **`upsertSemana` grava dias e equipe "como a tela mostrou"** na 1ª gravação :169-174; simulação :187-189,485; capacidade com sentinela de rotas alternativas :194-207; andamento atual × legado :209-234; meta com `margemDesejada` :247-253; `submitPrevItem` :274-294; **`unificarConector`: `supabase.from('previsoes')` + `rpc('produto_unico_unificar_previsao')` + `reload`** :308-315; encerrar com `confirm`/`prompt` :318-323; excluir :325; carga adicional :331-339; **`aplicarAjusteCapacidade`** (`quantidade := maximoPossivel`; nunca com rotas alternativas) :343-354; trava :396; `onEncerrar` só com `previsao` :681; cor do histórico ≥100/≥70 :806; `ItensRealizados.submit` :870-883 | **ALTO** | a: `extrasSnapshotSemana(semanaRec, dias, equipe, campos)`, `aplicarAjusteCapacidade(itens, resultados)`, `somarRealizadoPorProduto`, `itemPrevistoDoForm`, `classeHistoricoPct`; mover `unificarConector` para `features/produto-canonico/servico` (mesma consulta e mesma RPC); b para o JSX | Goldens `previsaoCapacidade` e `previsaoAndamento` (o golden já usa **réplica literal** do ajuste: depois da extração, passar a importar a função real e o snapshot não pode mudar). RTL: `previsoesHook.upsertSemana` simulado, verificando o objeto exato em criar/editar/excluir item, ajuste, simulação→aplicar e adicional. Playwright: os mesmos fluxos e o payload de rede de `previsoes`/RPC |
| `previsao/components/CoberturaEquipe.tsx` | Flag `useWipModo` :115; rascunho reiniciado por assinatura :122-156; **payload** :158-171; POST `analisarCoberturaNoServidor` com proteção contra corrida :174-198; **debounce de 700 ms** após a 1ª análise :200-204; `preencherSugestao` (1º item por produto) :222-244; `salvar` :246-259 | **ALTO** | a: `montarPayloadCobertura(itens, rascunho, rascunhoEtapas, modoWip, etapasDe)`, `preencherRascunhoComSugestao`; b | `produto-canonico/__tests__/indicadoresRotas.test.tsx` (já renderiza); `confirmacaoSugestao.test.ts`. RTL com `vi.useFakeTimers`: digitar e conferir 1 POST após 700 ms com o corpo exato; `onSalvarAdicional` com o mesmo mapa |
| `previsao/components/EstoqueIntermediario.tsx` | `consultarWip` :53-68; pares origem→seguinte (sem rotas alternativas) :70-74; **`acaoWip`** confirmar/ajustar/criar controle com `crypto.randomUUID` :80-90,163-164,199; estimado arredondado :94,121; `exigeMotivo` :122 | **ALTO** | a: `paresDeEtapasWip(produtos, idsAlt)`, `corpoAcaoWip(modo, id, qtd, motivo)`; b | `estoqueIntermediarioRotas.test.tsx`, `estoqueIntermediarioTexto.test.ts`. RTL: corpo de `acaoWip` igual, ignorando `chave` |
| `previsao/components/ItensPrevistos.tsx` | `produtosSelecionaveisPrevisao` (guarda do cutover; decide o que pode ser previsto); `viabilidadeItemComRotas` :76-81; **uso da equipe em horas-máquina** :83-85,298-300; `calcularMaquinasDaEtapa` :139; `calcularFuncionariosTotalSemana` dentro do JSX :288; texto de gargalo :255 | **ALTO** | a: `usoEquipeHorasMaquina(analise, equipeCount, horasSemana)`; b | `fotoItensPrevistos.test.tsx`, `planejamentoUi.test.tsx`; golden `previsaoCapacidade` (viabilidade, funcionários necessários) |
| `produto-canonico/components/UnificarConectorBanner.tsx` | Confirmação em 2 passos e erro devolvido por `onUnificar` :22-29 | MÉDIO | b | `unificarPrevisao.test.tsx`, `planejamentoUi.test.tsx` |
| `previsao/components/StatusProgramacao.tsx` | % atingível/uso calculado no JSX, **sem proteção para zero** :105-107; folga/excesso :113; limitante :121; barra :147 | MÉDIO | a: `indicadoresCapacidadeReais(cap)` (preservando NaN/Infinity atuais) | `indicadoresRotas.test.tsx`; golden `previsaoCapacidade` (`calcularCapacidadeMaximaSemana`). RTL com previsto 0 |
| `previsao/components/AtingibilidadePrevisto.tsx` | Limiar de cor 99,95% :66; texto da margem :119 | MÉDIO | b | `atingibilidadeTexto.test.ts`; RTL com 99,94/99,95 |
| `previsao/components/CargaAdicionalEtapas.tsx` | `acabadoDe` :57; soma de estoque :62; alerta absorvido < programado :112 | MÉDIO | b | `adicionalEtapas.test.ts`; RTL |
| `previsao/components/ProdutosProgramados.tsx` | Barra limitada a 0..100 :49; cor ≥100 :84 | BAIXO | b | `fotoItensPrevistos.test.tsx`, `indicadoresRotas.test.tsx` |
| `previsao/components/ProdutosProgramadosLegado.tsx` | "N/A" e % :58-59,91 | BAIXO | b | Golden `previsaoAndamento` (legado); RTL |
| *novos:* `DiasEEquipeSemana.tsx` (MÉDIO: `resumirEquipe` :35, inativo bloqueado :82), `Recolhivel.tsx` (BAIXO: `sessionStorage`) | — | — | b | `diasEEquipe.test.ts`; RTL |

**Pré-requisitos (os mais pesados do projeto):**

1. Extrações da `PrevisaoSemanalPage`, cada uma em PR próprio com o golden verde. Primeiro `aplicarAjusteCapacidade` (o golden passa a importar a função real), depois `extrasSnapshotSemana` e `unificarPrevisaoSemana`.
2. `montarPayloadCobertura` com teste de payload e debounce.
3. `paresDeEtapasWip` e `corpoAcaoWip`.
4. Testes RTL de gravação (`upsertSemana`, `acaoWip`, `analisarCoberturaNoServidor`) escritos **antes**.

### Fase 6 — Demais módulos

| Arquivo | Lógica | R | T | Comparação |
|---|---|---|---|---|
| `custo-hora/CustoHoraPage.tsx` | Horas produtivas por funcionário e empresa :71-76; custo médio :77; `calcularCustoHoraEOperacoes` :78-81; custo/hora Sittech individual :83-86; duração do período :233; trava `custo_hora` :140 | **ALTO** | a: `resumoCustoHoraEmpresa(periodos, funcionarios, fixedCosts, diasUteis)`; b | Golden `custosProdutoCanonico` (custo/hora); `custo-hora/__tests__/calculations.test.ts`; `periodos.test.ts` |
| `maquinas/MaquinasPage.tsx` | `submitMaquina` (nome obrigatório) :112-120; criar operação :104-109; ativar/remover :127-133; ordenação :86; trava :175 | **ALTO** | b | `maquinas/__tests__/calculations.test.ts`; RTL com `maquinasHook` simulado |
| `capacidade/CapacidadeSemanalPage.tsx` | Indisponibilidade efetiva e alocação com sentinela :111-127; contagens :131-140; **grava `maquinasIndisponiveis`** :142-146; status da linha (Atendido / Sem capacidade / Déficit `ceil`) :358; `Math.floor` alocada :356; % de uso e "mais 1 máquina por" :371-389; trava :188 | **ALTO** | a: `resumoCardsCapacidade(alocacao)`, `statusLinhaAlocacao(r)`, `alternarMaquinaIndisponivel(semanaRec, id)`; b | `paginaRotasAlternativas.test.tsx` (já renderiza a página); golden `previsaoCapacidade` (`calcularAlocacaoSemanal`, capacidade inicial); `indisponibilidadeEfetiva.test.ts` |
| `ausencias/AusenciasPage.tsx` | Mês padrão :44-49,114; "funcionário chegou" `encerrarAtraso` :135-142; **resumo mensal e disponibilidade %** :146-161,392; trava :205 | **ALTO** | a: `resumoMensalAusencias(ausencias, funcionarios, jornada, diasUteis, dataInicial)`; b | `ausencias/__tests__/resumoHistorico.test.ts`, `calculations.test.ts`; RTL |
| `ausencias/AusenciaDetalheModal.tsx` | `calcularAusencia` :46; `podeSalvar` (motivo obrigatório) :53-55; `onEditar` :60; `validarChegadaInformada` :83; `encerrarAtraso` :88; corrigir início :98 | **ALTO** | b | `atrasoAberto.test.ts`, `calculations.test.ts`; RTL com o payload de `onEditar` |
| `ausencias/RegistrarAusenciaModal.tsx` | `gerarDiasDoIntervalo` :62; `calcularAusencia` :67; nova chave de idempotência por tentativa :90; `onAbrirAtraso` :102; lote :110-116; registro :128-134 | **ALTO** | b | `lote.test.ts`; RTL: a mesma chave é reaproveitada no *retry* e uma nova é criada depois de cancelar |
| `relatorios/RelatoriosPage.tsx` | Trava `escala_relatorios` :37; debounce de 300 ms :49-52; `buscarArquivo` :55-60; versões :70; download :76; **gerar nova versão com `confirm`** :79-89; paginação :155 | **ALTO** | b | `relatorios/__tests__/arquivo.test.ts`; RTL com a API simulada |
| `app/relatorios/escala/verificar/[id]/page.tsx` | **Server component público** com `criarClienteAdmin()` :20; data SP fixa em −3 h :11-15 | **ALTO** | **c** (só estilo, sem tocar em consulta e campos) | Comparar o HTML de 1 id conhecido no DEV antes e depois |
| `verificar/[id]/VerificarArquivo.tsx` | SHA-256 local do arquivo comparado ao hash :10-12 | MÉDIO | b | RTL com arquivo de hash conhecido |
| `paradas/components/EvolucaoTendenciaParadas.tsx` | **Janelas 7 + 7 dias com `toISOString` (UTC)** :25-29,49-55; regra de cobertura do filtro :59; comparativo :61 | **ALTO** | a: `janelasTendencia(hojeISO)` (preservando o UTC) | Golden `producaoReal` (`calcularComparativoTendenciaParadas`); teste novo de janelas com relógio falso às 21h30 em SP |
| `desvios/DesviosPage.tsx` | Trava :102,161; busca única :105-110; `gerarFilaDesvios` :120; filtros no navegador :122-130 | MÉDIO | b (+T1/T2) | Golden `producaoReal` (desvios); `desvios.test.ts` |
| `funcionarios/FuncionariosPage.tsx` | Filtro de contexto vindo da URL :112-118,122-138; `gerarAnaliseFuncionarios` :119 | MÉDIO | a: `filtrarAnalisePorContexto` | Golden `producaoReal` (funcionários); `funcionarios.test.ts` |
| `funcionarios/components/CardsSinais.tsx` | Períodos com sinal = `round(pct/100·períodos)` :37 | MÉDIO | b | `funcionarios.test.ts`; RTL |
| `indicadores/IndicadoresProducaoPage.tsx` | Filtros iniciais da URL (padrão de 7 dias) :125-131; aplicar/limpar :138-149; busca automática :161-166; resumo, agrupamentos, pareto e econômico :170-207; trava :250 | MÉDIO | a: `filtrosIniciaisDaUrl(params, hoje)` | Golden `producaoReal` (resumo/agrupamentos/econômico); `indicadores/__tests__/*` |
| `indicadores/components/ParetoParadas.tsx` | **Agregação local por máquina** sem teste :93-103; arredondamento :26 | MÉDIO | a: exportar `agruparIndicadoresParadasPorMaquina` e testar | Teste novo |
| `indicadores/components/EvolucaoDiariaChart.tsx` | `Math.round` P/A/OEE :19-21 | BAIXO | b | RTL |
| `paradas/ParadasPage.tsx` | URL :121; filtro de origem e trechos :167-179; resumo e impacto :181-190; trava :232 | MÉDIO | a: `filtrarParadasPorOrigem` | Golden `producaoReal` (paradas) |
| `paradas/components/DrillDownParadasLista.tsx` | Custo ocioso, capacidade e valor não realizado por linha (motor no render) :114-116; hora e data SP :38-46 | MÉDIO | b | `paradas/__tests__/calculations.test.ts`; golden (ocorrência atravessando períodos) |
| `paradas/components/ParetoParadasSeletor.tsx` | Agregação local por máquina :30-45; `baseConfiavel ? round : 0` :56 | MÉDIO | a (exportar e testar) | Golden `producaoReal` (pareto por métrica) |
| `paradas/components/RecorrenciaParadas.tsx`, `SemProducaoResumoView.tsx` | Motor no render :15 / :28 | MÉDIO | b | Golden `producaoReal` (recorrência, sem produção) |
| `paradas/components/ResumoParadasCards.tsx` | h/min :11-12 | BAIXO | b | Golden (resumo) |
| `validacao-previsao/ValidacaoPrevisaoPage.tsx` | Trava combinada `previsao && producao_real_historico` :99,146; `gerarValidacaoPrevisao(..., new Date())` dentro do `useMemo` (T4) :112-114 | MÉDIO | b | Golden `producaoReal` (validação) |
| *novos:* `DetalheDesvio.tsx`, `DetalheFuncionario.tsx`, `ListaProdutosComDetalhe.tsx` | URLs de *drill-down* (T3) | MÉDIO | a | RTL `router.push` |

**Pré-requisitos:**

1. `resumoCustoHoraEmpresa`, `resumoMensalAusencias`, `janelasTendencia`, as agregações locais por máquina (2) e as funções da Capacidade;
2. T1/T2/T3;
3. Custos mensais (legado) só depois da sua decisão sobre o defeito preexistente.

### Fase 7 — Apontamento (tablet)

| Arquivo | Lógica | R | T | Comparação |
|---|---|---|---|---|
| `producao-real/ProducaoRealPainelPage.tsx` (756 linhas) | Abrir resumo com vários lançamentos :123-146; **permissões por ação** `escala_fechamento` :166, `escala_fechamento_excecao` :168, `producao_real_ocorrencias` :395, converter :710; plano futuro / aguardando modo (*fail-closed*) :175-177; `estadoFechamentoApi` :178-183; **grade do tablet: postos programados, *fail-closed*** :191-210; candidatas a adicionar :211-214; **janela de troca (5 min antes do fim)** :217-218; `mostrarFechamento` :221; contagens e % fechadas :223-238; **fluxo único de apontamento** :287-296; trava :365 | **ALTO** | a: `decidirGradeTablet({planoFuturo, aguardando, estadoGrade, ids, extras, todas})`, `estaNaJanelaDeTroca(periodo, dataSP, horaSP)`, `podeMostrarFechamento(...)`, `usaFluxoUnico(...)`; b | `painelPlanoFuturo.test.tsx`, `planoFuturoOperacional.test.tsx`, `lancamentosMaquina.test.ts`, `fechamento/__tests__/textos.test.ts`. Testes novos das 4 funções (tabela de verdade). Playwright em tablet (768×1024): grade exibida por estado e por perfil |
| `producao-real/ApontamentoModal.tsx` | `podeSalvar` (refugo ≥0, **sem** refugo ≤ produzido, diferente da edição) :76-83; **RPC `registrar_apontamento_producao[_retroativo]`** com idempotência :93-114; `agendarFechamentoEscala` :123; lê `apontamento_paradas` e soma :125-129; `calcularPerformance` :131-140 | **ALTO** | b | RTL: `supabase.rpc` simulado com **nome e objeto de argumentos idênticos** (normal e retroativo); `agendarFechamentoEscala` chamado 1 vez; performance exibida |
| `producao-real/ResumoApontamentoModal.tsx` | Carrega paradas automáticas e manuais :99-118; soma :120-121; inclui funcionário inativo original :125-128; validação (refugo ≤ produzido, motivo da alteração) :133-140; **RPCs** converter :148, editar :158, editar sem produção :214, excluir :237; período confirmado → `ReabrirPeriodo` | **ALTO** | a: `validacaoEdicaoApontamento(campos)`; b | `editarApontamentoProdutoUnico.test.tsx`; RTL com os argumentos das 4 RPCs |
| `producao-real/RegularizacaoHistoricaModal.tsx` | `regularizacao_historica_estado` :76-89; datas sem plano futuro :71; combinações por máquina e produto :94-101; `validoProducao` :110; **regularizar / regularizar sem produção / excluir** :118-138 | **ALTO** | b | `regularizacaoHistorica.ui.test.tsx` (existente) |
| `producao-real/SemProducaoModal.tsx` | Chave de idempotência por abertura :45; "outro" exige descrição :52-53; **RPC `registrar_sem_producao[_retroativo]`** :61-75; agenda o fechamento | **ALTO** | b | RTL com os argumentos da RPC |
| `producao-real/AbrirOcorrenciaModal.tsx` | Lê `motivos_parada` :70-80; trocar máquina limpa o produto :89; `podeSalvar` :93; **RPC `abrir_ocorrencia_maquina`** :101; push `notificarOcorrencia` e `dispararProcessamentoEscala` :122-123 | **ALTO** | b | RTL: RPC, push e Escala chamados na mesma ordem |
| `producao-real/EncerrarOcorrenciaModal.tsx` | **RPC `encerrar_ocorrencia_maquina`** :44; push e Escala :56-57; hora SP :27 | **ALTO** | b | Idem |
| `producao-real/ApontamentosRealizadosPage.tsx` | **Botão Regularizar só com `escala_fechamento_excecao`** :248; converter :381; nome do funcionário pela view :106-120; filtros e busca :127-135; trava :180 | **ALTO** | b (+T1/T2) | RTL por perfil: botões presentes ou ausentes |
| `apontamento-simplificado/PassoApontamentos.tsx` | Estado `estadoApontamentosApi` + `linhasIniciais` :45-60; não salvo :65-66; `completude`/`bloqueiosParaSalvar`/`problemasDoConjunto`/`paraRpc` :68-71; **`salvarApontamentosApi`** :82; extra com UUID :215 | **ALTO** | b | `apontamento-simplificado/__tests__/ui.test.tsx`, `passoNaoLiberado.ui.test.tsx`, `dominio.test.ts`; harness `/dev/apontamento-simplificado` |
| `fechamento/FechamentoPeriodoModal.tsx` | Plano futuro *fail-closed* :40-41; `abrirFechamentoApi` :42-52; **físico inteiro ≥ 0** :55-60; `pode` (pendentes, não salvo, exceção com motivo ≥5) :62-64; **`confirmarFechamentoApi` + polling de 900 ms + timer de 700 ms + trava de duplo clique** :66-82; `retryFechamentoApi` :83-92 | **ALTO** | a: `linhasEstoqueFisico(buffers, valores)`, `podeConfirmarFechamento(...)`; b | `apontamento-simplificado/__tests__/ui.test.tsx` (renderiza o modal); `lib/escala/fechamento/__tests__/*`; harness `/dev/fechamento?cenario=` para screenshots antes e depois |
| `fechamento/ReabrirPeriodo.tsx` | `erroDePeriodoConfirmado` (texto `FECHAMENTO_PERIODO_EM_FECHAMENTO`) :8-10; motivo ≥3 :21; **`reabrirPeriodoApi`** :23 | **ALTO** | b | RTL com a API simulada; teste da função de reconhecimento |
| `producao-real/ParadasManuaisEditor.tsx` | `podeAdicionar` (minutos >0, descrição exigida pelo motivo) :40-42; soma :78-79 | MÉDIO | b | RTL |
| `producao-real/PeriodoSeletorModal.tsx` | Data e hora SP congeladas :24-25; **períodos válidos** (futuro nenhum; hoje só `fim ≤ agora`; data bloqueada) :30-35 | MÉDIO | a: `periodosSelecionaveis(periodos, data, hoje, hora, bloqueada)` | Teste novo |
| `app/dev/apontamento-simplificado/page.tsx`, `app/dev/fechamento/page.tsx` | *Harness*: substitui `window.fetch` | BAIXO | c | Usar como fixture visual |

**Pré-requisitos:**

1. Funções do painel: `decidirGradeTablet`, `estaNaJanelaDeTroca`, `podeMostrarFechamento`, `usaFluxoUnico`.
2. `validacaoEdicaoApontamento`, `linhasEstoqueFisico`/`podeConfirmarFechamento` e `periodosSelecionaveis`.
3. Testes RTL de **todas** as RPCs de gravação, escritos antes.
4. Banco isolado para o Playwright em tablet.
5. Decisão sua sobre os defeitos de permissão de excluir/reabrir (`permissoes.md`). A nova tela **não** pode "consertá-los" sozinha.

### Fase 8 — Escala

| Arquivo | Lógica | R | T | Comparação |
|---|---|---|---|---|
| `escala/EscalaProducaoPage.tsx` | `podeOperar`/`podeRelatorios` :63-64; modelo único (≥2 rotas) :73; **`usePreChecagemEscala`** (revalida 5 min antes) :74; "FINAL disponível" :76-89; **drena eventos pendentes ao abrir (`processarPendentes`)** :91-100; relógio de 30 s :103-106; dia padrão :113; ordenação de funcionários e máquinas :115-128; **gerar/trocar/bloquear/liberar** :130-157; **bloqueio de troca por revezamento (`validarTroca`)** :219-231 | **ALTO** | a: `opcoesDeTroca(alocacoesDoDia, ordem, edicao, nomes, regras)`, `diaPadrao(dias, sel, hoje)`; b | `revezamentoDuro.test.ts`, `revezamentoBloco.test.ts`, `preChecagem.test.ts`, `gradeLiberacao.ui.test.tsx`; RTL com `useEscalaProducao` simulado: `processarPendentes` chamado **1 vez** só se houver pendentes; argumentos de `trocar`/`bloquear` iguais |
| `escala/components/RelatoriosEscalaModal.tsx` | `buscarLista` :19-26; **GET do PDF com token** :28-37; **POST `/api/escala/relatorios`** :40-50; próxima versão :53; fim da semana :77 | **ALTO** | b | RTL com `fetch` simulado (URL, método, corpo); `escala-relatorio/__tests__/*` |
| `escala/fechamento/SeloFechamento.tsx` | Token com timeout de 3 s :13-16; GET `/api/escala/fechamento/selo` :17; **polling de 30 s** :24-30; hora SP :32 | MÉDIO | b | `fechamento/__tests__/selo.test.ts`; RTL com fake timers |
| `escala/tv/EscalaTvPage.tsx` | Trava `escala_producao_tv \|\| escala_producao` :16; `useMetasTv`, `useWakeLockTv` :17-18 | MÉDIO | b | `tv.test.ts`, `wakeLock.test.ts` |
| `escala/tv-metas/PainelMetasTv.tsx` | Barra/excesso :91-92; regra do slide "Foco" (cards >3 e foco ≥2) :135; rotação :140-145; colunas e linhas :149-150 | MÉDIO | b | `PainelMetasTv.test.tsx`, `metasTv.test.ts` |
| `escala/components/GradeEscala.tsx` | Período liberado × plano interno (`epochMsNoFuso`); distribuição ≥2 produtos :75-76 | MÉDIO | b | `gradeLiberacao.ui.test.tsx` |
| `escala/components/ModaisEscala.tsx` | Motivo ≥3 :17 | MÉDIO | b | RTL |
| `produto-canonico/components/DivisaoEntreRotas.tsx` (usado na Escala) | Motor `divisaoEntreRotas` no render :10; % da rota :6 | MÉDIO | b | `planejamentoUi.test.tsx`; golden `custosProdutoCanonico` (divisão lida do plano) |
| `escala/components/AlertasEscala.tsx` | Textos com `Math.round` :50,90 | BAIXO | b | `alertasAgregados.test.ts`; RTL |

**Pré-requisitos:**

1. `opcoesDeTroca` e `diaPadrao`;
2. teste RTL do drain e das 4 ações;
3. o golden da Escala intacto (26 testes);
4. TV comparada em 1920×1080 com o `PainelMetasTv.test.tsx` intacto.

## 6. Top 10 de maior risco (ordem de cuidado)

1. `ProducaoRealPainelPage.tsx`: grade *fail-closed*, janela de troca, fluxo único e 4 permissões por ação.
2. `PrevisaoSemanalPage.tsx`: 7 caminhos de gravação, incluindo RPC de unificação com `reload`.
3. `SittechApp.tsx`: CRUD amplo, importação e permissões por papel; fica fora da troca visual em bloco.
4. `FechamentoPeriodoModal.tsx`: confirmação com polling e *retry*.
5. `EscalaProducaoPage.tsx`: drena a fila ao abrir, trocas com revezamento duro, bloqueios.
6. `ResumoApontamentoModal.tsx`: 4 RPCs de edição e exclusão, reabertura.
7. `ApontamentoModal.tsx`: registro com idempotência e disparo do fechamento.
8. `CoberturaEquipe.tsx`: POST com debounce e salvar o adicional.
9. `Sidebar.tsx`: o menu inteiro decidido por permissão, e T1.
10. `PassoApontamentos.tsx`: salvar os apontamentos do fechamento.

Logo depois: `EstoqueIntermediario`, `CapacidadeSemanalPage`, `ProdutosPage`.

## 7. Regras para o PR visual de um MISTO

1. O PR de extração (a) vem antes, separado, sem mudança visual. Ele precisa de golden verde sem `-u`, de um teste de igualdade com a expressão original e de RTL gravado contra o `.tsx` atual.
2. O PR visual mantém hooks, `useEffect`, `useMemo`, handlers, argumentos, condições de exibição, `key` e a ordem das chamadas. A AST sem JSX/`className`/`style` precisa ficar idêntica (`motores-protegidos.md` §2).
3. Os textos de regra (T5) e a formatação (`formatBRL`, `formatQtd`, `formatPct`, `toFixed`, `Math.round`) não mudam.
4. Onde houver gravação, o RTL compara as chamadas simuladas e o Playwright (se autorizado) compara o payload normalizado no banco isolado.
5. Divergências preexistentes (T1, T4, `StatusProgramacao` sem proteção para zero, Custos mensais) são **reproduzidas**. Corrigi-las é decisão sua, em PR próprio.
