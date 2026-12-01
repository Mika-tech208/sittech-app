# Inventário funcional 03 — Produção Real

> Fonte: worktree `chore/precision-ui-fase0` (commit `a414a62`, igual à produção). Somente leitura do código; nenhum banco foi acessado.
> Legenda de evidência: **V** = VERIFICADO NO CÓDIGO (arquivo:linha) · **I** = INFERIDO (dedução a partir do código/migrations; não confirmado em PROD).
> Caminhos abreviados: `pr/` = `src/features/producao-real/`, `hooks/` = `src/hooks/`, `fech/` = `src/lib/escala/fechamento/`, `mig/` = `supabase/migrations/`.
> Observação sobre RPCs: o corpo vem das migrations do repositório. Se alguma função foi alterada em PROD fora das migrations, a regra pode divergir (**I**).

---

## 0. Visão geral do módulo

| Item | Detalhe | Evid. |
|---|---|---|
| Grupo no menu | "Produção real" aparece se o usuário tem qualquer uma de: `producao_real_apontamento`, `producao_real_apontamentos_realizados`, `producao_real_historico`, `producao_real_ocorrencias`, `ausencias_funcionarios` (admin sempre) | V `src/lib/permissoes.ts:113-123`, `src/components/shell/Sidebar.tsx:250` |
| Itens do menu | Apontamento (`/producao-real`), Apontamentos realizados, Visão geral, Produtividade (`/producao-real/indicadores`), Funcionários, Desvios, Paradas, Validação da previsão, Faltas e Ausências (fora deste inventário), Dados importados | V `Sidebar.tsx:258-286` |
| Preset "Supervisão de produção" | marca só `producao_real_apontamento` + `producao_real_apontamentos_realizados` + `ausencias_funcionarios` (sem histórico nem ocorrências) | V `permissoes.ts:93-97` |
| Regra admin | `papel === "admin"` passa em tudo, na UI (`temPermissao`) e no banco (`is_admin()` dentro de `has_permissao`) | V `permissoes.ts:101-108`, `mig/20260902190000_permissoes_por_usuario.sql:78-94` |
| Padrão de página | Toda rota: `useAuthSession` → cadastros-base → funcionários → máquinas → …; enquanto carrega mostra `LoginScreen` em modo loading; sem permissão mostra Sidebar + `AcessoNegado` | V ex. `pr/ProducaoRealPainelPage.tsx:339-393` |
| Recursos de shell em todas as páginas | Sidebar (card "Meta semanal" só com `financeiro`), TopBar (tema claro/escuro, **modo privado** que oculta valores), "Minha conta" (troca de senha), tela de recuperação de senha | V `Sidebar.tsx:313`, `ProducaoRealPainelPage.tsx:70-75, 422-430, 620-632` |

---

## 1. Apontamento (painel de chão de fábrica) — `/producao-real`

Arquivos: `src/app/producao-real/page.tsx` → `pr/ProducaoRealPainelPage.tsx` (756 l.), `hooks/useProducaoRealPainel.ts`, modais em `pr/*.tsx`, `pr/fechamento/*`, `pr/apontamento-simplificado/*`.

### 1.1 Permissões usadas na tela

| Chave | Efeito na UI | Onde no servidor | Evid. |
|---|---|---|---|
| `producao_real_apontamento` | Acesso à rota (senão `AcessoNegado`) | RLS SELECT `apontamentos_producao`; `/postos`, `/estado`, `/selo` aceitam | V `ProducaoRealPainelPage.tsx:365`; `mig/20260908180000…:55-62`; `fech/httpPostos.ts:15`; `fech/http.ts:131,144` |
| `producao_real_ocorrencias` | Botão "Informar máquina parada" e pill clicável "Parada agora" | Só `/api/push/notify-ocorrencia` exige. **As RPCs `abrir_/encerrar_ocorrencia_maquina` não checam permissão** (só usuário ativo) | V `ProducaoRealPainelPage.tsx:395,475,559`; `src/app/api/push/notify-ocorrencia/route.ts:75`; I `mig/20260902150000…` (sem `has_permissao`) |
| `escala_fechamento` | Mostra selo, botão "FECHAR PERÍODO…", fluxo único de apontamento, botão "FECHAR {período anterior}" | Todas as APIs `/api/escala/fechamento/abrir|confirmar|retry|apontamentos|reabrir` | V `ProducaoRealPainelPage.tsx:166,483-493,278,516`; `fech/http.ts:16,49,66,84,99`; `fech/httpApontamentos.ts:11-14,30` |
| `escala_fechamento_excecao` | Botão "REGULARIZAR APONTAMENTOS ANTERIORES"; "Opções do administrador → Fechar SEM contagem" | RPCs `regularizar_*`/`regularizacao_historica_estado`; `/confirmar` com `excecao_motivo` | V `ProducaoRealPainelPage.tsx:168,434,513`; `fech/http.ts:17,87`; `mig/20261114100000…:108,126` |
| `producao_real_apontamentos_realizados` | Botão "Transformar em produção realizada" no resumo de card fechado | RPC `converter_apontamento_sem_producao_para_producao` | V `ProducaoRealPainelPage.tsx:710`; `mig/20260917120000…:76` |

### 1.2 Funcionalidades

