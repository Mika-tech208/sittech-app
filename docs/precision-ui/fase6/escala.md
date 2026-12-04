# Fase 6 — Escala de Produção no Precision UI

**Data:** 03/12/2026 · **Branch:** `feat/precision-ui-escala` (worktree `.worktrees/feat-escala`), a partir de `feat/precision-ui-integracao` `988cc99`.
**Commits:** `4153b72` (redesign) · `fe2aff5` (harness de testes) · `e0f0886` (marcador de compatibilidade `stx-esc-cell`).
**Escopo:** só DEV isolado. Sem push, merge ou deploy. Nada em PROD. O Modo TV não foi tocado.

## 1. Resultado

A tela `/escala-producao` passou para o design system `src/components/precision/` (escopo `[data-ui="precision"]`), no padrão da Capacidade (Fase 5/5b) e da referência V5 (`05-escala`, `20-…tablet`).

- Conteúdo idêntico ao de antes em todas as semanas, dias e cenários.
- Gravações no banco idênticas.
- Mesmas respostas do modo manual de PROD: 409 ao gerar ou regerar, e fechamento físico desligado.

## 2. Inventário preservado

| Bloco | O que existe (antes = depois) |
|---|---|
| Cabeçalho | Título; seletor de semana (‹ ›, rótulo "Semana de dd/mm a dd/mm/aaaa"); selo de fechamento (`SeloFechamento`, intocado); **GERAR PDF** (só com permissão de relatórios; "· FINAL DISPONÍVEL (vN)"); **Gerar escala / Regerar a partir do próximo período / Processando…** |
| Avisos | PLANO FUTURO / AINDA NÃO LIBERADO (`PlanoFuturoSelo`, intocado); mensagem de ação (erro/ok/info); erro de carga; primeira geração com a semana em andamento; fila esgotada ("Tentar novamente"); fila pendente ("Processar agora") |
| Dias | seg–sex da semana, dia selecionado, marca "hoje" |
| Legenda | Concluído · Em andamento (congelado) · Futuro (— clique para trocar) · Plano futuro — não liberado / Estimado — não liberado |
| Status | "Atualizada em … · períodos em andamento e concluídos ficam congelados; só os futuros são recalculados." |
| Grade | funcionários × M1–T3 (horários do snapshot); máquina, produto, distribuição (peças), operação; "⚠ repete operação"; "manual"; "Sem posto — motivo"; "— ausente / fora da equipe"; estado do período (concluído, em andamento, futuro); ESTIMADO — NÃO LIBERADO / PLANO FUTURO …; clicável só no futuro fora do plano futuro (mesma regra) |
| Alertas gerenciais | subcarga, risco de material, gargalo, demanda não atendida, rotação sem solução, planejador, sem funcionários, inválidas, acima do limite, exceções (mesmos textos) |
| Divisão entre rotas | `DivisaoEntreRotas` (intocado; só CSS) |
| Recursos (postos da Previsão) | nota explicativa; por posto: disponível / INDISPONÍVEL — Parada / Bloqueio manual: motivo desde … — afeta a partir de …; "Tornar indisponível" / "Liberar bloqueio manual"; a Parada sai em Produção Real |
| Modais | Trocar funcionários (opções, bloqueio do revezamento "— não permitido (repetiria a operação)", motivo ≥ 3); Tornar indisponível (motivos, observação); Relatórios em PDF (`RelatoriosEscalaModal`, intocado; só CSS) |
| Estados | carregando, sem Previsão, Previsão sem escala, erro, acesso negado |
| Fora da tela (API/Apontamento) | confirmação, fechamento e reabertura de período: testados pela API (§4) |

## 3. O que mudou (só apresentação)

