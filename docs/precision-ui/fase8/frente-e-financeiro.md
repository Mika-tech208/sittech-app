# Fase 8 · Frente E: visualização financeira (Precision UI)

- **Data:** 04/12/2026. **Branch:** `feat/fase8-e-financeiro`, criada de `release/precision-ui-rc1` (`5e6656e`). Worktree `.worktrees/f8-e`.
- **Escopo:** Análise de faturamento (`/?aba=bi`), Faturamento mensal (`/?aba=faturamento`) e Início (`/`). Custos mensais (tela aprovada) só recebeu o ajuste C2 da auditoria da Frente A (setas do mês).
- **Escopo de segurança:** só DEV/local. Nada de push, PR, merge na rc1, deploy, flag ou PROD.
- **Regra seguida:** nenhuma fórmula, agregação, cálculo, hook, permissão ou payload alterado. Só JSX, CSS e configuração visual dos gráficos.
- **Commits** (sobre `5e6656e`):
  - `ecf855c` fix: remove os imports duplicados de `PrecisionRoot`/`archivo`. A rc1 não compilava; é a mesma correção do `601ad04`.
  - `eeb83e3` test: verificações complementares (`e2e-financeiro/fase8-e.e2e.ts`).
  - `5c25414` feat: visualização financeira.
  - `c861eb0` merge de `release/precision-ui-rc1`, a pedido da coordenação. Traz o `601ad04` e as Frentes 8 A, B e C. Não houve conflito.
  - `f079cdc` fix: consistência da Frente A (C2 e BI4).
  - O commit deste documento.

## 1. O que mudou

### 1.1 Gráficos: paleta derivada e validada
O manual da marca não define cores de gráfico. A paleta abaixo é **derivada** (regra 8 da skill `sittech-marca`) e foi conferida com o validador da skill `dataviz` (`validate_palette.js --pairs all`) contra a placa do Precision UI. Fica em `src/features/financeiro-ui/graficos.tsx`.

**Antes:** séries diferentes em dois verdes quase iguais. Bruto `#1B8A6D` × custo `#3FA487` no claro; `#3ECFA5` × `#2C8F73` no escuro (achado T21 da Frente A).

| Papel | Claro (placa `#FAFAF8`) | Escuro (placa `#181817`) | Validador |
|---|---|---|---|
| Série 1 (azul-aço) | `#3460A8` | `#5B87D6` | Claro: PASS nas 5 checagens; pior par normal ΔE 17,3. Escuro: PASS nas 5; pior par normal ΔE 16,9 |
| Série 2 (ocre) | `#A66A00` | `#C98A2E` | (mesma validação do trio) |
| Lucro (verde) | `#1A8C76` | `#30B09B` (verde oficial) | (mesma validação do trio) |
| Estado: crítico / atenção / saudável | `#B42318` / `#B07A00` / `#1A8C76` | `#D0483E` / `#C2952B` / `#30B09B` | PASS em todas. Pior CVD: 10,4 no claro e 10,7 no escuro. O trio antigo de estados falhava no piso normal (ΔE 12,8) |
| Eixos, rótulos | `--px-ink-3` `#62625C` (5,87:1) | `#9C9C96` (6,44:1) | AA ≥ 4,5:1. Antes: `#8A857E` 3,66:1 e `#7A756F` 3,64:1, reprovados |
| Legendas | `--px-ink-2` | `--px-ink-2` | Texto nunca na cor da série |

Onde cada cor entra:
- **Faturamento bruto × Custo total:** azul × ocre.
- **Composição do custo:** funcionários azul, fixo ocre (antes verde × cinza-azulado `#5C6B73`, achado BI2).
- **Número de funcionários** e **Custo médio:** azul (série única, sem legenda).
- **Lucro e Margem:** continuam coloridos por estado. A regra `corHexPorMargem` e os limiares 0 % e 20 % não mudaram. `corEstadoGrafico` só troca a tinta.
- **Tendência do Início:** bruto azul, lucro verde.

