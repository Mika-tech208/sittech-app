# Regras industriais — o que o código realmente faz

- **Base:** commit `a414a62` (branch `chore/precision-ui-fase0` = produção), lido em 01/12/2026.
- **Método:** leitura direta do código e das migrations, sem banco e sem rede. Cada regra traz o arquivo, a linha e um trecho curto.
- **Limite do método:** este documento descreve o código do repositório. O que está **aplicado** no banco de PROD e as **flags** ativas (`escala_parametros`) não foram consultados. Onde isso importa, está marcado como **[depende de PROD]**.
- **Legenda de status:**
  - **OK**: o código bate com a regra esperada;
  - **AMBÍGUO**: há mais de uma leitura possível ou depende de dado/flag;
  - **DIVERGÊNCIA**: o código faz algo diferente da regra esperada, ou há duas implementações que não concordam.

---

## 1. Produção final considerada só na última etapa — **DIVERGÊNCIA (três regras diferentes para "última etapa")**

A regra geral está implementada: só a produção boa da etapa final conta como produto acabado. Mas há **três definições** de "etapa final", e elas tratam empate e roteiro alterado de jeitos diferentes:

| Onde | Como decide a etapa final | Empate na maior `ordem` | Roteiro alterado depois do apontamento |
|---|---|---|---|
| Previsão: Apontado real. SQL `supabase/migrations/20261030100000_apontado_real_previsao.sql:34` (`max(e.ordem) as r_ultima`) + TS `src/features/previsao/apontadoReal.ts:38-54` | `etapa_ordem = max(ordem)` **e** operação gravada = operação atual da etapa | **Não conta** e reporta `ambiguoPecas` (`apontadoReal.ts:36-37`, `nNaUltimaOrdem > 1`) | Não conta e reporta como ambíguo (`apontadoReal.ts:41` `const coerente = … l.operacaoId === l.etapaOperacaoId`) |
| Indicadores / Motor econômico / Desvios / Funcionários / Validação da previsão. SQL `supabase/migrations/20260903190000_snapshot_valor_unitario_apontamento.sql:477` (`(re.ordem = maxord.max_ordem)`) → `isUltimaEtapa`, consumido em `src/features/producao-real/indicadores/calculations.ts:229` e `validacao-previsao/producaoAcabada.ts:4` | Só `etapa_id` com `ordem = max(ordem)` | **Todas as etapas empatadas contam** (o risco é contar a peça duas vezes) | Não verifica a operação |
| Motor da Escala Inteligente (grafo). `src/features/escala/fluxo/grafo.ts:121-122` | Última da cadeia ordenada por `ordemEtapa` | Usa a de **maior `etapaId`** e emite o aviso `ETAPA_FINAL_AMBIGUA` | — |
| Produto canônico. `src/features/produto-canonico/mapeamento.ts:190` (`papelDe(…) === "FINAL"`) | Papel `FINAL` do modelo canônico, não a `ordem` | n/a | n/a. **Obs.:** `producaoFinalBoa` só é usada em testes; nenhum código de produção a chama |

**Consequência:** com roteiro sem empate e sem troca de operação, os três caminhos concordam. Com empate na maior `ordem` ou roteiro editado, a Previsão, os Indicadores e a Escala podem mostrar números diferentes para o mesmo produto. **[depende de PROD]** Não foi verificado se hoje existe produto com empate na maior ordem.

Há ainda um comentário desatualizado:

- `apontadoReal.ts:1-3` diz que o Apontado real "NÃO entra em Falta, %, financeiro nem atingibilidade";
- desde a vigência de 26/10, `progressoSemana.ts:5` usa o Apontado real como **fonte única do andamento** (falta, %, R$). O código vale; o comentário engana.

## 2. Ordem real das operações (roteiro) — **AMBÍGUO para o produto único**

- **Caso comum:** a ordem é `roteiro_etapas.ordem`.
  - O motor ordena por `pool.ordemEtapa` (`src/features/escala/gerarEscala.ts:66` e `:85`, "(6) ordem do roteiro").
  - O grafo monta a cadeia na mesma ordem (`fluxo/grafo.ts:61`, `sort((a, b) => a.ordemEtapa - b.ordemEtapa …)`).