| # | Funcionalidade | Componente / arquivo | Campos / botões / estados | Consultas e gravações | Regras de negócio e validações | Evid. |
|---|---|---|---|---|---|---|
| 1.2.1 | **Resolver período atual** (modo automático) | `useProducaoRealPainel` | Cabeçalho "Período atual", nome (ex. T2), "HH:MM às HH:MM" | RPC `resolver_periodo_por_horario(p_hora_local)` (hora SP); `periodos.nome`; erro: msg da RPC ou "Não foi possível identificar o período atual." | Data/hora sempre em America/Sao_Paulo; períodos não cruzam meia-noite | V `hooks/useProducaoRealPainel.ts:89-94,139-151,190-204` |
| 1.2.2 | **Grade de tiles (máquinas)** | `ProducaoRealPainelPage` | Tile: nome, pill PENDENTE / texto APONTADO / SEM PRODUÇÃO / pill "Parada agora"; rodapé: `produto · N un.` (+ "· N lançamentos"), motivo sem produção, ou `motivo · tempo decorrido` da ocorrência; teclado Enter/Espaço | `apontamentos_producao` (data+período) e `ocorrencias_maquina` abertas (qualquer período) | Estado do período e estado da máquina são independentes; clique no corpo abre fluxo; clique na pill (stopPropagation) abre encerramento | V `ProducaoRealPainelPage.tsx:543-590`; `useProducaoRealPainel.ts:153-222` |
| 1.2.3 | Progresso e legenda | idem | Barra "**N** de M máquinas fechadas"; legenda "Pendentes primeiro" + contagem pendentes/apontadas/sem produção | só estado já carregado | Ordenação real = **nome da máquina** (`ordenarMaquinasPorNome`), não por estado (ver defeito D1) | V `:95-98,221-237,465-472,531-539` |
| 1.2.4 | **Grade derivada da escala (fechamento físico ATIVO)** | `estadoDaGrade`, `filtrarGradeProgramada` | Estados: carregando ("Carregando os postos programados…"), erro ("NÃO FOI POSSÍVEL CARREGAR OS POSTOS PROGRAMADOS." + "Tentar de novo"), não liberada ("AGUARDANDO NOVA PROGRAMAÇÃO — …"), legado (todas as máquinas ativas), programada | GET `/api/escala/fechamento/postos?data&periodo_id` | FAIL CLOSED: com modo `ativo` nunca mostra "todas as máquinas"; grade = postos programados + extras adicionados + máquinas já apontadas. Modo `desligado`/`sombra` ⇒ fluxo legado | V `ProducaoRealPainelPage.tsx:184-214,503-528`; `pr/fechamento/textos.ts:15-28`; `fech/httpPostos.ts:17-31` |
| 1.2.5 | Mensagens vazias | idem | "Nenhuma máquina ativa cadastrada." (legado) · "Nenhum posto programado neste período." + "+ ADICIONAR APONTAMENTO" | — | — | V `:522-528` |
| 1.2.6 | **Escolha de fluxo** (tile pendente) | `pr/EscolhaFluxoModal.tsx` | "O que aconteceu neste período?" → "Registrar produção" / "Sem produção neste período" / "Cancelar" | nada grava | Se `fluxoUnicoDeApontamento` (fechamento ativo + grade programada + `escala_fechamento` + período atual), o clique abre o **Fechamento** em vez deste modal | V `EscolhaFluxoModal.tsx:16-36`; `ProducaoRealPainelPage.tsx:278-287` |
| 1.2.7 | **Registrar produção** | `pr/ApontamentoModal.tsx` | Produto (só elegíveis da máquina), Funcionário (ativos), Quantidade produzida, Refugo (padrão 0), Paradas do período, Observação (opcional); "Salvar apontamento"/"Salvando…", "Cancelar" | RPC `registrar_apontamento_producao` (ou `_retroativo` com `p_data`,`p_periodo_id`); depois lê `apontamento_paradas.minutos`; dispara `agendarFechamentoEscala()` (POST `/api/escala/processar` agora, +10 min e +20 min) | Botão só habilita com produto, funcionário e quantidade ≥ 0; idempotência por `crypto.randomUUID()` gerado na abertura; servidor: etapa única do roteiro máquina×produto, meta > 0, refugo ≤ produzido, produto/funcionário/máquina ativos, unicidade máquina+período+produto+operador. Confirmação: "✓ Apontamento salvo", produto · un., **Performance** (`produzida / (meta × tempo produtivo/duração) × 100`, sem teto; "N/A" se denominador 0), "Tempo parado: N min"; botões "Próxima máquina" (próxima pendente, circular) / "Ver todas". Mensagem vazia: "Nenhum produto elegível cadastrado para esta máquina." | V `ApontamentoModal.tsx:93-188,217-264`; `pr/calculations.ts:23-44`; `src/lib/escala/disparar.ts:22-26`; `mig/20261119110000…:52-149` |
| 1.2.8 | Filtro de produtos elegíveis | `hooks/useProdutosElegiveisPorMaquina.ts` | — | `roteiro_etapa_maquinas → roteiro_etapas → produtos` (ativos), + guarda de produto canônico (`lerGuardaProdutos`) por data | Ordem alfabética; produto único filtra por data do lançamento | V `useProdutosElegiveisPorMaquina.ts:25-70` |
| 1.2.9 | **Paradas manuais** do período | `pr/ParadasManuaisEditor.tsx` | "+ Adicionar parada", Motivo (motivos ativos), Minutos (>0), Descrição se o motivo `exigeDescricao`; ✎ editar, ✕ remover; paradas automáticas (de ocorrência) com 🔒 "Registrada automaticamente por ocorrência"; "Tempo parado total: N min" | enviado em `p_paradas` (`motivo_id`, `minutos`, `descricao`); `motivos_parada` ativos | Editar = remove a linha e repõe no formulário; soma não pode passar a duração do período (servidor: "A soma das paradas não pode ultrapassar a duração do período.") | V `ParadasManuaisEditor.tsx:184-291`; `hooks/useMotivosParada.ts:35-38`; `calculations.ts:219` |
| 1.2.10 | **Sem produção** | `pr/SemProducaoModal.tsx` | Motivos (botões): Sem programação, Falta de material, Falta de operador, Manutenção programada, Outro (Outro exige "Descrição"); "Confirmar" | RPC `registrar_sem_producao` / `registrar_sem_producao_retroativo`; `agendarFechamentoEscala()` | Idempotência por UUID; "sem produção" não coexiste com produção (gatilho). Confirmação: "✓ Período fechado" + "Sem produção — {motivo}" (ver D9) | V `SemProducaoModal.tsx:13-19,52-86,93-94`; `mig/20261119110000…:11-26` |
| 1.2.11 | Mensagens de erro do lançamento | `mensagemErroRegistrarLancamento` | Textos exatos, ex.: "Este período já está confirmado. Para corrigir, é preciso reabrir o período." · "Já existe um lançamento desta máquina com o mesmo produto e operador neste período. Edite o existente ou lance outro produto/operador." · "Esta máquina já tem produção lançada neste período; não dá para marcar \"sem produção\"." · "Este produto não tem meta cadastrada para o período atual." · "A quantidade de refugo não pode ser maior que a produzida." · "Sua sessão expirou — faça login de novo." · padrão "Não foi possível salvar o lançamento. Tente novamente." | — | Tradução por substring da mensagem da RPC | V `pr/calculations.ts:201-225` |
| 1.2.12 | **Várias linhas por máquina/período** (dois produtos ou troca de operador) | `lancamentosMaquina.ts`, painel | Tile mostra "A + B · soma un. · N lançamentos"; ao clicar em máquina fechada com >1 linha: modal "{máquina} — N lançamentos neste período / Escolha qual lançamento abrir:" | — | Linha única por (máquina, data, período, produto, operador); um "sem produção" por máquina/período | V `pr/lancamentosMaquina.ts:1-40`; `ProducaoRealPainelPage.tsx:142-144,688-703`; `mig/20261119110000…:7-9` |
| 1.2.13 | **Adicionar apontamento** (fora da escala / outro produto/operador) | painel (modal inline) | "+ ADICIONAR APONTAMENTO"; legenda "só para máquina que trabalhou fora da programação"; lista de máquinas; legado: "— já lançada (N): adicionar outro produto/operador", "— marcada sem produção"; vazio: "Nenhuma máquina ativa." / "Todas as máquinas ativas já estão na lista."; "Cancelar" | — (abre 1.2.6) | Em modo programado as candidatas são as máquinas fora da escala; a máquina escolhida entra na grade como "extra" (só na sessão). Com fluxo único, abre o Fechamento | V `ProducaoRealPainelPage.tsx:212-214,591-618` |
| 1.2.14 | **Resumo de card fechado** (apontado/sem produção) | reaproveita `ResumoApontamentoModal` (ver §2.3) | — | `useApontamentosRealizados.buscar({maquinaId, periodoId, dataInicial=dataFinal})`; erro: "Não foi possível carregar este apontamento. Atualize a página e tente de novo." | Após editar/excluir, `painel.recarregar()` relê do banco | V `ProducaoRealPainelPage.tsx:117-145,705-721` |
| 1.2.15 | **Outro período / retroativo** | `pr/PeriodoSeletorModal.tsx` | Pill "Outro período" / "Voltar para período atual"; Data (DatePicker, máx. hoje), Período (só encerrados); "Ver este período"/"Cancelar"; vazio: "Nenhum período encerrado nessa data ainda."; plano futuro: `TEXTO_PLANO_FUTURO_CURTO`; badge "Período anterior"; cabeçalho mostra data dd/mm/aaaa | `periodos` (id, inicio, fim) | Hoje: só `fim <= hora atual`; datas de semana em PLANEJAMENTO (produto único) bloqueadas na UI e na seleção; servidor: "Não é possível lançar um apontamento para uma data futura" / "O período … de hoje ainda não terminou — use o lançamento automático" | V `PeriodoSeletorModal.tsx:314-378`; `ProducaoRealPainelPage.tsx:440-463,723-734`; `mig/20260902180000…:385,394` |
| 1.2.16 | **Informar máquina parada** (abrir ocorrência) | `pr/AbrirOcorrenciaModal.tsx` | Máquina (ativas sem ocorrência aberta; vazio: "Nenhuma máquina disponível — todas já têm ocorrência aberta."), Produto (elegíveis; "Selecione a máquina primeiro"), Funcionário, Tipo/motivo (`motivos_parada` ativos e `vinculavel_ocorrencia`), "O que aconteceu?"; botão vermelho "Informar máquina parada"; confirmação "🔴 Máquina parada" | RPC `abrir_ocorrencia_maquina`; push `POST /api/push/notify-ocorrencia`; `dispararProcessamentoEscala()` | Todos os campos obrigatórios; abertura sempre "agora" (servidor); trocar máquina limpa produto. Erros: "Esta máquina já tem uma ocorrência aberta.", "Este motivo não pode ser usado para abrir uma ocorrência.", "Descreva o que aconteceu." | V `AbrirOcorrenciaModal.tsx:53-217`; `calculations.ts:242-256` |
| 1.2.17 | **Encerrar ocorrência** | `pr/EncerrarOcorrenciaModal.tsx` | Resumo congelado (Produto, Funcionário, Motivo, O que aconteceu, Parou às, Tempo decorrido em vermelho), "O que foi feito para resolver?" (obrigatório), "Encerrar parada"; confirmação "✓ Parada encerrada" | RPC `encerrar_ocorrencia_maquina(p_ocorrencia_id, p_descricao_solucao)`; push; `dispararProcessamentoEscala()` | Encerramento = `now()` no servidor. Erros: "Esta ocorrência já foi encerrada.", "Descreva o que foi feito para resolver." | V `EncerrarOcorrenciaModal.tsx:249-329` |
| 1.2.18 | **Selo da programação** | `src/features/escala/fechamento/SeloFechamento.tsx` | ESCALA CONFIRMADA / CONFIRMADA PARCIAL / AGUARDANDO FECHAMENTO / RECALCULANDO / ERRO + período e hora | GET `/api/escala/fechamento/selo` | Só com `escala_fechamento` **e** modo `ativo` | V `ProducaoRealPainelPage.tsx:483`; `fech/http.ts:143-157` |
| 1.2.19 | **Botão de fechamento físico** | painel | "FECHAR PERÍODO E GERAR PRÓXIMA PROGRAMAÇÃO" / "Estoque salvo — gerar a programação de novo" (ERRO_RECALCULO) / banner "✓ {P} fechado fisicamente — próximo período CONFIRMADO" | GET `/api/escala/fechamento/estado` | Aparece se `escala_fechamento`, modo ≠ desligado, e (faltam ≤5 min para o fim do período, período passado, ou todos os tiles resolvidos) | V `ProducaoRealPainelPage.tsx:178-183,215-219,485-493` |
| 1.2.20 | Banner "tudo fechado" | `textoApontamentosCompletos` | Legado: "✓ Período fechado — todas as máquinas apontadas"; ativo: "✓ Apontamentos completos — FALTA o fechamento físico (estoques) para gerar a próxima programação" / "… e estoque físico confirmado" | — | — | V `pr/fechamento/textos.ts:3-6`; `ProducaoRealPainelPage.tsx:495-497` |
| 1.2.21 | **Bloqueio de plano futuro (produto único)** | `BloqueioPlanoFuturo`, `useModoProdutoUnico` | Grade vazia + aviso; esconde ocorrência e regularização | `escala_parametros` (via `lerParametrosProdutoUnico`) + RPC `escala_operacao_manual` | Semana em PLANEJAMENTO não tem postos, apontamento nem fechamento; fail-closed até carregar; operação manual desliga o bloqueio | V `ProducaoRealPainelPage.tsx:174-177,501-502`; `hooks/useModoProdutoUnico.ts:20-48` |
| 1.2.22 | Atalho "FECHAR {período anterior}" | painel | Botão no estado "não liberada" | troca `periodoSelecionado` para o predecessor (de `escala_periodo_liberacao`) | Só com `escala_fechamento` | V `ProducaoRealPainelPage.tsx:516-520`; `src/app/api/escala/fechamento/postos/route.ts:23` |

