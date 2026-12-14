# Fase 10: decisões D4 (receita por peça) e D5 (100% não é sobrecarga)

Base: análise da Fase 9, `fase9/FRENTE-F-CALCULOS.md` (F1 e F3).
- **Rodada 1:** 11/12/2026, implementação.
- **Rodada 2:** 11/12/2026, depois das respostas do Mikael. Mudou duas coisas:
  - D4: a análise econômica por contexto foi refeita e há uma correção da rodada 1 (§D4.3);
  - D5: aprovada, com teste visual e porte para a rc3.
- **Rodada 3:** 11/12/2026. D4 aprovada e margem só por produto (opção A), com os portes para a rc3 e o teste visual (§Rodada 3).

**Nada foi feito em PROD, DEV ou Preview.** Não houve push, PR nem migration. Todas as branches são locais.

| Decisão | Branch local | Base | Commit | Worktree |
|---|---|---|---|---|
| D4 | `feat/receita-por-peca-ponderada` | `origin/main` f10e322 | `ae4a0dd` + `16187de` (nota quebra linha) | `.worktrees/f10-d4` |
| D4 (rc3) | `feat/receita-por-peca-ponderada-rc` | `release/precision-ui-rc2` 7126828 | `bade98e` + `52416a1` | `.worktrees/f10-d4-rc` |
| Opção A (main) | `fix/margem-por-produto` | `origin/main` f10e322 | `9fbfdd4` | `.worktrees/f10-margem` |
| Opção A (rc3) | `fix/margem-por-produto-rc` | `release/precision-ui-rc2` 7126828 | `6aeaaeb` | `.worktrees/f10-margem-rc` |
| D5 (main) | `fix/capacidade-limite-100` | `origin/main` f10e322 | `02d7699` | `.worktrees/f10-d5` |
| D5 (rc3) | `fix/capacidade-limite-100-rc` | `release/precision-ui-rc2` 7126828 | `8708942` | `.worktrees/f10-d5-rc` |

**Estado das decisões:**
- **D4:** aprovada na rodada 3, metodologia e resultados. Entra na rc3. A publicação depende da aprovação da versão consolidada.
- **§D4.4:** decidida, opção A, margem só por produto (§Rodada 3).
- **D5:** aprovada.

---

## D4. Receita por peça: média ponderada dos preços congelados

### D4.1 Regra (aprovada) e implementação
- **Antes:** a tela mostrava o preço do **primeiro** apontamento que o banco devolvia (`economico.ts:183`). A consulta não tem ordem fixa, então o valor podia vir de qualquer etapa e mudava entre carregamentos.
- **Agora:** função `calcularReceitaPorPecaEstimada`.
  - Considera as linhas `produzindo` da **última etapa** com peças boas > 0 (boas = produzida − refugo).
  - **Receita estimada por peça r = Σ(boasᵢ × preço congeladoᵢ) ÷ Σ(boasᵢ)**, contando só as linhas que têm preço congelado.
  - **Um só preço no período:** devolve o próprio preço, igual ao de antes e sem resíduo de ponto flutuante.
  - **Peças acabadas sem preço:** saem da média. A tela mostra "preço em x% das peças acabadas". Se nenhuma tiver preço, a receita fica "indisponível" (null), nunca preço de etapa intermediária.
  - **Sem peça boa acabada:** a receita do período continua 0. A receita/peça exibida é o **último preço congelado** (maior data, depois maior período `m1<m2<m3<t1<t2<t3`, depois maior id), com o aviso "último preço congelado (sem peça acabada)".
- **Históricos:** nada é recalculado com o preço atual, nenhum registro é alterado e nenhuma consulta, RPC ou motor mudou.
- **Nomenclatura:** "Receita estimada/peça" e "Receita estimada pelos preços congelados… **não é faturamento**". O texto do assistente, que dizia "preço atual", foi corrigido.

### D4.2 Demonstração matemática, caso a caso
Notação: i = linha da última etapa com preço; bᵢ = peças boas; pᵢ = preço congelado; B = Σbᵢ; R = Σbᵢpᵢ; r = R/B; C = custo operacional de todas as etapas do contexto; H = horas.

| Caso | Conta | Resultado | Prova |
|---|---|---|---|
| Cada produto individualmente | receita total = B·r = B·R/B = **R** (cobertura 100%) | soma exata dos preços congelados | teste "produto simples"; cópia: 3 produtos mudam, 13 de 16 iguais bit a bit |
| Preços diferentes no mesmo período | 75 boas a 10 e 50 a 12: r = (750+600)/125 = **10,8**; R = 1.350. Antes: 10 ou 12 conforme a ordem (receita 1.250 ou 1.500, −7,4% / +11,1%) | min pᵢ ≤ r ≤ max pᵢ (média com pesos positivos) | 24 permutações, mesmo r |
| Grupos com preços diferentes | idem: a soma é comutativa, então nenhuma ordem de linhas muda r | invariante à ordem | cópia: 0 de 2.235 contextos mudam com a ordem no novo; 40 mudavam no antigo |
| Refugo | 10 boas (100−90) a 10 e 30 boas a 20: r = (100+600)/40 = **17,5**. Linha 50−50 tem peso 0 | refugo nunca gera receita | teste "refugo" |
| Quantidades zeradas | linha 0−0 tem peso 0; sem divisão por zero | ignorada | teste "quantidades zeradas" |
| Preços históricos diferentes | linhas de set (5) e out (6), 100 boas cada: r = **5,5**; nenhum preço atual entra | snapshot por linha; registros intactos | teste "registros históricos" |
| Snapshot incompleto | 25 sem preço e 75 a 12: r = **12**, cobertura **75%**. Receita exibida = 100 × 12 (estimativa sobre 100% das peças, com a cobertura escrita) | nunca usa etapa intermediária | testes "snapshot ausente" (parcial e total). Na cópia: 0 linhas sem preço |
| Período sem produção acabada | B = 0: receita = 0 (fato); r = último preço congelado; margem/peça = null (não há custo por peça acabada) | sem oscilação | teste "sem produção acabada" (6 ordens → 13) |
| Rotas alternativas (Conector) | "última etapa" = `is_ultima_etapa` da RPC (etapa FINAL). 40 boas a 7 pela M8 e 60 a 7,5 pela Etiquetadora: r = (280+450)/100 = **7,3**; Rosquear e Parafusar não entram | as duas rotas contam, as etapas comuns não | teste "rotas alternativas" |
| Funcionários | contexto = produto + operação + máquina + funcionário (§D4.3). Só existe margem se o contexto for da última etapa; aí r é o da fórmula, com as linhas do funcionário | a margem dos intermediários continua "não aplicável" | cópia: 14 contextos mudam (abaixo) |
| Máquinas | **não existe** indicador de margem por máquina no app. Máquina só aparece dentro do contexto produto + operação + máquina de Desvios/Funcionários | — | leitura do código |
| Operações | **não existe** margem por operação. Idem | — | leitura do código |
| Desvios | "margem deteriorou" compara a margem do mesmo contexto (produto + operação + máquina) entre a janela atual e a de referência, ambas com a fórmula nova | trend no mesmo contexto | cópia: idêntico (§D4.5) |

