# Fase 8 — Frente D: Máquinas, Usuários e Relatórios (Precision UI)

Data: 04/12/2026 · Branch: `feat/fase8-d-cadastros-relatorios` (a partir de `release/precision-ui-rc1` 5e6656e) · Worktree `.worktrees/f8-d`
Escopo: SÓ DEV/local. Nada de push, PR, merge, deploy, flag ou PROD.

## Commits

| Commit | Conteúdo |
|---|---|
| `22de1fd` | `fix(rc1)`: remove os imports duplicados de `PrecisionRoot`/`archivo` no `SittechApp.tsx` (cherry-pick de `ecf855c`, a mesma remoção de 2 linhas feita em `release/precision-ui-rc1` no `601ad04`). Sem ele o webpack recusa o módulo e as abas do monólito respondem 500. |
| `b5c354c` | harness `e2e-fase8-d/` (fora do `tsconfig`) |
| `af52c42` | Máquinas (`MaquinasPage.tsx` + `cadastros.css`) |
| `e05eac3` | Usuários (`SittechApp.tsx`, só o bloco de permissões da aba `usuarios`; CSS em `cadastros.css` no commit anterior) |
| `f34cfe8` | Relatórios (`operacao.css`) |
| (último) | este documento + ajuste final do harness de capturas |

## O que mudou (só apresentação)

**Máquinas** (`/maquinas`)
- Linha em colunas: **Máquina · Operação · Produtos · Ações** (grade por *container query*, a partir de 720 px de largura útil), com
  cabeçalho visual de colunas (`aria-hidden`, marcado `data-pxf7-extra`). Antes a operação ficava embaixo do nome e as ações a
  ~1.300 px de distância, com o meio da linha vazio.
- O nome passou a ficar num `<span class="pxcad-maq-nome">` (o selo "pausada" continua junto do nome); a ordem e o texto do DOM são os mesmos.
- Abaixo de 720 px (tablet retrato/paisagem com menu, celular) a linha continua empilhada como antes.
- Expansão "produtos que usam" igual; agora também por **teclado**: a linha recebe foco (`tabIndex=0`, `aria-expanded`) e abre/fecha
  com Enter/Espaço chamando a mesma `setMaquinaExpandidaId` do clique (eventos vindos dos botões da linha são ignorados).
- Nenhum campo novo, nenhuma especificação técnica nova. Cadastro, nova operação, edição, pausa, retomada e exclusão intactos.

**Usuários** (`/?aba=usuarios`)
- Os 4 grupos (`GRUPOS_PERMISSOES`: Produção, Cadastros, Gestão, Administração) e as 20 permissões, na mesma ordem, com os mesmos
  textos, `checked` e `onChange` (`togglePermissaoForm`).
- O grupo com mais de 4 itens (Produção, 13) ocupa a largura toda e distribui os itens em 3 colunas lidas de cima para baixo
  (2 colunas abaixo de 900 px, 1 abaixo de 560 px); os grupos curtos ficam lado a lado embaixo, em placas de mesma altura.
- Cada permissão é uma caixa com alvo de 40 px (48 px em toque) e marcação visível também pelo fundo (não só pela caixinha).
  Rótulos "Área — Permissão" aparecem em duas linhas: área pequena em cima ("Escala de Produção"), permissão embaixo
  ("Fechar período SEM contagem…"). O travessão continua no texto (escondido só visualmente), então o rótulo lido por leitor de
  tela e o `textContent` são idênticos aos de antes.
- Cada grupo virou `role="group"` com `aria-label` = título do grupo.
- **Não** foi criada dependência entre permissões, nada é marcado automaticamente, o preset "Supervisão de Produção"
  (`PRESET_SUPERVISAO_PRODUCAO` em `src/lib/permissoes.ts`, arquivo não tocado) e as regras de acesso/gravação são os mesmos.

**Relatórios** (`/relatorios`)
- Tabela cabe na largura a partir de 1000 px úteis (1366 e 1920): nenhuma coluna fica escondida atrás da coluna fixa de Ações;
  cabeçalhos podem quebrar em 2 linhas em vez de serem cobertos; padding das células 8/6 px; células alinhadas ao centro vertical.
- Ações compactas no desktop (30 px; 2 linhas na coluna em 1366, 1 linha em ≥ 1500 px úteis), **56 px em toque** (ações, paginação e filtros).
- Abaixo de 1000 px úteis (tablet 768/1024, celular) passam a ser usados os **cartões que já existiam** (antes só abaixo de 760 px de janela),
  em grade de 1–2 colunas. Mesma marcação: `ListaArquivo.tsx` e `estilos.ts` sem mudança.
- Campo de busca mais largo (o exemplo "ESC-EXEC-2026-44 ou 26/10/2026" não é mais cortado).
- Códigos, versões, status, cobertura, geração, verificação e download: mesmos dados e mesmas chamadas (ver gravações).
  Geração de PDF, versionamento e conteúdo dos documentos: código intocado (`src/features/escala`, `src/app/api`, `src/app/relatorios` sem diff).

