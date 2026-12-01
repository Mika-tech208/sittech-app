# Defeito: "Custos mensais" quebra ao abrir (diagnóstico, não corrigido)

Data: 01/12/2026 · base `a414a62` (produção) · worktree `chore/precision-ui-fase0`.

## Resumo

A aba **Custos mensais** (`/?aba=custos`) derruba a página inteira sempre que existe ao menos um custo fixo cadastrado. Na cópia isolada de PROD existem **14 custos fixos (14 ativos)** — portanto, em produção, a aba quebra sempre.

## Causa exata

`src/features/legacy/SittechApp.tsx:1350`, dentro de `custosHook.fixedCosts.map((f) => …)`:

```tsx
{nomesRepetidos.has(f.nome.trim().toLowerCase()) && f.criadoEm && ( … "Nome repetido — cadastrado em …" … )}
```

- `f` aqui é um **custo fixo** (`FixedCost`: `id, descricao, categoria, valor, ativo` — `src/types/domain.ts:7-13`). Não existe `nome`.
- Origem dos dados: `useCustos.ts:59` seleciona `id, descricao, valor, ativo, categorias(nome)` de `fixed_costs` e mapeia (linhas 69-72) só esses campos. A tabela `fixed_costs` (cópia isolada) tem as colunas `id, descricao, categoria_id, valor, ativo, created_at, updated_at` — **sem `nome`**; `descricao` nula: 0 de 14. Nada nos dados evita o erro.
- O argumento `f.nome.trim()` é avaliado **antes** de `has(...)` e antes do `&& f.criadoEm`: `undefined.trim()` → `TypeError: Cannot read properties of undefined (reading 'trim')`, independente de existirem nomes repetidos (há 17 funcionários com 17 nomes distintos).
- O arquivo tem `// @ts-nocheck` (linha 1), por isso `tsc`/`next build` não acusam.

## Quando acontece e impacto

- Render: `abaAtiva === "custos"` (linha 1267) → `custosHook.loading` falso → `fixedCosts.length > 0` → `map` → erro no primeiro item.
- Não há `ErrorBoundary` em `src/` nem `src/app/error.tsx`/`global-error.tsx`; `src/app/page.tsx` só envolve com `<Suspense>`. Um erro de render sem boundary desmonta a árvore React inteira: some a sidebar e todo o app (em produção o Next mostra "Application error: a client-side exception has occurred"). Recarregar `/` volta para "Início" (a aba é estado local), então o usuário não fica preso, mas **não consegue usar Custos mensais** (nem ver, editar, pausar ou excluir custos fixos/pontuais).
- Os totais calculados fora da lista (Início, Custo por hora, Faturamento) **não** são afetados: o erro é só da renderização da lista.
- Efeito colateral do mesmo commit: o aviso "Nome repetido — cadastrado em …" foi feito para o **card de funcionários**, mas foi colado na lista errada; por isso ele **nunca aparece em Funcionários**.

## Histórico

- `git log -S "nomesRepetidos" -- src/features/legacy/SittechApp.tsx` → único commit `45ff916` (20/10/2026, "feat(funcionarios): exclusão/unificação controlada de funcionário"). A mensagem diz "card mostra data de cadastro em nomes repetidos" — intenção explícita: card de **funcionário**. O diff insere o `Set nomesRepetidos` (calculado sobre `funcionariosHook.funcionarios`) e o bloco JSX no hunk `@@ -1312` — que é a lista de **custos fixos**. Defeito desde 20/10.

## Comportamento esperado

- Custos mensais lista os custos fixos sem erro.
- No card de funcionário, quando dois cadastros têm o mesmo nome (comparação `trim().toLowerCase()`), mostrar "Nome repetido — cadastrado em dd/mm/aaaa".

## Correção mínima proposta (NÃO aplicada)

`docs/precision-ui/defeitos/custos-mensais.patch` — move as 3 linhas da lista de custos fixos para o card de funcionário (logo após o `<p className="stx-func-nome">`). Sem mudança de regra, dados, banco ou permissões. `git apply --check` aprovado.
Alternativa ainda menor (só tirar o crash): aplicar apenas o primeiro hunk (remover). Decisão do usuário: o segundo hunk entrega o aviso que o commit original prometia.

## Reprodução automatizada

`src/__linha_de_base__/defeitos/custosMensais.repro.test.tsx` — renderiza o `SittechApp` **real** na aba `custos` com os hooks de dados simulados (`vi.mock`) no formato exato do `useCustos`:

| Teste | Hoje |
|---|---|
| controle: sem custos fixos a aba renderiza | passa |
| `defeito preexistente: com 1 custo fixo a aba lança TypeError em f.nome.trim()` — confere `TypeError`, a mensagem exata `(reading 'trim')` e que a pilha vem de `SittechApp.tsx` | passa (afirma o defeito) |
| contraprova: o mesmo custo com um `nome` artificial renderiza | passa |

Durante a montagem do teste, as asserções específicas (mensagem + pilha) pegaram dois falsos positivos de ambiente (`window.matchMedia` ausente no jsdom; formato do mock de faturamentos) que um simples `toThrow(TypeError)` teria aceitado. O stub de `matchMedia` é só de ambiente.

**Quando a correção for autorizada:** inverter o segundo teste (esperar a lista renderizada com a descrição) e renomeá-lo; a contraprova pode ser removida.
