# Inventário funcional 01 — Início, Gestão, Financeiro, Administração, Intelligence e transversais

- **Base:** worktree `precision-ui-fase0`, branch `chore/precision-ui-fase0`, commit `a414a62` (igual a produção).
- **Método:** leitura do código-fonte (sem executar, sem banco, sem rede, sem `.env*`). Nenhum arquivo existente foi alterado.
- **Legenda de evidência:**
  - **[V]** = VERIFICADO NO CÓDIGO (com `arquivo:linha`).
  - **[I]** = INFERIDO (dedução a partir do código; não executado nem visto no navegador).
- **Abreviações de caminho:** `SA` = `src/features/legacy/SittechApp.tsx` (arquivo com `// @ts-nocheck`, sem checagem de tipos — SA:1); `SB` = `src/components/shell/Sidebar.tsx`; `UA` = `src/hooks/useAuthSession.ts`.

---

## 0. Mapa geral de rotas e onde cada módulo vive

| Módulo | Rota | Implementação | Gate de UI | Evidência |
|---|---|---|---|---|
| Início | `/` (aba `inicio`) | monólito legado `SA` | nenhum gate próprio; redireciona para `/producao-real` só se o usuário **não** tem `financeiro` **e** tem `producao_real_apontamento` | [V] SA:167-173 |
| Custos mensais | `/?aba=custos` | `SA` | só o Sidebar esconde (`financeiro`) | [V] SB:170-172; SA:1267 (sem checagem) |
| Funcionários (cadastro/custo) | `/?aba=funcionarios` | `SA` | só o Sidebar esconde (`funcionarios`) | [V] SB:173-175; SA:1484 |
| Produtos | `/produtos` | `src/features/produtos/ProdutosPage.tsx` | `AcessoNegado` se sem `produtos` | [V] ProdutosPage:241-269 |
| Máquinas | `/maquinas` | `src/features/maquinas/MaquinasPage.tsx` | `AcessoNegado` se sem `maquinas` | [V] MaquinasPage:175 |
| Custo por hora | `/custo-hora` | `src/features/custo-hora/CustoHoraPage.tsx` | `AcessoNegado` se sem `custo_hora` | [V] CustoHoraPage:140-164 |
| Faturamento mensal | `/?aba=faturamento` | `SA` | só o Sidebar esconde (`financeiro`) | [V] SB:190-199; SA:1633 |
| Análise de faturamento | `/?aba=bi` | `SA` | só o Sidebar esconde (`financeiro`) | [V] SB:200; SA:1795 |
| Usuários (+ Registro de atividade) | `/?aba=usuarios` | `SA` | `papel === "admin"` (bloco "Acesso restrito") | [V] SA:2152-2158 |
| Importar dados | `/?aba=importar` | `SA` | só o Sidebar esconde (admin) | [V] SB:292-302; SA:1973 (sem checagem) |
| Sittech Intelligence | painel global (⌘K / Ctrl+K) + `POST /api/intelligence/chat` | `src/features/intelligence/**` | botão só com `producao_real_historico` | [V] IntelligenceTrigger.tsx:21,36 |
| Dados importados (placeholder) | `/?aba=prDadosImportados` | `SA` | aparece para qualquer permissão de Produção Real | [V] SB:286; SA:2141-2150 |

**Não existe `middleware.ts` / `proxy.ts`** (nem na raiz nem em `src/`) [V] (verificado por listagem). Toda proteção de rota é feita no cliente, página por página, mais a RLS do Supabase.

Ordem de carregamento no monólito `/`: auth → cadastros-base → funcionários → máquinas → produtos → previsões → custos → faturamentos → usuários + auditoria, **em cascata sequencial**; a tela fica em "Carregando…" até todos terminarem [V] SA:181-208, SA:1007-1009.

---

## 1. Transversais

### 1.1 Login (tela de acesso)

| Item | Detalhe | Evidência |
|---|---|---|
| Componente | `src/components/shell/LoginScreen.tsx` (usado por todas as rotas autenticadas) | [V] |
| Campos | E-mail (`type=email`, autofocus), Senha (`type=password`) | [V] LoginScreen.tsx:46-66 |
| Ações | Botão "Entrar" (rótulo "Entrando…" durante o envio, desabilitado); Enter em qualquer campo envia | [V] LoginScreen.tsx:52,64,69-71 |
| Estado carregando | Logo + "Carregando…" (usado também enquanto os hooks de dados carregam) | [V] LoginScreen.tsx:29-37 |
| Textos | Título "Acesso restrito"; "Entre com seu e-mail e senha para continuar." | [V] LoginScreen.tsx:43-44 |
| Erros (texto exato) | "E-mail ou senha incorretos." · "Não encontramos um perfil vinculado a essa conta." · "Esse usuário está inativo." · "Esse link de recuperação de senha é inválido ou expirou. Peça um novo." | [V] UA:144, 50, 57, 99 |
| Consultas | `supabase.auth.signInWithPassword`; `usuarios` (id, auth_user_id, nome, email, papel, ativo) por `auth_user_id`; `usuario_permissoes` (só se não admin) | [V] UA:43-73, 140 |
| Regras | Perfil inexistente ou `ativo=false` → `signOut` forçado; admin não carrega permissões (acesso total) | [V] UA:49-73 |
| Sessão | Restaurada por `supabase.auth.getSession()` no carregamento; `onAuthStateChange` trata `SIGNED_OUT` e `PASSWORD_RECOVERY` | [V] UA:117-133 |
| Ausências | **Não há link "Esqueci minha senha"** nem chamada `resetPasswordForEmail` no código — o link de recuperação só chega por fora do app | [V] (grep sem ocorrência) |
| Logout | `supabase.auth.signOut()` (menu da conta no rodapé do Sidebar → "Sair") | [V] UA:153-157; SB:100 |

### 1.2 Recuperação de senha (link de recovery)

| Item | Detalhe | Evidência |
|---|---|---|
| Componente | `src/components/shell/RecoveryPasswordScreen.tsx` | [V] |
| Detecção | `#type=recovery` na URL **ou** `sessionStorage.sb_recovery_pendente`; também pelo evento `PASSWORD_RECOVERY` | [V] UA:112-115, 129-132 |
| Campos | Nova senha; Confirmar nova senha | [V] Recovery:44-66 |
| Validações (texto exato) | "A senha precisa ter pelo menos 6 caracteres." · "As senhas não coincidem." | [V] UA:225-231 |
| Gravação | `supabase.auth.updateUser({ password })` | [V] UA:234 |
| Erro | "Não foi possível definir a senha agora. Peça um novo link e tente de novo." | [V] UA:236 |
| Sucesso | Tela "Senha definida com sucesso" + botão "Continuar" (só então sai do modo recovery) | [V] Recovery:31-38; UA:250-254 |

### 1.3 Minha conta (AccountModal): troca de senha e notificações

