# Fase 8 — Frente G: auditoria de segurança e pendências funcionais (04/12/2026)

**É uma auditoria.** Não houve alteração de código de produto, migration, flag nem PROD. Sem push.
- PROD foi lido só por `prod-leitura.ps1`, com contagens e catálogo, sem nomes nem valores (`fase8/seguranca/prod-leitura-frente-g.sql`).
- Os testes ativos rodaram só no banco local **`sittech_seg_f8`**, que é uma cópia do backup de PROD de 01/12 com as migrations de `origin/main` f10e322 (etapas 1–3 + V15-1, igual a PROD hoje). Arquivos: `fase8/seguranca/criar-sittech-seg-f8.sh` e `fase8/seguranca/frente-g-sondas.test.sql`.
- O teste roda numa transação com ROLLBACK e, na fase B, aplica os arquivos pendentes exatos da V15-4 (`feat-v15/supabase/pendentes`) e do R2 (`sec-r2/supabase/pendentes`, 7c83c9c).
- O banco foi apagado no fim.
- Não foi usado PostgREST nem navegador. A rede de tela vem de evidência anterior (citada).

## Reexecutado hoje × evidência anterior

| Reexecutado hoje (04/12, tarde) | Reaproveitado (não refeito) |
|---|---|
| Leitura de PROD: contas e conjuntos de chaves, flags, EXECUTE de funções, privilégio de coluna, histórico de edições, datas de regularização, reaberturas e produtos com mais de um preço congelado | Rede/telas por perfil com Playwright (`AUDITORIA-PERFIS-POS-V15.md`, 03/12; `PACOTE-AUTORIZACAO-V15-4.md` §a, 04/12) |
| Sondas SQL como 10 perfis (2 operadores reais + admin + 7 sintéticos), antes e depois de V15-4 + R2 (14 vias × 10 perfis × 2 fases) | Teste 60/60 dos operadores e 41/41 do R2, e fluxos e2e 16/16 (pacote V15-4 §c) |
| F1 (só Capacidade alterna máquina); edição de apontamento antigo (RPC e UPDATE direto) com o fechamento físico desligado e ligado; `escala_wip_modo` como service_role | Prova do arredondamento (`qualidade/arredondamento-possivel.md`) |
| Vitest dos 6 arquivos das 14 falhas na main (árvore 3c8942f = f10e322) e na rc1 (5e6656e) | Diagnóstico das 14 falhas (`qualidade/divergencia-testes-unitarios.md`) |
| Revisão de segurança do diff `origin/main...release/precision-ui-rc1` (feita por subagente, leitura de código) | — |

## Estado de PROD hoje (leitura de 04/12)

| Item | Valor |
|---|---|
| Contas ativas | 3 admin + 2 usuários |
| Conjuntos de chaves das 2 contas não-admin | A = `escala_fechamento, producao_real_apontamento, producao_real_apontamentos_realizados, producao_real_ocorrencias`; B = `ausencias_funcionarios` + as 3 de Produção Real |
| Contas sem Financeiro com Produtos, Previsão, Capacidade, Custo por hora, Histórico, Escala, Funcionários ou Importar | **0** |
| Flags | `escala_fechamento_fisico_modo`, `producao_real_modo` e `replanejamento_modo` = **desligado** (modo manual); `wip_modo` = **ativo** |
| Coluna de preço para `authenticated` | `produtos.valor_unitario`, `previsao_itens.valor_unitario`, `apontamentos_producao.valor_unitario_produto_vigente`, `historico.dados_novos`, `escala_plano_versoes.entrada` = **legíveis** (V15-4 não aplicada) |
| `calcular_custo_hora_operacao_vigente` | EXECUTE para `authenticated` = **sim** (R2 não aplicado) |
| `escala_wip_modo()` | ACL `{postgres=X, authenticated=X}`; **service_role = sem EXECUTE** |
| Reaberturas de período | 0 |
| Datas liberadas para regularização histórica | 05/11 e 06/11 (liberadas em 06/11). Ações: 33 inclusões em 05/11, 23 inclusões e 2 alterações em 06/11 |

