# Fase 10, D6: desempates nos motores (11/12/2026)

**Escopo autorizado:** investigação, implementação experimental isolada e homologação comparativa. A **integração não está autorizada**.
- Nada foi feito em PROD, DEV ou Preview.
- Sem push, PR, merge, deploy ou migration remota.
- A cópia `sittech_isolado` foi usada só como modelo (`createdb -T`) e nunca foi alterada. As 5 cópias próprias foram apagadas no fim.

---

## 1. Resumo para decisão (linguagem simples)

**O problema.** Quando dois produtos "empatam", o sistema precisa escolher qual atender primeiro. Hoje ele escolhe pela ordem em que o banco devolve as linhas. Essa ordem não é garantida: muda depois de uma edição, de uma limpeza do banco etc.

**Onde isso pesa hoje.** Na **Capacidade**, para quem **não vê preço**. Desde a V15, todos os produtos têm a mesma prioridade para esse perfil, então **todos empatam**. Medido com as semanas reais:
- em **8 das 12 semanas** analisáveis, a mesma semana dá resultados diferentes conforme a ordem do banco (até 5 resultados diferentes na semana de 31/08);
- muda **qual produto recebe a capacidade**;
- o déficit total pode mudar (31/08: de 45.966 a 93.894 peças; 23/11: de 7.895 a 25.000);
- o lucro estimado da alocação oscila até **20,7%**;
- a utilização por operação oscila muito (ex.: Rosquear + Parafusar de 0% a 100%).

Para quem **vê preço**, a alocação **não mudou em nenhuma semana**. Lá só aparecem diferenças de arredondamento invisíveis (no máximo 3·10⁻¹⁴ h).

**Escala e Previsão com os dados reais:**
- o motor da Escala devolveu **exatamente o mesmo resultado** nas 5 ordens;
- a Previsão manteve os mesmos números por produto. Só mudaram a ordem das linhas e dois rótulos de empate ("máquina mais carregada" e "máquina limitante", ex.: semana 19/10);
- os pontos da Escala automática e do Fluxo estão **dormentes** (modo manual), mas voltariam a valer ao religar.

**A correção experimental** (branch `exp/desempate-motores`) faz o banco sempre devolver numa ordem fixa e fixa os empates restantes por identificador. Resultado:
- nas 5 ordens embaralhadas, as saídas ficaram **idênticas byte a byte** (mesmo SHA-256);
- fora dos empates, **nada muda**: golden **74/74** com snapshots idênticos aos da main; vitest com as **mesmas 14 falhas preexistentes**.

**O que o Mikael precisa decidir.** No perfil sem preço, quem fica com a capacidade num empate. A versão experimental usa uma regra **técnica e fixa**: a ordem dos itens por código interno do produto. Ela é estável e não tem relação com preço, nome ou volume. Mas, como a alocação é "um de cada vez", um produto sempre sai na frente do outro. Alternativas de negócio estão no item 4.

**Recomendação:** **GO** para aprovar o desempate fixo (alternativa A) como próxima etapa de integração, numa branch própria e com homologação. Antes de religar a Escala automática, aplicar também a migration pendente (P7). Decidir à parte se o perfil sem preço deve dividir a capacidade proporcionalmente (alternativa C), que é mudança de regra.

---

## 2. Os 18 pontos (main `f10e322`)

Legenda de "Modo manual hoje":
- **Ativo** = roda hoje;
- **Ativo via Previsão** = roda na simulação de cobertura (`/api/escala/simular-cobertura`, sem trava do modo manual);
- **Dormente** = só roda com a Escala automática, o Fluxo ou a sombra ligados.

### Escala (motor oficial e montagem da entrada): 8

| # | Arquivo:linha (código sensível) | Origem dos dados sem ordem | Modo manual hoje | Efeito possível |
|---|---|---|---|---|
| P1 | `lib/escala/montarEntrada.ts:80`: comparador devolve 1 em produtos iguais (inconsistente); o 1º item sem máquina vira "sem máquina", os seguintes entram só se o pool já existe | `supabaseIO.ts:102` (`previsao_itens`) | Ativo via Previsão | Com 2 itens do mesmo produto e máquinas diferentes: muda a quantidade do pool, a cobertura, a atingibilidade e o aviso `etapa_sem_maquina`. Na automática, muda o plano gravado |
| P2 | `montarEntrada.ts:35`: etapas ordenadas só por `ordemEtapa`, depois `find` | `supabaseIO.ts:127` (`roteiro_etapas`) | Dormente | Etapa e peças do alerta `demanda_nao_atendida`, a assinatura dos alertas e o NO-OP |
| P3 | `montarEntrada.ts:157`: `m.etapas.find(...)` | `modeloDb.ts:57` (`produto_canonico_etapas`) | Dormente | Etapa citada no aviso `etapa_sem_origem` |
| P4 | `lib/escala/simularCobertura.ts:102`: `new Map(itens → produtoId)`, vence o último | `supabaseIO.ts:102` | Ativo via Previsão | Quantidade, preço e máquinas de reserva do rascunho quando o produto tem 2 itens |
| P5 | `features/escala/wipSaldo.ts:112`: comparador devolve -1 em empate de dia e `criadoEm`; vale `lista[0]` | `wipIO.ts:38` (`wip_confirmacoes`) | Ativo via Previsão se `wip_modo` = ativo | Confirmação-base do estoque intermediário, saldo, pool reduzido e limites de WIP |
| P6 | `lib/escala/supabaseIO.ts:144`: `order(criado_em desc).limit(1)` sem id | `escala_producao_eventos` | Dormente | Qual recálculo é "o último", que decide o NO-OP e o hash anterior do planejador |
| P7 | `features/escala/producaoReal.ts:111`: exposição, vence a última linha da pessoa | RPC `escala_sombra_apontamentos` (`order by data, periodo_id, criado_em`, sem id). Linhas da mesma transação têm o mesmo `criado_em` | Dormente | Operação ou origem da exposição, e portanto o revezamento nas decisões da sombra. É a área do bug "revezamento × lançador" |
| P8 | `lib/escala/situacaoFuncionario.ts:9-11`: ordena por efetivo/registrado e vale o último | `supabaseIO.ts:124` (`funcionario_situacao_historico`) | Dormente | Se a pessoa conta como ativa no corte, e portanto a equipe |

