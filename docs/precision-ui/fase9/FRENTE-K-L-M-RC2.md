# Fase 9 — Frentes K, L e M: montagem e homologação do `release/precision-ui-rc2`

**Data:** 07/12/2026. **Ambiente:** só local. Postgres do WSL (`/tmp:55432`), bancos `sittech_f9_rc2_*` (apagados no fim), PostgREST 54331, gateway 54321, `next start` na porta 3100 (encerrados no fim).
**PROD:** nada foi lido nem escrito em PROD nesta frente. Nenhum push, PR, merge remoto, deploy ou migration remota.
**Branch:** `release/precision-ui-rc2` (local), worktree `.worktrees/rc2`, HEAD `7126828`. O `release/precision-ui-rc1` (`c44e6da`) continua intacto.

---

## 1. Resumo para decisão

- **Montagem (K):** `release/precision-ui-rc2` = rc1 + 9 branches + faixa de teste, em 11 commits locais (`7126828`).
  - B2/B4 e PV1 foram portados à mão, mantendo a proteção financeira e a regra "sem base".
  - Golden 74/74: só a vírgula decimal mudou, em 4 linhas.
- **Qualidade (L):**
  - vitest 2.625/2.625 (0 falhas), tsc 0, build 43/43, lint 35 erros (todos antigos), audit 3 altas e 0 crítica.
  - Arquivos protegidos: 706 iguais à main. Todas as 63 diferenças estão atribuídas.
  - Sem mudança em API, banco ou serviços.
- **Segurança:**
  - Rotas `/api` corretas para os 9 perfis.
  - Com R2, nenhum perfil sem permissão recebe custo pela rede.
  - **Sem R2 (estado atual de PROD), o Operador recebe custo pela rede em 5 telas de histórico.** É lacuna do banco, igual na main.
- **e2e:** financeiro com **21/21 estados de banco idênticos**. Todas as diferenças de tela foram explicadas (G2/H1-H4/B2). Duas diferenças antigas também aparecem no rc1.
- **Responsividade:** 54/54 sem rolagem lateral, sem erro de console e com foco visível.
- **Desempenho (M):**
  - +10% no total de carregamento.
  - **Produtos ~2× mais lento** (+130 a +350 ms). Início do Só Previsão +266 ms.
  - Mais arquivos estáticos e pré-carregamentos, mas as **mesmas consultas ao banco**.
  - Salvar apontamento igual ou melhor.
  - Contagem exata de ~8,7 s: do banco, igual na main.
- **Decisão:**
  - **GO** para revisão e homologação do rc2.
  - **NO-GO para PROD** sem autorização e sem a validação física dos 5 módulos.
  - Recomenda-se decidir o R2 antes de dar a segurança como homologada nas 5 telas de histórico.

---

## 2. Frente K — montagem do rc2

### 2.1 Ordem de integração e matriz de rastreabilidade

Base: `release/precision-ui-rc1` `c44e6da`. Cada linha é um commit no rc2, na ordem.