### 1.3 Fechamento físico do período — `FechamentoPeriodoModal`

Arquivos: `pr/fechamento/FechamentoPeriodoModal.tsx`, `pr/fechamento/api.ts`, `pr/apontamento-simplificado/*`, `fech/*`, rotas `src/app/api/escala/fechamento/*`.

| # | Funcionalidade | Campos / botões / estados / mensagens | Consultas e gravações | Regras e validações | Evid. |
|---|---|---|---|---|---|
| 1.3.1 | Abertura da janela de fechamento | Fases: carregando ("Carregando estimativas do sistema…"), form, salvando ("Salvando estado físico…"), recalculando ("Recalculando {próximo}…"), confirmado, erro_recalculo, bloqueado | POST `/abrir` → `escala_fechamento_abrir` (TTL 30 min, tabela `escala_fechamento_aberturas`) | Bloqueios em modo ativo: período em PLANEJAMENTO, "Fechamento físico automático disponível apenas para semanas com corte-v1 ativo.", "Buffer físico não cadastrado: …" (diagnóstico listado + "Avise o administrador…"), "Este período já foi fechado.", "Fechamento físico desligado." | V `FechamentoPeriodoModal.tsx:42-51,133-146`; `fech/orquestrador.ts:31-45`; `fech/supabaseFechamento.ts:169`; `src/features/escala/fechamento/tipos.ts:45` |
| 1.3.2 | Barra de 6 passos | Apontamentos dos postos · Apontamento extra · Inventário físico · Fechar período · Recalcular · Nova programação | — | Estado puro (`estadoDosPassos`) | V `pr/apontamento-simplificado/passos.ts:1-16`; `PassosFechamento.tsx` |
| 1.3.3 | **Apontamento simplificado / postos** (fluxo único) | Cartão por posto programado: "Programado: {pessoa} · {produto} · {operação} · N pç"; Produzido, Refugo, "NÃO PRODUZIU" (motivos: Sem material, Parada, Ausência / sem operador, Setup / regulagem, Falta de componente, Outro c/ descrição ≥3); "Desfazer — vou informar a produção"; "Alterar máquina / operador / produto"; Operação derivada ("definida pela máquina e produto"); tags LANÇADO NO PAINEL (somente leitura: "corrija em Apontamentos realizados"), SALVO, ALTERADO DO PLANEJADO, FORA DA ESCALA; resumo "✓ N/N postos programados resolvidos" ou "⚠ x/N … — falta: …"; "+ ADICIONAR APONTAMENTO" (extra), "Remover este apontamento extra", "SALVAR APONTAMENTOS", "Alterações não salvas", "N apontamento(s) salvos." | GET/POST `/api/escala/fechamento/apontamentos` → leitura de `escala_producao_alocacoes`, catálogos, `apontamento_planejado_real`; gravação RPC `registrar_apontamentos_fechamento` **como o usuário** (transação única; "Nada foi gravado.") | Exige `escala_fechamento` e flag `apontamento_simplificado_modo = ativo` (desligado ⇒ "APONTAMENTOS DO FECHAMENTO INDISPONÍVEIS…" e bloqueio); validações: "Escolha a máquina.", "Escolha o motivo do NÃO PRODUZIU.", "Descreva o motivo (Outro).", "Escolha o produto.", `MENSAGEM_SEM_ETAPA`, "Escolha quem estava no posto.", "Informe o produzido.", "Produzido deve ser um número inteiro (0 ou mais).", "O refugo não pode ser maior que o produzido.", "Há duas linhas na mesma máquina. Cada máquina tem um apontamento por período." (ver D4); máx. 60 linhas; planejado guardado ao lado do real (divergências MAQUINA/OPERADOR/PRODUTO/OPERACAO) | V `PassoApontamentos.tsx:29-221`; `validacao.ts:333-398`; `motivos.ts:9-16`; `diff.ts:5-21`; `payload.ts:6-39`; `fech/httpApontamentos.ts:13-46`; `fech/apontamentoSimplificado.ts:64` |
| 1.3.4 | Execução real do período (ajuste operacional) | Título "EXECUÇÃO REAL DO {P} — N POSTOS" + aviso "Programação original alterada durante o período…" | `escala_execucao_real_periodo` | Única exceção que entrega postos de período não liberado | V `PassoApontamentos.tsx:198-209`; `fech/httpApontamentos.ts:19-23`; `fech/postosProgramados.ts:67` |
| 1.3.5 | Período não liberado (lançado pela regularização) | "PERÍODO LANÇADO FORA DA PROGRAMAÇÃO AUTOMÁTICA" + "Faltam lançamentos de: …" / "✓ Todos os postos programados têm lançamento." | — | Fechamento só completa com todos os postos com lançamento | V `PassoApontamentos.tsx:91-99` |
| 1.3.6 | **Estoque intermediário (buffers)** | Liberado só com todos os postos resolvidos ("O estoque físico é pedido depois que todos os postos estiverem resolvidos."); por buffer: rótulo, "Estimado pelo sistema: N (lo–hi)", campo "Físico" sempre vazio (nunca pré-preenchido) | enviado em `/confirmar` (`buffers[{buffer_id, fisico, motivo:null}]`) | Só inteiro ≥ 0; o físico é a autoridade (sem confirmação de diferença). Servidor: "Faltam apontamentos de N posto(s): …", "Informe o estoque físico: {rótulo}.", "{rótulo}: o estoque não pode ser negativo.", "{rótulo}: informe um número inteiro de peças.", "Buffer informado mais de uma vez." | V `FechamentoPeriodoModal.tsx:54-64,154-168`; `src/features/escala/fechamento/validacao.ts:20-44` |
| 1.3.7 | **Exceção: fechar SEM contagem** | "Opções do administrador" → "Fechar SEM contagem (emergência — fica auditado e a programação será parcialmente estimada)" / "Voltar à contagem"; "Motivo da exceção (obrigatório, fica auditado)" | `/confirmar` com `excecao_motivo` | Só `escala_fechamento_excecao`; motivo ≥ 5 caracteres ("Informe o motivo (mínimo 5 caracteres)…"); resultado marcado `parcial` ("… baseado PARCIALMENTE em estimativa") | V `FechamentoPeriodoModal.tsx:158-174`; `fech/http.ts:87`; `validacao.ts:31-32`; `orquestrador.ts:132` |
| 1.3.8 | **Confirmar e recalcular** | "FECHAR {P} E GERAR {próximo}"; polling de `/estado` a cada 0,9 s; resultado: "{próximo} CONFIRMADO", "Fechamento concluído em N s", tabela Posto/Pessoa/Produto/Peças, "Liberar as máquinas" | POST `/confirmar` → `escala_fechamento_registrar` (inventário + snapshot idempotente por `chave`), trava semanal (`escala_fechamento_trava_*`, 120 s), corte-v1, publicação, drenagem da fila, `escala_fechamento_resultado`; programação lida de `escala_producao_alocacoes` | Duplo clique protegido (`useRef`); HTTP 409 se outro recálculo em andamento ("Outro recálculo desta semana está em andamento. O estoque já está salvo…"); modo sombra grava inventário mas o motor não usa | V `FechamentoPeriodoModal.tsx:66-81,180-198`; `fech/orquestrador.ts:53-132`; `fech/http.ts:19-27,83-96,112-123`; `src/app/api/escala/fechamento/confirmar/route.ts` |
| 1.3.9 | **Retry após ERRO_RECALCULO** | "Estoque salvo. Programação ainda não gerada." + "… A contagem não precisa ser refeita." + "Tentar gerar a programação de novo" | POST `/retry` (`fechamento_id`) | Só modo ativo; "Já confirmado." se duplicado | V `FechamentoPeriodoModal.tsx:82-91,200-206`; `fech/http.ts:98-108` |
| 1.3.10 | Alerta de cadastro (modo sombra) | "[modo sombra] N alerta(s) de cadastro: … Em modo ativo isto BLOQUEARIA o fechamento." | — | — | V `FechamentoPeriodoModal.tsx:178` |

