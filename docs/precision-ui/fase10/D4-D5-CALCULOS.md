# Fase 10: decisões D4 (receita por peça) e D5 (100% não é sobrecarga) (11/12/2026)

Base: análise da Fase 9, `fase9/FRENTE-F-CALCULOS.md` (F1 e F3). As duas decisões foram aprovadas por Mikael. D4 está aprovada para implementar e homologar, **não para publicar**.

**Nada foi feito em PROD, DEV ou Preview. Não houve push, PR nem migration.** As duas branches são locais e saíram de `origin/main` f10e322.

| Decisão | Branch local | Commit | Worktree |
|---|---|---|---|
| D4 | `feat/receita-por-peca-ponderada` | `ae4a0dd` | `.worktrees/f10-d4` |
| D5 | `fix/capacidade-limite-100` | `02d7699` | `.worktrees/f10-d5` |

---

## D4. Receita por peça: média ponderada dos preços congelados

### Objetivo
A tela de Economia mostrava, para cada produto, o preço do **primeiro** apontamento que o banco devolvia. A consulta não tem ordem fixa, então a receita, a margem e a margem por hora de produtos com mais de um preço mudavam a cada carregamento. Agora o número é sempre o mesmo e vem só dos preços congelados das peças boas acabadas.

### Regra implementada (`economico.ts`, função nova `calcularReceitaPorPecaEstimada`)
- **Base:** linhas `produzindo` da **última etapa**, com peças boas maiores que 0. Peças boas = produzida − refugo.
- **Receita estimada por peça** = Σ(boas × preço congelado da linha) ÷ Σ(boas), contando só as linhas que têm preço congelado.
- **Um só preço no período:** devolve esse próprio preço. A conta dá o mesmo valor, e assim não aparece um resíduo de ponto flutuante: (3×0,1 + 7×0,1)/10 daria 0,10000000000000002.
- **Peças acabadas sem nenhum preço congelado:** a receita fica "indisponível" (null), com cobertura de preço de 0%. Nunca usa o preço de uma etapa intermediária.
- **Parte das peças acabadas sem preço:** essas linhas saem da média, e a tela mostra "preço em x% das peças acabadas".
- **Sem peça boa acabada no período:**
  - a receita do período continua 0, como antes;
  - a receita por peça mostrada é o **último preço congelado**, escolhido pela maior data, depois pelo maior período e depois pelo maior id;
  - os ids de período são `m1 < m2 < m3 < t1 < t2 < t3`, a ordem do dia;
  - a tela avisa "último preço congelado (sem peça acabada)".
- **Preço oculto (V15):** todas as linhas chegam null, então a receita continua indisponível, como antes.
- **Rotas alternativas (produto único Conector):** "última etapa" continua sendo o `is_ultima_etapa` que a RPC já devolve (etapa de maior ordem = FINAL). Peças acabadas de qualquer máquina e de qualquer rota entram na média.
- **Históricos:** usa só o preço congelado de cada linha. Não existe parâmetro de "preço atual" e nenhum registro é alterado (há teste para isso).
- **Nomenclatura:**
  - a coluna passou a se chamar "Receita estimada/peça";
  - o texto da tela diz "Receita estimada pelos preços congelados… não é faturamento";
  - a fonte e a descrição do assistente diziam "preço atual, não snapshot", o que estava errado desde 03/09, e foram corrigidas.
- **Campos novos em `MargemProcessamento`:** `origemReceitaPorPeca` e `coberturaPrecoPct`. Nada foi removido.

### Demonstração matemática
- Sejam bᵢ as peças boas e pᵢ o preço congelado de cada linha i da última etapa com preço. B = Σbᵢ e R = Σbᵢpᵢ.
- Receita por peça: r = R/B.
- Receita total exibida: producaoBoaAcabada × r = B × R/B = **R**. É a receita exata dos preços congelados quando a cobertura é de 100%.
- **Independe da ordem:** R e B são somas, e soma é comutativa.
  - Na prática, o ponto flutuante pode diferir em 1 ulp.
  - Nos testes, 24 permutações deram o mesmo resultado; na cópia, as 16 de 16 ordens testadas também.