| # | Branch de origem → commit de origem | Commit no rc2 | Arquivos (fora de testes) | Frente | Tipo | Publicação independente? |
|---|---|---|---|---|---|---|
| 1 | `feat/fase9-refinos` → `cd397ba` | `ac2f90d` | 50 arquivos (CSS, ConfirmarAcao, formatação pt-BR, legendas, toque, textos "parcial"/"faltam") | G/H/F2 | Redesign/acabamento | Sim (só apresentação). Depende do golden atualizado (§2.3) |
| 2 | `fix/previsao-p-aninhado` → `bc0d019` | `e33b938` | `ItensPrevistos.tsx` | D4 | Correção funcional (HTML inválido `<p>` dentro de `<p>`) | Sim |
| 3 | `fix/previsao-analisar-cobertura` → `a1f82ad` | `accd0d9` | `CoberturaEquipe.tsx`, `lib/escala/disparar.ts` | E1 | Correção funcional | Sim |
| 4 | `fix/previsao-historico-semanal` → `c772a01` | `1a3f38e` | `PrevisaoSemanalPage.tsx`, `HistoricoSemanalPrevisao.tsx`, `progressoSemana.ts`, `useApontadoRealSemana.ts` | E2 | Correção funcional | Sim. Conflito em `PrevisaoSemanalPage` resolvido no ponto de encaixe documentado (`falhas` do histórico passadas ao componente) |
| 5 | `sec/v15-ajustes` → `bf65f6a` | `ebb4d74` | `Sidebar`, `ProdutosPage`, `PrevisaoSemanalPage`, `CapacidadeSemanalPage`, `SittechApp`, `pdf.ts`, `RotasDoProduto`, `StatusProgramacao`, `AvisoPrecoOculto`, `precoVenda.ts` | B2/B4 | Segurança (ocultação na tela) | Sim, mas **portado à mão** (§2.2) |
| 6 | (régua do teste) | `95a98ed` | `tabelaIntegradaBase.test.tsx.snap` | D4 | Teste | Só junto com o item 2. Única mudança: `<p>` → `<div>` (abertura e fechamento) |
| 7 | `sec/pv1-telas-legadas` → `47f18ed` | `ce35a30` | `SittechApp.tsx`, `abasLegadas.ts` | PV1 | Segurança (bloqueio das abas legadas por permissão) | Sim, **portado à mão** (§2.2) |
| 8 | `chore/testes-14-falhas` → `700e6d2` | `2a87482` | só 6 testes | D2 | Testes | Sim |
| 9 | `chore/lint-seguro` → `ecdab58` | `67e1925` | 3 scripts + `DetalheFuncionario.tsx` | D3 | Lint | Sim. Conflito em `RecursosEEvidencias` resolvido com a versão do rc |
| 10 | `sec/next-atualizacao` → `420303e` | `3738db5` | `package.json`, `package-lock.json` (Next 16.3.4 → 16.4.6) | D1 | Segurança (dependência) | Sim. Arquivos idênticos a `420303e`. O rc2 tem `npm ci` próprio (sem junction) |
| 11 | (novo, esta frente) | `7126828` | `lib/ambiente.ts`, `FaixaAmbienteTeste.tsx`, `app/layout.tsx` | I §9 | Faixa "AMBIENTE DE TESTE" | Sim (§2.4) |

R2 e o grant B3 são **só de banco**: não entram no código. O rc2 foi testado com e sem eles (§3.4).

### 2.2 Portes à mão (B2/B4 e PV1)

O `sec/v15-ajustes` e o `sec/pv1-telas-legadas` foram feitos sobre a main, sem os refinos. Os critérios foram reaplicados à mão sobre o rc:

- **Proteção financeira mantida e nada mostra zero no lugar de "sem permissão":**
  - `podeVerCustoEMargem` (admin, ou Financeiro + Custo por hora) decide margem e lucro/hora em Produtos, Previsão (tela e PDF) e Capacidade.
  - `podeVerCustoPessoal` (admin, Funcionários ou Custo por hora) decide, no Início: funcionários ativos, ponto de equilíbrio (mês e semana), meta, custo total de funcionários e custo/hora. Sem a permissão aparece **"—"** e o aviso "custo de pessoal oculto". O alerta da semana fica escondido.
  - Faturamento: "Preencher com dados atuais" fica desativado, com explicação, para quem não pode ver custo de pessoal.
  - Card de meta na barra lateral: aparece só se a meta vem da Previsão, ou se o perfil pode ver custo de pessoal.
- **Regra "sem base" dos refinos (G/H) preservada:** a checagem de permissão vem **antes** da regra `equilibrioSemBase`. Sem permissão: "—". Com permissão e sem base: a mensagem dos refinos.
- **PV1:** `podeAbrirAbaLegada` decide custos, funcionários, faturamento, BI e importar. Sem permissão, o bloco nem é montado (os dados não são buscados) e aparece "Acesso negado". O total do cabeçalho fica escondido.

### 2.3 Golden 73/74 → 74/74: só a vírgula decimal

Arquivo: `src/__golden__/__snapshots__/producaoReal.golden.test.ts.snap` (nesta branch `chore/precision-ui-fase0`).

| Linha | Antes | Depois |
|---|---|---|
| 12671 | `0.0%` | `0,0%` |
| 12672 | `97.0%` | `97,0%` |
| 12673 | `112.2%` | `112,2%` |
| 12674 | `100.0%` | `100,0%` |

- Só 4 das 23.878 linhas mudaram. Trocando a vírgula de volta por ponto, o arquivo fica **idêntico** ao anterior: os números são os mesmos.
- SHA-256 antes `284986e7…`, depois `02500e4b…`.
- Motivo: a formatação pt-BR dos refinos (G2) troca o separador decimal. Nenhum cálculo mudou.
- Consequência: até os refinos serem publicados, a main passa a dar 73/74 contra esta referência (a linha da vírgula).

### 2.4 Faixa "AMBIENTE DE TESTE"