| Item | Detalhe | Evidência |
|---|---|---|
| Componente | `src/components/shell/AccountModal.tsx`; aberto por "Minha conta" no rodapé do Sidebar | [V] SB:99 |
| Exibe | Nome, e-mail, papel ("Administrador"/"Usuário") | [V] AccountModal.tsx:68-69 |
| Campos | Senha atual, Nova senha (placeholder "mínimo 4 caracteres"), Confirmar nova senha | [V] AccountModal.tsx:71-82 |
| Fluxo | 1) reautentica com a senha atual (`signInWithPassword`); 2) valida tamanho ≥ 4; 3) confere confirmação; 4) `auth.updateUser`; 5) grava `auditoria` "Alterou a própria senha" | [V] UA:182-211 |
| Mensagens | "Senha atual incorreta." · "A nova senha precisa ter pelo menos 4 caracteres." · "As senhas novas não coincidem." · "Não foi possível trocar a senha agora. Tente de novo." · "Senha alterada com sucesso." | [V] UA:190-210 |
| Cor da mensagem | verde se o texto contém "sucesso", senão vermelho | [V] AccountModal.tsx:84 |
| Notificações | Botão "Ativar notificações"/"Desativar notificações" ("Aguarde..." enquanto processa); texto "Receber um aviso neste dispositivo quando uma máquina entrar em ocorrência de parada."; sem suporte: "Notificações não são suportadas neste navegador/dispositivo. No iPhone, use o Sittech instalado na Tela de Início (Safari sozinho não suporta)." | [V] AccountModal.tsx:87-103 |
| Botões | "Fechar", "Salvar nova senha" (sem estado de carregamento/trava de duplo clique) | [V] AccountModal.tsx:108-111 |
| Fechamento | clique no fundo fecha; não há tecla Esc | [V] AccountModal.tsx:65-66 |

### 1.4 Push / PWA

