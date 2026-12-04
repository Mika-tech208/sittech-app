# Fase 5b — refinamento final da tela Produtos

Data: 03/12/2026.

- **Worktree:** `.worktrees/ref-produtos`.
- **Branch:** `feat/precision-ui-produtos-refino`, criada a partir de `feat/precision-ui-integracao` (`988cc99`).
- **Escopo:** só DEV isolado. Sem push, sem merge e sem deploy.

## 1. Resultado

Commits na branch, ambos locais:

| Commit | O quê |
|---|---|
| `f26e4dd` | Refino visual da lista e do formulário. Só apresentação: `LinhaProduto.tsx`, `ProdutoForm.tsx` e `produtos.css`. |
| `f5a378e` | Harness: régua da integração, testes do refino e capturas. |

O que mudou, item por item do pedido:

| Pedido | O que foi feito |
|---|---|
| **Largura da identificação; nomes e referências longos** | A coluna "Produto" passou de 232 para 264 px na tela larga (≥ 1800). Quando a lista é larga (≥ 1280), o nome ocupa no máximo 2 linhas e a referência 1 linha, com reticências.<br>O texto completo fica disponível de três formas: no DOM (leitor de tela e testes), no `title` (passar o mouse) e por inteiro quando o foco do teclado entra na linha.<br>No tablet e no smartphone não há corte, porque há espaço vertical.<br>Antes, no 1920, o nome longo quebrava em 7 linhas e a referência em 3. |
| **Espaçamento das metas; valores extremos** | As metas usam colunas de 64 px (antes 60 px; no 1366, 48 px) com 8 px entre colunas e um respiro a mais entre M3 e T1.<br>"1.000.000" não encosta mais no vizinho. Antes, no 1366 e no tablet, os valores se sobrepunham. |
| **Valores financeiros** | Ficam tabulares e alinhados à direita em todos os tamanhos. No tablet, antes, ficavam à esquerda. A coluna "Valor recebido" foi para 96 px, o que acomoda R$ 99.999,99 sem invadir o espaçamento.<br>No smartphone a economia virou uma lista "rótulo … valor", com o valor à direita. |
| **Cabeçalho fixo** | O cabeçalho das colunas fica preso sob a barra superior durante a rolagem quando a tela tem 1280 px ou mais (abaixo disso, cada valor já tem rótulo). Fundo da tela e filete inferior. Ver o item 1 de §7. |
| **Ações** | Pausar, Retomar, Editar e Excluir passaram a ter **ícone + rótulo visível** em todos os tamanhos. Excluir trocou o "✕" por uma lixeira, e "Remover etapa" do formulário também. O nome acessível não mudou: "Editar <produto>" etc., começando pelo rótulo visível (WCAG 2.5.3). Cada botão chama o mesmo handler de antes.<br>**Onde ficam:** no ≥ 1800, sob o nome e a referência, o que libera ~110 px para a coluna de máquinas; no 1280–1799, à direita da linha; no tablet, no topo à direita; no smartphone, no rodapé do cartão.<br>**Toque:** alvo de ≥ 44 px. |
| **Densidade (muitas máquinas/etapas)** | No 1920, a coluna Máquinas passou de ~150 para ~205 px. O produto de 8 etapas e 20 máquinas ficou bem mais baixo (`antes-x-depois/08-…`).<br>**Custo no 1366:** as metas mais largas tiraram ~110 px da coluna de máquinas. Listas longas de máquinas quebram em 1 linha a mais. É a troca pela legibilidade de 1.000.000 (§7). |
| **Contraste dos pausados** | Já passava no WCAG AA. Mínimo medido: 5,42:1 no claro e 5,91:1 no escuro. O texto agora mistura `--px-red` com `--px-ink-2` (antes `--px-ink-3`), e máquinas e rótulos usam `--px-ink-2`. Novo mínimo: 5,51:1 no claro (o selo "pausado") e 6,26:1 no escuro.<br>Há teste automático: todo texto visível das linhas pausadas fica ≥ 4,5:1 nos dois temas (178 trechos por tema). |
| **Modal da foto** | `ImagemProduto.tsx`/`VisualizadorImagem` **não foram alterados** (arquivo protegido, compartilhado com a Previsão; o acabamento da Fase 5 já estava na base). O comportamento foi verificado:<br>• teclado: Enter abre, o foco vai para "Fechar foto", Esc fecha e o foco volta à miniatura;<br>• clique em qualquer lugar fecha;<br>• toque abre e fecha;<br>• capturas `17` e `51`.<br>Ver o item 3 de §7. |
| **Cadastro × edição** | Mesma placa, mesmos campos e seções. O cabeçalho das metas do formulário agora se alinha aos campos: antes estava 12 px deslocado e alinhado à esquerda; agora acompanha o recuo das etapas e fica à direita, como os números digitados.<br>O cadastro sem etapas mostra uma orientação curta: "Nenhuma etapa ainda. Use “+ Adicionar etapa”…". |
| **Tablet 768** | As 6 metas ficam em **2 grupos de 3** (M1–M3 em cima, T1–T3 embaixo), com rótulo em cada valor. Nada fica oculto. Há um separador pontilhado entre etapas.<br>Esse formato também vale de 1024 a 1279 px. Ali a lista tem a mesma largura útil do tablet e, antes, as metas também colidiam. |
| **Smartphone 390** | Tudo em coluna: etapa (nome e máquinas, depois metas 2×3 rotuladas), economia como lista rótulo/valor e ações com rótulo. Sem rolagem lateral (testado). |
| **Roteiros extensos** | Na 1ª rodada (03/12) ficou só como proposta. **Implementado em 04/12, depois da aprovação do usuário:** ver §8. A proposta original está em `produtos-roteiro-compacto/PROPOSTA-roteiro-compacto.md`. |
| **Barra de lucro/hora** | Não adicionada. |
| **Regra da V15 / `verMargem`** | Intacta. Sem Financeiro, custo, margem e lucro/hora aparecem como "—" com o aviso. Nunca aparece R$ 0,00 nem margem 100% (testado no perfil só Produtos). `ProdutosPage.tsx` não foi tocado, e a linha `PONTO DE ENCAIXE` de `verMargem` continua idêntica para a `sec/v15-ajustes`. |