### 1.4 Reabrir período

| Item | Detalhe | Evid. |
|---|---|---|
| Onde aparece | Dentro do resumo/edição de apontamento quando a RPC recusa com `FECHAMENTO_PERIODO_EM_FECHAMENTO` (período CONFIRMADO) | V `pr/ResumoApontamentoModal.tsx:169,221,241,320,406,467`; `pr/fechamento/ReabrirPeriodo.tsx:77-79` |
| UI | "Este período ({P} de dd/mm/aaaa) já está confirmado." / "Para corrigir o lançamento, reabra o período. A correção fica registrada e a janela dura 60 minutos."; campo "Motivo da reabertura (obrigatório)" (3–500); botão "REABRIR PERÍODO"/"Reabrindo…"; sucesso "✓ Período reaberto por 60 minutos. Repita a alteração agora." | V `ReabrirPeriodo.tsx:81-110` |
| Servidor | POST `/api/escala/fechamento/reabrir` → exige `escala_fechamento`; RPC `escala_fechamento_reabrir(p_usuario, p_data, p_periodo, p_motivo, p_ttl_min=60)`; erros `REABERTURA_*` → 422; "Informe o motivo da reabertura." | V `fech/http.ts:65-81` |
| Regra | Não recalcula plano nem retira liberação do período seguinte; auditado | V `fech/http.ts:63-64` |

### 1.5 Regularização histórica — `RegularizacaoHistoricaModal`