- `ehAmbienteDeTeste(url)`: verdadeiro em qualquer endereço do Supabase que **não** seja o de PROD (`<ref de PROD>.supabase.co`). Endereço vazio ou inválido também conta como teste (lado seguro).
- A faixa fica fixa no topo, centralizada, não recebe clique (`pointer-events: none`) e usa as cores âmbar que já existem no sistema. Texto: "AMBIENTE DE TESTE · dados fictícios".
- Em PROD a faixa não aparece. 3 testes novos (3/3).
- Verificado: não muda a ordem do Tab nem os elementos focáveis (26 no Início, iguais ao rc1).

---

## 3. Frente L — homologação global do rc2

### 3.1 Verificações automáticas

| Verificação | rc2 | Comparação |
|---|---|---|
| vitest completo | **2.625 ok, 0 falhas, 1 pulado (2.626, 884 arquivos)** | rc1: 14 falhas (corrigidas pelo D2) |
| golden | **74/74** com a referência atualizada (§2.3). 73/74 antes, só a vírgula | — |
| `tsc --noEmit` | **0 erros** | — |
| eslint | **35 erros / 41 avisos** | rc1 44/41, main 46/43. Os 35 são os já conhecidos da Frente D. Nenhum novo |
| `next build --webpack` | **exit 0, 43/43 páginas** | O Turbopack também passou (43/43) |
| `npm audit --omit=dev` | **3 altas (undici, zod, source-map-js), 0 crítica** | rc1: 1 crítica + 4 altas |

### 3.2 Arquivos protegidos (769, hash main × rc2) e classificação D5

- **706 iguais à main, 63 diferentes, 0 ausentes.** No rc1 eram 41 diferentes.
- **22 passaram a diferir no rc2**, todos atribuídos a uma branch de origem:
  - E1: `disparar.ts`, `CoberturaEquipe.tsx`
  - E2: `progressoSemana.ts`, `useApontadoRealSemana.ts`
  - B2: `pdf.ts`, `RotasDoProduto.tsx`, `StatusProgramacao.tsx`
  - D2: 5 testes
  - G/H: `format.ts`, `performance.ts`, `ApontamentoModal`, `RegularizacaoHistoricaModal`, `PassoApontamentos`, `ParetoParadas*`, `DrillDownParadasLista`, `RecorrenciaParadas`, `SemProducaoResumoView`
- **12** já diferiam no rc1 e mudaram de novo (Sidebar, Capacidade, CustoHora, SittechApp, Máquinas, Previsão, ItensPrevistos, Apontamentos realizados, DetalheFuncionario, Indicadores, Produtos, 1 teste).
- **Classe D5:** nenhum motor, fórmula, regra de permissão no banco, flag ou contrato de API mudou. `git diff f10e322 rc2 -- src/app/api supabase src/services` está **vazio**. Fora da interface, só mudaram `useApontadoRealSemana` (E2: retorna as falhas por semana) e `lib/escala/disparar.ts` (E1: trata "indisponível no servidor").

### 3.3 Navegação: `mapa.ts` × Sidebar da main

As regras `visivel` dos 25 itens do `navegacao/mapa.ts` foram conferidas, item a item, contra as condições do Sidebar da main: **25/25 equivalentes** (conferência por leitura do código).

### 3.4 Matriz de perfis com chamadas DIRETAS à API (sem passar pela tela)

Dois estados do banco, ambos cópias sintéticas de `sittech_e2e_integ_modelo`:
- **A** = V15-1 + V15-4 + perfis de teste. A impressão do catálogo bate com o esperado `apos-v15-1-v15-4` (1.327 linhas, 0 diferenças).
- **B** = A + R2 + grant B3. Bate com `apos-v15-1-v15-4-r2` (0 diferenças).

**Sondas REST/RPC (825 por perfil × consulta, 26 perfis), A × B:** 755 iguais e **70 diferentes, todas esperadas**:

- C1, custos congelados lidos direto do apontamento: em A, admin, Operador, Supervisão e perfis de histórico leem os valores (6.587 linhas). Em B, **403 para todos**, admin incluído. O app não lê essas colunas direto.
- C2, `calcular_custo_hora_operacao_vigente`: em A devolve número para 17 perfis. Em B, **403**. O app não chama essa função do navegador (busca no código: 0 usos).
- C3/C4, indicadores e paradas: o Operador e o perfil "histórico sem financeiro" recebiam valores de custo em A (12.873 e 12). Em B recebem **0 valores** (mesmas linhas). Admin e "histórico com financeiro" continuam recebendo.
- C5, `obter_paradas_producao__nucleo`: não existe em A (404). Em B existe e é **fechada** (403/401) para todos os perfis do app.
- X1, `escala_wip_modo`: só o service_role passa a executar em B (grant B3).