Fórmulas derivadas, todas iguais às de antes e só com o novo r:
- margem/peça = r − C/B;
- margem % = (r − C/B)/r;
- margem total = B·r − C;
- margem/hora = (B·r − C)/H.

### D4.3 Correção da rodada 1 (importante)
A rodada 1 informou que a margem de "13 de 14 funcionários" e de máquinas mudava muito (até 10.027 pontos). **Esse número estava errado.**
- **De onde veio:** eu agrupei os apontamentos só por funcionário e só por máquina, misturando produtos. **Nenhuma tela do app faz isso.**
- **O que as telas fazem:**
  - **Funcionários:** `agruparPorContextoEFuncionario` agrupa por produto + operação + máquina + funcionário. O contexto nunca mistura produtos.
  - **Desvios:** `agruparPorContextoMaquina` agrupa por produto + operação + máquina.
  - **Assistente:** só calcula margem quando filtrado por um produto.
  - **Economia por produto:** por produto.
- **Consequência:** no app, a D4 só muda os números dos produtos que tiveram mais de um preço congelado no período. Na cópia são 2 produtos com peças acabadas (`8f3ff1` e `321a32`), mais `63d79c`, que não tem peça acabada.

### D4.4 Significado econômico por contexto (pedido novo). Verificado e **com decisão pendente**
Levantamento no código da main (o mesmo na D4):

| Tela | Contexto | O que a "margem" calcula hoje (antes e depois da D4) | Problema |
|---|---|---|---|
| Economia por produto | produto | receita das peças acabadas − custo de **todas** as etapas do produto | nenhum: é a margem de processamento do produto |
| Assistente | produto | idem | nenhum |
| Funcionários (detalhe) | produto + operação + máquina + funcionário | **etapa intermediária:** "não aplicável" (nenhuma receita atribuída). **Última etapa:** receita **integral** da peça acabada − custo **só da etapa final** daquele funcionário naquela máquina | atribui a receita inteira da peça a quem fez a última etapa e ignora o custo das etapas anteriores |
| Desvios "margem deteriorou" | produto + operação + máquina | igual: só contextos da última etapa têm margem; receita integral − custo só da etapa final | o nível da margem não tem significado econômico. A tendência (mesmo contexto nas duas janelas) é comparável |

Resposta direta à pergunta do Mikael:
- **Intermediários:** a margem do funcionário **não** usa peças de etapas intermediárias valoradas a preço de peça acabada. Para elas aparece "não aplicável" (462 de 782 contextos em 90 dias, na cópia).
- **Última etapa:** quem faz a última etapa recebe a receita **integral** da peça contra o custo só da sua etapa. Na cópia (90 dias, 320 contextos de última etapa), a margem desse contexto fica acima da margem do produto inteiro:

| Produto | Contextos | Margem do contexto − margem do produto (mediana) | Faixa |
|---|---|---|---|
| `321a32` | 11 | +76,2 pontos | +53,2 a +96,1 |
| `c9ccbc` | 6 | +55,9 | +54,2 a +57,1 |
| `21859e` | 14 | +48,0 | +46,0 a +48,6 |
| `288118` | 14 | +45,0 | +40,2 a +46,1 |
| `1bd849` | 9 | +43,4 | +36,7 a +48,0 |
| `a23626` | 11 | +34,9 | +27,4 a +44,8 |
| `8f3ff1` | 20 | +15,3 | −3,4 a +51,3 |
| `6d6e99` | 49 | +8,9 | −39,0 a +21,3 |
| `7a55a7`, `20096c`, `d65175` | 43, 55, 11 | ≈ 0 (−0,4 a −0,3) | produto de etapa única ou quase: contexto ≈ produto |
| `2a2998` | 77 | −24,9 | −493,6 a +34,8 (custo da etapa por peça muito variável) |

- **Leitura:** em produtos de várias etapas, a "margem" mostrada para o operador da última etapa fica 35 a 76 pontos acima da margem real do produto.
- **Escopo da D4:** isso não foi causado pela D4 e não muda com ela, porque a D4 só troca o preço.
- **Por que não corrigi:** a correção exige decisão de negócio.

**Opções, para o Mikael decidir (nenhuma implementada):**

| Opção | O que muda | Prós | Contras |
|---|---|---|---|
| **A. Margem só por produto** (recomendada) | Funcionários: a linha passa a dizer "Margem: só existe por produto (todas as etapas). Ver Economia por produto". Desvios: "margem deteriorou" passa a comparar a margem do **produto** (todas as etapas), não a do contexto de etapa | coerente com a regra "receita só na peça acabada"; nada atribuído a pessoa; alinhado com "postos primeiro, pessoa depois" | deixa de mostrar um número por contexto (remove informação, por isso precisa de aprovação). Desvios gera menos alertas de margem (1 por produto) |
| B. Rateio da receita por etapa | receita da peça dividida entre as etapas na proporção do custo de referência congelado de cada uma (`custo_unitario_referencia_periodo_vigente`) ou do tempo padrão; "margem da etapa" = receita rateada − custo da etapa | dá um número para cada etapa e pessoa | é uma convenção nova (qual base de rateio?). Continua sendo estimativa e pode ser lida como "lucro gerado pela pessoa" |
| C. Manter e renomear | "Margem da etapa final (receita integral da peça × custo só desta etapa)", com aviso | mínimo esforço | o número continua sem significado econômico; a comparação entre contextos engana |
| D. Retirar a margem de Funcionários e manter Desvios por contexto | só a linha do detalhe do funcionário sai | menor mudança | Desvios continua com o nível inflado |

