# V15 em etapas + proteção financeira do Início — resultados da preparação (03/12/2026)

**Nada foi aplicado em PROD, DEV ou Preview.** Sem push, PR, merge ou deploy. Validação feita só em bancos locais anonimizados (`sittech_isolado_v15c`, `sittech_e2e_v15c`).
Como publicar: `RUNBOOK-V15-PUBLICACAO.md`.

## 1. O que foi preparado

| Item | Onde | Commit |
|---|---|---|
| Migration **V15-1** (blocos A, B, C, D, F + 3 views de preço; **sem** revogar coluna) | `feat/v15-preco-protegido`: `supabase/migrations/20261203120000_seguranca_v15_1_preco_protegido.sql` | `15737f7` |
| Reversão V15-1 (recusa se a V15-4 ainda estiver aplicada) | `supabase/rollbacks/20261203120000_…` | `15737f7` |
| Migration **V15-4** (revogação da leitura direta das colunas de preço e dos jsonb que carregam preço; recusa sem a V15-1) | `supabase/migrations/20261203120100_seguranca_v15_4_revogacao_coluna_preco.sql` | `15737f7` |
| Reversão V15-4 | `supabase/rollbacks/20261203120100_…` | `15737f7` |
| Início: painel financeiro só para admin ou Financeiro | `src/lib/permissoes.ts` (`podeVerPainelFinanceiro`), `SittechApp.tsx`, `useProdutos`/`usePrevisoes` (opção `lerPreco`), teste `painelFinanceiro.test.ts` | `63aee5f` |
| **R2** (custos operacionais só para Financeiro/Custo por hora) — migration independente | branch `sec/r2-custos-historico` (= `feat/v15-preco-protegido` + 1 commit) | `b901b83` |

A branch de segurança está rebaseada sobre `origin/main` (`66038eb`) e não contém nenhum commit do Precision UI.
As migrations não têm mais a trava "só banco isolado". Mantêm só a checagem de pré-requisito: funções `autz_*` da etapa 2 e núcleos esperados presentes.

## 2. Início (perfil sem Financeiro)

- **Regra:** o painel financeiro (meta semanal, previsto/realizado em R$, ponto de equilíbrio mês/semana, custos, lucro) aparece só para admin ou para quem tem a permissão `financeiro`.
  - Os demais veem o aviso "Valores financeiros ocultos para o seu perfil." e só contagens (funcionários ativos, produtos cadastrados).
  - Nunca veem "R$ 0,00" nem a frase "Essa semana já cobre o ponto de equilíbrio".
- **Rede:** para quem não tem Financeiro, `useProdutos`/`usePrevisoes` **não leem o preço**. Antes da V15-1, isso inclui o fallback da coluna.
- **Rotas:** o redirecionamento existente (`SittechApp.tsx:167-173`, operador com `producao_real_apontamento` vai para `/producao-real`) **não mudou**. Nenhuma rota foi ampliada nem reduzida.
- **Regra do preço** (`podeVerPrecoVenda`: admin/financeiro/produtos/previsao) **inalterada**. Previsão e Produtos continuam com preço para quem tem essas permissões.

Conferido nas telas reais (app novo × V15-1 e × V15-1+V15-4), Início dos 7 perfis sem Financeiro que ficam no Início:
- 0 ocorrências de "R$";
- 0 de "equilíbrio";
- 0 de "já cobre";
- 0 de "R$ 0,00";
- aviso presente.

Os 2 operadores continuam indo para `/producao-real`, como hoje.

## 3. Testes de banco (isolado `sittech_isolado_v15c`, `v15/executar.ps1 -Banco sittech_isolado_v15c`)

**33/33 APROVADO.** Banco inalterado antes/depois (contagens e md5 dos apontamentos iguais).

| Teste | Resultado |
|---|---|
| 01–08 (V15 completa = V15-1 + V15-4, agora pelas migrations) | 6 + 33 + 8 + 9 + 5 + 28 + 4 + 10 verificações, todos aprovados |
| 04 reversão em etapas | base → V15-1 → V15-4 → reverter V15-4 (= V15-1, inclusive privilégios por coluna) → reverter V15-1 (= base) |
| 09 V15-1 sozinha (novo) | 20 verificações: gravação idêntica, P1–P8 iguais a hoje para todos os perfis, admin lê os mesmos preços pela coluna, nada novo dá 42501; P9/P10/views/núcleos já protegidos |
| Regressão etapas 1–3 (matriz RLS, fluxos 03–11, golden 90) com V15-1 e com V15-1+V15-4 | aprovado; golden master idêntico à Fase 0 |
| Matriz RLS | V15-1: **0** linhas diferentes da proposta (não muda leitura/escrita de tabela). V15 completa: 30 linhas (só a coluna de preço) |
| Desempenho (lançamento, 3 rodadas × 50) | média 2,865 ms sem × 2,278 ms com V15 |