## Matriz das sondas (banco local, hoje): fase A = PROD hoje / fase B = com V15-4 + R2

Legenda: `S` = leu valores; `0` = 0 linhas/valores; `X` = recusado pelo banco (42501). O teste registra só contagens.

| Via direta (fora do app) | sem perm. | só Capac. | só Custo/h | só Prev. | só Prod. | Hist. s/ Fin. | só Fin. | Operador B | Operador A | admin |
|---|---|---|---|---|---|---|---|---|---|---|
| P1 `produtos.valor_unitario` | S/X | S/X | S/X | S/X | S/X | S/X | S/X | S/X | S/X | S/X |
| P2 `previsao_itens.valor_unitario` | S/X | S/X | S/X | S/X | S/X | S/X | S/X | S/X | S/X | S/X |
| P3 preço congelado no apontamento | 0/X | 0/X | 0/X | 0/X | 0/X | S/X | 0/X | S/X | S/X | S/X |
| P4 jsonb do histórico com preço | S/X | S/X | S/X | S/X | S/X | S/X | S/X | S/X | S/X | S/X |
| P5 `escala_plano_versoes.entrada` | 0/X | 0/X | 0/X | 0/X | 0/X | 0/X | 0/X | 0/X | 0/X | S/X |
| V1 view `produtos_preco_venda` (por regra) | 0/0 | 0/0 | 0/0 | S/S | S/S | 0/0 | S/S | 0/0 | 0/0 | S/S |
| C1 custo/hora congelado no apontamento | 0/X | 0/X | 0/X | 0/X | 0/X | S/X | 0/X | S/X | S/X | S/X |
| C2 `calcular_custo_hora_operacao_vigente` | X/X | X/X | S/X | X/X | X/X | S/X | S/X | S/X | S/X | S/X |
| C3 custos em `obter_indicadores_producao` | recusa | recusa | recusa | recusa | recusa | **S/0** | recusa | recusa | recusa | S/S |
| F1 `fixed_costs.valor` | 0/0 | 0/0 | S/S | 0/0 | 0/0 | 0/0 | S/S | 0/0 | 0/0 | S/S |
| F2 `funcionarios.salario_base` | 0/0 | 0/0 | S/S | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | S/S |
| F3 faturamentos / F4 receitas | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | S/S | 0/0 | 0/0 | S/S |
| F5 `funcionario_custos.valor` | 0/0 | 0/0 | S/S | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | S/S |

"recusa" = `P0001 Usuário não tem permissão para consultar indicadores de produção`, a mesma nas duas fases.

Leitura da matriz:
- **Hoje, qualquer conta logada lê preço de venda pela API direta**, inclusive sem permissão. Isso inclui os 2 operadores de PROD.
- Com a V15-4, o preço fica só nas views e só para quem tem a regra.
- Os operadores leem hoje custo/hora congelado e a função de custo/hora; o R2 fecha isso.
- Salários, custos fixos, faturamento e receitas já estão protegidos hoje (RLS).
- No R2, o admin e o só Financeiro também perdem a função C2 direta. O app não a chama (pacote V15-4 §a.4).

---

## Itens