**Não mudou nada de regra de negócio:**
- **ProdutosPage:** não foi tocado.
- **Hooks, consultas e cálculos:** sem mudança (`calculations.ts` e `format.ts` intactos).
- **Ordem da lista:** a mesma.
- **Fluxos:** cadastro, edição, exclusão (continua sem confirmação), pausa e retomada são os mesmos.
- **Permissões:** as mesmas.
- **Campos e ações:** nenhum foi removido.

## 2. Arquivos protegidos

Foram comparados os **769** arquivos do manifesto (`motores-protegidos.sha256.json` + adendo da Fase 1) com a base `988cc99`: **0 diferentes**.

Os arquivos tocados (`LinhaProduto.tsx`, `ProdutoForm.tsx`, `produtos.css` e `e2e-produtos/*`) não são protegidos. `ProdutosPage.tsx`, `CampoImagemProduto.tsx` e `ImagemProduto.tsx` não foram alterados.

## 3. Testes (resultados reais)

**Ambiente**
- Banco `sittech_e2e_prodref`: cópia de `sittech_e2e_integ_modelo` (que já traz a V15-1) mais `e2e-produtos/dados-sinteticos.sql`, com a trava trocada para `prodref`. O banco foi recriado antes de cada suíte que grava.
- PostgREST na porta 54333, no IP do WSL.
- Gateway na 54323: `gateway.mjs` do fase0, com a correção de CORS.
- Next na 3101.

**Régua.** Antes de qualquer mudança de código, `base-integracao.e2e.ts` gravou, sobre a integração `988cc99`, a lista normalizada de três casos: admin, admin em modo privado e perfil só Produtos. A extração usou o mesmo `extrairDepois` do teste. A régua fica em `e2e-produtos/referencia/`, fora do Git. Nenhuma referência existente foi regravada.

| Verificação | Integração `988cc99` (antes) | Refino (depois) |
|---|---|---|
| `e2e-produtos` (`produtos.e2e.ts`, 10 testes) | 10/10 | **10/10** em `next dev` e **10/10** no build de produção (`next start`) |

