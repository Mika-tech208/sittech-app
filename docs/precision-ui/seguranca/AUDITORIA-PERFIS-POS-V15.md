# Auditoria de exposição financeira por perfil — pós-V15 (03/12/2026, noite)

**Nada foi aplicado em PROD, DEV ou Preview.** Sem push, PR, merge ou deploy. PROD foi lido só por `prod-leitura.ps1` (2 consultas de contagem, sem dados pessoais nem valores).

## 1. Como foi feito

| Item | Valor |
|---|---|
| App | `origin/main` **f10e322** (worktree `.worktrees/sec-v15-ajustes`, `next dev` 127.0.0.1:3103) |
| Banco | `sittech_e2e_aud` = cópia **anonimizada** de `sittech_isolado` + etapas 1–3 + **V15-1** (as 4 migrations de `origin/main`, = PROD hoje). Descartado no fim. |
| Borda | gateway local 54322 → PostgREST 54332 (só `sittech_e2e_aud`) |
| Perfis | admin1 (Administrador), sofinanceiro (só Financeiro), soprodutos, soprevisao, socapacidade, soescala, soapontamento (só `producao_real_apontamento`), usuario1 (operador real: apontamento + realizados + ocorrências + ausências), sohistorico (histórico sem Financeiro), semperm (sem nenhuma permissão) e, a mais, socustohora. Criados só nesse banco (`@e2e.invalid`). |
| Rede | Playwright percorreu **18 rotas** por perfil (Início + abas internas Custos/Funcionários/Faturamento/Análise, Produtos, Máquinas, Custo/hora, Previsão, Capacidade, Escala, TV, Relatórios, Produção Real e suas 8 abas de Indicadores, 3 de Funcionários, 7 de Paradas, Desvios, Validação, Ausências). Capturadas **todas** as respostas REST/RPC/`/api` e varridas por chave financeira com valor (preço, custo, margem, lucro, receita, salário, faturamento, valor atribuído). Texto da tela varrido por R$, "R$ 0,00", "margem 100%", lucro, rentabilidade, equilíbrio, meta, custo. Nada de valor foi gravado na saída (só chaves, contagens e trechos com dígitos mascarados). |
| Banco direto | sonda SQL como cada perfil (papel `authenticated` + JWT): toda coluna legível com nome financeiro e todo jsonb legível com chave de preço/custo; 6 funções financeiras executáveis pelo navegador. |
| Exportações | PDF da Escala: o gerador (`features/escala-relatorio/pdf.ts`, `conteudo.ts`) e o conteúdo gravado (`escala_relatorios.conteudo`, 6 relatórios) **não têm nenhum campo financeiro**. PDF da Previsão: só perfis com `previsao` (veem o preço por regra); o único termo financeiro era "(maior lucro/hora)" — ver E2. |

Regra usada (do pedido): nenhum perfil sem Financeiro recebe ou vê custo, margem, lucro/hora, receita, valor atribuído, totais em R$, meta, ponto de equilíbrio; ausência nunca vira "R$ 0,00" nem "margem 100%".
**Exceção já aprovada na V15:** o **preço de venda** é visível para `produtos` e `previsao` (`pode_ver_preco_venda()`), porque esses módulos cadastram o preço e a previsão. Também `custo_hora` vê salários/custos fixos (é o módulo dele). Essas duas exceções estão marcadas como "por regra" na matriz.

## 2. Matriz perfil × rota × achado (app f10e322 + V15-1)

Legenda: ✅ nada financeiro; 🔒 rota negada (tela "sem permissão", nada financeiro na rede); 📋 por regra (preço p/ Produtos/Previsão; custos p/ Custo/hora); ⚠️ achado.