**Ponto de atenção (não é do rc2):** no estado A, que é o de PROD hoje, Operador e Supervisão ainda conseguem, por chamada direta, ler custo congelado e custo/hora. A tela esconde esses valores, mas o banco não. É a lacuna que o R2 fecha. **Ocultação na tela não é autorização:** só o R2 resolve.

**Rotas `/api` do app rc2 (10 rotas × sem token + 9 perfis):**

| Rota | sem token | admin | Financeiro | Supervisão | Operador | Só Produtos | Só Previsão | Só Capacidade | Só Custo/h | Sem permissões |
|---|---|---|---|---|---|---|---|---|---|---|
| R1 GET escala/wip | 403 | 200 | 200 | 403 | 403 | 403 | 200 | 403 | 403 | 403 |
| R2 POST simular-cobertura 26/10 | 403 | 200 | 200 | 403 | 403 | 403 | 200 | 403 | 403 | 403 |
| R3 POST simular-cobertura 23/11 | 403 | 200 "indisponível" | 200 "indisponível" | 403 | 403 | 403 | 200 "indisponível" | 403 | 403 | 403 |
| R4/R5 fechamento (estado, postos) | 401 | 200 | 403 | 200 | 200 | 403 | 403 | 403 | 403 | 403 |
| R6/R7 relatórios (lista, arquivo) | 403 | 200 | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 403 |
| R8 POST admin/usuarios (corpo vazio) | 403 | 400 | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 403 |
| R9 POST escala/wip (sem ação) | 403 | 400 | 400 | 400 | 400 | 400 | 400 | 400 | 400 | 400 |
| R10 PDF de relatório (id inexistente) | 403 | 404 | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 403 |

- **A × B nas rotas `/api`:** só R1 muda, `modoWip=false` → `modoWip=true` (admin, Financeiro, Só Previsão). É o efeito esperado do grant B3: o servidor passa a conseguir ler o modo WIP. Nada mais muda.
- As rotas `/api` não mudaram entre main e rc2 (diff vazio em `src/app/api`). A tabela vale para os dois.
- R9 devolve 400 para perfis sem permissão de Escala porque a validação do corpo vem antes da checagem de permissão. **Nada é gravado.** Já era assim na main.

**Contagem exata em `apontamentos_producao` (o "~8 s" conhecido):**

| Perfil | HEAD count=exact | GET count=exact (50 linhas) | GET sem count (50 linhas) |
|---|---|---|---|
| admin | 34 ms | — | — |
| Supervisão | ~1,45 s | ~1,45 s | 14 ms |
| Operador | ~0,9 s | ~0,93 s | 11 ms |
| Perfis sem acesso aos apontamentos (Só Produtos, Só Previsão, Só Capacidade, Só Custo/h, Sem permissões) | ~4,4 s | **~8,7–9,1 s** | ~4,4 s |

- Igual nos estados A e B. No ambiente local o resultado é **200 com 0 linhas**, não 500: o 500 visto antes vem do limite de tempo do PostgREST/Supabase hospedado.
- **Causa:** custo da regra de acesso (RLS) do banco, linha a linha, para quem não tem acesso. Não é do frontend: main e rc2 fazem a mesma consulta, pois a tabela e as regras são as mesmas e nenhum arquivo de banco mudou.
- **O app não usa `count=exact` em `apontamentos_producao`.** Usa só nas tabelas da Escala. Esses perfis nem abrem as telas de apontamentos.
- Recomendação (não aplicada): tratar no banco numa frente própria.

### 3.5 e2e contra as referências ANTES

O app rc2 rodou na porta 3100 com bancos novos para cada projeto: modelo + semente sintética, com a trava renomeada.

