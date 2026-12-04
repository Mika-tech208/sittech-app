# Fase 9, Frente D: vulnerabilidades e qualidade técnica (04/12/2026)

**Base:** `origin/main` @ `f10e322` (o que está em PROD). **Candidata comparada:** `release/precision-ui-rc1` @ `dfd682b`.
**Ambiente:** só local. Postgres do WSL (`/tmp:55432`), bancos `sittech_f9_qual_a` e `sittech_f9_qual_b` (cópias de `sittech_e2e_integ_modelo`, já apagados), PostgREST 54334, gateway 54324, `next start` na porta 3102 (servidores encerrados no fim).
**Nada em PROD.** Nenhum push, merge, PR, deploy, flag ou migration. Nenhuma referência regravada. Nenhum `npm audit fix`.

## Resumo para o Mikael

| Item | Resultado | Branch local |
|---|---|---|
| D1, Next.js | A falha crítica do Next **não atinge o Sittech hoje**: o app não usa nenhum dos recursos que ela exige. Mesmo assim, deixei pronta a atualização mínima (16.3.4 para 16.4.6). Ela passou em todos os testes, igual à versão atual | `sec/next-atualizacao` (`420303e`) |
| D2, 14 testes que falhavam | Nenhuma das 14 é defeito do software. Todas eram testes mal escritos ou presos a uma ferramenta. Com a correção, a suíte fica **2.317 de 2.317**, sem perder nenhum teste | `chore/testes-14-falhas` (`700e6d2`) |
| D3, lint | Corrigi **11 dos 46 erros**, só os que provadamente não mudam nada no funcionamento. Ficam 35, que mexem em estrutura ou lógica, e por isso só foram listados | `chore/lint-seguro` (`ecdab58`) |
| D5, arquivos protegidos | **769 arquivos: 728 iguais e 41 diferentes** entre a main e o rc1. Nenhum motor, cálculo ou regra mudou. Dos 41: 32 são só aparência, 5 são a ocultação de preço da V15, 2 são testes e **2 pedem uma conferência a mais** (menu lateral e telas financeiras antigas) | só análise |

**Recomendação sobre o Next:** publicar **sem urgência de emergência**, mas logo, na próxima janela planejada (dentro de poucos dias), num PR **separado** e só com a atualização. Pode ir antes do rc1 ou em paralelo, sem misturar. Detalhe na seção 1.6.

---

## 1. D1: vulnerabilidades do `npm audit --omit=dev`

### 1.1 O que o app usa (lido no código de `origin/main`)

| Recurso do Next | O Sittech usa? | Evidência |
|---|---|---|
| `middleware` / `proxy` | não | não há `src/middleware.ts` nem `src/proxy.ts` |
| Server Actions (`"use server"`) | não | 0 ocorrências em `src/` |
| `next/image` | não | 0 importações. As imagens são `<img>` comuns |
| `images` no `next.config` (`remotePatterns`, `dangerouslyAllowSVG`) | não | `next.config.ts` está vazio |
| SVG em `public/` | não | `public/` só tem 4 PNG e o `sw.js` |
| `next/og` / `ImageResponse` | não | 0 ocorrências |
| `"use cache"`, `unstable_cache`, Cache Components | não | 0 ocorrências |
| Edge runtime | não | 0 `runtime = "edge"` |
| Draft Mode | não | 0 ocorrências |
| SSG/ISR com catch-all na raiz | não | não há `[[...x]]`. As rotas de API e o verificador de PDF são `force-dynamic` |
| Rewrites / redirects | não | `next.config.ts` vazio. O `vercel.json` só tem 2 crons |
| Rotas `/api` | sim, 22 | rotas Node que leem o Supabase e devolvem JSON/PDF. Nenhuma repassa a resposta de um `fetch` sem alteração |
| Hospedagem | Vercel | não é auto-hospedado (`next start` atrás de proxy próprio) |