| Item | Detalhe | Evid. |
|---|---|---|
| Acesso | Botão "REGULARIZAR APONTAMENTOS ANTERIORES" no painel e em Apontamentos realizados; UI e RPC exigem `escala_fechamento_excecao` (ou admin); RLS das tabelas `regularizacao_historica_datas` e `apontamento_regularizacao_historica` idem | V `ProducaoRealPainelPage.tsx:434-436,513-515`; `ApontamentosRealizadosPage.tsx:248-250`; `mig/20261114100000…:24,45,108,126` |
| Título / aviso | "REGULARIZAÇÃO HISTÓRICA ADMINISTRATIVA" + "Registre o que realmente aconteceu… origem REGULARIZACAO_HISTORICA. Não recalcula nem altera a escala, o inventário ou o fechamento de hoje." | V `RegularizacaoHistoricaModal.tsx:146-149` |
| Campos | 1. Data (só datas liberadas, exclui semana em PLANEJAMENTO), 2. Período (botões com contagem), lista "Apontamentos existentes (N)" (Editar, Excluir → "Confirmar exclusão"), 3. Máquina, checkbox "SEM PRODUÇÃO…" (+ Motivo, descrição se Outro, máx. 200), 4. Operador, 5. Produto (só da máquina), 6. Operação (select se ambígua; senão somente leitura), 7. Produzido, 8. Refugo; botões "Salvar e adicionar outro"/"Salvar alteração", "Cancelar edição", "Concluir" | V `:155-235` |
| RPCs | `regularizacao_historica_estado(p_data)`, `regularizar_apontamento_historico`, `regularizar_sem_producao_historico`, `regularizar_excluir_apontamento_historico` (com `p_substituir=false`) | V `:77,117-122,133` |
| Validações | Produção: data, máquina, operador, produto, etapa, produzido ≥ 0, 0 ≤ refugo ≤ produzido; sem produção: motivo (+ descrição se Outro). Mensagens traduzidas: "Esta máquina não tem este produto/operação cadastrado no roteiro.", "Já existe apontamento desta máquina neste período. Use Editar na lista.", "Esta data não está liberada para regularização.", "Só é possível regularizar datas anteriores a hoje.", "Apenas administradores/perfil superior podem regularizar.", etc. | V `:25-44,110-112` |
| Estados | "Carregando…", "Nenhuma data está liberada para regularização.", aviso "Fechamento deste período: {estado}. A regularização é permitida mesmo assim.", "Apontamento incluído./atualizado. Pode lançar o próximo.", "Apontamento excluído (registro anterior guardado na auditoria)." | V `:126,136,151-152,168` |

---

## 2. Apontamentos realizados — `/producao-real/apontamentos`

Arquivos: `pr/ApontamentosRealizadosPage.tsx`, `hooks/useApontamentosRealizados.ts`, `pr/ResumoApontamentoModal.tsx`.

| # | Funcionalidade | Detalhe | Evid. |
|---|---|---|---|
| 2.1 | Acesso | UI: `producao_real_apontamentos_realizados`; RLS SELECT de `apontamentos_producao` aceita apontamento/realizados/histórico/ocorrências | V `ApontamentosRealizadosPage.tsx:180,204`; `mig/20260908180000…:55-62` |
| 2.2 | **Lista** | Busca automática dos **100 mais recentes** ao abrir; ordem `data desc, hora_lancamento desc`; linha: "dd/mm/aaaa · período · máquina", indicador de performance, pill "Apontado"/"Sem produção"; detalhe "produto · funcionário · N un. (refugo R)" ou motivo; aviso "Mostrando os 100 mais recentes — refine os filtros para ver outros."; vazio "Nenhum apontamento encontrado."; erro "Não foi possível buscar os apontamentos." | V `useApontamentosRealizados.ts:125-174`; `ApontamentosRealizadosPage.tsx:323-357` |
| 2.3 | **Filtros** (painel recolhível "Filtros") | Data inicial, Data final, Período, Máquina, Produto, Funcionário (inclui inativos), Status (Produzindo/Sem produção); "Filtrar"/"Limpar". **Sem parâmetros de URL.** Filtros server-side (`gte/lte/eq`) | V `ApontamentosRealizadosPage.tsx:121-131,253-320`; `useApontamentosRealizados.ts:149-155` |
| 2.4 | Nome do funcionário | Resolvido pela view `funcionarios_elegibilidade` (id/nome, sem salário), porque a RLS de `funcionarios` bloquearia | V `ApontamentosRealizadosPage.tsx:102-119`; `hooks/useFuncionariosElegibilidade.ts:43` |
| 2.5 | **Resumo do apontamento** | Status + performance, Produto, Funcionário, Produzido, Refugo, Tempo parado, Observação; ou Motivo/Descrição; botões "Editar apontamento", "Transformar em produção realizada" (só sem produção + permissão), "Excluir apontamento", "Fechar" | V `ResumoApontamentoModal.tsx:263-308` |
| 2.6 | **Edição — produção** | Produto (elegíveis na data do apontamento), Funcionário (ativos + o original se inativo), Quantidade, Refugo, Paradas (manuais editáveis; automáticas 🔒), Observação, **Motivo da alteração (obrigatório)**; aviso "Preencha \"Motivo da alteração\" para poder salvar."; máquina/data/período não editáveis. RPC `editar_apontamento_producao` (auditoria em `apontamento_producao_historico.motivo`) | V `:134-208,335-417`; `mig/20260917100000…:84-191` |
| 2.7 | **Edição — sem produção** | Motivo (5 botões), Descrição se Outro, Motivo da alteração; RPC `editar_apontamento_sem_producao`; link "Na verdade houve produção neste período →" | V `:210-232,418-478` |
| 2.8 | **Conversão sem produção → produção** | Mesmo formulário de produção; aviso "Convertendo de \"Sem produção\" para produção realizada." + "Cancelar conversão"; RPC `converter_apontamento_sem_producao_para_producao` exige `producao_real_apontamentos_realizados` (ou admin); só nesse sentido. Erros: "Você não tem permissão para converter este apontamento em produção realizada.", "Este apontamento já é uma produção — a tela pode estar desatualizada." | V `:142-171,344-348`; `pr/calculations.ts:231-237`; `mig/20260917120000…:76` |
| 2.9 | **Exclusão** | Confirmação "Tem certeza que deseja excluir este apontamento? Esta ação removerá os dados de produção e paradas vinculados a ele." + "Essa ação não pode ser desfeita."; "Sim, excluir apontamento"; RPC `excluir_apontamento_producao` exige **`producao_real_historico`** (ou admin); histórico mantido (FK SET NULL). Erros: "Você não tem permissão para excluir apontamentos.", "Este apontamento já foi excluído ou não existe mais…" | V `ResumoApontamentoModal.tsx:234-249,309-327`; `calculations.ts:261-268`; `mig/20260903160000…:41-90` |
| 2.10 | **Auditoria** | Gravada pelo banco (`apontamento_producao_historico` com motivo; `apontamento_regularizacao_historica` para regularização; log do fechamento em `escala_fechamento_log`). **Não há tela que exiba o histórico de um apontamento** (I: nenhum `from("apontamento_producao_historico")` em `src/`) | V `mig/20260917100000…:66`; I busca em `src/` |
| 2.11 | Exportação | **Não existe** (nenhum CSV/Excel/PDF) | V (ausência de código de exportação na página) |
| 2.12 | Regularização | mesmo modal do §1.5; ao fechar, refaz a busca com os filtros atuais | V `ApontamentosRealizadosPage.tsx:372-374` |

---