**Recomendação:** A. A regra da produção acabada pela última etapa fica preservada nos quatro casos.

### D4.5 Antes × depois na cópia anonimizada (funções reais das duas branches)
- **Base:** cópia de `sittech_e2e_integ_modelo` (dados até 01/12), com 6.587 linhas e 4.291 `produzindo`.
- **Como foi rodado:** o mesmo script nas duas branches (main = antigo; D4 = novo), sobre os agrupamentos **reais** das telas. O antigo foi rodado em duas ordens de linhas (a devolvida pela consulta e a invertida) para mostrar a oscilação.
- **Apresentação:** só % e hash. Nenhum R$.

**Economia por produto (90 dias; em 30 e 60 dias são os mesmos 3 produtos):**

| Produto | Preços | Receita total nova × antiga (ordem devolvida / invertida) | Margem % nova − antiga (pontos) | Margem/hora nova × antiga |
|---|---|---|---|---|
| `8f3ff1` | 3, todos na última etapa | +11,67% / +11,67% (30 dias: +17,02%) | +7,34 (30 dias: +8,71) | +39,2% |
| `321a32` | 3, 2 na última etapa | +25,28% / −6,15% | +21,96 / −5,34 | troca de sinal na ordem devolvida (−287,6%) / −33,2% |
| `63d79c` | 2, sem peça acabada | 0 = 0 | indisponível nos dois | receita/peça exibida: último preço (antes oscilava 31%) |
| outros 13 | 1 | idênticos | idênticos | idênticos (diferença ≤ 1 ulp, da ordem da soma de custo, que já existia) |

**Funcionários: os 14 contextos que mudam** (90 dias; em 30 dias são 12; todos de última etapa; hashes md5 do contexto e do funcionário):

| Contexto | Produto | Funcionário | Margem % antiga (ordem devolvida / invertida) | Margem % nova | r novo × r antigo |
|---|---|---|---|---|---|
| `ba6023` | `8f3ff1` | `512252` | 27,18 / 26,18 | 30,43 | +4,7% / +6,1% |
| `cb4810` | `8f3ff1` | `44eedf` | 41,89 / 57,58 | 49,01 | +14,0% / −16,8% |
| `3e2f8d` | `8f3ff1` | `5eb583` | 54,97 / 67,13 | 61,75 | +17,7% / −14,1% |
| `d47824` | `8f3ff1` | `ef5e7a` | 46,51 / 60,95 | 51,13 | +9,4% / −20,1% |
| `c23b80` | `8f3ff1` | `127897` | 49,45 / 63,10 | 53,75 | +9,3% / −20,2% |
| `d7e126` | `8f3ff1` | `bb15ef` | 37,21 / 37,21 | 42,61 | +9,4% / +9,4% |
| `4c5d1b` | `8f3ff1` | `092410` | 83,33 / 87,83 | 84,01 | +4,3% / −23,9% |
| `987517` | `8f3ff1` | `a1e99d` | 36,39 / 53,56 | 42,87 | +11,4% / −18,7% |
| `4586fd` | `8f3ff1` | `c36ddd` | 32,38 / 50,64 | 40,03 | +12,8% / −17,7% |
| `6ee5b8` | `8f3ff1` | `99fe8d` | 58,27 / 57,70 | 61,12 | +7,3% / +8,8% |
| `e5c306` | `8f3ff1` | `94c5e2` | 48,77 / 62,60 | 58,37 | +23,1% / −10,2% |
| `9158c8` | `8f3ff1` | `e189ad` | 52,06 / 65,00 | 63,47 | +31,3% / −4,2% |
| `4d3809` | `321a32` | `e189ad` | 81,64 / 86,24 | 82,40 | +4,4% / −21,8% |
| `3f4b75` | `321a32` | `c36ddd` | 85,98 / 89,50 | 87,83 | +15,2% / −13,7% |

- **Antes:** 12 dos 14 contextos davam números diferentes só por mudar a ordem das linhas (até 18 pontos).
- **Agora:** o número fica fixo e sempre entre os dois valores antigos ou perto deles.
- **Os outros 306 contextos de última etapa** e os 462 intermediários ("não aplicável") não mudam.
- **Atenção:** esses números continuam com o problema de significado descrito em §D4.4.

**Desvios "margem deteriorou":**
- **Como foi rodado:** a fila completa (`gerarFilaDesvios`) para cada dia de 01/10 a 01/12, nas janelas operacional e estrutural.
- **Ordem devolvida pela consulta:** 249 desvios no antigo e 249 no novo, **iguais em chave e valores**.
- **Ordem invertida:** o antigo gerou 250 (1 desvio a mais em 26/11, só por causa da ordem). O novo gerou os mesmos 249.
- **Efeito:** a D4 não muda nada em Desvios além de tirar essa oscilação.

**Receita estimada × faturamento registrado.** Somas mensais, só a diferença; nunca são misturadas.

| Mês | Faturamento registrado × receita estimada |
|---|---|
| set/2026 | +41,84% (apontamentos só a partir de 08/09) |
| out/2026 | +10,57% |
| nov/2026 | +3,72% |

- **Diferença de natureza:** a receita estimada são peças acabadas apontadas × preço congelado. O faturamento é contábil, com notas, outra data e outros itens.
- **Uso:** a receita estimada nunca substitui o faturamento e nunca é chamada de faturamento.

### D4.6 Tabela consolidada

