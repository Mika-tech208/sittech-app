# Fase 7 — Frente C: Custos mensais, Custo por hora, Faturamento mensal, Análise de faturamento (Precision UI)

Data: 04/12/2026 · Branch: `feat/precision-ui-fase7-financeiro`
Commit: `27e664c` — feat(precision-ui): telas financeiras no Precision UI (Fase 7, Frente C) (depois de `22cb756`, Frente A)
Escopo: SÓ DEV/local. Nada de push, PR, merge, deploy, flag ou PROD. **Nenhuma mudança de cálculo.**

## O que mudou por tela (só apresentação)

Comum às 3 abas do monólito: `PrecisionRoot` + `PageHeader` próprio (título, navegação ‹ mês › com rótulos acessíveis
"Mês anterior"/"Próximo mês" e o total do mês à direita); o cabeçalho antigo deixa de ser desenhado nessas abas.

- **Custos mensais** (`/?aba=custos`): placas "Custos fixos" e "Custos pontuais de {mês}" com o botão "+ Novo …" no cabeçalho
  da seção; formulários com `Input`/`Select` do design system (mesmos rótulos, placeholders, opções, "+ Criar nova categoria…",
  Enter para gravar, "Salvando…", trava de duplo envio); ações por linha como `IconButton` com os **mesmos nomes**
  ("Pausar (não conta mais nos totais)"/"Retomar", "Editar", "Excluir" — sem confirmação, D7) — os glifos ⏸ ▶ ✎ ✕ viraram
  ícones lucide (C5: só o desenho do ícone muda). Linha pausada: badge "pausado" + texto riscado. "Por categoria" com barra grafite
  (mesma proporção `val / maxCategoria`).
- **Faturamento mensal** (`/?aba=faturamento`): lançamentos (DatePicker, valor, descrição; mesma idempotência e trava), "Custos do
  mês" (cada tecla grava, D5 preservado; "↺ Preencher com dados atuais do sistema"), "Resultado de {mês}" com o lucro em destaque e a
  cor por margem (mesma `corPorMargemPct`). **Histórico mensal** vira tabela de largura total abaixo das colunas (a 1366 px a coluna
  lateral cortava Lucro e %); a linha continua clicável (mesmo `setCurrentMonth`) e o mês é um botão (teclado); mês aberto marcado.
- **Análise de faturamento** (`/?aba=bi`): filtro segmentado (mesmos 3 modos, `aria-pressed`), MonthPicker(s), faixa com os 4
  cartões, gráficos em placas (4 largos + 2 lado a lado, como antes). **As funções de desenho, séries, cores (THEMES) e a alternância
  Barra/Linha/Área são as mesmas**; só a moldura muda. Sem exportação (C37).
- **Custo por hora** (`/custo-hora`, `CustoHoraPage.tsx`): placas "Períodos de trabalho" (mesmos `type=time`, grava a cada mudança),
  "Dias úteis no mês" (grava a cada tecla, D19), linhas de horas, "Indicadores principais" e "Custo por operação" (resumo do grupo +
  funcionários, inclusive "(inativo)"). Erros de gravação com o mesmo texto.

## Sem Financeiro nas 3 abas do monólito (V15) — decisão para revisão

As 3 abas **não têm bloqueio próprio** (D8/PV1 — decisão pendente do usuário; **nenhum bloqueio novo foi adicionado**). Quem abre pela
URL sem a permissão Financeiro agora vê o `AvisoPrecoOculto` e **"—" no lugar de valores em R$ e %** (nunca "R$ 0,00"); as barras
por categoria e a pizza do BI não são desenhadas; o tom por margem some junto. Formulários e ações continuam como antes (a RLS segue
recusando o que já recusava).

**Ponto a revisar**: o perfil só `custo_hora` lê `fixed_costs` pela RLS e, antes, via os valores dos custos fixos nessa aba (que não
aparece no menu dele). Agora vê "—". A tela Custo por hora dele não mudou (valores completos, como antes). Se o usuário preferir
manter os valores na aba Custos para `custo_hora`, é uma troca de condição só de apresentação.

