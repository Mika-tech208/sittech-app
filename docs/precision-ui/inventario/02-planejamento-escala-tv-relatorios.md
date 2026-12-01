# Inventário funcional 02 — Planejamento, Escala, TV e Relatórios

Base: worktree `precision-ui-fase0`, commit `a414a62` (igual a produção). Somente leitura do código; nenhum banco acessado.
Legenda de evidência: **V** = VERIFICADO NO CÓDIGO (arquivo:linha) · **I** = INFERIDO (comentário, nome ou leitura parcial).
Caminhos abreviados: `prev/` = `src/features/previsao/`, `esc/` = `src/features/escala/`, `lib/esc/` = `src/lib/escala/`, `api/` = `src/app/api/escala/`, `mig/` = `supabase/migrations/`.

## 0. Mapa de rotas, permissões e navegação

| Rota | Componente | Gate UI (chave `src/lib/permissoes.ts`) | Menu lateral | Evid. |
|---|---|---|---|---|
| `/previsao` | `prev/PrevisaoSemanalPage.tsx` | `previsao` (`:396`, senão `<AcessoNegado/>`) | `Sidebar.tsx:215` | V |
| `/capacidade` | `src/features/capacidade/CapacidadeSemanalPage.tsx` | `capacidade` (`:188`) | `Sidebar.tsx:218` | V |
| `/producao-real/ausencias` | `src/features/ausencias/AusenciasPage.tsx` | `ausencias_funcionarios` (`:205`) | `Sidebar.tsx:283` | V |
| `/escala-producao` | `esc/EscalaProducaoPage.tsx` | `escala_producao` (`:63`, `:211`) | `Sidebar.tsx:236` | V |
| `/escala-producao/tv` | `esc/tv/EscalaTvPage.tsx` → `esc/tv-metas/PainelMetasTv.tsx` | `escala_producao_tv` OU `escala_producao` (`:16`) | `Sidebar.tsx:238` ("Modo TV") | V |
| `/relatorios` | `src/features/relatorios/RelatoriosPage.tsx` | `escala_relatorios` (`:37`) | `Sidebar.tsx:246` | V |
| `/relatorios/escala/verificar/[id]` | `src/app/relatorios/escala/verificar/[id]/page.tsx` | **pública** (sem login; `robots: noindex`) | — | V |
| `/dev/tv-metas` | `src/app/dev/tv-metas/page.tsx` | harness DEV; `notFound()` em produção (`:11`) | — | V |

Regra geral de `temPermissao`: admin sempre passa (`permissoes.ts:109-116`). Todas as páginas exibem `LoginScreen` enquanto carregam/sem sessão e `RecoveryPasswordScreen` em recuperação de senha.

---

## 1. Previsão semanal (`/previsao`)

Arquivo central: `prev/PrevisaoSemanalPage.tsx` (963 linhas). Persistência: hook `src/hooks/usePrevisoes.ts`.

### 1.1 Funcionalidades