| Suíte | Resultado rc2 | Explicação de cada diferença |
|---|---|---|
| financeiro login | 6/6 | — |
| financeiro **gravações** | 1/3 (as 2 reprovações são só de **tela**) | **As 21 comparações de banco são idênticas ao ANTES.** As 5 telas diferentes: só vírgula decimal e "2.684,7h" (G2) |
| financeiro conteúdo | 5/26 contra a referência `f8-e` | 10 telas iguais. Diferenças: vírgula (G2); "parcial × Nov/26 completo" e "faltam … no mês em andamento" (H1/H4); "—" na semana sem previsão (H3); legendas, ordem da legenda e menos rótulos de mês no eixo (H2: o gráfico ficou mais alto, então o eixo mostra outros meses; nenhum valor some); **novo do rc2: Início de "Sem financeiro" e "Sem permissões" mostra "—" em vez de "0" em funcionários ativos (B2, pretendido: sem permissão não pode virar zero)** |
| financeiro fase8 (Frente E) | 16/45 | (a) 20 "payload": **mesma requisição e mesmo hash de resposta**. O rc2 faz **1 vez** a leitura de `usuarios`/`usuario_permissoes`, que a referência registrou 2 vezes. O **rc1 dá a mesma diferença** (rodado na mesma base): é anterior ao rc2 e significa uma chamada a menos. (b) 8 larguras × temas do Início, BI e Faturamento: mesmas classes de diferença do conteúdo (G2/H1/H2/H4). (c) "ordem de foco — Início": o ciclo do Tab volta ao gráfico 1 parada antes. **O rc1 dá a mesma diferença.** Os focáveis fora da tela são **idênticos** no rc1 e no rc2 (26). Diferença anterior ao rc2 |
| Máquinas, Produtos, Previsão, Capacidade, Escala, Apontamento, f8b/f8c | **não executadas nesta frente** | Rodaram nos refinos (G/H: Máquinas 17/17 gravações iguais; Produtos 10/10; Previsão tabela 9/9; f8c 8/8 estados iguais), com o mesmo código de tela. O que o rc2 acrescenta nessas telas (E1, E2, D4, B2) está coberto por testes unitários (vitest 2.625/2.625) e pela matriz de perfis (§3.6). |

**Observação de ambiente:** a referência `f8-e` é a da Fase 8, gravada sobre a main sem os refinos. Por isso o conteúdo de Financeiro dá menos aprovações do que no relatório G/H, que usou outra pasta de referência. Diferença por diferença, a classificação é a mesma. **Nenhuma diferença de banco, de valor ou de cálculo.**

### 3.6 Telas por perfil (ocultação visual × autorização real)

Medição no app rc2. São 9 perfis × 24 telas, com login real pela tela de entrada, nos bancos A e B: **216 medições por estado**. Para cada tela foram contados: bloqueio ("Acesso restrito"), quantidade de "R$", "R$ 0,00", "—", frases de risco, e **valores em dinheiro que chegam pela rede** (o que o navegador recebe, mesmo que a tela esconda).

**Telas que cada perfil abre (iguais em A e B):** admin 24, Financeiro 9, Operador 8, Supervisão 5, Só Produtos 3, Só Previsão 3, Só Capacidade 3, Só Custo/h 3, Sem permissões 2 (Início e Dados importados). As outras 156 mostram bloqueio.

**Valores em dinheiro que chegam pela rede, no estado B (com R2):**

| Perfil | Origem dos valores | Leitura |
|---|---|---|
| admin | tudo | esperado |
| Financeiro (perfil de teste com Custo/h, Previsão, Produtos e Capacidade) | custos fixos, lançamentos, faturamentos, funcionários, preços | esperado para as permissões desse perfil |
| Só Produtos / Só Previsão | só preço de venda | esperado (preço é permitido a eles) |
| Só Custo/h | custos fixos e funcionários | esperado (a permissão Custo por hora dá acesso ao custo de pessoal) |
| Operador, Supervisão, Só Capacidade, Sem permissões | **nenhum** | correto |

**A × B, 8 diferenças, todas explicadas:**
- **Operador, 5 telas de histórico** (Visão geral, Produtividade, Desvios, Paradas, Funcionários): no estado A chegam ao navegador **3.290 + 36 + 7.326 + 1.103 + 255 valores de custo** pelas funções `obter_indicadores_producao` e `obter_paradas_producao`. Em Paradas aparece **1 "R$"** na tela. No estado B chegam **0** e Paradas mostra "N/A" (nunca zero).
  - Esta é a **lacuna conhecida que o R2 fecha.** Não vem do rc2: o código dessas telas e das funções é o mesmo da main. Só mudaram formatação e legendas (G/H).
  - **Atenção:** no estado A, que é o de PROD hoje, o Operador recebe custo pela rede.
- **Previsão (admin, Financeiro, Só Previsão):** o texto muda porque, com o grant B3, o servidor passa a ler o modo WIP (R1 `modoWip=true`). É efeito esperado do B3.

**Ocultação visual × autorização real:**
- Nas 156 telas bloqueadas por perfil, o bloqueio vem de duas camadas.
  - **Bloqueio real (o servidor nega):** as permissões do banco (RLS e funções) e as rotas `/api` (§3.4).
  - **Bloqueio só visual (o app não monta a tela):** PV1 nas abas legadas, e "—" e avisos do B2.