| Item | Detalhe | Evidência |
|---|---|---|
| Manifest | `src/app/manifest.ts`: nome "Sittech", `display: standalone`, cores `#1A1918`, ícones 192/512 | [V] manifest.ts |
| iOS | `appleWebApp.capable`, `statusBarStyle: black-translucent`, meta manual `apple-mobile-web-app-capable` | [V] layout.tsx:34-38, 70 |
| Service worker | `public/sw.js` — **somente Web Push**, sem cache/offline; clique na notificação abre `data.url` ou `/producao-real/paradas` | [V] public/sw.js |
| Ativação | registra `/sw.js` só ao clicar "Ativar notificações"; pede permissão; exige `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | [V] browserPush.ts:68-98 |
| Gravação | `push_subscriptions` upsert por `endpoint` (usuario_id, p256dh, auth, user_agent); desativar = delete + `unsubscribe` | [V] browserPush.ts:110-137 |
| Envio | `POST /api/push/notify-ocorrencia` (exige permissão `producao_real_ocorrencias`, server-side); lê `ocorrencias_maquina`, `push_subscriptions`; grava `push_notificacoes_ocorrencia`; remove subscription expirada | [V] api/push/notify-ocorrencia/route.ts:75-221 |
| Mensagens de erro | "Este navegador não suporta notificações push." · "Notificações push não estão configuradas neste ambiente." · "Permissão de notificação foi negada. Ative manualmente nas configurações do navegador/dispositivo." · "Permissão de notificação não concedida." · "Não foi possível salvar a inscrição de notificações. Tente novamente." | [V] browserPush.ts:70-122 |

### 1.5 Sidebar e navegação

| Item | Detalhe | Evidência |
|---|---|---|
| Componente | `SB` (único para monólito e rotas migradas) + estado `src/hooks/useSidebarState.ts` | [V] |
| Grupos e itens | Início (sempre) · **Gestão** (Custos mensais=`financeiro`, Funcionários=`funcionarios`, Produtos=`produtos`, Máquinas=`maquinas`, Custo por hora=`custo_hora`) · **Financeiro** (Faturamento mensal, Análise de faturamento — ambos `financeiro`) · **Planejamento** (Previsão=`previsao`, Capacidade=`capacidade`) · **Escala de produção** (`escala_producao`; Modo TV também com `escala_producao_tv`) · **Relatórios** (`escala_relatorios`) · **Produção real** (qualquer das 5 permissões de PR; itens individuais por permissão; Validação exige `previsao` **e** `producao_real_historico`; "Dados importados" sem permissão própria) · **Administração** (só `papel==="admin"`: Usuários, Importar dados) | [V] SB:155-306 |
| Navegação | Itens migrados usam `<Link>` (navegação client-side); itens legados chamam `onNavigateTab` → no monólito troca estado local; nas rotas migradas faz `router.push('/?aba=<chave>')` | [V] SB:171-302; ProdutosPage:278 |
| Acordeão | grupos independentes; abre o grupo dono da aba atual na montagem | [V] useSidebarState.ts:27-67, 87-94 |
| Recolher (rail 72 px) | botão "Recolher menu"/"Expandir menu"; persistido em `localStorage.sittech_sidebar_recolhida` (desktop); tablet 768–1023 px entra recolhido e não persiste | [V] useSidebarState.ts:52-107; SB:148,311 |
| Gaveta mobile (<768 px) | aberta pelo botão de menu da TopBar; fecha com X, clique no fundo ou ao navegar | [V] SB:132-135, 334-339 |
| Rodapé da conta | avatar com iniciais + nome; menu "Minha conta" / "Sair"; fecha com clique fora ou Esc | [V] SB:59-104 |
| Card "Meta semanal" | só com `financeiro` e sidebar expandida; valor = previsto da semana (se > 0) senão faturamento semanal necessário para margem de 20%; clique leva ao Início | [V] SB:315-324; useMetaSemanalShell.ts:28-34; SA:872-877 |

### 1.6 TopBar (TopBarActions)

| Item | Detalhe | Evidência |
|---|---|---|
| Componente | `src/components/shell/TopBarActions.tsx` | [V] |
| Trilha | "Grupo / Página" a partir de `TRILHA_POR_ABA[abaAtiva]` (`src/lib/constants.ts:129-152`) | [V] TopBarActions.tsx:28, 37-45 |
| Ações | Botão de menu (mobile), gatilho Intelligence, "Ocultar valores"/"Mostrar valores", "Tema claro"/"Tema escuro" | [V] TopBarActions.tsx:32-52 |

### 1.7 Modo privado (ocultar valores)

| Item | Detalhe | Evidência |
|---|---|---|
| Mecanismo | variável de **módulo** `modoPrivadoAtivo` em `src/lib/format.ts`; `formatBRL` devolve "R$ ••••" quando ativo | [V] format.ts:6-14 |
| Estado da UI | cada página tem seu próprio `useState(false)` para o rótulo do botão | [V] SA:140; ProdutosPage:63; MaquinasPage:36; CustoHoraPage:37 (+ demais páginas) |
| Escopo | só valores formatados por `formatBRL`; quantidades (`formatQtd`), percentuais e gráficos (eixos em "k") não são mascarados | [V] format.ts:23-25; SA:759, 1865 |
| Persistência | nenhuma (não grava em storage) | [V] |

### 1.8 Tema claro/escuro

| Item | Detalhe | Evidência |
|---|---|---|
| Store | `src/lib/tema.ts` + `src/hooks/useTema.ts` (useSyncExternalStore), chave `localStorage.sittech-theme`, padrão `dark` | [V] tema.ts:6-7; useTema.ts:20-34 |
| Anti-flash | script inline no `<head>` grava `data-tema` antes da hidratação | [V] tema.ts:58; layout.tsx:63 |
| Sincronização entre abas | evento `storage` | [V] useTema.ts:15 |
| Tokens | `THEMES.dark/light` em `constants.ts` ("Estúdio") | [V] constants.ts:101-120 |

### 1.9 Permissões e AcessoNegado

| Item | Detalhe | Evidência |
|---|---|---|
| Catálogo | 20 chaves (`financeiro`, `produtos`, `maquinas`, `funcionarios`, `custo_hora`, `previsao`, `capacidade`, 4× `producao_real_*`, `ausencias_funcionarios`, 6× `escala_*`, `usuarios`, `auditoria`) | [V] permissoes.ts:6-26 |
| Regra | admin sempre passa; usuário precisa da chave em `usuario_permissoes` | [V] permissoes.ts:102-109 |
| Preset | "Supervisão de Produção" = `producao_real_apontamento`, `producao_real_apontamentos_realizados`, `ausencias_funcionarios` | [V] permissoes.ts:94-98 |
| AcessoNegado | "Acesso restrito" / "Você não tem permissão para acessar esta área." — renderizado com Sidebar, **sem TopBar e sem AccountModal** | [V] AcessoNegado.tsx:14-15; ProdutosPage:241-268; CustoHoraPage:140-166 |
| RLS (servidor) | `produtos`/`maquinas`: leitura para qualquer usuário ativo, escrita `admin` ou permissão do módulo; `funcionarios`/`funcionario_custos`: `admin` ou `funcionarios` ou `custo_hora`; `fixed_costs`: `admin` ou `financeiro` ou `custo_hora`; `variable_entries`/`receitas`/`faturamentos`: `admin` ou `financeiro`; `usuarios` SELECT: próprio, admin ou `usuarios`; `auditoria` SELECT: admin ou `auditoria` | [V] supabase/migrations/20260902190000_permissoes_por_usuario.sql:121-204 |
| RLS cadastros-base | `categorias`, `operacoes`, `periodos`, `configuracoes_empresa` continuam com `usuario_ativo_full_access` (qualquer usuário ativo lê e grava) | [V] supabase/migrations/20260901201137_rls_policies.sql:70-91 |
| Funcionários: DELETE | sem policy de DELETE (exclusão só via RPC) | [V] supabase/migrations/20261021100000_funcionarios_unificacao.sql:44-54 |

### 1.10 Rotas legadas `?aba=`

| Item | Detalhe | Evidência |
|---|---|---|
| Leitura | `searchParams.get("aba")` lido **uma vez** na entrada (inicializador do estado); depois a navegação é estado local, a URL não muda | [V] SA:137 |
| Abas com conteúdo no monólito | `inicio`, `custos`, `funcionarios`, `faturamento`, `bi`, `importar`, `usuarios`, `prVisaoGeral`, `prProdutividade`, `prFuncionarios`, `prDesvios`, `prParadas`, `prValidacao`, `prDadosImportados` | [V] SA:1136-2287 |
| Abas desconhecidas | título mostra a chave crua (`TITULOS_ABA[abaAtiva] || abaAtiva`) e corpo vazio | [V] SA:1078 |
| Placeholders "Aguardando integração com a Plataforma Ninja" | `prVisaoGeral`, `prProdutividade`, `prFuncionarios`, `prDesvios`, `prParadas`, `prValidacao`, `prDadosImportados` (os 6 primeiros já têm rotas reais em `/producao-real/*`; só "Dados importados" ainda é acessível pelo menu) | [V] SA:113-126, 2075-2150 |

---

## 2. Início (`/`, aba `inicio`)

| Item | Detalhe | Evidência |
|---|---|---|
| Finalidade | Painel financeiro do mês + semana atual | [V] SA:1136-1265 |
| Permissão | nenhuma checagem de UI; dados limitados pela RLS (sem `financeiro` → faturamento vazio, "—") | [V] SA:167-173 · [I] efeito da RLS |
| Cabeçalho | título "Visão geral" (de `TITULOS_ABA`) + "Bem-vindo de volta, {nome}." — a trilha da TopBar diz "Início" | [V] SA:1077-1083; constants.ts:32, 130 |
| Destaques | Lucro líquido do mês (cor por margem: <0 vermelho, <20% amarelo, ≥20% verde), margem e variação vs mês anterior; Faturamento bruto + variação | [V] SA:1138-1158; format.ts:35-39 |
| Grade | Imposto (9%); Custo total ("fixos e pessoal"); Ponto de equilíbrio/mês ("atingido" / "faltavam R$ X" / "cobre fixo + funcionários + imposto"); Meta semanal ("da previsão já lançada essa semana" / "pela margem de 20%") | [V] SA:1161-1190 |
| Gráfico | "Tendência dos últimos meses" (área, últimos 6 meses: bruto e lucro) | [V] SA:1196-1214, 870 |
| Semana atual | Previsto, Realizado, Ponto de equilíbrio semanal; alerta "Essa semana já cobre o ponto de equilíbrio." / "Faltam R$ X pra cobrir o ponto de equilíbrio dessa semana." | [V] SA:1216-1238 |
| Outros indicadores | Funcionários ativos, Custo total funcionários, Custo/hora empresa, Produtos cadastrados (ativos), Custos fixos ativos | [V] SA:1240-1262 |
| Estados vazios | "sem dados lançados"; "Ainda não tem faturamento lançado pra {mês}. Lance na aba "Faturamento mensal" pra essa visão ficar completa."; "Sem histórico suficiente ainda." | [V] SA:1147, 1193, 1199 |
| Consultas | `faturamentos`+`receitas`, `fixed_costs`, `funcionarios`+custos, `periodos`, `configuracoes_empresa`, `produtos`, `previsoes` | [V] SA:181-200 |
| Regras de cálculo | imposto = 9% do bruto; lucro = bruto − imposto − (custo func. + custo fixo **do snapshot do mês**); margem = lucro/bruto; ponto de equilíbrio mensal = (fixos ativos + funcionários ativos **atuais**)/0,91; semanal = mensal/(52/12); meta semanal = previsto da semana (se > 0) senão custo/(1−0,09−0,20)/(52/12); "Realizado" da semana = `itensRealizados` da previsão (lançamento manual legado) | [V] SA:592-595, 679-685, 847-877; custo-hora/calculations.ts:206-217 |

---

## 3. Gestão

### 3.1 Custos mensais (`/?aba=custos`)

| Item | Detalhe | Evidência |
|---|---|---|
| Finalidade | Custos fixos (recorrentes) e pontuais (do mês) + total por categoria | [V] SA:1267-1482 |
| Permissão | Sidebar: `financeiro`. Página: **sem checagem**. RLS: `fixed_costs` = `financeiro` ou `custo_hora`; `variable_entries` = `financeiro` | [V] SB:170; SA:1267; migration 20260902190000:162-172 |
| Navegação de mês | ‹ {Mês Ano} › (cabeçalho) | [V] SA:1085-1091 |
| Total (cabeçalho) | "Total do mês" = fixo ativo + pontual do mês; "fixo R$ · pontual R$" | [V] SA:1095-1101, 379-381 |
| Custo fixo — campos | Descrição (placeholder "Ex: Aluguel do galpão"), Categoria (select + "+ Criar nova categoria…"), Valor (R$) | [V] SA:1280-1328 |
| Custo fixo — ações | "+ Novo custo fixo"; "Adicionar fixo"/"Salvar alterações" ("Salvando…"); "Cancelar"; por linha: Pausar/Retomar (⏸/▶, "Pausar (não conta mais nos totais)"), Editar (✎), Excluir (✕, **sem confirmação**) | [V] SA:1275, 1330-1333, 1357-1365 |
| Custo pontual | mesma estrutura; placeholder "Ex: Conserto da fresadora"; "Adicionar"/"Salvar alterações"; Editar, Excluir (sem confirmação) | [V] SA:1376-1458 |
| Validações | descrição e valor obrigatórios (sem mensagem — simplesmente não salva); trava de duplo envio (`salvandoFixed`/`salvandoVar`) | [V] SA:399-413, 439-452 |
| Ordenação | fixos: `created_at`; pontuais do mês: maior valor primeiro; categorias: maior total primeiro | [V] useCustos.ts:60-61; SA:375, 387 |
| Estados | "Carregando…"; "Nenhum custo fixo cadastrado ainda."; "Nenhum custo pontual em {mês}."; "Sem dados neste mês."; badge "pausado" | [V] SA:1338-1348, 1441-1444, 1466 |
| Erros | "Não foi possível carregar os custos." · "…categoria não encontrada." · "Não foi possível criar o custo fixo." · "Não foi possível excluir o custo fixo." (análogos para pontual) | [V] useCustos.ts:65-156 |
| Consultas/gravações | `fixed_costs` (select/insert/update/delete, `ativo`), `variable_entries` (mês gravado como `AAAA-MM-01`), `categorias` (resolve id por nome; cria nova) | [V] useCustos.ts:43-159; useCadastrosBase.ts:74-86 |
| Regra | pausar é otimista (estado local muda antes do UPDATE); custos pontuais **não** entram no custo/hora | [V] useCustos.ts:112-119; custo-hora/calculations.ts:15-24 |

### 3.2 Funcionários — cadastro e custo (`/?aba=funcionarios`)

| Item | Detalhe | Evidência |
|---|---|---|
| Finalidade | Cadastro de funcionário com salário base + custos extras; mostra custo mensal e custo/hora Sittech | [V] SA:1484-1630 |
| Permissão | Sidebar: `funcionarios`. Página: sem checagem. Ações de situação/unificação: só `papel==="admin"` (UI) + RPC no banco | [V] SB:173; SA:556-564, 1610-1612 |
| Cabeçalho | "Custo funcionários / mês" (ativos) + "N funcionário(s) ativo(s)" | [V] SA:1102-1108 |
| Campos | Nome ("Ex: João"), Salário base (R$), Operação (select + "+ Criar nova operação…"), Custos extras (descrição/valor, "+ Adicionar item de custo"), prévia "Total mensal (salário + extras)" | [V] SA:1495-1566 |
| Ações | "+ Novo funcionário"; "Salvar funcionário"/"Salvar alterações"; "Cancelar"; por card (ativo): Duplicar (⧉ → nome "(cópia)"), Editar (✎); admin: "DESATIVAR FUNCIONÁRIO" / "REATIVAR FUNCIONÁRIO", Unificar (⇄) | [V] SA:1490, 1569-1572, 1608-1612; useFuncionarios.ts:168-173 |
| Filtros | Ativos (padrão) / Inativos / Todos, com contagem | [V] SA:1583-1589; situacao.ts:7-10 |
| Ordenação | `created_at` | [V] useFuncionarios.ts:56 |
| Validações | só nome obrigatório (sem mensagem); itens de custo sem descrição ou valor são descartados; inativo é somente leitura ("Funcionário inativo: o cadastro é somente leitura. Reative o funcionário para editar.") | [V] SA:520-536; useFuncionarios.ts:133-137 |
| Estados | "Carregando…"; "Nenhum funcionário cadastrado ainda."; "Nenhum funcionário inativo." / "Nenhum funcionário nesta lista."; badge "Inativo" | [V] SA:1577-1591, 1600 |
| Gravações | `funcionarios` (insert/update; `operacao_id` resolvido por nome em `operacoes`); `funcionario_custos` substituídos por inteiro (delete + insert) | [V] useFuncionarios.ts:97-166 |
| Modal Desativar/Reativar | `src/features/funcionarios/FuncionarioSituacaoModal.tsx`: data/hora efetiva (datetime-local, horário de São Paulo, não pode ser futura), motivo opcional, lista do que será preservado, histórico de situação; bloqueia desativar com atraso em aberto ("⛔ Este funcionário tem um atraso em aberto…"); RPCs `funcionario_resumo`, `funcionario_situacao_listar`, `desativar_funcionario`, `reativar_funcionario` | [V] FuncionarioSituacaoModal.tsx:30-140; exclusaoApi.ts:10-61 |
| Modal Unificar/Remover | `ExcluirFuncionarioModal.tsx`: escolha "Remover cadastro vazio" ou "Unificar cadastro duplicado"; destino explícito; "Simular (nada será alterado)"; decisões de custo (copiar/descartar); "Unificar e remover cadastro duplicado"; RPCs `funcionario_exclusao_simular`, `funcionario_exclusao_executar` (assinatura da simulação), `funcionario_remover_vazio` | [V] ExcluirFuncionarioModal.tsx:140-333; exclusaoApi.ts:10-27, 52-55 |
| Regras de cálculo | custo mensal = salário + Σ extras; custo/hora individual = custo mensal/(horas por dia × dias úteis); custo/hora Sittech = individual + rateio (fixos ativos/horas produtivas da empresa) | [V] custo-hora/calculations.ts:29-73 |

### 3.3 Produtos (`/produtos`)

| Item | Detalhe | Evidência |
|---|---|---|
| Finalidade | Cadastro de produto, roteiro (etapas → operação → metas por período → máquinas), foto e indicadores de margem | [V] ProdutosPage.tsx |
| Permissão | UI: `produtos` (AcessoNegado); RLS: leitura qualquer ativo, escrita `admin`/`produtos` | [V] ProdutosPage:241; migration 20260902190000:121-126 |
| Cabeçalho | "{N} produtos ativos · ordenados por lucro por hora"; "+ Novo produto" | [V] ProdutosPage:307-311 |
| Campos | Nome ("Ex: Suporte de fixação industrial"), Referência ("Ex: SF-1024"), Valor unitário (R$), Prioridade (Alta/Média/Baixa — "Ainda não afeta os cálculos…"), Foto (JPG/PNG/WebP, até 15 MB, reduzida a 800 px no navegador), Fluxo de produção: etapas com operação (+ criar nova), metas por período (M1…T3), máquinas ativas da operação (checkbox) | [V] ProdutoForm.tsx:44-163; imagem.ts; CampoImagemProduto.tsx:34-46 |
| Ações | "Adicionar produto"/"Salvar alterações", "Cancelar", "+ Adicionar etapa", remover etapa (✕); por linha: Pausar/Retomar, Editar, Excluir (✕, **sem confirmação**); foto: "Escolher foto"/"Trocar foto"/"Tirar foto" | [V] ProdutoForm.tsx:107,163-170; ProdutosPage:430-438 |
| Tabela | Produto (foto, nome, referência, "· pausado", fluxo ou rotas), Valor recebido, Custo de produção, Margem (%), Lucro/hora; produto pausado em vermelho acinzentado; produto canônico com rotas mostra valores por rota | [V] ProdutosPage:364-441 |
| Ordenação | por lucro/hora (melhor rota no canônico) | [V] ProdutosPage:132-140 |
| Validações | nome e valor obrigatórios (sem mensagem); foto: "Use uma foto JPG, PNG ou WebP." / "A foto é muito grande (máximo 15 MB)." | [V] ProdutosPage:169; imagem.ts |
| Estados | "Carregando…"; "Nenhum produto cadastrado ainda."; "sem fluxo de produção cadastrado"; "Nenhuma máquina cadastrada pra "{op}" ainda — cadastre na aba Máquinas."; nota final "Valor recebido é cadastrado; custo, margem e lucro/hora são calculados…" | [V] ProdutosPage:359-444; ProdutoForm.tsx:143-145 |
| Erros | "Não foi possível criar o produto." · "Produto criado, mas não foi possível salvar o roteiro de fabricação." · "Não foi possível salvar: uma etapa removida já está em uso numa previsão lançada. Nada foi alterado." · "Esse produto está referenciado em uma previsão lançada e não pode ser excluído — pause ele em vez de excluir." | [V] useProdutos.ts:174-270 |
| Consultas | `produtos` + `roteiro_etapas` + máquinas; `produto_canonico` + parâmetros (guarda: canônicos escondidos sem vigência); `produtos.imagem_path` + Storage `produtos-imagens` (URLs assinadas 1 h); funcionários, custos, períodos, previsões (para custo/hora e meta) | [V] useProdutos.ts:63-160; useImagensProdutos.ts:9-29 |
| Gravações | criar: insert `produtos` + `salvarRoteiro` (não atômico); editar: RPC `atualizar_produto_com_roteiro` (atômico) + `dispararProcessamentoEscala()`; pausar: update `ativo` (otimista); excluir: delete; foto: upload Storage + update `imagem_path` (remove a anterior) | [V] useProdutos.ts:164-270; useImagensProdutos.ts:44-69 |
| Regra de cálculo | por etapa: tempo/peça = Σ horas dos períodos com meta>0 ÷ Σ metas; custo = Σ tempo/peça × custo/hora da operação (fallback custo/hora empresa); margem = valor − custo; lucro/hora = margem ÷ tempo total | [V] custo-hora/calculations.ts:146-194 |

### 3.4 Máquinas (`/maquinas`)

| Item | Detalhe | Evidência |
|---|---|---|
| Permissão | UI: `maquinas`; RLS: escrita `admin`/`maquinas` | [V] MaquinasPage:175; migration 20260902190000:129-134 |
| Campos | Nome da máquina ("Ex: Rosqueadeira 3"), Operação (select + "+ Criar nova operação…") | [V] MaquinaForm.tsx:29-67 |
| Ações | "+ Nova máquina"; "Adicionar máquina"/"Salvar alterações"; "Cancelar"; por linha: "⏸ Pausar"/"▶ Retomar" ("Pausar (a máquina para de contar na capacidade)"), Editar, Excluir (sem confirmação); clique na linha expande "produtos que usam" | [V] MaquinasPage:245, 296-306 |
| Ordenação | por nome | [V] maquinas/calculations.ts:5-7 |
| Estados | "Carregando…"; "Nenhuma máquina cadastrada ainda."; "Nenhum produto usa essa máquina ainda — marca ela no fluxo de produção de algum produto."; badge "pausada", "{n} produto(s)" | [V] MaquinasPage:277-312 |
| Erros | "Não foi possível salvar a máquina: operação não encontrada." · "Essa máquina está sendo usada em algum produto ou previsão e não pode ser excluída — pause ela em vez de excluir." | [V] useMaquinas.ts:65, 122 |
| Gravações | `maquinas` insert/update/update ativo/delete; `operacao_id` resolvido por nome | [V] useMaquinas.ts:62-124 |

### 3.5 Custo por hora (`/custo-hora`)

| Item | Detalhe | Evidência |
|---|---|---|
| Permissão | UI: `custo_hora`; RLS lê `funcionarios` e `fixed_costs` com `custo_hora` (e também **permite gravar** nelas) | [V] CustoHoraPage:140; migration 20260902190000:145-166 |
| Campos editáveis | Períodos de trabalho (início/fim `type=time`, cada mudança grava na hora), Dias úteis no mês (grava a cada tecla) | [V] CustoHoraPage:219-245; useCadastrosBase.ts:102-124 |
| Indicadores | Horas produtivas/dia, Duração média do período, Horas por funcionário/mês, Funcionários ativos, Total horas da empresa/mês, Custo médio/funcionário, Custo/hora empresa ("mão de obra + fixos ÷ horas produtivas") | [V] CustoHoraPage:249-288 |
| Custo por operação | por operação: ativos, média mensal/hora, total do grupo, horas do grupo, e cada funcionário (inclusive inativos, marcados "(inativo)") com custo/hora Sittech | [V] CustoHoraPage:292-322 |
| Estados/erros | "Sem funcionários cadastrados."; "Não foi possível salvar o período."; "Não foi possível salvar a configuração." | [V] CustoHoraPage:294; useCadastrosBase.ts:105, 123 |
| Gravações | `periodos` (update início/fim), `configuracoes_empresa` (update dias_uteis) | [V] useCadastrosBase.ts:102-124 |

---

## 4. Financeiro

### 4.1 Faturamento mensal (`/?aba=faturamento`)

| Item | Detalhe | Evidência |
|---|---|---|
| Permissão | Sidebar `financeiro`; página sem checagem; RLS `financeiro` | [V] SB:190; SA:1633 |
| Navegação de mês | ‹ › no cabeçalho; clique numa linha do histórico troca o mês | [V] SA:1085-1091, 1780 |
| Cabeçalho | "Lucro líquido do mês" (cor por margem) + "% · bruto R$" | [V] SA:1109-1115 |
| Lançamentos — campos | Data (DatePicker), Valor (R$), Descrição opcional ("Ex: NF 1234 - Cliente X") | [V] SA:1646-1675 |
| Lançamentos — ações | "+ Novo lançamento"; "Adicionar"/"Salvar alterações" ("Salvando…"); "Cancelar"; Editar, Excluir (sem confirmação) | [V] SA:1641, 1677-1680, 1698-1699 |
| Validações | data e valor obrigatórios (sem mensagem); trava de duplo envio; chave de idempotência por tentativa (upsert `onConflict: idempotency_key`); formulário só fecha se salvou | [V] SA:350-361, 608-627; useFaturamentos.ts:121-143 |
| Custos do mês (snapshot) | Número de funcionários, Custo funcionários total, Custo fixo total — **cada tecla grava no banco e recarrega tudo**; botão "↺ Preencher com dados atuais do sistema" | [V] SA:1712-1743, 636-645; useFaturamentos.ts:91-108 |
| Resultado | Faturamento bruto, Imposto (9%), Custo total (func. + fixo), Lucro líquido e % | [V] SA:1750-1767 |
| Histórico mensal | Mês, Bruto, Custo total, Lucro, % (ordenado por mês crescente; só meses com receita ou custo) | [V] SA:1771-1789, 646-658 |
| Estados | "Carregando…"; "Nenhum lançamento em {mês}."; "Nenhum mês lançado ainda."; descrição vazia exibida como "Faturamento" | [V] SA:1685-1693, 1773 |
| Erros | "Não foi possível carregar o faturamento." · "Não foi possível salvar o lançamento." · "Não foi possível criar o lançamento." · "Não foi possível excluir o lançamento." · "Não foi possível salvar o faturamento desse mês." | [V] useFaturamentos.ts:82-150 |
| Consultas/gravações | `faturamentos` (select com `receitas`, insert do mês se não existir, update dos campos), `receitas` (upsert/update/delete; mudar a data pode mover de mês) | [V] useFaturamentos.ts:42-151 |

### 4.2 Análise de faturamento (`/?aba=bi`)

| Item | Detalhe | Evidência |
|---|---|---|
| Permissão | Sidebar `financeiro`; página sem checagem | [V] SB:200; SA:1795 |
| Filtros | "Todo o período" / "Um mês específico" (MonthPicker) / "Intervalo de meses" (De/Até; inverte se De > Até) | [V] SA:1797-1823, 696-703 |
| Cards | Faturamento acumulado (+ "N mês(es) lançado(s)"), Lucro acumulado (+ margem média simples), Melhor mês, Pior mês | [V] SA:1825-1846 |
| Gráficos | Faturamento bruto × Custo total; Lucro líquido por mês (cor por margem); Margem de lucro (%) com faixas 0/20%; Composição do custo (empilhado); Número de funcionários; Custo médio por funcionário; Pizza "Custos do mês atual por categoria" (mês selecionado em Custos/Faturamento) — cada gráfico de série tem alternância Barra/Linha/Área | [V] SA:1852-1967, 90-111 |
| Estados | "Lance alguns meses na aba "Faturamento mensal" pra ver os gráficos aqui." / "Nenhum mês lançado dentro do período selecionado." | [V] SA:1849 |
| Exportação | nenhuma | [V] |
| Regras | mesma fórmula do Faturamento (imposto 9%); custo médio = custo func./nº func.; margem média = média simples das margens mensais (não ponderada) | [V] SA:674-707 |

---

## 5. Administração

### 5.1 Usuários (`/?aba=usuarios`)

| Item | Detalhe | Evidência |
|---|---|---|
| Permissão | UI: `papel==="admin"` (não usa as chaves `usuarios`/`auditoria`); API: `verificarAdminAutenticado` (Bearer + perfil admin ativo); RLS escrita admin-only | [V] SA:2152-2158; supabase-admin.ts:25-42 |
| Campos | Nome, E-mail (desabilitado na edição), Papel (Usuário/Administrador), Senha inicial (só na criação, ≥ 6), Permissões por grupo (checkbox) + atalho "Supervisão de Produção" (oculto se papel admin: "Administrador tem acesso completo…") | [V] SA:2172-2229 |
| Ações | "+ Novo usuário"; "Criar usuário"/"Salvar alterações"; "Cancelar"; por linha: Redefinir senha (🔑 → campo + "Confirmar"), Desativar/Ativar (⏸/▶), Editar (✎) | [V] SA:2164, 2233-2265 |
| Validações (texto exato) | "Preenche nome e e-mail." · "Já existe um usuário com esse e-mail." · "Não é possível rebaixar o último administrador ativo." · "Não é possível desativar o último administrador ativo." · "Define uma senha com pelo menos 6 caracteres." | [V] SA:243-311 |
| Erros de API | "Sessão expirada. Faça login novamente." · "Não autorizado." · "Dados inválidos: nome, e-mail, papel e senha (mín. 6 caracteres) são obrigatórios." · "Já existe uma conta com esse e-mail." · "Não foi possível criar o perfil do usuário." · "A nova senha precisa ter pelo menos 6 caracteres." · "Usuário não encontrado." | [V] useUsuarios.ts:57; api/admin/usuarios/route.ts:13-60; reset-senha/route.ts:12-28 |
| Lista | ordenada por nome; badge papel, "inativo"; e-mail, "criado em", "último acesso" | [V] useUsuarios.ts:78; SA:2242-2255 |
| Estados | "Nenhum usuário cadastrado ainda." | [V] SA:2240 |
| Gravações | criar: `POST /api/admin/usuarios` (Auth Admin `createUser` com e-mail confirmado + insert `usuarios` + `usuario_permissoes`; rollback do auth user se o perfil falhar); editar: update `usuarios` (nome, papel) + `usuario_permissoes` apagadas e recriadas; ativar/desativar: update `usuarios.ativo`; senha: `POST /api/admin/usuarios/{id}/reset-senha` (`updateUserById`); auditoria "Criou usuário", "Editou usuário", "Ativou/Desativou usuário", "Redefiniu senha" | [V] useUsuarios.ts:91-169; api/admin/usuarios/route.ts:37-73; SA:275-318 |
| Registro de atividade | últimos 30 de `auditoria` (desc por `quando`): "{quem} — {ação} ({afetado})" + data/hora; vazio: "Nenhuma ação administrativa registrada ainda." | [V] useAuditoria.ts:29-40; SA:2273-2284 |

### 5.2 Importar dados (`/?aba=importar`)

| Bloco | Detalhe | Evidência |
|---|---|---|
| Permissão | Sidebar: só admin; página **sem checagem** (qualquer usuário pode abrir `/?aba=importar`; as gravações dependem da RLS) | [V] SB:302; SA:1973 · [I] efeito da RLS |
| Backup completo (somente leitura) | "Gerar backup" → JSON em textarea (clique seleciona); "Copiar" (clipboard; se falhar, mantém o texto); "Baixar arquivo" (`sittech-backup-AAAA-MM-DD.json`). Conteúdo: custos, categorias, operações, funcionários (com salários), períodos, dias úteis, faturamentos, produtos, máquinas, previsões; **sem** usuários e auditoria | [V] SA:886-927, 1976-1995; backup-service.ts |
| Restaurar backup | só texto explicativo — "A restauração de backup não está disponível nesta versão…" | [V] SA:1998-2006 |
| Importar funcionários | formato `Nome;Operação;SalárioBase;Item1:Valor1;...`; cria operação se não existir; resultado "{n} funcionário(s) importado(s)." / "Nenhuma linha válida encontrada — confira o formato." | [V] SA:933-956, 2008-2027 |
| Importar dados mensais | `AAAA-MM;NºFunc;CustoFunc;CustoFixo` (valida `^\d{4}-\d{2}$`); "{n} mês(es) importado(s)." | [V] SA:958-973, 2029-2049 |
| Importar faturamento por data | `AAAA-MM-DD;Valor;Descrição` (valida `^\d{4}-\d{2}-\d{2}$`); "{n} lançamento(s) importado(s)." | [V] SA:975-988, 2051-2071 |
| Regras | importação linha a linha, sem pré-visualização, sem desfazer, sem detecção de duplicata; receitas importadas sem chave de idempotência | [V] SA:933-988 |

---

## 6. Sittech Intelligence (painel global, ⌘K / Ctrl+K)

| Item | Detalhe | Evidência |
|---|---|---|
| Gatilho | pill "Intelligence" + chip "⌘K" na TopBar; atalho Meta/Ctrl+K abre/fecha | [V] IntelligenceTrigger.tsx:21-46 |
| Permissão UI | `producao_real_historico` | [V] IntelligenceTrigger.tsx:21 |
| Permissão servidor | rota exige só usuário autenticado e ativo; cada tool checa as próprias permissões: 5 tools `producao_real_historico`; `get_forecast_status` + `previsao`; `get_economic_summary` + `financeiro` | [V] api/intelligence/chat/route.ts:28-29; intelligence/auth.ts:26-61; tools/*.ts; tools/index.ts:34-40 |
| Painel | diálogo lateral (desktop)/tela cheia (mobile); Esc fecha; clique fora fecha; foco preso; foco volta ao gatilho | [V] IntelligencePanel.tsx:28-108 |
| Estado vazio | "O que você quer entender da fábrica?" + 4 sugestões ("Como está minha fábrica esta semana?", "O que merece minha atenção agora?", "Estamos no caminho de cumprir a previsão?", "Quais foram as principais paradas?") | [V] IntelligenceEmptyState.tsx |
| Composer | textarea (máx. 2000), placeholder "Pergunte sobre sua operação...", Enter envia, Shift+Enter quebra linha; trava de envio duplicado | [V] IntelligenceComposer.tsx; useIntelligencePanel.ts:76-79 |
| Resposta | texto, evidências, rastro de tools, follow-ups (hoje sempre `[]`), barra de debug só fora de produção | [V] IntelligenceInteraction.tsx:26-35; route.ts:65; IntelligenceDebugBar.tsx |
| Erros (texto exato) | "Limite temporário de consultas atingido. Tente novamente em alguns minutos." · "Sua sessão expirou. Atualize a página e entre novamente." · "Não foi possível consultar a Intelligence agora." · "A Intelligence está temporariamente indisponível." | [V] useIntelligencePanel.ts:51-58 |
| Limites | 30 perguntas/hora por usuário (em memória do processo); 2000 caracteres; 4 chamadas de tool por pergunta | [V] rateLimit.ts:9-10; route.ts:39; orchestrator.ts:20 |
| Provider | OpenAI, modelo `SITTECH_INTELLIGENCE_MODEL` ou padrão `gpt-5.6-terra`; chave só no servidor | [V] providers/index.ts:11-22; providers/openai.ts:13-14 |
| Consultas | sessão do próprio usuário (RLS normal), nunca service_role para dados | [V] intelligence/auth.ts:39-43 |
| Gravações | `intelligence_audit_log` (pergunta, tools, modelo, tokens, resposta, erro) | [V] audit.ts:28-38 |
| Memória | histórico reenviado a cada pergunta; nada persistido entre sessões | [V] useIntelligencePanel.ts:82-87 |

---

## 7. Módulos/funcionalidades extras descobertos (fora do escopo deste inventário, apenas listados)

| Item | Rota / arquivo | Observação |
|---|---|---|
| Relatórios semanais da Escala | `/relatorios` (`escala_relatorios`) | gerar nova versão com `window.confirm`; lista e download de PDF |
| Verificação pública de relatório | `/relatorios/escala/verificar/[id]` | página **pública** (sem login), só metadados, `robots: noindex`; lê via cliente admin |
| Escala de Produção / Modo TV / TV de metas | `/escala-producao`, `/escala-producao/tv` | |
| Previsão, Capacidade | `/previsao`, `/capacidade` | |
| Produção real (Apontamento, Apontamentos realizados, Visão geral, Produtividade, Funcionários, Desvios, Paradas, Validação, Ausências) | `/producao-real/**` | |
| "Dados importados" (placeholder) | `/?aba=prDadosImportados` | só texto "Aguardando integração com a Plataforma Ninja" |
| Harnesses de DEV | `/dev/intelligence`, `/dev/fechamento`, `/dev/apontamento-simplificado`, `/dev/tv-metas` | `notFound()` quando `NODE_ENV=production` |
| APIs de Escala | `/api/escala/**` (gerar, processar, drenar, fechamento/*, relatórios, wip, simular-cobertura) | crons Vercel em `/api/escala/drenar` (vercel.json) |
| Auditoria por permissão | chaves `usuarios`/`auditoria` existem no catálogo e na RLS, mas nenhuma tela as usa | ver defeito D9 |

---

## 8. Defeitos e inconsistências encontrados (NÃO corrigidos)

| # | Gravidade | Descrição | Evidência |
|---|---|---|---|
| D1 | **Alta** | **Custos mensais quebra ao renderizar quando existe ao menos um custo fixo.** Na lista de custos fixos foi inserido `nomesRepetidos.has(f.nome.trim().toLowerCase())`, mas custo fixo não tem `nome` (só `descricao`) → `undefined.trim()` lança erro em tempo de execução. O trecho entrou no commit `45ff916` (20/10), feito para o card de **funcionários** — por isso o aviso "Nome repetido — cadastrado em…" também nunca aparece em Funcionários. O arquivo tem `@ts-nocheck`, então o build não acusa. | [V] SA:1350; useCustos.ts:69-72 (sem `nome`); `git log -S` → 45ff916 · efeito em runtime [I] (não executado) |
| D2 | Média | Bloco do cabeçalho da aba `previsao` no monólito referencia `valorPrevistoSemana`, `valorRealizadoSemana` e `percentualConcluidoSemana`, que não existem em `SA` → erro ao abrir `/?aba=previsao` (só alcançável digitando a URL). | [V] SA:1123-1129 (grep: nenhuma definição no arquivo) |
| D3 | Média | Campos de Máquina: `EMPTY_MAQUINA_FORM.operacao = ""`; o select mostra a 1ª operação mas o estado fica vazio → ao salvar sem mexer no select: "Não foi possível salvar a máquina: operação não encontrada." e o formulário é limpo mesmo assim. | [V] maquinas/types.ts (EMPTY_MAQUINA_FORM); MaquinasPage:111-118; useMaquinas.ts:62-66 |
| D4 | Média | Formulários resetam mesmo quando a gravação falha (dados digitados perdidos): Funcionários (`submitFunc`), Produtos (`submitProduto`), Máquinas (`submitMaquina`). Faturamento e Custos já preservam. Também não têm trava de duplo clique. | [V] SA:531-536; ProdutosPage:175-183; MaquinasPage:111-118 |
| D5 | Média | "Custos do mês" no Faturamento: cada tecla grava no banco e recarrega todos os faturamentos; o input é controlado pelo valor vindo do banco → digitação rápida pode perder caracteres, e vírgula decimal é descartada (ex.: "1," vira 1). | [V] SA:1716-1742; useFaturamentos.ts:91-108 · efeito na digitação [I] |
| D6 | Média | `toNumber` troca só a primeira vírgula e não trata ponto de milhar: "1.234,56" → NaN; "1.234" → 1,234. Afeta todos os valores digitados (custos, salários, receitas, importação). | [V] format.ts:17-19 |
| D7 | Média | Exclusões sem confirmação (um clique em ✕ apaga): custo fixo, custo pontual, receita, produto, máquina. | [V] SA:1365, 1455, 1699; ProdutosPage:438; MaquinasPage:305 |
| D8 | Média | Abas legadas sem checagem de permissão na página: `custos`, `funcionarios`, `faturamento`, `bi`, `importar` (só o Sidebar esconde). Usuário sem permissão que abre `/?aba=importar` vê a tela e pode tentar importar/gerar backup (RLS limita o conteúdo). O Início também mostra o painel financeiro a quem não tem `financeiro` nem `producao_real_apontamento`. | [V] SA:167-173, 1267, 1484, 1633, 1795, 1973 |
| D9 | Baixa | Permissões `usuarios` e `auditoria` existem (catálogo e RLS de leitura), mas a UI exige `papel==="admin"` para Usuários/Registro de atividade — marcar essas permissões não tem efeito na tela. | [V] permissoes.ts:75-80; SA:2152-2158; SB:292 |
| D10 | Baixa | Senha mínima inconsistente: 4 caracteres em "Minha conta", 6 na recuperação, na criação e na redefinição pelo admin. Além disso a reautenticação acontece antes da validação do tamanho. | [V] UA:186-196, 225; api/admin/usuarios/route.ts:28 |
| D11 | Baixa | Modo privado dessincroniza na navegação client-side (`<Link>`): a flag de módulo continua ativa, mas o estado da nova página volta a `false` → valores ocultos com botão dizendo "Ocultar valores" (é preciso clicar duas vezes). | [V] format.ts:6-14; ProdutosPage:63; SB:177 (Link) · efeito [I] |
| D12 | Baixa | Card "Meta semanal" do Sidebar sempre diz "da previsão já lançada", mesmo quando o valor vem do cálculo por margem de 20% (o Início diferencia os dois casos); a barra do card é decorativa (sem progresso). | [V] SB:321-322; SA:1187 |
| D13 | Baixa | Títulos divergentes entre cabeçalho e trilha: `inicio` "Visão geral" × "Início"; `funcionarios` "Custo de funcionários" × "Funcionários"; aba desconhecida mostra a chave crua. | [V] constants.ts:31-50, 129-152; SA:1078 |
| D14 | Baixa | AcessoNegado é renderizado sem TopBar e sem AccountModal: "Minha conta" no Sidebar não abre nada nessa tela; tema/ocultar valores indisponíveis. | [V] ProdutosPage:241-268 (AccountModal só em 452); idem MaquinasPage/CustoHoraPage |
| D15 | Baixa | Criação de produto não é atômica (insert do produto e depois roteiro); edição usa RPC atômica. Pode sobrar produto sem roteiro ("Produto criado, mas não foi possível salvar o roteiro…"). | [V] useProdutos.ts:164-178, 216 |
| D16 | Baixa | RLS permite que qualquer usuário ativo grave em `periodos`, `configuracoes_empresa`, `categorias`, `operacoes` (base do custo/hora de toda a empresa); e `custo_hora` concede escrita em `funcionarios`/`fixed_costs`. | [V] migration 20260901201137:70-91; 20260902190000:145-166 |
| D17 | Baixa | Intelligence: rate limit em memória (não vale com várias instâncias/serverless); erro 400 do servidor (mensagem vazia/longa) aparece como "temporariamente indisponível"; `conversationContext` nunca é enviado pelo cliente; chip "⌘K" exibido também no Windows (atalho real é Ctrl+K). | [V] rateLimit.ts:1-10; useIntelligencePanel.ts:51-58, 116; IntelligenceTrigger.tsx:43 |
| D18 | Baixa | Não há fluxo "Esqueci minha senha" no login (a tela de recovery existe, mas nada no app dispara o e-mail). | [V] LoginScreen.tsx; grep `resetPasswordForEmail` sem ocorrência |
| D19 | Info | "Custo por operação" lista também funcionários inativos (marcados "(inativo)"); Dias úteis e períodos gravam a cada alteração, sem botão salvar nem debounce. | [V] CustoHoraPage:313-318, 219-245 |
| D20 | Info | Desativar usuário só altera `usuarios.ativo`; a sessão Supabase já aberta não é revogada — o bloqueio vale no próximo carregamento do perfil (e pela RLS `is_usuario_ativo`). | [V] useUsuarios.ts:114-126; UA:56-62 · efeito [I] |

---

## 9. Contagem

- **Módulos cobertos:** 10 (Início; Custos mensais; Funcionários; Produtos; Máquinas; Custo por hora; Faturamento mensal; Análise de faturamento; Usuários; Importar dados) + Intelligence + 10 grupos transversais (login, recovery, Minha conta, push/PWA, Sidebar, TopBar, modo privado, tema, permissões/AcessoNegado, `?aba=`).
- **Funcionalidades inventariadas:** ~95 itens funcionais (linhas de tabela das seções 1–6).
- **Não verificado:** comportamento em runtime (nada foi executado), conteúdo das funções SQL/RPC além das policies citadas, valores reais de produção.