### 1.2 As 5 vulnerabilidades

| Pacote | Versão instalada | Gravidade | Como entra | Corrigida em |
|---|---|---|---|---|
| `next` | 16.3.4 | **crítica** (o grupo tem 17 avisos: 3 críticos, 2 altos, 10 moderados, 1 baixo) | dependência direta | **16.4.5** cobre todos (o audit sugere 16.5.0) |
| `sharp` | 0.35.4 | alta | opcional do `next` (otimização de imagem) | 0.35.5 (vem junto com next ≥ 16.4.5) |
| `source-map-js` | 1.2.1 | alta | `postcss` 8.5.23, fixado pelo próprio `next` | 1.2.2 |
| `undici` | 8.10.1 | alta (19 avisos) | dependência opcional do `openai`. Instalada por causa do `jsdom`, usado só nos testes | 8.12.2 |
| `zod` | 4.5.4 | alta | dependência opcional do `openai`. Instalada pelo `eslint-plugin-react-hooks`, usado só no lint | 4.6.6 |

### 1.3 Avisos do `next` e exposição real no Sittech

Fonte: páginas oficiais do GitHub Advisory e o post do Next.js "November 2026 security release", lidos em 04/12.

| Aviso | Gravidade | Corrigido em | Condição para explorar | Exposto no Sittech? |
|---|---|---|---|---|
| GHSA-2464-fhr4-w9xw: execução remota de código pela otimização de imagem com SVG | crítica (9,5) | 16.4.1 | `/_next/image` processando um SVG com o `sharp` vulnerável, em Linux glibc | **Não.** Sem `remotePatterns`, o otimizador só aceita imagens do próprio app, e o app não tem nenhum SVG. Na Vercel, a otimização roda na infraestrutura dela, mas o aviso não fala da Vercel |
| GHSA-673q-mjm6-r5xr: execução remota de código em `use cache` com arrays tipados | crítica (9,5) | 16.4.1 | Cache Components + uma função `use cache` que devolve arrays tipados | **Não.** Não há `use cache` nem Cache Components. O aviso pede para atualizar mesmo assim |
| GHSA-vcvr-r3jv-pc5j: execução remota de código no `ImageResponse` do `next/og` | crítica (9,5) | 16.3.6 | `next/og` com dado do atacante dentro do SVG | **Não.** O app não usa `next/og` |
| GHSA-p3m5-59mp-jv5r: negação de serviço com Server Actions | alta (8,2) | 16.4.1 | App Router com pelo menos uma Server Action | **Não.** O app tem 0 Server Actions |
| GHSA-cjq9-62q9-8jv4: SSRF na otimização de imagem | alta (8,3) | 16.3.8 | `images.remotePatterns` configurado | **Não.** Sem `remotePatterns` ("se não houver, o app não é afetado") |
| GHSA-7qx7-33qx-rqx2: SVG aceito na otimização | moderada | 16.4.5 | auto-hospedado + SVG de origem permitida | **Não.** Vercel e nenhum SVG |
| GHSA-f3mh-rxg3-f5g2: cookie HttpOnly exposto em rotas Edge | moderada | 16.4.5 | rota Edge que grava cookie | **Não.** Não há Edge |
| GHSA-pc58-hwjq-p385: injeção de resposta em auto-hospedagem | moderada | 16.4.5 | auto-hospedado, repassando a resposta de um `fetch` | **Não** |
| GHSA-4jqv / GHSA-mcj8: envenenamento de cache SSG/ISR | moderada | 16.3.8 | SSG/ISR (o primeiro diz que a Vercel não é afetada) | **Não** |
| Demais (`use cache`, `unstable_cache`, Draft Mode, servidor de desenvolvimento) | moderada/baixa | ≤ 16.4.5 | `use cache` ou `next dev` exposto | **Não** |

