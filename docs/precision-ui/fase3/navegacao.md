# Precision UI — Fase 3: navegação global (só DEV)

Branch `feat/precision-ui-navegacao` (worktree `.worktrees/feat-navegacao`), base = produção + design system + Visão geral migrada.
Data: 02/12/2026. Nada publicado, nada enviado (commits só locais).

## 1. O que mudou (só a moldura)

- **Barra superior grafite** (Sittech Black `#1D1D1B` nos dois temas, 52 px): logotipo oficial
  `public/brand/sittech-horizontal-verde-branco.png` (mesmo arquivo da skill `sittech-marca`, SHA-256 `054225FA…4EE34` conferido),
  seletor dos **3 contextos** (ativo em branco, semibold, sublinhado verde de 3 px), **Sittech Intelligence** (mesmo painel,
  mesmo atalho Ctrl/⌘+K, mesma permissão `producao_real_historico`), **ocultar valores** (olho; mesmo `setModoPrivadoAtivo` de cada
  página), **tema** (mesmo store `src/lib/tema.ts`/`useTema`, chave `sittech-theme`), **usuário** (avatar com iniciais, nome, papel)
  com menu: *Minha conta* (o mesmo `AccountModal`), *Administração → Usuários / Importar dados* (só admin) e *Sair*.
- **Menu lateral contextual**: mostra só os módulos do contexto ativo, agrupados como na V5; rodapé com *Administração* (só admin)
  e *Meta semanal* (só `financeiro`, mesmo valor/cálculo recebido por props — nada recalculado). Recolher/expandir continua no
  desktop (mesmo `useSidebarState`, mesma chave `sittech_sidebar_recolhida`); recolhido mostra só ícones (rótulo continua acessível),
  **sem logotipo** — não há recorte de PNG em lugar nenhum.
- **Trilha** "Contexto / Grupo / Página" no topo do conteúdo (substitui a trilha "Grupo / Página" da TopBar antiga).
- **Tablet (768–1023)**: botão de menu + contextos com rótulo curto na barra; o menu vira **gaveta** (sobreposta, com fundo).
  **Smartphone (<768)**: botão de menu; contextos saem da barra e viram **abas dentro da gaveta**. Gaveta: `role="dialog"`,
  `aria-modal`, foco preso (Tab/Shift+Tab), **Esc** fecha e devolve o foco ao botão, clique no fundo fecha, navegar fecha,
  alvos ≥ 44 px.

### Como foi feito sem mexer em nenhuma página
`Sidebar` e `TopBarActions` mantêm **exatamente as mesmas props**; todas as 17 telas (monólito `/` + rotas migradas, inclusive a
Visão geral, que não foi tocada) recebem a moldura nova sem alteração:
- `Sidebar.tsx` desenha a barra superior + menu lateral dentro de um `PrecisionRoot` (design system escopado, fonte Archivo).
- `TopBarActions.tsx` desenha a trilha e encaixa, por *portal*, o botão da Intelligence e o "ocultar valores" na barra
  (`navegacao/slotTopo.ts`), porque é ele quem recebe o estado de modo privado de cada página. O **painel** da Intelligence continua
  montado onde estava (fora do escopo visual do design system), só o botão foi redesenhado (`IntelligenceTrigger` ganhou
  `variante="topo"` + `alvoBotao`; sem eles, comportamento idêntico ao anterior).
- Mapa único `src/components/shell/navegacao/mapa.ts` (módulo → contexto → rota → regra).
- CSS novo `navegacao/navegacao.css`, 100% em `[data-ui="precision"] .pxn-*`. Única regra fora do escopo:
  `.stx-layout:has(> .pxn-shell) { padding-top: 52px }` (a barra é fixa). `GlobalStyles.tsx` e `globals.css` **não foram alterados**;
  as classes antigas `.stx-sidebar*`/`.stx-topbar*` ficaram sem uso (remoção fica para depois).

## 2. Decisões

1. **Contexto derivado da rota** (`usePathname`); no monólito `/`, da aba ativa (o `?aba=` continua lido uma vez na entrada e depois é
   estado local, como sempre). Link direto abre no contexto certo; Administração e abas desconhecidas ficam em *Gestão e inteligência*.
