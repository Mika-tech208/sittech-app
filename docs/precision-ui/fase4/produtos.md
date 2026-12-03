# Fase 4 — Produtos no Sittech Precision UI

Data: 03/12/2026 · Worktree `C:\dev\sittech-app\.worktrees\feat-produtos` · branch `feat/precision-ui-produtos` (base `f860a5b`) · **só DEV local, nada publicado, sem push.**

## 1. Resultado

A tela `/produtos` passou a ler como **engenharia de produto + processo + rentabilidade**, não como cadastro:

- **Lista densa e comparável** (referência V5 `03/08/13/18/30-produtos`): cada produto é uma placa baixa com identidade (foto, nome, referência ou "sem referência", selo `pausado`), **roteiro numerado** (nº · etapa · máquinas · M1 M2 M3 T1 T2 T3) e **economia** (Valor recebido · Custo de produção · Margem · **Lucro/hora ↓**), com as colunas de metas e de economia **alinhadas em toda a lista** (mesmo grid em todas as linhas e no cabeçalho).
- **Produto único com rotas** (convencional/automática): selo "Produto único · N rotas", valor recebido uma vez, uma faixa por rota ("Rota 1 / Convencional") com o próprio roteiro, metas e custo/margem/lucro-hora da rota; etapas comuns marcadas "comum às rotas" (círculo contornado); a rota de maior lucro/hora recebe o selo "maior lucro/hora" (usa `melhorLucroHora`, a MESMA função da ordenação); nota "O sistema escolhe quanto produzir em cada rota; … comuns às rotas." idêntica.
- **Melhores resultados à vista sem métrica nova**: ordenação existente (lucro/hora, pausados no fim) explicitada no cabeçalho "Lucro/hora ↓", coluna de lucro/hora em destaque tipográfico, e os tons de `corPorMargemPct`/`corPorLucroHora` (`src/lib/format.ts`) mapeados para o design system (`--danger→--px-red`, `--warning→--px-amber`, `--accent→--px-green-ink`) + glifo ▼ (negativo) / ◆ (atenção) para não depender só de cor. Nenhum limiar novo: o glifo vem da cor já devolvida (`tomDaCor`).
- **Pausados**: grupo "Pausados (n)" no fim (a ordem já era essa), placa em vermelho acinzentado, sem tom de destaque (como antes), botão Retomar.
- **Formulário (cadastro/edição)** em placa com filete verde: Nome/Referência/Valor/Prioridade em 4 colunas, Foto, e **Fluxo de produção** com etapas numeradas, operação (select do DS, "+ Criar nova etapa/operação…"), metas M1…T3 em colunas alinhadas e máquinas como caixas de seleção.
- Responsivo: ≥ 1800 px tudo numa linha; 1024–1799 roteiro em faixa inteira abaixo da identidade/economia (rótulos M1…T3 na 1ª etapa); tablet com economia rotulada; smartphone com etapa em 2 linhas e metas 3×2.

## 2. O que mudou (só apresentação)

| Arquivo | Mudança |
|---|---|
| `src/features/produtos/ProdutosPage.tsx` (**protegido**) | Conteúdo dentro de `PrecisionRoot` (tema do `useTema`, Archivo) + `PageHeader`; erros viram `Alert` (mesmos textos); lista renderiza `LinhaProduto`. **Hooks, ordem de carregamento, guardas, `submitProduto`, `editProduto`, pausar/excluir, `calcularMargemProduto`, `margemPorRota`, `ordenarProdutosPorLucroHora`, regras de cor (só produto ativo e com roteiro) e "—" sem roteiro: inalterados** (mesmo código). Removido só o estilo inline do pausado (`ESTILO_PAUSADO` → CSS) e a variável não usada `margemRS`. |
| `src/features/produtos/components/CampoImagemProduto.tsx` (**protegido**) | Só marcação/classes e botões do DS. `validarArquivoImagem`, prévia `blob:` (cria/revoga), tipos aceitos, test ids e textos iguais. |
| `src/features/produtos/components/ProdutoForm.tsx` | Campos do DS (`Input`, `Select`, `Checkbox`, `IconButton`, `Button`); cada controle chama exatamente o mesmo callback; textos/placeholders iguais (+ título "Novo produto"/"Editar produto"). |
| novo `components/LinhaProduto.tsx` | Apresentação pura da linha (recebe valores prontos). |
| novo `apresentacao.ts` | `etapasDoFluxo` / `textoFluxoProduto` (mesmas expressões do texto antigo), `etapasComunsIds` / `notaRotas` (mesma regra de `RotasDoProduto`, que **não** foi alterado), `tomDaCor`, `formatarMeta` (separador de milhar sem arredondar). |
| novo `produtos.css` | Tudo sob `[data-ui="precision"]` + prefixo `pxpr-`. |

**Extrações e equivalência** (`__tests__/apresentacao.test.tsx`): o texto antigo do fluxo é reproduzido por uma cópia literal da expressão anterior e comparado com `textoFluxoProduto(etapasDoFluxo(...))` (inclui metas decimais, ausentes, máquina inexistente, operação com parênteses); a nota e cada linha de rota são comparadas com o `RotasDoProduto` renderizado; `tomDaCor(corPor…(v))` coberto nos dois lados do limiar. O texto antigo continua disponível como resumo acessível (`px-sr-only`).

**Não alterados**: `RotasDoProduto`, `ValoresPorRota` (só reutilizo `valorDaRota`/`melhorLucroHora`), `ImagemProduto` (compartilhado com a Previsão; tema via variáveis locais), hooks, `calculations.ts`, `format.ts`, banco, permissões, shell/navegação, Visão geral.