- **Média entre o menor e o maior preço:** min pᵢ ≤ r ≤ max pᵢ, porque r é uma média ponderada com pesos positivos. Nunca inventa um preço fora do intervalo praticado.
- **Refugo:** o peso é bᵢ = produzidaᵢ − refugoᵢ. Linha só de refugo tem bᵢ = 0 e não pesa. O banco garante refugo ≤ produzida (CHECK).
- **Fórmulas derivadas iguais às de antes, só com o novo r:**
  - margem/peça = r − custo industrial/peça;
  - margem % = margem/peça ÷ r;
  - margem total = B·r − custo industrial total;
  - margem/hora = margem total ÷ horas.
- **Produto com um só preço p:** r = p, exatamente como antes. Com isso, todos os números ficam idênticos bit a bit, como foi verificado.

### Antes × depois na cópia anonimizada
- **Base:** cópia `sittech_f10_calc_ana` do modelo anonimizado `sittech_e2e_integ_modelo`, com dados até 01/12. A cópia foi apagada no fim.
- **Volume:** 6.587 linhas no formato exato da RPC, das quais 4.291 são `produzindo`, com 0 linhas sem preço congelado.
- **Como foi calculado:** as funções reais do app (TypeScript), comparadas com a fórmula antiga reproduzida ao lado.
- **Apresentação:** produtos por hash md5 (mesmos hashes da Fase 9) e só valores em %.

**Mudança por produto (janela de 90 dias; 30 e 60 dias dão os mesmos 3 produtos):**

| Produto | Preços distintos | Na última etapa | Origem nova | Cobertura | Receita total: nova × antiga (faixa conforme a ordem) | Margem %: nova − antiga (pontos) |
|---|---|---|---|---|---|---|
| `8f3ff1` | 3 | 3 | média ponderada | 100% | −18,48% a +11,67% | −11,62 a +7,34 |
| `321a32` | 3 | 2 | média ponderada | 100% | −6,15% a +25,28% | −5,34 a +21,96 |
| `63d79c` | 2 | 0 | último preço congelado | — (sem peça acabada) | 0 nos dois casos (sem produção acabada) | indisponível nos dois casos |

- **Na janela de 30 dias:** `8f3ff1` de −14,57% a +17,02%; `321a32` de −6,15% a +25,28%.
- **Os outros produtos ficam idênticos:** 13 dos 16 produtos (90 dias) têm um só preço, e todos os seus campos ficaram iguais bit a bit. No total foram 62 de 62 pares produto-janela com preço único.
- **Receita estimada total do período, nova × antiga** (na ordem que a consulta devolveu): +0,65% em 90 dias, +0,97% em 60 dias e +2,08% em 30 dias.

**Funcionários e Desvios.** As duas telas chamam a mesma função com contextos que **misturam produtos** (por funcionário, por máquina, por operação). Antes, o preço do primeiro produto da lista era aplicado a todas as peças acabadas do contexto. A mudança aqui é maior:

| Contexto | 30 dias: margem % mudou | Maior diferença | 90 dias: margem % mudou | Maior diferença |
|---|---|---|---|---|
| Funcionário | 13 de 14 | 74,5 pontos | 17 de 17 | 61,2 pontos |
| Máquina | 11 de 22 | 2.262,7 pontos | 12 de 22 | 10.027,1 pontos |
| Operação | 3 de 7 | 8,2 pontos | 4 de 7 | 81,8 pontos |

- **Leitura:** o valor antigo desses contextos estava errado, porque usava o preço de um produto para peças de outro. O novo pondera os preços congelados de todos os produtos acabados.
- **Funcionários:** a margem só é exibida para quem trabalhou na última etapa.
- **Desvios:** o tipo "margem deteriorou" compara as duas janelas com a mesma função, então alertas podem aparecer ou sumir.
- **Para decidir:** Mikael precisa saber disso antes de publicar (ver Riscos).

**Receita estimada × faturamento registrado.**
- **Fontes:** a soma mensal da receita estimada nova, de todos os produtos, comparada com a soma de `receitas.valor` do mês em `faturamentos`.
- **Uso:** só a diferença é mostrada; os dois números não são somados nem trocados.

| Mês | Faturamento registrado × receita estimada |
|---|---|
| set/2026 | +41,84% (apontamentos só a partir de 08/09) |
| out/2026 | +10,57% |
| nov/2026 | +3,72% |

- **Por que a receita estimada não substitui o faturamento:** a receita estimada conta peças acabadas apontadas no período. O faturamento conta notas, com outra data e outros itens. Por isso ela é chamada de "estimada" e não de faturamento.

### Prova de que a fórmula só muda nesse ponto
- **Diff da branch:**
  - `economico.ts`: a função nova e a linha da receita por peça em `calcularMargemProcessamento`;
  - a tela `EconomiaPorProduto.tsx`: rótulo e nota;
  - 2 textos do assistente.