| # | Funcionalidade | Componente / arquivo:linha | Campos / botões / estados | Consultas / gravações | Regras e validações | Evid. |
|---|---|---|---|---|---|---|
| P1 | Navegação de semana | `PrevisaoSemanalPage.tsx:470-474` | botões `‹` `›`; rótulo `weekLabel`; início = segunda da data atual (`:126`) | — | semana ISO (segunda) | V |
| P2 | Cards-resumo (metodologia nova) | `:549-574` | Previsto / Possível / Apontado real / Falta; legenda "% concluído da previsão em peças (apontado real ÷ previsto operacional)…" | RPC de apontado real via `useApontadoRealSemana` (`:209`) | só se semana ≥ `2026-10-26` (`vigencia.ts`, `APONTADO_REAL_PROGRESSO_DESDE`); "—" quando indisponível | V |
| P3 | Cards-resumo (metodologia legado) | `:523-547` | Previsto / Possível / Realizado / Falta; "N/A" | itens `tipo='realizado'` | semanas < 26/10/2026 nunca recalculadas | V |
| P4 | Tabela "Itens previstos" (andamento) | `prev/components/ProdutosProgramados.tsx`, `ProdutosProgramadosLegado.tsx` | colunas Previsto/Possível/Apontado real/Falta/%; foto do produto; avisos "+N acima", peças ambíguas não contadas; bloco "Produzido fora da previsão" (`ProdutosProgramados.tsx:116`) | `useImagensProdutos` (bucket privado) | apontado = peças boas da última etapa válida; ambíguas (roteiro alterado) não contam | V |
| P5 | Itens previstos — CRUD | `prev/components/ItensPrevistos.tsx`; handlers `PrevisaoSemanalPage.tsx:256-327` | "+ Novo item", select Produto ("Selecione um produto…"), Quantidade (placeholder "Ex: 10"), checkboxes "Máquinas dessa semana, por etapa", "Adicionar item"/"Salvar alterações"/"Cancelar"; ícones ✎ editar, ✕ excluir, ■ encerrar | RPC `upsert_previsao_semana` (`usePrevisoes.ts:166`) + `dispararProcessamentoEscala()` (`:182`) | sem produto ou quantidade → não salva, **sem mensagem** (`:279`); sugestão de máquinas = `roteiro[].maquinasIds` (`:266-271`); preço congelado = `produto.valorUnitario` no momento; **excluir sem confirmação** (`:325`) | V |
| P6 | Encerrar produto na semana | `:318-323`; `usePrevisoes.ts:200-216`; `prev/encerramento.ts` | `window.confirm` "Encerrar {produto} nesta semana?…"; `window.prompt` "Motivo do encerramento (opcional):" | RPC `previsao_produto_encerrar` | servidor exige `is_admin() or has_permissao('previsao')` (`mig/20261120100000…:67`); erros: "Este produto já está encerrado nesta semana." / "Não foi possível encerrar o produto nesta semana."; meta original guardada, demanda zerada; previsto operacional = min(original, apontado) | V |
| P7 | Modo simulação | `:186-189`, `:478-521` | "🧪 Modo simulação", "Sair sem aplicar", "Aplicar simulação"; faixa "🧪 MODO SIMULAÇÃO — nada aqui está salvo ainda"; inputs de quantidade por item | aplicar → `upsert_previsao_semana` | recalcula painéis em memória; R$ da semana nunca usa simulação (`:220-224`) | V |
| P8 | Status da programação + Ajustar para capacidade | `prev/components/StatusProgramacao.tsx:39-133`; `AjustarCapacidadeModal.tsx`; `:341-354` | botão "AJUSTAR PARA CAPACIDADE"; modal "Confirmar ajuste da previsão" (Previsão atual × ajustada em R$, lista "Alterações"), "Cancelar"/"Aplicar ajuste" | `upsert_previsao_semana` (ou só memória se simulação) | substitui `quantidade` por `maximoPossivel`; produto com rotas alternativas → nunca reduz (`:344`) | V |
| P9 | Meta de faturamento | `:240-253`, `:595-624` | input "Margem de lucro líquido desejada (%)" (padrão "20"); cards "Faturamento mensal necessário", "Meta semanal" ("considerando 4,33 semanas/mês") | custos fixos + funcionários ativos (`useCustos`, `useFuncionarios`) | erro: "Essa margem + os 9% de imposto passam de 100% do faturamento…"; margem não é persistida (estado local) | V |
| P10 | Dias trabalhados | `prev/components/DiasEEquipeSemana.tsx:41-49`; `:626-629` | checkbox por dia; desabilitado durante gravação | `upsert_previsao_semana` (`p_dias_produtivos`) | 1ª gravação persiste também equipe padrão (`:169-174`) | V |
| P11 | Equipe produtiva da semana | `DiasEEquipeSemana.tsx:66-106` | checkbox por funcionário, select de operação, "Marcar todos", "Limpar seleção"; inativo bloqueado (title "Funcionário inativo: reative-o em Funcionários…") | view `funcionarios_elegibilidade` (sem salário); `p_equipe_semana` | snapshot por semana | V |
| P12 | Cobertura da equipe (simulação do motor) | `prev/components/CoberturaEquipe.tsx` (574 l.), `AtingibilidadePrevisto.tsx` | botão analisar (title "Simula a Escala com o mesmo motor…"), "Ver/Ocultar por dia/período", tabela de causas (`:72-78`: Falta de carga, Falta de máquina/posto selecionado, Recurso indisponível, Sem recurso possível, Limite de estoque intermediário, Aguardando a etapa anterior, Revezamento obrigatório) | `POST /api/escala/simular-cobertura` (`lib/esc/disparar.ts:61`) — **somente leitura** | mensagens: "Programação insuficiente para ocupar toda a equipe." / "A programação ocupa toda a equipe." / "Nenhum funcionário disponível nos períodos ainda não iniciados…"; semana com produto único → indicador indisponível (`api/simular-cobertura/route.ts:577`) | V |
| P13 | Carga adicional (produto acabado) | `CoberturaEquipe.tsx:427-570`; `PrevisaoSemanalPage.tsx:332-339` | coluna Adicional editável; "Aplicar sugestão", "Salvar…", "Desfazer edição"; modal "Aplicar carga adicional sugerida?" (`confirmacaoSugestao.ts:36`) com "Cancelar"/"Preencher para revisão" | grava só `quantidadeAdicional` via `upsert_previsao_semana` | avisos: "Sugestão preenchida na coluna Adicional para você revisar. Nada foi salvo ainda.", "Carga adicional salva. O previsto não foi alterado.", "Não foi possível salvar a carga adicional."; bloqueado em simulação ("Em modo simulação a carga adicional só pode ser analisada…") | V |
| P14 | Carga adicional por etapa (modo WIP) | `prev/components/CargaAdicionalEtapas.tsx`; `prev/adicionalEtapas.ts` | input por etapa com erro inline; "Corrija os valores por etapa antes de salvar." | `adicionalPorEtapa` → `previsao_item_adicional_etapa` | servidor: adicional ≥ 0; etapa do roteiro; etapa seguinte ≤ anterior (`mig/20261022100000…:111+`) | V |
| P15 | Estoque intermediário (WIP) | `prev/components/EstoqueIntermediario.tsx` (ver §4) | recolhível | `GET/POST /api/escala/wip` | — | V |
| P16 | Unificar em produto único | `src/features/produto-canonico/components/UnificarConectorBanner.tsx`; `PrevisaoSemanalPage.tsx:305-316` | "Unificar em {nome}" → "Sim, unificar"/"Cancelar" | RPC `produto_unico_unificar_previsao` (servidor exige `previsao`, `mig/20261201100000…:201`) | oferta só em semana de planejamento/cutover com itens legados; após sucesso `window.location.reload()` | V |
| P17 | Realizado manual (legado) | componente interno `ItensRealizados` `:847-963` | "+ Novo item", Produto, Quantidade, "Adicionar item"; ✎/✕ ; "Registrado por X em …" | `upsert_previsao_semana` (`p_itens_realizado`) | semanas ≥ 26/10 → recolhido "Realizado manual (legado)" e não entra em Falta/% (`:691-707`); **excluir sem confirmação** (`:955`) | V |
| P18 | Resultado da semana (R$) | `:734-788` | Previsto / Realizado até agora / Falta realizar / Concluído | apontado real × preço congelado | legado: Previsto/Realizado/Diferença | V |
| P19 | Histórico semanal | `:790-813` | tabela Semana/Previsto/Realizado/%; clique navega; "*" = apontado real | `useApontadoRealSemanas` só p/ semanas em vigência | cores: ≥100 positivo, <70 negativo | V |
| P20 | Exportar "PDF" (na verdade HTML) | `prev/pdf.ts`; botão `:489-493` | "Exportar PDF" + dica "Cmd/Ctrl+P → Salvar como PDF" | nenhuma (gera no navegador) | baixa **`programacao-{semana}.html`** (`pdf.ts:239`); conteúdo: logo, "Programação de Produção", itens, funcionários necessários, uso por máquina, observações de setup, "Resumo final" | V |
| P21 | Indicador indisponível (rotas alternativas) | `produto-canonico/indicadores.ts`; `:194-204` | componente `IndicadorIndisponivel` | — | nunca mostra número de capacidade linear para produto com rotas alternativas | V |