**Conclusão D1:** **nenhuma** condição de exploração está presente no código de hoje. A exposição efetiva é **nula pelo que os avisos descrevem**. Fica um risco residual, por três motivos:
- o aviso crítico de `use cache` pede para atualizar "mesmo sem a função";
- os avisos não confirmam o que a Vercel faz com `/_next/image`;
- qualquer mudança futura (por exemplo, começar a usar `next/image` ou Server Actions) abriria a porta.

### 1.4 As outras 4 (transitivas)

| Pacote | Aviso principal | Exposto? | Motivo |
|---|---|---|---|
| `sharp` | uso de memória liberada no `librsvg` ao decodificar SVG (GHSA-wq5f) | **Não** | Só é chamado pelo otimizador do Next, que não recebe SVG. Já sai corrigido na branch (0.35.6) |
| `source-map-js` | travamento por source map malicioso (GHSA-68fv) | **Não** | Só roda no build (`postcss`), sobre o CSS do próprio projeto. Não processa nada vindo de usuário |
| `undici` | TLS ignorado, queda do processo com resposta maliciosa etc. (19 avisos) | **Não** | O app e o `openai` usam o `fetch` nativo do Node. O pacote `undici` do npm só é carregado pelo `openai` no modo de autenticação x509, que o Sittech não usa. Quem o instala é o `jsdom`, só nos testes |
| `zod` | estouro de memória com listas enormes (GHSA-mrhx) | **Não** | O app não importa `zod`. O `openai` só o usa no helper `openai/helpers/zod`, que o app também não importa. Quem o instala é o lint |

Essas 3 (`source-map-js`, `undici`, `zod`) **não foram atualizadas**. O brief limita a mudança ao `next`, e a correção exigiria mexer no lock fora dele. Para zerá-las no audit, basta um `npm update source-map-js undici zod` numa branch própria, decisão separada e de baixo risco.

### 1.5 Branch `sec/next-atualizacao` (`420303e`, a partir de `f10e322`)

- **Mudança:** `next` e `eslint-config-next` de 16.3.4 para **16.4.6**, versão exata, como estava. A 16.4.5 é a mínima que corrige tudo. Escolhi a 16.4.6 por ser o último patch da mesma linha 16.4: ela não traz a 16.5, que muda mais.
- **Lock:** só mudam `next`, `eslint-config-next`, `@next/*` (env, eslint-plugin, swc), `sharp` (0.35.4 para 0.35.6), `@img/*` e o `semver` interno do sharp. Nada mais.
- **`node_modules` próprio:** `npm ci` + `npm install --save-exact`. Sem junção.
- **Guias lidos** (`node_modules/next/dist/docs/` da 16.4.6, `upgrading/version-16.md`):
  - na 16.4, o `experimental.appNewScrollHandler` foi removido, mas o app não usa flags experimentais;
  - o `eslint-config-next` 16.4 passou a aceitar o ESLint 10, mas o projeto continua no 9;
  - o `next analyze export` é novo e opcional;
  - nenhuma API usada pelo app mudou.
- **`npm audit --omit=dev` na branch:** **3 altas, 0 crítica** (`source-map-js`, `undici`, `zod`). Antes eram 5, com 1 crítica.

| Verificação | main (16.3.4) | `sec/next-atualizacao` (16.4.6) |
|---|---|---|
| `next typegen` + `tsc --noEmit` | 0 erros | **0 erros** |
| `next build` (Turbopack, o mesmo da Vercel) | (não roda com junção) | **exit 0** |
| `next build --webpack` | exit 0 | **exit 0** |
| vitest | 2.317 testes, 14 falhas (as conhecidas) | **2.317 testes, as mesmas 14 falhas**, nenhuma nova |
| golden (cópia dos 6 arquivos da Fase 0) | 74/74 | **74/74**, `.snap` com SHA-256 idêntico |
| lint | 46 erros / 43 avisos | **46 / 43**. O aviso extra que aparece na medição é do golden copiado de propósito, que não fica na branch |
| e2e da linha de base (harness `e2e/` da Fase 0, copiado para o scratchpad com as portas 3102/54324) | 32 ok, 3 pulados | **32 ok, 3 pulados, 0 falha** |