## 3. Visão geral — `/producao-real/visao-geral`

Arquivos: `pr/visao-geral/VisaoGeralPage.tsx`, `pr/visao-geral/index.ts` (orquestrador), `components/*`, `hooks/useIndicadoresJanelaHistorica.ts`, `hooks/useOcorrenciasAbertas.ts`.

| Item | Detalhe | Evid. |
|---|---|---|
| Acesso | UI `producao_real_historico`; RPCs `obter_indicadores_producao`/`obter_paradas_producao` exigem `producao_real_historico` no banco | V `VisaoGeralPage.tsx:83,152`; `mig/20260903170000…`, `20260909150000…` (`has_permissao('producao_real_historico')`) |
| Dados | Uma busca de **28 dias** (`JANELA_HISTORICA_BUSCA_DIAS`) via as duas RPCs; ocorrências abertas (`ocorrencias_maquina` com `encerrada_em is null`); previsão da semana atual; `useModelosRotasAlternativas`; "agora" congelado na montagem (sem polling) | V `VisaoGeralPage.tsx:46,85-93,111-118`; `useIndicadoresJanelaHistorica.ts`; `useOcorrenciasAbertas.ts:47-49` |
| Faixas | Saúde da fábrica (semana atual até agora) → link "Produtividade" com `?dataInicial&dataFinal`; Situação da semana (reaproveita Validação com os **últimos 14 dias**) → link Validação; Principais atenções (até 3 incidentes de Desvios) → "Ver desvios →" e clique abre Indicadores/Paradas com `dataInicial,dataFinal,produtoId,maquinaId,operacaoId`; Ocorrências abertas ("Agora") → link `/producao-real`; Paradas (min, R$ estimado, peças, pareto) → "Ver →" Paradas com datas; Recurso mais pressionado → Validação | V `VisaoGeralPage.tsx:203-226`; `visao-geral/index.ts:66-187`; `components/PrincipaisAtencoes.tsx:20-31`; `ParadasResumoCard.tsx:27-33`; `SaudeFabricaCards.tsx:23-58`; `OcorrenciasAbertasCard.tsx:42` |
| Filtros | **Nenhum** (janelas automáticas) | V |
| Estados | "Carregando…"; erros dos hooks ("Não foi possível carregar os dados de produção."); rótulo da janela "… · composição dos domínios já existentes, nada recalculado aqui" | V `VisaoGeralPage.tsx:196-210`; `useIndicadoresJanelaHistorica.ts` |
| Gravações | Nenhuma | V |

---

## 4. Produtividade (Indicadores de Produção) — `/producao-real/indicadores`

Arquivos: `pr/indicadores/IndicadoresProducaoPage.tsx`, `calculations.ts`, `economico.ts`, `components/*`, `hooks/useIndicadoresProducao.ts`.

| Item | Detalhe | Evid. |
|---|---|---|
| Acesso | UI e RPC: `producao_real_historico` | V `IndicadoresProducaoPage.tsx:156,250` |
| **Parâmetros de URL** | `dataInicial` (padrão hoje−6), `dataFinal` (padrão hoje), `produtoId`, `maquinaId`, `operacaoId` — lidos uma vez na montagem | V `:124-131` |
| Filtros (painel aberto por padrão) | Data inicial, Data final, Período, Máquina, Produto, Operação, Funcionário; "Filtrar" / "Limpar" (Limpar volta aos valores iniciais **incluindo os da URL**) | V `:133-149,320-384` |
| Consultas | RPCs `obter_indicadores_producao` e `obter_paradas_producao` com `p_data_inicial, p_data_final, p_produto_id, p_maquina_id, p_operacao_id, p_funcionario_id, p_periodo_id`; busca automática inicial | V `hooks/useIndicadoresProducao.ts:140-141`; `IndicadoresProducaoPage.tsx:161-166` |
| Abas | Resumo geral · Evolução diária · Máquinas · Produtos · Operações · Funcionários · Pareto de paradas · Economia | V `:53-62` |
| Resumo geral | Produção acabada (última etapa) e por produto; Produção processada; Refugo; Qualidade; Performance; Disponibilidade (períodos apontados); OEE; Minutos de parada; Quantidade de paradas; Capacidade perdida (peças); Períodos produtivos; "Sem produção" | V `components/ResumoCards.tsx:36-85` |
| Tabelas por grupo | Colunas: rótulo, Prod. acabada, Performance, Disponib., Qualidade, OEE, Paradas, Cap. perdida; clique expande sub-agrupamento (Máquina→Produto, Produto→Máquina, Operação→Máquina, Funcionário→Produto); ordem **alfabética** (dia: cronológica) | V `components/TabelaGrupos.tsx:12-23`; `calculations.ts:328,337` |
| Regra de agregação | Percentuais agregados = soma numerador / soma denominador (nunca média de %); funcionários "Não é ranking — ordem sempre alfabética…" | V `IndicadoresProducaoPage.tsx:417-418,453-456`; `pr/calculations.ts:168-188` |
| Pareto | Manuais + automáticas, clique no motivo mostra máquinas (ordem por minutos desc) | V `:470-476`; `components/ParetoParadas.tsx:93-102` |
| Economia | Custo operacional total, Custo médio/peça produzida, Custo médio/peça boa, Custo do tempo parado, Impacto do refugo; Economia por produto + "Possível restrição operacional (estimativa)" | V `components/EconomiaCards.tsx:21-37`; `EconomiaPorProduto.tsx:62` |
| Exportação / gravação | Nenhuma | V |

---

## 5. Funcionários (produção) — `/producao-real/funcionarios`

| Item | Detalhe | Evid. |
|---|---|---|
| Acesso | `producao_real_historico` (UI e RPC) | V `pr/funcionarios/FuncionariosPage.tsx:96,165` |
| Dados | RPCs `obter_indicadores_producao`/`obter_paradas_producao` de `janelaOperacional.referencia.dataInicial` até hoje (sem filtros de data na UI) | V `hooks/useAnaliseFuncionariosProducao.ts:122-135` |
| Parâmetros de URL | `produtoId`, `maquinaId`, `operacaoId` (drill-down de Desvios) → aviso "Filtrado a partir de um desvio (contexto preservado)." | V `FuncionariosPage.tsx:112-136,213-215` |
| Abas | Merecem atenção · Destaques positivos · Lista de funcionários (alfabética); cards de resumo da equipe (com dados suficientes, contextos analisados, atenção, destaques); clique abre Detalhe do funcionário (por produto/operação/máquina) | V `:42-47,218-238`; `components/ListaFuncionarios.tsx:17`; `components/ResumoEquipeCards.tsx` |
| Regras | Amostra mínima: 5 períodos / 100 min por funcionário; 3 períodos / 60 min por par; comparação sempre contextualizada (não ranking bruto) | V `pr/funcionarios/thresholds.ts` |
| Gravação / exportação | Nenhuma | V |

---

## 6. Desvios — `/producao-real/desvios`