### 1. V15 e revogação final (V15-4)
- **Estado:** V15-1 em PROD (03/12). A V15-4 está pronta (`supabase/pendentes/20261203120100_…`) e **não aplicada**. A leitura de hoje confirma as colunas de preço ainda legíveis por `authenticated`.
- **Impacto:** exposição comercial do preço de venda, só leitura, pela API direta. Nenhuma tela mostra o preço a quem não deve; a proteção da tela é só visual.
- **Contas afetadas em PROD:** os **2 operadores** (e qualquer conta futura).
- **Evidência:** matriz P1–P5, fases A e B (hoje). Telas 197/198 idênticas com e sem V15-4, e operadores 60/60 (pacote, 04/12).
- **Causa:** o congelamento do preço lia a coluna com o usuário logado. A V15-1 levou a leitura para views e funções; falta revogar a coluna.
- **Correção existente:** `supabase/pendentes/20261203120100_seguranca_v15_4_revogacao_coluna_preco.sql`, com rollback em `supabase/rollbacks/`.
- **Dependências:** V15-1 e app V15 no ar (ok). Turno de 04/12 sem alertas: verificações 1 e 2 ok; **a das 16:30 ainda estava pendente** no `TURNO-V15-04-12.md`.
- **Risco de publicação:** baixo. Não muda tela. A reversão é de segundos e foi testada. Não aplicar com um app anterior à V15 no ar.
- **Recomendação:** aplicar fora do turno, depois de fechar o turno de 04/12, seguindo o pacote (§d).

### 2. R2 (custos operacionais só para Financeiro/Custo por hora)
- **Estado:** `sec/r2-custos-historico` 7c83c9c, **não aplicado**. Exige a V15-4 antes (o arquivo recusa sem ela).
- **Impacto:** custo/hora e custo operacional congelados (C1, C2) e custos nos indicadores e paradas (C3) chegam a quem tem Produção Real sem Financeiro.
- **Contas em PROD:**
  - **os 2 operadores**, pela API direta (C1, C2). Nenhuma tela deles mostra custo;
  - 0 contas "histórico sem Financeiro".
- **Evidência:** matriz C1–C3 (hoje): A = S e B = X/0. Testes 41/41 e 60/60 (pacote).
- **Causa:** as colunas e a função foram criadas antes da regra por perfil.
- **Risco de publicação:** baixo para os operadores (gravação idêntica, 60/60). Muda a tela do "histórico sem Financeiro": Paradas e Desvios passam a mostrar "N/A" ou perdem o custo (0 contas hoje).
- **Recomendação:** aplicar depois da V15-4 e de 1 turno estável. Exige a **decisão de negócio** de que custo é só de Financeiro/Custo por hora.

### 3. Proteção financeira por perfil (rede/API/RPC/tabela)
- **Estado:**
  - salários, custos fixos, custos por funcionário, faturamento e receitas estão **protegidos no banco** hoje (F1–F5: só Custo por hora, Financeiro e admin, por regra);
  - as RPCs de indicadores recusam quem não tem Histórico;
  - `calcular_valor_atribuido_operacao` devolve NULL a quem não vê preço;
  - as falhas restantes são P1–P5 (item 1) e C1–C3 (item 2).
- **Achados de tela já preparados:** E1 (Produtos), E2 (Previsão) e E2b (Capacidade) mostravam "R$ 0,00" ou margem 100% a quem vê o preço sem ver o custo. A correção está em `sec/v15-ajustes` 8ef7510, **não publicada**. Afeta 0 contas hoje.
- **O1:** Financeiro sem Custo por hora vê o custo de funcionários "R$ 0,00". Afeta 0 contas hoje. É decisão de negócio.
- **Redesign (rc1):** em Custos, Faturamento e BI, quem não tem Financeiro vê "—" com aviso. Em Capacidade, Produtos e Previsão a regra é mais restrita que na main (revisão de diff abaixo).
- **Recomendação:**
  - publicar `sec/v15-ajustes` (só tela) antes ou junto da V15-4;
  - decidir O1.

### 4. Acesso direto por URL às telas legadas (PV1)
- **Estado:** as abas `custos`, `funcionarios`, `faturamento`, `bi` e `importar` do monólito **não têm bloqueio de página**. O menu esconde, mas `/?aba=…` abre a tela.
- **Impacto:** os dados ficam protegidos pelo banco (F1–F5 = 0 para quem não tem a chave, hoje). Os formulários aparecem, mas a gravação é recusada pela RLS (etapa 3).
  - **main:** a tela mostra "R$ 0,00" e listas vazias, o que engana mas não vaza;
  - **rc1:** mostra "—" com aviso.