- **Produto único:** a `ordem` **não** representa o fluxo real.
  - `src/features/produto-canonico/etapasPorRota.ts:1`: "A ordem do roteiro (M8 = ordem 0) mistura as rotas".
  - O fluxo real vem do modelo canônico (rotas + papéis ROTA/COMUM/FINAL + ligações). Ver `produto-canonico/adaptadorMotor.ts:45-56`, que valida "as rotas não convergem na mesma etapa" e "o trecho comum não termina na etapa FINAL", e `fluxo/grafo.ts:6`, onde `ligacoes` declara que a última etapa de um produto alimenta a primeira de outro.
- **Ambiguidade:** todos os cálculos que usam `ordem` (Indicadores `is_ultima_etapa`, capacidade linear, Apontado real da Previsão) tratam o produto único como cadeia linear.
  - Para os indicadores consultivos, isso é neutralizado pela regra INDISPONÍVEL (item 6).
  - Para o **Apontado real e o `is_ultima_etapa`**, não é. Eles continuam usando `max(ordem)`, o que só está certo se a etapa FINAL do canônico tiver a maior `ordem` do roteiro. **[depende de PROD]**

## 3. Produção realizada descontando refugo — **OK**

Peças boas = produzido − refugo em todos os caminhos encontrados:

- **SQL Apontado real:** `20261030100000_apontado_real_previsao.sql:29`, `sum(ap.quantidade_produzida - coalesce(ap.quantidade_refugo, 0))`, só com `status = 'produzindo'` (`:31`);
- **Indicadores:** `producao-real/indicadores/calculations.ts:112-113`, `return ap.quantidadeProduzida - ap.quantidadeRefugo;`;
- **Escala:** `src/features/escala/producaoReal.ts:34` (`boas: number; // quantidade_produzida − refugo`), lido em `src/lib/escala/fluxo/supabaseFluxo.ts:17`, e `src/features/escala/wipSaldo.ts:45`;
- **Relatório PDF da Escala:** `src/features/escala-relatorio/conteudo.ts:204` (`a.produzido - a.refugo`);
- **TV de metas:** `supabase/migrations/20261121110000_tv_metas_producao.sql:73`.

Nuances:

- **Performance** usa a quantidade **produzida**, não a boa (`indicadores/calculations.ts:130`; comentário em `producao-real/calculations.ts:7`, "Performance = quantidade PRODUZIDA (não a boa)"). Isso é intencional, porque o refugo pesa na Qualidade (`:116-120`).
- **Refugo maior que produzido:** não encontrei clamp em TS (`calcularQuantidadeBoaApontamento` pode dar negativo). A escala usa `Math.max(0, l.refugo)` só sobre o refugo (`fluxo/estado.ts:142`). Validação de entrada no banco não foi verificada.

## 4. Previsão × produção real por produto/semana — **OK, com dois pontos ambíguos**

- **Data de corte da metodologia:** `src/features/previsao/vigencia.ts:9`, `APONTADO_REAL_PROGRESSO_DESDE = "2026-10-26"`.
  - `metodologiaDaSemana` (`:13-15`) devolve `"apontado_real"` para semanas a partir dessa data e `"legado"` antes.
  - A data é fixa e não depende de "hoje". O Histórico escolhe a metodologia **linha a linha** (`progressoSemana.ts:189`).
  - O legado usa o Realizado manual (`previsao_itens` tipo `realizado`, em `progressoLegado.ts`) e nunca é recalculado.
- **Apontado real** (semana ≥ 26/10): peças boas da última etapa válida (item 1).
  - O Realizado manual **não** entra (`progressoSemana.ts:5-6`).
  - Mesmo produto em vários itens: o apontado é distribuído em sequência, cada item até o seu previsto e o excesso no último (`progressoSemana.ts:51-62`, `const parte = ultimoDoProduto.get(...) === it.id ? resto : Math.min(resto, …)`).
- **Preço congelado:** os valores em R$ usam `it.valorUnitario` do item da Previsão (`progressoSemana.ts:88-90`, `valorRealizado: ap * it.valorUnitario`; comentário em `:12`). Não usa o preço atual do cadastro.
- **Falta, % e excedente:**
  - `falta = max(previstoOperacional − apontado, 0)` (`:80`);
  - `% = ap / original × 100` sem teto (`:87`);
  - % geral = Σ apontado ÷ Σ **previsto operacional** (`:140`).
