# Pacote para autorização da V15-4 (revogação da coluna de preço) — 04/12/2026

**Nada foi aplicado em PROD, DEV ou Preview.** Sem push, PR, merge ou deploy.
PROD foi lido só por `prod-leitura.ps1` (somente leitura):
- permissões e uso dos operadores, sem nomes nem valores;
- impressão de segurança.

Tudo o mais rodou num banco local descartável, já apagado.

## Resumo para decisão

| Pergunta | Resposta | Prova |
|---|---|---|
| PROD está no estado esperado para receber a V15-4? | **Sim.** A impressão de PROD hoje é igual à esperada "V15-1": 0 diferenças em 1327 itens. | §d.0 |
| O que a V15-4 fecha? | Hoje **qualquer conta logada**, até sem permissão, lê o preço de venda pela API direta, fora das telas: produtos, itens da previsão, preço congelado do apontamento, histórico em jsonb e entrada da Escala. Com a V15-4, todas essas vias passam a ser **recusadas pelo banco**. | §a |
| Alguma tela muda? | **Não.** Com o app de PROD (f10e322), as telas dos 11 perfis ficaram iguais antes e depois. A única diferença foi um texto com o relógio. Nenhum erro novo na rede, 0 × 5xx. | §a.3 |
| O preço continua congelado nos novos lançamentos? | **Sim.** É idêntico antes e depois (mesmo md5 de preço e custos congelados). | §b |
| Os operadores continuam apontando? | **Sim.** Fluxos: 16/16 em (ii) e também com o R2. | §c |
| Dá para desfazer? | **Sim**, com uma transação de segundos. A reversão foi testada no isolado: catálogo idêntico ao de hoje, 0 diferenças. | §d |

---

## Como foi feito

| Item | Valor |
|---|---|
| App | `origin/main` **f10e322** (= PROD), worktree temporário `.worktrees/pacote-v15-4`, `next dev` em 127.0.0.1:**3100** |
| Borda | gateway local **54321** → PostgREST **54331** (só o banco abaixo) |
| Banco | `sittech_e2e_v15d` = cópia de `sittech_isolado`, **anonimizada** (mesmo `anonimizar.sql` de antes), + perfis sintéticos + migrations de f10e322: etapas 1–3 + **V15-1**. Na fase (ii) entra a **V15-4 lida de `supabase/pendentes/`** de f10e322. Foi recriado do zero em cada fase e apagado no fim. |
| Fases | **(i)** estado de PROD hoje (V15-1); **(ii)** V15-1 + V15-4; **(ii+R2)** V15-1 + V15-4 + R2 (`sec/r2-custos-historico` 7c83c9c). Depois veio a reversão R2 → V15-4 no mesmo banco. |
| Perfis | Os 9 pedidos: só Produtos, só Previsão, só Capacidade, só Escala, só Apontamento, histórico sem Financeiro, sem permissão, Financeiro, Admin. Mais os **2 operadores** (`usuario1`/`usuario2`), com chaves **idênticas** às dos 2 operadores reais de PROD (conferido). |
| Telas | Playwright, 18 rotas por perfil (todas as telas do app, exceto `/dev/*`). Texto varrido por "R$", "R$ 0,00", margem 100%, lucro, rentabilidade, equilíbrio, meta de faturamento e o aviso de valores ocultos. |
| Rede | Todas as respostas REST/RPC/`/api` capturadas e varridas por chaves de preço (`valor_unitario`, `valor_unitario_produto_vigente`, `valor_atribuido_operacao`, `produto_valor_unitario`, `receita*`…) e de custo/financeiro (`custo*`, `margem*`, `lucro*`, `salario*`, `faturamento*`, tabelas de custos com linhas). |
| Banco direto | Com o **token de cada perfil**, 23 chamadas diretas à API (REST/RPC), fora do app: colunas de preço, `select=*`, embed, views de preço, jsonb de histórico/regularização, `escala_*.entrada`, salários, custos, faturamento, receitas e 4 RPCs financeiras. Saída sem valores: status + nº de linhas + nº de valores não nulos. |
| Saída | Nenhum valor foi gravado em arquivo versionado. O texto das telas (com números da cópia) ficou só na pasta de rascunho e foi apagado. |

---

## a) Matriz dos 9 perfis (+ 2 operadores)