| Perfil | Rotas acessíveis | Tela | Rede do app | API direta (fora do app) |
|---|---|---|---|---|
| Administrador | todas | tudo (esperado) | tudo (esperado) | — |
| Financeiro | Início, Custos, Faturamento, Análise | ✅ (painel financeiro, por regra) | preço pelas views, custos fixos, faturamentos | 📋 |
| Só Produtos | Início (aviso), Produtos | **⚠️ E1** custo "R$ 0,00", **margem 100%**, lucro/hora = receita/hora, "ordenados por lucro por hora" | 📋 só `produtos_preco_venda` | ⚠️ E3 (preço por qualquer usuário) |
| Só Previsão | Início (aviso), Previsão | **⚠️ E2** "Meta de faturamento": custos "R$ 0,00/mês", faturamento necessário, lucro líquido e meta semanal **R$ 0,00**; sugestão de setup "(maior lucro/hora)" (tela e PDF) | 📋 views de preço | ⚠️ E3 |
| Só Capacidade | Início (aviso), Capacidade | ✅ sem Lucro/hora, "na ordem da previsão", aviso (semana 02/11, ver §4) | ✅ 0 chaves | ⚠️ E3 |
| Só Escala | Início (aviso), Escala, TV | ✅ | ✅ 0 chaves | ⚠️ E3 + **`escala_plano_versoes.entrada` (122) e `escala_sombra_decisoes.entrada` (82)** com `valorUnitario` |
| Só Apontamento | Produção Real (redireciona) | ✅ | ✅ 0 chaves | ⚠️ E3 + ⚠️ E4 (custos do apontamento, função custo/hora) |
| Operador (usuario1) | Produção Real, Realizados, Ausências | ✅ | ✅ 0 chaves | ⚠️ E3 + ⚠️ E4 |
| Histórico sem Financeiro | Produção Real (Visão geral, Produtividade, Funcionários, Desvios, Paradas) | preço/receita/margem/valor atribuído **ocultos** (V15) com aviso; **⚠️ E4** custo operacional, custo/peça, custo do tempo parado/ocioso, desvios de custo em R$ | custos em `obter_indicadores_producao` (3 colunas) e `obter_paradas_producao` | ⚠️ E3 + ⚠️ E4 |
| Sem nenhuma permissão | Início (sem acesso) | ✅ | ✅ 0 chaves | ⚠️ E3 (lê preço de produtos, previsão e histórico) |
| (extra) Só Custo/hora | Início (aviso), Custo/hora | 📋 salários/custos na própria tela | 📋 `funcionarios`/`fixed_costs` carregados em todas as telas (risco aceito na V15) | — |

Outros pontos verificados sem achado: Início (todos os sem Financeiro: aviso, 0 "R$"); Indicadores > Economia do histórico sem Financeiro (receita/margem ocultas); Paradas sem valor não realizado; `/api/escala/simular-cobertura` (V15); TV de metas (0 chave financeira para Escala/Previsão); `obter_trechos_ocorrencia_sem_apontamento` e `calcular_valor_atribuido_operacao` (valor NULL para quem não vê preço); 0 respostas 5xx.

### PROD hoje (leitura de 03/12 19:0x)
5 contas ativas: 3 admin + **2 operadores** (chaves de Produção Real, sem Financeiro/Custo por hora). 0 contas Produtos/Previsão/Capacidade/Escala/histórico sem Financeiro. V15-1 aplicada; coluna de preço ainda legível por `authenticated`; `calcular_custo_hora_operacao_vigente` executável pelo navegador.

## 3. Exposições encontradas

| # | Onde | O quê | Quem em PROD hoje | Correção |
|---|---|---|---|---|
| **E1** | Tela Produtos | Quem vê o preço mas não o custo (RLS: salários só `custo_hora`; custos fixos `custo_hora`/`financeiro`) via custo **R$ 0,00**, **margem 100%**, lucro/hora = receita/hora e a lista "ordenada por lucro por hora" | 0 contas | **Preparada** (`sec/v15-ajustes`) |
| **E2** | Tela Previsão + PDF | "Meta de faturamento" com custos/faturamento/lucro/meta em **R$ 0,00**; sugestão de setup e PDF com "(maior lucro/hora)" calculado com custo 0 | 0 contas | **Preparada** (`sec/v15-ajustes`) |
| **E2b** | Tela Capacidade | Perfil Previsão+Capacidade sem Financeiro via a coluna "Lucro/hora" e "maior lucro/hora" calculados com custo 0 (a regra era só a do preço) | 0 contas | **Preparada** (`sec/v15-ajustes`) |
| **E3** | Banco (API direta) | Com só a V15-1, **qualquer usuário autenticado** (inclusive sem permissão) lê o preço pela API: `produtos.valor_unitario` (20), `previsao_itens.valor_unitario` (162), `apontamento_producao_historico.dados_anteriores/dados_novos` (60/97 com preço), `apontamentos_producao.valor_unitario_produto_vigente` (operador/histórico), `escala_*.entrada` (Escala). Nenhuma tela pede esses campos (rede do app: 0). | **os 2 operadores** | **V15-4** (já pronta em `supabase/pendentes/`): com ela a sonda dá 0 em todas essas vias (verificado neste banco). Aguarda a autorização prevista no runbook (§4) depois do turno de 04/12. |
| **E4** | Banco (API) + telas de histórico | Custos operacionais (3 colunas congeladas do apontamento; `obter_indicadores_producao`; `obter_paradas_producao`; `calcular_custo_hora_operacao_vigente`) para quem tem Produção Real sem Financeiro/Custo por hora | **os 2 operadores** (só pela API direta: colunas de custo e a função; nenhuma tela deles mostra custo) | **R2** (`sec/r2-custos-historico`, pendente de decisão). O documento anterior dizia "afeta 0 contas": **incorreto** para a API — afeta os 2 operadores. |