| Indicador antigo | Indicador corrigido | Diferença (cópia) | Origem dos dados | Fórmula | Justificativa |
|---|---|---|---|---|---|
| Receita/peça = preço do 1º apontamento devolvido (qualquer etapa) | **Receita estimada/peça** = média ponderada | 3 produtos de 16; `8f3ff1` +11,7%; `321a32` −6,2% a +25,3% conforme a ordem; os demais iguais | `apontamentos_producao.valor_unitario_produto_vigente` (congelado), linhas da última etapa | Σ(boas·preço)/Σ(boas) | o antigo dependia da ordem do banco e podia vir de etapa intermediária |
| Receita da produção acabada = B × preço do 1º | B × r = Σ(boas·preço) | igual à linha acima | idem | B·r | soma exata dos preços congelados; não é faturamento |
| Margem/peça, margem %, margem total, margem/hora | mesmas fórmulas com o novo r | `8f3ff1` +7,3 pontos; `321a32` −5,3 a +22,0 pontos | custo congelado no apontamento (sem mudança) | r − C/B; (r − C/B)/r; B·r − C; (B·r − C)/H | só herdam o r; nenhuma fórmula de custo mudou |
| Custo industrial, produção boa acabada, horas, resumo econômico | **sem mudança** | 0 (916 comparações campo a campo; resumo idêntico) | custos congelados | C/B, Σboas, ΣH | fora do escopo da D4 |
| Receita/peça sem peça acabada = 1º preço (oscilava 31% em `63d79c`) | último preço congelado, marcado como tal | estável | idem, qualquer etapa | maior (data, período, id) | determinístico; receita 0 continua 0 |
| — (não existia) | cobertura de preço (% das peças acabadas com preço) | 100% na cópia | idem | Σboas com preço / Σboas | snapshot incompleto fica visível, nunca inventado |
| Margem do funcionário (contexto de última etapa) | mesma fórmula, novo r | 14 de 320 contextos; deixam de oscilar (até 18 pontos) | idem, só as linhas do funcionário | idem | **o significado continua errado (§D4.4), decisão pendente** |
| Desvio "margem deteriorou" | mesma fórmula, novo r | 249 = 249; some 1 desvio que só aparecia por causa da ordem | idem | delta da margem % entre as janelas | estabilidade; **nível com o mesmo problema da §D4.4** |
| Assistente: margem do produto | mesma fórmula, novo r; fonte "preços congelados, não é faturamento" | como Economia por produto | idem | idem | o texto antigo ("preço atual") estava errado |

### D4.7 Testes
- `receitaPorPecaPonderada.test.ts`: **15 testes**, todos passando (casos da §D4.2).
- Suíte completa na rodada 1: 2.332 testes, 14 falhas, as mesmas 14 preexistentes da main.
- `tsc` exit 0; build `--webpack` exit 0, 42/42 páginas.
- Golden `escala/fluxo/golden.test.ts` 31/31; os 10 arquivos de cenário golden da Escala 170/170, iguais à main.
- **Rodada 2:** nenhuma mudança de código na D4 (a análise usou scripts temporários fora do repositório).

---

## D5. Exatamente 100% não é sobrecarga (aprovada)

### D5.1 Regra e justificativa (rodada 1)
- **Classificação** (só apresentação, `situacaoCapacidade.ts`):
  - restante > 0: **folga**;
  - 0 ≤ excesso ≤ limite: **no limite (100%)**;
  - excesso > limite: **sobrecarga**.
- **Limite:** 1e-9 × Σ (itens alocados) Σ (etapas) tempo por peça.
- **Por que esse limite:** `pecasInteiras` faz n = floor(x + 1e-9), logo n − x ≤ 1e-9 peça. Cada etapa consome no máximo 1e-9 × t horas a mais.
- **Sem mudança:** motor, alocação, horas e quantidades (o diff de `calculations.ts` é vazio nas duas branches).
- **Testes da rodada 1, com o motor real:**
  - 100% exato e resíduo de −1,78·10⁻¹⁵ h: no limite;
  - 0,72 s, 72 s, 0,8 h e +16%: sobrecarga.

### D5.2 Teste visual (rodada 2)
- **Ambiente:** local e anonimizado. Cópia `sittech_f10_calc_cap` de `sittech_e2e` com os dados sintéticos da Fase 5 (`e2e-capacidade/dados-sinteticos.sql`, aplicado só nessa cópia), PostgREST na porta 54334 e gateway na 54324.
- **Build:** de produção, `next build --webpack` + `next start` na porta 3102. Primeiro com o código da main (a capacidade da D4 é idêntica à da main) e depois com a D5.
- **Navegação:** login admin sintético, relógio fixo em 01/12/2026 e as 4 semanas da tela. 0 requisições externas.
- **Resultado:** o texto de todas as operações é idêntico nas duas builds. Só a cor muda, e só onde deveria:

| Semana | Operação | Uso (igual nas duas builds) | main (antes) | D5 (depois) |
|---|---|---|---|---|
| 21/12 | Etiquetar | 34.9h de 34.9h · 100% (restante −2⁻⁴⁹ h) | **vermelho** (falso alarme) | neutro |
| 21/12 | Rosquear + Parafusar | 58.1h de 34.9h · 167% | vermelho | **vermelho** (sobrecarga real mantida) |
| 21/12 | outras 4 | 0% | neutro | neutro |
| 14/12 | 6 operações | 0–8% | neutro | neutro |

- **Capturas** (2, fora do repositório):
  - `C:\dev\Sittech-Fase10\d5\d5-antes-21-12-operacoes.png`
  - `C:\dev\Sittech-Fase10\d5\d5-depois-21-12-operacoes.png`
- **Limpeza:** servidores encerrados e banco apagado ao final.
- **Não coberto pela captura:** o excesso real abaixo de 1 s (0,72 s) e o de 72 s não existem nos dados sintéticos. Ficaram cobertos por teste unitário com o motor real (main) e por teste de renderização (rc).

### D5.3 Integração na rc3 (`release/precision-ui-rc2` + main publicada)
Branch `fix/capacidade-limite-100-rc`, commit **`8708942`**, sobre a rc2 7126828. Está pronto para cherry-pick ou merge na rc3.

