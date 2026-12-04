# Fase 7 — Inventário atualizado dos módulos × manifesto funcional original

- **Data:** 04/12/2026. **Tipo:** somente documentação (leitura de código com `git show`/`git diff`/`git grep`; nada executado, nenhum banco, nenhuma rede, nenhum `.env*`; nenhuma branch alterada).
- **Referências comparadas:**
  - **Manifesto funcional original** = `docs/precision-ui/inventario/01-…`, `02-…`, `03-…` (base `a414a62`).
  - **Produção** = `origin/main` `f10e322` (PRs #30–#36: custos mensais, excluir apontamento, reabrir período, segurança etapas 1–3, arredondamento #34, V15 preço protegido).
  - **Integração do redesign** = `feat/precision-ui-integracao` `988cc99` (contém `f10e322`; 32 commits à frente).
  - **Refinos** (todos partem de `988cc99`, fora da integração): `feat/precision-ui-produtos-refino` `80c413a`, `-previsao-refino` `3c13399`, `-capacidade-refino` `eeed609`, `-escala` `a9d4a6d`, `-apontamento` `2de3b3a`. `feat/precision-ui-navegacao` `2edccfb` e `-visao-geral` `2178a6f` têm 1–2 commits "fora" da integração, com a mesma mensagem dos commits `5201c55`/`f860a5b` já integrados (cópias por cherry-pick, conteúdo equivalente — **I**).
- **Legenda:** **V** = verificado no código (arquivo:linha em `f10e322`, salvo indicação); **I** = inferido (não executado). `SA` = `src/features/legacy/SittechApp.tsx`; `SB` = `src/components/shell/Sidebar.tsx`; `mig/` = `supabase/migrations/`.
- **Importante — gate de UI ≠ proteção:** "Gate UI" é o que esconde/bloqueia a tela no navegador. "Proteção no banco" é o que o Supabase recusa mesmo chamado direto pela API (RLS, `security definer` com `autz_exigir`, views). Só a segunda é proteção real.

---

## 0. Quantos módulos existem de verdade

**O menu lateral tem 25 itens (V `SB:155-302` em `f10e322`; o mesmo conjunto em `src/components/shell/navegacao/mapa.ts` da integração).** A lista do pedido tem 27 nomes porque inclui duas superfícies que **não são itens do menu**:

| # | Item do menu | Grupo em `main` (SB) | Contexto/grupo na integração (`mapa.ts`) |
|---|---|---|---|
| 1 | Início | (topo, sempre) | Gestão e inteligência |
| 2 | Custos mensais | Gestão | Gestão › Economia |
| 3 | Funcionários (cadastro) | Gestão | Gestão › Cadastros |
| 4 | Produtos | Gestão | Gestão › Economia |
| 5 | Máquinas | Gestão | Gestão › Cadastros |
| 6 | Custo por hora | Gestão | Gestão › Economia |
| 7 | Faturamento mensal | Financeiro | Gestão › Economia |
| 8 | Análise de faturamento | Financeiro | Gestão › Economia |
| 9 | Previsão semanal | Planejamento | Planejamento › Semana |
| 10 | Capacidade semanal | Planejamento | Planejamento › Semana |
| 11 | Escala de Produção | Escala de produção | Planejamento › Escala |
| 12 | Modo TV | Escala de produção | Planejamento › Escala |
| 13 | Relatórios | (item solto) | Planejamento › Escala |
| 14 | Apontamento | Produção real | Operação |
| 15 | Apontamentos realizados | Produção real | Operação |
| 16 | Visão geral (industrial) | Produção real | Gestão › Desempenho |
| 17 | Produtividade | Produção real | Gestão › Desempenho |
| 18 | Funcionários (produção) | Produção real (rótulo "Funcionários") | Gestão › Desempenho (rótulo "Funcionários (produção)") |
| 19 | Desvios | Produção real | Gestão › Desempenho |
| 20 | Paradas | Produção real | Gestão › Desempenho |
| 21 | Validação da previsão | Produção real | Gestão › Desempenho |
| 22 | Faltas e Ausências | Produção real | Operação |
| 23 | Dados importados | Produção real | Gestão › Dados |
| 24 | Usuários | Administração | Administração (rodapé) |
| 25 | Importar dados | Administração | Administração (rodapé) |
| — | **Minha conta** | rodapé da conta (abre modal `AccountModal`) | menu do usuário (mesmo modal) |
| — | **Sittech Intelligence** | gatilho na TopBar + Ctrl/⌘K (painel global) | gatilho na barra superior (variante visual, `7f4b768`) |

**Conclusão:** 25 módulos navegáveis + 2 superfícies globais = **27 superfícies**. Neste documento as 27 são inventariadas; "Minha conta" fica na Frente D e "Intelligence" fica sem alterações, como pedido.

Rotas existentes fora do menu (não contam como módulo): `/relatorios/escala/verificar/[id]` (pública, sem login), `/dev/*` (harnesses; `notFound()` em produção), `/?aba=prVisaoGeral|prProdutividade|prFuncionarios|prDesvios|prParadas|prValidacao` (placeholders legados acessíveis só por URL) e `/?aba=previsao` (quebrado, D2 do inventário 01).

**Não existe `middleware.ts`/`proxy.ts`**: toda proteção de rota é no cliente + RLS/funções do banco (V inventário 01 §0; inalterado em `f10e322`).

---

## 1. O que mudou de `a414a62` (manifesto) para `f10e322` (produção)

`git log --first-parent a414a62..f10e322` = 7 merges; 39 arquivos em `src`/`supabase/migrations` (+1185/−130). Nenhuma alteração no Sidebar, na Escala, no Modo TV, em Relatórios, em Faltas e Ausências, em Máquinas, Custo por hora, Usuários, Importar ou Minha conta.

| PR | Branch | Efeito funcional | Módulos atingidos |
|---|---|---|---|
| #30 | `fix/custos-mensais` | Remove a linha `nomesRepetidos.has(f.nome.trim()…)` da lista de custos fixos → **Custos mensais volta a renderizar com custo fixo cadastrado** (defeito D1 do inventário 01). O aviso "Nome repetido — cadastrado em…" sumiu (nunca funcionou; `nomesRepetidos` ainda é calculado em `SA:572` e não é usado). | Custos mensais |
| #31 | `fix/excluir-apontamento` | Botão "Excluir apontamento" só aparece com `producao_real_historico` (prop `podeExcluir`) — mesma regra da RPC (D2 do inventário 03). | Apontamento, Apontamentos realizados |
| #32 | `fix/reabrir-periodo` | "REABRIR PERÍODO" só aparece com `escala_fechamento` (prop `podeReabrirPeriodo`); sem a permissão, texto "Este período já está confirmado. Para corrigir, peça a quem faz o fechamento do período (ou a um administrador) para reabri-lo." (D3 do inventário 03). | Apontamento, Apontamentos realizados |
| #33 | `sec/etapa1-privilegios` | Banco: 8 views de fechamento/WIP com `security_invoker`; `anon` sem EXECUTE em funções; sem TRUNCATE/REFERENCES/TRIGGER para `anon/authenticated` (`mig/20261202140000…`). | transversal |
| #35 | `sec/etapas2-3` | Banco: `autz_exigir` em `abrir_ocorrencia_maquina` (`producao_real_ocorrencias`), `editar_apontamento_producao`, `calcular_custo_hora_operacao_vigente`, `calcular_valor_atribuido_operacao`; autor da `auditoria` carimbado; **RLS de escrita por módulo** (`mig/20261202185100…`): roteiro=`produtos`; 7 tabelas de previsão=`previsao`; `categorias` insert=`financeiro/custo_hora`; `operacoes` insert=`produtos/maquinas/funcionarios/custo_hora`; `periodos` update=`custo_hora`; `configuracoes_empresa` update=`custo_hora/capacidade`; `motivos_parada`=admin; `ocorrencias_maquina`=`producao_real_ocorrencias`; `apontamentos_producao` insert=`apontamento`, update=`apontamento/realizados`, delete=`historico`; `ausencias_funcionarios` insert/update=`ausencias_funcionarios`; históricos com autor = usuário logado. Corrige D1 (inventário 02), D5 (03) e D16 parcial (01). | Previsão, Capacidade, Produtos, Custos, Custo por hora, Apontamento, Faltas e Ausências, Funcionários, Máquinas |
| #34 | `fix/arredondamento-possivel` | `pecasInteiras(x) = floor(x + 1e-9)` substitui `Math.floor` no "Possível" (Capacidade/Previsão), capacidade provável (Validação) e capacidade por rotas: evita perder 1 peça por erro binário (625 → 624). | Previsão, Capacidade, Validação da previsão |
| #36 | `feat/v15-preco-protegido` | **V15-1 (banco):** `pode_ver_preco_venda()` = admin/`financeiro`/`produtos`/`previsao`; RPCs de lançamento/edição/exclusão/conversão com `autz_exigir` e preço do retorno = NULL para quem não vê preço; `obter_indicadores_producao.produto_valor_unitario` = NULL idem; `calcular_valor_atribuido_operacao` = NULL idem; 3 views `produtos_preco_venda`, `previsao_itens_preco_venda` (só `financeiro/previsao`), `apontamentos_producao_preco_venda`. **App:** preço lido pelas views (`src/lib/precoVenda.ts`), marca `precoOculto` (nunca grava 0); Início com `podeVerPainelFinanceiro` (= `financeiro`); Capacidade sem Lucro/hora e com ordem neutra sem preço; Produtividade/Economia sem receita/margem; Paradas sem "Valor não realizado"/impacto; Desvios sem `margem_deteriorou`; Funcionários (produção) sem linha de margem; `simular-cobertura` sem valores de venda; Intelligence lê preço pelas views. **V15-4 (revogação da coluna de preço) está PENDENTE** em `supabase/pendentes/` (commit `3c8942f`). | Início, Produtos, Previsão, Capacidade, Produtividade, Paradas, Desvios, Funcionários (produção), Visão geral (via RPC), Intelligence |

---

## 2. Inventário por módulo

Colunas: **Rota** · **Arquivo principal** · **Gate UI** · **Proteção efetiva no banco** · **R$ exibido e a quem** · **Precision UI** (branch / Frente) · **Manifesto → main**.

### 2.1 Início — Frente A
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/` aba `inicio` — `SA:1086-1300` (monólito, `@ts-nocheck`) |
| Gate UI | Nenhum gate de rota (só redireciona para `/producao-real` quem não tem `financeiro` e tem `producao_real_apontamento`). **Novo em main:** painel financeiro só com `podeVerPainelFinanceiro` = `financeiro` ou admin (`src/lib/permissoes.ts:126-138`; `SA:1142` e `SA:1163`). Sem a permissão: `AvisoPrecoOculto` + "Funcionários ativos" e "Produtos cadastrados". |
| Banco | `faturamentos`/`receitas`/`variable_entries` = `financeiro` (RLS `mig/20260902190000…:167-184`); `fixed_costs` = `financeiro`/`custo_hora`; `funcionarios`+`funcionario_custos` = `funcionarios`/`custo_hora`; preço dos itens da previsão pela view (`financeiro`/`previsao`). Além disso, sem Financeiro o app nem pede o preço (`lerPreco: verPainelFinanceiro`, `SA:193-199`). **Proteção real.** |
| R$ e a quem | Lucro líquido, faturamento bruto, imposto 9%, custo total, ponto de equilíbrio mês/semana, meta semanal, previsto/realizado da semana, custo total de funcionários, custo/hora empresa, custos fixos ativos — **só admin e Financeiro** (antes: todos, com "R$ 0,00" onde a RLS cortava). |
| Precision UI | **Pendente — Frente A** (não tocado na integração nem nos refinos). Na integração, a porta de entrada do contexto "Gestão" é a Visão geral industrial; o Início continua no monólito. |
| Manifesto → main | **Alterado:** gate financeiro do painel (perfis Produtos/Previsão sem Financeiro perderam o painel). Título "Visão geral" do cabeçalho do Início (D13) colide com o módulo Visão geral — a Frente A deve separar os nomes. |

### 2.2 Visão geral (industrial) — já redesenhada
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/producao-real/visao-geral` — `src/features/producao-real/visao-geral/VisaoGeralPage.tsx` |
| Gate UI | `producao_real_historico` (`VisaoGeralPage.tsx:83,152`) |
| Banco | RPCs `obter_indicadores_producao`/`obter_paradas_producao` exigem `producao_real_historico` (núcleo); `ocorrencias_maquina` leitura = usuário ativo. **Proteção real.** |
| R$ e a quem | Card Paradas: "R$ estimado" — derivado do preço → NULL no banco para quem não vê preço (V15-1); custos operacionais (custo/hora) **continuam** para `producao_real_historico` sem Financeiro (risco R2, migration pronta e não publicada). |
| Precision UI | **Feito** na integração (Fases 2–3: `40c7b22`, `14d515d`, `22971f7`, `f860a5b`, `5201c55`; componente `EstimativaIndisponivel`). |
| Manifesto → main | Sem mudança de tela; dados de preço mascarados pela V15-1. Defeito D8 (links para telas sem permissão) segue aberto. |

### 2.3 Produtos — já redesenhado
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/produtos` — `src/features/produtos/ProdutosPage.tsx` |
| Gate UI | `produtos` → `AcessoNegado` (`:241,265`) |
| Banco | `produtos` leitura = qualquer ativo, escrita = `produtos`; roteiro (`roteiro_etapas`, `roteiro_etapa_maquinas`) escrita = `produtos` (etapa 3). Preço pela view `produtos_preco_venda` (admin/financeiro/produtos/previsao). **Até a V15-4, a coluna `produtos.valor_unitario` ainda é legível por qualquer usuário ativo direto na tabela.** |
| R$ e a quem | Valor recebido, custo de produção, margem, lucro/hora. Em main: quem entra na tela (tem `produtos`) sempre vê preço; `precoOculto` → "—". **Na integração:** margem/custo só com `financeiro` (`verMargem`, `c748f39`/`f01a21f`) — mais restritivo que main. |
| Precision UI | **Feito**: integração (Fase 4: `03fb345`, `1e8c11c`, `32a44ef`, `d46962a`) + **refino** `feat/precision-ui-produtos-refino` (roteiro recolhível, Fase 5B). |
| Manifesto → main | Preço via view; edição não grava 0 se preço oculto; margem/lucro "—" com preço oculto. |

### 2.4 Previsão semanal — já redesenhada
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/previsao` — `src/features/previsao/PrevisaoSemanalPage.tsx` (964 l.), `src/hooks/usePrevisoes.ts` |
| Gate UI | `previsao` (`:397,421`) |
| Banco | **Agora protegido:** 7 tabelas de previsão com escrita = `previsao` (etapa 3) — `upsert_previsao_semana` continua `security invoker`, então a RLS barra. `previsao_produto_encerrar`, `produto_unico_unificar_previsao` checam `previsao`. Preço dos itens pela view `previsao_itens_preco_venda` (`financeiro`/`previsao`). |
| R$ e a quem | Resultado da semana (previsto/realizado/falta em R$), meta de faturamento (custos), histórico semanal, ajuste de capacidade (R$), carga adicional, PDF/HTML. Quem tem `previsao` vê preço. Meta/custos: na integração só com `financeiro` (`verMargem`). |
| Precision UI | **Feito**: integração (Fase 5: `88c7f06`, `6f8ec78`) + **refino** `feat/precision-ui-previsao-refino` (tabela integrada Programação/Capacidade/Andamento). |
| Manifesto → main | D1 (inventário 02) corrigido no banco; arredondamento `pecasInteiras` no "Possível"; select de produto oculta "(R$ …)" com preço oculto. |

### 2.5 Capacidade semanal — já redesenhada
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/capacidade` — `src/features/capacidade/CapacidadeSemanalPage.tsx` |
| Gate UI | `capacidade` (`:194,218`) |
| Banco | Toggle de máquina grava via `upsert_previsao_semana` (invoker) em `previsoes`/`previsao_maquinas_indisponiveis`, que agora exigem **`previsao`**. "Padrão de dias úteis" grava `configuracoes_empresa` (update = `custo_hora`/`capacidade`). **I — risco funcional:** perfil "só Capacidade" (sem `previsao`) deve receber recusa da RLS ao alternar máquina (não testado aqui; não encontrado nos relatórios). |
| R$ e a quem | Lucro/hora e ordenação por lucro/hora — só admin/financeiro/produtos/previsao (`podeVerPrecoVenda`); senão coluna vazia, aviso e "na ordem da previsão". Na integração: Lucro/hora exige também `financeiro` (`988cc99`). |
| Precision UI | **Feito**: integração (Fase 5: `c2d072c`, `e6a8775`) + **refino** `feat/precision-ui-capacidade-refino`. |
| Manifesto → main | V15 (ordem neutra, coluna oculta), `pecasInteiras`. |

### 2.6 Escala de Produção — redesenhada (fora da integração)
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/escala-producao` — `src/features/escala/EscalaProducaoPage.tsx` |
| Gate UI | `escala_producao` (`:63-64,215`); botão GERAR PDF só com `escala_relatorios` |
| Banco | APIs `/api/escala/gerar`, `/reprocessar` exigem `escala_producao` no servidor; RPCs `escala_trocar_alocacoes` (`escala_pode_operar()`), `escala_bloquear_recurso`/`escala_liberar_recurso`. **Proteção real.** |
| R$ | Nenhum. |
| Precision UI | **Feito** em `feat/precision-ui-escala` (Fase 6, `a9d4a6d`) — **ainda não mesclado na integração**. |
| Manifesto → main | Sem mudança. |

### 2.7 Modo TV — sem alterações
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/escala-producao/tv` — `src/features/escala/tv/EscalaTvPage.tsx` → `tv-metas/PainelMetasTv.tsx` |
| Gate UI | `escala_producao_tv` ou `escala_producao` (`EscalaTvPage.tsx:16`) |
| Banco | RPC `tv_metas_producao` `security definer` exige admin/`escala_producao_tv`/`escala_producao`/`previsao` (`mig/20261121110000…:27`). **Proteção real.** |
| R$ | Nenhum (por regra). |
| Precision UI | **Fora do escopo** (sem alterações por decisão). |
| Manifesto → main | Sem mudança. |

### 2.8 Relatórios — Frente E
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/relatorios` — `src/features/relatorios/RelatoriosPage.tsx`, `ListaArquivo.tsx`, `arquivo.ts`; verificação pública `src/app/relatorios/escala/verificar/[id]/page.tsx` |
| Gate UI | `escala_relatorios` (`:37,147`) |
| Banco | APIs `/api/escala/relatorios*` → 403 sem `escala_relatorios`; RLS `has_permissao('escala_relatorios')` (`mig/20261031100000…:94-95`). Verificação pública lê por cliente admin só metadados. **Proteção real.** |
| R$ | Nenhum. PDF tem nomes/assinaturas (CPF em branco para preencher); a página pública não mostra nomes/CPF. |
| Precision UI | **Pendente — Frente E.** |
| Manifesto → main | Sem mudança (D3 nomes de arquivo inconsistentes segue aberto). |

### 2.9 Apontamento — redesenhado (fora da integração)
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/producao-real` — `src/features/producao-real/ProducaoRealPainelPage.tsx` (758 l.) + modais, `pr/fechamento/*` |
| Gate UI | `producao_real_apontamento` (rota); `producao_real_ocorrencias` (parada); `escala_fechamento` (selo/fechamento/reabrir); `escala_fechamento_excecao` (regularização/sem contagem); `producao_real_apontamentos_realizados` (converter); **novo:** `producao_real_historico` (excluir) |
| Banco | **Agora protegido:** `registrar_apontamento_producao[_retroativo]`, `registrar_sem_producao[_retroativo]` exigem `producao_real_apontamento`; `abrir_ocorrencia_maquina` exige `producao_real_ocorrencias` (etapa 2) e `ocorrencias_maquina` escrita idem (etapa 3); editar = apontamento/realizados/histórico; excluir = histórico; APIs de fechamento exigem `escala_fechamento`. **Resíduo R1:** quem tem Apontamento ainda pode dar UPDATE direto em `apontamentos_producao` sem passar pela RPC que grava o histórico. |
| R$ | Nenhum na tela (Performance %, minutos). O preço congelado do apontamento não é exibido; RPCs devolvem NULL a quem não vê preço. |
| Precision UI | **Feito** em `feat/precision-ui-apontamento` (Fase 6: `d922985`, `b45a725`) — **não mesclado na integração**. |
| Manifesto → main | Excluir/reabrir condicionados à permissão (PRs #31/#32); RPCs com checagem (D5 corrigido). D1 ("Pendentes primeiro" × ordem alfabética) preservado de propósito. |

### 2.10 Apontamentos realizados — Frente E
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/producao-real/apontamentos` — `ApontamentosRealizadosPage.tsx` (396 l.), `useApontamentosRealizados.ts`, `ResumoApontamentoModal.tsx`, `RegularizacaoHistoricaModal.tsx` |
| Gate UI | `producao_real_apontamentos_realizados` (`:180,204`); botões internos como no Apontamento (`:381-385`) |
| Banco | Leitura `apontamentos_producao` = qualquer chave de Produção Real; nomes via view `funcionarios_elegibilidade` (sem salário); editar/converter/excluir com `autz_exigir`; regularização exige `escala_fechamento_excecao`. **Proteção real** (resíduo R1). |
| R$ | Nenhum na lista. |
| Precision UI | **Parcial:** `feat/precision-ui-apontamento` só envolveu a página em `PrecisionRoot` e aplicou CSS de toque (64 px) — o layout ainda é `stx-*`. **Redesenho pendente — Frente E** (partir da branch de apontamento para não divergir). |
| Manifesto → main | Excluir só com `producao_real_historico`; reabrir só com `escala_fechamento`. |

### 2.11 Faltas e Ausências — Frente E
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/producao-real/ausencias` — `src/features/ausencias/AusenciasPage.tsx`, `RegistrarAusenciaModal.tsx`, `AusenciaDetalheModal.tsx` |
| Gate UI | `ausencias_funcionarios` (`:205,229`) |
| Banco | SELECT = `ausencias_funcionarios`; **agora** INSERT/UPDATE = `ausencias_funcionarios` (etapa 3; antes qualquer ativo); histórico com autor = logado; RPCs já exigiam a chave. **Proteção real.** |
| R$ | Nenhum (horas previstas/perdidas). |
| Precision UI | **Pendente — Frente E.** |
| Manifesto → main | Só endurecimento no banco. |

### 2.12 Produtividade — Frente B
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/producao-real/indicadores` — `pr/indicadores/IndicadoresProducaoPage.tsx` (título "Indicadores de Produção") |
| Gate UI | `producao_real_historico` (`:157,251`) |
| Banco | RPCs exigem `producao_real_historico`; `produto_valor_unitario` NULL sem permissão de preço (V15-1). **Custos (custo/hora, custo operacional, custo unitário) continuam abertos a `producao_real_historico` sem Financeiro (R2).** |
| R$ e a quem | Aba Economia: custo operacional total, custo/peça, custo do tempo parado, impacto do refugo — **qualquer `producao_real_historico`**; receita/margem por produto — só admin/financeiro/produtos/previsao. |
| Precision UI | **Pendente — Frente B.** |
| Manifesto → main | `EconomiaPorProduto` sem 5 colunas (Receita/peça, Margem/peça, Margem %, Margem total, Margem/hora) + aviso para quem não vê preço. |

### 2.13 Desvios — Frente B
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/producao-real/desvios` — `pr/desvios/DesviosPage.tsx` |
| Gate UI | `producao_real_historico` (`:103,167`) |
| Banco | Mesmas RPCs (idem 2.12). |
| R$ e a quem | Impacto em R$ dos incidentes (ordenação); desvio `margem_deteriorou` só para quem vê preço. |
| Precision UI | **Pendente — Frente B.** |
| Manifesto → main | Filtra `margem_deteriorou` (incidente e efeito) sem permissão de preço — **visual**, o dado de margem já vem NULL do banco. |

### 2.14 Paradas — Frente B
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/producao-real/paradas` — `pr/paradas/ParadasPage.tsx`, `components/DrillDownParadasLista.tsx` |
| Gate UI | `producao_real_historico` (`:155,233`) |
| Banco | RPCs `obter_indicadores_producao`, `obter_paradas_producao`, `obter_trechos_ocorrencia_sem_apontamento` (DEFINER, herdam a máscara de preço). Custos idem R2. |
| R$ e a quem | "Custo ocioso" (custo/hora) — qualquer `producao_real_historico`; "Valor não realizado (estimativa)" e "Impacto econômico estimado" — só quem vê preço. |
| Precision UI | **Pendente — Frente B.** |
| Manifesto → main | Coluna "Valor não realizado" e impacto econômico removidos para quem não vê preço. |

### 2.15 Validação da previsão — Frente B
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/producao-real/validacao-previsao` — `pr/validacao-previsao/ValidacaoPrevisaoPage.tsx` |
| Gate UI | `previsao` **e** `producao_real_historico` (`:99,146`; menu idem) |
| Banco | Previsões legíveis por qualquer ativo; RPCs de histórico exigem `producao_real_historico`. |
| R$ | Nenhum (peças/estados). |
| Precision UI | **Pendente — Frente B.** |
| Manifesto → main | `capacidadeProvavel` usa `pecasInteiras`. |

### 2.16 Funcionários (produção) — Frente B
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/producao-real/funcionarios` — `pr/funcionarios/FuncionariosPage.tsx`, `components/DetalheFuncionario.tsx` |
| Gate UI | `producao_real_historico` (`:97,166`) |
| Banco | Idem 2.12. |
| R$ e a quem | Linha de margem no detalhe — só quem vê preço. |
| Precision UI | **Pendente — Frente B.** Rótulo de menu na integração: "Funcionários (produção)" (em main ainda "Funcionários", igual ao cadastro). |
| Manifesto → main | Linha de margem condicionada a `verPreco`. |

### 2.17 Custos mensais — Frente C
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/?aba=custos` — `SA:1294-1505`, `src/hooks/useCustos.ts` |
| Gate UI | **Só o menu esconde** (`financeiro`, `SB:170`). A página **não checa** (D8). |
| Banco | `fixed_costs` = `financeiro`/`custo_hora` (leitura e escrita); `variable_entries` = `financeiro`; `categorias` insert = `financeiro`/`custo_hora`. **Dados protegidos**; a tela abre vazia ("R$ 0,00") para quem digitar a URL. |
| R$ e a quem | Total do mês, custos fixos, pontuais, por categoria — admin/financeiro (e `custo_hora` lê/grava `fixed_costs`). |
| Precision UI | **Pendente — Frente C.** |
| Manifesto → main | D1 corrigido (#30). D7 (excluir sem confirmação) segue. |

### 2.18 Custo por hora — Frente C
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/custo-hora` — `src/features/custo-hora/CustoHoraPage.tsx` |
| Gate UI | `custo_hora` (`:140,164`) |
| Banco | Lê `funcionarios`/`fixed_costs` com `custo_hora` — **e também pode gravar nelas** (D16 resíduo); `periodos` update = `custo_hora`, `configuracoes_empresa` update = `custo_hora`/`capacidade` (etapa 3 corrigiu a parte "qualquer ativo"). `calcular_custo_hora_operacao_vigente` exige chave (etapa 2). |
| R$ e a quem | Custo/hora empresa, custo médio por funcionário, custo por operação e por funcionário (salário implícito) — quem tem `custo_hora`. |
| Precision UI | **Pendente — Frente C.** |
| Manifesto → main | Só banco. |

### 2.19 Faturamento mensal — Frente C
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/?aba=faturamento` — `SA:1657-1818`, `src/hooks/useFaturamentos.ts` |
| Gate UI | **Só o menu** (`financeiro`, `SB:190`); página sem checagem (D8). |
| Banco | `faturamentos`/`receitas` = `financeiro`. **Dados protegidos.** |
| R$ e a quem | Bruto, imposto, custos do mês, lucro, histórico — admin/financeiro. |
| Precision UI | **Pendente — Frente C.** |
| Manifesto → main | Sem mudança (D5 "cada tecla grava" segue). |

### 2.20 Análise de faturamento — Frente C
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/?aba=bi` — `SA:1819-1996` |
| Gate UI | **Só o menu** (`financeiro`); sem checagem (D8). |
| Banco | Idem 2.19 (+ `fixed_costs`/`variable_entries` para a pizza). |
| R$ e a quem | Acumulados, melhor/pior mês, 6 gráficos, pizza de categorias — admin/financeiro. |
| Precision UI | **Pendente — Frente C.** |
| Manifesto → main | Sem mudança. |

### 2.21 Máquinas — Frente D
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/maquinas` — `src/features/maquinas/MaquinasPage.tsx` |
| Gate UI | `maquinas` (`:175,199`) |
| Banco | Leitura qualquer ativo; escrita `maquinas`; `operacoes` insert agora restrito (etapa 3). **Proteção real.** |
| R$ | Nenhum. |
| Precision UI | **Pendente — Frente D.** |
| Manifesto → main | Sem mudança na tela (D3/D4/D7 seguem). |

### 2.22 Funcionários (cadastro) — Frente D
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/?aba=funcionarios` — `SA:1508-1656`; modais `src/features/funcionarios/FuncionarioSituacaoModal.tsx`, `ExcluirFuncionarioModal.tsx` |
| Gate UI | **Só o menu** (`funcionarios`); página sem checagem (D8). Desativar/reativar/unificar: `papel === "admin"` na UI. |
| Banco | `funcionarios` SELECT/INSERT/UPDATE = `funcionarios`/`custo_hora`; sem DELETE (só RPCs); RPCs de situação/unificação no banco. **Dados protegidos.** |
| R$ e a quem | Salário base, custos extras, custo mensal, custo/hora Sittech — `funcionarios`/`custo_hora`. |
| Precision UI | **Pendente — Frente D.** |
| Manifesto → main | Sem mudança na tela. |

### 2.23 Usuários (+ Registro de atividade) — Frente D
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/?aba=usuarios` — `SA:2176-2310`, `useUsuarios.ts`, `src/app/api/admin/usuarios/**` |
| Gate UI | `papel === "admin"` (`SA:2176-2182`); chaves `usuarios`/`auditoria` não são usadas pela tela (D9). |
| Banco | API `verificarAdminAutenticado` (`route.ts:11`); RLS escrita admin-only; `auditoria` SELECT admin/`auditoria`, autor carimbado (etapa 2). **Proteção real**, exceto **"último administrador"** — só na tela (R3). |
| R$ | Nenhum. |
| Precision UI | **Pendente — Frente D.** |
| Manifesto → main | Sem mudança na tela. |

### 2.24 Importar dados — Frente D
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/?aba=importar` — `SA:1997-2095`, `src/services/backup-service.ts` |
| Gate UI | **Só o menu** (admin); página sem checagem (D8) — qualquer usuário que digite a URL vê backup e importadores. |
| Banco | Gravações barradas pela RLS de cada tabela (`funcionarios`, `operacoes`, `faturamentos`/`receitas`); backup só contém o que a RLS deixa o usuário ler (para não-admin: produtos sem preço quando sem Financeiro, máquinas, previsões, períodos, operações, categorias). **Dados protegidos; tela não.** |
| R$ e a quem | Backup contém salários, custos, faturamento e preços — completo só para admin/financeiro. |
| Precision UI | **Pendente — Frente D.** |
| Manifesto → main | Backup passa a ler preço pelas views (sem Financeiro, sem preço). |

### 2.25 Dados importados — Frente D
| Campo | Detalhe |
|---|---|
| Rota / arquivo | `/?aba=prDadosImportados` — `SA:2165-2175` (placeholder "Aguardando integração com a Plataforma Ninja") |
| Gate UI | Visível para qualquer permissão de Produção Real (`temAlgumaPermissaoProducaoReal`); sem checagem própria. |
| Banco | Não lê dados. |
| R$ | Nenhum. |
| Precision UI | **Pendente — Frente D** (decidir: manter placeholder estilizado ou ocultar). |
| Manifesto → main | Sem mudança. |

### 2.26 Minha conta (superfície global) — Frente D
| Campo | Detalhe |
|---|---|
| Rota / arquivo | modal `src/components/shell/AccountModal.tsx`; lógica `src/hooks/useAuthSession.ts`; push `browserPush.ts` |
| Gate UI | Qualquer usuário logado (não abre na tela `AcessoNegado`, D14). |
| Banco | Supabase Auth (reautenticação + `updateUser`); `push_subscriptions` RLS do próprio usuário; `auditoria` insert carimbado. |
| R$ | Nenhum. |
| Precision UI | **Parcial:** a integração trocou só o ponto de entrada (menu do usuário em `Sidebar.tsx:111`); o conteúdo do modal é o original. **Pendente — Frente D.** |
| Manifesto → main | Sem mudança (D10: mínimo 4 × 6 caracteres segue). |

### 2.27 Sittech Intelligence (superfície global) — sem alterações
| Campo | Detalhe |
|---|---|
| Rota / arquivo | painel global (Ctrl/⌘K) + `POST /api/intelligence/chat` — `src/features/intelligence/**` |
| Gate UI | `producao_real_historico` (gatilho) |
| Banco | Rota exige usuário ativo; cada tool checa sua permissão (`get_economic_summary` + `financeiro`); consulta com sessão do usuário (RLS). Preço agora pelas views (`dataFetchers.ts`). |
| R$ e a quem | Resumo econômico só com `financeiro`. |
| Precision UI | **Sem alterações** (por decisão). Observação: a integração criou uma variante visual do **gatilho** para a barra superior (`7f4b768`, mesmo painel/atalho/permissão). |
| Manifesto → main | Leitura de preço via views (V15). |

---

## 3. Resumo da situação

| Situação | Módulos |
|---|---|
| Redesenhado na integração `988cc99` (+ refino) | Visão geral; Produtos (+ `produtos-refino`); Previsão semanal (+ `previsao-refino`); Capacidade semanal (+ `capacidade-refino`); navegação global |
| Redesenhado em branch própria, fora da integração | Escala de Produção (`feat/precision-ui-escala`); Apontamento (`feat/precision-ui-apontamento`) |
| Parcial | Apontamentos realizados (envoltório + toque na branch de apontamento); Minha conta (só a entrada no menu) |
| Frente A | Início |
| Frente B | Produtividade, Desvios, Paradas, Validação da previsão, Funcionários (produção) |
| Frente C | Custos mensais, Custo por hora, Faturamento mensal, Análise de faturamento |
| Frente D | Máquinas, Funcionários (cadastro), Usuários, Importar dados, Dados importados, Minha conta |
| Frente E | Apontamentos realizados, Faltas e Ausências, Relatórios |
| Sem alterações | Modo TV, Sittech Intelligence |

---

## 4. Riscos de "proteção apenas visual" (estado de `f10e322`)

| # | Risco | Onde | Proteção real hoje | Recomendação para a Fase 7 |
|---|---|---|---|---|
| PV1 | Abas legadas sem gate na página: `custos`, `funcionarios`, `faturamento`, `bi`, `importar` (D8) | `SA` | RLS protege os **dados**; a **tela** abre para quem digita `/?aba=…` (mostra "R$ 0,00"/listas vazias; importadores visíveis) | Frentes C e D: ao migrar cada tela, pôr `AcessoNegado` com a **mesma chave do menu** (mudança de apresentação; não muda RLS). Validar perfil sem permissão. |
| PV2 | **Preço de venda ainda legível direto nas tabelas** (`produtos.valor_unitario`, `previsao_itens.valor_unitario`, `apontamentos_producao.valor_unitario_produto_vigente` e históricos jsonb) | banco | V15-1 mascara RPCs e oferece views; a **V15-4 (revogação da coluna) está pendente** em `supabase/pendentes/` | Enquanto a V15-4 não for autorizada, toda ocultação de preço nas telas (`precoOculto`, `verPreco`) é **visual**. Telas novas devem ler preço só por `src/lib/precoVenda.ts`, nunca pela coluna. |
| PV3 | Custos operacionais para `producao_real_historico` sem Financeiro (R2) | Produtividade/Economia, Paradas ("Custo ocioso"), Visão geral | **Nenhuma** — o banco devolve, e a tela **mostra** | Decisão de negócio pendente (migration R2 pronta em `sec/r2-custos-historico`). A Frente B não deve esconder por conta própria sem essa decisão; se esconder, registrar como visual. |
| PV4 | `verMargem` da integração (margem/custo só com `financeiro`) em Produtos/Previsão/Capacidade | integração | Custos via RLS (`fixed_costs` financeiro/custo_hora; `funcionarios` funcionarios/custo_hora); margem deriva do preço (PV2) | Tratar como regra de apresentação até `sec/v15-ajustes`/R2. |
| PV5 | Último administrador | Usuários | só na tela (R3) | Frente D: preservar as mensagens; não é a tela que resolve. |
| PV6 | UPDATE direto em `apontamentos_producao` sem histórico (R1) | banco | RLS permite a quem tem Apontamento/Realizados | Fora do escopo visual; manter a UI usando só as RPCs. |
| PV7 | `custo_hora` grava `funcionarios` e `fixed_costs` (D16 resíduo) | banco | permissão de escrita mais larga que a tela | Fora do escopo visual. |
| PV8 | "Dados importados" sem permissão própria | menu | placeholder sem dados | Baixo. |
| PV9 | Visão geral linka para Validação/Apontamento sem checar permissão (D8 do inv. 03) | Visão geral | a página destino bloqueia (`AcessoNegado`) | UX, não segurança. |
| F1 (funcional, **V**) | Capacidade "só Capacidade" (sem `previsao`) não consegue alternar máquina: a tela chama `upsert_previsao_semana` (invoker), e a etapa 3 (#35) exige `previsao` em `previsao_maquinas_indisponiveis` (migration 20261202185100:17). Hoje afeta **0 contas** de PROD (3 admin + 2 operadores, sem Capacidade) | Capacidade | — | Conferido no código em 04/12. A correção (dar `capacidade` nessa tabela ou exigir `previsao` na tela) é decisão de segurança separada; não faz parte do redesign. |

---

## 5. Itens do manifesto que sumiram ou mudaram de alcance em `main`

| Item do manifesto | Situação em `f10e322` | Intencional? |
|---|---|---|
| Painel financeiro do Início para todos os perfis (inv. 01 §2) | Só admin/Financeiro; demais veem aviso + 2 contagens (Funcionários ativos, Produtos cadastrados). Perderam: Custo total funcionários, Custo/hora empresa, Custos fixos ativos, todo o bloco financeiro | Sim (segurança 03/12) |
| Aviso "Nome repetido — cadastrado em…" (inv. 01 D1) | Removido (nunca funcionava) | Sim (#30) |
| "Excluir apontamento" para quem não tem `producao_real_historico` | Botão oculto | Sim (#31) |
| "REABRIR PERÍODO" para quem não tem `escala_fechamento` | Substituído por texto orientando a pedir reabertura | Sim (#32) |
| Coluna Lucro/hora e ordenação "pelo maior lucro/hora" da Capacidade para quem não vê preço | Coluna vazia + "na ordem da previsão" | Sim (V15) |
| Economia por produto: Receita/peça, Margem/peça, Margem %, Margem total, Margem/hora (sem preço) | Ocultas + aviso | Sim (V15) |
| Paradas: "Valor não realizado (estimativa)", "Impacto econômico estimado", valor por trecho (sem preço) | Ocultos | Sim (V15) |
| Desvios do tipo "margem deteriorou" (sem preço) | Ocultos | Sim (V15) |
| Linha de margem no detalhe de Funcionários (produção) (sem preço) | Oculta | Sim (V15) |
| "(R$ …)" no select de produto da Previsão (preço oculto) | Só o nome | Sim (V15) |
| Valores de venda na resposta de `simular-cobertura` (sem preço) | Removidos da resposta | Sim (V15) |
| Cabeçalho "Previsão da semana" em `/?aba=previsao` (já quebrado, D2) | Condicionado a Financeiro | Sim |

Nenhuma ação, campo ou tela do manifesto foi removida para quem **tem** a permissão correspondente. Na **integração** há, além disso, ocultação de margem/custo sem `financeiro` em Produtos, Previsão e Capacidade (ver PV4).