### Fluxo, planejador por corte e produto único: 5 (todos dormentes)

| # | Arquivo:linha | Origem | Efeito possível |
|---|---|---|---|
| P9 | `fluxo/planoCorte.ts:189-193` → `fluxo/planejadorFuturo.ts:177`: pessoas pareadas com postos pelo índice | `supabaseIO.ts:101` (`previsao_equipe_semana`) | Quem trabalha em qual posto |
| P10 | `fluxo/planejar.ts:208` → `estabilidade.ts:92-94` (matriz e sorteio por índice) | `supabaseIO.ts:138` (`escala_producao_alocacoes` sem ordem) | Pessoas no candidato "vigente reatribuído" |
| P11 | `fluxo/planoCorte.ts:167`: `sort(ordemEtapa)` sem etapaId | `supabaseIO.ts:127` | Com 2 etapas na mesma ordem: etapa final, demanda final e WIP inicial |
| P12 | `fluxo/contagem.ts:80`: `>=`, em empate de instante vence a última da lista | configuração + `fechamento/leitura.ts:17` (view sem ordem) | Qual contagem física fixa o WIP |
| P13 | `fluxo/produtoUnico.ts:223-225`: `>=` + ordenação sem desempate, depois `uls[0]` | idem | Contagem consolidada do buffer comum (soma × a mais recente) |

### Previsão: 1

| # | Arquivo:linha | Origem | Modo manual hoje | Efeito possível |
|---|---|---|---|---|
| P14 | `features/previsao/progressoSemana.ts:51-62` (`alocarApontado`): o apontado é consumido na ordem dos itens, o excesso vai para o último e o ambíguo para o 1º | `hooks/usePrevisoes.ts:143` (`previsao_itens` embutido sem ordem) | Ativo | Apontado, falta, excedente e R$ por item quando o produto tem mais de um item. O total do produto não muda |

### Capacidade: 1

| # | Arquivo:linha | Origem | Modo manual hoje | Efeito possível |
|---|---|---|---|---|
| P15 | `features/capacidade/calculations.ts:497-503`: `sort(lucroHora)` sem desempate; com `prioridadeNeutra` **todos empatam** e vale a ordem dos itens (contrato V15) | `usePrevisoes.ts:143` | **Ativo** (perfil sem preço) | Quem recebe capacidade, déficit, gargalo e uso por operação. **Medido: item 5** |

### Produto canônico e rotas alternativas: 3

| # | Arquivo:linha | Origem | Modo manual hoje | Efeito possível |
|---|---|---|---|---|
| P16 | `produto-canonico/modeloDb.ts:22`: rotas por `ordem`, sem id | `modeloDb.ts:56` (`produto_rotas`) | Ativo (análise da Previsão) | Ordem das rotas, divisão estimada (sobra para a 1ª) e capacidade por rota. Só com `ordem` empatada |
| P17 | `produto-canonico/capacidadeRotas.ts:40`: `<` estrito sobre a ordem das etapas | `modeloDb.ts:57` | Ativo | Rótulo do gargalo da rota |
| P18 | `produto-canonico/mapeamento.ts:181`: `sort(contadoEm desc)[0]` sem desempate | contagens (P12) | Latente (sem chamador em produção) | Saldo de WIP de entrada por origem |

### Encontrados a mais (fora dos 18), tratados ou registrados

Releitura completa feita por subagente e conferida por amostragem:
- **Capacidade.** `calculations.ts:230/234` (máquina mais carregada, empate de %), `:272` (máquina limitante, 1º mínimo), `:228/:397` (ordem das observações de setup), e somas em ponto flutuante na ordem das máquinas. Medido: rótulos mudam em 4 de 60 comparações; números mudam no máximo 7·10⁻¹² R$ e 3·10⁻¹⁴ h.
- **Escala.**
  - `producaoReal.ts:161/165`, mesma origem de P7.
  - `ausenciaAberta.ts:52/58` (histórico da ausência).
  - `planejadorFuturo.ts:121-125` (`slice` do vigente).
  - `integracaoCorte.ts:75` (1º produto legado da rota).
  - `adicionalEtapas.ts:96-103` (1º item recebe a sugestão).
  - Leituras de cadastro com `order("created_at")` sem id.
- **Fora do alcance do TypeScript.** A view `escala_contagens_fechamento_para_motor` (`DISTINCT ON` sem chave total quando um fechamento tem 2 buffers no mesmo par). Fica **pendente** (SQL de view).

---

## 3. Critério proposto para cada ponto

Princípio: **toda leitura que alimenta motor recebe ORDER BY total**, isto é, chave natural mais o id. **Todo comparador em memória que pode empatar termina num identificador.** Nenhuma fórmula, peso, prioridade ou regra muda; muda só **quem vence quando hoje "tanto faz"**.