### 1.2 Permissões no servidor
- `previsoes`, `previsao_itens`, `previsao_item_maquinas`, `previsao_dias_produtivos`, `previsao_equipe_semana`, `previsao_item_adicional_etapa`: política `usuario_ativo_full_access` (`mig/20260901201137_rls_policies.sql:112-121`; `mig/20261019100000…:60-62`; `mig/20261022100000…:90`). `upsert_previsao_semana` é `security invoker` **sem checagem de permissão** (`mig/20261022100000…:111-120`). **V**

---

## 2. Capacidade semanal (`/capacidade`)

| # | Funcionalidade | arquivo:linha | Detalhes | Evid. |
|---|---|---|---|---|
| C1 | Navegação de semana | `CapacidadeSemanalPage.tsx:255-259` | ‹ › | V |
| C2 | Resumo textual da alocação | `:269-312` | "foi priorizado e saem 100%…", "ficou faltando N peça(s) — travado pela capacidade de…", "Sobrou capacidade sem uso em…", "Capacidade batendo certinho…" | V |
| C3 | Cards | `:313-331` | Atendidos por completo / Com déficit / Fora da alocação / Horas ociosas | V |
| C4 | Alocação por produto | `:338-362` | "ordenado pelo maior lucro/hora"; colunas Produto/Lucro/hora/Previsto/Alocado/Situação (Atendido, Sem capacidade, Déficit N, sem fluxo, produto excluído) | V |
| C5 | Capacidade por operação | `:364-397` | barra horas usadas/total, máquinas integrais, ociosas | V |
| C6 | Máquinas nesta semana (toggle) | `:401-431`, handler `:142-146` | toggle por máquina; "— em Parada" bloqueia o clique | `upsert_previsao_semana` (`p_maquinas_indisponiveis`) → dispara recálculo da Escala | V |
| C7 | Padrão de dias úteis (global) | `:443-450` | input grava a cada tecla em `atualizarConfiguracoesEmpresa` | configuração global da empresa | V |
| C8 | Indisponível p/ rotas alternativas | `:335-336` | `IndicadorIndisponivel` | V |
| — | Meta usada pela Sidebar | `:45-46` (I: trecho lido) | margem fixa **20%** | V |

---

## 3. Faltas e Ausências (`/producao-real/ausencias`)