### 1.2 Outros ajustes nos gráficos (configuração visual)
- **Eixos:**
  - Texto em 12 px (antes 10–11 px), em tinta AA.
  - Folga à direita: o último mês ("Dez/26") era cortado nas linhas e áreas.
  - `minTickGap` para os rótulos não se sobreporem.
  - Largura fixa (52 px) no eixo Y.
- **Legenda:**
  - Fica no topo, à esquerda. Antes ficava embaixo, encostada nos rótulos de mês, e centralizada.
  - Usa quadrado de 10 px e texto na tinta do sistema.
- **Tooltip:** texto na tinta do sistema, com um marcador da cor da série. Antes o texto vinha na própria cor da série (ilegível no verde-claro).
- **Marcas:**
  - Linhas de 2 px; pontos de 4–4,5 px com anel da cor da placa.
  - Barras com no máximo 44 px. Com filtro de um mês, a barra ocupava a largura toda.
  - Barras empilhadas com 2 px de separação. A área empilhada tem preenchimento mais firme; a área simples, preenchimento leve.
  - Faixas da Margem mais suaves (8–12 %).
- **Mês em andamento:** linha vertical tracejada com o rótulo "parcial" em todos os gráficos que mostram o mês corrente (ver §3).

### 1.3 Custos por categoria: pizza → barras horizontais ordenadas (implementado)
**Antes:** a pizza tinha 14 fatias e **nenhum rótulo visível**. O `label` do recharts 3 não era desenhado; a referência da Fase 7 já registrava `fatias: []`. O nome e o valor só apareciam ao passar o mouse.

**Depois:** barras horizontais com os **mesmos dados** (`pieCategoriasBI`, que já vinha ordenado do maior para o menor por `porCategoria`). O nome fica no eixo e o valor (`formatBRL`) no fim da barra.

| Recurso | Antes (pizza) | Depois (barras) | Conferido |
|---|---|---|---|
| Dados e ordem | `pieCategoriasBI` | O mesmo array | Teste: nomes = lista "Por categoria" da tela Custos (14/14, mesma ordem); valores = os mesmos 14 textos |
| Tooltip | `BITooltip` moeda | O mesmo `BITooltip`. O item passa de "{categoria}: R$" para "Custo no mês: R$", com a categoria no título | Teste: hover na 1ª barra mostra a categoria e o valor |
| Legenda | Não havia | Não precisa (série única; o nome está no eixo) | — |
| Filtros e cliques | Não havia (sempre o mês aberto em Custos) | Iguais | — |
| Teclado | 2 paradas de Tab (superfície + camada de setores) | 1 parada (a superfície). As setas percorrem as barras e abrem o tooltip | Teste: Tab chega ao gráfico e a seta abre o tooltip. Diferença **aprovada** na ordem de foco (`f8e-foco-bi`) |
| Sem Financeiro | Não desenhado | Não desenhado (mesma condição `verPainelFinanceiro`) | V15 abaixo |
| Celular 390 px | Pizza ilegível | Rótulos em até 2 linhas (128 px) e barra curta | Captura `depois-analise-390-claro.png` |

Nenhuma funcionalidade foi removida, por isso a troca foi implementada. Proposta para o futuro: no celular, nome acima da barra (ganha largura). Exige marcação própria; não foi feito.

### 1.4 Indicadores repetidos (redução visual, nada removido)
- **Análise:** o total do cabeçalho ("Faturamento acumulado" e "lucro acumulado") repete os dois primeiros cartões logo abaixo. Ficou com peso de leitura secundária (16 px, tinta 3). O conteúdo é o mesmo.
- **Início:**
  - "Meta semanal" = "Previsto" quando há previsão lançada. Os dois continuam: a meta resume o mês, o Previsto detalha a semana. A origem agora está escrita (§2).
  - Não há outras repetições sem finalidade.
- **Faturamento:** "Lucro líquido do mês" (cabeçalho) e "Resultado de {mês}" (detalhe). Mantidos: o cabeçalho acompanha a navegação de mês.

### 1.5 Consistência global (auditoria da Frente A, itens [IFA])