- **Nada mais muda:** nenhuma consulta, RPC, motor, custo, OEE ou hook.
- **Na cópia:**
  - 916 comparações campo a campo, em 74 pares produto-janela: custo industrial total, custo por peça acabada, produção boa acabada e horas ficaram idênticos em todos;
  - nos 62 pares com preço único, todos os campos ficaram idênticos;
  - `calcularResumoEconomico` ficou idêntico.
- **Golden:** idêntico ao da main (ver Testes).

### Testes (D4)
Arquivo novo `src/features/producao-real/indicadores/__tests__/receitaPorPecaPonderada.test.ts`, com **15 testes, todos passando**. Cobre:
- preços diferentes no mesmo período;
- 24 permutações de ordem;
- etapa intermediária fora da conta;
- refugo;
- quantidades zeradas;
- rotas alternativas/várias operações;
- snapshot ausente parcial e total;
- preço oculto (V15);
- sem produção acabada (último preço, em todas as ordens);
- desempate por id;
- `sem_producao` fora da conta;
- históricos sem alteração;
- invariância dos demais campos;
- preço único igual ao valor de antes.

---

## D5. Exatamente 100% não é sobrecarga

### Objetivo
Tirar o falso alarme: a operação aparecia em vermelho, como sobrecarga, com "100%", só por causa de um resíduo de ponto flutuante. Sobrecarga real continua sobrecarga.

### O que mudou (só apresentação)
- **Arquivo novo:** `src/features/capacidade/situacaoCapacidade.ts`, com:
  - `limiteResiduoArredondamento(resultados, periodos)`;
  - `classificarUsoOperacao(u, limite)`, que devolve `folga`, `no_limite` ou `sobrecarga`.
- **`CapacidadeSemanalPage.tsx`:** o número e a barra ficam vermelhos só em `sobrecarga`. Antes o critério era `restante < 0`.
- **Sem mudança:** `calculations.ts` (motor, alocação, horas, quantidades); o diff dele contra a main é vazio.
- **Nota:** a main não tem o selo textual; ele existe só no redesign rc1 (`apresentacao.ts`). Ao integrar, o `emSobrecarga` da rc1 deve usar a mesma função.

### Justificativa matemática do limite
- O motor arredonda peças com `n = floor(x + 1e-9)` (`pecasInteiras`). Então n ≤ x + 1e-9, ou seja, **no máximo 1e-9 peça a mais** do que cabia.
- Cada etapa de um item consome n × t horas (t = tempo por peça da etapa). Logo, o excesso que essa tolerância pode criar numa etapa é **≤ 1e-9 × t**.
- Uma operação recebe consumo de, no máximo, todas as etapas de todos os itens alocados. Portanto:
  **limite = 1e-9 × Σ (itens alocados) Σ (etapas) t**
- Não há número escolhido a olho: o limite é a própria tolerância do motor, multiplicada pelos tempos do plano.
- **Classificação:**
  - restante > 0: folga;
  - 0 ≤ excesso ≤ limite: **no limite (100%)**;
  - excesso > limite: **sobrecarga**.
- **Ordem de grandeza:**
  - caso real (625 peças de 0,016 h em 10 h): excesso de 1,78·10⁻¹⁵ h e limite de 1,6·10⁻¹¹ h;
  - um excesso real de 0,72 s (2·10⁻⁴ h) fica cerca de 10⁹ vezes acima do limite do seu plano (2·10⁻¹³ h).
- **Lado seguro:** se um tempo por peça fosse minúsculo (abaixo de cerca de 10⁻⁵ h por peça), um erro de ulp poderia passar do limite. Nesse caso a tela mostraria sobrecarga a mais, nunca a menos. Nenhuma sobrecarga real fica escondida.

### Testes (D5)
Arquivo novo `src/features/capacidade/__tests__/situacaoCapacidade.test.ts`, com **10 testes, todos passando**, rodando o motor real:

| Caso | Excesso | Resultado |
|---|---|---|
| 1. Exatamente 100% (números exatos) | 0 | no limite |
| 2. Resíduo de ponto flutuante (625 peças, 10 h) | 1,78·10⁻¹⁵ h | no limite (motor ainda aloca 625) |
| 2b. Resíduos com 2 itens | ≤ limite | no limite |
| 3. Sobrecarga efetiva (2 etapas na mesma máquina) | 0,8 h | sobrecarga |
| 4. 72 s que a tela arredonda para "100%" | 72 s | sobrecarga |
| 5. Excesso real abaixo de 1 s | 0,72 s | sobrecarga |
| 6. Sobrecarga relevante (+16%) | 6,4 h | sobrecarga |