| Pontos | Critério técnico (implementado na experimental) | Por que não favorece ninguém arbitrariamente | Alternativa de negócio |
|---|---|---|---|
| P1, P4, P14, P15 | Itens da Previsão lidos em `(produto_id, id)` | `produto_id` é um código interno gerado ao acaso no cadastro. Não tem relação com preço, nome, volume ou data. É fixo para sempre, então o mesmo cenário dá sempre o mesmo resultado. O `id` só separa 2 itens do mesmo produto | **P15:** ver item 4 (ordem visível da lista, prioridade cadastrada ou divisão proporcional). **P14:** cada item até o seu previsto já é a regra; o desempate só escolhe qual item do mesmo produto recebe a sobra |
| P2, P11 | Etapas em `(produto_id, ordem, id)`; comparador `ordemEtapa` e depois `etapaId` | Só atua se duas etapas tiverem a **mesma ordem**, o que é erro de cadastro. A regra de negócio "a maior ordem é a final" continua igual | Bloquear ordem repetida no cadastro do roteiro |
| P3, P16, P17 | Modelo canônico com rotas em `(ordem, id)`, etapas por `etapa_id` e legado por `produto_legado_id` | Só atua com `ordem` repetida | Exigir `ordem` única por produto (constraint) |
| P5 | Confirmação mais recente por `(data_referencia, criado_em)`; empate exato vence o maior id | Duas confirmações no mesmo milissegundo são caso de borda; vence a gravada por último na chave | — |
| P6 | `criado_em desc, id desc` | Mesmo raciocínio | — |
| P7 | RPC com `order by data, periodo_id, criado_em, id` (migration em `supabase/pendentes`, não aplicada) | `id` só ordena lançamentos do mesmo instante | Para revezamento, preferir a linha com produção (decisão do bug "revezamento × lançador") |
| P8 | `(efetivo_em, registrado_em, id)` | Idem | — |
| P9 | Equipe em `funcionario_id` | Igual a P15: código interno sem significado | Ordem por antiguidade ou rodízio (decisão de RH) |
| P10 | Alocações em `(data, periodo_id, funcionario_id)`, que é a chave primária | Ordem natural do plano | — |
| P12, P13, P18 | View lida em `(contadoEm, fechamento_id, origem, seguinte, produto)` | Contagens do mesmo instante passam a ter um vencedor fixo | Proibir duas contagens no mesmo instante para o mesmo par |
| Encontrados a mais | `maquinaId` / `produtoId` como desempate final; `created_at, id` nos cadastros | Só rótulos e ordem de exibição | — |

---

## 4. A decisão de negócio que sobra: Capacidade para quem não vê preço

A alocação da Capacidade é "gulosa": atende um produto inteiro e só depois passa para o próximo. Com prioridade neutra (V15), **qualquer** ordem fixa sempre deixa um produto na frente do outro. O D6 garante só que essa ordem não mude sozinha.

| Opção | Como fica | Prós | Contras |
|---|---|---|---|
| **A (experimental)** | Ordem fixa por código interno do produto (`produto_id`) | Estável, sem relação com preço e sem mudar regra. Mantém o contrato V15 ("ordem dos itens"), agora fixa | Um produto sempre "ganha" os empates, por um critério sem significado de negócio |
| B | Ordem alfabética do nome (a lista fica legível) | Previsível para o usuário | Favorece nomes que começam por "A" |
| C | Dividir a capacidade **proporcionalmente** entre os empatados | O único critério realmente neutro | **Muda a regra do motor**: precisa de autorização e golden novo |
| D | Usar `produtos.prioridade` (alta/média/baixa) e depois A | Critério de negócio explícito e já cadastrado | Hoje os 20 produtos estão em "média", então na prática vira A até alguém cadastrar |

Recomendação: **A** agora, porque só fixa o que já acontece. **C ou D** se o Mikael quiser que o perfil sem preço veja um rateio "justo".

Efeito colateral visível de A: a lista de itens da Previsão passa a vir sempre na mesma ordem, por código do produto. Hoje ela muda de ordem sozinha. Se preferir ordem alfabética na tela, dá para ordenar só a exibição, sem tocar no motor.

---

## 5. Homologação comparativa (números reais)

### Como foi feito
1. `createdb -T sittech_isolado` gerou a cópia `sittech_f10_desemp_base`.
2. Daí saíram 4 cópias **embaralhadas** (`_s1` a `_s4`): todas as tabelas `public` foram regravadas em ordem física aleatória (`embaralhar.sql`, sementes 0,1 a 0,4). Nenhum valor mudou, só a posição das linhas. Isso simula o banco "devolver noutra ordem".
3. Na cópia local, `grants-locais.sql` deu `SELECT` ao `service_role` (o padrão do Supabase, que a cópia restaurada não trouxe).
4. PostgREST local na porta 54332, e um harness vitest (`d6/harness.d6.test.ts`) que usa **os mesmos hooks e funções das telas**:
   - `useCadastrosBase`, `useFuncionarios`, `useMaquinas`, `useProdutos`, `usePrevisoes`, `useCustos`, `useModelosRotasAlternativas`, `useApontadoRealSemana`;
   - Capacidade: `calcularAlocacaoSemanal` nos perfis **com preço** (lucro/hora) e **sem preço** (`prioridadeNeutra`);
   - Previsão: `calcularAnaliseCapacidadeSemanal`, `calcularCapacidadeMaximaSemana`, `calcularProdutosProgramados`, `calcularObservacoesSetup`;
   - Rotas: `capacidadeProdutoUnico` e `itensParaAnalise`;
   - Escala: `carregarEstado` → `montarEntradaEscala` → `gerarEscala` e `simularCobertura`, o mesmo caminho da tela.
5. **15 semanas reais** (24/08 a 30/11). Delas, **3 com o produto único / rotas alternativas** (09/11, 16/11 e 30/11), em que Capacidade e simulação ficam "indisponível" por regra. Escala com 11 semanas lineares.
6. Estresse: a mesma semana com demanda ×2, ×3 e ×5, para forçar falta de capacidade.
7. main e experimental rodaram contra as **mesmas 5 cópias**.

### Resultado A: a main depende da ordem do banco
Saídas JSON completas: **5 ordens dão 5 arquivos diferentes** (5 SHA-256 distintos, em `d6/saida/sha256-saidas.txt`).