| ID | O que foi feito |
|---|---|
| T21 / BI2 / BI3 | Feitos (§1.1): paleta, cinza-azulado do custo fixo e cursor do tooltip vindo da paleta |
| C2 | Setas ‹ › da navegação de mês → `ChevronLeft/Right` (lucide, `aria-hidden`). Os nomes acessíveis "Mês anterior"/"Próximo mês" continuam. Vale para Custos, Faturamento e Custo por hora, que usam o mesmo componente |
| BI4 | Rótulos Mês/De/Até ligados aos campos (`htmlFor`/`id`) |

**Não feitos**, porque mudam texto exibido ou exigem decisão (§5):
- I1, I2, F1 e BI1: `toFixed(1)%` com ponto e ▲/▼ no texto.
- I3 e I4: "R$ 0,00" quando falta base.
- F2: exclusão sem confirmação.
- F3: "↺" no texto do botão.

### 1.6 Faturamento mensal
- Selo **"Mês em andamento"** no "Resultado de {mês}" quando o mês aberto é o corrente.
- No histórico, a linha do mês corrente ganha a marca "em andamento" (CSS) e um `title`.
- O restante (tabela de largura total, formulários, cores por margem) já tinha sido refeito na Fase 7. Não houve outra mudança.

## 2. Meta financeira × previsão lançada × realizado × ponto de equilíbrio (Início)

Leitura do código (`SittechApp.tsx`, cálculos intocados):

| Conceito na tela | Fonte e fórmula | Período | É o quê |
|---|---|---|---|
| **Faturamento bruto** (resumo do mês) | Σ `receitas` lançadas no mês (Faturamento mensal) | Mês corrente, até hoje | Dinheiro faturado de fato |
| **Meta semanal** (resumo) | Se há previsão na semana: = Previsto. Se não há: `calcularMetaFaturamento(custos fixos + funcionários, margem desejada)` | Semana | Objetivo. Com previsão, **é** o previsto; sem previsão, é o faturamento necessário para a margem desejada. O subtítulo já dizia a origem ("da previsão já lançada essa semana" / "pela margem de N %") |
| **Previsto** (Semana atual) | Σ itens `previsto` da Previsão semanal × preço de venda | Semana | Plano de produção valorizado (não é faturamento) |
| **Realizado** (Semana atual) | Σ itens `realizado` lançados na Previsão × preço | Semana | Produção registrada na Previsão, valorizada (não é faturamento nem apontamento) |
| **Ponto de equilíbrio / mês** | (custos fixos ativos + custo dos funcionários ativos) ÷ 0,91 | Mês, com custos do cadastro **atual** | Faturamento mínimo para não ter prejuízo |
| **Ponto de equilíbrio** (Semana atual) | O mensal ÷ (52/12) | Semana | O mesmo mínimo, por semana |
| **Custo total** (resumo) | Custos lançados no Faturamento do mês (funcionários + fixo) | Mês | Custo do mês **lançado**. É diferente de "Custos fixos ativos" e "Custo total funcionários" (Outros indicadores), que vêm do **cadastro atual** |

**Conclusão:** são conceitos diferentes e continuam separados (nada foi unificado). Havia ambiguidade visual em três pontos, agora resolvida **sem trocar rótulos nem valores**:
1. **"Realizado"** podia ser lido como faturamento realizado. Agora tem uma linha de apoio: "Realizado lançado na Previsão (quantidade × preço) — não é faturamento".
2. **"Previsto"**: "Previsão semanal lançada (quantidade × preço de venda)".
3. **"Ponto de equilíbrio" da semana**: "Custos atuais + imposto, por semana — mínimo sem prejuízo".

Além disso, "Outros indicadores" ganhou o subtítulo "Cadastro atual (não depende do faturamento lançado)". Isso separa esses custos do "Custo total" do mês.

## 3. Mês em andamento (Início, e reflexo em Análise e Faturamento)

**Constatação.** O resumo do Início é sempre do mês corrente (`monthKey(new Date())`), que **sempre está em andamento**. Com o relógio de teste em 01/12/2026, o Início mostrava:
- Lucro −R$ 52.903,78, margem −191,3 %, "▼ 79,4 % vs mês passado".
- "Ponto de equilíbrio … **faltavam** R$ 68.613,99".