### a.1 Telas e rede do app — iguais em (i) e (ii)

Legenda:
- ✅ = nada financeiro;
- 📋 = por regra (preço para Produtos/Previsão/Financeiro; painel financeiro para Financeiro/Admin);
- ⚠️ = achado já conhecido, corrigido em `sec/v15-ajustes` (não depende da V15-4).

| Perfil | Telas que abre (das 18) | Texto da tela | Rede do app (preço) | Rede do app (custo/financeiro) |
|---|---|---|---|---|
| Admin | 18 | tudo (esperado) | views de preço, valor atribuído, preço nos indicadores | salários, custos fixos, faturamento, custos dos indicadores/paradas |
| Financeiro | Início (painel financeiro) | 📋. ⚠️ O1: 3× "R$ 0,00" de custo de funcionários; Financeiro sem Custo por hora não lê salários (decisão de negócio pendente) | 📋 só pelas views | 📋 custos fixos, faturamentos |
| Só Produtos | Início (aviso), Produtos | ⚠️ **E1**: 26× "R$ 0,00", 4× margem 100%, lucro/hora | 📋 só `produtos_preco_venda` | ✅ 0 |
| Só Previsão | Início (aviso), Previsão | ⚠️ **E2**: "Meta de faturamento" com 4× "R$ 0,00" | 📋 views de preço | ✅ 0 |
| Só Capacidade | Início (aviso), Capacidade | ✅ 0 "R$", aviso | ✅ 0 | ✅ 0 |
| Só Escala | Início (aviso), Escala | ✅ 0 "R$" | ✅ 0 | ✅ 0 |
| Só Apontamento | Produção Real | ✅ 0 "R$" | ✅ 0 | ✅ 0 |
| Histórico sem Financeiro | Visão geral, Indicadores, Funcionários, Paradas, Desvios | preço/receita/margem ocultos com aviso; 1 "R$" (texto explicativo) | ✅ 0 | ⚠️ **E4**: custos em `obter_indicadores_producao` e `obter_paradas_producao` (fecha só com o **R2**, ver a.4) |
| Sem permissão | nenhuma (aviso de sem acesso) | ✅ | ✅ 0 | ✅ 0 |
| Operador (usuario1: Ausências) | Produção Real, Apontamentos, Ausências | ✅ | ✅ 0 | ✅ 0 |
| Operador (usuario2: Fechamento) | Produção Real, Apontamentos | ✅ | ✅ 0 | ✅ 0 |

Observações:
- A TV (`/escala-producao/tv`) abre para todos e mostra 0 "R$".
- Os erros de rede são os mesmos nas duas fases e todos preexistentes:
  - 400 em `obter_apontado_real_previsao_por_semana`;
  - 403 em `/api/escala/fechamento/postos` para quem não tem Fechamento.
- 0 × 5xx em todos os perfis.

### a.2 Acesso DIRETO ao banco com o token do perfil (fora do app) — onde a V15-4 age

"✔ lê" = recebeu valores. "42501" = recusado pelo banco. "0" = 0 linhas (RLS da view).

| Via (REST/RPC direto) | (i) hoje — quem lê | (ii) com V15-4 — quem lê |
|---|---|---|
| `produtos.valor_unitario`, `produtos?select=*` | **os 11 perfis**, inclusive sem permissão, Capacidade, Escala e operadores | **ninguém** (42501, inclusive o admin, que passa a ler pelas views) |
| embed `apontamentos_producao→produtos(valor_unitario)` | admin, só Apontamento, histórico, operadores | ninguém (42501) |
| `previsao_itens.valor_unitario` | **os 11 perfis** | ninguém (42501) |
| `apontamentos_producao.valor_unitario_produto_vigente` | admin, só Apontamento, histórico, **operadores** | ninguém (42501) |
| `apontamento_producao_historico.dados_anteriores/dados_novos` (preço congelado em jsonb) | **os 11 perfis** | ninguém (42501) |
| `apontamento_regularizacao_historica.anterior/novo` | admin | ninguém (42501) |
| `escala_plano_versoes.entrada`, `escala_sombra_decisoes.entrada/entradas` (preço na entrada do motor) | admin, **só Escala** | ninguém (42501) |
| views `produtos_preco_venda` / `previsao_itens_preco_venda` / `apontamentos_producao_preco_venda` | por regra: admin, Financeiro, Produtos (produtos), Previsão (produtos + itens) | **iguais a (i)**; os demais recebem 0 linhas |
| `calcular_valor_atribuido_operacao` | admin, Financeiro (os demais recebem NULL) | igual |
| salários, `funcionario_custos`, `fixed_costs`, faturamentos, receitas | admin, Financeiro (custos fixos/faturamento/receitas) | igual (a V15-4 não mexe) |
| custos congelados do apontamento (3 colunas) | admin, só Apontamento, histórico, **operadores** | igual → fecha só com o **R2** |
| `calcular_custo_hora_operacao_vigente` (RPC) | admin, Financeiro, só Apontamento, histórico, **operadores** | igual → fecha só com o **R2** |
| `obter_indicadores_producao` / `obter_paradas_producao` (custos) | admin, histórico | igual → **R2** deixa os custos NULL para o histórico sem Financeiro/Custo por hora |