**O que portar para `apresentacao.ts`:**
```ts
import { classificarUsoOperacao } from "@/features/capacidade/situacaoCapacidade";
export function emSobrecarga(u: UsoPorOperacao, limiteResiduo = 0): boolean {
  return classificarUsoOperacao(u, limiteResiduo) === "sobrecarga";
}
export function capacidadeNoLimite(u: UsoPorOperacao, limiteResiduo = 0): boolean {
  return u.total > 0 && u.usado > 0 && classificarUsoOperacao(u, limiteResiduo) === "no_limite";
}
// excessoOperacao(u, limiteResiduo = 0): mesma função, chamando emSobrecarga(u, limiteResiduo)
```
- **Compatibilidade:** sem `limiteResiduo` (0), o critério é exatamente o antigo (`restante < 0`). Os testes antigos de `apresentacao` continuam passando sem mudança.

**Demais arquivos do commit:**
- `situacaoCapacidade.ts` e o seu teste, iguais à branch da main.
- `CapacidadeSemanalPage.tsx`: calcula `limiteResiduo = limiteResiduoArredondamento(resultados, periodosComDuracao)` e passa para `CapacidadePorOperacao` e `AvisoSobrecarga`.
- `CapacidadePorOperacao.tsx`:
  - **operação no limite:** sem selo, sem vermelho e fora do aviso do topo, com a linha "No limite: capacidade da semana totalmente usada, sem excesso.";
  - **excesso real menor que 0,05 h:** continua "Sobrecarga", escrito como "0,02 h acima da capacidade…" ou "menos de 1 s acima…". O prefixo "No limite:" foi retirado desse caso, porque é sobrecarga real.
- **Testes alterados, com justificativa:**
  - `reguaSobrecarga.test.tsx`: o caso "Etiquetar 21/12" esperava selo + "No limite: menos de 1 s" + aviso "(no limite)". A decisão D5 muda isso de propósito. Agora há 3 testes: com o limite do motor (sem selo nem aviso), sem limite (critério antigo) e excesso real de 72 s / 0,72 s (sobrecarga);
  - `apresentacaoPtBR.test.ts`: +1 teste para o limite. O teste "critério intacto" foi mantido e passa, porque o padrão é 0.

**Verificações da branch rc** (números reais):
- `tsc` exit 0 (após `next typegen`);
- vitest: 2.639 testes, 2.637 passam, 1 falha, 1 pulado. A única falha é `reprodutibilidade` (aleatória), que falha igual na rc2;
- golden `golden.test.ts` 31/31 e cenários golden (10 arquivos) 170/170;
- build `--webpack` exit 0, 43/43 páginas;
- **Referência rc2 sem a mudança:** 2.626 testes, 2.624 passam, 1 falha (a mesma) e 1 pulado; golden 31/31 e 170/170;
- **A mais na rc:** 13 testes (10 de `situacaoCapacidade`, +1 em `apresentacaoPtBR` e +2 em `reguaSobrecarga`, cujo caso antigo foi substituído por 3).

---

## Rodada 3: D4 aprovada e margem só por produto (opção A)

Decisões do Mikael (rodada 3):
- **D4:** aprovada. Vale a metodologia e valem os resultados corrigidos da rodada 2. Entra na rc3 depois da validação completa. A publicação depende da aprovação da versão consolidada.
- **Opção A:** aprovada. A diretriz é: *a margem econômica é apresentada por produto, considerando o processo completo.* É uma mudança funcional pontual, separada do redesign.

### R3.1 Garantias exigidas para a D4 e a evidência de cada uma

| Garantia | Como está garantida | Evidência (testes em `receitaPorPecaPonderada.test.ts`) |
|---|---|---|
| Mesmos dados → mesmo resultado | A média ponderada não depende da ordem das linhas. Quando não há peça acabada, o desempate é fixo: (data, período, apontamento), sempre o maior. | Teste "a ordem das linhas não muda nada (24 permutações…)" e o desempate por maior id. Na cópia anonimizada, o código antigo mudava com a ordem em 40 de 2.235 contextos; o novo, em 0 (§D4.5). |
| Sem receita inventada para produto sem peça acabada | Sem peça acabada, a receita total é 0 peça × preço = 0. A tela mostra só a **referência** de preço, com a nota "último preço congelado (sem peça acabada)". Margem/peça e margem % ficam "N/A". | Tela de Economia (captura 1): 4 produtos sem peça acabada, todos com "N/A" na margem/peça e na margem %, e com a nota. |
| Ausência nunca vira zero | Sem preço congelado nas peças acabadas, a receita/peça é `null` (cobertura 0) e a tela mostra "N/A", nunca "R$ 0,00". | Testes "snapshot ausente em TODAS as peças acabadas: indisponível (null)…" e "preço oculto (V15)…"; formatação `formatarBRLIndicador(null)` = "N/A". |
| Refugo pelas regras atuais | Peças boas = produzida − refugo, a mesma regra (e a mesma CHECK do banco). A D4 não mexe nisso. | Teste "refugo: pesa só as peças BOAS (produzida − refugo)…". |
| Produção processada ≠ produção acabada | A receita só considera as peças boas da **última** etapa do roteiro (`is_ultima_etapa`). Etapa intermediária nunca gera receita. | Testes "etapa intermediária nunca entra no preço…" e "…custo industrial, resumo, produção acabada e horas idênticos"; coluna "Prod. acabada" inalterada na tela. |
| Receita estimada ≠ faturamento contábil | A coluna passou a se chamar "Receita estimada/peça". O texto da seção diz "…não é faturamento". O assistente usa o mesmo texto. | Captura 1; `getEconomicSummary.ts`. |

### R3.2 Opção A: o que foi feito

| Branch local | Base | Commit |
|---|---|---|
| `fix/margem-por-produto` | `origin/main` f10e322 | `9fbfdd4` |
| `fix/margem-por-produto-rc` | `release/precision-ui-rc2` 7126828 | `6aeaaeb` |

Na rc houve um conflito no `DetalheFuncionario.tsx`, porque a rc2 já usava `formatarPercentualBR`. Ficou a versão nova, porque a linha que usava o percentual deixou de existir.

### R3.3 Matriz exata: retirado / preservado / reposicionado