- **Contas em PROD:** 2 operadores conseguem abrir as telas, mas não recebem dados.
- **Evidência:** `fase7/INVENTARIO-25-MODULOS.md` PV1 e `frente-c-financeiro.md` (anteriores). Sondas F1–F5 de hoje.
- **Correção existente:** nenhuma. Seria colocar `AcessoNegado` com a mesma chave do menu (só apresentação, ~5 condições).
- **Risco de publicação:** muito baixo.
- **Recomendação:** fazer. É barato e elimina a "tela fantasma". Precisa do aval do usuário porque muda o que um perfil vê.

### 5. Perfil exclusivo "Custo por hora"
- **Estado:** por regra, lê salários, custos fixos e custos por funcionário (F1, F2, F5 = S). Não lê faturamento nem receitas. Hoje executa a função de custo/hora (C2); o R2 a revoga, e a tela Custo por hora calcula no navegador, sem perda (pacote §6).
- **Ponto pendente:** na aba Custos mensais da rc1, este perfil vê "—" (antes via os valores dos custos fixos, que a RLS libera a ele). Os carregamentos globais de `funcionarios`/`fixed_costs` são um risco aceito (O2).
- **Contas em PROD:** 0.
- **Recomendação:** "—" na aba Custos (recomendado: a aba é do Financeiro). Valores, se o usuário preferir, é uma troca de condição só de tela.

### 6. Perfis exclusivos Produtos, Previsão e Capacidade (inclui F1)
- **Estado:**
  - Produtos e Previsão leem o preço **pela view, por regra**. Não leem custo (F1–F5 = 0). Na tela da main sofrem E1/E2, corrigidos em `sec/v15-ajustes`;
  - Capacidade: 0 preço pela view. **Hoje lê o preço pela coluna (P1/P2)**, o que a V15-4 fecha.
- **F1 (reexecutado hoje):** `upsert_previsao_semana` só com as máquinas indisponíveis (a chamada exata da tela de Capacidade):

  | Perfil | Resultado |
  |---|---|
  | só Capacidade | **42501 (recusado)** |
  | Capacidade + Previsão | aceito |
  | só Previsão | aceito |
  | admin | aceito |

  Causa: a RLS de `previsao_maquinas_indisponiveis` (etapa 3) exige `previsao`, e a RPC é *invoker*. A tela mostra o botão e a gravação falha.
- **Contas em PROD:** 0.
- **Correção existente:** nenhuma. São duas opções (decisão):
  - (a) dar `capacidade` na RLS dessa tabela (amplia a escrita: quem só tem Capacidade passa a alterar a disponibilidade usada pela Previsão e pela Escala);
  - (b) esconder ou desabilitar o interruptor na tela sem `previsao` (não amplia nada).
- **Recomendação:** (b). Corrigir a tela, não a permissão.

### 7. Edição de apontamentos históricos (operador editou 06/11 M3 sem REABRIR)
- **Regra no código:** a trava de período confirmado é o trigger `escala_trg_apontamento_fechamento_alteracao` (migration `20261113100000`, linhas 43–53). Ela só age quando **`escala_fechamento_fisico_modo = 'ativo'`**.
- **Em PROD a flag está `desligado`** desde o modo manual (08/11). Por isso **a trava não existe hoje**, para nenhuma data.
- **Reexecutado hoje (banco local):**

  | Situação | Resultado |
  |---|---|
  | Fechamento físico desligado: `editar_apontamento_producao` em 06/11 m3 e 20/10 m1 | **ACEITO** para os 2 operadores e para o histórico sem Financeiro |
  | Fechamento físico desligado: **UPDATE direto** na tabela pela API (1 linha) | **ACEITO** para os 2 operadores, **sem histórico**. É o resíduo R1/PV6 da RLS de escrita |
  | Fechamento físico ligado (só no teste) | 06/11 m3 → **recusado** (`FECHAMENTO_PERIODO_EM_FECHAMENTO … reabrir o período`); 20/10, que não tem fechamento, → aceito |