Consistência (Frente A): as três telas usam o mesmo `PrecisionRoot`, tokens `--px-*`, botões primário (verde, texto grafite) /
secundário (contorno) / destrutivo (vermelho só no hover do ✕), campos, foco de 2 px `--px-focus`, estados vazio/erro/"Acesso restrito"
e `AcessoNegado` já existentes; textos em pt-BR inalterados. Nenhum componente novo de design system.

## Arquivos protegidos tocados (MISTOS; só JSX)

| Arquivo | Mudança |
|---|---|
| `src/features/maquinas/MaquinasPage.tsx` | fragmento + cabeçalho de colunas; `<span>` no nome; `tabIndex`/`aria-expanded`/`onKeyDown` na linha |
| `src/features/legacy/SittechApp.tsx` | 2 imports duplicados removidos (correção da rc1); bloco de permissões da aba `usuarios` (wrappers, `role="group"`, rótulo em spans) |

Hashes dos 769 protegidos (manifesto 755 + adendo 14) contra a base 5e6656e: **767 iguais**, só os 2 acima diferem.
`git diff 5e6656e..HEAD -- src` tem 4 arquivos: os 2 acima, `cadastros.css` e `operacao.css`.

## Validação (números reais)

Ambiente isolado: Postgres WSL `sittech_e2e_f8d` (cópia de `sittech_e2e_integ_modelo`, sem semente), PostgREST 54334, gateway 54324,
Next dev 3102 (`--webpack`, porque o Turbopack recusa o `node_modules` em junção). Relógio do navegador fixo em 01/12/2026 10:30 (SP).
ANTES = base 5e6656e + `22de1fd` (só a correção de import); DEPOIS = HEAD.

- **Conteúdo antes × depois** (4 perfis: admin, operador A, operador B, sem permissão — os três últimos não têm permissão de usuários;
  "sem permissão" e operadores veem "Acesso restrito"/`AcessoNegado` como antes): 3 telas × 4 perfis + 20 estados do admin
  (expansões, formulários de máquina, novo usuário/preset/admin, edição de 5 usuários, reset de senha, versões, filtros e busca vazia):
  **32/32 idênticos**.
- **Gravações** (chamadas com corpo/status = payload, diff do banco inteiro e tela): 17 fluxos, 18 retratos.
  **17/18 idênticos** na 1ª comparação; o único diferente (04 pausar/retomar) tinha as **mesmas 4 chamadas e o mesmo diff do banco**,
  só a ordem de *término* do `POST /api/escala/processar` (disparado pela pausa) em relação ao `PATCH` de retomada mudou. Causa: no ANTES
  a rota foi compilada pelo dev server na 1ª chamada. Regravado o ANTES **com o código da base** (rótulo `antes2`, mesma rota já compilada):
  **4/4 idênticos** (fluxos 01–04). O ANTES original não foi apagado nem sobrescrito.
  - Máquinas: criar, criar com nova operação, editar, pausar e retomar, pausar e editar a pausada, excluir sem uso, excluir em uso (recusado).
  - Usuários — **payload das permissões idêntico para os mesmos cliques**: editar nome + 1 permissão; 13 cliques em todos os grupos
    (marca/desmarca, inclusive repetidos) → mesmo `DELETE` + `POST usuario_permissoes` com as mesmas 11 linhas na mesma ordem;
    2 cliques + preset + 3 cliques → 4 linhas (o preset continua substituindo a seleção: 3 marcadas após o preset, igual antes);
    desmarcar tudo → só `DELETE`; rebaixar admin com 3 permissões; desativar/ativar; criar usuário (corpo de `POST /api/admin/usuarios`
    com `permissoes` idêntico; 400 da API local nos dois); redefinir senha; proteção do último admin.
  - Relatórios: baixar PDF da linha e de uma versão (mesmos nomes de arquivo, começam com `%PDF-`), links Verificar iguais, gerar nova versão.
- **Medidas** (mesmo banco-semente, mesmo relógio; admin):

