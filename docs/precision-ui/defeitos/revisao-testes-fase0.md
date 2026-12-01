# Revisão dos testes novos da Fase 0 — seis ressalvas (Fase 1 / Frente D)

Data: 01/12/2026. Só problemas de qualidade **comprovados** foram corrigidos. Nenhum código do software, nenhuma expectativa de teste existente e nenhum snapshot foram alterados.

## Resumo

| # | Ressalva | Comprovado? | O que foi feito |
|---|---|---|---|
| a | `_ambiente.ts` troca `process.env.TZ` na importação e nunca devolve | **Sim** (latente: só vaza com `--no-isolate`/`isolate: false`) | fuso por arquivo + devolução no `afterAll` |
| b | `executar.ps1` recria referência ausente e conta APROVADO | **Sim** (por leitura; lógica testada offline) | ausente = REPROVADO, salvo `-GerarReferencia` |
| c | golden do "Ajustar para capacidade" testa cópia da regra | **Sim** (lacuna de desenho) | documentado + teste de guarda que lê o fonte da tela |
| d | `restaurar.sh` engole erros | não verificado nesta frente | **só registrado** (arquivo em edição por outra pessoa; não editado) |
| e | `01_perfis.test.sql` preso às contagens do backup | **Sim** (`= 3` admins / `= 2` comuns, linha ~34) | dependência do dump documentada no cabeçalho; asserts intactos |
| f | cluster com `trust` | — | **só registrado** (já tratado por outra pessoa: sem TCP) |

## a. Fuso horário do golden

**Prova do problema** — `src/__golden__/diagnostico/tzvazamento-a.diag.ts` (importa o ambiente) e `-b.diag.ts` (não importa e exige que o fuso não seja São Paulo), 1 worker, A antes de B:

| Modo | Antes da correção | Depois |
|---|---|---|
| isolamento padrão do projeto | A ✓ B ✓ | A ✓ B ✓ |
| `--no-isolate` | A ✓ **B ✗ (fuso vazou)** | A ✓ B ✓ |

Com o isolamento padrão (vitest 4, `forks`) não há vazamento hoje; o risco aparece se alguém ligar `isolate: false` para ganhar velocidade.

**Primeira tentativa descartada:** só um `afterAll` no módulo `_ambiente.ts`. Com `--no-isolate` o módulo vem do cache, o 2º arquivo golden não refaz o fuso e, com `TZ=UTC`, 5 testes de `producaoReal.golden` reprovaram. Por isso a solução final é por arquivo.

**Correção:** `_ambiente.ts` continua fixando o fuso na importação (antes das fixtures) e exporta `usarFusoDaFabrica()`; cada um dos 5 `*.golden.test.ts` troca `import "./_ambiente"` por `import { usarFusoDaFabrica } from "./_ambiente"` + `usarFusoDaFabrica();` (fixa o fuso no arquivo e devolve o original no `afterAll`). Nenhuma asserção mudou.

**Prova de que nada foi mascarado:**

| Execução | Resultado |
|---|---|
| `CI=true npx vitest run src/__golden__` (com `CI=true` o vitest não grava snapshot novo) | 72 + 2 (guarda) aprovados |
| `CI=true TZ=UTC npx vitest run src/__golden__` | 72 aprovados |
| `TZ=UTC … --no-isolate --maxWorkers=1 --no-file-parallelism` | 72 aprovados (antes desta correção final: 5 reprovados) |
| `git status src/__golden__/__snapshots__` | **sem alteração** — os 72 snapshots são os mesmos bytes |
| suíte completa `CI=true npx vitest run` | **2.397 testes, 2.383 aprovados, 14 reprovados — os mesmos 14** (relatórios 4, evals 2, desvios 1, funcionários 2, validaçãoPrevisão 4, visãoGeral 1) |

## b. `executar.ps1` — referência ausente

Antes: sem `esperado/<nome>`, a função copiava a saída como referência e o item saía **APROVADO** ("REFERENCIA CRIADA"). Uma referência apagada por engano virava verde.