- **Ambiguidade 1:** o comentário do cabeçalho (`progressoSemana.ts:10`) ainda diz "% geral continua Σ apontado / Σ previsto". O código usa o previsto **operacional**, que só difere quando há produto encerrado.
- **Ambiguidade 2:** a SQL do Apontado real agrupa por `ap.data` entre `p_semana_inicio` e `+6` (`:31`). A semana é civil (seg–dom) e o apontamento conta pela **data do período**, não pela hora do lançamento.

## 5. Atingibilidade — **OK, com ambiguidade sobre a base "já produzido"**

`src/features/escala/atingibilidade.ts`, função `analisarAtingibilidade` (`:113`):

- **Estados** (`:240-247`):
  - `impossivel`: `sem_maquina`, `capacidade_maquinas` ou `recurso_compartilhado_saturado`. Exige prova;
  - `em_risco`: `semana_sem_equipe`, `maquina_livre_nao_priorizada`, `recurso_compartilhado` ou `revezamento_obrigatorio`;
  - `atingivel_no_limite`: folga menor que a margem;
  - `atingivel`.
- **Margem** padrão 10% (`:114`, `opcoes.margem ?? 0.1`). Em uso ela vem de `escala_parametros.atingibilidadeMargem` (`src/lib/escala/simularCobertura.ts:152`).
- **Fonte:** é calculada sobre a saída do motor da Escala via `/api/escala/simular-cobertura`, e não pela fórmula da Capacidade.
- **Produto único:** a rota devolve INDISPONÍVEL para a semana inteira (`src/app/api/escala/simular-cobertura/route.ts:48`, `if (estado.produtoUnico) return … indisponivel: true`).
- **Ambiguidade:** a necessidade inicial é "previsto menos o que o passado congelado já produziu" (`:121-126`). Esse "já produzido" é a soma das **peças planejadas** (`a.pecas`) das alocações congeladas, não do apontamento real. O mesmo vale no motor (`gerarEscala.ts:109-120`).
  - Só com a Escala Inteligente o hook `remPorPool` (`gerarEscala.ts:124`) substitui isso pela demanda restante real. **[depende de PROD: flag `producao_real_modo`]**
  - Pelos registros do projeto (não pelo código), PROD está em modo manual: escala automática desligada.

## 6. Produtos com rotas alternativas (produto único/canônico, INDISPONÍVEL) — **OK**

- **Regra única:** `src/features/produto-canonico/indicadores.ts:13`, `MENSAGEM_INDICADOR_INDISPONIVEL = "INDICADOR TEMPORARIAMENTE INDISPONÍVEL PARA PRODUTO COM ROTAS ALTERNATIVAS."`. `indicadorOuIndisponivel` (`:56-62`) nem roda o cálculo linear.
- **Abrangência:** em agregados, basta **um** produto com rotas alternativas para o agregado inteiro ficar indisponível (`:47-54`).
  - Na Previsão, o "Possível" de **todos** os itens da semana vira indisponível quando a semana contém o produto único (`PrevisaoSemanalPage.tsx:211`, `semanaComRotasAlt ? new Set(idsProdutosDosItens) : …`).
  - O mesmo acontece em Cobertura (`CoberturaEquipe.tsx:286`), PDF (`previsao/pdf.ts:41`), Validação da previsão (`validacao-previsao/index.ts:48`), Econômico (`indicadores/economico.ts:272`) e Simulação de cobertura (item 5).
- **Desligado sem modelo:** sem modelo canônico vigente (`produto_unico_cutover` null), tudo volta a ser linear e byte-idêntico (`indicadores.ts:9-10`, `tipos.ts:2`). **[depende de PROD]**
- **Rota sem máquina:** a rota não produz e só consome o WIP adiante. É aviso `ROTA_INDISPONIVEL` (`fluxo/produtoUnico.ts:188`).
- **Ponto de atenção:** a regra é "prefere ausência de indicador a indicador errado". Isso vale para indicadores **consultivos**. O Apontado real/andamento da Previsão **não** fica indisponível (ver itens 1 e 2).