## 3. Arquivos protegidos (hash)

Comparação com `motores-protegidos.sha256.json` + `motores-protegidos-adendo-fase1.json`: só **2** arquivos mudaram nesta fase (os demais que divergem do manifesto já divergiam na base `f860a5b`, por fases anteriores).

| Arquivo | SHA-256 base (`f860a5b`) | SHA-256 depois | Motivo |
|---|---|---|---|
| `src/features/produtos/ProdutosPage.tsx` | `59d119e2…5282f64` | `86b31e93…f5e80c7` | casca Precision UI e lista via `LinhaProduto`; lógica intacta (ver §2) |
| `src/features/produtos/components/CampoImagemProduto.tsx` | `de438bdb…2aded71` | `f5686f5e…f1de6` | marcação/botões do DS; lógica intacta |

## 4. Validação

| Verificação | Resultado |
|---|---|
| vitest `produtos`, `produto-canonico`, `capacidade`, `components/precision` | **27 arquivos / 388 testes ok** (inclui o novo teste de equivalência, `RotasDoProduto`, `ValoresPorRota`, `margemRotas`, `imagem`) |
| vitest completo | 2465 ok, **14 falhas = as 14 preexistentes** da linha de base (`falhas-preexistentes.md`: desvios, funcionarios, validacaoPrevisao, visaoGeral, arquivo ×4, evals ×2) — nenhuma em Produtos. O golden (`src/__golden__`) não existe neste worktree. |
| `tsc --noEmit` | 0 erros |
| `eslint src/features/produtos e2e-produtos` | 0 erros / 0 avisos |
| `next build` (env local) | ok, `/produtos` estático |
| Playwright `e2e-produtos` (`produtos`, 10 testes) | **10/10**: lista do admin **idêntica ao ANTES** (29 linhas: ordem, nome, referência, pausado, foto, fluxo/rotas, valor, custo, margem, lucro/hora e tom); modo privado idêntico e sem R$ visível; perfil só Produtos (sem Financeiro) idêntico; perfil sem Produtos → "Você não tem permissão…"; rotas (2, etapas comuns, melhor rota); validação (sem nome/valor nada grava; foto .txt → "Use uma foto JPG, PNG ou WebP."); **criar** (prioridade, 2 etapas, operação nova, metas, máquina, foto — conferido no banco); **editar** (nome, valor, remover etapa, meta, tirar foto — banco); **pausar/retomar** (grupo Pausados, `ativo` no banco); **excluir** (sem confirmação; produto em previsão mostra a mesma mensagem e fica); lista volta idêntica ao final. Zero requisição externa. |

ANTES capturado no próprio worktree **antes de qualquer mudança de código** (`antes.e2e.ts`, commit `6bdd246`), JSON em `e2e-produtos/referencia/` (fora do Git: valores de negócio).

## 5. Ambiente isolado e dados sintéticos

- Banco `sittech_e2e_produtos` (cópia de `sittech_e2e`), PostgREST próprio na 54333, gateway na 54323, Next na 3101. Nada tocado em `sittech_e2e`, 54331, 54321, 3100/3102/3103.
- **Desvio necessário**: o encaminhamento localhost do Windows → WSL não pegou a porta nova 54333 (a 54331 funciona). Subi o PostgREST escutando no IP do WSL e usei uma **cópia** do `gateway.mjs` no scratchpad com uma única mudança (`PGRST_HOST` por variável de ambiente). O arquivo original não foi alterado.
- `e2e-produtos/dados-sinteticos.sql` (trava pelo nome do banco): produto simples, muitas etapas/máquinas (8 etapas, 20 máquinas, etapas sem máquina), nome e referência longos, sem fluxo (lucro/hora "—"), margem negativa (−47303%), margem zero (valor 0), margem baixa (lucro/hora em atenção), valores extremos (R$ 99.999,99, metas 1.000.000 e 1), pausado com fluxo, e o perfil `produtos@e2e.invalid` (só permissão `produtos`). Produto único com 2 rotas e etapas compartilhadas já vinha da cópia. `fotos-sinteticas.mjs` grava PNGs gerados no armazenamento em memória do gateway.
- Ao final: processos derrubados e `sittech_e2e_produtos` apagado.

## 6. Capturas (`fase4/imagens/`)

`01–06` lista 1920/1366 claro/escuro e página inteira · `07` produto simples · `08` muitas etapas · `09/10` produto único com rotas · `11` pausados · `12` margens negativa/zero/baixa e sem fluxo · `13` cadastro · `14/15` edição · `16` nova operação + foto · `17` foto ampliada · `18` modo privado · `19–21` tablet 768×1024 · `22–24` smartphone 390×844 · `25` perfil só Produtos · `30–34` **antes × depois** lado a lado · `antes-01…08` tela antiga.

## 7. Pendências e decisões para o usuário

1. **Excluir continua sem confirmação** (comportamento atual preservado; a V5 também mantém). Recomendo, em decisão separada, um `Dialog` de confirmação — muda o fluxo, por isso não foi feito.
2. A tela não tinha modais além da foto ampliada; pausa/reativação seguem imediatas. O visualizador de foto (`ImagemProduto`) não foi redesenhado por ser compartilhado com a Previsão (só herda os tons).
3. A barra relativa de lucro/hora da V5 **não** foi implementada (seria um indicador novo: razão com o maior da lista).
4. Validação de nome/valor segue silenciosa (como hoje); mensagem de campo obrigatório seria mudança de comportamento.
5. Commits locais (6), sem push: `6bdd246`, `32a44ef`, `03fb345`, `1e8c11c`, `038c0b4`, `89987a6`.