Resumo por perfil, com valor financeiro pela API direta fora do que é por regra:

| Perfil | (i) hoje | (ii) V15-4 |
|---|---|---|
| Só Produtos / Só Previsão | preço pela tabela, itens, jsonb (por regra veriam pelas views) | só as views (por regra) |
| Só Capacidade / Só Escala / Sem permissão | **preço** (produtos, itens, jsonb; Escala também a entrada do motor) | **nada** |
| Só Apontamento / Operadores | **preço** (5 vias) + custos congelados + função custo/hora | só custos congelados + função custo/hora (**R2**) |
| Histórico sem Financeiro | **preço** (5 vias) + custos (colunas, função, indicadores, paradas) | só custos (**R2**) |
| Financeiro | preço pela tabela (por regra) + custos fixos/faturamento | preço só pelas views; resto igual |
| Admin | tudo | tudo, com o preço pelas views (o app já lê assim) |

### a.3 Telas (i) × (ii) com o app de PROD

- **197 de 198 telas idênticas** (11 perfis × 18 rotas).
- A única diferença foi em "Validação da previsão" do admin: o texto "Tempo restante desta semana: x h" muda com o relógio entre as duas capturas.
- Nenhum "R$", "R$ 0,00", margem ou lucro apareceu ou sumiu.
- Rede: mesmas rotas, mesmos 4xx, 0 × 5xx. As respostas com preço só vêm das views, para os mesmos perfis.

### a.4 Com o R2 também (V15-1 + V15-4 + R2) — 5 perfis

Perfis: admin, histórico sem Financeiro, só Apontamento e os 2 operadores.
- API direta:
  - só Apontamento, histórico e operadores: **nenhum valor financeiro**;
  - admin: igual, menos as 3 colunas de custo e a RPC de custo/hora, que ele não usa direto (o app recebe pelos indicadores).
- Telas:
  - operadores e só Apontamento: 18/18 idênticas;
  - admin: 17/18 (a mesma diferença de relógio);
  - histórico sem Financeiro: Paradas mostra "N/A" no lugar do custo em R$, e Desvios perde os desvios de custo. Esse é o efeito pretendido do R2.
- Rede do histórico sem Financeiro: 0 chave de custo (antes eram 9 respostas).

---

## b) Preço congelado: igual em (i) e (ii)

| Fase | Novos apontamentos de produção (fluxos e2e) | Preço congelado = preço do produto | Preço nulo | md5 (preço, custo/h, custo op., custo un.) |
|---|---|---|---|---|
| (i) V15-1 | 2 | 2/2 | 0 | `1ad78119…`, `6ec86d3e…` |
| (ii) V15-1 + V15-4 | 2 | 2/2 | 0 | **`1ad78119…`, `6ec86d3e…` (idênticos)** |
| (ii) + R2 | 2 | 2/2 | 0 | **idênticos** |

Notas:
- Os 2 custos/hora diferem entre si porque o fluxo "Custos mensais" altera um custo fixo entre o lançamento do desktop e o do tablet. É o comportamento esperado: o valor fica congelado no momento do lançamento.
- Teste SQL `r2/02_r2_operadores.test.sql` (§c):
  - gravações byte a byte iguais (V15-1 × V15-1+V15-4+R2), em todas as colunas, inclusive `valor_unitario_produto_vigente` e `custo_hora_operacao_vigente`;
  - 3/3 apontamentos de produção de cada operador com preço e custo/hora não nulos.