## 4. Compatibilidade com telas reais (Playwright, banco local `sittech_e2e_v15c` recriado a cada fase)

Banco recriado a cada fase a partir do isolado, com:
- anonimização;
- 15 perfis (os da Fase 0 + 8 sintéticos por permissão);
- etapas 1–3 pelas migrations de `origin/main` (= PROD).

App atual = `origin/main` 66038eb (porta 3104). App novo = `feat/v15-preco-protegido` (3103).

| Fase | Banco | App | e2e leitura | e2e fluxos (lançar, retroativo/refugo, excluir, push, custos mensais, escala/PDF, fechamento, reabrir período, tablet) | Preço congelado nos novos apontamentos |
|---|---|---|---|---|---|
| controle | etapas 1–3 | atual | 19/20 | 16/16 (3 pulados por desenho) | — |
| **(a)** | V15-1 | atual | 18/20 (menu intermitente, ver obs.) | **16/16** | 2/2 = preço do produto |
| **(b)** | V15-1 | novo | 19/20 | **16/16** | 2/2 |
| **(c)** | V15-1 + V15-4 | novo | 19/20 | **16/16** | 2/2 |

Observações:
- A falha fixa "linha de base — visão geral" ocorre **também no controle sem V15**. A referência foi gravada para a tela do Precision UI, e o app de `main` tem outro layout. Os números são os mesmos (105,5%, 70.500, 26,5%…).
- Os testes de menu dos perfis de supervisão falharam de forma intermitente nas 3 configurações (inclusive no controle sem V15), por lentidão do `next dev --webpack` na primeira carga. Na repetição com V15-1, `supervisao_fechamento` passou e `supervisao_ausencias` coletou só parte do menu. O mapa rota→permitido/negado (asserção anterior do mesmo teste) passou em todas as execuções, e o menu exibido tinha "Início" e "Produção real" como na referência. É um problema do harness/tempo, não da V15. A V15-1 não altera permissões de módulo.
- O teste de reabrir período tinha uma trava de nome de banco no harness (`sittech_e2e`). A cópia temporária do harness foi ajustada para o banco `sittech_e2e_v15c`.

### Números admin/Financeiro antes × depois (texto das telas)

12 perfis × 11 rotas = 132 telas, texto completo.
Rotas: Início, Produção Real (início, apontamentos, indicadores, paradas, ausências), Capacidade, Previsão, Produtos, Escala, Custo por hora.

- **Antes (controle) × (a):**
  - 131 telas idênticas;
  - 1 diferença esperada: Paradas do perfil "só histórico" (sem preço) mostra "N/A" no lugar de R$ 36,28 / R$ 55,32 (valor atribuído protegido pela V15-1).
- **Antes × (b):**
  - admin, Financeiro e histórico+financeiro: **todas as telas idênticas** (Previsão, Indicadores, Capacidade, Início, Produtos…);
  - diferenças só nos perfis sem Financeiro/sem preço:
    - Início sem painel financeiro (aviso);
    - Paradas do "só histórico" sem os 2 valores em R$;
    - Capacidade do "só capacidade": o texto da ordenação diz "na ordem dos itens da previsão" no lugar de "priorizando maior lucro/hora", porque não há preço.
- **(b) × (c):** as 132 telas idênticas. A V15-4 não muda nada visível com o app novo.
- **Rede:** 403/5xx iguais nas 4 fases (9 × 403 do `/api/escala/fechamento/postos` para perfis sem fechamento, já hoje; 0 × 5xx).

### Varredura das respostas de rede (perfis sem permissão)

Chaves de preço com valor numérico (`valor_unitario`, `produto_valor_unitario`, `valor_atribuido_operacao`, `receita`, `valorPotencial`…), tabelas financeiras com linhas, salários e custo operacional.

| Perfil | Hoje (controle) | App novo + V15-1 / + V15-4 |
|---|---|---|
| operadores (usuario1/2), sem permissão, só escala, só capacidade, só custo/hora | preço em 18–19 respostas (inclusive no Início) | **0** |
| só histórico | preço em 21 respostas, custo operacional em 3 | preço **0**; custo operacional 3 (= R2, decisão pendente) |
| só previsão / só produtos (podem ver preço) | preço pela tabela | preço só pelas views; **nada no Início** |
| meta semanal / previsto / realizado R$ / ponto de equilíbrio no Início para quem não tem Financeiro | recebia (preço × quantidade) | **não recebe** |
| só custo/hora | `funcionarios` e `fixed_costs` com linhas | iguais (ver seção 7) |

## 5. Impressão de segurança esperada em PROD

