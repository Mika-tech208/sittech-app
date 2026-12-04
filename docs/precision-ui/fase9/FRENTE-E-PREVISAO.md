# Fase 9, Frente E: correções da Previsão (E1, E2) e hidratação (D4)

Data: 04/12/2026. Base: `origin/main` **f10e322** (igual a PROD, com a V15-4 aplicada no banco de PROD).
**Nada foi publicado:** sem push, PR, merge, deploy nem migration. PROD não foi lido nem escrito por esta frente.

## Objetivo

1. **E1**: o botão "Analisar cobertura" nunca pode derrubar a Previsão, e nenhuma regra de cobertura pode mudar.
2. **E2**: o Histórico semanal nunca pode mostrar falha de rede ou dado indisponível como zero, e deve preservar valores e previsões encerradas.
3. **D4**: tirar o `<p>` dentro de `<p>` de `ItensPrevistos.tsx`, que gera um erro de hidratação no console.

## Resumo para decisão

| Branch | Commit final | Resultado | GO/NO-GO |
|---|---|---|---|
| `fix/previsao-analisar-cobertura` (E1) | **a1f82ad** (6ac0e77 + 1 reforço) | o defeito de PROD (semanas a partir de 09/11) foi reproduzido na main e não acontece mais. Rede caída e resposta estranha também não derrubam nem travam a tela. Cobertura idêntica nas semanas que já funcionavam | **GO** |
| `fix/previsao-historico-semanal` (E2) | **c772a01** (17d1c3d + 1 complemento) | falha de rede vira "indisponível", nunca zero; nova tentativa automática; valor carregado não some numa atualização com falha; o Previsto não muda mais quando o apontado falha | **GO** |
| `fix/previsao-p-aninhado` (D4) | **bc0d019** | console da Previsão sem o erro; texto e posição na tela idênticos | **GO** |

As três branches se combinam entre si sem conflito (`git merge-tree`). Cada uma pode ser publicada sozinha.

---

## 1. Ambiente usado (só local)

