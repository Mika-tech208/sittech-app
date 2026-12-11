# Fase 10: decisões D4 (receita por peça) e D5 (100% não é sobrecarga)

Base: análise da Fase 9, `fase9/FRENTE-F-CALCULOS.md` (F1 e F3).
- **Rodada 1:** 11/12/2026, implementação.
- **Rodada 2:** 11/12/2026, depois das respostas do Mikael. Mudou duas coisas:
  - D4: a análise econômica por contexto foi refeita e há uma correção da rodada 1 (§D4.3);
  - D5: aprovada, com teste visual e porte para a rc3.

**Nada foi feito em PROD, DEV ou Preview.** Não houve push, PR nem migration. Todas as branches são locais.

| Decisão | Branch local | Base | Commit | Worktree |
|---|---|---|---|---|
| D4 | `feat/receita-por-peca-ponderada` | `origin/main` f10e322 | `ae4a0dd` | `.worktrees/f10-d4` |
| D5 (main) | `fix/capacidade-limite-100` | `origin/main` f10e322 | `02d7699` | `.worktrees/f10-d5` |
| D5 (rc3) | `fix/capacidade-limite-100-rc` | `release/precision-ui-rc2` 7126828 | `8708942` | `.worktrees/f10-d5-rc` |

**Estado das decisões:**
- **D4:** a metodologia foi aprovada. A publicação depende da aprovação do Mikael sobre os resultados consolidados (§D4.6) e da escolha sobre o significado econômico por contexto (§D4.4).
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
- **D4 (1 commit, 4 arquivos):**
  - sem migration e sem flag;
  - rollback = reverter o commit;
  - pré-requisitos: aprovação dos resultados (§D4.5/§D4.6) e decisão da §D4.4 (que, se for A, B ou D, é outra branch);
  - conferir a tela "Economia por produto" logado como admin/Financeiro;
  - na rc, levar o rótulo "Receita estimada/peça" e a nota de cobertura.
- **D5 (main) (1 commit, 3 arquivos):**
  - sem migration e sem flag;
  - rollback = reverter o commit.
- **D5 (rc3):** `8708942` sobre a rc2. Se a rc3 for montada da rc2 + main publicada, aplicar **só** o commit da rc, que já contém o da main, adaptado à tela redesenhada. Não aplicar os dois.

## Riscos
- **D4:** o maior risco é o significado da margem por contexto (§D4.4), anterior à D4 e ainda aberto.
- **D4:** os números da D4 mudam pouco e só em 3 produtos (14 contextos de funcionário).
- **D5:** tempos por peça minúsculos (< ~10⁻⁵ h) poderiam ainda mostrar sobrecarga por resíduo. É o lado seguro.

## Não executado
- Leitura de PROD (usada a cópia anonimizada).
- Teste visual da tela de Economia da D4.
- Captura dos excessos de 0,72 s e 72 s (não existem nos dados sintéticos; cobertos por teste).
- Teste visual da branch rc (coberta por teste de renderização do componente).

## GO/NO-GO
- **D4:** GO na metodologia. **NO-GO para publicar** até: (1) o Mikael aprovar os resultados da §D4.5/§D4.6; e (2) decidir a §D4.4.
- **D5:** GO para entrar na rc3 com `8708942`.
