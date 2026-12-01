# Linha de base funcional — Sittech Gestão `a414a62` (01/12/2026)

Máquina: Windows 11, Node (projeto), worktree isolado. Nenhuma expectativa de teste foi alterada e nenhum bug foi corrigido.

## 1. Suíte existente (vitest)

| Medida | Valor |
|---|---|
| Arquivos de teste | 173 |
| Blocos `describe` | 785 (768 aprovados, 17 com falha) |
| Testes | **2.292** |
| Aprovados | **2.278** |
| Reprovados | **14** |
| Ignorados / todo | 0 / 0 |
| Tempo | ~38 s |
| Evidência | `evidencias/vitest-linha-de-base.json` |

### Classificação das 14 falhas (todas preexistentes, nenhuma é regressão)

| Arquivo | Falhas | Classificação | Causa |
|---|---|---|---|
| `relatorios/__tests__/arquivo.test.ts` | 4 | **Ambiente (Windows)** | o teste lê arquivos com `new URL(rel, import.meta.url)`; no vitest/Windows a URL não é `file:` ("The URL must be of scheme file"). Provavelmente passa no Mac/Linux |
| `intelligence/evals/__tests__/evals.test.ts` | 2 | **Defeito do teste** | o teste exige que as descrições das tools não contenham "faturamento"/"roi", mas as descrições citam esses termos justamente para **negar** o suporte ("Nunca converte … em faturamento"; "NUNCA suporta … ROI") |
| `desvios.test.ts` caso 13 | 1 | Defeito do teste (fixture) | tempo produtivo 0 → Performance `null` → só 1 dos 2 sinais |
| `funcionarios.test.ts` casos 3 e 7 | 2 | Defeito do teste (helper) | `nPeriodos` sobrescreve a duração, a amostra "pequena" nunca fica pequena |
| `validacaoPrevisao.test.ts` casos 14, 17, 39, 40 | 4 | Defeito do teste | meta por período × por hora; helper; Performance oficial usa peças produzidas, o teste usa boas |
| `visaoGeral.test.ts` caso 11/12 | 1 | Defeito do teste | sem apontamentos não há projeção; "maior déficit" nulo por regra |

As 8 falhas de Produção Real foram reproduzidas com fuso UTC e São Paulo, com relógio fixado na data de criação de cada teste e no código da época (`git archive`): **já falhavam no dia em que foram escritas e não dependem de data**. Detalhes: `falhas-preexistentes.md`.

**Regra para as próximas fases:** qualquer falha além destas 14 é regressão.

## 2. Testes novos desta fase (arquivos novos, nenhum existente alterado)

| Conjunto | Testes | Resultado |
|---|---|---|
| `src/__golden__/` (golden master dos cálculos, 72 snapshots) | 72 | 72 aprovados, estável em 3 execuções e com `TZ=UTC` |
| `src/__linha_de_base__/permissoes.baseline.test.ts` (12 snapshots) | 28 | 28 aprovados |
| **Suíte completa com os novos** (`CI=true npx vitest run`) | 2.392 | 2.378 aprovados, 14 reprovados (os mesmos) |
| `supabase/tests/linha-de-base/` (banco isolado) | ver `testes-gravacao-e-rls.md` | — |

## 3. Build, tipos e lint

| Verificação | Resultado | Observação |
|---|---|---|
| `npm run build` | **Aprovado**, 25 s, 42 páginas | `evidencias/build-linha-de-base.log`; o guarda de ambiente só age em build de Production da Vercel |
| `tsc --noEmit` antes do build | 1 erro (`LayoutProps` não encontrado em `src/app/layout.tsx:57`) | os tipos de rota do Next 16 são gerados pelo build |
| `tsc --noEmit` depois do build | **0 erros** | ambiente, não defeito |
| `eslint` (arquivos versionados) | 46 erros, 42 avisos em 53 arquivos | `evidencias/eslint-linha-de-base.json`; principais: variáveis não usadas (30), `set-state-in-effect` (18). Linha de base: não pode aumentar |

## 4. Limites desta linha de base

- Sem testes de interface ponta a ponta: Playwright não está instalado; instalar é dependência nova e exige sua autorização.
- `SittechApp.tsx` tem `@ts-nocheck`: erros de tipo nele não são detectados (foi assim que o defeito de Custos mensais passou).
- O golden master do "Ajustar para capacidade" usa uma **cópia literal** da regra, porque ela vive dentro do componente da tela. Ele congela a regra, mas não detecta mudança no componente. Precisa da extração prevista no plano.
- Achado de cálculo: `Math.floor` sem tolerância em `calcularCapacidadeMaximaSemana/Produto` pode mostrar 1 peça a menos (624,9999… → 624). Congelado como está; não corrigido.