| Tela / motor | Muda o conteúdo? | Detalhe (60 comparações = 4 ordens × 15 semanas) |
|---|---|---|
| **Capacidade, perfil sem preço** | **Sim** | Alocação por produto diferente em **25/60**; déficit total diferente em **12/60**; lucro estimado diferente (> 10⁻⁶) em **25/60**. Semanas afetadas: **8 de 12** (todas as escalas de demanda) |
| Capacidade, perfil com preço | Não | Alocação e déficit iguais em **60/60**. Só a última casa binária das horas usadas (≤ 2,8·10⁻¹⁴ h) |
| Previsão (Possível, andamento, falta, %) | Não (números por produto iguais) | "Possível" por item igual em 60/60. Totais em R$ com diferença ≤ 7,3·10⁻¹² (invisível). **Rótulos de empate:** "máquina mais carregada" em 4/60 e "máquina limitante" em 4/60 (ex.: semana 19/10). Ordem das linhas diferente em 59/60 |
| Escala (motor + cobertura) | Não | `gerarEscala` com resultado **byte-idêntico** nas 5 ordens, nas 11 semanas lineares. Muda só a ordem das listas de entrada e da cobertura (44/60) e a ordem dos avisos (11/60) |
| Rotas alternativas (produto único) | Não | Capacidade por rota, gargalo e divisão iguais em 60/60. Nas semanas reais, as rotas não têm `ordem` repetida |

**Quais produtos recebem capacidade diferente** (perfil sem preço, demanda real ×1; ids truncados):

| Semana | Resultados distintos nas 5 ordens | Déficit total, peças (mín–máx) | Oscilação do lucro estimado | Produtos afetados |
|---|---|---|---|---|
| 24/08 | 2 | 26.000–26.295 | 0,2% | 238ca6 |
| 31/08 | **5** | **45.966–93.894** | **17,5%** | 238ca6, 2555f8, a027ac, e105ab |
| 07/09 | 2 | 19.800–42.600 | 15,8% | 238ca6, a027ac |
| 21/09 | 3 | 100.125 (igual) | 9,4% | 745757, a027ac, e105ab |
| 12/10 | 3 | 75.300 (igual) | 5,2% | 27c229, a027ac, e105ab |
| 26/10 | 2 | 19.125 (igual) | 1,5% | 27c229, a027ac |
| 02/11 | 2 | 15.300 (igual) | 2,2% | 27c229, a027ac |
| 23/11 | 2 | **7.895–25.000** | **20,7%** | e0a95d, fbbcfe |
| 14/09, 28/09, 05/10, 19/10 | 1 | sem variação | 0% | — |

- **Utilização das máquinas:** oscila junto. Exemplos: 31/08, Etiquetar de 67,6% a 100% e Rosquear + Parafusar de 0% a 100%; 23/11, Rosquear de 10,4% a 45,1%.
- Tabelas completas (×1, ×2, ×3, ×5, com e sem preço): `d6/saida/resumo-capacidade.md`.
- **Quando a alocação pode mudar:** só quando produtos **empatam** na prioridade e **disputam a mesma máquina sem capacidade para todos**. No perfil sem preço o empate é total, por isso aparece em 8 de 12 semanas. No perfil com preço não houve empate real de lucro/hora em nenhuma semana.

### Resultado B: a experimental é determinística
- **5 ordens dão 1 só arquivo:** SHA-256 `f90d5aa4…` idêntico nas 5 cópias, incluindo os hashes sensíveis à ordem. `comparar.mjs` acusa **0 diferenças em 60 comparações** (`d6/saida/exp-5-ordens.txt`).
- main (cópia base) × experimental (`d6/saida/main-x-exp.txt`):
  - as diferenças aparecem **só** onde havia empate: perfil sem preço (4 semanas com outra escolha) e rótulos/ordem de exibição;
  - no perfil com preço, alocação e déficit são **idênticos** em todas as semanas e escalas;
  - a Escala tem **resultado byte-idêntico**;
  - a Previsão tem os mesmos números por produto;
  - as rotas são idênticas.

### Resultado C: fora dos empates nada muda (prova)
| Verificação | main | experimental |
|---|---|---|
| Golden (`src/__golden__`, referência gravada da própria main) | 74/74 | **74/74**, SHA-256 dos 5 `.snap` **idênticos** aos da main |
| vitest completo (com o golden copiado) | 2.391 testes, 14 falhas | 2.395 testes (+4 do D6), **as mesmas 14 falhas**, lista idêntica |
| `tsc --noEmit` (após `next typegen`) | — | 0 erros no código do produto |
| eslint nos arquivos alterados | — | 0 erros |
| Saída dos motores nas 15 semanas, perfil com preço, ×1 a ×5 | — | alocação/déficit/lucro idênticos à main (só bits de soma ≤ 3·10⁻¹⁴ h) |

- Referência golden: a cópia de `chore/precision-ui-fase0` traz 1 snapshot de texto do redesign ("0,0%" × "0.0%"), que falha igual na main e na experimental. A referência foi regravada **só na cópia temporária da main** (não versionada). Assim o golden compara a experimental com a main real, byte a byte.
- O teste existente da V15 ("prioridadeNeutra segue a ORDEM DA PREVISÃO") continua passando **sem alteração**. Por isso o desempate de P15 foi feito na leitura, e não no motor.

---

## 6. O que foi implementado (branch `exp/desempate-motores`, worktree `.worktrees/exp-desempate`, base `origin/main` `f10e322`)

Commits locais:
- `2448df9`: código e teste;
- `2b211dd`: a migration vai para `supabase/pendentes`.