## 7. Etapas compartilhadas entre rotas — **OK no cálculo canônico; linear fora dele**

- **Capacidade do produto único** (`src/features/produto-canonico/capacidadeRotas.ts:1-4`, `:46-49`):
  - rota = mínimo das suas etapas exclusivas;
  - entrada do trecho comum = **soma** das rotas (`entradaComum = porRota.reduce((s, r) => s + r.maxPecas, 0)`);
  - produto = `Math.min(entradaComum, trecho.maxPecas)`.
  - Usada em `ItensPrevistos.tsx` e `desdobrarPrevisao.ts`.
- **Escala:** pools equivalentes de produtos legados (mesma operação, máquinas e metas compatíveis) são **fundidos** em um nó lógico (`fluxo/grafo.ts:4-5`). Quando a fusão não é possível, ficam em cadeias independentes com diagnóstico (`:7`). As etapas comuns precisam ser o sufixo das duas cadeias (`:89`).
- **Seleção de máquinas:** as etapas aparecem sob "DOWNSTREAM — comum às duas rotas" (`etapasPorRota.ts:7`).
- **Linha compartilhada na escala:** a quantidade abate a demanda do **seu** produto (`gerarEscala.ts:117`, `expandirPorProduto`). Boas e refugo de apontamento compartilhado são repartidos pela distribuição **planejada** (`fluxo/planoCorte.ts:95-119`, "Total preservado").

## 8. Produtos encerrados na semana — **OK**

`src/features/previsao/encerramento.ts:1-12`:

- **No banco:** o item encerrado fica com `quantidade = 0` e `adicional = 0`, e é isso que o motor lê. Não programa, não ocupa máquina nem pessoa e não gera WIP (`:3-4`). A meta original fica em `previsao_encerramentos`.
- **Na tela:**
  - previsto operacional = `min(original, apontado)` (`:54`);
  - falta = 0;
  - cancelado = `max(original − apontado, 0)`, que **não** é falta (`progressoSemana.ts:93`);
  - possível = 0 (`:77`);
  - % do item = `null`, com selo ENCERRADO (`:87`).
- **Nuance:** `excedente = max(ap − original, 0)` é calculado também para o item encerrado (`:86`). Só aparece se a produção passou da meta original, o que é coerente com "nunca há excedente **por causa** do encerramento".

## 9. Produção excedente não compensa falta de outro produto — **OK**

- `progressoSemana.ts:10-11`: "excesso de um produto NÃO compensa a falta de outro".
- Implementação:
  - falta por item com `Math.max(…, 0)` (`:80`);
  - falta total = soma das faltas por produto (`:139`, `totalFalta: … reduce((s, p) => s + (p.falta ?? 0), 0)`);
  - excedente reportado à parte (`:142-143`).
- **Exceção esperada:** o **% geral** é Σ apontado ÷ Σ previsto operacional (`:140`). O excedente de um produto **eleva** o % geral e pode compensar visualmente outro produto no percentual. Isso está documentado no comentário (`:10`, "pode passar de 100%").
- No motor da Escala, o excesso final é penalizado (`fluxo/avaliar.ts:95`, `excessoFinal += lo.bloqueadoPelaMeta`).

## 10. Capacidade limitada por recursos — **DIVERGÊNCIA entre funções**

- **`calcularCapacidadeMaximaSemana`** (`src/features/capacidade/calculations.ts:243-295`): é o "Possível" da Previsão.
  - Cada máquina tem fator = horas disponíveis ÷ horas necessárias somando **todos** os itens que a usam (`:265-277`).
  - Cada item é reduzido pelo menor fator entre as máquinas selecionadas nas suas etapas (`:288-290`).
  - Considera só **horas de máquina**. Pessoas/equipe não entram aqui; entram em Cobertura e Atingibilidade.
- **Divergência:** uma etapa **sem máquina selecionada** tem tratamentos diferentes:
  - `calcularCapacidadeMaximaSemana` ignora a etapa (`:288`, `if (idsSelecionadas.length === 0) return;`), então o item continua com possível = previsto;
  - `calcularCapacidadeMaximaProduto` (`:352-354`) dá capacidade 0 (`maquinasEscolhidas.length * horas` = 0);
  - a Atingibilidade marca `impossivel / sem_maquina` (`atingibilidade.ts:240`).
  - Resultado: a mesma etapa pode aparecer como "Possível = Previsto" e como "Impossível" ao mesmo tempo.