Como foi o e2e (comparação A/B):
- **Quem rodou:** a main 16.3.4 rodou primeiro e gravou as referências. A 16.4.6 rodou depois, num banco idêntico recém-copiado, comparando com essas referências.
- **O que cobre:**
  - navegação e permissões, com 4 perfis + inativo + senha errada + API sem token;
  - leitura de 8 telas e produtos;
  - Previsão com KPIs e PDF;
  - Modo TV no desktop e no tablet;
  - **Apontamento** (registrar com refugo, excluir com e sem permissão, push simulado);
  - **Financeiro** (Custos mensais: abrir, editar e gravar, perfil sem Financeiro não recebe custos);
  - Escala (gerar, regerar, PDF, fechamento).
- **Pulados:** os 3 pulados são por desenho ("uma vez basta" no tablet).
- **Fora:** o teste "reabrir período" ficou fora. Ele depende do período 06/11 M3 confirmado na base `sittech_e2e` (cópia de PROD), que não existe no modelo anonimizado. É ambiente inadequado, não defeito.
- **Servidor:** 0 erros no log do `next start` nas duas rodadas.

**Não executado:** deploy de Preview na Vercel (proibido nesta fase). O build da Vercel usa Turbopack, que passou localmente, mas só um Preview confirma o ambiente dela.

### 1.6 Recomendação: urgência de publicar a atualização do Next

**Prioridade alta, sem emergência.** Publicar na próxima janela planejada, de preferência nos próximos dias:
1. PR só com `sec/next-atualizacao`, sem rc1 e sem outras correções.
2. Deploy de Preview na Vercel e um passeio rápido: login, Apontamento, Previsão, PDF da Escala, Custos mensais.
3. Produção fora do horário de apontamento, com o deploy anterior marcado para "Promote/rollback" na Vercel. A reversão é voltar o deploy anterior, sem banco envolvido.

Por que não é emergência:
- nenhum dos recursos exigidos pelos avisos existe no Sittech;
- o app roda na Vercel, não auto-hospedado.

Por que não esperar:
- 3 avisos são de execução remota de código;
- a linha 16.3 não recebe mais correções (a última foi 16.3.8);
- qualquer recurso novo (imagens otimizadas, Server Actions) passaria a ficar exposto.

---

## 2. D2: as 14 falhas preexistentes

Revisei os commits `d235df5` e `021f89a`. Eles só mexem em testes, mas também trazem documentação, um `.diag.ts` e a renomeação de um e2e que **não existem na main**. Por isso **não** fiz cherry-pick do commit inteiro: levei só os **6 arquivos de teste**, na versão de `021f89a`. Nesses 6 arquivos, a main é igual ao pai de `d235df5`, então o resultado equivale exatamente às duas correções. Nenhum arquivo de produção foi alterado.