| Arquivo | Mudança |
|---|---|
| `src/hooks/usePrevisoes.ts` | Itens `(produto_id, id)`, máquinas do item `(etapa_id, maquina_id)`, equipe `funcionario_id` |
| `src/lib/escala/supabaseIO.ts` | ORDER BY total em todas as leituras do estado: equipe, itens (com máquinas), ausências (com histórico), situação, roteiro, compatíveis, alocações (chave primária), dias, indisponibilidades, operações, parâmetros, funcionários, nomes e histórico de equidade. "Último recálculo" passa a usar `+id` |
| `src/lib/escala/wipIO.ts`, `src/features/escala/wipSaldo.ts` | Confirmações ordenadas; comparador consistente com id |
| `src/lib/escala/fechamento/leitura.ts` | View de contagens com ordem total |
| `src/lib/escala/montarEntrada.ts` | Comparadores consistentes (produto; ordem da etapa e depois etapaId) |
| `src/features/capacidade/calculations.ts` | Desempate por `maquinaId` / `produtoId` em % da máquina, horas por produto, máquina limitante e observações de setup. **A alocação (P15) não foi tocada:** continua "ordem dos itens" (V15), agora fixa |
| `src/features/produto-canonico/modeloDb.ts` | Rotas `(ordem, id)`, etapas e legado ordenados |
| `src/hooks/useProdutos.ts`, `useMaquinas.ts`, `useFuncionarios.ts` | `created_at` e depois `id` (e roteiro `ordem` e depois `id`) |
| `supabase/pendentes/20261211100000_d6_desempate_sombra_apontamentos.sql` | P7: `+ a.id` no ORDER BY da RPC. **Não aplicada em lugar nenhum**; reversão descrita no arquivo |
| `src/features/capacidade/__tests__/desempateD6.test.ts` | 4 testes: alocação sem preço na ordem da leitura, máquina limitante em qualquer ordem, WIP em qualquer ordem, modelo canônico em qualquer ordem. Na main, os 3 testes de permutação **falham** (comprovado) |

Não foram alterados: fórmulas, pesos, lucro/hora, OEE, conceito de produção acabada, rotas, flags, permissões e contratos de API (as respostas têm os mesmos campos; só a ordem das listas passa a ser fixa).

---

## 7. Arquivos desta entrega (`docs/precision-ui/fase10/d6/`)
- **Banco:** `criar-bancos.sh`, `grants-locais.sql`, `embaralhar.sql`, `criar-embaralhados.sh` (cópias e embaralhamento).
- **Execução:** `postgrest.sh` (porta 54332; o segredo JWT local fica fora do repositório) e `rodar.sh` (roda o harness por worktree e por banco).
- **Harness e análise:** `harness.d6.test.ts` (só leitura) e `comparar.mjs` / `resumo.mjs` (comparação e tabelas).
- **Consultas auxiliares:** `semanas.sql` e `q-itens.sql`, que mostram os itens previstos sem `registrado_em` e com `created_at` único por semana. Por isso não existe uma "ordem de digitação" a recuperar.
- **Saídas:** `saida/`, só com contagens, percentuais, ids truncados e hashes; nenhum valor em R$.

---

## 8. Riscos
- **Ordem da lista da Previsão:** passa a ser fixa, por código do produto. É visível ao usuário, mas não muda número.
- **Perfil sem preço:** em 4 das 15 semanas, a alocação exibida fica diferente da que a main mostraria numa das leituras. Não é regressão: a main não tem valor "certo" nesses empates.
- **Leituras:** ORDER BY a mais em consultas pequenas (dezenas a milhares de linhas). Custo desprezível; não medido em PROD.
- **P7:** exige migration (hoje em `pendentes`). Sem ela, o ponto continua dependente da ordem quando a Escala automática ou a sombra forem religadas.

## 9. Pendências
1. Decisão do Mikael sobre o critério de P15 (A, B, C ou D, item 4).
2. View `escala_contagens_fechamento_para_motor`: `DISTINCT ON` sem chave total (SQL; não implementado).
3. Bloquear `ordem` repetida em roteiro e rotas: decisão de cadastro, não feita.
4. Não executados: `next build` (não houve mudança de dependências nem de páginas) e e2e de tela. A integração exigiria os dois.
5. F1 (receita por peça, `economico.ts:183`) é outra decisão e não foi tocada aqui.

## 10. GO / NO-GO
- **GO** para aprovar o princípio "toda leitura de motor tem ordem total + desempate por identificador" e o critério A para a Capacidade sem preço.
- **NO-GO** para integrar sem uma branch de integração própria, homologação de tela e autorização explícita. A migration P7 só antes de religar a Escala automática.

---

## 11. Capacidade instável para quem não vê preço: por quê, e dá para igualar ao admin? (11/12)

Pedido: antes de aprovar o critério A em definitivo, entender se a permissão financeira muda o **resultado operacional** da Capacidade. A investigação também avalia se o servidor pode priorizar sem mandar valores ao navegador. Tudo foi feito em cópias locais (`sittech_f10_desemp_*`, apagadas no fim), e `sittech_isolado` não foi alterada. Nada foi feito em PROD, DEV ou Preview, e não houve push.

### 11.1 Resposta curta

- **Hoje existe a situação B**: para quem não vê preço, o **resultado operacional muda**. Muda quanto cada produto recebe, o déficit e o uso das máquinas. Não é só o R$ que fica oculto.
- **Causa única: a ordem de prioridade da alocação.** As quantidades possíveis (capacidade máxima), a análise de carga, os gargalos por produto e as rotas alternativas **não** dependem da permissão: deram iguais ao admin em todos os perfis.
- **Isso foi decidido de propósito na V15** (commit `f7e8031`, 03/12; `seguranca/v15-front.md` §6.2):
  - antes, sem preço, a ordenação usava lucro/hora calculado com preço 0, o que na prática era "menor custo primeiro";
  - a V15 trocou isso pela "ordem dos itens da previsão" para **não revelar a rentabilidade relativa**;
  - o próprio documento registrou: "As quantidades alocadas para esses perfis passam a seguir a ordem da previsão. **Precisa de aprovação.**";
  - a inferência pelas quantidades ficou como **risco aceito** (`v15-publicacao-resultados.md` §7).
- **A instabilidade** (o resultado mudar sozinho) vinha da ordem do banco. O D6 (critério A) resolve isso: o resultado fica **estável**, mas continua **diferente do admin**.
- **Dá para ter o mesmo resultado do admin sem mandar valores ao navegador.** O servidor calcula a prioridade. Protótipo: 0 diferenças contra o admin e 0 instabilidade, em 15 semanas × 4 cargas × 5 ordens. O custo é revelar **mais** sobre a rentabilidade relativa (§11.5).