| Item | Detalhe | Evid. |
|---|---|---|
| Acesso | `producao_real_historico` | V `pr/desvios/DesviosPage.tsx:102,161` |
| Dados | Janela estrutural (~56 dias: referência + atual) numa única busca das duas RPCs; recorte client-side | V `hooks/useDesviosProducao.ts:129-138` |
| Filtros (client-side, sem URL) | Tipo de desvio (Todos, Produtividade, Paradas, Qualidade, Sem produção, Economia, Fluxo), Severidade (Todas, Crítico, Atenção, Informativo), Produto, Máquina; texto "Janelas automáticas: semana atual até agora vs. mesmo trecho da semana anterior (operacional), e últimos 28 dias vs. 28 dias anteriores (estrutural)." | V `DesviosPage.tsx:46-53,113-130,206-240` |
| Ordenação | severidade → recência (operacional primeiro) → impacto em R$ → persistência | V `pr/desvios/prioridade.ts` |
| Saída | Cards de resumo + "Fila de atenção" (expansível); vazio "Nenhum desvio identificado no filtro atual — tudo dentro do esperado, ou amostra insuficiente pra comparar."; detalhe com "Ver na Produtividade"/"Ver em Paradas" e "Ver em Funcionários" (propagam `dataInicial,dataFinal,produtoId,maquinaId,operacaoId`) | V `components/FilaDesvios.tsx:21,42`; `components/DetalheDesvio.tsx:78-127` |
| Gravação | Nenhuma | V |

---

## 7. Paradas — `/producao-real/paradas`

| Item | Detalhe | Evid. |
|---|---|---|
| Acesso | `producao_real_historico` | V `pr/paradas/ParadasPage.tsx:154,232` |
| Parâmetros de URL | `dataInicial` (padrão hoje−13), `dataFinal`, `produtoId`, `maquinaId`, `operacaoId` | V `:121-127` |
| Filtros | Data inicial/final, Período, Máquina, Produto, Operação, Funcionário (server-side) + **Origem** (Manual/Ocorrência, client-side); "Filtrar"/"Limpar" (Limpar também zera origem) | V `:136-147,302-374` |
| Consultas | RPCs `obter_indicadores_producao`, `obter_paradas_producao`, `obter_trechos_ocorrencia_sem_apontamento` | V `hooks/useParadasProducao.ts:214-217` |
| Abas | Resumo · Pareto · Evolução e tendência · Recorrência · Por máquina/operação/produto · Sem produção · Detalhado | V `:47-55` |
| Detalhado | Colunas Data, Período, Máquina, Produto, Motivo, Origem, Minutos, Custo ocioso, Cap. perdida, Valor não realizado (estimativa); ordem minutos desc; limite 200 linhas; inclui trechos de ocorrência sem apontamento (somem com filtro "Manual") | V `components/DrillDownParadasLista.tsx:34,70-90`; `ParadasPage.tsx:176-179` |
| Regra econômica | Impacto econômico estimado separado do resumo; parcial quando faltam dados; nunca faturamento real | V `ParadasPage.tsx:187-190`; `visao-geral/components/ParadasResumoCard.tsx:3-15` |
| Gravação | Nenhuma | V |

---

## 8. Validação da previsão — `/producao-real/validacao-previsao`

| Item | Detalhe | Evid. |
|---|---|---|
| Acesso | UI exige **`previsao` E `producao_real_historico`** (menu e página) | V `Sidebar.tsx:279`; `pr/validacao-previsao/ValidacaoPrevisaoPage.tsx:97-99,146` |
| Dados | Previsão da **semana atual** (sem seletor de semana), produtos, máquinas, períodos, dias úteis; histórico dos últimos **14 dias** (`JANELA_HISTORICA_DIAS`) | V `:78,104-115`; `thresholds.ts` |
| Saída | Texto "Com o que já produzimos e a capacidade que ainda resta, vamos cumprir a previsão desta semana? Nunca altera a Previsão Semanal — só analisa."; cards por estado (Concluído, No ritmo, Atenção, Inviável teoricamente, Sem estimativa, Indicador indisponível); abas "Produtos programados" e "Recursos e evidências" | V `:194-215`; `components/ResumoSemanaCards.tsx:8-14` |
| Regra de estado | falta ≤ 0 → concluído; falta > capacidade teórica restante → inviável; sem capacidade provável → sem estimativa; falta ≤ provável → no ritmo; senão atenção. Amostra mínima 5 períodos / 100 min | V `pr/validacao-previsao/estado.ts`; `thresholds.ts` |
| Gravação / filtros / exportação | Nenhum | V |

---

## 9. Dados importados

| Item | Detalhe | Evid. |
|---|---|---|
| Situação | **Placeholder** ("Painel aguardando integração"): "De onde vieram os dados, e estão íntegros?" — integração com a Plataforma Ninja não existe | V `src/features/legacy/SittechApp.tsx:2141-2149` |
| Navegação | Botão no menu (sem `Link`): `onNavigateTab("prDadosImportados")` → `router.push("/?aba=prDadosImportados")` (tela legada `/`) | V `Sidebar.tsx:286`; `ProducaoRealPainelPage.tsx:404` |
| Permissão | **Nenhuma checagem própria** — visível para qualquer usuário que veja o grupo Produção real | V `Sidebar.tsx:286` |

---

## 10. APIs, RPCs e hooks usados (consolidado)

### 10.1 APIs `/api/escala/fechamento/**` (todas: Bearer token → `autenticarRequisicaoIntelligence`; 401 "Não autorizado."; cliente admin no servidor)

| Rota | Método | Permissão (servidor) | Ação | Evid. |
|---|---|---|---|---|
| `/abrir` | POST | `escala_fechamento` (`forcar` só com `_excecao`) | abre janela (30 min) e devolve postos, buffers, estimativas, `pode_excecao`, alertas | V `fech/http.ts:47-61` |
| `/confirmar` | POST | `escala_fechamento`; exceção e `revisao` exigem `_excecao` | grava inventário + recálculo; 200/409/422/502/503 | V `fech/http.ts:19-27,83-96` |
| `/retry` | POST | `escala_fechamento` | reprocessa recálculo | V `fech/http.ts:98-108` |
| `/estado` | GET `?data&periodo_id` | `escala_fechamento` ou `escala_producao` ou `escala_producao_tv` ou `producao_real_apontamento` | modo + fechamento vigente | V `fech/http.ts:130-140` |
| `/selo` | GET | idem `/estado` | selo da programação (7 dias) | V `fech/http.ts:143-157` |
| `/postos` | GET `?data&periodo_id` | `escala_fechamento` ou `producao_real_apontamento` | postos programados, liberação e predecessor | V `fech/httpPostos.ts:15-31`; route `postos/route.ts:16-24` |
| `/apontamentos` | GET/POST | `escala_fechamento` + flag `apontamento_simplificado_modo=ativo` | estado do fluxo único / grava linhas (máx. 60) | V `fech/httpApontamentos.ts:13-46` |
| `/reabrir` | POST | `escala_fechamento` | janela de correção 60 min | V `fech/http.ts:65-81` |

### 10.2 RPCs chamadas pelo navegador neste módulo

`resolver_periodo_por_horario`, `registrar_apontamento_producao`, `registrar_apontamento_producao_retroativo`, `registrar_sem_producao`, `registrar_sem_producao_retroativo`, `editar_apontamento_producao`, `editar_apontamento_sem_producao`, `converter_apontamento_sem_producao_para_producao`, `excluir_apontamento_producao`, `abrir_ocorrencia_maquina`, `encerrar_ocorrencia_maquina`, `regularizacao_historica_estado`, `regularizar_apontamento_historico`, `regularizar_sem_producao_historico`, `regularizar_excluir_apontamento_historico`, `obter_indicadores_producao`, `obter_paradas_producao`, `obter_trechos_ocorrencia_sem_apontamento`, `escala_operacao_manual`. No servidor: `escala_periodo_liberacao`, `registrar_apontamentos_fechamento`, `escala_fechamento_abrir|registrar|trava_adquirir|trava_liberar|resultado|reabrir|paradas`, `escala_concluir_eventos`. (V — ver referências nas seções)