O `produtos.e2e.ts` cobre:
- lista do admin idêntica (29 linhas: ordem, nomes, referências, fluxo, metas, valores e tons);
- modo privado idêntico;
- perfil só Produtos idêntico, com "—";
- perfil sem Produtos: acesso negado;
- produto único com rotas;
- validação;
- criar, editar, pausar e retomar, e excluir, conferidos no banco;
- lista de volta idêntica no fim.

**Resultado:** o conteúdo da lista é o mesmo da integração. As diferenças são só visuais.

| Verificação | Resultado |
|---|---|
| `refino.e2e.ts` (9 testes novos) | **9/9 no build de produção**. Em `next dev`: 8/9 (ver abaixo). |
| vitest pertinente (`produtos`, `produto-canonico`, `capacidade`, `components/precision`) | **28 arquivos, 407 testes, todos ok** |
| vitest completo | 2508 ok, **14 falhas, exatamente as 14 preexistentes** da linha de base (arquivo ×4, evals ×2, desvios, funcionarios ×2, validacaoPrevisao ×4, visaoGeral). Total de 2522, igual ao da integração. |
| `tsc --noEmit` | 0 erros |
| `eslint src/features/produtos e2e-produtos` | 0 erros, 0 avisos |
| `next build` (`.next` limpo, variáveis do `.env.development.local`) | ok, 43 páginas, `/produtos` estático |
| Hash dos protegidos | 769 conferidos, 0 alterados |

O `refino.e2e.ts` cobre:
- **teclado:** Tab percorre Pausar → Editar → Excluir com foco visível, rótulo igual ao início do nome acessível, Enter em Editar abre a edição, e a foto abre e fecha (Esc devolve o foco);
- **toque a 390 e 768:** alvos ≥ 44 px, toque em Editar e na foto, sem rolagem lateral;
- **nome e referência longos a 1920 e 1366:** corte em 2 linhas e reticências, texto completo no DOM e no `title`, e por inteiro com o foco; sem corte a 768 e 390;
- **valores extremos a 1920, 1366, 768 e 390:** seis "1.000.000" sem sobreposição e sem corte; valores tabulares à direita;
- **metas 2×3 no tablet;**
- **cabeçalho fixo a 1920 e 1366:** encostado na barra, com valor, lucro/hora e M1…T3 alinhados às colunas com diferença ≤ 1 px;
- **contraste AA dos pausados** no claro e no escuro;
- **V15** no perfil só Produtos;
- **cadastro × edição.**

**Única falha em `next dev`:** a afirmação "o foco vai para Fechar foto" ao abrir a foto pelo teclado. Isso é artefato do `StrictMode` de desenvolvimento: o React monta, desmonta e remonta o visualizador, e a limpeza devolve o foco à miniatura.
- No build de produção, o mesmo teste passa.
- O `ImagemProduto.tsx` é o mesmo da base (hash igual), então a integração tem o mesmo comportamento em dev.
- Não foi corrigido porque o arquivo é protegido e compartilhado (§7).

## 4. Evidências (`C:\dev\Sittech-Fase5b\produtos\`)

Todas as capturas usam os mesmos dados sintéticos, o banco recriado, o perfil admin (exceto `25`, perfil só Produtos) e o mesmo relógio.