### 11.2 Como cada permissão entra no cálculo (código da main `f10e322`)

| Peça | Depende da permissão? | Como |
|---|---|---|
| Ordem de prioridade da alocação | **Sim** | `CapacidadeSemanalPage`: `verPreco ? getLucroHora : prioridadeNeutra`; `verPreco = podeVerPrecoVenda` (admin, `financeiro`, `produtos` ou `previsao`) |
| Alocação, déficit, uso por operação | **Sim, por causa da ordem** | A alocação é gulosa: quem vem primeiro consome a máquina |
| Lucro/hora de quem vê preço | Em tese sim | O preço vem das views V15. Os salários só chegam com `funcionarios`/`custo_hora` e os custos fixos só com `financeiro`/`custo_hora` (RLS). Ver o achado em §11.3 |
| Capacidade máxima, análise de carga, máquina limitante | Não | Não usam preço nem prioridade |
| Rotas alternativas (produto único) | Não | `capacidadeProdutoUnico` não usa preço. A alocação fica "indisponível" para todos nas semanas 09/11, 16/11 e 30/11 |
| Escala (servidor) | Não | Roda como service_role e só tira os valores da resposta (`semValoresDeVenda`) |

### 11.3 Comparação por perfil (números reais)

**Como foi medido:**
- Cópia de `sittech_isolado` com as etapas 1–3, a V15-1 e a V15-4 (o mesmo estado de PROD desde 04/12) e 8 usuários sintéticos (`@e2e.invalid`, só nas cópias).
- Os **mesmos hooks da tela** rodaram com o JWT `authenticated` de cada usuário, ou seja, com a RLS e as views de preço reais. A prioridade foi escolhida como a tela escolhe.
- 15 semanas (24/08 a 30/11) × cargas ×1, ×2, ×3 e ×5 = 60 casos por perfil, em 5 ordens físicas do banco (original + 4 embaralhadas).
- Resultado operacional comparado = quantidade alocada, déficit e gargalo por produto, mais o uso por operação.
- Scripts: `d6/perfis/`. Saídas: `d6/perfis/saida/` (só contagens e hashes).

| Perfil | Abre a Capacidade? | Vê preço? | Dados que recebe (func./custos fixos/preços) | Hoje (main): casos ≠ admin · instáveis | Com D6 (critério A) | Com prioridade no servidor |
|---|---|---|---|---|---|---|
| Administrador | sim | sim | 17/14/20 | referência · 0 | 0 · 0 | 0 · 0 |
| Capacidade + Financeiro + Custo/hora | sim | sim | 17/14/20 | 0 · 0 | 0 · 0 | 0 · 0 |
| Capacidade + Financeiro | sim | sim | 0/14/20 | 0 · 0 | 0 · 0 | 0 · 0 |
| Capacidade + Previsão | sim | sim | 0/0/20 | 0 · 0 | 0 · 0 | 0 · 0 |
| **Só Capacidade** | sim | **não** | 0/0/0 | **19 (5 semanas) · 32 instáveis** | **23 (6 semanas) · 0 instáveis** | **0 · 0** |
| Só Financeiro | não (sem a tela) | sim | 0/14/20 | — | — | — |
| Só Previsão | não (sem a tela) | sim | 0/0/20 | a Previsão (análise, capacidade máxima, rotas) dá igual ao admin | igual | igual |
| Operador (apontamento etc.) | não (sem a tela) | não | 0/0/0 | — (se tivesse a tela, seria igual ao "só Capacidade") | — | — |
| Produtos com rotas alternativas | todos os perfis | — | — | iguais ao admin em todos os perfis e ordens | iguais | iguais |

Como ler a tabela:
- **Só o perfil sem preço diverge do admin.** Na main ele ainda oscila entre as ordens. Com o D6 ele fica estável, mas diferente do admin em 6 das 12 semanas com alocação.
- **Achado:** os perfis que veem o preço sem ver os salários (Capacidade+Financeiro, Capacidade+Previsão) calculam um lucro/hora **diferente** do admin, porque o custo vem incompleto. Ainda assim, **a ordem dos produtos coincidiu com a do admin** nos dados de hoje: o custo/hora das operações é parecido, então tirar o custo desloca todos quase igualmente. É coincidência dos dados, não garantia. A prioridade no servidor (variante "todos") também elimina esse risco: 0 diferenças para todos os perfis.
- A main e o D6 diferem do admin em semanas diferentes (5 contra 6) porque a "ordem da previsão" muda de uma para o outro. Nenhuma das duas é a do admin.

### 11.4 Prioridade no servidor: protótipo

- **Branch:** `exp/capacidade-prioridade-servidor`, commit `0d00d21` (sobre `exp/desempate-motores`), worktree `.worktrees/exp-prio-servidor`. É só local e **não deve ser publicada**.
- **Rota nova `POST /api/capacidade/prioridade`:**
  - exige a permissão `capacidade`;
  - lê a previsão **salva** da semana como service_role;
  - calcula o lucro/hora com os mesmos dados e a mesma fórmula da tela do admin;
  - devolve **só** `ordem: [produto_id…]`, sem preço, custo, margem ou lucro/hora;
  - empate: `produto_id`;
  - o navegador não escolhe os produtos comparados, então não dá para pedir a ordem de dois produtos quaisquer.
- **Tela:** só para quem não vê preço, a ordem do servidor substitui a `prioridadeNeutra`. Enquanto a ordem não chega, ou se a rota falhar, a tela usa a ordem neutra de hoje. Quem vê preço: nada muda.
- **Não muda:**
  - a prioridade por lucro/hora, a regra gulosa e o motor da Escala;
  - `produtos.prioridade` (não é usada);
  - nenhum rateio proporcional foi introduzido.