| # | Teste | Classificação | Por quê | O que mudou |
|---|---|---|---|---|
| 1–4 | `relatorios/arquivo.test.ts` (4 testes) | **ambiente inadequado** (ferramenta de teste) | O Vite, no jsdom, reescreve `new URL("literal", import.meta.url)` para `http://localhost/...`, e a leitura de arquivo falha | Os caminhos agora são resolvidos pelo sistema de arquivos. **Nenhuma asserção mudou** |
| 5 | `evals` caso 7 | **expectativa incorreta** | Proibia a palavra "faturamento", mas a descrição a cita justamente para negar ("Nunca converte… em faturamento") | Novo critério `prometeTermo`: a palavra só reprova se aparecer sem "nunca"/"jamais" antes, na mesma oração. Inclui 3 autoverificações (promessa detectada, negação aceita) |
| 6 | `evals` caso 8 | **expectativa incorreta** | Idem para "roi"/"lucro perdido". A busca por "roi" também pegaria palavras como "constroi" | Mesmo critério, com autoverificação |
| 7 | `desvios` caso 13 | **teste com fixture errada** (expectativa incorreta) | 60 min parados num período de 60 min deixam tempo produtivo 0, então a Performance não é mensurável e o sinal que o teste quer não existe | Parada de 10 min. Asserções iguais |
| 8–9 | `funcionarios` casos 3 e 7 | **teste com fixture errada** | O helper `nPeriodos` sobrescrevia a duração escolhida pelo caso | O helper passa a respeitar o caso. Asserções iguais |
| 10 | `validacaoPrevisao` caso 14 | **expectativa incorreta** (+ defeito real já corrigido) | A meta é por período (96 min), não por hora, então a regra dá **625**, não 1000. O motor dava 624 por erro de arredondamento. Esse defeito real foi corrigido na main pelo PR #34 (`6075079`) | Espera **625**. **Confirmado:** a main devolve 625 hoje |
| 11 | `validacaoPrevisao` caso 17 | **teste com fixture errada** | Mesmo helper `nPeriodos` | Helper ajustado |
| 12–13 | `validacaoPrevisao` casos 39 e 40 | **expectativa incorreta** | O teste calculava a Performance com peças boas, mas a regra oficial (`calcularPerformanceAgregada`) usa peças produzidas | Fixture ajustada à regra, mantendo os mesmos percentuais. **Asserções iguais** (P≈110/120, A, Q, OEE) |
| 14 | `visaoGeral` caso 11/12 | **expectativa incorreta** | Sem amostra de 14 dias não há capacidade provável, logo não há "maior déficit" | Fixture com histórico. O valor esperado é calculado pela mesma função oficial (`gerarValidacaoPrevisao`) e conferido também por limite (> 50.000, < 150.000) |

- **Instabilidade:** 0. **Defeito real de software aberto:** 0. O único defeito real (arredondamento do "Possível") já está corrigido na main.
- **Cobertura:** nenhum teste removido nem pulado; o total continua **2.317**. Uma ressalva: no item 14, a comparação aproximada (≈100.000) virou uma conta feita pela própria função oficial. É mais exata, mas depende dessa função. Os limites independentes continuam no teste.
- **Resultado** (`CI=true npx vitest run` na branch): **2.317 testes, 2.317 aprovados, 0 falhas**. Na main: 2.317 / 2.303 / 14.
- **Conflito com o rc1:** nenhum (`git merge-tree` limpo).

## 3. D3: lint

**Medição** (`npx eslint .`, mesma config):
- main: **46 erros / 43 avisos**;
- rc1: **44 / 41**. O rc1 já tinha trocado as aspas de `RecursosEEvidencias`.

A classificação detalhada dos 46 já existe em `qualidade/lint-classificacao.md` e continua válida.

**Corrigidos na branch `chore/lint-seguro` (11 erros):**

| Regra | Qtde | Arquivo | Prova de que nada muda |
|---|---|---|---|
| `react/no-unescaped-entities` | 6 | `DetalheFuncionario.tsx` (arquivo protegido), `RecursosEEvidencias.tsx` | `"` virou `&quot;` no texto. O JS compilado (TypeScript, jsx) é **byte a byte idêntico** ao da main (mesmo SHA-256) |
| `@typescript-eslint/no-explicit-any` | 3 | `scripts/ativacao-0211/sanidade.ts` | `as any` virou `as Record<string, unknown>`. JS compilado **idêntico** |
| `prefer-const` | 2 | `scripts/produto-unico/e2e-planejamento.ts`, `gate-planejamento.ts` | `let a = 0, b = new Set()` virou `let a = 0; const b = new Set()`. O `b` nunca é reatribuído (é o que a regra prova). O JS só difere pela quebra de linha |