- **`antes\`:** 41 capturas da integração `988cc99`.
- **`depois\`:** as mesmas 41 com o refino.
- **`antes-x-depois\`:** 41 montagens lado a lado.

Tamanhos e temas cobertos:
- 1920 e 1366 nos dois temas;
- tablet 768×1024 claro (`19`, `21`, `47`, `52`, `54`) e escuro (`20`, `40`);
- smartphone 390×844 claro (`22`, `23`, `48`, `51`, `53`, `55`) e escuro (`24`, `41`).

Casos específicos:
- página inteira: `05`, `06`, `54`, `55`;
- nomes longos: `42`;
- valores extremos: `43`, `44`;
- cabeçalho durante a rolagem: `45`, `46`;
- muitas etapas: `08`, `47`, `48`;
- pausados: `11`, `49`;
- foco do teclado nas ações: `50`;
- foto ampliada: `17`, `51`;
- cadastro e edição: `13`–`16`, `21`, `24`, `52`, `53`;
- modo privado: `18`;
- perfil só Produtos: `25`.

Outras pastas:
- **`proposta-roteiro-compacto\`:** a proposta e 12 capturas do protótipo local.
- **`_ambiente\`:** scripts do banco e do PostgREST, o executor dos testes, o protótipo, a sonda de contraste e os logs das execuções.

As 5 capturas mais representativas:
1. `antes-x-depois\01-produtos-1920-claro.png`: identificação mais larga, ações rotuladas e metas espaçadas.
2. `antes-x-depois\43-valores-extremos-1366-claro.png`: 1.000.000 sem colisão no 1366.
3. `antes-x-depois\19-tablet-768-claro.png`: metas em 2 grupos de 3 e economia à direita.
4. `depois\45-cabecalho-durante-rolagem-1366-claro.png`: cabeçalho fixo durante a rolagem.
5. `antes-x-depois\22-smartphone-390-claro.png`: formato vertical, com economia "rótulo … valor" e ações com rótulo.

## 5. Mudanças de layout por faixa (CSS)

| Faixa | Layout |
|---|---|
| ≥ 1800 | Uma linha: Produto (264 px, com as ações sob o nome) · roteiro (nº, etapa, máquinas, M1–M3 · T1–T3) · economia (380 px). |
| 1280–1799 | Identidade · economia · ações (236 px, mesma largura no cabeçalho) em cima; roteiro em faixa inteira embaixo (rótulos M1…T3 na 1ª etapa). |
| < 1280 (tablet; antes < 1024) | Identidade e ações em cima; roteiro com metas 2×3 rotuladas; economia rotulada, à direita, numa faixa própria. |
| < 768 | Tudo em coluna; economia como lista; ações no rodapé. |

## 6. Reprodução

1. **Banco:** `wsl.exe -d Ubuntu-24.04 -- bash /mnt/c/dev/Sittech-Fase5b/produtos/_ambiente/banco-prodref.sh`
2. **PostgREST:** `.../_ambiente/pgrst-prodref.sh`. Para parar, passe o argumento `parar`.
3. **Gateway:** `GW_PORTA=54323 PGRST_PORTA=54333 PGRST_HOST=<ip-wsl> node e2e/ambiente/gateway.mjs` (no fase0). Depois, `node e2e-produtos/fotos-sinteticas.mjs`.
4. **Next:** `next dev -p 3101`, ou `next build` + `next start -p 3101` com as variáveis do `.env.development.local`.
5. **Testes:** `_ambiente/pw.ps1 -Projeto login|base|produtos|refino|capturas`. Para as capturas, use `-Imagens <pasta>` e, para montar o antes × depois, `E2E_COMPARAR_ANTES` e `E2E_COMPARAR_SAIDA`.

Todos os processos iniciados (Next, gateway e PostgREST) foram desligados. O banco `sittech_e2e_prodref` ficou no Postgres do WSL, com dados só sintéticos, para repetir a validação. Para apagá-lo: `dropdb -h /tmp -p 55432 -U postgres sittech_e2e_prodref`.

## 7. Riscos e pendências

1. **Defeito global encontrado: sticky não funciona no app.** O `globals.css` põe `overflow-x: hidden` em `html` **e** `body`. Com isso, o `body` vira um contêiner de rolagem que nunca rola, e `position: sticky` deixa de funcionar. Isso afeta também o menu lateral, que já é `sticky` e hoje rola junto com a página em todas as telas.
   - **O que foi feito:** **só na tela Produtos**, o `body` usa `overflow-x: clip; overflow-y: visible` (`body:has(.pxpr-root)` em `produtos.css`). O recorte horizontal é o mesmo, e o cabeçalho fixo funciona.
   - **Efeito colateral visível:** em Produtos, o **menu lateral também fica fixo** ao rolar. Esse é o comportamento previsto pelo CSS dele, mas difere das outras telas.
   - **Recomendação:** corrigir no `globals.css`, em tarefa separada (trocar `hidden` por `clip` no `body`). Fica então igual em todas as telas, e a regra local pode ser removida.
2. **1366 e muitas máquinas:** as metas legíveis (64 px) tiraram ~110 px da coluna de máquinas. Listas longas quebram em 1 linha a mais (capturas `45` e `08`). Desde 04/12 o roteiro recolhível (§8) reduz esse efeito nos produtos com mais de 4 etapas.
3. **Foco do visualizador de foto em `next dev`** (StrictMode): §3. Em produção funciona. Uma correção robusta seria focar "Fechar foto" num efeito em vez de `autoFocus`. Como o arquivo é protegido e compartilhado com a Previsão, fica para decisão.
4. **Linhas de 1 etapa mais altas no ≥ 1800:** as ações rotuladas sob o nome acrescentam ~25 px nesses produtos. Em compensação, os produtos com muitas máquinas ficaram mais baixos.
5. **Edição mostra o valor com ponto** ("0.07"). É o estado do formulário que vem do `editProduto` (`ProdutosPage`, protegido). Não foi alterado.
6. **Excluir continua sem confirmação**, como hoje. Continua recomendada uma decisão separada (Fase 4, §7).

## 8. Roteiros extensos recolhíveis (04/12/2026)

Pedido aprovado pelo usuário a partir da proposta de 03/12 (`produtos-roteiro-compacto/PROPOSTA-roteiro-compacto.md`). Só DEV isolado; sem push, merge ou deploy.

| Item | Valor |
|---|---|
| Branch | `feat/precision-ui-produtos-refino` (worktree `.worktrees/ref-produtos`), sobre `f5a378e` |
| Commits | `57f57c3` (tela: `LinhaProduto.tsx`, `produtos.css` e o teste `roteiroCompacto.test.tsx`) · `80c413a` (e2e: `roteiro.e2e.ts` e o projeto `roteiro` no `playwright.config.ts`) |
| Capturas | `C:\dev\Sittech-Fase7\produtos\` (3) |

### 8.1 Como ficou

- **Regra:** roteiro com **mais de 4 etapas** abre mostrando as **3 primeiras**. Embaixo aparece o botão "Mostrar mais N etapas", que já diz quais são e quantas máquinas usam. Exemplo: "Mostrar mais 5 etapas" seguido de "Rosquear + Parafusar, Etiquetar, Embalar, Solda e Torno CNC · 5 máquinas" (nome acessível: "Mostrar mais 5 etapas: Rosquear + …"). Aberto, o botão vira "Mostrar menos".
- **Nada some de vez:**
  - As etapas recolhidas continuam no HTML, com os mesmos textos, máquinas e metas M1–T3.
  - O resumo para leitor de tela (`fluxo-texto`) continua com o roteiro inteiro.
  - Um clique, toque, Enter ou Espaço mostra tudo na própria lista, sem abrir o formulário de edição.
- **Ctrl+F:** onde o navegador suporta `hidden="until-found"` (Chrome, Edge e Firefox recentes), a busca do navegador acha a etapa recolhida e abre o roteiro (evento `beforematch`). Nos demais navegadores, a etapa fica oculta normalmente e o botão é o caminho. Isso resolve o principal risco citado na proposta.
- **Acessibilidade:** é um `<button>` nativo, com `aria-expanded` e `aria-controls` apontando para a lista. O foco fica no botão depois de abrir ou fechar e o contorno de foco é o do design system. Com ponteiro de toque (`pointer: coarse`), o alvo tem no mínimo 44 × 44 px. Com mouse, tem 32 px de altura, no mesmo padrão dos botões de ação da linha.
- **Produto único:** cada rota compacta de forma independente. As etapas "comuns às rotas" contam como etapas normais.
- **Memória:** a escolha não fica salva. Ao recarregar, o roteiro volta fechado.
- **Visual:** texto em `ink`/`ink-2` com chevron de 18 px alinhado à coluna dos números das etapas. Sem verde: não é ação principal.
- **Ganho medido** (produto de 8 etapas, teste `roteiro.e2e.ts`): no 1920 a linha passa de 356 px (aberta) para 216 px (fechada); no 1366, de 412 px para 272 px.

### 8.2 O que não mudou

- Ordem dos produtos e textos.
- Metas M1–T3.
- Nomes e referências completos: no DOM, no `title` e por inteiro quando a linha recebe foco.
- Economia do produto.
- V15/`verMargem`: `ProdutosPage.tsx` não foi tocado.
- Hooks, cálculos e handlers.

### 8.3 Testes (resultados reais, 04/12)

**Ambiente:**
- Banco `sittech_e2e_prodref`, recriado antes das suítes.
- PostgREST 54334.
- Gateway 54324 (`gateway.mjs` do fase0).
- Next 3102: primeiro `next dev`, depois `next build` + `next start`.

| Verificação | Resultado |
|---|---|
| `e2e-produtos`: `produtos.e2e.ts` (mesmo conteúdo da régua da integração, perfis, privado, gravação) | **10/10** (build de produção) |
| `refino.e2e.ts` | **9/9** (build de produção). Em `next dev`, 8/9: a mesma falha já conhecida do foco da foto no StrictMode (§3) |
| `roteiro.e2e.ts` (novo, 6 testes) | **6/6** em `next dev` e no build de produção |
| ↳ conteúdo | Lista idêntica à régua da integração (admin, privado e só Produtos) com os roteiros **fechados e abertos**. Abertos: as 8 etapas e as 48 metas visíveis, sem abrir o formulário |
| ↳ estado fechado | 3 etapas visíveis. O botão diz quais etapas e quantas máquinas. `aria-controls` = id da lista. `hidden="until-found"` nas 5 recolhidas. Só o produto com mais de 4 etapas ganha botão |
| ↳ mouse | 1920 claro e 1366 escuro: abre, fecha e não cria rolagem lateral |
| ↳ teclado | Tab chega ao botão com contorno de foco visível. Enter abre e Espaço fecha, com o foco no botão |
| ↳ toque | 390 e 768: alvo ≥ 44 × 44 px; tocar abre e fecha; sem rolagem lateral |
| ↳ Ctrl+F | O `beforematch` numa etapa recolhida abre o roteiro |
| vitest `roteiroCompacto.test.tsx` (novo) | **8/8**. Cobre até 4 etapas sem botão, o texto do botão, nada sair do DOM, mouse, botão nativo e foco, `beforematch`, rotas independentes e o resumo singular/plural |
| vitest pertinente (`produtos`, `produto-canonico`, `capacidade` com `paginaRotasAlternativas.test.tsx`, `components/precision`) | **29 arquivos, 415/415** |
| `tsc --noEmit` | 0 erros |
| `eslint src/features/produtos e2e-produtos` | 0 erros, 0 avisos |
| `next build` | ok, 43 páginas, `/produtos` estático |
| Hashes protegidos (769 = manifesto + adendo, `f5a378e` × trabalho) | **769 iguais, 0 diferentes** |

Nenhuma referência foi regravada. O extrator `extrairDepois` lê `textContent` e por isso enxerga as etapas recolhidas. Por isso o teste de conteúdo também confere o que fica **visível** depois de abrir.

### 8.4 Capturas (`C:\dev\Sittech-Fase7\produtos\`)

1. `01-roteiro-fechado-1920-claro.png`: as 3 primeiras etapas e o botão "Mostrar mais 5 etapas".
2. `02-roteiro-aberto-teclado-1920-claro.png`: roteiro aberto pelo teclado; foco visível em "Mostrar menos".
3. `03-roteiro-fechado-smartphone-390-claro.png`: smartphone 390.

**Scripts e ambiente:** `C:\dev\Sittech-Fase7\_ambiente\`. São `banco-prodref.sh`, `pgrst.sh <banco> [parar]`, `pw-produtos.ps1` e `capturas-produtos.cjs`. Todos os processos (Next 3102, gateway 54324 e PostgREST 54334) foram desligados. O `.env.development.local` do worktree voltou às portas de antes (3101/54323).

### 8.5 Riscos

1. **Ctrl+F no Safari:** ali `hidden="until-found"` ainda não é suportado. A busca não acha a etapa recolhida, e o botão continua sendo o caminho.
2. **Um clique a mais** para quem confere o roteiro inteiro (risco já aceito na proposta). O botão diz quais etapas estão recolhidas, e o leitor de tela recebe o fluxo completo.
3. **Alvo de 32 px com mouse:** o alvo de 44 px vale para ponteiro de toque (`pointer: coarse`), mesmo critério das ações da linha. Um notebook com tela de toque e mouse como ponteiro principal recebe 32 px.
4. **Dados de teste:** só 1 produto da base sintética tem mais de 4 etapas, e nenhuma rota tem. A compactação por rota foi provada no vitest, não no e2e.