| # | Funcionalidade | arquivo:linha | Detalhes | Evid. |
|---|---|---|---|---|
| A1 | Lista com filtros | `AusenciasPage.tsx:276-326` | filtros Funcionário, Tipo; "Filtrar", "Mês atual"; vazio "Nenhuma ausência encontrada no período." | V |
| A2 | Registrar ausência (1 dia / lote) | `RegistrarAusenciaModal.tsx` | Funcionário, Data, "Dias que serão criados (um registro por dia)", Tipo (`calculations.ts:30-36`: Falta dia inteiro, Atraso, Saída antecipada, Saída durante expediente, Atestado, Falta justificada), horários, Observação; resumo do lote (criados / já registrados / conflitos / ignorados) | RPCs `registrar_ausencia_funcionario`, `registrar_ausencias_funcionario_lote` (`useAusenciasFuncionarios.ts:188,212`) | V |
| A3 | Atraso em aberto | `RegistrarAusenciaModal.tsx:280-298`; `atrasoAberto.ts` | "ainda não chegou"; início "Início da manhã"/"Após o almoço"; só hoje ("Atraso em aberto só pode ser registrado para hoje.") | RPC `abrir_atraso_funcionario` | V |
| A4 | Funcionário chegou / informar chegada | `AusenciasPage.tsx:350-353`; `AusenciaDetalheModal.tsx:152-178` | "FUNCIONÁRIO CHEGOU" (só hoje), "INFORMAR HORÁRIO DE CHEGADA", "Registrar chegada" | RPC `encerrar_atraso_funcionario` | V |
| A5 | Corrigir horário inicial do atraso | `AusenciaDetalheModal.tsx:154,185-199` | "Motivo da correção (obrigatório)" | RPC `corrigir_inicio_atraso_aberto` | V |
| A6 | Editar ausência | `AusenciaDetalheModal.tsx:157,206-288` | "Motivo da alteração (obrigatório)" | RPC `editar_ausencia_funcionario` | V |
| A7 | Resumo do período | `AusenciasPage.tsx:378-398` | Horas previstas, perdidas, disponibilidade; por funcionário | V |
| A8 | Fechamento de atrasos vencidos | `useAusenciasFuncionarios.ts:153`; `api/drenar/route.ts:43`; pg_cron 17:00/17:05/06:05 SP (`mig/20261105140000…:75-77`) | RPC `fechar_atrasos_vencidos` | V |
| — | Exclusão de ausência | nenhuma ação de excluir encontrada na UI | — | V (ausência) |

Cada gravação gera evento da Escala (outbox) e chama `/api/escala/processar` (I: comentário `api/processar/route.ts:354-366`).

---

## 4. Estoque intermediário / WIP

| # | Funcionalidade | arquivo:linha | Detalhes | Evid. |
|---|---|---|---|---|
| W1 | Ver controles | `EstoqueIntermediario.tsx:100-140`; `GET /api/escala/wip` (`route.ts:614-629`) | cartões par Origem → Seguinte, status, Estimado / Confirmado disponível / Usado nesta semana / Última confirmação; limite | leitura exige `previsao`, `escala_producao` ou `escala_wip_confirmar` (`lib/esc/wipServico.ts:26`); RLS idem (`mig/20261023100000…:136`) | V |
| W2 | Confirmar saldo | `:142-170` | "Confirmar saldo", input "Quantidade confirmada (peças)", Motivo; sucesso "Saldo confirmado. A Escala será recalculada." | POST `acao=confirmar` | escrita: admin ou `escala_wip_confirmar` (`wipServico.ts:25`); motivo ≥3 se diferente do estimado (`:77`); data não futura (`:73`) | V |
| W3 | Ajustar | `:143-170` | "Ajustar", "Ajuste (+ soma / − tira)"; motivo obrigatório | POST `acao=ajustar` | ≠0; motivo ≥3; não deixar saldo negativo (`wipServico.ts:89-95`) | V |
| W4 | Controlar novo par de etapas | `:180-204` | select par, saldo inicial | POST `acao=criar_controle` | saldo ≥0 (`:106`) | V |
| W5 | Ativar/desativar controle | só API (`route.ts:648-650`) | **sem botão na UI** | V |
| W6 | Somente leitura | `:108` | "Somente leitura: confirmar e ajustar exige a permissão de estoque intermediário (ou administrador)." | V |
| W7 | Modo WIP | RPC `escala_wip_modo` (`route.ts:623`) | flag decide sugestão por etapa e limites | V |

---

## 5. Escala de Produção (`/escala-producao`)

