# Divergência nos testes unitários: "2.560 de 2.561" × "14 falhas preexistentes"

Data: 04/12/2026. Só diagnóstico: nenhum teste nem código foi alterado.

Rodadas feitas num worktree temporário (`.worktrees/tmp-vitest`, já removido). Comando: `CI=true npx vitest run --reporter=json`. As dependências foram as mesmas da main, porque o `package-lock.json` é idêntico em `origin/main`, `a414a62`, `6b85488` e `988cc99`. O `966322f` usou o `node_modules` da `precision-ui-fase0`, já que o lock dele inclui o Playwright. Nenhuma porta de rede foi usada.

## 1. Resultado das rodadas

| Commit | O que é | Testes | Aprovados | Reprovados | Observação |
|---|---|---|---|---|---|
| `6b85488` | base antiga (PR #32) | 2.292 | 2.278 | **14** | as 14 conhecidas |
| `a414a62` | base antiga (PR #29, linha de base da Fase 0) | 2.292 | 2.277 | 15 | as 14 + 1 *timeout* (`reprodutibilidade`) |
| `f10e322` = `origin/main` | main com a V15 e as correções #30–#36 | 2.317 | 2.303 | **14** | as 14 conhecidas; o caso 14 agora dá 625 em vez de 624 (PR #34) |
| `988cc99` | `feat/precision-ui-integracao` (redesign + V15) | 2.522 | 2.507 | 15 | as 14 + 1 *timeout* (`reprodutibilidade`) |
| `966322f` | `chore/precision-ui-fase0`, relatório de estabilização | 2.561 | 2.558 | 3 | caso 14 + 2 *timeouts*; os 2 *timeouts* passam isolados (27/27) |

As 14 falhas de `origin/main`, rodadas de novo isoladas com `TZ=UTC`, `TZ=America/Sao_Paulo` e `TZ=Asia/Tokyo`, deram **14 falhas e 122 aprovados** nos três casos.

## 2. As 14 falhas (em `origin/main` f10e322)

Commit de origem = commit que criou o teste. As asserções e fixtures com defeito entram nesse commit (`git log -S`) e não mudam depois. Os commits seguintes em `desvios` e `funcionarios` só acrescentam campos de tipo à fixture `parada()`.

| # | Arquivo | Teste | Mensagem (main) | Origem | Falha na main | Falha em a414a62 / 6b85488 |
|---|---|---|---|---|---|---|
| 1 | `relatorios/__tests__/arquivo.test.ts` | o item do sidebar aponta para /relatorios… | `expected false to be true` | `916a4d7` (26/10) | sim | sim / sim |
| 2 | idem | a API do arquivo exige a mesma permissão e a RPC também | `TypeError: The URL must be of scheme file` | `916a4d7` | sim | sim / sim |
| 3 | idem | relatório final automático aparece na lista… | `TypeError: The URL must be of scheme file` | `916a4d7` | sim | sim / sim |
| 4 | idem | VERIFICAR abre a página pública correta… | `expected false to be true` | `916a4d7` | sim | sim / sim |
| 5 | `intelligence/evals/__tests__/evals.test.ts` | caso 7 (id 24 — faturamento perdido por paradas) | `… not to contain 'faturamento'` | `45d295b` (08/09) | sim | sim / sim |
| 6 | idem | caso 8 (ids 34-36 — lucro/ROI/máquina a comprar) | `… not to contain 'roi'` | `45d295b` | sim | sim / sim |
| 7 | `producao-real/desvios/__tests__/desvios.test.ts` | caso 13: possível restrição aparece sempre como ESTIMATIVA | `expected undefined to be defined` | `ccfc3a2` (03/09) | sim | sim / sim |
| 8 | `producao-real/funcionarios/__tests__/funcionarios.test.ts` | caso 3: <100min não gera comparação… | `expected true to be false` | `465d7b4` (03/09) | sim | sim / sim |
| 9 | idem | caso 7: pares com <60min não geram baseline | `expected true to be false` | `465d7b4` | sim | sim / sim |
| 10 | `producao-real/validacao-previsao/__tests__/validacaoPrevisao.test.ts` | caso 14: capacidade teórica derivada da meta do roteiro | `expected 625 to be 1000` (na base antiga: `624`) | `c9dc43c` (03/09) | sim | sim / sim |
| 11 | idem | caso 17: amostra < 100min = provável indisponível | `expected true to be false` | `c9dc43c` | sim | sim / sim |
| 12 | idem | caso 39: Performance 110% / A 90% / Q 98% | `expected 112.22… to be close to 110` | `c9dc43c` | sim | sim / sim |
| 13 | idem | caso 40: Performance 120% / A 98% / Q 99% | `expected 121.21… to be close to 120` | `c9dc43c` | sim | sim / sim |
| 14 | `producao-real/visao-geral/__tests__/visaoGeral.test.ts` | caso 11/12: maior déficit é de UM único produto | `expected null not to be null` | `1ba37a3` (04/09) | sim | sim / sim |

Separação usada nos relatórios: **8 de Produção Real** (#7–#14), **4 de relatórios** (#1–#4) e **2 de evals** (#5–#6). As causas já estão documentadas em `defeitos/14-testes-reprovados.md` e `falhas-preexistentes.md`:

- **Relatórios:** o Vite reescreve `new URL("<literal>", import.meta.url)` para `http://` no ambiente jsdom. Não tem relação com o Windows.
- **Evals:** a busca por texto não reconhece a frase de negação ("Nunca converte… em faturamento").
- **Produção Real:** os defeitos estão nos próprios testes:
  - o helper `nPeriodos` sobrescreve o valor definido pelo caso;
  - a fixture tem tempo produtivo zero;
  - o teste calcula a meta por hora, mas a regra é por período;
  - o teste calcula Performance com peças boas, mas a regra oficial usa peças produzidas;
  - o teste espera projeção sem amostra.

A informação de que cada teste já falhava no commit em que foi criado vem das rodadas com `git archive` registradas nesses documentos. Hoje confirmei com `git log -S` e `git diff <criação>..origin/main` que as linhas com defeito não mudaram desde a criação. Não rodei de novo os commits de setembro e outubro.

## 3. De onde vem "2.560 de 2.561"

- **Onde aparece:** `docs/precision-ui/RELATORIO-ESTABILIZACAO.md`, seção 8, no commit `966322f` (02/12, 09:28). Esse commit existe **somente** no branch `chore/precision-ui-fase0`.
- **Por que deu 2.560:** o commit `d235df5` (02/12, 09:24), "test: corrige 13 testes preexistentes defeituosos (so testes)", corrigiu 13 das 14 falhas nesse branch. Os detalhes estão em `qualidade/testes-corrigidos.md`. Só sobrou o caso 14. Depois disso, o `021f89a` (02/12, 15:08) também mudou o caso 14 para esperar 625.
- **Como se chega a 2.561 testes:** são os 2.292 testes da base `a414a62` mais os testes acrescentados na Fase 0/1 desse branch: golden, linha de base, design system e diagnósticos.
- **Por que as correções não chegaram aos outros branches:**
  - `git branch --contains d235df5` e `git branch --contains 021f89a` retornam apenas `chore/precision-ui-fase0`.
  - Os branches `feat/precision-ui-*`, inclusive o de integração `988cc99`, saem de `a414a62`, que é anterior às correções. Por isso eles voltam a ter as 14 falhas.
  - O `origin/main` também não contém essas correções. Elas não foram publicadas.
- **Outros lugares verificados:**
  - Nos branches locais e remotos, o único outro commit que mexe nesses 6 arquivos fora da main é o `458c3a1`, em `feat/precision-ui-navegacao` e nos branches que derivam dele. Ele reescreve o teste #1 para usar `navegacao/mapa`, mas mantém o `new URL` literal e continua falhando.
  - Os worktrees em `.worktrees/` e o `C:\dev\sittech-app-recuperado` não têm alterações não commitadas nesses arquivos.
- **Reprodução:** rodei o `966322f` de novo e o resultado foi **2.561 testes**: o caso 14 (624 × 1000) e 2 *timeouts* de 5 s que, rodados isolados, passam 27/27. Numa máquina sem carga, o resultado é o mesmo do relatório: 2.560/2.561.

**Conclusão:** o número 2.560/2.561 não pertence a uma versão antiga da main. Ele vale para o branch de documentação/qualidade `chore/precision-ui-fase0`, que tem os testes corrigidos e não foi mesclado à main nem à integração. Os relatórios que falam em "14 preexistentes" (main, integração e telas das fases 4 a 6) também estão certos para os branches em que foram medidos. Os dois números são verdadeiros, cada um no seu branch.

## 4. Há alguma regressão nova (redesign, V15 ou correções)?

**Não.** O conjunto das 14 falhas é o mesmo em `6b85488`, `a414a62`, `origin/main` (V15 e correções #30–#36) e `988cc99` (redesign integrado). Todas vêm de commits de setembro e outubro, anteriores ao Precision UI e à V15.

A única diferença está no valor obtido no caso 14. Era 624 na base antiga e passou a 625 na main, porque o PR #34 (`fix/arredondamento-possivel`, `6075079`) corrigiu o arredondamento. Na prática, o motor melhorou e agora acerta o valor exato da regra. O teste continua falhando porque espera 1000, uma expectativa errada que já existia antes.

## 5. Alguma falha depende do ambiente?

| Fator | As 14 | Evidência |
|---|---|---|
| Fuso horário | não | as mesmas 14 com UTC, São Paulo e Tóquio (hoje); UTC e SP também no relógio fixo (`falhas-preexistentes.md`) |
| Data atual | não | os 6 arquivos não chamam `new Date()` sem argumento nem `Date.now`, e usam datas fixas; as cópias com relógio fixo reproduzem as falhas |
| `.env` | não | não há `process.env` nos 6 arquivos; o worktree temporário não tinha `.env` (só `.env.example`) e as falhas foram as mesmas |
| Rede | não | não há `fetch`; os testes usam funções puras e leitura de arquivos locais |
| Tempo limite | não | nenhuma das 14 é *timeout* |
| Sistema operacional | não | os 4 testes de relatórios falham pelo plugin do Vite, não pelo Windows (`defeitos/14-testes-reprovados.md`) |

Existe outro grupo de falhas, que não está entre as 14 e **depende do ambiente**: os *timeouts* de 5 s em `lib/escala/__tests__/reprodutibilidade.test.ts`, `revezamentoSemEvidenciaLancador.test.ts` e `planejadorCorte` (este citado em `correcoes/analisar-cobertura.md`). Eles aparecem quando a máquina está carregada, por exemplo hoje, com outros agentes rodando, e passam quando rodados isoladamente. Por isso algumas rodadas mostram 15 ou 16 falhas em vez de 14.

## 6. Pendências (decisão do usuário)

- Levar `d235df5` e `021f89a`, que só alteram testes, para a main por PR. Isso zera as 14. Antes, vale conferir se o caso 14 deve esperar 625 com a correção do PR #34.
- Alternativa: manter os relatórios dizendo "14 preexistentes" e não citar mais 2.560/2.561 fora do branch `chore/precision-ui-fase0`.
- Avaliar se vale aumentar o tempo limite dos testes pesados de `lib/escala`, para evitar falsos vermelhos quando a máquina estiver carregada.