| Arquivo | Mudança |
|---|---|
| `EscalaProducaoPage.tsx` | `PrecisionRoot` com `PageHeader`, `WeekSelector`, `Button` (ícones) e `Alert` (tons crítico, atenção, sucesso, info). Dias viraram controle segmentado. Painel de Recursos com contador "N indisponíveis". Modais dentro do escopo do DS. **Toda a lógica (linhas 1–234) igual**; só imports e o JSX. Dois valores apenas de exibição: `hojeIso` (marca "· hoje") e a contagem de postos indisponíveis do painel (filtro sobre a lista que já existia). Nenhuma fórmula de negócio. |
| `components/GradeEscala.tsx` | `estadoDoPeriodo`, `naoLiberado`, `clicavel` e títulos iguais. Tabela com cabeçalho e 1ª coluna fixos (`sticky`). A célula clicável virou `<button>` (teclado). O rótulo do estado do período fica na coluna (decorativo, `aria-hidden`). Mantém `stx-esc-cell` como marcador sem estilo, para os testes existentes. |
| `components/AlertasEscala.tsx` | lista por tom (crítico, atenção, info) com marcador; mesmos textos e ordem |
| `components/ModaisEscala.tsx` | Troca e Tornar indisponível no `Dialog` do DS: Esc, foco preso e devolvido, sem fechar durante o salvamento. Mesmos ids, rótulos, opções e regras de habilitação. |
| `escala.css` (novo) | tudo sob `[data-ui="precision"]`, prefixo `pxesc-`. Inclui: claro/escuro; ≥ 1500 px com painel de Recursos lateral fixo; ≤ 1023 px tablet; `pointer: coarse` com alvos ≥ 44 px; restyle do selo, do PDF e da Divisão sem tocar nos componentes. Verde só como acento (CTA, período em andamento, item ativo); vermelho e âmbar só para semântica. |

**Não tocados:** motor, agendador/fila, revezamento, flags, `/api`, hooks (`useEscalaProducao`), consultas, permissões, PDF (`escala-relatorio/*`), `RelatoriosEscalaModal`, `SeloFechamento`, `DivisaoEntreRotas`, `PlanoFuturoSelo`, `estilos.ts`, Modo TV (`/escala-producao/tv`, `tv-metas`, `visaoTv`). O `git diff 988cc99 HEAD -- src/lib src/hooks src/app/api supabase src/features/escala/fechamento src/features/escala-relatorio src/features/produto-canonico` sai vazio.

### Hashes (SHA-256 do conteúdo no git) dos 4 arquivos mistos tocados

Manifesto = `motores-protegidos.sha256.json` (755) + `motores-protegidos-adendo-fase1.json` (14), total 769. **765 iguais a `988cc99`; 4 tocados, todos de apresentação.** O valor "antes" de cada um confere com o manifesto.

| Arquivo | Antes (`988cc99` = manifesto) | Depois (`e0f0886`) |
|---|---|---|
| `src/features/escala/EscalaProducaoPage.tsx` | `c61b610b1c47ff54f98a8138b0b822b773b647c60a92ad3d9c79b2132359f75f` | `10940fa8c781a6789ae084ac6c98c3a4e16be7f7cb0173f6538acb7ec77f4d95` |
| `src/features/escala/components/AlertasEscala.tsx` | `4f6f903a8b6b4dbe0ab88427360c6ed184a4f0cc06ee97eefd4c7677fb0b01d7` | `2883d14df36a9bdcda0a6607208581d89e40488022372275d9e79156eca5eb7d` |
| `src/features/escala/components/GradeEscala.tsx` | `a23d1d77f0ec6fa9f212cbd27051a5afa2bbab3af78d5976d00769483b746b95` | `a1d442573bf3a49e363551aa79d8ee0717fb2b826dad509cd9a7e3960c633d68` |
| `src/features/escala/components/ModaisEscala.tsx` | `3f6df7c26bb04b841ce1d93a3523f45502ffeada0c8971aec3caa7a41b496751` | `4a3eb1e2293b2b8bd1118006e65dd5b93255c043c0e854e457f5ad01b2da1e72` |

## 4. Validação (resultados reais)

Ambiente:
- Postgres 16 do WSL, banco próprio `sittech_e2e_escala`, cópia de `sittech_e2e_integ_modelo`. Lá ficam os dados sintéticos de `e2e-escala/dados-sinteticos.sql`, com trava `current_database()`.
- Next dev 127.0.0.1:3101, gateway 54323, PostgREST 54333.
- Relógio do navegador fixo em 01/12/2026 10:30.