| # | Funcionalidade | arquivo:linha | Detalhes | Consultas / gravações | Evid. |
|---|---|---|---|---|---|
| E1 | Navegação de semana e dias | `EscalaProducaoPage.tsx:249-253`, `:300-306` | ‹ › semana; pílulas por dia (dia padrão = hoje ou próximo) | `useEscalaProducao.ts:89-141` lê `previsoes`, `maquinas`, `produtos`, `operacoes`, `funcionarios_elegibilidade`, `escala_recurso_indisponivel`, `escala_producao_eventos`, `escala_producao_dias`, `escala_producao_alocacoes`, RPC `escala_revezamento_regras` | V |
| E2 | Grade funcionário × período | `components/GradeEscala.tsx` | máquina, produto(s) + peças, operação; badges "⚠ repete operação", "manual"; "Sem posto — {motivo}"; "— ausente / fora da equipe"; período passado/atual/futuro (relógio 30 s, `:102-106`) | — | V |
| E3 | Gerar / Regerar | `:261-263`, `:130-135` | "Gerar escala" / "Regerar a partir do próximo período" / "Processando…"; **sem confirmação**; sucesso "Escala calculada no servidor." | `POST /api/escala/gerar` (`escala_producao`; 409 com Fechamento Físico ativo ou modo manual) | V |
| E4 | Troca manual | `components/ModaisEscala.tsx:5-43`; `:137-143`; validação local `rotacao.ts` | modal "Trocar funcionários": "Trocar com", "Motivo da troca (obrigatório)" (≥3, máx 200); opções que violam revezamento desabilitadas; "Troca salva." | RPC `escala_trocar_alocacoes` (`escala_pode_operar()`; período já iniciado → `ESCALA_PERIODO_NAO_EDITAVEL`) `mig/20261106100000…:291-319` | V |
| E5 | Tornar recurso indisponível | `ModaisEscala.tsx:45-88`; `:145-151` | Motivo (Setup, Manutenção, Falta de material, Problema operacional, Outros), Observação; "Recurso indisponível — períodos futuros recalculados." | RPC `escala_bloquear_recurso` (`mig/20261105110000…:243`) + `/processar` | V |
| E6 | Liberar bloqueio manual | `:353-354`, `:153-156` | "Liberar bloqueio manual"; Parada só libera em Produção Real | RPC `escala_liberar_recurso` (`ESCALA_LIBERACAO_PELA_PARADA`) | V |
| E7 | Painel de recursos | `:324-363` | lista de máquinas da Previsão: "disponível"/"INDISPONÍVEL — Parada/Bloqueio manual … desde … afeta a partir de …" | — | V |
| E8 | Alertas gerenciais | `components/AlertasEscala.tsx:30-95` | subcarga, gargalo sem operador, demanda não atendida, risco de falta de material, revezamento, replanejamento não aplicado, máquina fora do roteiro, WIP acima do limite, sem funcionários | — | V |
| E9 | Fila/outbox na tela | `:90-99`, `:272-287` | auto-drena ao abrir; banner "N alteração(ões) aguardando recálculo." + "Processar agora"; esgotados: "Uma atualização automática da escala não pôde ser processada." + "Tentar novamente" | `/api/escala/processar`, `/api/escala/reprocessar` (`escala_producao`; RPC `escala_reativar_eventos_esgotados`) | V |
| E10 | Selo de fechamento | `fechamento/SeloFechamento.tsx`, `selo.ts:5-25` | "ESCALA CONFIRMADA", "(estimativa parcial)", "AGUARDANDO FECHAMENTO", "RECALCULANDO", "ERRO NO RECÁLCULO — estoque salvo" | `GET /api/escala/fechamento/selo` | V |
| E11 | Período não liberado / plano futuro | `GradeEscala.tsx`; `useLiberacaoDia`; `PlanoFuturoSelo` | badge tracejado "Plano interno/estimado…"; semana em PLANEJAMENTO do produto único = só visualização | RPC `escala_periodo_liberacao` | V |
| E12 | Divisão entre rotas | `produto-canonico/components/DivisaoEntreRotas.tsx:15-16` | "Divisão entre as rotas (plano)" — só leitura | — | V |
| E13 | Pré-checagem 5 min antes do período | `usePreChecagemEscala` (`:74`) | revalida disponibilidade | I |
| E14 | Botão GERAR PDF | `:258-266` | só com `escala_relatorios`; sufixo "· FINAL DISPONÍVEL (vN)" | abre E15 | V |
| E15 | Modal de relatórios da semana | `components/RelatoriosEscalaModal.tsx` | explica PARCIAL/FINAL (sexta 18:00; sábado se produtivo), estado do fechamento automático, "RELATÓRIO FINAL DISPONÍVEL", "BAIXAR PDF", "VER VERSÕES", "Revezamento executado (nova versão vN)", "Escala planejada (nova versão vN)", lista de versões, "Página de verificação", link "/relatorios" | `GET/POST /api/escala/relatorios`, `GET /api/escala/relatorios/{id}/pdf` | V |
| E16 | Estados vazios | `:289-294` | "Não existe Previsão Semanal para esta semana…", "Nenhuma escala gerada para esta semana. Use “Gerar escala”…", "Carregando…" | — | V |

---

## 6. Relatórios semanais em PDF (SHA-256 / QR) e verificação pública