Observações (não corrigidas, fora da regra "sem Financeiro"):
- **O1.** Financeiro **sem** Custo por hora não lê salários (RLS da etapa 3): no Início e em Faturamento/Custos ele vê custo de funcionários como "R$ 0,00" e o ponto de equilíbrio calculado sem salários. Hoje 0 contas (só admins). Decisão de negócio: dar `custo_hora` a quem tem Financeiro ou ocultar esses campos para ele.
- **O2.** Só Custo/hora recebe `funcionarios`/`fixed_costs` em todas as telas (carregamento global, já registrado como risco aceito na V15).
- **O3.** Inferência pela Escala/sugestão (quantidades decididas pelo motor com o preço real) continua como **risco aceito**; o motor não foi alterado.

## 4. Captura "Só Capacidade E2E" com lucro/hora

`C:\dev\Sittech-Fase5\capacidade\15-perfil-sem-financeiro-1920-claro-semana-21-12.png` veio de `feat/precision-ui-capacidade` (e6a8775), que **não contém** os commits da V15 de tela (`c216547`, `f7e8031`): ali `LeituraDaSemana.tsx` tem fixo "quem dá mais lucro por hora", e a página passa sempre "ordenado pelo maior lucro/hora", "priorizando maior lucro/hora" e o texto `R$ …` da coluna.

Na `origin/main` f10e322 com a V15-1, o mesmo perfil (socapacidade, 1920 px, semana 02/11, que tem alocação; 30/11 mostra "indicador indisponível" por causa do produto único):
- "… foram priorizados e saem 100% da previsão — **na ordem dos itens da previsão**";
- cabeçalho "**na ordem da previsão**", coluna Lucro/hora vazia, aviso "Valores financeiros ocultos para o seu perfil";
- "Capacidade disponível: … **na ordem dos itens da previsão**";
- 0 "R$", 0 "lucro", 0 "rentab" na tela; 0 chave financeira na rede. Admin, na mesma semana, mantém "maior lucro/hora".

**Resposta: imagem anterior à V15 (branch de redesign sem a V15), não exposição remanescente na main.**
**Risco para a integração** (`feat/precision-ui-integracao`): os componentes novos (`LeituraDaSemana`, `AlocacaoPorProduto` e as props `refOrdenacao`/`explicacao`/`lucroHoraTexto`) precisam receber a regra `verPreco` (agora `podeVerPrecoVenda && podeVerCustoEMargem`) e a `prioridadeNeutra`; senão o texto volta.

## 5. Correção preparada — branch `sec/v15-ajustes` (de `origin/main` f10e322), commit `2bd0796`

- `podeVerCustoEMargem()` (`src/lib/permissoes.ts`): admin, ou Financeiro **e** Custo por hora.
- Produtos: Custo/Margem/Lucro-hora com "—", rotas sem "custo · margem", lista na ordem carregada, aviso "Custo, margem e lucro/hora ocultos para o seu perfil".
- Previsão: "Meta de faturamento" vira o aviso; sugestão de setup (tela e PDF) sem "(maior lucro/hora)" e na ordem da previsão (`prioridadeNeutra`, já existente).
- Capacidade: a coluna/ordem por lucro/hora passa a exigir também `podeVerCustoEMargem` (muda a ordem da alocação **só** para quem vê preço sem ver custo: 0 contas).
- Só apresentação. Nenhum motor (Escala, alocação oficial, custo/hora), nenhuma rota `/api`, nenhum dado gravado muda.

Validação:
- teste novo `src/lib/__tests__/custoMargemOculto.test.tsx` 6/6; Vitest de previsão, produtos, capacidade, produto-canônico e lib: 884/885 (a 1 falha é `reprodutibilidade` por tempo, preexistente); `tsc` 0 erros; `eslint` nos arquivos tocados: 0 erros, mesmos 5 avisos de antes.
- telas reais (mesmo banco): Só Produtos sem "R$ 0,00" (antes 26) e sem margem 100%; Só Previsão sem "R$ 0,00" (antes 4) e com o aviso; Só Capacidade igual; **Administrador: 41 telas com o mesmo texto financeiro** (contagem de R$, R$ 0,00 e linhas financeiras idênticas).
- `next build` não rodado (o `next dev` da auditoria usava a mesma pasta `.next`).