| Verificação | Resultado |
|---|---|
| Estado da tela ANTES (`988cc99`) × DEPOIS, `e2e-escala/estado.e2e.ts`: admin e só Escala em 5 semanas × todos os dias (16/25/50 pessoas, Previsão sem escala, sem Previsão); sem permissão; cenários legado (clicável), fechamento ativo (liberado × estimado, selo), avisos da fila; carregando/erro | **7/7 idênticos**. Mesmos textos de células, colunas, estados, títulos, avisos, alertas, recursos, Divisão e botões. |
| Gravações ANTES × DEPOIS, `acoes.e2e.ts` + `comparar-gravacoes.mjs`, banco recriado a cada rodada: gerar (409), troca 07/12 M1, tornar indisponível + liberar, PDF planejado, fechamento abrir/confirmar/reabrir/selo × 3 perfis | **6/6 nas duas rodadas; 11/11 blocos IGUAIS**: alocações (2.727), dias, eventos, indisponíveis, relatórios (inclusive o `fonte_digest` do PDF), fechamentos, respostas e mensagens. Só se normaliza o que é volátil por natureza (instantes, ids gerados, URL de verificação com o id do relatório). |
| 409 do modo manual | mensagem exata: "Escala automática desativada (modo manual)…" (tela e API) |
| PDF | mesmo status, versão e nomes de arquivo (gerar e "Baixar PDF"); `%PDF-` válido |
| Perfis | admin: tudo. Só Escala: sem GERAR PDF e **nenhum "R$"** na tela. Sem permissão: "Acesso restrito", mesmo texto. |
| Interação, `interacao.e2e.ts` | **10/10**: plano futuro sem nenhuma célula clicável; teclado (dias com Enter/Espaço, Tab até a célula `<button>`, foco visível, Enter/Espaço abrem a troca, Esc fecha e o foco volta); toque 768×1024 (alvos ≥ 44 px em dias, ações, células e diálogo); Tornar indisponível por teclado; sem estouro horizontal e cabeçalho/1ª coluna fixos em 1920, 1366 e 768 (50 pessoas); nomes longos (2 linhas + `title`, nenhuma célula estoura); contraste ≥ 4,5:1 no claro e no escuro |
| Suíte antiga (fase 0), cópia via `e2e/integracao/copiar-suite-antiga.mjs`; referências originais em `e2e/.referencias`, `--update-snapshots=none`; banco limpo | `fluxos-escala.e2e.ts` 4/4 + `fluxos-reabrir-periodo.e2e.ts` 4/4 = **8/8**, sem mudar expectativas |
| vitest pertinente (escala, precision, escala-relatorio, produto-canonico) | 80 arquivos, **1.229/1.229** |
| vitest completo | **14 falhas / 2.522**: as 14 conhecidas da linha de base. As 2 de `planoFuturoOperacional.test.tsx`, que selecionam `.stx-esc-cell`, foram resolvidas mantendo a classe como marcador (`e0f0886`); expectativas inalteradas. |
| Golden (cópia temporária de `src/__golden__`, `CI=true`) | 6 arquivos, **74/74**; `.snap` com SHA-256 idênticos; cópia removida |
| `tsc --noEmit` | 0 erros (`e2e-escala` excluído no `tsconfig`, como os demais harnesses) |
| eslint dos 4 arquivos | 1 erro **pré-existente** (`set-state-in-effect` no efeito de `processarPendentes`; o mesmo erro aparece em `988cc99`, linha 96) |
| `next build` (`.next` limpo, variáveis locais) | ok; `/escala-producao` estática |

## 5. Divergências encontradas (pré-existentes, não corrigidas)

1. Células futuras em semana de **plano futuro** recebem o título "Período concluído", porque a regra do título só conhece clicável/atual/concluído. O comportamento foi mantido.
2. Quando a carga das alocações falha, a tela mostra "Não existe Previsão Semanal…" junto com o erro.
3. No banco modelo há um evento de fechamento físico esgotado. Por isso o aviso "Uma atualização automática… Tentar novamente" aparece em todas as semanas.
4. No estado de PROD (plano futuro desde 09/11) **nenhuma célula é clicável**; a troca só existe no cenário legado. O selo vem nulo no modo manual.
5. `escala_trocar_alocacoes` usa o relógio real do servidor: a troca só funciona em semanas realmente futuras (07/12 no teste).
6. A ordem das opções de "Trocar com" segue a ordem em que o banco devolve as alocações (sem `ORDER BY`). O harness ordena antes de comparar.
7. Confirmação, fechamento e reabertura ficam no Apontamento/API, não na tela da Escala.

## 6. Riscos

- Classe `stx-esc-cell`: o marcador fica sem estilo. Se alguém voltar a injetar `ESTILOS_ESCALA` na página, a célula ganha o estilo antigo por cima. Hoje nada injeta.
- Selo, PDF e Divisão foram reestilizados só por CSS, sobre as classes antigas (`.stx-modal-card`, `.stx-btn-*`, `.stx-esc-banner`). Uma mudança de marcação nesses componentes pode exigir ajuste no `escala.css`.
- A tela de 50 pessoas rola dentro da grade (altura máxima da viewport), não na página. Foi uma escolha para manter o cabeçalho visível.

## 7. Evidências — `C:\dev\Sittech-Fase6\escala\`