| # | Funcionalidade | arquivo:linha | Detalhes | Evid. |
|---|---|---|---|---|
| R1 | Gerar versão (manual) | `api/relatorios/route.ts:457-472`; `lib/escala-relatorio/servico.ts:35-60` | tipo `planejada`/`executada`; sistema decide parcial/final; snapshot → hash canônico → PDF → SHA-256 do PDF → RPC `escala_relatorio_registrar` | V |
| R2 | Conteúdo do executado | `features/escala-relatorio/conteudo.ts:1-25` | precedência APONTAMENTO > AUSÊNCIA > linha oficial (NÃO_COMPROVADO / OFICIAL_SEM_APONTAMENTO / SEM_POSTO_OFICIAL) > SEM_EVIDÊNCIA; tolerância 30 min; fechamento 18:00 | V |
| R3 | PDF | `features/escala-relatorio/pdf.ts` | A4 paisagem P&B Helvetica, faixa "RELATÓRIO PARCIAL/FINAL", QR para URL de verificação (`:92-93`), tabelas, assinaturas "RESPONSÁVEL PELA PRODUÇÃO", "TESTEMUNHA 1/2" (Nome, CPF, Assinatura, Data) (`:248-257`); determinístico | V |
| R4 | Download | `api/relatorios/[id]/pdf/route.ts`; `servico.ts:100-108` | entrega o PDF armazenado; recusa se SHA-256 não confere ("O PDF armazenado não confere com o hash registrado.") | V |
| R5 | Verificação pública | `app/relatorios/escala/verificar/[id]/page.tsx`; RPC `escala_relatorio_verificar` | "Relatório válido"/"ATENÇÃO: o registro deste relatório está inconsistente", integridade, hashes, versões e alterações posteriores; sem nomes/CPF | V |
| R6 | Conferir PDF recebido | `VerificarArquivo.tsx:13-19` | SHA-256 no navegador; "OK — este arquivo é idêntico…" / "DIFERENTE — …" | V |
| R7 | Fechamento automático | `lib/escala-relatorio/fechamentoAutomatico.ts:1-12`; chamado em `api/drenar/route.ts:55-63` | último dia produtivo 18:00 gera Revezamento EXECUTADO FINAL; retentativa 10 min, máx 12; olha 2 semanas para trás; respeita `escala_relatorio_config.automatico_ativo/desde_semana`; sem e-mail | V |
| R8 | Permissão | API: `escala_relatorios` (403); RLS `has_permissao('escala_relatorios')` (`mig/20261031100000…:94-95`) | V |

### Aba Relatórios (`/relatorios`)

| # | Funcionalidade | arquivo:linha | Detalhes | Evid. |
|---|---|---|---|---|
| RL1 | Arquivo histórico | `RelatoriosPage.tsx`, `ListaArquivo.tsx`, `arquivo.ts`; `GET /api/escala/relatorios/arquivo` (RPC `escala_relatorio_arquivo`) | seção "RELATÓRIOS DE REVEZAMENTO"; colunas Semana/Tipo/Código/Versão/Status/Gerado em/Cobertura/Conformidade/Alterações posteriores/Ações | V |
| RL2 | Filtros | `RelatoriosPage.tsx:176-192` | Ano, Tipo, Status, busca (placeholder "ESC-EXEC-2026-44 ou 26/10/2026", máx 60 no servidor) | V |
| RL3 | Paginação | `:207-208` | "‹ Anterior" / "Próxima ›" | V |
| RL4 | Versões | `ListaArquivo.tsx:23-41` | "Versões (N)"/"Ocultar versões" | V |
| RL5 | Gerar nova versão | `RelatoriosPage.tsx:80-88` | `window.confirm` "Gerar uma NOVA versão do relatório … A vN atual não é alterada."; depois baixa | V |
| RL6 | Baixar PDF | `ListaArquivo.tsx:29,39` | nome `SITTECH_{Revezamento|EscalaPlanejada}_{ini}_a_{fim}_v{n}.pdf` (`arquivo.ts:56`) | V |

---

## 7. Modo TV (`/escala-producao/tv`) — TV de metas

| # | Funcionalidade | arquivo:linha | Detalhes | Evid. |
|---|---|---|---|---|
| T1 | Painel de metas da semana | `esc/tv-metas/PainelMetasTv.tsx`; `metasTv.ts` | título "Produção da semana"; cards por produto (Produzido, meta, %, faltam/excedente); sem R$; "Soma simples de peças, não é capacidade da fábrica"; ordenação: grupo → % crescente → nome (`metasTv.ts:92`) | RPC `tv_metas_producao` | V |
| T2 | Carrossel | `PainelMetasTv.tsx:133-135` | "Visão geral i/N" + "Foco: abaixo da meta" (se >3 cards) | V |
| T3 | Atualização | `src/hooks/useMetasTv.ts:10-47` | polling 15 s; "pendente" após 75 s; revalida ao voltar a aba; "Atualização pendente. Verifique a conexão · última às …" | V |
| T4 | Rodapé | `:190-191` | "Encerrado: …", "Sem meta na semana: …" | V |
| T5 | Wake Lock | `useWakeLockTv`, `esc/tv/wakeLock.ts` | mantém tela acesa; "Wake Lock não suportado" | V |
| T6 | Estados | `:180-182` | "Não foi possível carregar as metas", "Nenhum produto com meta nesta semana", "Previsão da semana ainda não cadastrada"; sem acesso: "Este usuário não tem acesso à TV da fábrica." (`EscalaTvPage.tsx:33`) | V |
| T7 | Escala TV (grade por período) | `src/hooks/useEscalaTv.ts`, `esc/tv.ts` | **não usado por nenhuma página** (só o próprio hook importa) — substituído pela TV de metas em 14/11 | V |