- **Verificação:**
  - 3 testes novos;
  - Capacidade: 80/80 testes;
  - `tsc`: 0 erros;
  - eslint: 0 erros. O único aviso já existia na main;
  - a saída do harness neste worktree é idêntica à da `exp/desempate-motores` (mesmo SHA nas 5 ordens).
- **Não feito:** `next build`, tela no navegador, e2e. O tempo da rota foi medido só em uso local.

### 11.5 Quanto se pode deduzir da rentabilidade (inferência indireta)

Medição nas 12 semanas com alocação (12 produtos distintos, 66 pares possíveis). O teste rodou o motor com **todas** as ordens possíveis dos itens e contou quantas reproduzem exatamente a alocação do admin.

| O que o perfil sem preço recebe | O que dá para deduzir |
|---|---|
| Hoje / D6 (ordem neutra) | Nada sobre a rentabilidade: a ordem não depende do preço |
| **Só as quantidades** iguais às do admin (o servidor calcula a alocação inteira e devolve só peças, déficit e uso) | 12 dos 66 pares "A rende mais que B" (18%), cerca de 11 bits em 12 semanas. Em 3 semanas, nada (todas as 120 ordens dão o mesmo resultado) |
| **A ordem** (protótipo atual) | 55 dos 66 pares (83%) com transitividade, cerca de 84 bits. Na prática, quase o ranking inteiro de rentabilidade dos produtos da semana |

Pontos importantes:
- Nenhuma opção revela **valores** (R$, margem, lucro/hora). Só a posição relativa.
- Sem `previsao`, o perfil não consegue montar previsões de teste para "sondar" a ordem. A rota só usa a previsão salva.
- A Escala já expõe o mesmo tipo de informação pelas quantidades (risco aceito O3 da V15).

### 11.6 Opções

| Opção | Resultado do perfil sem preço | Estável? | O que revela | Esforço |
|---|---|---|---|---|
| A1. D6 critério A (aprovado como experimental) | **Diferente** do admin (situação B, como a V15 decidiu) | sim | nada | pronto |
| A2. Servidor devolve a ordem (protótipo) | **igual** ao admin | sim | ~83% do ranking | pequeno (pronto em protótipo) |
| **A3. Servidor calcula a alocação e devolve só as quantidades**; a tabela aparece por código ou nome do produto | **igual** ao admin | sim | ~18% dos pares, sem valores | médio: a rota precisa montar no servidor as mesmas entradas da tela (máquinas, indisponíveis, dias produtivos) |

### 11.7 Recomendação

**A3: o servidor calcula a alocação e devolve só as quantidades.**

- **Por quê:**
  - é a única opção que dá ao perfil "só Capacidade" **o mesmo plano do admin** e **estável**;
  - não manda preço, custo, margem, lucro/hora nem a ordem ao navegador;
  - revela pouco: cerca de 1 em cada 5 comparações, contra 4 em 5 se a ordem fosse enviada;
  - é o mesmo nível que a Escala já revela hoje.
- **Até lá:** manter o **D6 critério A** (estável) e deixar escrito na tela que, sem preço, a alocação segue "a ordem da previsão" (já está assim).
- **Decisão do Mikael:**
  1. Aceitar que o perfil sem preço veja o **mesmo plano** do admin, com a inferência de §11.5. Isso revisa o que a V15 decidiu em 03/12.
  2. Se sim, autorizar a implementação de A3 numa branch própria, com teste de tela.
- **Hoje em PROD:** 0 contas "só Capacidade". O impacto real agora é nulo; a decisão vale para quando esse perfil existir.
- **Riscos:**
  - A2/A3 acrescentam uma chamada de rede à tela. Se ela falhar, a tela volta à ordem neutra, ou seja, ao comportamento de hoje.
  - Os perfis que veem preço sem ver salário coincidem com o admin só por causa dos dados atuais (§11.3).

## 12. A3 implementada: o mesmo plano para todos os perfis, sem dado financeiro (11/12)

**Decisão do Mikael:** A3 aprovada, com o cálculo protegido no servidor. Implementação e homologação feitas **só localmente**. Nada em PROD, nada publicado, sem push. A publicação depende da aprovação final dele.

**Princípio:** as permissões decidem **o que** a pessoa vê. Elas não mudam **o resultado** do planejamento. O admin e quem tem só Capacidade recebem o mesmo plano.

### 12.1 Como ficou

- **Admin:** calcula na própria tela, como sempre. Vê lucro/hora e a tabela na ordem de prioridade.
- **Qualquer outro perfil com Capacidade:** a tela pede o resultado ao servidor (`POST /api/capacidade/alocacao`).
  - O servidor lê os mesmos dados que o admin vê e roda **a mesma função** da tela (`calcularAlocacaoDaSemana`, que chama o `calcularAlocacaoSemanal` de sempre, com prioridade por lucro/hora). **Não existe um segundo motor.**
  - Ele devolve só o operacional, por uma lista fechada de campos: previsto, alocado, déficit, gargalo, situação, uso e sobra das operações.
  - Não devolve preço, custo, margem, lucro/hora, receita, posição no ranking nem a ordem de prioridade. A tabela vem **por código do produto**.
- **As leituras do banco são as mesmas** para a tela e para o servidor (`src/lib/planejamento/leituras.ts`). Assim os dois não "divergem" com o tempo.
- **Desempate:** quando dois produtos têm exatamente o mesmo lucro/hora, vence o menor id do produto. Isso só vale no empate. **A prioridade por lucro/hora não mudou.**
- **Proteções da rota:**
  - sem login ou sem a permissão Capacidade: 403;
  - semana inválida: 400;
  - qualquer falha: mensagem genérica ("Não foi possível calcular a alocação agora."), e o log guarda só o tipo do erro;
  - toda resposta sai com `Cache-Control: private, no-store, max-age=0` e `Vary: Authorization`, ou seja, nada fica em cache compartilhado.