- Os casos em que o dado **chega** ao navegador mas a tela esconde se limitam ao estado A, nas telas de histórico do Operador (acima). O R2 fecha esses casos.
- **0 erros 5xx** nas 432 medições. Os 120 4xx por estado são as recusas esperadas das consultas que o perfil não pode fazer.
- "Margem de 100%" apareceu 0 vezes. "R$ 0,00" aparece só onde o valor é zero de verdade: Faturamento, admin/Financeiro (11), e Produtos/Previsão (2 cada). Nunca aparece como substituto de "sem permissão".

### 3.7 Responsividade, teclado e console

18 telas × 3 larguras (1366, 768 e 390 px), tema claro, admin, banco A, rc2 (`next start`). São 54 medições:

| Medição | Resultado |
|---|---|
| Rolagem horizontal da página (overflow) | **0 px nas 54** |
| Elementos para fora da tela (fora de áreas com rolagem própria, como tabelas largas) | **0 nas 54** |
| Erros no console / erros de página | **0 / 0** |
| Respostas 5xx | **0** |
| Teclado: 15 Tabs a partir do topo | Em todas as 54, o foco anda por 15 elementos diferentes e **todos têm indicador visível** (contorno ou sombra) |

Telas: Início, Custos, Faturamento, BI, Funcionários, Produtos, Custo por hora, Máquinas, Previsão, Capacidade, Escala, Relatórios, Apontamento, Apontamentos realizados, Faltas e Ausências, Visão geral, Produtividade e Desvios.
Foram vistas só por medição em texto, sem capturas de tela. O modo escuro não foi medido nesta rodada; a Fase 8 e os refinos já o cobriram.

### 3.8 PDFs e exportações

- **PDF semanal da Escala e verificação (hash/QR):** o código é **idêntico à main** (`git diff f10e322 rc2` vazio em `features/escala-relatorio`, `lib/escala-relatorio` e `app/api/escala`). Testes unitários: conteúdo 26/26, PDF 10/10, arquivo 6/6 + 11/11, fechamento automático 17/17. As rotas de relatório respondem só ao admin (§3.4, R6/R7/R10).
- **PDF da programação (Previsão):** a única mudança é o B2. Sem permissão de custo e margem, o texto "(maior lucro/hora)" sai do PDF. Coberto por teste unitário (`custoMargemOculto.test.tsx`).
- **Não executado nesta frente:** gerar e abrir os PDFs no navegador (download real). A Fase 8 fez isso com o mesmo código da Escala.
- **Exportações CSV:** não existem nas telas homologadas.

### 3.9 Matriz de preservação (167 itens da Fase 7) × inventário de 25 módulos

- **167 itens:** T 9, A 15, B 41, C 37, D 35, E 30. Desses, 124 têm frase verificável no código e 43 não têm (são comportamentos já cobertos pelos e2e).
- **124/124 preservados.** A única frase "ausente" (B17) era falso alarme: o texto foi dividido em título e descrição na `FilaDesvios`.
- Mudanças **intencionais**, já aprovadas nas frentes de origem:
  - A9: "faltavam" → "faltam … no mês em andamento" (H4).
  - A3, A13 e T5: "—" sem permissão de custo de pessoal (B2).

---

## 4. Frente M — desempenho main `f10e322` × rc2 (mesmo banco local)

**Como foi medido:**
- Mesmo banco local (cópia nova do estado A antes de cada rodada), mesmo gateway e `next start` dos dois builds (`--webpack`) na porta 3100.
- 3 rodadas por configuração; vale a mediana.
- 23 telas, abertas com carga completa do documento.
- Navegação pelo menu, troca de semana na Previsão, formulário "Novo produto", e lançamento completo de um apontamento: escolha → formulário → salvar, em 02/12/2026 M1.
- Heap medido com `performance.memory` após coleta de lixo (`gc`). CPU 1× e 4× (`Emulation.setCPUThrottlingRate`).
- Também com um perfil restrito (Só Previsão) e num banco com volume (ver abaixo).

| Configuração | Soma das 23 telas (main → rc2) | Leitura |
|---|---|---|
| admin, CPU 1× | 5.781 → 6.362 ms (**+10%**) | ver regressões |
| admin, CPU 4× | 11.245 → 12.446 ms (**+11%**) | ver regressões |
| Só Previsão, CPU 1× | 10.303 → 11.039 ms (+7%) | inclui ~5,3–5,6 s de "Apontamentos realizados", **igual na main** |
| admin, banco com volume, CPU 1× | 5.940 → 6.184 ms (+4%) | 26.348 apontamentos (×4, 1 ano), 100 produtos, 100 funcionários |