Também cobertos: a folga, a fronteira exata (excesso = limite fica "no limite"; o número seguinte já é sobrecarga) e o item sem alocação, que não entra no limite.

Golden e motor idênticos: ver a tabela abaixo. `calculations.ts` não foi tocado, e os casos 1 a 6 conferem as mesmas quantidades e restantes que o teste da Fase 9.

---

## Verificações das duas branches (números reais)

| Verificação | main f10e322 (referência) | D4 `ae4a0dd` | D5 `02d7699` |
|---|---|---|---|
| `next typegen` + `tsc --noEmit` | — | exit 0 | exit 0 |
| vitest (total) | 2.317 testes, 2.302 passam, 15 falham | 2.332 testes, 2.318 passam, 14 falham | 2.327 testes, 2.312 passam, 15 falham |
| Falhas | as 14 preexistentes + `reprodutibilidade` (aleatório) | as mesmas 14 | as mesmas 14 + `reprodutibilidade` (aleatório) |
| Golden `escala/fluxo/golden.test.ts` | 31/31 | 31/31 | 31/31 |
| Arquivos de cenário golden da Escala (10 arquivos) | 170/170 | 170/170 | 170/170 |
| `next build --webpack` | — | exit 0, 42/42 páginas | exit 0, 42/42 páginas |

- **Falhas:** são as mesmas da main, sem nenhuma falha nova. A `reprodutibilidade` é um teste de propriedade com eventos aleatórios e falha às vezes também na main.
- **Testes a mais:** D4 tem +15 testes e D5 tem +10.
- **Build:**
  - a primeira tentativa falhou nas duas branches por falta de `.env.local` no worktree (prerender de `/escala-producao` e `/capacidade`);
  - o build passou com URL e chave **fictícias** do Supabase local, só na linha de comando;
  - nada foi gravado em arquivo. É o mesmo procedimento da Frente G/H da Fase 9.

---

## Pacote de publicação (quando Mikael autorizar)

**D4 (`feat/receita-por-peca-ponderada`, 1 commit, 4 arquivos)**
- **Pré-requisito:** Mikael ciente de que a margem por funcionário, máquina e operação muda bastante (o valor antigo misturava preços de produtos).
- **Alertas de Desvios:** "margem deteriorou" pode aparecer ou sumir na primeira semana.
- **Antes de publicar:** conferir visualmente, logado como admin/Financeiro, a tabela "Economia por produto". Não foi feito aqui.
- **Sem migration e sem flag.** Rollback = reverter o commit.
- **Conflito com o rc1:** o redesign altera a tela de Economia; ao integrar, levar o rótulo "Receita estimada/peça" e a nota de cobertura.

**D5 (`fix/capacidade-limite-100`, 1 commit, 3 arquivos)**
- **Risco:** muito baixo, porque é só a cor do número e da barra.
- **Sem migration e sem flag.** Rollback = reverter o commit.
- **Na integração com o rc1:** trocar `emSobrecarga(u) = u.restante < 0` por `classificarUsoOperacao(u, limite) === "sobrecarga"` e mostrar "100% · no limite" quando for `no_limite`.

## Riscos
- D4 muda números visíveis de margem fora da Economia por produto (Funcionários, Desvios, assistente). A correção é conceitual, mas a mudança é grande nos contextos com vários produtos.
- A receita estimada não é faturamento: a diferença de +3,7% a +41,8% por mês na cópia é esperada e fica só registrada.
- D5: tempos por peça minúsculos podem ainda mostrar sobrecarga por resíduo. É o lado seguro.

## Não executado
- Teste visual no navegador e ambiente e2e (portas 3102/54324/54334 não usadas).
- A leitura de PROD, porque a análise usou a cópia anonimizada.
- Não foi rodado o motor de Capacidade com semanas reais da cópia para contar quantas operações deixam de ficar vermelhas.

## GO/NO-GO
- **D4:** GO para homologação, NO-GO para publicação: a publicação não foi aprovada e depende da decisão do Mikael sobre a mudança nas margens por funcionário, máquina e operação.
- **D5:** GO técnico para publicação junto com o próximo pacote autorizado, depois do teste visual.