---

## 8. APIs `src/app/api/escala/**`

| Rota | Método | Auth / permissão | Função | Evid. |
|---|---|---|---|---|
| `processar` | POST | qualquer usuário ativo (Bearer) | revalida disponibilidade, drena outbox, modo sombra | V `:379-393` |
| `drenar` | GET/POST | `CRON_SECRET` ou token pg_cron (RPC `escala_agendador_token_valido`); 503 sem config | fecha atrasos, revalida, drena, sombra, fechamento automático de relatórios | V |
| `gerar` | POST | `escala_producao` (403) | gera/regera semana; 409 fechamento físico ativo / modo manual | V |
| `gerar-semana` | GET/POST | `CRON_SECRET` (≥16 chars, timing-safe) | geração automática segunda; 422 sem Previsão; `?agora=` só fora de produção | V |
| `reprocessar` | POST | `escala_producao` | reativa esgotados + drena | V |
| `simular-cobertura` | POST | `previsao` OU `escala_producao` | simulação somente leitura; aceita rascunho de itens | V |
| `wip` | GET/POST | GET autenticado + `verWip`; POST admin/`escala_wip_confirmar` | §4 | V |
| `relatorios`, `relatorios/arquivo`, `relatorios/[id]/pdf` | GET/POST | `escala_relatorios` | §6 | V |
| `fechamento/abrir|confirmar|retry|reabrir|estado|postos|selo|apontamentos` | vários | autenticado; regra `escala_fechamento` em `lib/esc/fechamento/http.ts` (I) | fechamento físico do período (tablet, Produção Real); `confirmar`/`retry` devolvem programação do próximo período | V (rotas) / I (regras) |

## 9. Jobs, cron e agendadores

| Agendador | Definição | O que faz | Evid. |
|---|---|---|---|
| GitHub Actions "Escala - drenar outbox (fallback)" | `.github/workflows/escala-drenar.yml`: `*/5 * * * *` + 6 horários pré-período seg–sáb | chama `/api/escala/drenar`; falha job se HTTP≠200 ou esgotados>0; avisa erros de relatório | V |
| GitHub Actions "gerar semana" | `.github/workflows/escala-gerar-semana.yml`: segunda 09:30/10:30/12:30 UTC (06:30 principal, 07:30/09:30 recuperação) | `/api/escala/gerar-semana?tentativa=` | V |
| Vercel Cron | `vercel.json`: `0 9 * * *` e `0 21 * * 5,6` → `/api/escala/drenar` | diário 06:00 SP; sexta/sábado 18:00 SP (fechamento do relatório) | V |
| pg_cron pré/pós período | `mig/20261105120000…:72`, `mig/20261105170000…:47` → `escala_agendador_chamar` (pg_net) | aciona o worker nos horários dos períodos | V |
| pg_cron atrasos | `mig/20261105140000…:75-77` | `fechar_atrasos_vencidos` 17:00, 17:05, 06:05 SP | V |
| Navegador (fire-and-forget) | `lib/esc/disparar.ts:5-25` | `/api/escala/processar` após ações; re-disparo em +10 min e +20 min em certos fluxos | V |
| Modo sombra | `lib/esc/sombraSupabase.ts` | grava só `escala_sombra_decisoes`, nunca a Escala oficial | V |
| Modo manual | `lib/esc/modoManual.ts:1-14` | 3 flags (`producao_real_modo`, `replanejamento_modo`, `escala_fechamento_fisico_modo`) todas desligadas ⇒ motor não publica; mensagem "Escala automática desativada (modo manual)…" | V |

---

## 10. Extras descobertos (fora da lista do pedido)
1. Encerrar produto na semana (P6) com meta original e previsto operacional.
2. Unificação de produto único com backup via RPC (P16) e "plano futuro" na Escala (E11).
3. Selo de fechamento e liberação de período por fechamento físico (E10, E11).
4. Página pública de verificação com conferência local do SHA-256 do PDF (R5, R6).
5. Atraso em aberto com fechamento automático 17:00 (A3, A8).
6. Revalidação de disponibilidade com invariante pré-período e reconciliação de Parada (`revalidarDisponibilidade.ts`).
7. Modo sombra e modo manual de operação (§9).
8. Harness DEV `/dev/tv-metas`, `/dev/fechamento`, `/dev/apontamento-simplificado` (bloqueados em produção).
9. Previsão aplica indisponibilidade efetiva de máquinas em Parada (`usePrevisoes.ts` final) — Capacidade bloqueia o toggle dessas máquinas.

## 11. Defeitos e inconsistências encontrados (não corrigidos)