**Regressões apontadas (nada foi otimizado, aguardando aprovação):**
1. **Produtos:** 143 → 276 ms (1×), 570 → 918 ms (4×), 158 → 328 ms (com 100 produtos). É a maior regressão: cerca de 2× a main, ou +130 a +350 ms.
2. **Início do perfil Só Previsão:** 163 → 429 ms (+266 ms). Para o admin: 426 → 458 ms.
3. **Custo por hora** 128 → 170 ms e **Máquinas** 131 → 203 ms em 1×. Em 4× a Máquinas empata (476 → 468).
4. **Mais requisições de arquivos, não de banco:** Início 41 → 81 (estáticos 18 → 42; pré-carregamento dos links do menu 2 → 18); login 25 → 59. **As consultas ao banco (REST/RPC) são idênticas em todas as telas** (ex.: Início 20 = 20, Previsão 49 = 49).

**Sem regressão (ou melhor):**
- Telas de operação: Apontamento 164 → 153 ms (4×: 530 → 448) e Apontamentos realizados 164 → 153 ms (4×: 511 → 438).
- Navegação pelo menu: Custo por hora 91 → 87, Máquinas 102 → 101, Produtos 112 → 90 ms.
- Troca de semana na Previsão: 69 → 66 ms.
- Novo produto: 60 → 66 ms.
- Apontamento:
  - escolha: 44 → 24 ms;
  - até o formulário: 158 → 154 ms;
  - **salvar: 66 → 67 ms (1×) e 172 → 106 ms (4×), 3 requisições nos dois**.
- Memória (heap) parecida ou menor na maioria das telas: Início 15,0 → 12,6 MB; histórico 22–29 → 20–22 MB.

**Erros de rede:** 0 nas medições válidas. Um 503 isolado (`/rest/v1/usuarios`) numa rodada do rc2 veio do ambiente: o PostgREST local estava sendo reiniciado. Não se repetiu.

**Não medido:**
- Troca de semana na Capacidade: o controle não foi encontrado pelo roteiro nos dois builds.
- Navegação pelo menu para Previsão e Capacidade: os links não ficam visíveis a partir de Produtos, em nenhum dos dois.

**Contagem exata de `apontamentos_producao`:** custo do banco, **igual em main e rc2** (§3.4). A tela "Apontamentos realizados" do perfil Só Previsão leva ~5,3 s na main e ~5,6 s no rc2 pelo mesmo motivo: consultas a uma tabela que o perfil não pode ler, filtradas linha a linha pela regra de acesso do banco.

---

## 5. Tabela final dos 28 módulos

Aprovação visual: **todos aprovados pelo usuário** (premissa da fase). "R2" = fica seguro de verdade só com o R2 aplicado no banco (lacuna de PROD, não do rc2).

| # | Módulo | Aprovação visual | Homologação funcional | Segurança | Responsividade | Validação física | GO/NO-GO |
|---|---|---|---|---|---|---|---|
| 1 | Início | Aprovado | Homologado (diferenças pretendidas G2/H1/H4/B2) | OK (B2: "—" sem permissão) | OK | n/a | **GO** |
| 2 | Custos mensais | Aprovado | Homologado (21/21 estados de banco iguais) | OK (PV1) | OK | n/a | **GO** |
| 3 | Funcionários (cadastro) | Aprovado | Homologado | OK (PV1) | OK | n/a | **GO** |
| 4 | Produtos | Aprovado | Homologado (G/H 10/10; e2e não refeito) | OK (V15-4 + B2) | OK | n/a | **GO** com ressalva de desempenho (+130 a +350 ms) |
| 5 | Máquinas | Aprovado | Homologado (G/H 17/17) | OK | OK | n/a | **GO** |
| 6 | Custo por hora | Aprovado | Homologado | OK | OK | n/a | **GO** |
| 7 | Faturamento mensal | Aprovado | Homologado (gravações iguais) | OK (PV1 + B2) | OK | n/a | **GO** |
| 8 | Análise de faturamento | Aprovado | Homologado | OK (PV1) | OK | n/a | **GO** |
| 9 | Previsão semanal | Aprovado | Homologado por unitários (E1, E2, D4, B2); e2e não refeito | OK (B2; com B3 mostra o modo WIP) | OK | n/a | **GO** |
| 10 | Capacidade semanal | Aprovado | Homologado | OK (B2) | OK | n/a | **GO** |
| 11 | Escala de Produção | Aprovado | Homologado (código da Escala igual) | OK | OK | **PENDENTE** | **NO-GO até o tablet** |
| 12 | Modo TV | Aprovado | Homologado | OK | n/a | n/a | **GO** |
| 13 | Relatórios | Aprovado | Homologado (código igual à main) | OK (só admin) | OK | **PENDENTE** | **NO-GO até o tablet** |
| 14 | Apontamento | Aprovado | Homologado (salvar medido: 3 requisições, igual à main) | OK | OK | **PENDENTE** | **NO-GO até o tablet** |
| 15 | Apontamentos realizados | Aprovado | Homologado | OK | OK | **PENDENTE** | **NO-GO até o tablet** |
| 16 | Visão geral | Aprovado | Homologado | **R2** (Operador recebe custo pela rede no estado A) | OK | n/a | **GO** para o rc2; segurança completa só com R2 |
| 17 | Produtividade | Aprovado | Homologado | **R2** | OK | n/a | idem |
| 18 | Funcionários (produção) | Aprovado | Homologado | **R2** | n/a nesta rodada | n/a | idem |
| 19 | Desvios | Aprovado | Homologado | **R2** | OK | n/a | idem |
| 20 | Paradas | Aprovado | Homologado | **R2** (1 "R$" na tela do Operador no estado A) | n/a nesta rodada | n/a | idem |
| 21 | Validação da previsão | Aprovado | Homologado | OK | n/a nesta rodada | n/a | **GO** |
| 22 | Faltas e Ausências | Aprovado | Homologado | OK | OK | **PENDENTE** | **NO-GO até o tablet** |
| 23 | Dados importados | Aprovado | Homologado | OK | n/a nesta rodada | n/a | **GO** |
| 24 | Usuários | Aprovado | Homologado | OK (só admin) | n/a nesta rodada | n/a | **GO** |
| 25 | Importar dados | Aprovado | Homologado | OK (PV1, só admin) | n/a nesta rodada | n/a | **GO** |
| 26 | Minha conta | Aprovado | Homologado (sem mudança) | OK | n/a | n/a | **GO** |
| 27 | Sittech Intelligence | Aprovado | Homologado (sem mudança) | OK | n/a | n/a | **GO** |
| 28 | PDF / verificação | Aprovado | Homologado (código igual; unitários 70/70) | OK (só admin) | n/a | n/a | **GO** |