## c) Operadores continuam apontando

### c.1 O que os 2 operadores reais fazem (PROD, leitura de 04/12, últimos 30 dias)

| | Operador A | Operador B |
|---|---|---|
| Chaves | `escala_fechamento`, `producao_real_apontamento`, `producao_real_apontamentos_realizados`, `producao_real_ocorrencias` | `ausencias_funcionarios`, `producao_real_apontamento`, `producao_real_apontamentos_realizados`, `producao_real_ocorrencias` |
| Financeiro / Custo por hora / Histórico | não / não / não | não / não / não |
| Telas | Produção Real (lançar), Apontamentos (realizados), fechamento de período | Produção Real, Apontamentos, Ausências |
| Uso real | 1418 lançamentos com produção, 1024 sem produção, 40 edições, 8 fechamentos de período, 2 paradas no apontamento | 13 ausências registradas, 5 atrasos encerrados, 10 edições de ausência |
| Não usados em 30 dias | retroativo, ocorrência de máquina, exclusão, reabertura | idem |

PROD tem 5 contas: 3 admin + estes 2.

### c.2 Fluxos pela tela (e2e da Fase 0, app f10e322)

**16/16 em (i), 16/16 em (ii), 16/16 em (ii)+R2.** Os 3 pulados são, por desenho, repetições de tablet.

1. registrar apontamento com refugo (retroativo) grava produção e refugo (desktop e tablet);
2. excluir apontamento: supervisão sem "histórico" não vê o botão e o servidor recusa;
3. excluir apontamento: o administrador exclui;
4. push de ocorrência chega ao servidor (nada sai da máquina);
5. Custos mensais: abre e mostra os custos (admin);
6. Custos mensais: edição e custo pontual gravam;
7. Custos mensais: perfil sem Financeiro não recebe custos;
8. Escala: gerar pela tela;
9. Escala: regerar de forma consistente;
10. Escala: PDF da escala planejada;
11. fechamento de período (API do Apontamento): perfil com permissão × sem permissão;
12. reabrir período: pré-condição (período CONFIRMADO);
13. reabrir período: supervisão sem `escala_fechamento` é recusada e recebe orientação;
14. reabrir período: perfil com `escala_fechamento` reabre e a correção é gravada com histórico;
15. reabrir período, no servidor: 403 sem permissão, admin autorizado.

### c.3 Prova no banco com perfil idêntico — `supabase/tests/seguranca/r2/02_r2_operadores.test.sql`: **60/60**

O teste usa uma cópia isolada (migrations de f10e322 = PROD).
- Fase A: V15-1.
- Fase B: aplica **V15-4 (de `supabase/pendentes/`) + R2**.
- Cada operador roda, **como ele mesmo** (papel `authenticated` + JWT), em savepoint desfeito:
  - S1 retroativo com refugo e parada;
  - S2 retroativo sem produção;
  - S3 lançamento em tempo real;
  - S4 sem produção em tempo real;
  - S5 editar com troca de produto (recongela preço e custo);
  - S6 converter sem produção em produção;
  - S7 editar sem produção;
  - S8/S9 abrir/encerrar ocorrência;
  - A1–A4 registrar/editar ausência e abrir/encerrar atraso;
  - leituras de Realizados (o `select` exato da tela, com embeds), painel, ausências, ocorrências, paradas do apontamento, período atual e cadastros.

Resultados:
- **Gravações e leituras idênticas** antes × depois, para os 2 operadores (todas as colunas, inclusive preço e custo/hora congelados).
- Operador B: 13/13 aceitos. Operador A: 9/9 aceitos; ausência recusada por falta da chave, igual a hoje.
- **Não confundir ocultação com proteção:** a prova vem de consulta direta como o operador:
  - hoje ele lê 4291 custos congelados, 3 custos/hora pela função, 20 preços de produto, 162 de previsão, 4291 preços congelados e 192 linhas de histórico com jsonb;
  - depois: **42501** em todas essas vias, inclusive `select=*` de produtos, regularização e entrada da Escala;
  - views de preço: 0 linhas;
  - colunas de trabalho do apontamento continuam legíveis (6587 = 6587).
- Controle negativo: a leitura "trechos de ocorrência" (tela Paradas do histórico) é recusada antes e depois, igual, porque não é tela deles.
- A reversão R2 → V15-4 dentro do teste volta ao catálogo de hoje (0 diferenças).