- **Resultado:** **35 erros / 43 avisos**.
- **Verificações:** `tsc` com 0 erros; vitest na branch com 2.317 testes e as mesmas 14 falhas da main.
- **Conflito com o rc1:** `RecursosEEvidencias.tsx` conflita, porque o rc1 fez a **mesma** troca em outro contexto. A resolução é trivial: fica a versão do rc1. `DetalheFuncionario.tsx` mescla sozinho.

**Só listados (35, mudam estrutura ou lógica):**

| Regra | Qtde | Onde | Por que não corrigi |
|---|---|---|---|
| `react-hooks/set-state-in-effect` | 18 | 6 páginas da Produção Real, DatePicker, MonthPicker, CoberturaEquipe, EscalaProducaoPage, 7 hooks de dados, useSidebarState, AccountModal | Corrigir exige reestruturar o efeito. Muda o momento de busca e de renderização |
| `react-hooks/refs` + `purity` | 5 | `useEscalaTv.ts` | Ref inicializada no render e `Date.now()`. É lógica da TV |
| `react-hooks/preserve-manual-memoization` | 5 | `ProducaoRealPainelPage.tsx` | Mexe na memoização |
| `@typescript-eslint/no-require-imports` | 5 | `scripts/apontamento-simplificado/capturas.cjs` | Em CommonJS, `require` é o certo. A solução é configurar o lint para ignorar `*.cjs`, o que muda a configuração e exige autorização |
| `react/no-deprecated`, `@next/next/no-assign-module-variable` | 2 | `design_handoff_sittech_estudio/support.js` (protótipo fora do build) | A solução é excluir a pasta do lint: mudança de configuração |

Os 43 avisos não foram tocados. A maioria é variável sem uso em arquivo de motor, e só deve ser removida quando o arquivo for alterado por outro motivo.

## 4. D5: os 41 arquivos protegidos que diferem entre main e rc1

**Método:**
- **Lista:** 769 caminhos = 755 de `motores-protegidos.sha256.json` + 14 de `motores-protegidos-adendo-fase1.json`.
- **Comparação:** pelo blob do Git em `origin/main` e `dfd682b`, equivalente ao SHA-256 dos bytes, porque os arquivos estão em LF. Resultado: **728 iguais, 41 diferentes, 0 ausentes**.
- **Prova estrutural** (2 scripts com a API do TypeScript, em scratchpad):
  1. **Código fora do JSX:** cada JSX vira um marcador, e comentários e imports saem da comparação;
  2. **Chamadas a funções de domínio:** o multiconjunto de todas as chamadas a funções importadas de módulos que não são de UI (`lib`, `hooks`, `calculations`, `permissoes`, `precoVenda` etc.), **inclusive dentro do JSX**, com os argumentos.

**Resultado geral:**
- **Nenhum motor mudou:** nenhuma chamada de motor ou cálculo foi removida ou trocada nos 41.
- **Pastas intocadas:** nenhum arquivo de `lib/`, `hooks/`, `services/`, `app/api`, `supabase/`, `calculations` ou `escala` (fora das telas) está entre os 41. Os 41 são telas `.tsx` e 2 testes.
- **Iguais:** 18 têm código idêntico fora do JSX.
- **Diferentes:** os outros 23 diferem por apresentação, ocultação (V15) ou teste, como mostra a tabela.

