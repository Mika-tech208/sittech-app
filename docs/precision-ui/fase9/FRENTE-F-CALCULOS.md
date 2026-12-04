# Fase 9, Frente F: decisões de cálculo F1 e F3, e os desempates dentro dos motores (F2) (04/12/2026)

**É diagnóstico.** Nenhuma fórmula, motor ou critério foi alterado. Foram acrescentados apenas 2 arquivos de teste vitest, que **documentam o comportamento atual**. Eles estão na branch local `analise/fase9-auditoria-historica`, commit `817f6e5`.
- A análise numérica rodou na cópia local `sittech_f9_ana_base` (backup de PROD de 01/12).
- Os produtos aparecem só por hash e os valores em %. Nenhum preço foi exposto.

---

## F1. Receita por peça varia entre carregamentos

### Origem exata
- **`economico.ts:183`** pega o preço do **primeiro** apontamento da lista que tem preço:
  `receitaPorPeca = produzindo.find(ap => ap.produtoValorUnitario !== null)?.produtoValorUnitario`.
- Esse preço é o **preço congelado no apontamento** (`valor_unitario_produto_vigente`), e não o preço atual do produto. O comentário do código ("join ao vivo") está desatualizado desde a migration `20260903190000`.
  - Quando o preço do produto muda, os apontamentos antigos guardam o preço antigo e os novos guardam o novo.
- A lista vem da RPC `obter_indicadores_producao__nucleo`, que **não tem ORDER BY**. Por isso o "primeiro" é qualquer linha, e a ordem muda:
  - entre consultas com filtros diferentes (o plano pode usar índice ou varredura);
  - depois de uma edição, porque a linha editada vai para outra posição física.
- Também é usado em Desvios (`deteccao.ts:512`), Funcionários (`analise.ts:162`) e no assistente (`getEconomicSummary.ts`).

### Escala do problema (cópia local, backup de 01/12)
- **3 produtos** têm mais de um preço congelado, igual nas janelas de 30, 60 e 90 dias. PROD tinha os mesmos 3 na leitura da Fase 8.
- **0 linhas** de produção sem preço congelado (de 4.291).

| Produto (hash) | Preços distintos | Na última etapa | Diferença entre o menor e o maior preço | Receita exibida hoje × receita exata dos preços congelados |
|---|---|---|---|---|
| `321a32` | 3 | 2 | 33,5% | entre **−20,2%** (se vier o menor) e **+6,6%** (se vier o maior) |
| `8f3ff1` | 3 | 3 | 37,0% | entre **−10,4%** e **+22,7%** |
| `63d79c` | 2 | 0 | 31,0% | sem produção acabada no período: receita 0, mas a "receita por peça" exibida oscila 31% |

### O que deve contar, conceito por conceito

| Situação | Regra recomendada | Por quê |
|---|---|---|
| Produção acabada × refugo | Só peças **boas** (produzido − refugo) | Refugo não gera receita. É a mesma base de `producaoBoaAcabada` |
| Última etapa × intermediárias | Só linhas da **última etapa** | A receita só existe na peça acabada (regra já escrita em `economico.ts`). Hoje o preço pode vir de uma etapa intermediária |
| Preço mudou dentro do período | **Média ponderada** pelas peças boas acabadas de cada preço | Receita total = Σ(boas × preço da linha), exata. A média é a mesma em qualquer ordem |
| Rotas alternativas (produto único) | Manter "última etapa" = etapa FINAL | Nos 2 modelos canônicos atuais, a etapa de maior ordem é a FINAL (2 de 2, sem empate). Recomenda-se ler a FINAL do modelo para não depender da numeração |
| Sem preço congelado (null) | Excluir a linha da média e informar a cobertura ("x% da produção acabada sem preço") | Não inventar preço. Hoje há 0 linhas sem preço |
| Sem produção acabada no período | Receita 0 (como hoje). Receita por peça = **último preço congelado** (maior data, hora e id), ou "—" | Margem por peça já fica indisponível, porque não há custo por peça acabada |
| Produção líquida | Igual a "boas" | — |