Tudo isso com 1 dia de receita contra os custos do mês inteiro. Não havia nenhuma indicação de parcial. O gráfico de tendência despencava no último ponto.

**Tratamento, só visual:**
- **Faixa no topo do resumo:** "Dezembro de 2026 · [Mês em andamento] · Valores parciais, lançados até 01/12/2026 · as variações comparam com Novembro de 2026 inteiro · custos do mês entram completos".
  - O trecho das variações só aparece quando há variação.
  - Em janeiro/2027 sem faturamento, a faixa aparece sem esse trecho (testado).
- **Tendência:** linha tracejada "parcial" no mês corrente, com a nota "Dez/26 está em andamento: o ponto mostra o parcial lançado até agora, não o resultado do mês".
- **Análise:**
  - Nota acima dos gráficos explicando que o mês corrente entra parcial **também nos cartões**. Hoje o "Pior mês" é Dez/26 e ele pesa na "margem média".
  - Linha "parcial" nos 6 gráficos de série.
- **Faturamento:** selo e marca no histórico (§1.6).

**Sem mudança de metodologia:**
- A comparação continua sendo mês corrente parcial × mês anterior inteiro.
- Nenhum valor foi projetado nem extrapolado.
- Nenhum número mudou: conteúdo antes × depois idêntico (§4).

## 4. Verificação (números reais)

### Ambiente
- Next dev `--webpack` em 127.0.0.1:3103. O Turbopack recusa a junção de `node_modules`, como nas outras frentes.
- Gateway 127.0.0.1:54322 → PostgREST 54332, sobre o IP do WSL (o encaminhamento de 127.0.0.1 não respondia).
- Banco `sittech_e2e_f8e`: cópia de `sittech_e2e_integ_modelo` + `dados-sinteticos.sql` da Fase 7, com o nome trocado na trava. Recriado antes de cada projeto.
- Relógio do navegador: 01/12/2026 10:30 (SP). Requisições externas bloqueadas: 0.

### Referências ANTES
- Gravadas no código-base `ecf855c` (rc1 + correção do import, sem nenhuma mudança desta frente): 168 arquivos.
- As referências de **payload** foram regravadas uma vez, também sobre `ecf855c` (checkout temporário de `src/` e restauração). Motivo: a 1ª versão comparava o corpo cru. Ids (uuid) e carimbos (`created_at`, `ultimo_acesso`) mudam a cada recriação do banco, até entre duas rodadas do mesmo código. A comparação passou a ignorar só esses campos; o resto do corpo é comparado inteiro.
- Nenhuma outra referência foi regravada.

### Resultados

| Verificação | Resultado |
|---|---|
| `npx next typegen` + `tsc --noEmit` | 0 erros |
| `next build --webpack` | **ok** (exit 0), ver §4.1 |
| vitest (suíte completa) | 2.568 passam, **14 falham** (as preexistentes: relatórios 4, evals 2, funcionários 2, desvios 1, validação 4, visão geral 1), 1 ignorado |
| Golden dos motores (`src/__golden__` da fase0, copiado e apagado) | **74/74**, 6 arquivos, nenhum snapshot gravado |
| Conteúdo Fase 7 (`conteudo`): Início, Custos, Faturamento, BI e Custo por hora × 6 perfis, modo privado, outro mês, histórico, modos do BI e troca de tipo de gráfico | **26/26** iguais (com a diferença aprovada EIXO da Fase 7) |
| Gravações (`gravacoes`): 21 estados do banco | **3/3** iguais |
| Payloads REST por perfil × tela (admin, financeiro, semfin, custohora, semperm × Início, Faturamento, BI, Custos) | **20/20** idênticos |
| Conteúdo em 1920/1366/768/390 × claro/escuro (admin, 4 telas) | **8/8** (32 extrações) iguais |
| Ordem de foco por Tab (Início, Faturamento, BI) | **3/3**. No BI, a diferença aprovada é a pizza → barras (−1 parada), com teclado verificado |
| Erros de console | Nenhum erro novo (20 páginas) |
| V15, sem Financeiro (semfin, custohora, semperm) | Nenhum "R$ + número" na tela nas 4 telas. Para semfin e semperm, as tabelas financeiras chegam vazias pela rede. Para custohora, `fixed_costs` chega pela RLS, como antes (decisão pendente da Fase 7), e a tela mostra "—" |
| Contraste AA (claro e escuro): eixos, rótulos e legendas ≥ 4,5:1; marcas ≥ 3:1 | **2/2**, 0 falhas |
| Barras por categoria = lista da tela Custos; mês em andamento; dicas | **3/3** |
| AST do `SittechApp.tsx` sem JSX, imports e comentários × `ecf855c` | **IGUAL** (6.504 tokens) |
| Arquivos protegidos (`motores-protegidos.sha256.json`, 755) | Só `SittechApp.tsx` mudou (MISTO; só JSX). `financeiro-ui/*` é apresentação nova da Fase 7 |