Reversão: `git revert 2bd0796` (ou não fazer merge). Sem banco envolvido.

## 6. R2 — `sec/r2-custos-historico`

- Rebase de `b901b83` (base 63aee5f) sobre `origin/main` f10e322 → `eecc19a`, sem conflito.
- `7c83c9c`: a migration vai para **`supabase/pendentes/`** (depende da V15-4, também pendente; `LEIA-ME.md` atualizado) e passa a **revogar o EXECUTE de `calcular_custo_hora_operacao_vigente` do navegador**. Fecha o resíduo que o R2 deixava aberto: todos os chamadores internos (lançamento `registrar_apontamento_producao_core`, edição, conversão, regularização, valor atribuído) são SECURITY DEFINER com dono `postgres`, e nenhuma tela chama a função direto.
- Acessos legítimos preservados: lançamento, edição, conversão e exclusão do operador gravam **exatamente** o mesmo (custo/hora congelado incluído); admin, histórico+Financeiro e histórico+Custo/hora veem indicadores e paradas idênticos (md5); quem tem Custo por hora continua vendo custo/hora na tela de Custo por hora (calculada no navegador a partir de `funcionarios`/`fixed_costs`, sem a função).
- Teste `supabase/tests/seguranca/r2/01_r2_custos.test.sql` (cópias atualizadas em `r2/migracoes/`): **41/41** em `sittech_isolado_v15c` (antes 30; +8 sobre a função, +3 de reversão). Reversão = catálogo idêntico ao da V15 completa.
- No banco da auditoria (V15-1 + V15-4 + R2): sonda de colunas só mostra o que é por regra (views de preço p/ Financeiro/Produtos/Previsão; custos p/ Financeiro/Custo-hora); função de custo/hora 42501 para todos os perfis; indicadores/paradas do histórico sem custo. Telas: ver §6.1.
- Reversão: `supabase/rollbacks/20261203120200_seguranca_r2_custos_so_financeiro.sql` (devolve também o EXECUTE). Ordem: R2 → V15-4 → V15-1.
- **Pendente:** o esperado `esperado-prod/apos-v15-1-v15-4-r2.txt` foi gerado para a versão anterior do R2 e precisa ser regerado (muda 1 linha: o EXECUTE da função) antes de uma publicação.
- Decisão de negócio continua pendente; não publicado.

### 6.1 Telas com V15-4 + R2 (app `sec/v15-ajustes`)
Mesmo banco depois de aplicar V15-4 + R2; perfis admin, histórico sem Financeiro, operador, Só Produtos, Só Previsão:
- Histórico sem Financeiro: Economia e Paradas mantêm os rótulos de custo, mas **sem valor** (0 "R$ 0,00"; o único "R$" da tela é o texto explicativo); rede com 0 chave de custo/preço.
- Admin: 41 telas com o mesmo texto financeiro de antes.
- Erros de rede idênticos antes × depois em todos os perfis (só os 400 preexistentes de `resolver_periodo_por_horario` e `obter_apontado_real_previsao_por_semana`, que já ocorrem sem V15-4/R2); 0 × 403 novo, 0 × 5xx.
- Ajuste sugerido (não feito): trocar os rótulos de custo sem valor pelo aviso, como já se faz com receita/margem.

## 7. Checklist do turno de 04/12

`supabase/tests/seguranca/v15/runbook/04-turno-validacao.sql` (somente leitura) + runbook §3.1. Testado em `sittech_e2e_aud` e `sittech_isolado` (dia 01/12), num caso negativo (3 ALERTA acusaram) e pela própria `prod-leitura.ps1` (leitura de 03/12 19:04: 131 lançados, 0 ALERTA).

## 8. Ambiente e limpeza

Scripts da auditoria (fora do git, sem segredo de PROD): pasta de rascunho da sessão (`crawl.cjs`, `analisar.cjs`, `sonda-tabelas.sql`, `sonda-rpc.sql`, `criar-aud.sh`). Processos iniciados (Next 3103, gateway 54322, PostgREST 54332) parados no fim; banco `sittech_e2e_aud` apagado; `.env.development.local` do worktree `sec-v15-ajustes` removido.