| Indicador | Tela | Arquivo(s) | Situação | Motivo | O que o usuário passa a ver |
|---|---|---|---|---|---|
| Margem de processamento por funcionário (contexto produto+operação+máquina+funcionário) | Funcionários (produção) › detalhe | `funcionarios/analise.ts`, `funcionarios/types.ts`, `funcionarios/components/DetalheFuncionario.tsx` | **Retirado do funcionário e reposicionado** para Economia por produto | Comparava a receita **integral** da peça acabada com o custo de **uma** etapa (a final). Na cópia, essa margem ficava 35 a 76 pp acima da margem real do produto (§D4.4). | No lugar do percentual: "Margem de processamento: acompanhada só por produto, com o processo completo (Indicadores › Economia por produto). Não é atribuída a funcionário nem a uma etapa." Aparece só para quem já via preço (V15). |
| Margem "não aplicável" das etapas intermediárias | Funcionários › detalhe | idem | **Substituída** pela mesma nota | Mesma diretriz: a frase "não aplicável" sugeria que a margem existiria na última etapa | A mesma nota acima, em todos os contextos |
| Desvio "Margem de processamento de X deteriorou" (produto+operação+máquina) | Desvios | `desvios/deteccao.ts` (detecção), `desvios/DesviosPage.tsx` (nota) | **Retirado** | Usava a mesma conta: receita integral da peça − custo da etapa final. Mesmo a **tendência** vinha de um nível sem significado econômico. Se a margem do produto piorar, isso aparece por produto em Economia. | A fila não traz mais esse tipo. A nota diz: "Margem de processamento: acompanhada por produto, com o processo completo, em Indicadores › Economia por produto. Desvios não compara margem por etapa ou máquina." O tipo continua na lista do código e o filtro V15 continua como defesa. |
| Margem no assistente para funcionário (`getEmployeeAnalysis`) | Sittech Intelligence | sem alteração própria (a tool devolve o objeto da análise) | **Retirado** automaticamente | Os campos deixaram de existir na análise | O assistente não recebe mais margem por funcionário. A margem por produto continua (`getEconomicSummary`). |
| Custo/peça, Diferença teórico×observado, Custo do tempo ocioso, Capacidade local perdida (na tela) e impacto do refugo (no dado da análise) | Funcionários › detalhe | — | **Preservado** | São custo e operação do próprio contexto, sem receita | Os mesmos valores (conferido linha a linha na tela) |
| Performance, Qualidade, Evolução, Paradas observadas, Cobertura operacional | Funcionários | — | **Preservado** | São operacionais | Igual |
| Desvios "custo por peça aumentou" e "diferença custo teórico×observado aumentou" | Desvios | — | **Preservado** | São custo, sem receita | Igual |
| Desvios de produtividade, paradas, qualidade, sem produção e fluxo | Desvios | — | **Preservado** | São operacionais | Igual (5.023 desvios idênticos, ver R3.4) |
| Receita estimada/peça, Margem/peça, Margem %, Margem total, Margem/hora, Custo industrial/peça | Indicadores › Economia por produto | (D4 só muda a receita/peça) | **Preservado** (é o lugar certo) | O produto inteiro, com o custo de todas as etapas | A tabela por produto, com "Receita estimada/peça" |
| Resumo econômico por produto no assistente (`getEconomicSummary`) | Sittech Intelligence | — | **Preservado** | É por produto | Igual, com o texto "preços congelados; não é faturamento" |
| "Valor de produção não realizada" das paradas | Paradas, Visão geral | `paradas/calculations.ts` | **Preservado, sem mudança** | Não usa a receita integral da peça. É um **rateio já existente**: preço × peso de esforço (tempo padrão) da etapa, migration 36. Não é margem nem lucro. | Igual. **Marcado para revisão no backlog de 2027** (mesma família de pergunta: quanto de uma peça "vale" uma etapa). |

**Busca de outros casos:** procurei margem por máquina, por operação ou por etapa em todo o código da main (`calcularMargemProcessamento` e qualquer receita × contexto). Os únicos usos fora de produto eram os dois retirados acima. Não existe margem por máquina ou por operação em outra tela.

**Nada foi removido além disso:**
- nenhum módulo, histórico, registro ou funcionalidade;
- nenhum indicador substituto foi inventado;
- nenhuma receita ou lucro foi distribuído entre etapas ou pessoas.

### R3.4 Medição: nenhum valor some sem explicação
**Desvios**, comparando a main com a opção A, com `gerarFilaDesvios` rodado em cada dia de 01/10 a 01/12 (62 dias) na cópia anonimizada:
- incidentes: 2.869 → 2.812;
- desvios "margem deteriorou" retirados: 249;
- incidentes que só tinham esse desvio e saíram da fila: 57;
- outros desvios: 5.023, idênticos, nenhum sumiu; *(correção em 14/12: método reduzido, sem paradas; o número da tela é 5.203 — ver §Correção 14/12)*
- incidentes com o desvio principal trocado: 0;
- mudanças de severidade: 0.

**Funcionários:**
- todos os 12 funcionários com análise foram abertos;
- antes, 7 tinham ao menos um contexto com amostra suficiente e mostravam "Margem de processamento: 59,0% a 68,7%";
- depois, os mesmos 7 mostram a nota;
- as outras 11 linhas econômicas/operacionais desses detalhes são idênticas, texto a texto (18 linhas antes, 18 depois);
- nenhum espaço ficou vazio e nenhum valor virou zero.

### R3.5 Teste visual
**Como foi feito:**
- tudo local: Postgres 16 do WSL, cópia anonimizada `sittech_f10_calc_vis`, PostgREST e gateway locais e `next start` na porta 3102;
- admin sintético; relógio do navegador fixado em 28/11/2026 17:00, para a semana corrente ter amostra suficiente em Funcionários;
- dois builds: "antes" = rc2 7126828; "depois" = rc2 + D4 + opção A;
- requisições externas: 0; erros de console: 0.