| Classe | Qtde | Arquivos | Evidência |
|---|---|---|---|
| **Apresentação** | 32 | AusenciasPage, CustoHoraPage, ModaisEscala, MaquinasPage, ApontamentosRealizadosPage, DesviosPage, FuncionariosPage, CardsSinais, IndicadoresProducaoPage, ParadasPage, ValidacaoPrevisaoPage, CampoImagemProduto, RelatoriosPage, RecursoPressionadoCard, OcorrenciasAbertasCard, DiasEEquipeSemana, ProducaoRealPainelPage (**17 com código fora do JSX idêntico**); AccountModal (tema), AlertasEscala (contagem de linhas exibidas), GradeEscala (rótulos de leitor de tela), EscalaProducaoPage (data de hoje e contagem de indisponíveis no painel), IntelligenceTrigger (botão no topo), ItensPrevistos, ProdutosProgramados, ProdutosProgramadosLegado (células extraídas do JSX para funções), SituacaoSemanaCard e PrincipaisAtencoes (cor virou "tom"), SaudeFabricaCards (régua), ImagemProduto (foco devolvido), DetalheDesvio (formatação pt-BR e "—"), DetalheFuncionario (seta), ListaProdutosComDetalhe (reestruturação) | Chamadas de domínio **idênticas** (ex.: ItensPrevistos 10 = 10, AusenciasPage 41 = 41, MaquinasPage 19 = 19). As únicas chamadas novas são de formatação (`fixoBR`, `percentualPtBR`, `paletaGrafico`) ou helpers de exibição com teste próprio: `estaParadaAgora`/`contarParadasAgora` (só leem `estadoMaquina`) e `maquinasDaSemanaPorOperacao` (`capacidade/apresentacao.ts`) |
| **Segurança: V15 aprovada (ocultação na tela)** | 5 | CapacidadeSemanalPage, PrevisaoSemanalPage, ProdutosPage, VisaoGeralPage, ParadasResumoCard | Só acrescentam condições de exibição: `podeVerPrecoVenda`, `algumPrecoOculto`, `podeVerPainelFinanceiro` (que é exatamente `temPermissao(financeiro)`), `temPermissao(financeiro)` e o prop `verPreco`. Vêm dos commits `dbba1b4` e `c748f39` ("semântica da V15 nas telas redesenhadas"). O motor não muda, e nenhuma consulta nem permissão de banco foi alterada |
| **Testes** | 2 | `produtos/__tests__/imagem.test.tsx` (só acrescenta 1 teste de foco), `relatorios/__tests__/arquivo.test.ts` (o teste do menu passou a checar o mapa de navegação em vez do texto do Sidebar, com as mesmas regras de permissão) | O resto do arquivo não mudou |
| **Exige análise adicional** | 2 | `components/shell/Sidebar.tsx` e `features/legacy/SittechApp.tsx` | Ver abaixo |
| Correção funcional / documentação / infraestrutura | 0 | — | — |

**Os 2 que pedem conferência:**
- **`Sidebar.tsx`:** as 33 chamadas de permissão (`temPermissao(..., "financeiro")`, `"previsao"`, `"producao_real_historico"` etc.) saíram do componente e foram para `src/features/navegacao/mapa.ts`, que é novo e por isso **não está** na lista de protegidos. A equivalência foi comprovada por teste (matriz de 9 perfis × 25 rotas na homologação, navegação 34/34, e o teste do item Relatórios), mas **não** pela estrutura do código. Recomendação: comparar item a item a regra `visivel` do `mapa.ts` com as condições antigas do Sidebar e incluir o `mapa.ts` na lista de protegidos.
- **`SittechApp.tsx`** (telas antigas de Custos, Faturamento e BI): além de cores de gráfico (`paletaGrafico` ×59, `eixoProps`), passou a **ocultar** cerca de 30 valores em R$ com `oculto(verPainelFinanceiro, …)` para quem não tem Financeiro. A troca `podeVerPainelFinanceiro` por `temPermissao(financeiro)` é equivalente (mesma definição em `lib/permissoes.ts`). A ocultação, porém, muda o que um perfil vê. Ela está documentada na Fase 8 (Frente E, "nenhum R$ sem Financeiro"), mas convém confirmar que é a regra desejada antes da publicação.

## 5. Arquivos