2. **Clicar num contexto na barra navega** para a "porta de entrada" dele (como no protótipo V5): Gestão → Visão geral (ou Início se
   sem histórico); Planejamento → Previsão; Operação → Apontamento — sempre o 1º item **permitido**. Na gaveta do smartphone as abas
   só trocam a lista (o usuário escolhe o item).
3. **Contexto sem item permitido não aparece.** Como *Início* não exige permissão (igual a antes), *Gestão e inteligência* aparece
   sempre. Usuário sem acesso à rota aberta (tela "Acesso restrito"): nenhum contexto fica destacado e a lateral mostra o 1º contexto dele.
4. **Modo TV** em *Planejamento industrial › Escala* (pedido desta fase; na V5 estava em Operação) — a TV é da Escala e usa as chaves
   `escala_producao`/`escala_producao_tv`.
5. **Paradas** (análise histórica, `producao_real_historico`) fica em *Desempenho*, como na V5; o **registro** de paradas/ocorrências
   é feito dentro do *Apontamento* (Operação) — não existe rota própria de ocorrências.
6. **WIP / estoque intermediário** não tem rota nem aba: é um bloco da *Previsão semanal* (`EstoqueIntermediario` em
   `PrevisaoSemanalPage`). Continua lá; nenhum item de menu novo foi criado (nada novo acessível).
7. **Administração** no rodapé do menu (V5) **e** no menu do usuário, só para `papel === "admin"` (mesma regra de antes).
8. Botão de tema mora na barra (lado do Sidebar) usando o store global — por isso funciona também na tela "Acesso restrito".
9. Removido o acordeão de grupos (o contexto já filtra); `gruposAbertos`/`toggleGrupo` seguem aceitos por compatibilidade.

## 3. Tabela módulo → contexto → rota → permissão

Regra = **cópia literal** do Sidebar anterior (`temPermissao`: admin sempre passa). O menu **não** substitui as guardas das páginas
(`AcessoNegado`) nem a RLS — nenhuma foi tocada.

| Contexto | Grupo | Módulo | Rota / aba | Permissão para aparecer no menu |
|---|---|---|---|---|
| Gestão e inteligência | — | Início | `/?aba=inicio` (legado) | sempre |
| Gestão e inteligência | Desempenho | Visão geral | `/producao-real/visao-geral` | `producao_real_historico` |
| Gestão e inteligência | Desempenho | Produtividade | `/producao-real/indicadores` | `producao_real_historico` |
| Gestão e inteligência | Desempenho | Desvios | `/producao-real/desvios` | `producao_real_historico` |
| Gestão e inteligência | Desempenho | Paradas | `/producao-real/paradas` | `producao_real_historico` |
| Gestão e inteligência | Desempenho | Validação da previsão | `/producao-real/validacao-previsao` | `previsao` **e** `producao_real_historico` |
| Gestão e inteligência | Desempenho | Funcionários (produção) | `/producao-real/funcionarios` | `producao_real_historico` |
| Gestão e inteligência | Economia | Produtos | `/produtos` | `produtos` |
| Gestão e inteligência | Economia | Custos mensais | `/?aba=custos` (legado) | `financeiro` |
| Gestão e inteligência | Economia | Custo por hora | `/custo-hora` | `custo_hora` |
| Gestão e inteligência | Economia | Faturamento mensal | `/?aba=faturamento` (legado) | `financeiro` |
| Gestão e inteligência | Economia | Análise de faturamento | `/?aba=bi` (legado) | `financeiro` |
| Gestão e inteligência | Cadastros | Máquinas | `/maquinas` | `maquinas` |
| Gestão e inteligência | Cadastros | Funcionários | `/?aba=funcionarios` (legado) | `funcionarios` |
| Gestão e inteligência | Dados | Dados importados | `/?aba=prDadosImportados` (legado) | qualquer permissão de Produção Real (`temAlgumaPermissaoProducaoReal`) |
| Planejamento industrial | Semana | Previsão semanal (inclui WIP) | `/previsao` | `previsao` |
| Planejamento industrial | Semana | Capacidade semanal | `/capacidade` | `capacidade` |
| Planejamento industrial | Escala | Escala de Produção | `/escala-producao` | `escala_producao` |
| Planejamento industrial | Escala | Relatórios | `/relatorios` | `escala_relatorios` |
| Planejamento industrial | Escala | Modo TV | `/escala-producao/tv` | `escala_producao` **ou** `escala_producao_tv` |
| Operação | — | Apontamento (+ ocorrências/paradas, fechamento) | `/producao-real` | `producao_real_apontamento` |
| Operação | — | Apontamentos realizados | `/producao-real/apontamentos` | `producao_real_apontamentos_realizados` |
| Operação | — | Faltas e Ausências | `/producao-real/ausencias` | `ausencias_funcionarios` |
| Administração (rodapé e menu do usuário) | — | Usuários | `/?aba=usuarios` (legado) | `papel = admin` |
| Administração (rodapé e menu do usuário) | — | Importar dados | `/?aba=importar` (legado) | `papel = admin` |
| Barra superior | — | Sittech Intelligence (Ctrl/⌘+K) | painel global | `producao_real_historico` |
| Barra superior | — | Meta semanal (rodapé do menu) | clique leva ao Início | `financeiro` |