| Tela | Antes | Depois |
|---|---|---|
| Economia por produto (02/11 a 01/12) | Coluna "Receita/peça". Texto citando `produtos.valor_unitario`. | Coluna "Receita estimada/peça" e texto "preços congelados… não é faturamento". 10 dos 13 produtos estão idênticos. Mudam 3, como na §D4.5: Conector 1.1/4" e Luva 1.1/2" (a média ponderada substitui o primeiro preço; na Luva 1.1/2" a margem % passa de negativa para positiva) e Luva 1.1/4" (sem peça acabada; a referência passa a ser o último preço congelado). 4 produtos sem peça acabada mostram a nota "último preço congelado (sem peça acabada)". Margem "N/A" é mantida; nenhum zero. |
| Funcionários › detalhe | "Margem de processamento: 64,6%" (por exemplo) | A nota de reposicionamento. O resto é igual. |
| Desvios | 68 situações (Informativo: 20). Inclui 2 "Margem de processamento de … deteriorou". | 66 situações (Informativo: 18). Os 2 saíram e a nota aparece no topo. O resto é igual. |

**Problema achado no teste visual e corrigido:**
- A nota da receita, numa linha sem quebra (`white-space: nowrap` da tabela), alargava a coluna e desalinhava as 4 linhas com nota.
- Correção: só a nota quebra linha (`whiteSpace: "normal"`). Os commits são `16187de` (D4 main) e `52416a1` (D4 rc).
- Foi reconferido: o texto da tela é idêntico e as colunas estão alinhadas.
- O desalinhamento que sobra na linha "Conector 3/4" - Maquina Automatica" já existia antes (o nome é longo) e não foi mexido.

**Capturas** (dados fictícios, ficam fora do repositório) em `C:\dev\Sittech-Fase10\d4-a\`:
1. `1-economia-por-produto-depois.png`
2. `2-funcionario-detalhe-antes.png`
3. `3-funcionario-detalhe-depois.png`
4. `4-desvios-depois.png`

### R3.6 Verificações (rodada 3)

| Branch | Commit | tsc | vitest | Golden (`golden.test.ts`) | build `--webpack` |
|---|---|---|---|---|---|
| `fix/margem-por-produto` (main) | `9fbfdd4` | 0 | 2.317 testes; 2.303 passam; 14 falhas, as mesmas preexistentes da main | 31/31 | exit 0 |
| `fix/margem-por-produto-rc` | `6aeaaeb` | 0 | 2.626; 2.624 passam; 1 falha (`reprodutibilidade`, a mesma da rc2); 1 pulado | 31/31 | exit 0, 43/43 |
| `feat/receita-por-peca-ponderada-rc` | `bade98e` | 0 | 2.641; 2.639 passam; 1 falha (a mesma); 1 pulado | 31/31 | exit 0, 43/43 |
| D4 main + rc depois da correção da nota | `16187de` / `52416a1` | 0 / 0 | testes de indicadores 54/54 e 57/57 | — | exit 0 / exit 0 |

**Notas:**
- Na margem (main), o primeiro build rodou junto com outros dois e falhou com um erro passageiro do `next/font`. Rodado sozinho, terminou com exit 0.
- O número de testes não muda na opção A, porque os dois testes alterados foram reescritos no lugar. Cada um traz a justificativa no próprio teste:
  - funcionários caso 17 passa a exigir que **não** exista margem;
  - desvios caso 11 passa a exigir que **não** exista "margem deteriorou" e que "custo por peça aumentou" continue.

### R3.7 Backlog estratégico 2027 (registro, nada implementado)
**Metodologia de contribuição individual.** Como atribuir a uma etapa, máquina ou pessoa uma parte do resultado econômico da peça (custeio por atividade, valor adicionado por etapa ou outro). Até haver uma metodologia aprovada, a margem fica só por produto. Na mesma revisão, reavaliar o rateio do "valor de produção não realizada" das paradas (R3.3).

---

## Verificações das branches da main (rodada 1)

| Verificação | main f10e322 | D4 `ae4a0dd` | D5 `02d7699` |
|---|---|---|---|
| `tsc --noEmit` | — | exit 0 | exit 0 |
| vitest | 2.317 testes, 15 falhas | 2.332 testes, 14 falhas | 2.327 testes, 15 falhas |
| Falhas | as 14 preexistentes + `reprodutibilidade` (aleatório) | as 14 | as 14 + `reprodutibilidade` |
| Golden `golden.test.ts` / cenários golden (10 arquivos) | 31/31 / 170/170 | 31/31 / 170/170 | 31/31 / 170/170 |
| `next build --webpack` | — | exit 0, 42/42 | exit 0, 42/42 |

O build precisa de `NEXT_PUBLIC_SUPABASE_*`. Usei valores locais fictícios, só na linha de comando.

## Pacote de publicação (quando o Mikael autorizar)
- **D4 (main):**
  - commits `ae4a0dd` e `16187de`;
  - sem migration e sem flag;
  - rollback = reverter os dois commits.
- **D4 (rc3):** `bade98e` e `52416a1` sobre a rc2.
- **Opção A (main):**
  - commit `9fbfdd4`, 7 arquivos;
  - sem migration, sem flag, sem mudança de banco nem de API;
  - rollback = reverter o commit.
- **Opção A (rc3):** `6aeaaeb` sobre a rc2.
- **D5 (main):**
  - 1 commit, `02d7699`, 3 arquivos;
  - sem migration e sem flag;
  - rollback = reverter o commit.
- **D5 (rc3):** `8708942` sobre a rc2.
- **Regra para a rc3:** se a rc3 for montada da rc2 + main publicada, aplicar **só** os commits `-rc`, que já contêm os da main adaptados à tela redesenhada. Não aplicar os dois.
- **Depois de publicar:** conferir logado como admin ou Financeiro:
  - Economia por produto;
  - o detalhe de um funcionário que trabalha a última etapa;
  - Desvios.

## Riscos
- **Opção A:** quem usava "margem deteriorou" em Desvios como alerta deixa de recebê-lo. A piora de margem passa a ser vista por produto em Economia. Na cópia anonimizada, isso tira 57 itens que só tinham margem, em 62 dias.
- **D4:** os números mudam só em 3 produtos. Na cópia, numa janela de 30 dias, um deles (Luva 1.1/2") passa de margem negativa para positiva, porque o primeiro registro tinha um preço antigo.
- **D5:** tempos por peça minúsculos (< ~10⁻⁵ h) poderiam ainda mostrar sobrecarga por resíduo. É o lado seguro.

## Não executado
- Leitura de PROD. Foi usada a cópia anonimizada.
- Teste visual em tablet ou celular: só desktop, 1440×900.
- Golden de cenários (170) não foi rodado de novo na rodada 3. Rodaram o `golden.test.ts` (31/31) e o vitest completo.
- Teste visual das branches da main: o visual foi feito na base da rc3 (rc2 + D4 + A). As branches da main têm a mesma lógica e passaram por tsc, vitest e build.
- Teste visual da D5 na branch rc (coberta por teste de renderização do componente).

## GO/NO-GO
- **D4:** GO para entrar na rc3 com `bade98e` + `52416a1`. Publicar só com a aprovação da versão consolidada.
- **Opção A:** GO para entrar na rc3 com `6aeaaeb`. Publicar com a mesma aprovação.
- **D5:** GO para entrar na rc3 com `8708942`.

---

## Correção 14/12/2026: 5.023 × 5.203 outros desvios (§R3.4)

**Resumo:** os dois números estão certos para o que cada rodada mediu. Eles **não** mediram a mesma coisa. O número que vale para a tela de Desvios é **5.203** (incidentes 2.893 → 2.849). O texto da §R3.4 foi mantido; esta seção corrige a leitura dele.

**Causa da diferença:** a rodada 3 (D4) chamou `gerarFilaDesvios` **sem as paradas** (lista vazia) e **sem a lista de produtos com rotas alternativas**. A tela (e a reprodução da rc3) passa as duas coisas.
- As paradas geram 182 desvios de paradas (91 "minutos de parada aumentaram" + 91 "frequência de paradas aumentou") e mudam o agrupamento: +25 incidentes.
- A lista de rotas alternativas tira 1 "possível restrição operacional" (produto com rotas alternativas): −1 desvio e −1 incidente.
- 5.022 + 182 − 1 = **5.203** desvios distintos; 2.869 + 25 − 1 = **2.893** incidentes.
- Diferença de contagem, só de ±1: a D4 contou **ocorrências** (5.023); a rc3 contou **chaves distintas** dia+desvio (5.203). Em 20/10 o mesmo desvio "sem produção recorrente" aparece em dois incidentes com o mesmo id (achado preexistente, backlog). Por isso: 5.023 ocorrências = 5.022 distintos; 5.204 ocorrências = 5.203 distintos.
- Com as paradas, 13 incidentes que tinham só a margem passam a ter também um desvio de paradas. Por isso saem 44 incidentes (e não 57) quando a margem é retirada.

**As duas rodadas refeitas em 14/12, na mesma base** (scripts em `C:\dev\Sittech-Fase10\rc3\atualizacao-14-12\`):

| Rodada | Base (cópia própria, depois apagada) | Período | Filtros | Tipos contados | Incidentes main → A | Outros desvios (distintos) | Hash da lista ordenada dos outros (dia+id) |
|---|---|---|---|---|---|---|---|
| Método D4 | `sittech_t14_e2e` (de `sittech_e2e_integ_modelo`) | 62 dias, 01/10 a 01/12, 12:00 | linhas por SQL (`export.sql`), paradas = [], sem rotas | todos | 2.869 → 2.812 | 5.022 (5.023 ocorrências) | `0b89ec0f130b316d` |
| Método D4 | `sittech_f10_desemp_t14` (de `sittech_isolado`) | idem | idem | todos | 2.869 → 2.812 | 5.022 | `0b89ec0f130b316d` |
| Método rc3 (como a tela) | `sittech_f10_desemp_t14` via PostgREST, admin | idem | `useDesviosProducao` (com paradas) + rotas alternativas | todos | **2.893 → 2.849** | **5.203** (5.204 ocorrências) | `2ec65bf91d56aae4` |
| Método rc3 sem paradas e sem rotas | idem | idem | idem, paradas = [], sem rotas | todos | 2.869 → 2.812 | 5.022 | `0b89ec0f130b316d` (= método D4) |
| Método rc3 sem paradas | idem | idem | só rotas | todos | 2.868 → 2.811 | 5.021 | `8b2afdc71823718e` |
| Método rc3 sem rotas | idem | idem | só paradas | todos | 2.894 → 2.850 | 5.204 | `e1c58c36892c5f31` |
| rc3 de 11/12 (arquivos guardados) | `sittech_f10_desemp_rc3` (de `sittech_isolado`) | idem | como a tela | todos | 2.893 → 2.849 | 5.203 | `2ec65bf91d56aae4` |

- **Data da base:** as duas bases modelo têm os mesmos 6.587 apontamentos (último lançamento em 01/12/2026 08:49) e as mesmas 14 paradas: md5 idênticos, e as linhas exportadas têm o mesmo hash depois de ordenadas (`334fe6faa02accc8`). A base não explica a diferença.
- **Os 249 retirados são exatamente as margens:** em todas as rodadas, main tem 249 "margem deteriorou" (hash `7f0b0f0fda278cd4`, igual em todas), a opção A tem 0, e nenhum outro desvio sumiu ou apareceu (main − A = 249 em todas).
- **Os outros desvios são idênticos (id + conteúdo) entre main e A:** 5.203 de 5.203 no método da tela e 5.022 de 5.022 no método D4 (valores, título, evidências, impactos, possíveis fatores e severidade). Severidade e desvio principal: 0 mudanças.
- **Atenção, preexistente:** a consulta da RPC não tem ordem fixa. Sem fixar a ordem das linhas, duas execuções do **mesmo** código diferem em centenas de valores de custo na última casa decimal (somas em ponto flutuante; vi 375 a 529 diferenças entre execuções, nunca de severidade ou de id). Por isso, a comparação de conteúdo acima ordena as linhas por id **dentro do script de teste** (o app não foi alterado). Com a ordem fixa, duas execuções da main são idênticas. Fica no backlog.

**Número correto:** **5.203 outros desvios distintos** preservados e idênticos; incidentes **2.893 → 2.849**; 249 margens retiradas; 44 incidentes que só tinham margem saem; 20 incidentes perdem o rótulo de agrupamento (ver RC3-CONSOLIDACAO.md, Atualização 14/12).