**Contagem:** GO 18 · GO com segurança completa só após R2 5 (Visão geral, Produtividade, Funcionários produção, Desvios, Paradas) · NO-GO até a validação física 5 (Escala, Apontamento, Apontamentos realizados, Faltas e Ausências, Relatórios).

---

## 6. O que NÃO foi executado

- **e2e de Produtos, Previsão, Capacidade, Escala, Apontamento, Máquinas e f8b/f8c** contra o rc2: não refeitos. Valem os resultados dos refinos e da Fase 8, mais os testes unitários e a matriz de perfis desta frente.
- **Comparação ANTES (rc1) × DEPOIS (rc2) suíte por suíte:** feita só onde houve diferença a explicar (foco e payload do Início). Nesses dois casos o rc1 dá o mesmo resultado.
- **Responsividade no tema escuro e as telas Paradas, Funcionários (produção), Validação, Dados importados, Usuários e Importar** nas 3 larguras: não medidas. As 18 telas pedidas foram medidas.
- **Gerar e abrir PDFs no navegador:** não feito; cobertos por testes unitários e pelo código idêntico à main.
- **Rotas `/api` com o app main:** não rodadas. O código de `src/app/api` é idêntico.
- **Validação física no tablet:** pendente, com o usuário (roteiro em `ROTEIRO-FABRICA.md`).
- **Nada em DEV/Preview/PROD:** nenhuma leitura de PROD foi necessária. Nenhum push, PR, deploy, migration ou flag.
- **Nenhuma otimização de desempenho:** as regressões estão só apontadas (§4).

---

## 7. Limpeza

- Servidores encerrados: `next start` (3100), gateway (54321) e PostgREST (54331). Nenhuma porta do bloco fica aberta.
- Bancos apagados: `sittech_f9_rc2_a`, `_b`, `_fin`, `_perf` e `_vol`. `sittech_isolado` não foi tocado.
- `.env.local` removido do rc2 e das cópias de referência.
- Worktrees temporárias `rc2-ref-rc1` e `rc2-ref-main` removidas. A junction foi desfeita antes, e a pasta de destino continua intacta.
- A cópia de `src/__golden__` no rc2 foi removida depois da execução.
- Durante a frente, um PostgREST "órfão" (de uma rodada interrompida) atendeu sempre o mesmo banco. Com isso, a primeira matriz de telas A/B saiu inválida: A e B iguais.
  - Foi descartada e refeita depois de corrigir o script (agora ele encerra qualquer PostgREST do bloco antes de subir outro).
  - Os números deste documento são **da rodada válida**. Antes de cada rodada, foi conferido que o Operador recebe custo em A e 0 em B.