| Item | Valor |
|---|---|
| App | worktree novo `.worktrees/f9-prev`, com `next dev --webpack` em 127.0.0.1:**3105**. Para cada rodada foi feito checkout do commit em teste (main, E1, E2, D4) e as rodadas foram em sequência, no mesmo servidor |
| Borda | gateway local **54326** (cópia do `e2e/ambiente/gateway.mjs` com a origem 3105 liberada) → PostgREST **54337** |
| Bancos | `sittech_f9_prev_e2e` = cópia de `sittech_e2e_fix`: anonimizada, com segurança 1–3 + V15-1 + dados sintéticos da Previsão, igual ao estado de PROD antes de hoje. `sittech_f9_prev_v154` = a mesma cópia + **V15-4**, lida de `supabase/pendentes/` de f10e322. A V15-4 foi conferida pela API: `produtos.valor_unitario` e `previsao_itens.valor_unitario` deram **403** para admin e para o perfil Previsão; as views de preço deram 200. Os dois bancos foram **apagados** no fim. `sittech_isolado` não foi usado nem alterado |
| Dados | Têm as mesmas semanas de PROD: produto único em planejamento desde 09/11 e `wip_modo` ativo. 09/11 e 16/11 têm o Conector 3/4"; 30/11 tem o Conector 1"; **23/11 não tem o produto único**, como em PROD. 07/12 e 14/12 são sintéticas; 21/12 está vazia; 28/12 não tem previsão |
| Perfis | admin; "só Previsão", que também é o perfil sem Financeiro; `usuario1` e `semperm`, sem a permissão Previsão |
| Testes de tela | Playwright, harness próprio em `C:\dev\Sittech-Fase9\previsao\e2e\`, derivado de `feat-previsao/e2e-previsao` (mesma extração de conteúdo por bloco). Projetos: `captura`, `cobertura`, `historico`, `hidratacao`. Relógio do navegador: 01/12/2026 10:30 |
| Falha de rede | Simulada pela interceptação do Playwright, com `route.abort`/`fulfill`: rede caída, 500, 502 HTML, 200 HTML, 200 JSON incompleto |

Servidores encerrados no fim: Next 3105, gateway 54326 e PostgREST 54337.

## 2. E1: "Analisar cobertura"

### O que muda
- **6ac0e77** (Fase 5B, já existia): se o servidor responde "indisponível", porque a semana está no modo produto único, a tela mostra a mensagem em vez de cair.
- **a1f82ad** (novo, desta revalidação), em `src/lib/escala/disparar.ts`:
  - **rede caída**: antes o botão ficava preso em "Analisando…" e o erro não era tratado. Agora aparece "Sem conexão com o servidor…".
  - **resposta 200 que não é uma simulação** (página HTML de proxy ou portal de rede, JSON incompleto): antes a Previsão inteira caía. Agora aparece "Resposta inesperada do servidor…".
  - Teste unitário com 6 casos novos (3 falhas × WIP ligado/desligado). Sem o reforço, os 6 falham; com ele, 10/10.
- **Não mudou:** rota `/api/escala/simular-cobertura`, motor, `simularCobertura`, regras de produto único/cutover, permissões e V15.
  - `git diff f10e322 a1f82ad` toca só `disparar.ts`, `CoberturaEquipe.tsx` e 1 teste.
  - Nenhuma leitura de banco foi adicionada ou alterada.

### Prova: antes (main f10e322) × depois (a1f82ad)

| Caso (tela, clique em "Analisar cobertura") | main | a1f82ad |
|---|---|---|
| 23/11, admin (igual a PROD: sem produto único) | **tela cai** (`reading 'find'`) | mensagem "indicador indisponível", tela de pé |
| 23/11, perfil só Previsão | **tela cai** | mensagem, tela de pé |
| 07/12 e 14/12 (futuras, sem produto único) | **tela cai** | mensagem, tela de pé |
| 26/10, rede caída | **preso em "Analisando…"** + erro não tratado | "Sem conexão com o servidor…", botão livre |
| 26/10, 200 com HTML | **tela cai** | "Resposta inesperada…" |
| 26/10, 200 com JSON incompleto | **tela cai** | "Resposta inesperada…" |
| 26/10, HTTP 500 | erro explicado | igual |
| 26/10, 502 com HTML | erro explicado | igual |
| 09/11, 16/11 (Conector 3/4"), 30/11 (Conector 1") | bloco já mostra a mensagem, sem botão | igual |
| 21/12 (vazia), 28/12 (sem previsão) | sem bloco de cobertura | igual |
| depois de qualquer caso, voltar a 26/10 | — | botão normal de volta, sem mensagem |

- **main: 7 de 9 casos de clique com defeito. a1f82ad: 11/11 testes ok**, em `ESPERADO=estavel`, nos dois bancos: V15-1 e V15-4.
- Commit intermediário 6ac0e77: corrigia os 4 casos de produto único, mas ainda tinha 3 defeitos (rede caída, 200 HTML, JSON incompleto). Por isso entrou o reforço.

### Nenhuma regra de cobertura mudou
- **Análise nas semanas que funcionam** (admin 19/10, 26/10, 02/11; só Previsão 26/10): o corpo da resposta da rota tem **SHA-256 idêntico** entre main e E1, nos dois bancos. O texto do bloco Cobertura e do Estoque intermediário também é idêntico.
- **Conteúdo da tela inteira por bloco**:
  - 22 cenários: 11 semanas admin, 5 só Previsão, valores ocultos, modo simulação e 4 análises;
  - mais o `innerText` de cada um e o acesso negado do `usuario1`;
  - resultado: **main × E1 = 45/45 idênticos** (V15-1) e **45/45** (V15-4).
- **API direta por perfil** (servidor inalterado), igual em main e E1:
  - admin e só Previsão: 26/10 analisa (200, com preço); 23/11 responde indisponível (200, sem números);
  - `usuario1` e `semperm`: 403.

## 3. E2: Histórico semanal

### O que muda
- **17d1c3d** (Fase 5B, já existia), em `useApontadoRealSemanas` e na célula do Histórico:
  - até 2 novas tentativas por semana;
  - uma semana que falha vira "indisponível" (com explicação), nunca zero;
  - uma falha numa atualização mantém o valor já carregado;
  - uma exceção numa semana não derruba as outras.
- **c772a01** (novo, desta revalidação), em `progressoSemana.ts`, `calcularHistoricoSemanal`:
  - **o defeito**: com o apontado real indisponível, a coluna **Previsto** das semanas com produto encerrado mostrava outro valor, o previsto operacional, menor, até o apontado chegar. Foi medido em 2 semanas do banco de teste, com rede caída. É o caso "previsões encerradas" do pedido.
  - **a correção**: o previsto original só depende dos itens e agora é calculado antes do retorno "sem apontado". A expressão é a mesma do caminho normal; a fórmula não mudou.
  - **teste novo**: sem a correção falha 1 de 2; com ela, 31/31 junto com `progressoSemana` e `useApontadoRealSemanas`.
  - Esse commit é um `--amend` local de 85f66d0, só para tirar valores financeiros da mensagem. A árvore é idêntica; os testes rodaram sobre ela.
- **Não mudou:** `calcularApontadoReal`, RPC, regra de vigência (26/10), preço congelado, arredondamentos, realizado manual das semanas antigas.

### Prova: falha injetada na RPC `obter_apontado_real_previsao_por_semana`

| Cenário | main | c772a01 |
|---|---|---|
| sem falha | valores; 14/12 = zero legítimo (semana sem apontamento) | idêntico |
| 1ª tentativa de 07/12 e 14/12 falha | "—" nas duas e Previsto de 07/12 diferente | valores corretos (nova tentativa) |
| 14/12 falha sempre | "—" | **"indisponível"**, nunca "R$ 0,00"; 07/12 normal |
| 30/11 com erro 500 | "—" | **"indisponível"** |
| rede caída para todas (8 semanas ≥ 26/10) | "—" em todas, e Previsto muda em 2 semanas | **"indisponível"** em todas, **Previsto igual** ao sem falha, nenhum zero |
| atualização (foco na aba) com falha em 26/10 | o valor **some** ("—") | **mantém** o valor |

- **main: 1/6 ok. c772a01: 6/6**, nos dois bancos: V15-1 e V15-4.
- O bloco "Resultado da semana" (semana atual, outro hook, sem mudança) já mostra "Apontado real indisponível" com a rede caída, em main e E2. Nenhum zero.
- **Conteúdo da tela inteira:** main × E2 = **45/45 idênticos** (V15-1) e **45/45** (V15-4). Sem falha, nada muda.

## 4. V15-4: nenhuma correção lê coluna revogada

- `git diff f10e322` nas três branches: nenhuma linha nova ou alterada com `.from(`, `.select(`, `.rpc(` ou `valor_unitario`. As únicas ocorrências são dados de teste e uma linha movida sem mudança.
- Com a V15-4 aplicada no banco local:
  - os 22 cenários de cada branch tiveram **0 respostas 4xx/5xx** em REST, Auth, Storage e `/api`;
  - conteúdo idêntico ao da main na mesma base;
  - o resultado da main na V15-1 e na V15-4 também é idêntico (22/22).

## 5. D4: `<p>` dentro de `<p>` (hidratação)

### O que muda
- `src/features/previsao/components/ItensPrevistos.tsx`, linha 291 na main: a linha "Uso estimado em horas-máquina" indisponível embrulhava `IndicadorIndisponivel`, que já é um `<p>`, num `<p>`.
- O embrulho virou `<div>` com a mesma classe e a mesma margem.
- A primeira tentativa usava `marginBottom: 1em` e aumentava o painel em 6 px; a medição pegou isso e a versão final não tem margem extra.

### Prova
- **Console**:
  - main: 2 avisos por carga ("`<p>` cannot be a descendant of `<p>`" e "cannot contain a nested"). A pilha aponta `ItensPrevistos`, que aparece porque a tela abre em 30/11, semana do Conector 1".
  - D4: **0 erros de console nos 22 cenários** e 0 avisos de aninhamento em 4 semanas, nos dois bancos.
- **Texto** (`innerText` do painel Itens previstos): **idêntico em 4/4 semanas** (30/11, 09/11, 26/10, 07/12).
- **Posição e altura** medidas no painel (linhas `stx-custos-total`, indicador e altura total): **idênticas em 4/4**.
- Tela inteira: main × D4 = **45/45** (V15-1) e **45/45** (V15-4).

### Para a consolidação no rc1 (não alterado)
- Em `release/precision-ui-rc1` (c44e6da), o trecho equivalente está em `src/features/previsao/components/ItensPrevistos.tsx`, **linha 352**, com o mesmo texto da main:
  `<p className="stx-custos-total" style={{ marginTop: 4 }}><IndicadorIndisponivel titulo="Uso estimado em horas-máquina" /></p>`
- `git merge-tree c44e6da fix/previsao-p-aninhado`: **mescla sem conflito**.
- E1 também mescla sem conflito no rc1.
- E2 **conflita** em `PrevisaoSemanalPage.tsx`:
  - a linha 160–163 do rc1 já tem o "PONTO DE ENCAIXE" documentado: trocar por `const { mapas: apontadoHistorico, falhas: falhasHistorico } = useApontadoRealSemanas(...)` e passar `falhas={falhasHistorico}` ao `<HistoricoSemanalPrevisao>`;
  - a exibição "indisponível" já existe lá;
  - a parte de `progressoSemana.ts` (c772a01) entra sem conflito.

## 6. Verificações por branch (números reais)

| Verificação | E1 a1f82ad | E2 c772a01 (árvore = 85f66d0) | D4 bc0d019 |
|---|---|---|---|
| `next typegen` + `tsc --noEmit` | 0 erros | 0 erros | 0 erros |
| `next build --webpack` | ok, 42/42 páginas | ok, 42/42 | ok, 42/42 |
| vitest completo | 2.327 / 2.312 ok / **15** = as 14 preexistentes + 1 *timeout* de carga (`reprodutibilidade`; isolado **21/21**) | 2.324 / 2.310 ok / **14** = as 14 preexistentes | 2.317 / 2.303 ok / **14** = as 14 preexistentes |
| golden (`src/__golden__` da fase0, copiado só para rodar e removido; `CI=true`, sem regravar) | **74/74** | **74/74** | **74/74** |
| eslint (arquivos tocados) | 1 erro preexistente (`set-state-in-effect`, `CoberturaEquipe.tsx:146`, igual na main) | 3 avisos preexistentes (`exhaustive-deps`, `PrevisaoSemanalPage.tsx`) | — |
| e2e da Previsão, conteúdo × main (V15-1 / V15-4) | 45/45 / 45/45 | 45/45 / 45/45 | 45/45 / 45/45 |
| e2e específico (V15-1 / V15-4) | cobertura 11/11 / 11/11 | histórico 6/6 / 6/6 | hidratação 4/4 / 4/4 |

- As 14 falhas preexistentes são as de `qualidade/divergencia-testes-unitarios.md`: relatórios 4, evals 2, desvios 1, funcionários 2, validação 4, visão geral 1. São as mesmas nas três branches.
- O primeiro `next build` falhou nas três branches, até na D4, que só muda 1 linha. Motivo: faltavam `NEXT_PUBLIC_SUPABASE_*` no modo produção, porque o `.env.development.local` não é lido no build. É ambiente, não código: com as variáveis locais carregadas no shell, o build passou.

## 7. Pacotes de publicação (um por branch, independentes)

### E1: `fix/previsao-analisar-cobertura` @ a1f82ad
- **Muda:**
  - `src/lib/escala/disparar.ts`: trata "indisponível", rede caída e resposta inesperada;
  - `CoberturaEquipe.tsx`: mostra a mensagem de indisponível vinda do servidor;
  - 1 teste.
- **Prova:** §2. O defeito ativo em PROD (23/11 e semanas futuras sem o Conector) foi reproduzido na main e corrigido. Cobertura com hash idêntico.
- **Reversão:** `git revert a1f82ad 6ac0e77` e novo deploy. Nenhum dado ou banco envolvido.
- **Risco:** baixo; só o cliente muda. A mensagem nas semanas sem o Conector continua sendo a do servidor, "…PARA PRODUTO COM ROTAS ALTERNATIVAS"; isso é decisão de regra, ver pendências.
- **GO.**

### E2: `fix/previsao-historico-semanal` @ c772a01
- **Muda:**
  - `src/hooks/useApontadoRealSemana.ts` (`useApontadoRealSemanas`);
  - a célula Realizado do Histórico em `PrevisaoSemanalPage.tsx`;
  - `progressoSemana.ts`: o Previsto sem apontado;
  - 2 arquivos de teste.
- **Prova:** §3. "Indisponível" no lugar de "—" ou zero; Previsto estável; 45/45 sem falha.
- **Reversão:** `git revert c772a01 17d1c3d` e novo deploy. Sem dados.
- **Risco:** baixo.
  - Até 2 novas tentativas (0,4 s e 1,2 s) por semana que falha: no máximo +2 chamadas leves da RPC por semana, só em falha.
  - O complemento c772a01 toca um arquivo de cálculo protegido, mas só no caminho "sem apontado", com a mesma expressão do caminho normal. Se preferir publicar só o 17d1c3d, o Previsto das semanas com produto encerrado continua mudando quando o apontado falha.
- **GO.**

### D4: `fix/previsao-p-aninhado` @ bc0d019
- **Muda:** 1 linha em `ItensPrevistos.tsx` (`<p>` → `<div>`, mesma classe e margem).
- **Prova:** §5. Console sem o erro; `innerText` e geometria idênticos.
- **Reversão:** `git revert bc0d019`.
- **Risco:** mínimo.
- **GO.**

## 8. Commits e branches (todos locais)

| Branch | Worktree | Commits sobre f10e322 |
|---|---|---|
| `fix/previsao-analisar-cobertura` | `.worktrees/fix-analisar-cobertura` | 6ac0e77, **a1f82ad** |
| `fix/previsao-historico-semanal` | `.worktrees/fix-historico-semanal` | 17d1c3d, **c772a01** |
| `fix/previsao-p-aninhado` | `.worktrees/f9-prev` (novo) | **bc0d019** |

Não foi preciso rebase: as três já partem de f10e322 (`origin/main`).

## 9. Arquivos e evidências

- Este documento: `docs/precision-ui/fase9/FRENTE-E-PREVISAO.md`.
- Harness e saídas (fora do Git): `C:\dev\Sittech-Fase9\previsao\`.
  - `e2e/` (testes);
  - `saida/<rótulo>/`: JSON e texto por cenário. Os rótulos são `main`, `e1-6ac0e77`, `e1`, `e2`, `d4` e os mesmos com `-v154`. Contêm valores da cópia anonimizada, por isso ficam fora do repositório;
  - `comparar.mjs`;
  - `resumo-vitest.mjs`;
  - `vitest-*.json`;
  - `build-*.log`;
  - `rodada-v154.log`.

## 10. Riscos e pendências

1. **Decisão de regra (não alterada):** o servidor declara a cobertura indisponível para a **semana inteira** do produto único, mesmo quando nenhum item usa rotas alternativas (ex.: 23/11). Analisar essas semanas seria mudança no servidor; fica fora desta frente.
2. **Não executado:**
  - teste na cópia de PROD com dados reais (`sittech_isolado`): a cópia anonimizada já tem as mesmas semanas e itens;
  - tablet ou dispositivo físico;
  - capturas de tela: a evidência é em texto, pela regra do brief;
  - leitura de PROD.
3. A `reprodutibilidade` dá *timeout* sob carga (conhecido): passou isolada.
4. Na integração com o rc1, a E2 precisa do encaixe manual descrito em §5.