Para rodar de novo (WSL): `bash supabase/tests/seguranca/r2/executar-02.sh`. O script cria e apaga o banco sozinho. Também rodou o `r2/01_r2_custos.test.sql`: **41/41**.

---

## d) Procedimento (comandos do runbook; V15-4 lida de `supabase/pendentes/`)

Variáveis (PowerShell):
```powershell
$SEG = "C:\dev\sittech-app\.worktrees\precision-ui-fase0\supabase\tests\seguranca"
$BR  = "C:\dev\sittech-app\.worktrees\feat-v15\supabase"   # 3c8942f = mesma árvore de origin/main f10e322 (conferido: 0 diferenças em supabase/)
```

**d.0 Antes (somente leitura)**
1. Estado de PROD = V15-1. Comparar as linhas `pol|grant|exec|fn|view|trg` com `$SEG\esperado-prod\apos-v15-1.txt`; esperado **0 diferenças em 1327 itens**:
   ```powershell
   & powershell -NoProfile -ExecutionPolicy Bypass -File C:\dev\ferramentas\prod-leitura.ps1 -Arquivo "$SEG\impressao-seguranca.sql" -SoValores > prod-antes-v15-4.txt
   ```
   Feito hoje às ~11:00: **0 diferenças em 1327 itens.**
2. Turno de 04/12 sem falhas: §e deste documento e runbook §3.
3. Operação encerrada. Seguir só com 0 gravações em 30 min, 0 eventos da Escala pendentes e 0 sessões:
   ```powershell
   & powershell -NoProfile -ExecutionPolicy Bypass -File C:\dev\ferramentas\prod-leitura.ps1 -Arquivo "$SEG\v15\runbook\01-checar-atividade.sql" -SoValores
   ```

**d.1 Backup**
```powershell
& powershell -NoProfile -ExecutionPolicy Bypass -File C:\dev\ferramentas\prod-executar.ps1 -Acao backup -Pasta C:\dev\backups-prod\antes-v15-4-preco-AAAAMMDD-HHMM
```

**d.2 Aplicar** (transação única; recusa sozinha se a V15-1 não estiver aplicada):
```powershell
& powershell -NoProfile -ExecutionPolicy Bypass -File C:\dev\ferramentas\prod-executar.ps1 -Acao arquivo -Arquivo "$BR\pendentes\20261203120100_seguranca_v15_4_revogacao_coluna_preco.sql"
```
Depois, no git: mover o arquivo de `supabase/pendentes/` para `supabase/migrations/` (PR à parte).

**d.3 Impressão esperada**

1. Impressão geral, comparada com o esperado:
   ```powershell
   & powershell -NoProfile -ExecutionPolicy Bypass -File C:\dev\ferramentas\prod-leitura.ps1 -Arquivo "$SEG\impressao-seguranca.sql" -SoValores > prod-apos-v15-4.txt
   # comparar (pol|grant|exec|fn|view|trg) com $SEG\esperado-prod\apos-v15-1-v15-4.txt  → 0 diferenças em 1327 itens
   ```
   Em relação a hoje mudam **14 linhas**: sai o `S` de tabela em 7 tabelas, que vira privilégio por coluna.
2. Privilégio por coluna:
   ```powershell
   & powershell -NoProfile -ExecutionPolicy Bypass -File C:\dev\ferramentas\prod-leitura.ps1 -Arquivo "$SEG\v15\runbook\03-impressao-colunas-v15.sql" -SoValores
   # comparar com $SEG\esperado-prod\apos-v15-1-v15-4-colunas.txt (novo, 19 linhas)
   ```
   - `false` em `produtos.valor_unitario`, `previsao_itens.valor_unitario`, `apontamentos_producao.valor_unitario_produto_vigente`, `apontamento_producao_historico.dados_anteriores/dados_novos`, `apontamento_regularizacao_historica.anterior/novo`, `escala_plano_versoes.entrada` e `escala_sombra_decisoes.entrada/entradas`;
   - `true` nas outras 9.