- **Etapa sem meta** (`tempoPorPeca <= 0`) é ignorada e não limita (`:351`).
- **Máquina indisponível:** ver item 12. A Capacidade remove a máquina da **semana inteira**.

## 11. Congelamento de períodos da escala — **OK (oficial) / AMBÍGUO (horizonte "comprometido")**

- **Motor oficial:** um período fica congelado quando **já começou**.
  - `src/features/escala/tempo.ts:87-89`, `primeiroSlotFuturo` = primeiro slot com `inicioMs > agora`;
  - `src/lib/escala/montarEntrada.ts:64` define `aPartirDe` (ou o corte explícito);
  - `:206`: `congeladas = alocacoes … < aPartirDe`.
  - Alocações congeladas nunca são reescritas e abatem a demanda (`gerarEscala.ts:109-120`).
  - Trocas manuais futuras são preservadas como entrada (`montarEntrada.ts:210`).
- **Horizonte "comprometido"** (o próximo período também fica travado): `src/features/escala/horizonte.ts:1-17`. O cabeçalho diz "usado SÓ pelo modo sombra. O motor oficial não muda".
  - Ambiguidade: se a regra esperada é "o próximo período não muda", **o motor oficial não aplica isso**. Só a sombra e o replanejamento restrito aplicam (`replanejarComHorizonte`, `:160-179`). **[depende de PROD: flags]**
- **Modo manual:** com `producao_real_modo`, `replanejamento_modo` e `escala_fechamento_fisico_modo` desligados, o motor não publica para o chão (`src/lib/escala/modoManual.ts:1-12`).

## 12. Bloqueios e disponibilidade de máquinas (bloqueio manual × parada da Produção Real) — **OK na Escala; DIVERGÊNCIA de granularidade na Capacidade**

- **Banco:** `supabase/migrations/20261105110000_escala_parada_maquina_indisponibilidade.sql:7-10`. Uma máquina fica indisponível enquanto houver **qualquer** causa ativa em `escala_recurso_indisponivel`:
  - `origem_tipo='manual'`: botão "Tornar indisponível", no máximo uma aberta por máquina, liberada manualmente;
  - `origem_tipo='ocorrencia_maquina'`: espelho da Parada, mantido por trigger (`:163`, `create trigger trg_escala_ocorrencia_maquina`). Encerrar a Parada encerra a causa.
  - A reconciliação é idempotente (`:14`).
- **Escala, por período:** `src/features/escala/disponibilidade.ts:13-20`.
  - A causa afeta o período quando `desdeMs < fim && (liberadaEm === null || liberadaEm > início)`, ou seja, interseção semiaberta.
  - Também ficam indisponíveis a máquina inativa e a máquina marcada como indisponível na Previsão (semana inteira).
  - Uma causa que começa no meio de um período em execução não reescreve a alocação (`:22-23`).
- **Capacidade/Previsão, por semana:** `src/features/capacidade/indisponibilidadeEfetiva.ts:7-9`. A máquina com causa aberta sai da conta da **semana corrente inteira** e das futuras, mesmo que volte amanhã. Semanas encerradas não mudam.
  - **Divergência:** a Escala trata por período e a Capacidade por semana. Uma parada de 2 horas zera a máquina na Capacidade da semana, enquanto na Escala ela só perde os períodos afetados. Isso está documentado como convenção, mas a granularidade é diferente.

## 13. Registro de ocorrências — **OK**

- **Abertura:** `abrir_ocorrencia_maquina` em `supabase/migrations/20260902150000_ocorrencias_maquina_rpcs.sql:29`.
  - O período de abertura é resolvido pelo horário (`:114`, `resolver_periodo_por_horario`).
  - O tipo vem de `motivos_parada.categoria` (`:10-13`).
  - Há **uma ocorrência aberta por máquina** (`:148`, "Já existe uma ocorrência aberta para a máquina…").
  - Grava `aberta_em` e `criado_por` (`:136-141`).