Itens legados continuam usando `onNavigateTab`: dentro do `/` trocam a aba sem recarregar; nas rotas migradas vão para `/?aba=<chave>`.
Fora do menu (sem mudança): `/relatorios/escala/verificar/[id]` (pública, QR) e `/dev/*` (bloqueadas em produção).

## 4. Perfis: antes × depois

"Antes" = Sidebar anterior (referência da Fase 0 `e2e/.referencias/navegacao-permissoes.e2e.ts/acesso-*.json` + mesmas regras no código).
"Depois" = menu novo lido no navegador (gaveta, todas as abas de contexto) — `e2e-navegacao/resultados/menu-*.json`.

| Perfil | Antes (itens visíveis) | Depois (contexto › itens) | Igual? |
|---|---|---|---|
| admin1 | 25 itens: Início; Custos mensais, Funcionários, Produtos, Máquinas, Custo por hora; Faturamento mensal, Análise de faturamento; Previsão, Capacidade; Escala, Modo TV; Relatórios; Apontamento, Apontamentos realizados, Visão geral, Produtividade, Funcionários, Desvios, Paradas, Validação da previsão, Faltas e Ausências, Dados importados; Usuários, Importar dados | Gestão (15): Início, Visão geral, Produtividade, Desvios, Paradas, Validação, Funcionários (produção), Produtos, Custos mensais, Custo por hora, Faturamento, Análise, Máquinas, Funcionários, Dados importados · Planejamento (5): Previsão, Capacidade, Escala, Relatórios, Modo TV · Operação (3): Apontamento, Realizados, Faltas e Ausências · Administração (2) | sim (25 = 25) |
| usuario1 (ausências + apontamento + realizados + ocorrências) | Início, Apontamento, Apontamentos realizados, Faltas e Ausências, Dados importados | Gestão: Início, Dados importados · Operação: Apontamento, Apontamentos realizados, Faltas e Ausências | sim |
| usuario2 (fechamento + apontamento + realizados + ocorrências) | Início, Apontamento, Apontamentos realizados, Dados importados | Gestão: Início, Dados importados · Operação: Apontamento, Apontamentos realizados | sim |
| semperm (sem permissões) | Início | Gestão: Início | sim |

**Acesso direto por rota** (16 rotas protegidas, detecção de "Você não tem permissão para acessar esta área."): mapa
rota → permitido/negado **idêntico** ao da Fase 0 para os 4 perfis (teste falha se divergir). Admin: 16/16 permitidas;
usuario1: `/producao-real`, `/producao-real/apontamentos`, `/producao-real/ausencias`; usuario2: `/producao-real`,
`/producao-real/apontamentos`; semperm: nenhuma. Em toda rota permitida o contexto aberto é o da tabela acima e o item fica marcado
(`aria-current="page"`). Detalhe: `e2e-navegacao/resultados/acesso-*.json`.

Equivalência para **todas** as combinações: `navegacao/__tests__/mapa.test.ts` compara o menu novo com um oráculo que é a cópia
literal das condições do Sidebar antigo em 65.536 combinações das 16 chaves que o menu usa + admin + sem sessão + todas as chaves.