Agora (`supabase/tests/linha-de-base/executar.ps1`):
- novo parâmetro `-GerarReferencia`; sem ele, referência ausente = **REPROVADO** ("REFERENCIA AUSENTE (rode com -GerarReferencia para criar)");
- com ele, só cria as **ausentes** — nunca sobrescreve uma existente;
- saída vazia = **REPROVADO** ("SAIDA VAZIA");
- APROVADO só para "IGUAL A REFERENCIA" ou "REFERENCIA CRIADA (-GerarReferencia)".

Prova (sem tocar no banco): o script não tem erro de sintaxe (parser do PowerShell) e a função `Compare-Golden` foi extraída do próprio arquivo e executada em pasta temporária:

| Caso | Resultado |
|---|---|
| ausente, sem parâmetro | REFERENCIA AUSENTE (nenhum arquivo criado) |
| ausente, com `-GerarReferencia` | REFERENCIA CRIADA |
| igual | IGUAL A REFERENCIA |
| diferente | DIFERENTE DA REFERENCIA |
| diferente, com `-GerarReferencia` | DIFERENTE (referência intacta) |
| saída vazia | SAIDA VAZIA |

A bateria SQL **não** foi reexecutada nesta frente (ela grava dentro de transações com ROLLBACK; o escopo aqui era só leitura no banco isolado). Os resultados publicados na Fase 0 vieram da 2ª execução comparada com referências já existentes (`testes-gravacao-e-rls.md`), portanto não foram afetados pelo defeito. A instrução de recriar referências em `testes-gravacao-e-rls.md` foi atualizada para `-GerarReferencia`.

## c. "Ajustar para capacidade" — cópia da regra

Lacuna (não corrigível sem refatorar a tela): a regra vive dentro de `PrevisaoSemanalPage` (`aplicarAjusteCapacidade`, linha 343) e o golden testa uma réplica (`ajustarParaCapacidade`). Além disso a réplica cobre só o miolo: o original **não ajusta** quando `ehIndisponivel(capacidadeMaximaSemana)` (produto com rotas alternativas) e trata modo simulação × gravação — o comentário "Réplica EXATA" do golden é, portanto, otimista.

Guarda: `src/__golden__/ajusteCapacidade.guarda.test.ts` lê o fonte, extrai o texto da função (por contagem de chaves, fim de linha normalizado) e compara com o texto congelado; também confere que o botão continua ligado a ela. Prova de que detecta mudança: apontando (`GUARDA_FONTE_PREVISAO`) para uma cópia temporária com `quantidade: Math.min(it.quantidade, resultado.maximoPossivel)` → **reprova**; com o fonte real → aprova.

## d. `restaurar.sh` (só registro)

Ressalva da Fase 0: o script de restauração do ambiente isolado não para em erro (erros intermediários podem passar despercebidos e o ambiente parecer restaurado). Não editado — outra pessoa está mexendo em `docs/precision-ui/ambiente-isolado/*`. Recomendação para quem estiver com ele: `set -euo pipefail` e conferência final (contagens/digest do esquema) com código de saída ≠ 0 em divergência.

## e. `01_perfis.test.sql`

O assert final exige exatamente 3 admins ativos e 2 usuários comuns ativos (fora os perfis sintéticos), e os demais exigem conjuntos exatos de permissões — dados do backup `fase0-precision-ui-20261201-0943`. Cabeçalho do arquivo agora documenta essa dependência e o que fazer se outro backup for restaurado. **Somente comentários** foram adicionados (o diff não tem nenhuma linha de SQL alterada).

## f. Cluster com `trust` (só registro)

Registrado como ressalva de segurança do ambiente isolado; já tratado por outra pessoa (cluster sem TCP, só socket local). Nada alterado aqui.

## Arquivos desta revisão

- alterados: `src/__golden__/_ambiente.ts`, os 5 `src/__golden__/*.golden.test.ts` (1 linha cada), `supabase/tests/linha-de-base/executar.ps1`, `supabase/tests/linha-de-base/01_perfis.test.sql` (comentário), `docs/precision-ui/testes-gravacao-e-rls.md` (1 linha)
- novos: `src/__golden__/ajusteCapacidade.guarda.test.ts`, `src/__golden__/diagnostico/{tzvazamento-a,tzvazamento-b,urlprobe,arquivo}.diag.ts` (fora da coleta padrão; `vitest.diag.config.ts`)