### Antes × depois (calculado na cópia, em %)

| Produto | Média ponderada (recomendada) × "último preço" | Média ponderada só da última etapa × de todas as etapas |
|---|---|---|
| `321a32` | −6,15% (o último preço superestima, porque o preço subiu) | −0,61% |
| `8f3ff1` | −18,48% | −0,35% |

- Ponderar todas as etapas dá quase o mesmo número, mas é conceitualmente errado, porque mistura etapas que não geram receita.
- "Último preço" é determinístico, mas distorce a receita quando o preço muda no meio do período.

### Teste que documenta o comportamento atual
`src/features/producao-real/indicadores/__tests__/receitaPorPecaOrdem.test.ts` (5 testes, produto sintético). Ele mostra que:
- as mesmas linhas em duas ordens dão receita **1.250** ou **1.500**, sendo **1.350** a exata (−7,4% / +11,1%);
- o preço pode vir de etapa intermediária;
- sem produção acabada, a receita por peça exibida ainda oscila;
- `null` é pulado.

### Decisão F1
- **Problema:** a receita, a margem e a margem/hora de Economia de 3 produtos mudam a cada carregamento.
- **Impacto:** quem vê preço (admin, Financeiro) pode tomar decisão com uma margem que oscila até cerca de 23%.
- **Alternativas:**
  - (a) média ponderada pelas peças boas da última etapa;
  - (b) último preço por data;
  - (c) preço atual do produto (perderia o congelamento histórico; não recomendado).
- **Recomendação:** (a), com o "último preço" só como reserva quando não houver produção acabada, mais a cobertura de preço.
- **Risco:** muda número exibido em Economia, Desvios e Funcionários. É preciso atualizar as referências golden com justificativa escrita.
- **Se não decidir:** o número continua oscilando, e os e2e da Economia seguem instáveis (já aconteceu na homologação da Fase 8).

---

## F3. Selo "Sobrecarga" com 100%

### Onde está
- O selo existe no redesign (rc1): `apresentacao.ts` `emSobrecarga(u) = u.restante < 0`. Na main, o mesmo critério pinta o número de vermelho.
- O motor (`calcularAlocacaoSemanal`) não foi alterado.