## 5. Testes e validação

| Verificação | Resultado |
|---|---|
| `npx tsc --noEmit` (após `npx next typegen`) | sem erros |
| `eslint` dos arquivos tocados | sem erros nem avisos |
| `vitest` `src/components/shell` (novo `mapa.test.ts`, 7 testes) | 7/7 |
| `vitest` `src/features/relatorios/__tests__/arquivo.test.ts` (asserção do menu atualizada para o mapa) | 7/11 — as **4 falhas são preexistentes** (as mesmas 4 falham na base sem as mudanças: `existsSync(new URL(...))` no Windows) |
| Playwright `e2e-navegacao` (19 testes + capturas) | ver §5.1 |
| `npm run build` (env local carregado via `@next/env`, sem exibir valores) | ver §5.1 |

### 5.1 Execução
- **Playwright (02/12/2026, execução completa): 20/20 passaram em 3,9 min** — 4 logins, 9 desktop, 1 tablet, 5 smartphone,
  1 de capturas; zero requisições externas. Durante o desenvolvimento a 1ª rodada achou 2 defeitos meus, corrigidos antes da
  rodada final: (a) gaveta aparecia a partir do topo da tela, cobrindo a barra (`align-self: flex-start` herdado do desktop valia
  para a caixa fixa no Chrome → `align-self: stretch` na gaveta); (b) no tablet o foco inicial ia para uma aba de contexto oculta
  (agora só considera elementos visíveis).
- **`npm run build`**: concluído; todas as rotas geradas (estáticas como antes; `/relatorios/escala/verificar/[id]` dinâmica).
- `tsconfig.json`: pasta `e2e-navegacao` excluída do type-check do app (o Playwright não é dependência deste worktree).

Como rodar (sem dependência nova; Playwright do worktree da Fase 0):
```
$env:PLAYWRIGHT_BROWSERS_PATH="0"; $env:NODE_PATH="C:\dev\sittech-app\.worktrees\precision-ui-fase0\node_modules"
node C:\dev\sittech-app\.worktrees\precision-ui-fase0\node_modules\@playwright\test\cli.js test -c e2e-navegacao\playwright.config.ts
```
(Next dev em `127.0.0.1:3102` neste worktree + gateway local `127.0.0.1:54321`.) Projetos: `login` (entra pela tela com os 4
perfis; senha lida de `e2e/.env.e2e.local`, nunca exibida; sessões em `e2e-navegacao/.auth/`, fora do git) → `desktop` 1440×900,
`tablet` 768×1024, `smartphone` 390×844 → `capturas`. Toda requisição para fora de 127.0.0.1 é bloqueada e reprova o teste.

Cobertura: menu por perfil; troca de contexto pela barra; link direto (rotas e `?aba=`) no contexto certo; **todos os 25 módulos
alcançáveis pelo menu (admin)**, clicando item a item; aba legada dentro do `/` sem recarregar; tema (troca, persiste no reload,
volta); ocultar valores (meta semanal vira `R$ ••••` e volta); recolher/expandir (248 ↔ 72 px, rótulo acessível); Intelligence por
Ctrl+K (abre/fecha) e ausente para quem não tem histórico; menu do usuário (itens, Esc devolve foco, Minha conta abre o modal);
gaveta tablet/smartphone (abrir, foco preso em 40 Tabs + Shift+Tab, Esc, fundo, navegar fecha, alvos ≥ 44 px).

### 5.2 Capturas (`fase3/imagens/`, dados anonimizados, relógio do navegador fixo em 01/12/2026 10:30)
01–04 Visão geral 1920×1080 e 1366×768 claro/escuro · 05 Visão geral página inteira · 06 Gestão (Produtos) · 07 Planejamento
(Previsão — tela antiga) · 08 Operação (Apontamento) · 09 Planejamento (Escala) 1366 escuro · 10 tablet menu aberto · 11 tablet ·
12 smartphone menu aberto escuro · 13 smartphone aba Planejamento · 14 smartphone usuario1 Apontamento · 15 admin com menu do
usuário · 16–17 usuario1 (Faltas e Ausências; Gestão com Dados importados) · 18 semperm Início · 19 semperm "Acesso restrito" ·
20 Produtos página inteira (tela antiga) · 21 Previsão página inteira escuro (tela antiga) · 22 menu recolhido.
O indicador do Next dev foi ocultado nas capturas (não existe em produção).