| # | Severidade | Achado | Evidência |
|---|---|---|---|
| D1 | Alta (segurança) | Gravação da Previsão não exige a permissão `previsao` no banco: tabelas com política `usuario_ativo_full_access` e `upsert_previsao_semana` é `security invoker` sem checagem. Qualquer usuário ativo (ex.: supervisora só com Apontamento) pode alterar itens/dias/equipe/máquinas via API do Supabase. O gate é só de tela. Contrasta com `previsao_produto_encerrar` e `produto_unico_unificar_previsao`, que checam. | `mig/20260901201137_rls_policies.sql:112-121`; `mig/20261022100000…:111-120` |
| D2 | Média | Botão "Exportar PDF" baixa um arquivo **.html** (`programacao-{semana}.html`), não PDF. | `PrevisaoSemanalPage.tsx:489-493`; `prev/pdf.ts:239` |
| D3 | Média | Nome do PDF de relatório inconsistente em 3 lugares: servidor sempre `SITTECH_Revezamento_{ini}_a_{fim}_vN.pdf` mesmo para "planejada" (`servico.ts:108`, `conteudo.ts:331`); modal da Escala `SITTECH_Revezamento_{semana}_vN_executado|planejado.pdf` (`RelatoriosEscalaModal.tsx:88,119`); aba Relatórios `SITTECH_EscalaPlanejada_…` (`arquivo.ts:56`). | citados |
| D4 | Média | Exclusões sem confirmação: item previsto (✕) e item realizado (✕); também "Regerar a partir do próximo período" sem confirmação. | `ItensPrevistos.tsx:278`; `PrevisaoSemanalPage.tsx:325,955`; `EscalaProducaoPage.tsx:261` |
| D5 | Baixa | Ação `ativar_controle` do WIP existe na API mas não há controle na UI (controle não pode ser desativado pela tela). | `api/wip/route.ts:648-650` |
| D6 | Baixa | Item previsto sem produto/quantidade: o salvar simplesmente não faz nada, sem mensagem. Idem Itens realizados. | `PrevisaoSemanalPage.tsx:279,871` |
| D7 | Baixa | "Padrão de dias úteis por semana" grava configuração **global** a cada tecla, a partir da tela Capacidade (permissão `capacidade`), sem botão salvar/validação. | `CapacidadeSemanalPage.tsx:444-450` |
| D8 | Baixa | Toggle de máquina na Capacidade é `<span onClick>` sem teclado/ARIA. | `CapacidadeSemanalPage.tsx:421` |
| D9 | Baixa | Comentário de `simular-cobertura` diz "Exige a permissão `previsao`", mas o código aceita também `escala_producao`. | `api/simular-cobertura/route.ts:531 vs 553` |
| D10 | Baixa | `/api/escala/gerar` e `/reprocessar` devolvem 403 também para não autenticado (demais rotas usam 401). | `api/gerar/route.ts:251-253` |
| D11 | Baixa | Código morto: hook `useEscalaTv` e `esc/tv.ts` (TV de escala por período) não são usados por nenhuma página. | grep: só `hooks/useEscalaTv.ts` importa |
| D12 | Baixa | Margem da meta: Previsão usa margem digitada (padrão 20, não persistida); Capacidade e Sidebar usam 20% fixo; texto fixo "9% de imposto". | `PrevisaoSemanalPage.tsx:241,600`; `CapacidadeSemanalPage.tsx:46` |
| D13 | Baixa | Comentário do worker cita "sexta/sábado/domingo 18:00", mas o Vercel Cron só cobre sexta e sábado e os textos da tela dizem "sexta; sábado se produtivo" (domingo depende do cron de 5 min do GitHub). | `api/drenar/route.ts:55`; `vercel.json`; `RelatoriosEscalaModal.tsx:62` |
| D14 | Baixa | Página de verificação converte horário com `-3h` fixo (sem fuso); correto hoje (sem horário de verão), frágil se a regra mudar. | `verificar/[id]/page.tsx:11-15` |
| D15 | Informativo | Encerramento de produto tem campo `reaberto_em` no banco, mas não existe ação de reabrir na UI. | `prev/encerramento.ts` (`lerEncerramentos`) |
| D16 | Informativo | Mensagem de sucesso "Recurso indisponível — períodos futuros recalculados." aparece mesmo que o recálculo (best-effort) ainda esteja pendente. | `EscalaProducaoPage.tsx:150`; `useEscalaProducao.ts:206` |
| D17 | Informativo | Ausências: não há ação de excluir na tela, embora o processador da Escala mencione "ausência … removida". | `AusenciaDetalheModal.tsx`; `api/processar/route.ts:356` |

## 12. Limites desta leitura
- Regras internas do motor (`esc/gerarEscala.ts`, `esc/fluxo/**`, `lib/esc/supabaseIO.ts`) e do fechamento físico (`lib/esc/fechamento/**`) foram lidas apenas nos cabeçalhos — marcadas como I quando citadas.
- Nada foi executado no navegador; textos de tela vêm do código-fonte.