Formato `impressao-seguranca.sql`, em `supabase/tests/seguranca/esperado-prod/`:

| Arquivo | Itens | Diferença |
|---|---|---|
| `apos-etapa-1-2-3.txt` | 1285 | = PROD em 03/12 (conferido só leitura, 0 diferenças) |
| `apos-v15-1.txt` | 1327 | +3 views, novas funções/grants/exec (70 linhas em relação às etapas 1–3) |
| `apos-v15-1-v15-4.txt` | 1327 | 14 linhas: sai o `S` de tabela em 7 tabelas (vira privilégio por coluna) |
| `apos-v15-1-v15-4-r2.txt` | 1333 | R2 (só se aprovado) |

Gerados aplicando as **migrations** (não o SQL de proposta) sobre o isolado.
- Reverter cada etapa volta exatamente à impressão anterior.
- Aplicar as migrations das etapas 1–3 sobre a base reproduz o `apos-etapa-1-2-3.txt` de PROD.

## 6. R2 — custos para histórico sem Financeiro

**Decisão: não cabe no bloco F.**
- Os custos saem por 3 caminhos:
  - `obter_indicadores_producao`;
  - `obter_paradas_producao`;
  - as 3 colunas de custo de `apontamentos_producao`.
- Fechar exige reduzir o acesso de quem tem histórico sem Financeiro, o que é **decisão de negócio**. Misturar isso na V15 mudaria o que um perfil enxerga sem aprovação.

Preparado à parte (branch `sec/r2-custos-historico`, migration `20261203120200_seguranca_r2_custos_so_financeiro.sql` + reversão):
- `pode_ver_custo_operacional()`: admin, ou `financeiro`, ou `custo_hora`;
- máscara nas 2 funções;
- revogação das 3 colunas de custo para `authenticated`;
- exige V15-1 e V15-4.

Testes no isolado: `supabase/tests/seguranca/r2/01_r2_custos.test.sql`, **30/30**.
- admin com os mesmos números;
- histórico sem Financeiro sem custos;
- reversão volta ao catálogo e à impressão `apos-v15-1-v15-4.txt`.

**Resíduo conhecido:** `calcular_custo_hora_operacao_vigente` continua executável pelas chaves de Produção Real, porque o lançamento precisa dela. Fechar isso fica para a fase do V12.

**Hoje afeta 0 contas em PROD** (nenhum usuário com histórico sem Financeiro).

## 7. Riscos aceitos e observações

1. **Inferência de quantidades pela Escala (risco aceito, motor não alterado).**
   - Quem vê a Escala ou a Capacidade sem permissão de preço não recebe preço nem valor.
   - Ainda assim, a ordem/prioridade das máquinas e as quantidades planejadas podem indicar qual produto "vale mais". Exemplo: a Capacidade passa a ordenar pelos itens da previsão quando não há preço.
   - Não é vazamento de valor. Mudar isso exigiria alterar o motor, o que está fora do aprovado.
   - Registrado como **risco aceito**.
2. **Custo/hora no Início.**
   - O perfil "só custo/hora" continua recebendo `funcionarios` (salários) e `fixed_costs` ao abrir qualquer tela, inclusive o Início. É o carregamento global do app, que já existe hoje.
   - Esses dados já são dele pela permissão `custo_hora` (RLS da etapa 3), e o Início não os mostra.
   - Não é exposição nova. Tirar esse carregamento global do Início é refatoração separada, fora deste escopo.
3. **Ordem obrigatória:** V15-1 → app novo → 1 turno → V15-4. **Nunca** app antigo com a V15-4: Produtos e Previsão deixam de carregar para todos.
4. **Coluna nova nas 7 tabelas da V15-4** não fica legível automaticamente: toda migration futura precisa do `grant select (coluna)`.
5. **Não verificado:** PostgREST/Supabase de PROD reais com a V15. O smoke de leitura do runbook (`v15/runbook/02-smoke-leitura-v15.sql`) cobre isso logo após aplicar.
6. Validação de interface feita com `next dev` local.
   - O `next build` da branch passou (seção 8).
   - O deploy real da Vercel não foi feito.

## 8. Front (branch `feat/v15-preco-protegido`)

- `tsc`: 0 erros.
- `eslint` dos arquivos tocados: 0 erros (3 avisos preexistentes no `SittechApp.tsx`).
- `vitest`:
  - 2303 aprovados;
  - **14 falhas preexistentes**, idênticas em `origin/main` sem nenhuma mudança: evals, desvios, funcionários, validação-previsão, visão geral, relatórios, reprodutibilidade (tempo);
  - o teste novo `painelFinanceiro.test.ts` passou (3/3).
- `next build`: aprovado (42 páginas).