### 4.1 Build
`npx next build --webpack` sobre `f079cdc`, com o servidor de desenvolvimento parado e o `.env.production.local` local (gateway 54322, sem PROD): **exit 0**, todas as rotas geradas. Rodada final DEPOIS (`f079cdc`, banco recriado por projeto): login 6/6, conteúdo 26/26, gravações 3/3, fase8 45/45.

### Mudanças no harness (justificadas)
- `e2e-financeiro/fase8-e.e2e.ts` (novo) e o projeto `fase8` em `playwright.config.ts`.
- Os testes da Fase 7 (`conteudo`, `gravacoes`, `extrair.ts`, `comum.ts`) **não foram alterados**. O extrator da pizza continua devolvendo `fatias: []` nos dois lados (a pizza não desenhava rótulos). Por isso as barras foram conferidas por um teste próprio contra a tela Custos.

### Capturas (`C:\dev\Sittech-Fase8\E-financeiro\`, pares `antes-*` / `depois-*`)
- `analise-1920-claro`, `analise-1920-escuro`, `analise-1366-claro` (perfil financeiro), `analise-768-claro`, `analise-390-claro`.
- `faturamento-1366-escuro`.
- `inicio-mes-parcial-1920-claro`, `inicio-390-escuro`.
- `inicio-sem-financeiro-1366-claro`, `analise-sem-financeiro-1366-escuro`.

### Não validado
- Tablet e celular reais (só emulação 768/390).
- Leitor de tela real (só nomes acessíveis e foco).
- Impressão.

## 5. Pendências e decisões de negócio

1. **"faltavam"** no subtítulo do Ponto de equilíbrio / mês: o tempo verbal é passado para um mês em andamento. Trocar para "faltam" muda texto. Recomendado; aguarda aprovação.
2. **Cartões da Análise com o mês parcial:** "Pior mês" (hoje Dez/26, com 1 dia de receita) e "margem média" incluem o mês corrente. Só a nota avisa disso.
   - Excluir o mês parcial seria mudança de metodologia. Fica para decisão.
3. **Margem de lucro (%):** o eixo é dominado por um valor extremo (−750 %, Jan/25, mês com receita mínima). Limitar o domínio do eixo (ex.: −100 % a 100 %, com marca de "fora da escala") melhora a leitura, mas muda os rótulos do eixo Y. Proposta, não feita.
4. **pt-BR em percentuais** (I1, F1, BI1: "-191.3%" com ponto) e "1.5k" no eixo: mudam o texto exibido. Precisam de aprovação (achado T4 da Frente A).
5. **"R$ 0,00" sem base** (I3, I4) e **exclusões sem confirmação** (F2, T14): categoria 3 da Frente A.
6. **Ordem da legenda** "Custo total, Faturamento bruto" (o recharts inverte): mantida porque faz parte do conteúdo comparado. Pode ser invertida com aprovação.
7. **Perfil só `custo_hora`** continua recebendo `fixed_costs` pela RLS (pendência da Fase 7). A tela mostra "—".
8. Validar em tablet real; homologação integrada com as Frentes A–D.