### Causa técnica
- O arredondamento de peças (`pecasInteiras`, PR #34) soma `1e-9` peça antes do `Math.floor`. Isso recupera a peça que um 624,9999999999999 perdia.
- Essa peça recuperada é consumida em ponto flutuante: 625 × 0,016000000000000004 h = 10,000000000000002 h, num total de 10 h. Sobra **−1,78·10⁻¹⁵ h (cerca de 6·10⁻¹² s)**.
- Como o selo usa `restante < 0`, aparece **"Sobrecarga" ao lado de "100%"** numa operação que está matematicamente cheia. É o caso real da Etiquetar em 21/12.

### Os seis casos, medidos no motor atual
Teste: `src/features/capacidade/__tests__/toleranciaSobrecarga.test.ts`, 6 testes que passam.

| Caso | Exemplo no teste | `restante` | Tela hoje | O que deveria ser |
|---|---|---|---|---|
| 1. Exatamente 100% (números exatos) | 50 × 0,8 h em 40 h | 0 | 100%, sem selo | sem selo |
| 2. Erro de representação | 625 peças de 0,016 h em 10 h | −1,78·10⁻¹⁵ h | **100% + "Sobrecarga"** | **sem selo** ("no limite") |
| 3. Sobrecarga efetiva | 2 etapas do mesmo produto na mesma máquina: cada uma cabe sozinha, juntas passam | −0,8 h | 102% + selo | selo |
| 4. Arredondamento visual | 40,02 h em 40 h | −0,02 h (72 s) | **"100%"** + selo | selo, com o excesso escrito (o rc1 já escreve "0,02 h") |
| 5. Excesso menor que 1 s | 40,0002 h em 40 h | −0,72 s | selo | selo (é real, cerca de 10¹¹ vezes maior que o caso 2) |
| 6. Sobrecarga relevante | 46,4 h em 40 h | −6,4 h | 116% + selo | selo |

- **Observação sobre o caso 3:** a sobrecarga efetiva vem do próprio motor. Ele confere a capacidade **etapa por etapa**, então duas etapas que usam a mesma máquina podem, juntas, passar de 100%. É o que gera os 167%/187% vistos na tela. Fica registrado, sem mudança.

### Recomendação (sem tolerância arbitrária e sem mexer no motor)
- O limite certo não é escolhido a olho. Ele **decorre da tolerância que o motor já usa**: arredondar com `1e-9` peça pode consumir no máximo `1e-9 × tempo por peça` horas a mais. Nos casos reais isso é menos de 10⁻¹⁰ h, e o caso 2 cabe nesse limite (verificado no teste).
- **Recomendação:**
  - na **apresentação** (rc1, junto do `noLimite` que já existe), não mostrar o selo quando o excesso for menor ou igual a esse limite. Mostrar "100% · no limite";
  - excessos reais, mesmo de 0,72 s, continuam com selo.
- **Alternativas:**
  - (b) limpar o resíduo no motor, com o mesmo limite. Muda o motor e exige autorização;
  - (c) contar o tempo em minutos inteiros (aritmética exata). É a correção de raiz, mas é maior.
- "Sobrecarga relevante" (ex.: só destacar acima de 1 peça ou 1%) é **decisão de negócio**, só de ênfase visual, e nunca para esconder excesso real.

### Decisão F3
- **Problema:** o selo vermelho aparece em operação que está exatamente cheia.
- **Impacto:** alarme falso no planejamento da semana; pode levar a remanejar máquina sem necessidade.
- **Alternativas:** (a) apresentação, (b) motor ou (c) aritmética exata.
- **Recomendação:** (a).
- **Risco:** muito baixo, porque é só tela. O teste do caso 2 passa a esperar "sem selo".
- **Se não decidir:** o alarme falso continua na rc1 sempre que o arredondamento recuperar uma peça.

---

## F2 (parte de motor). Desempates dentro dos motores

Levantamento por leitura de código (main f10e322):
- 218 ordenações e escolhas de "primeiro/melhor" em 77 arquivos;
- feito por subagente; conferi por amostragem as linhas de `capacidade/calculations.ts:497`, `lib/escala/supabaseIO.ts:138`, `escala/producaoReal.ts:108-121` e `hooks/usePrevisoes.ts:60`.

Ficaram de fora as listas só de tela (outro agente).

| Motor | Determinístico | Depende da ordem em que o banco devolve | Não determinístico |
|---|---|---|---|
| Escala (motor oficial `gerarEscala` e entorno) | 31 | 8 | 0 |
| Fluxo / planejador por corte / produto único | 17 | 5 | 0 |
| Previsão | 0 | 1 | 0 |
| Capacidade | 2 | 1 | 0 |
| Produto canônico / rotas | 6 | 3 | 0 |
| **Total** | **56** | **18** | **0** |

Visão geral:
- **O motor oficial da Escala (`gerarEscala`) é determinístico:**
  - ordena pools, pessoas e máquinas;
  - todo desempate termina num id;
  - não há `Math.random`; o único "ruído" tem semente fixa.
- **Nenhum `.sort` muda uma lista recebida de fora.**
- **O padrão dos 18 casos "depende da ordem"** é sempre o mesmo: a consulta ao Supabase não tem `.order()` e o motor não desempata por id.

Casos de maior impacto:
1. **Capacidade, `calcularAlocacaoSemanal` (calculations.ts:497-503).** Quem recebe capacidade primeiro, e quem fica com déficit, é decidido por lucro/hora. Para quem **não vê preço** (prioridade neutra da V15), todos empatam e vale a ordem em que `previsao_itens` chega do banco, que não tem ORDER BY. **Ativo hoje.**
2. **Previsão, `progressoSemana.ts:51-62`.** Com o mesmo produto em mais de um item, a divisão do apontado e o R$ por item dependem da ordem. O total do produto não muda. **Ativo hoje.**
3. **Planejador por corte, pessoas por posto (`planoCorte.ts:193` → `planejadorFuturo.ts:171-186`).** Depende da ordem de `previsao_equipe_semana`. O hash da entrada ordena a equipe e esconde essa variação.
4. **Vigente re-atribuído (`planejar.ts:208` → `estabilidade.ts:90-160`).** Depende da ordem de `escala_producao_alocacoes`.
5. **Exposição para revezamento (`producaoReal.ts:108-121`).** Com vários lançamentos da pessoa no período, vence o último na ordem da RPC, que não é total. É a mesma área do bug conhecido "revezamento × lançador".
6. **Contagem física e WIP "vigente"** (`fluxo/contagem.ts:78-84`, `produtoUnico.ts:223-225`, `mapeamento.ts:181`, `wipSaldo.ts:112`). Quando o instante empata, não há desempate por id.

Os itens 3 a 6 são da Escala automática e do Fluxo, que estão **desligados em PROD** (modo manual desde 08/11). Hoje estão dormentes, mas valem antes de religar.

Observações à parte:
- `escala/tempo.ts:58` ordena os períodos pelo **id**, não pelo horário;
- `postosDespacho.ts:62` dá a produto fora da lista de prioridade a mesma prioridade do 1º priorizado;
- os hashes `planoCorte.ts:266` e `sombraServico.ts:194` podem acusar "plano diferente" ou "mesmo problema" incorretamente.

### Decisão F2
- **Problema:** em empate, alguns motores escolhem pela ordem em que o banco devolve as linhas.
- **Impacto:** hoje, Capacidade (quem fica com déficit para perfis sem preço) e Previsão (falta e R$ por item duplicado). O resto está dormente no modo manual.
- **Alternativas:**
  - (a) acrescentar `.order()` total (por id) nas consultas citadas. Não muda nenhuma regra, só fixa a ordem;
  - (b) desempate por id dentro de cada motor. Muda código de motor protegido.
- **Recomendação:** (a) primeiro, para Capacidade e Previsão (`usePrevisoes.ts`, ordem dos itens por `registrado_em, id`), com golden. Fazer (b) antes de religar a Escala automática.
- **Risco:** baixo; pode mudar a ordem, e portanto o déficit, de quem não vê preço numa semana com empate.
- **Se não decidir:** o mesmo plano pode sair diferente em dois carregamentos.

---

## Testes, arquivos e commits
- **vitest novo (só documentação), 2 arquivos, 11/11 passando:**
  - `npx vitest run src/features/capacidade/__tests__/toleranciaSobrecarga.test.ts src/features/producao-real/indicadores/__tests__/receitaPorPecaOrdem.test.ts`;
  - a suíte completa não foi rodada; os arquivos são novos e não tocam código.
- **SQL:** `fase9/analise-c-f/f1-receita-por-peca.sql` (só SELECT, roda na cópia local).
- **Commit `817f6e5`**, branch local `analise/fase9-auditoria-historica`: os 2 testes vitest.
- **Branch `chore/precision-ui-fase0`:** este documento e o SQL.

**Não executado:**
- implementação de F1, F3 ou F2 (proibido nesta fase);
- golden;
- leitura de PROD para F1 (usada a cópia de 01/12; a leitura de PROD da Fase 8 deu os mesmos 3 produtos).

**GO/NO-GO:** GO para decidir F1 (a), F3 (a) e F2 (a). NO-GO para implementar qualquer um sem o "sim" do Mikael.