## 6. Riscos e pendências

- **Suíte e2e da Fase 0** (`navegacao-permissoes.e2e.ts` e demais) usa seletores do menu antigo (`.stx-sidebar-itens`, botão
  "Início" etc.): vai falhar contra este branch até ser atualizada — a equivalência agora é coberta por `e2e-navegacao` + `mapa.test.ts`.
- **Espaço vertical**: a barra fixa (52 px) + trilha substituem a antiga linha de contexto; o conteúdo das telas antigas começa
  ~40 px mais alto. Nenhuma regra de conteúdo mudou; tabelas com cabeçalho *sticky* estão dentro de contêineres com rolagem
  própria (conferido), então não ficam sob a barra.
- **z-index**: barra 30, fundo da gaveta 31, gaveta 32 — abaixo dos modais existentes (50–1000) e do painel da Intelligence (300).
- **`:has()`** para deslocar o layout (Chrome 105+, Safari 15.4+, Firefox 121+). Navegador muito antigo: a barra cobriria 52 px do topo.
- Capturas de página inteira mostram o menu lateral com a altura da janela (é *sticky*); no uso real ele acompanha a rolagem.
- A barra decorativa da Meta semanal continua fixa em 76% (como antes; não representa progresso real) — não alterada.
- Na tela "Acesso restrito" as páginas não montam `TopBarActions` nem `AccountModal` (como antes): ali não há olho/Intelligence e
  "Minha conta" não abre nada — comportamento herdado.
- Classes antigas do shell em `GlobalStyles.tsx` ficaram mortas; `TRILHA_POR_ABA` (constants) não é mais usado pela barra.
- Integração com o branch de refinamento da Visão geral: este branch **não** toca `src/features/producao-real/visao-geral/**`; a
  página só passou a ser exibida na moldura nova.

## 7. Refinamentos de 03/12 (branch `feat/precision-ui-navegacao`, commit `2edccfb`)

- **Menu lateral em 1366×768:** desktop (≥ 1024 px, mouse) com espaçamentos menores e, em telas baixas (altura ≤ 820 px),
  itens de 30 px. O contexto mais longo (Gestão e inteligência do admin, 15 itens + Administração + Meta semanal) cabe inteiro
  sem rolagem (antes ~250 px ficavam escondidos na lista). "Recolher menu" passou para a linha do nome do contexto, como ícone
  (mesmo nome acessível e dica). Toque (`pointer: coarse`) mantém alvos de 44 px em qualquer largura; gaveta inalterada.
- **Acesso aos itens verificado** (Playwright, projeto `desktop-1366` + tablet/smartphone): em 1366×768 nenhum item escondido
  nem coberto nos 3 contextos; Tab percorre todos os itens na ordem visual; Enter abre link e aba legada; clique de mouse;
  recolher pelo teclado. Na gaveta: todos os itens alcançáveis por rolagem e com alvo ≥ 44 px; toque no último item navega e
  fecha a gaveta. O menu não usa setas (não é um `menu` ARIA; são links/botões em sequência de Tab).
- **Visão geral:** sem ocorrências abertas, de 1200 a 1599 px "Agora" vira a 5ª coluna do console (altura 261 → 206 px em
  1366 e 1440); abaixo de 1200 px a faixa ficou mais justa. Com ocorrências, nada muda.
- Playwright `e2e-navegacao`: **23/23** (03/12); capturas 01–22 regeneradas nesta pasta.

## 8. Futuro

- **Página Início × Visão geral:** na modernização da página Início (fase própria), distinguir visualmente o **painel executivo**
  (Início: resumo do negócio, meta semanal, atalhos) da **Visão geral industrial** (Produção real: OEE, ocorrências, situação da
  semana). Hoje as duas ficam no mesmo contexto "Gestão e inteligência" e o risco é parecerem duas versões da mesma tela.
  Nada foi alterado no Início agora.