3. Smoke de leitura:
   ```powershell
   & powershell -NoProfile -ExecutionPolicy Bypass -File C:\dev\ferramentas\prod-leitura.ps1 -Arquivo "$SEG\v15\runbook\02-smoke-leitura-v15.sql" -SoValores
   ```
   Esperado:
   - coluna `produtos.valor_unitario` → `ERRO 42501` para admin e operador;
   - views iguais às de hoje (admin com 20 produtos; operador com 0);
   - apontamentos de 7 dias legíveis para os dois.
4. Diferença diferente de 0, ou erro → **d.5 (reverter)**.

**d.4 Turno seguinte:** checklist do runbook §3 (`04-turno-validacao.sql`, `acompanhar-autorizacao.ps1`, logs sem `42501` de perfil legítimo).

**d.5 Reversão** (transação única, segundos, sem mexer em dados):
```powershell
& powershell -NoProfile -ExecutionPolicy Bypass -File C:\dev\ferramentas\prod-executar.ps1 -Acao arquivo -Arquivo "$BR\rollbacks\20261203120100_seguranca_v15_4_revogacao_coluna_preco.sql"
# impressão esperada depois: $SEG\esperado-prod\apos-v15-1.txt (0 diferenças) e 03-impressao-colunas-v15.sql todo "true"
```
- Se o R2 tiver sido aplicado depois: reverter o R2 **antes**:
  ```powershell
  ... -Arquivo C:\dev\sittech-app\.worktrees\sec-r2\supabase\rollbacks\20261203120200_seguranca_r2_custos_so_financeiro.sql
  ```
- O app de PROD (f10e322) funciona com e sem a V15-4: sem ela, as views continuam lá e o app não lê a coluna.
- Nunca aplicar a V15-4 com um app anterior à V15 no ar.

**d.6 Reversão testada no isolado (04/12)**

| Teste | Resultado |
|---|---|
| Arquivos exatos (migrations f10e322 + `pendentes/` V15-4 + R2 7c83c9c) sobre base limpa | V15-1 = `apos-v15-1.txt` (0 dif.); V15-1+V15-4 = `apos-v15-1-v15-4.txt` (0 dif.) |
| Reverter R2 | = V15-1+V15-4 (0 dif.) |
| Reverter R2 e depois V15-4 | = V15-1 (0 dif.) |
| No banco das telas, com os dados gravados pelos fluxos: aplicar R2 rollback + V15-4 rollback | impressão = `apos-v15-1.txt` (0 dif.); colunas todas `true`; sonda REST com os **mesmos acessos** da fase (i): só mudaram contagens de linhas, por causa dos lançamentos dos fluxos |
| Dentro de `02_r2_operadores.test.sql` | reversão R2 → V15-4 = catálogo de hoje (0 dif.) |

**Esperado do R2 regerado:**
- `esperado-prod/apos-v15-1-v15-4-r2.txt` (1333 itens) foi regerado com o R2 atual (7c83c9c);
- muda 1 linha em relação ao antigo: `exec|calcular_custo_hora_operacao_vigente(uuid)|authenticated|false`;
- o banco das telas com R2 bate com ele: 0 diferenças.

---

## e) Resultados do turno 04/12

<!-- Preenchido pelo agente principal (09:00, 13:30, 16:30): 04-turno-validacao.sql (ALERTA = 0?), acompanhar-autorizacao.ps1, logs 42501/AUTZ, relato da supervisão. -->

| Horário (real) | 04-turno-validacao (ALERTA) | Lançados × média | Logs 42501/AUTZ/permission denied (última hora) | Supervisão | Observação |
|---|---|---|---|---|---|
| 10:36 (prevista 09:00) | todos 0 | 44 até 10:23 (ritmo normal) | 0 / 0 / 1 (escala_wip_modo, preexistente, não V15) | não consultada | 0 edições/exclusões |
| 15:30 (prevista 13:30) | todos 0 | 88 até 14:23 | 0 / 0 / 0 | não consultada | 0 edições/exclusões |
| 18:20 (prevista 16:30) | todos 0 | **132 no dia** × média 131,6 | 0 / 0 / 0 (só cobre 17:20–18:20) | não consultada | último lançamento 16:55; 68 com preço congelado = vigente; 0 edições/exclusões; 0 ocorrências em aberto |

Conclusão do turno: **sem nenhum alerta ligado à V15-1** durante todo o turno de 04/12. Volume normal (132 × 131,6), preços congelados corretos, nenhum erro de permissão novo. Os horários reais diferiram dos previstos (registrado acima). Relato da supervisão não colhido. Operação encerrada (último lançamento 16:55). **Critério técnico para pedir a autorização da V15-4: atendido.**