- **Não é efeito da regularização histórica:**
  - a regularização é outra função (`apontamento_regularizacao_historica`), com datas liberadas (05/11 e 06/11) e auditoria própria;
  - `editar_apontamento_producao` não consulta essas datas;
  - 06/11 estar liberado é coincidência: 20/10, que não está liberado, também é aceito.
- **Sem prazo de edição:** o núcleo da função não tem limite de idade (`20260917100000`, só valida motivo, produto, funcionário e quantidades).
- **Uso real em PROD (45 dias):**
  - não-admin: 33 edições, todas no mesmo dia do apontamento, e 23 exclusões (já auditadas: 04 e 05/11, função oficial);
  - admin: 22 no mesmo dia e 2 com 3 ou mais dias;
  - 06/11: 2 edições do m1 por admin em 19/11; **0 edições de operador em 06/11 m3**.
- **Impacto:** risco de integridade, não de vazamento. Um operador pode alterar a produção de qualquer dia passado, sem reabertura. Pela RPC fica histórico; pelo UPDATE direto, **sem histórico**.
- **Contas em PROD:** 2 operadores (mais admins, por desenho).
- **Correção existente:** nenhuma. Opções (decisão):
  - (a) trava por idade (ex.: até D-1, ou período confirmado mesmo no modo manual) independente da flag;
  - (b) revogar o UPDATE direto e deixar só as RPCs, que fecham o R1;
  - (c) aceitar e monitorar pelo histórico.
- **Recomendação:** (b) como segurança, com teste dos fluxos de tela que ainda gravam direto. (a) é regra de negócio e precisa do usuário.

### 8. Receita por peça varia entre carregamentos (`economico.ts:183`)
- **Causa (confirmada hoje):** `receitaPorPeca = produzindo.find(ap => ap.produtoValorUnitario !== null)?.produtoValorUnitario`, ou seja, o preço do **primeiro** apontamento da lista.
  - O comentário diz "join ao vivo", mas desde `20260903190000` o valor é o **preço congelado por apontamento**, que muda quando o preço do produto muda.
  - `obter_indicadores_producao__nucleo` **não tem ORDER BY** (conferido hoje no catálogo). O "primeiro" depende da ordem física e muda entre consultas.
- **Contas e dados em PROD:** **3 produtos** têm mais de um preço congelado nos apontamentos (os mesmos 3 nos últimos 30 dias).
- **Quem vê:** só quem vê preço (admin, Financeiro).
- **Impacto:** a receita por peça, a margem e a margem/hora de Economia oscilam entre carregamentos para esses 3 produtos. É funcional e não envolve segurança.
- **Correção existente:** nenhuma. Opções:
  - receita = Σ(qtd boa × preço congelado) / Σ qtd boa (média ponderada, a mais fiel);
  - ou "último preço por data".

  Muda número exibido: precisa de aprovação e de golden.
- **Recomendação:** média ponderada, com teste. Tarefa separada.

### 9. Ordenação não determinística em empates (Desvios/Paradas/Funcionários/Validação)
- **Causa:** as ordenações não têm critério final de desempate e partem de listas sem ordem garantida (RPC sem ORDER BY e `Map` montado nessa ordem). Exemplos na main:
  - `desvios/prioridade.ts:29-37`: severidade → recência → impacto → persistência, sem id;
  - `desvios/deteccao.ts:80`;
  - `paradas/calculations.ts:377, 463, 554, 601, 807`;
  - `paradas/components/DrillDownParadasLista.tsx:75`, que também ordena o array original no lugar;
  - `funcionarios/cobertura.ts:40`;
  - `validacao-previsao/components/RecursosEEvidencias.tsx:31`, que faz `.sort` direto na prop, mutando o resultado.