- **Se o servidor falhar,** a tela mostra o aviso "Não foi possível calcular a alocação agora. Tente novamente em instantes." **Ela não mostra um plano diferente.** Isso substitui o "volta à ordem neutra" previsto em §11.7.
- **Não mudou:**
  - motor da Escala, fórmulas de capacidade, critérios econômicos e regras de alocação;
  - revezamento, WIP, rotas alternativas e `produtos.prioridade`;
  - as permissões e o banco: nenhuma migration.

### 12.2 Achados de PROD (somente leitura, 11/12)

A chave de servidor (service_role) não pode chamar a função de "máquinas paradas agora". A visão de preço dos itens da previsão também falha para ela, por causa de `is_usuario_ativo`. Por isso:

- o servidor consulta as máquinas paradas **com o login da própria pessoa**;
- o servidor lê a previsão **sem o preço do item**, que não entra na alocação;
- o servidor dá erro se algum produto vier com o preço escondido. Isso impede que ele calcule uma prioridade errada sem perceber.

### 12.3 Homologação (cópias locais, 5 ordens físicas do banco)

- **Motor:** 15 semanas × cargas 1, 2, 3 e 5 = 60 casos por perfil, em 5 ordens diferentes (300 por perfil).
  - Os perfis com Capacidade (admin, Financeiro+Custo/hora, Financeiro, Previsão e só Capacidade) deram **0 casos diferentes do admin** e **0 instáveis**.
  - Rotas alternativas: 12 casos "indisponível", iguais aos do admin.
  - A tabela do perfil restrito coincidiu com a ordem de prioridade em **0** casos.
- **Admin da A3 × admin da main:** 300 casos, **0 diferenças**. A priorização foi preservada.
- **Porte para a rc2 × main:** 1.500 resultados, 0 diferenças. Mesmos resultados nas duas branches.
- **Sem acesso:** Operador, só Financeiro e só Previsão. A tela nega o acesso e a rota responde 403, conferido via HTTP de verdade. Sem login: 403.
- **Rede da rota:** só os campos operacionais e nenhum campo financeiro.
- **Tela, no navegador** (Playwright, semanas 02/11, 26/10 e 31/08, mais 30/11 com rotas alternativas):
  - nas duas telas (atual e redesenhada), os perfis restritos mostraram as **mesmas quantidades e situações** do admin em 4 de 4 semanas;
  - a tabela veio "por código do produto";
  - o perfil só Capacidade teve 0 "R$" e 0 "lucro" na tela, e 0 respostas de rede com campo financeiro;
  - as 28 chamadas à rota saíram com `no-store`;
  - o log do servidor não trouxe nenhum erro nem dado de negócio;
  - tempo da rota: mediana de 46 ms e máximo de 137 ms (uso local).
- **Acesso direto ao banco como só Capacidade:**
  - produtos, itens da previsão, apontamentos e versões do plano: **negado** (403);
  - visões de preço, funcionários, custos fixos e variáveis: **0 linhas**.
- **Verificações:**
  - `tsc`: 0 erros;
  - eslint dos arquivos alterados: 0 erros e 0 avisos;
  - golden: 74/74 iguais à base, nas duas branches;
  - `next build`: ok nas duas branches;
  - vitest:
    - main+A3: 2.313 testes ok e 14 falhas. As mesmas 14 falham na main sem a A3, em 6 arquivos fora da Capacidade;
    - rc2+A3: 2.635 testes ok e 0 falhas.
- Detalhes em `d6/a3/saida/` (só contagens).

### 12.4 Referências de teste alteradas (com justificativa)

1. **"prioridadeNeutra segue a ordem da previsão" (V15)** foi reescrito como "empate efetivo => menor id do produto".
   - **Motivo:** a A3 tirou da Capacidade a ordem neutra. O perfil restrito passa a receber o plano do admin.
   - No empate, o critério agora é o id, e não a ordem que o banco devolve.
   - A função `prioridadeNeutra` continua existindo: a rc2 ainda a usa na Previsão.
2. **Fixture do usuário em `paginaRotasAlternativas`:** `{ admin: true }` passou a `{ papel: "admin" }`.
   - **Motivo:** a forma antiga não existe no tipo real.
   - Com a A3, a tela usa o papel para decidir quem calcula localmente.
3. **Testes novos:**
   - resposta reduzida: 6 testes;
   - rota: 4 testes;
   - na rc2, os textos neutros da tela foram ajustados para "pela regra de prioridade do planejamento" e "por código do produto".

### 12.5 Risco aceito

- Comparando as quantidades com o previsto, dá para deduzir parte do ranking de rentabilidade. No cenário testado foram **12 de 66 pares (18%)** (§11.5).
- **É uma medida do cenário testado, não uma garantia.** Outras semanas podem revelar mais ou menos.
- Nenhum valor (R$, margem, lucro/hora) é revelado.

### 12.6 Branches (locais)

- `feat/capacidade-a3` (a partir de `origin/main`): commit `702cec6`.
- `feat/capacidade-a3-rc` (sobre `release/precision-ui-rc2` `7126828`): commit `12a019a`. Mesmo código. A página redesenhada foi adaptada à mão.
- Os demais pontos do D6 (Escala, Previsão) continuam só na `exp/desempate-motores`.

### 12.7 Pendências e observações

- **Na main (tela antiga), quem tem Previsão ou Financeiro mas não tem custo** ainda vê a coluna "Lucro/hora" calculada sem custo.
  - Isso já existia antes da A3 e a A3 não mexe nisso.
  - A rc2 já corrige: nela, 0 células apareceram para esses perfis.
  - Se a A3 for publicada pela main sem a rc2, vale aplicar essa correção junto.
- **Escala e Previsão:** o desempate do D6 continua experimental.
- **Não testado:** em tablet, contra o DEV ou contra PROD.
- **Publicação:** aguarda a aprovação do Mikael.