---

## Ordem recomendada e dependências

| # | O quê | Depende de | Autorização | Reversão |
|---|---|---|---|---|
| 1 | **`sec/v15-ajustes`** (PR do app: custo/margem/lucro-hora só para admin ou Financeiro + Custo por hora) | nada no banco; base `origin/main` f10e322 | publicação de app (só apresentação) | Vercel *Instant Rollback* ou `git revert` |
| 2 | **V15-4** (este pacote) | V15-1 (já em PROD) + app V15 no ar (já em PROD, f10e322) + turno de 04/12 sem falhas | **esta autorização** | rollback V15-4 (d.5) |
| 3 | **R2** (`sec/r2-custos-historico`) | **V15-4 aplicada antes** (o arquivo recusa se faltar a V15-4); turno estável depois da V15-4 | decisão de negócio + autorização própria | rollback R2 (antes do da V15-4) |

Por que nessa ordem:
- **1 é independente do banco** e pode ir antes, junto ou depois da V15-4. Recomendo antes, porque é só tela e afeta 0 contas de PROD hoje (não há conta Produtos/Previsão/Capacidade sem Financeiro). Assim, quando alguém receber essas chaves, a tela já não mostra "R$ 0,00"/margem 100%. A V15-4 não muda nenhuma tela (a.3), então a ordem 1/2 não altera o resultado.
- **2 antes de 3:** o R2 assume as colunas já revogadas por coluna. Aplicar só o R2 não fecha o preço, e o arquivo recusa sozinho.
- **3 por último**, porque é a única que muda tela de alguém: o histórico sem Financeiro passa a ver "N/A" no custo (0 contas em PROD hoje). O que ele fecha em PROD hoje: os **2 operadores** perdem a leitura direta pela API dos custos congelados e da função de custo/hora. A prova de que não perdem nada do trabalho está em §c (60/60 e fluxos 16/16 com R2).
- Os arquivos não têm dependência cruzada com o app de 1: a V15-4 e o R2 foram validados com o app de **PROD** (f10e322). A branch `sec/v15-ajustes` não lê nenhuma coluna revogada; ela muda só apresentação (a auditoria anterior a testou com V15-4 + R2, §6.1).

## `sec/v15-ajustes` — validação de hoje (commit novo `8ef7510` sobre `2bd0796`)

- **Teste protegido `paginaRotasAlternativas.test.tsx`:**
  - ele simula `@/lib/permissoes` só com `temPermissao`;
  - passava apenas porque o perfil do mock não vê o preço e a expressão parava antes de chamar a função ausente no mock. Era frágil.
- **Correção sem tocar no teste:**
  - `podeVerCustoEMargem` foi para `@/lib/precoVenda`, ao lado de `podeVerPrecoVenda`, sem depender de `temPermissao`; mesma regra;
  - os imports das 3 páginas e do teste novo foram ajustados;
  - teste novo `custoMargemMockPermissoes.test.ts` reproduz o mock dos testes de página.
- **Verificações:**
  - `tsc`: 0 erros;
  - `eslint`: 46 erros / 43 avisos, **idêntico à main** (todos em `scripts/` e `design_handoff/`);
  - `next build`: ok;
  - Vitest completo: 2309/2324. As falhas estão nos mesmos 7 arquivos preexistentes, com **14/14 iguais na main f10e322**. A 15ª é `reprodutibilidade`, por tempo, e passa isolada.

## Arquivos deste pacote

- `docs/precision-ui/seguranca/PACOTE-AUTORIZACAO-V15-4.md` (este)
- `supabase/tests/seguranca/r2/02_r2_operadores.test.sql`, `_cenario_operador.sql`, `executar-02.sh`
- `supabase/tests/seguranca/esperado-prod/apos-v15-1-v15-4-colunas.txt` (novo); `apos-v15-1-v15-4-r2.txt` (regerado)

Ambiente:
- Next 3100, gateway 54321 e PostgREST 54331 foram parados.
- Os bancos `sittech_e2e_v15d` e `sittech_isolado_v15d` foram apagados.
- Foram removidos o `.env.development.local` do worktree temporário, a cópia do harness `e2e-v15d` e as capturas de texto.