- `antes/` e `depois/`: 26 capturas cada, mesma lista, mesmos dados. Inclui:
  - resoluções 1920, 1366 e tablet 768×1024, claro e escuro;
  - grades de 16, 25 e 50 pessoas;
  - estados legado, liberado × estimado + selo, e avisos da fila;
  - Previsão sem escala, sem Previsão, só Escala, acesso negado;
  - modais Troca, Tornar indisponível e PDF;
  - nomes longos.
- `lado-a-lado/`: as 26 montagens antes × depois.
- `gravacoes-antes.json`, `gravacoes-depois.json`, `comparacao-gravacoes.txt` ("gravações e respostas IDÊNTICAS").

Melhores capturas: `depois/01-1920-claro.png`, `depois/02-1920-escuro.png`, `depois/11-estados-liberado-x-estimado-selo.png`, `depois/17-modal-troca.png`, `depois/05-tablet-768x1024-claro.png`.

## 8. Reprodução

Na pasta do worktree `feat-escala`:

1. Recriar o banco: `wsl bash e2e-escala/banco.sh` (ou `banco.sh limpo`, sem os dados sintéticos).
2. Subir os serviços:
   - `wsl bash e2e-escala/pgrst.sh` → PostgREST 54333;
   - gateway 54323: `GW_PORTA=54323 PGRST_PORTA=54333 node e2e/ambiente/gateway.mjs` (do fase0);
   - `next dev -p 3101 -H 127.0.0.1`, com `.env.development.local` apontando para o gateway 54323.
3. Rodar os testes: `e2e-escala/pw.ps1 -Projeto login|estado|acoes|interacao|capturas [-Prefixo antes|depois]`.
   - Para o lado-a-lado: `E2E_COMPARAR=1` + `capturas`.
   - Para comparar gravações: `node e2e-escala/comparar-gravacoes.mjs`.
   - As referências ANTES (`e2e-escala/referencia/`) só são gravadas com `-Prefixo antes`, nunca automaticamente.
4. Limpeza:
   - `wsl bash e2e-escala/pgrst.sh parar`;
   - `dropdb -h /tmp -p 55432 -U postgres sittech_e2e_escala` (dados 100% sintéticos sobre a cópia anonimizada).

Todos os processos iniciados nesta fase foram encerrados: Next 3101, gateway 54323 e PostgREST 54333. O `.env.development.local` do worktree foi removido. O banco `sittech_e2e_escala` foi mantido para reprodução.

## 9. Refino aprovado (04/12/2026)

**Commits:** `decc223` (redesign) · `a9d4a6d` (harness). Base: tip `e0f0886`. Só DEV isolado; sem push, merge ou deploy; nenhuma flag alterada.

### O que mudou (só `GradeEscala.tsx` e `escala.css`)

| Pedido | Como ficou |
|---|---|
| Hachuras mais sutis | O "não liberado" virou uma linha de 1 px a cada 12 px, em âmbar a 16% (claro) ou 20% (escuro). Antes eram faixas de 2 px a cada 11 px. |
| Aviso "Plano futuro" repetido | O texto longo fica só no topo (`PlanoFuturoSelo`, intocado). No cabeçalho de cada período aparece o selo curto **"◆ Plano futuro"**, com o texto completo no `title`. O texto completo "PLANO FUTURO — AINDA NÃO LIBERADO PARA PRODUÇÃO" continua no elemento `data-testid="nao-liberado"`, só oculto visualmente: o leitor de tela lê, e os testes e o `textContent` não mudam. "ESTIMADO — NÃO LIBERADO" (fechamento ativo) continua visível por inteiro, como antes. |
| Contraste entre estados | **Concluído:** fundo cinza (`#EDEDE9` no claro, `#111110` no escuro, derivados), texto secundário e selo "✓ concluído". **Em andamento:** verde-lavado, filetes verdes laterais e selo cheio verde com texto preto. **Futuro:** fundo da placa e selo "○ futuro". O cabeçalho acompanha a coluna. |
| Nomes completos | Sem o corte em 2 linhas: o nome quebra em quantas linhas precisar e o `title` continua. |
| Colunas e cabeçalhos fixos | O cabeçalho e a 1ª coluna ganharam separação (filete e sombra curta). O canto "Funcionário" agora fica por cima dos outros cabeçalhos ao rolar nos dois sentidos. Antes ficava por baixo, porque a regra de `thead th` era mais específica (achado neste refino). |
| Rolagem interna no tablet | Em ≤ 1023 px, a grade tem altura de `100dvh − 140px` (mínimo 420 px), rola por dentro (`touch-action: pan-x pan-y`, `overscroll-behavior: contain`) e a coluna de nomes passa de 150 para 168 px. |
| Células com vários produtos | Um produto por linha, com as peças alinhadas à direita em números tabulares, e a operação na linha de baixo. Os separadores " + " e " · " continuam no DOM, ocultos, e o `textContent` da célula é idêntico. |