### 10.3 Hooks (`src/hooks/**`) deste escopo

`useProducaoRealPainel`, `useApontamentosRealizados`, `useProdutosElegiveisPorMaquina`, `useMotivosParada`, `useFuncionariosElegibilidade`, `useModoProdutoUnico`, `useIndicadoresProducao`, `useIndicadoresJanelaHistorica`, `useAnaliseFuncionariosProducao`, `useDesviosProducao`, `useParadasProducao`, `useOcorrenciasAbertas`, `useModelosRotasAlternativas`, mais os de shell (`useAuthSession`, `useCadastrosBase`, `useFuncionarios`, `useMaquinas`, `useProdutos`, `usePrevisoes`, `useCustos`, `useSidebarState`, `useTema`). Relacionados mas usados em outro módulo (Previsão): `useRealizadoPrevisao`, `useApontadoRealSemana`. (V `grep` em `src/`)

---

## 11. Funcionalidades extras descobertas (não listadas no pedido)

1. Várias linhas por máquina/período (dois produtos / troca de operador) e modal de escolha de lançamento (§1.2.12).
2. Selo da programação no painel (§1.2.18).
3. Notificação push de ocorrência aberta/encerrada (`/api/push/notify-ocorrencia`, exige `producao_real_ocorrencias`) (§1.2.16-17).
4. Disparo da Escala após apontamento/ocorrência (`/api/escala/processar`, inclusive reagendado em +10 e +20 min) (§1.2.7).
5. Bloqueio de "plano futuro" do produto único em painel, seletor, fechamento e regularização (§1.2.21).
6. Execução real do período (ajuste operacional) dentro do fechamento (§1.3.4).
7. Retry de recálculo sem recontar estoque (§1.3.9) e atalho "FECHAR {período anterior}" (§1.2.22).
8. Modo privado (oculta valores) e card "Meta semanal" no menu.
9. Telas de desenvolvimento `/dev/apontamento-simplificado` e `/dev/fechamento` (dados simulados; `notFound()` em produção) — V `src/app/dev/apontamento-simplificado/page.tsx:13-15`.
10. Placeholders legados ainda existentes em `/?aba=prVisaoGeral|prProdutividade|prFuncionarios|prDesvios|prParadas|prValidacao` (código morto acessível por URL) — V `SittechApp.tsx:2075-2140`.

---

## 12. Defeitos e inconsistências encontrados (não corrigidos)

| # | Descrição | Impacto | Evid. |
|---|---|---|---|
| D1 | Legenda "Pendentes primeiro" no painel, mas a grade é ordenada só por nome da máquina | Texto enganoso para a supervisora | V `ProducaoRealPainelPage.tsx:95-98,532`; `useProducaoRealPainel.ts:206-221` |
| D2 | Botão "Excluir apontamento" aparece para quem abre o resumo (painel com só `producao_real_apontamento`, ou Apontamentos realizados), mas a RPC exige `producao_real_historico` — o preset Supervisão recebe "Você não tem permissão para excluir apontamentos." | Ação oferecida que sempre falha para a supervisora | V `ResumoApontamentoModal.tsx:305`; `mig/20260903160000…:90`; `permissoes.ts:93-97` |
| D3 | "REABRIR PERÍODO" é oferecido a qualquer usuário cuja edição foi recusada, mas a API exige `escala_fechamento` (403 "Sem permissão para reabrir o período.") | Idem D2 | V `ResumoApontamentoModal.tsx:320,406,467`; `fech/http.ts:66` |
| D4 | Modelo de dados permite várias linhas por máquina/período, mas o fluxo único do fechamento ("Cada máquina tem um apontamento por período") e a regularização (`REGULARIZACAO_JA_EXISTE`) ainda só aceitam uma | Máquina com 2 produtos não pode ser lançada pelo fechamento/regularização | V `validacao.ts:355-360`; `payload.ts:38`; `RegularizacaoHistoricaModal.tsx:31,95,192-194` vs `mig/20261119110000…:1-9` |
| D5 | RPCs de registrar/editar apontamento e abrir/encerrar ocorrência não checam permissão de módulo (só usuário ativo + RLS `is_usuario_ativo()`); a única barreira é a UI | Usuário ativo sem permissão pode lançar via API | I `mig/20260903140000…:80-91`; ausência de `has_permissao` em `20260902150000…`, `20260902180000…`, `20260917100000…` (exceto conversão) |
| D6 | Menu diz "Produtividade", página diz "Indicadores de Produção" | Nomenclatura inconsistente | V `Sidebar.tsx:268`; `IndicadoresProducaoPage.tsx:316` |
| D7 | "Dados importados" é placeholder sem permissão e leva à tela legada | Item de menu sem função | V `Sidebar.tsx:286`; `SittechApp.tsx:2141` |
| D8 | Visão geral linka para Validação (exige também `previsao`) e para o Apontamento (exige `producao_real_apontamento`) sem checar | Usuário cai em "Acesso negado" | V `OcorrenciasAbertasCard.tsx:42`; `visao-geral/components/*` (links para `/producao-real/validacao-previsao`) |
| D9 | Confirmação de "Sem produção" diz "✓ Período fechado" e banner legado "✓ Período fechado — todas as máquinas apontadas", embora com fechamento ativo o período só fecha com o estoque físico | Mensagem pode induzir erro | V `SemProducaoModal.tsx:93`; `textos.ts:4` |
| D10 | Aba "Economia" (R$) e colunas de custo em Paradas são exibidas só com `producao_real_historico`, sem exigir `financeiro` | Possível exposição de custo a quem não tem Financeiro (decisão a confirmar) | V `IndicadoresProducaoPage.tsx:478-485`; `DrillDownParadasLista.tsx:88-90` |
| D11 | "Limpar" em Produtividade e Paradas volta aos filtros iniciais **da URL**, não a vazio | Drill-down não é desfeito pelo Limpar | V `IndicadoresProducaoPage.tsx:144-149`; `ParadasPage.tsx:141-147` |
| D12 | Apontamentos realizados: limite fixo de 100, sem paginação, sem exportação, sem tela de histórico/auditoria de alterações | Limitação de consulta | V `useApontamentosRealizados.ts:125` |
| D13 | Regularização: `disabled={!!editandoId && false}` (código morto; máquina sempre editável na edição) e período padrão fixo "m1" quando não informado | Pequena inconsistência | V `RegularizacaoHistoricaModal.tsx:52,188` |
| D14 | `marcarMaquinaPendente` do hook do painel não é mais usado (exclusão usa `recarregar`) | Código morto | V `useProducaoRealPainel.ts:262-270`; `ProducaoRealPainelPage.tsx:716-719` |
| D15 | Seletor "Outro período" congela a hora na abertura do modal; se ficar aberto, períodos recém-encerrados não aparecem | Menor | V `PeriodoSeletorModal.tsx:315-316` |