- **Impacto:** em empate, a ordem (e o "top N") pode mudar entre carregamentos. Não é segurança.
- **Recomendação:** desempate final por nome e id e cópia antes do `.sort`. Mudança pequena, com teste. Tarefa separada, sem urgência.

### 10. Tolerância de arredondamento da Capacidade
- **Estado:** o `Math.floor` recebe `624.9999999999999` e perde 1 peça em cerca de 4% das configurações (759 de 18.000). Prova em `qualidade/arredondamento-possivel.md` (02/12, não refeita). O PR #34 já corrigiu o caso 14 (624 → 625) na main.
- **Pendente:** o selo "Sobrecarga" no 100% exato ("34,9 h de 34,9 h") vem da comparação sem tolerância no motor.
- **Correção proposta:** helper `pecasInteiras(x) = Math.floor(x + 1e-9)` nos 5 a 6 pontos listados. Na simulação, 0 golden muda (74/74).
- **Risco:** baixo; é código de motor protegido e exige autorização.
- **Recomendação:** aprovar a tolerância A (1e-9), com o mesmo padrão já usado na Escala.

### 11. As 14 falhas unitárias
- **Reexecutado hoje (6 arquivos):** main (árvore = f10e322) **14 falhas / 122 ok**; rc1 (5e6656e) **14 / 122**. São as mesmas 14 (relatórios 4, evals 2, Produção Real 8).
- `d235df5` e `021f89a` (só testes) **não estão** na main nem na rc1 (`git merge-base --is-ancestor`): existem só em `chore/precision-ui-fase0`.
- **Recomendação:** um PR só de testes com os 2 commits, para zerar as 14. Antes, confirmar o caso 14 = 625 (é o correto, ver item 10).

### Extra. `escala_wip_modo` sem EXECUTE para service_role
- **Reexecutado hoje:**
  - PROD: ACL `{postgres=X, authenticated=X}`, service_role sem EXECUTE;
  - banco local: chamada como service_role → **42501**; como admin → `ativo`.
- **Impacto:** `/api/escala/wip` (GET, service_role) ignora o erro e responde `modoWip:false` com `wip_modo = ativo` em PROD. Os limites de WIP não são aplicados nessa consulta. Não afeta lançamento nem preço.
- **Correção:** `grant execute on function public.escala_wip_modo() to service_role;` (1 linha, não restringe ninguém).
- **Recomendação:** aplicar com autorização, em migration própria. Risco muito baixo.

---

## Revisão de segurança do diff `origin/main...release/precision-ui-rc1` (redesign)

Diff de 342 arquivos, nenhum em `supabase/`, `src/app/api/` ou `src/lib/permissoes.ts`. Leitura de código feita hoje (subagente). Achados:

| # | Severidade | Onde (rc1) | Achado |
|---|---|---|---|
| D1 | nenhum | `src/components/shell/navegacao/mapa.ts:57-97`, `Sidebar.tsx` | O menu passou a ser montado por mapa, com as mesmas chaves (custos, faturamento e bi = `financeiro`; horaEmpresa = `custo_hora`; validação = `previsao` e `producao_real_historico`; usuários e importar = admin). `mapa.test.ts` compara com a lógica antiga em 65.536 combinações. |
| D2 | nenhum | `ApontamentosRealizadosPage.tsx:390-391`, `ProducaoRealPainelPage.tsx:756-757` | Excluir (`producao_real_historico`) e REABRIR (`escala_fechamento`) estão iguais à main. `AcessoNegado` foi mantido em Custo por hora (145/169), Indicadores (254/278) e usuários/importar (`SittechApp.tsx:2159/2165`). |
| D3 | nenhum | todo `src/` | Nenhuma leitura nova ao Supabase (`.from(`/`.rpc(`/`select('*')`). Nenhum uso das colunas de preço. |
| D4 | positivo | `SittechApp.tsx:1277-1839`, `CapacidadeSemanalPage.tsx:320-322`, `ProdutosPage.tsx:244-247`, `PrevisaoSemanalPage.tsx:64-68,734` | Mais restrito que a main: "—" com aviso sem Financeiro; lucro/hora exige preço e margem. |
| D5 | informativo | `src/app/dev/precision-ui/page.tsx:11-13` | O catálogo tem `notFound()` em produção. Os dados são sintéticos e não há import de supabase (garantido por `independencia.test.ts`). |
| D6 | baixa (já na main) | `previsao/components/ItensPrevistos.tsx:134,186` | `formatBRL(quantidade*valorUnitario)` não testa `precoOculto`. A tela já exige `previsao`, que vê preço por regra. Se a view falhar, aparece "R$ 0,00". |
| D7 | baixa (já na main) | Indicadores/Produtividade | "Custo médio/peça boa" para Histórico sem Financeiro. Os dados vêm do banco; quem fecha é o **R2** (item 2). |
| D8 | informativo | `e2e-producao/referencia/r1..r5/*.json` | Referências versionadas com valores em R$ e nomes de produtos e máquinas, vindos da cópia anonimizada. Não há nomes de pessoas, JWT, chaves nem senhas; os e-mails são `@e2e.invalid`. Há caminhos locais `C:/dev/...` nos testes. Avaliar se essas referências devem ir para a main. |
| D9 | nenhum | `ModaisEscala.tsx:23-26,68-71`, `EscalaProducaoPage.tsx:264-383`, `SittechApp.tsx:1340-1343,1435-1438,1702-1703` | As travas de duplo envio foram mantidas. "Aplicar simulação" e as exclusões sem confirmação seguem como na main. |

**Conclusão do diff:** nenhuma permissão foi afrouxada, nenhuma checagem removida e nenhum dado novo exposto. A rc1 não depende da V15-4 nem do R2 (não lê as colunas revogadas).

## Ordem recomendada

| Ordem | Ação | Por quê |
|---|---|---|
| 1 | `sec/v15-ajustes` (só tela) | Independente do banco e sem risco |
| 2 | V15-4 | Fecha o preço na API para os 2 operadores |
| 3 | Grant `escala_wip_modo` → service_role | 1 linha; corrige um defeito ativo |
| 4 | R2 | Precisa da decisão de negócio |
| 5 | PR só de testes (`d235df5`, `021f89a`) | Zera as 14 falhas |
| 6 | Revogar o UPDATE direto em `apontamentos_producao` (item 7b) | Exige teste dos fluxos de tela |
| 7 | Itens de tela (F1b, PV1) | Juntos com o redesign |
| 8 | Itens funcionais (8, 9, 10) | Tarefas separadas |

## Decisões do usuário

1. Autorizar a V15-4 (depois de fechar o turno de 04/12).
2. R2: custo operacional só para Financeiro e Custo por hora?
3. Edição de apontamento antigo: deve haver limite (ex.: só até o dia seguinte, ou exigir REABRIR mesmo no modo manual)? E autorizar fechar o UPDATE direto?
4. PV1: bloquear as telas legadas pela URL?
5. Só Custo por hora na aba Custos: "—" ou valores?
6. F1: esconder o interruptor (recomendado) ou dar escrita à Capacidade?
7. Tolerância 1e-9 na Capacidade; fórmula da receita por peça (média ponderada); desempate estável.
8. Financeiro sem Custo por hora (O1).
9. Grant `escala_wip_modo` e PR só de testes.

## Arquivos

- `docs/precision-ui/fase8/FRENTE-G-SEGURANCA.md` (este)
- `docs/precision-ui/fase8/seguranca/prod-leitura-frente-g.sql`: leitura de PROD, somente leitura
- `docs/precision-ui/fase8/seguranca/criar-sittech-seg-f8.sh`: monta o banco local
- `docs/precision-ui/fase8/seguranca/frente-g-sondas.test.sql`: sondas; termina em ROLLBACK; trava de nome de banco