Regras de estado, liberação, clique, títulos e textos iguais ao tip. Distinção preservada entre plano futuro, em andamento (congelado), concluído, liberado e estimado.

### Validação (resultados reais, 04/12)

Ambiente: Next 3103, gateway 54322, PostgREST 54332 (as portas do harness passaram a ser variáveis), banco `sittech_e2e_escala` recriado a cada rodada.

| Verificação | Resultado |
|---|---|
| Estado da tela **tip × refino** (referência do tip gravada hoje em `e2e-escala/referencia-tip/`; a original não foi regravada) | **7/7 idênticos** |
| Estado **original (988cc99) × refino** | 6/7 idênticos. A diferença é só o selo "AGUARDANDO FECHAMENTO · após T3" × "após M2", que vem do relógio real do servidor: a referência original foi gravada à noite. O tip mostra a mesma diferença, e a referência do tip é igual à original nos outros 6 arquivos. |
| Gravações **tip × refino** (`comparar-gravacoes.mjs tip refino`) | **11/11 blocos IGUAIS** (alocações 2.727, dias, eventos, indisponíveis, relatórios, fechamentos, gerar, troca, recursos, PDF, fechamento): "gravações e respostas IDÊNTICAS". `acoes` 6/6. Contra a gravação original, `eventos` e `relatorios` diferem por relógio; o tip × original dá as mesmas 2 diferenças. |
| Interação (`interacao.e2e.ts`) | **12/12**. Toque em 768×1024 e 1024×768, teclado, fixos em 1920, 1366, 1024×768 e 768×1024 com 50 pessoas (canto visível), nome completo sem corte, contraste ≥ 4,5:1 no claro e no escuro (inclui operação, peças, selos e estados). |
| Suíte antiga (`fluxos-escala` + `fluxos-reabrir-periodo`, cópia em `e2e-escala/.suite-antiga`, banco limpo, `--update-snapshots=none`) | **8/8**, sem mudar expectativas |
| vitest pertinente (escala, precision, escala-relatorio, produto-canonico, `planoFuturoOperacional`) | 81 arquivos, **1.238/1.238** |
| `tsc --noEmit` | 0 erros |
| eslint de `GradeEscala.tsx` | 0 problemas |
| `next build` (`.next` limpo) | ok; `/escala-producao` e `/escala-producao/tv` estáticas |
| Hashes protegidos (769) | 768 iguais ao tip; muda só `GradeEscala.tsx` (misto, apresentação): SHA-256 `612e731f…0e1c94`. `escala.css` (não protegido): `eb5afd1b…d59fd8`. `git diff e0f0886 -- src/lib src/hooks src/app supabase src/features/escala/fechamento src/features/escala-relatorio src/features/produto-canonico` sai vazio. |

### Mudanças de expectativa no harness (justificadas)

- O teste "nomes longos" exigia o corte em ≤ 2 linhas. Agora exige o nome completo visível, sem corte, e o `title`, que era o pedido do refino.
- O cálculo de contraste compõe os fundos semitransparentes (`rgba`) sobre a camada de baixo. Antes ele os lia como opacos, e o verde-lavado do escuro dava um falso 2,3:1.
- Testes novos: canto "Funcionário" visível; 1024×768 nos testes de fixos e de toque.

### Riscos

- O texto completo do plano futuro no cabeçalho fica só no `title` (mouse) e no leitor de tela. Num tablet, sem mouse, quem explica é o aviso do topo, que continua igual.
- As linhas ficaram um pouco mais altas, porque a operação ganhou linha própria: cabem menos pessoas por tela. O cabeçalho continua fixo.
- As células de vários produtos dependem da classe `pxesc-dist`. Se o texto da distribuição mudar no componente, o layout precisa acompanhar.

### Evidências: `C:\dev\Sittech-Fase7\escala\`

- `01-1366-claro-plano-futuro.png`
- `02-tablet-1024x768-rolagem-interna-50.png`: grade rolada por dentro, com o canto e o cabeçalho fixos.
- `03-tablet-768x1024-escuro-liberado-x-estimado.png`

Processos encerrados: Next 3103, gateway 54322 e PostgREST 54332. O `.env.development.local` foi removido. O banco `sittech_e2e_escala` ficou mantido para reprodução.