| Medida | ANTES | DEPOIS |
|---|---|---|
| Máquinas — altura da linha (1920/1366) | 64 px, 2 linhas de texto | **48 px**, 1 linha em colunas alinhadas (operação e produtos no mesmo x em todas as linhas) |
| Máquinas — tablet 768/1024, celular 390 | 64 / 116 px | 64 / 110 px (empilhada, como antes) |
| Permissões — desequilíbrio das colunas (mais alta ÷ mais baixa), 1920 / 1366 | 7,1 / 7,32 | **2,39 / 1,96** |
| Permissões — ocupação do bloco (área das caixas ÷ área), 1920 / 1366 | 0,21 / 0,31 | **0,59 / 0,60** |
| Permissões — altura do bloco 1920 / 1366 | 582 / 600 px | 486 / 503 px |
| Permissões — menor alvo (desktop / toque) | 30 / 30 px | 40 / 48 px |
| Permissões — altura do bloco tablet 768 / celular 390 | 588 / 875 px | 844 / 1443 px (alvos de 48 px em toque) |
| Relatórios — altura média da linha 1920 / 1366 | 149 / 149 px (máx. 183) | **54 / 88 px** (máx. 54 / 115) |
| Relatórios — cabeçalhos sob a coluna fixa de Ações (1366 / tablet) | 2 ("Conformidade", "Alterações posteriores") / 3 | **0 / 0** (sem rolagem horizontal em 1366) |
| Relatórios — alvos de ação/paginação/filtro < 56 px em toque (768 e 1024) | 22 de 22 (menor 44) | **0 de 22** (menor 56) |
| Relatórios — formato no tablet | tabela com rolagem horizontal | cartões (já existentes) |
| Contraste (axe-core `color-contrast`, claro e escuro, 5 resoluções) | 0 violações | **0 violações** (95/116/88 nós verificados em 1920) |
| Erros no console (10 combinações resolução × tema) | 0 | **0** |

- **Teclado** (1366): Máquinas — ANTES a linha não recebia foco; DEPOIS recebe foco com contorno, Enter expande e Espaço recolhe.
  Usuários — Tab percorre as 20 caixas na mesma ordem do DOM de antes, Espaço marca, foco visível (antes e depois).
  Relatórios — Baixar PDF, Verificar, Gerar nova versão alcançáveis por Tab (antes e depois).
- **vitest** (suíte completa): 2.559 passaram, 15 falharam = as **14 preexistentes** (`qualidade/divergencia-testes-unitarios.md`:
  Produção Real, 4 de `relatorios/__tests__/arquivo.test.ts`, 2 evals do Intelligence) + 1 *timeout* de 5 s em
  `src/lib/escala/__tests__/reprodutibilidade.test.ts` (rodando junto com o Playwright); reexecutado sozinho: **21/21**.
- **Golden** (cópia temporária de `src/__golden__` do fase0, `CI=true`): **6 arquivos, 74/74**, `.snap` com SHA-256 idênticos; cópia removida.
- **tsc --noEmit**: 0 erros. **eslint** dos 2 `.tsx` tocados: 0 erros, 3 avisos — os mesmos 3 da base.
- **next build** (`--webpack`, `.next` limpo, variáveis do ambiente local de teste só no processo): sucesso; `/maquinas` e `/relatorios` geradas.
  O build com Turbopack não foi executado neste worktree (junção de `node_modules` recusada pelo Turbopack).

## Capturas (8 pares antes/depois)

`C:\dev\Sittech-Fase8\D-maquinas-usuarios-relatorios\` — `NN-nome-antes.png` / `NN-nome-depois.png`, banco-semente recriado antes de cada série:
01 Máquinas 1920 claro (linha expandida) · 02 Máquinas tablet 768 escuro · 03 Usuários/permissões 1920 claro · 04 Usuários/permissões 1366 escuro ·
05 Relatórios 1366 claro · 06 Relatórios 1920 escuro com versões · 07 Relatórios tablet 768 claro · 08 Usuários/permissões 390 claro.

## Harness (ajustes e justificativas)

- `e2e-fase8-d/` = cópia do harness da Fase 7 (cadastros + comparador do e2e-fase7 com as normalizações de relatório gerado na hora),
  com portas/banco desta frente e travas de nome de banco `_f8d`.
- Ajustes feitos **antes** de gravar as referências usadas: seletor da versão no fluxo 17 restrito à tabela (o 1º ANTES clicava no cartão
  oculto); `pronto` de Relatórios no celular; medidas de permissões calculadas pelo conteúdo e não pela caixa esticada pela grade.
- `medidas` e `capturas` recriam o banco-semente no início (ANTES e DEPOIS medem/fotografam os mesmos dados). Nas capturas de permissões
  o ponteiro é afastado antes da foto (sem realce de hover).
- Nenhuma referência regravada para "passar": o único re-registro (`antes2`, fluxos 01–04) foi feito com o código da base e guardado à parte.

## Pendências e riscos

- **Merge**: `SittechApp.tsx` também é editado pela Frente E (Fase 8). Aqui só mudam os 2 imports (mesma remoção do `601ad04` da rc1)
  e as linhas do bloco de permissões da aba `usuarios`.
- A branch não incorpora os commits novos da rc1 (Frentes A/B da Fase 8, `2974913`); a correção de import é idêntica à do `601ad04`.
- Criar usuário e redefinir senha continuam dependendo do Auth real (a API local responde 400 igual antes e depois).
- Validação em tablet real (toque de 56 px nos Relatórios) não feita.
- `font-variant-emoji: text` nos botões de ícone de Máquinas/Usuários: o lápis pode aparecer colorido em alguns navegadores (já registrado na Fase 7).

## GO/NO-GO

**GO** para revisão (DEV). Publicação depende de autorização do usuário.