- **Encerramento:** `encerrar_ocorrencia_maquina` (`:16-24`) fecha a ocorrência e gera os vínculos com os apontamentos (item 14).
- **Efeitos:** a abertura bloqueia a máquina na Escala via trigger (item 12) e dispara push (`src/app/api/push/notify-ocorrencia/route.ts`).
- **UI:** `AbrirOcorrenciaModal.tsx:74` e `EncerrarOcorrenciaModal.tsx:44`, ambos MISTOS fortes.

## 14. Parada que atravessa vários períodos (como a duração é distribuída) — **OK na regra; DIVERGÊNCIA/risco após "vários lançamentos por período"**

- **Regra:**
  - Ao encerrar, a ocorrência gera **um vínculo `apontamento_paradas` por apontamento** da mesma máquina cuja janela de período intersecta `[aberta_em, encerrada_em]` (`20260902150000_ocorrencias_maquina_rpcs.sql:217-229`).
  - Os minutos de cada vínculo são a **interseção** daquela janela, calculada pelo trigger `calcular_intersecao_parada_ocorrencia`: `round(interseção/60)`, com mínimo de 1 minuto quando a interseção real é positiva (`20260903120000_fix_intersecao_parada_minimo_1_minuto.sql:69-85`).
  - Ou seja, a duração é **fatiada por período**, cada fatia no apontamento daquele período.
- **Lacuna documentada:** um período atravessado **sem apontamento lançado não recebe parada nenhuma** (`…ocorrencias_maquina_rpcs.sql:20-24`). Esses minutos somem dos indicadores de parada.
  - Apontamentos lançados depois herdam as ocorrências **já encerradas** via `vincular_ocorrencias_encerradas_ao_apontamento` (`20261119110000_apontamento_multiplas_linhas_por_periodo.sql:126`).
  - Uma ocorrência ainda aberta não gera minutos até ser encerrada.
- **Risco de contagem dupla (não verificado em dados):**
  - Desde `20261119110000_apontamento_multiplas_linhas_por_periodo.sql:3,9`, uma máquina pode ter **várias linhas** no mesmo período (por produto/operador).
  - O laço de encerramento insere a parada **em cada** apontamento que intersecta, e cada um recebe os minutos **inteiros** da interseção.
  - Com duas linhas na mesma máquina/período, os minutos de parada daquele período entram duas vezes nas somas.
  - O cabeçalho de `src/features/producao-real/paradas/calculations.ts:7-10` afirma que "somar esta lista nunca duplica minutos/custo". Isso valia quando havia um apontamento por máquina/período e **não vale mais** depois de 19/11.
  - **[depende de PROD]** Verificar se existem ocorrências encerradas em máquina/período com mais de uma linha `produzindo`.
- **Paradas manuais** (`ParadasManuaisEditor.tsx`, payload de `registrar_apontamento_producao_core`) são minutos digitados por apontamento. Não há distribuição: o lançador atribui a cada período.

---

## Resumo das divergências e ambiguidades

1. **Última etapa:** três regras diferentes (Previsão, Indicadores, grafo da Escala) para empate na maior `ordem` e roteiro alterado. O canônico (`papel FINAL`) não é usado em produção.
2. **Produto único:** Apontado real e `is_ultima_etapa` usam `max(ordem)`, mas a `ordem` do produto único mistura as rotas. Só está correto se a FINAL tiver a maior ordem. **[PROD]**
3. **Atingibilidade e motor:** o "já produzido" é **planejado** (alocações congeladas), não o real, exceto com a Escala Inteligente ligada.
4. **Capacidade:** etapa sem máquina é ignorada no "Possível", mas é "impossível" na Atingibilidade.
5. **Indisponibilidade:** a Capacidade trata por semana inteira; a Escala por período.
6. **Congelamento:** o motor oficial congela só o período já iniciado. O "próximo período comprometido" existe só na sombra/restrito.
7. **Paradas:** período sem apontamento perde os minutos; com vários lançamentos por máquina/período os minutos podem ser **duplicados**, e o comentário que garante o contrário está desatualizado.
8. **Comentários desatualizados:** `apontadoReal.ts:1-3` ("não entra em falta/%") e `progressoSemana.ts:10` ("% = Σ apontado / Σ previsto").
9. **% geral:** o excedente de um produto eleva o % geral (a falta não é compensada, mas o percentual é).