## Arquivos protegidos tocados

| Arquivo | Mudança | Prova |
|---|---|---|
| `src/features/legacy/SittechApp.tsx` (MISTO leve) | JSX das abas custos/faturamento/bi e dos ramos delas no cabeçalho antigo + imports | AST sem JSX/imports/comentários **igual** à da Frente A (e a 988cc99, exceto o inicializador de `verPainelFinanceiro` documentado na Frente A) |
| `src/features/custo-hora/CustoHoraPage.tsx` (MISTO forte) | JSX do conteúdo + imports | AST sem JSX/imports/comentários **igual** a 988cc99 |

Hashes dos 769 arquivos protegidos contra 988cc99: **767 iguais, 2 diferentes** (os dois acima).

## Validação (resultados reais)

Mesmo ambiente isolado da Frente A (3100/54321/54331, banco `sittech_e2e_fase7fin` recriado antes de cada rodada).

- **Conteúdo antes × depois — 26/26** (rodada final, suíte inteira): Custos, Faturamento e BI **exatos** para admin e financeiro
  (inclui modo privado, mês anterior, formulários abertos, clique na 3ª linha do histórico, modos do BI e troca de tipo de gráfico);
  Custo por hora **exato** para admin, financeiro, custo_hora, sem Financeiro e operador (+ modo privado).
  Sem Financeiro (previsao, custo_hora, operador) nas 3 abas: mesma estrutura, textos, listas, ordem e ações, com valores
  normalizados; exige o aviso visível e nenhum "R$ 0,00" na tela.
- **Diferença aprovada EIXO** (BI): o recharts escolhe quais rótulos de mês do eixo X cabem conforme a largura do gráfico (a placa
  tem margem interna). Verificado: rótulos do eixo Y idênticos; cada rótulo de mês é um mês real do histórico, em ordem
  cronológica; o último mês é igual ao de antes. Os dados vêm do mesmo `dadosBI` e das mesmas funções (AST igual).
- **Gravações — 3/3**, roteiro de mouse e teclado com **21 estados do banco idênticos** aos de antes: custo fixo criar/editar (Enter)/
  pausar/retomar/excluir, vazio não grava, clique duplo grava uma vez, categoria nova por teclado, pontual criar/editar/excluir;
  receita criar/editar/mudar de mês/excluir, snapshot por tecla e "Preencher", sem data não grava; períodos e dias úteis.
- **Rede**: chamadas REST por perfil idênticas às de antes (`rede-*`: 20 comparações nas 4 telas da Frente C).
- vitest pertinente: **602/602**; suíte completa 2513/2527 (as 14 falhas preexistentes, fora do escopo). `tsc`: 0 erros.
  ESLint: 0 erros. `next build`: OK.

Capturas: `C:\dev\Sittech-Fase7\financeiro\` — `custos-admin-1920-claro.png`, `faturamento-financeiro-1366-escuro.png`,
`analise-faturamento-admin-1920-escuro.png`, `custo-por-hora-custohora-768-claro.png`, `custos-sem-financeiro-390-escuro.png`.

## Riscos / pendências

- PV1 continua pendente (sem bloqueio de página nas 3 abas).
- Decisão de valores ocultos para `custo_hora` na aba Custos (acima).
- Gráficos mantêm a paleta antiga (THEMES) para não tocar nas funções de desenho; recolorir fica para depois, se desejado.
- Formatação de números mantida (ex.: "-191.3%", "2684.7333333333336h/mês" do resumo por grupo): nenhuma repontuação nesta fase.
- No celular as ações de cada lançamento ficam numa linha própria (alvos de toque ≥ 44 px), o que alonga a lista.

## GO/NO-GO

**GO** para revisão/integração em DEV, condicionado ao aceite da decisão "sem Financeiro → '—'" (inclusive para `custo_hora`). Não publicado.