- Este documento: `docs/precision-ui/fase9/FRENTE-D-QUALIDADE.md` (branch `chore/precision-ui-fase0`).
- `sec/next-atualizacao`: `package.json`, `package-lock.json`.
- `chore/testes-14-falhas`: os 6 arquivos `__tests__` da seção 2.
- `chore/lint-seguro`: os 5 arquivos da seção 3.
- Scripts de apoio (AST, chamadas, transpilação, harness com as portas desta frente), fora do repositório: `C:\Users\mikal\AppData\Local\Temp\claude\75fdfb2c98d92495\cbc38292-8947-485e-93c8-4f6182764162\scratchpad\ast\` e `...\scratchpad\h\`. O `.env` temporário, as sessões e as referências com números da base foram apagados.

## 6. Commits e branches (todos locais, nenhum push)

| Branch | Commit | Base | Worktree |
|---|---|---|---|
| `sec/next-atualizacao` | `420303e` | `f10e322` | `.worktrees/f9-d1-next` (com `node_modules` próprio, ~530 pacotes) |
| `chore/testes-14-falhas` | `700e6d2` | `f10e322` | `.worktrees/f9-d2-testes` |
| `chore/lint-seguro` | `ecdab58` | `f10e322` | `.worktrees/f9-d3-lint` |
| `chore/precision-ui-fase0` | commit deste documento | — | `.worktrees/precision-ui-fase0` |

## 7. Riscos

- **Next 16.4.6:**
  - testado só localmente. A Vercel usa Turbopack, e o build local com Turbopack passou;
  - o Preview da Vercel não foi feito;
  - a troca de minor (16.3 para 16.4) pode ter detalhes de comportamento não cobertos pelos testes. A reversão é simples (deploy anterior).
- **Transitivas restantes:** `source-map-js`, `undici` e `zod` continuam no audit (3 altas), sem uso em produção. Podem confundir quem ler o audit sem este documento.
- **D2:**
  - a ordem de integração importa. Se o rc1 for publicado sem estes testes, as 14 falhas continuam aparecendo;
  - os 2 *timeouts* conhecidos de `lib/escala` (máquina carregada) não apareceram nesta rodada, mas podem voltar.
- **D3:** conflito trivial em `RecursosEEvidencias.tsx` ao mesclar com o rc1.
- **D5:** a prova estrutural não cobre o `mapa.ts`, que é novo e está fora da lista de protegidos.

## 8. Pendências (decisão do Mikael)

1. Autorizar o PR + Preview + produção da `sec/next-atualizacao` (seção 1.6).
2. Decidir se uma branch separada zera as 3 altas transitivas (`npm update source-map-js undici zod`).
3. Levar `chore/testes-14-falhas` e `chore/lint-seguro` à main por PR (só testes e só sintaxe).
4. Autorizar a mudança de configuração do lint (ignorar `*.cjs` e o protótipo `design_handoff_sittech_estudio`): -7 erros.
5. Conferir a equivalência do `mapa.ts` com o Sidebar antigo e confirmar a regra de ocultação do `SittechApp.tsx` (D5).

## 9. GO/NO-GO

| Item | Decisão |
|---|---|
| `sec/next-atualizacao` | **GO** para PR e Preview. Produção depois do Preview conferido |
| `chore/testes-14-falhas` | **GO** (só testes, 2.317/2.317) |
| `chore/lint-seguro` | **GO** (JS idêntico ou equivalente, 46 para 35 erros) |
| Arquivos protegidos do rc1 | **GO com ressalva:** motores e regras preservados. Faltam a conferência do `mapa.ts` (Sidebar) e a confirmação da ocultação no `SittechApp.tsx` |

**Não executado nesta frente:** Preview/deploy na Vercel, qualquer leitura de PROD (não foi necessária), teste "reabrir período" (exige a base `sittech_e2e`) e harnesses do redesign (`e2e-fase*`), que comparam com a interface do rc1 e não com a da main.
