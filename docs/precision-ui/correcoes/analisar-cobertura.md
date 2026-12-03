# Correção — "Analisar cobertura" derrubava a Previsão semanal (semanas a partir de 09/11/2026)

Branch `fix/previsao-analisar-cobertura` (worktree `.worktrees/fix-analisar-cobertura`), criada de `origin/main` `f10e322` (com a V15).
Commit: `6ac0e77`. Nada publicado: sem push, PR, merge, deploy nem escrita em PROD.

## 1. Causa raiz (comprovada)

Há **duas decisões diferentes** sobre "indicador indisponível por rotas alternativas":

| Onde | Decide por | Código |
|---|---|---|
| Servidor (`/api/escala/simular-cobertura`) | **SEMANA**: `estado.produtoUnico` existe sempre que a semana está no modo produto único (PLANEJAMENTO desde `produto_unico_planejamento_desde` ou OPERACIONAL desde o cutover) — **independe dos itens** | `route.ts`: `if (estado.produtoUnico) return { ok: true, indisponivel: true, mensagem }` |
| Tela (`CoberturaEquipe`) | **ITENS**: só esconde o bloco se algum item for o produto único com rotas alternativas (`algumProdutoComRotasAlternativas`) | `CoberturaEquipe.tsx` |

Numa semana ≥ 09/11 **sem** o produto único entre os itens (ou enquanto os modelos ainda carregam), a tela mostra o botão;
ao clicar, o servidor responde `{ ok: true, indisponivel: true, mensagem }`. O cliente (`analisarCoberturaNoServidor`)
devolvia isso como `SimulacaoCobertura` e:
- WIP ativo: `CargaAdicionalEtapas.tsx:56` → `analise.adicional.find` → **TypeError**;
- WIP desligado: a tabela "Previsto × Adicional" (`CoberturaEquipe.tsx`, `analise?.adicional.find`) → mesmo TypeError.

O erro acontece no render: o React desmonta a árvore e a **Previsão semanal inteira some**.

## 2. Reprodução (falha antes, passa depois)

- **Unitário** `src/features/previsao/__tests__/coberturaIndisponivelServidor.test.tsx` (rota simulada no `fetch`; o cliente real roda):
  - antes: 3 de 4 falham com `TypeError: Cannot read properties of undefined (reading 'find')` (WIP desligado, WIP ativo, troca de semana);
  - depois: 4/4.
- **Playwright** (ambiente isolado, `C:\dev\Sittech-Correcoes\e2e\cobertura.e2e.ts`), semanas 07/12 (sintética) e **23/11 (igual a PROD: 4 itens, nenhum é o produto único)**:
  - antes: resposta da rota `200 {"ok":true,"indisponivel":true,…}` → `pageerror` "reading 'find'" e o título "Previsão semanal" desaparece;
  - depois (3 rodadas, 3/3 cada): bloco "Cobertura da equipe" mostra **"INDICADOR TEMPORARIAMENTE INDISPONÍVEL PARA PRODUTO COM ROTAS ALTERNATIVAS."**, nenhum erro de página, o resto da tela (Histórico etc.) continua; ao voltar para 26/10 o botão "Analisar cobertura" reaparece;
  - regressão: semana 26/10 (anterior ao produto único) analisa normalmente, antes e depois.

## 3. Correção (mínima, só cliente)

- `src/lib/escala/disparar.ts`: se a resposta for "indisponível" (`ehIndisponivel`, a mesma função do app), devolve a variante `{ ok: true, indisponivel: mensagem }` em vez de fingir que é uma simulação.
- `src/features/previsao/components/CoberturaEquipe.tsx`: nessa variante limpa análise/sugestões (nenhum número, **nunca zero**) e mostra o **mesmo** bloco `cobertura-indisponivel` que já aparece quando a decisão vem dos itens. Trocar de semana/itens volta ao estado normal.

Não mudou: rota, motor, `simularCobertura`, regras de produto único/cutover, permissões, V15 (a rota continua sem devolver valores a quem não vê preço — a resposta "indisponível" não tem valores), arredondamentos.

## 4. PROD (somente leitura, `prod-leitura.ps1`, 03/12)

| Fato | Valor |
|---|---|
| `produto_unico_planejamento_desde` | `"2026-11-09"` (cutover = `null`) → semanas ≥ 09/11 em PLANEJAMENTO |
| Modelos canônicos | Conector 3/4" e Conector 1", cada um com rotas `convencional` + `automatica` (o servidor escolhe um ⇒ `estado.produtoUnico` existe) |
| `wip_modo` | `"ativo"` |
| Semanas ≥ 09/11 e itens previstos | 09/11: 6 (1 é produto único) · 16/11: 8 (1) · **23/11: 4 (0)** · 30/11: 6 (1) |

**Conclusão: o defeito acontece em PROD.** Na semana **23/11** (Caixa Amarela 4x2, Conector 1.1/4", Luva 1.1/2", Plug Macho — nenhum é o produto único)
a tela mostra o botão e o servidor responde "indisponível" → a Previsão cai ao clicar. O mesmo vale para qualquer semana futura sem o Conector.
Nas semanas com o Conector a tela já esconde o bloco (só cairia se o clique acontecesse antes de os modelos carregarem).

## 5. Verificações

| Verificação | Resultado |
|---|---|
| vitest completo | 2.305 ok / 16 falhas = as **14 preexistentes** (8 Produção Real, 4 relatórios, 2 evals) + 2 *timeouts* de 5 s em `lib/escala` (`reprodutibilidade`, `planejadorCorte`) com a máquina carregada; rodados isolados: 42/42 ok |
| vitest dos arquivos afetados (`previsao` novo + `produto-canonico`) | 14 arquivos / 114 testes ok |
| `tsc --noEmit` | 0 erros |
| eslint (3 arquivos tocados) | 1 erro **preexistente** (`react-hooks/set-state-in-effect`, `CoberturaEquipe.tsx:146`, idêntico em `f10e322`); nada novo |
| `next build` | ok (`/previsao` estático) |
| Playwright isolado | antes 3/3 (reproduz a queda) · depois 3/3 em 3 rodadas |

## 6. Ambiente isolado usado

Postgres 16 WSL (`/tmp:55432`), banco **`sittech_e2e_fix`** = cópia de `sittech_e2e` + migrations de segurança 1–3 + **V15-1**
(`20261203120000_seguranca_v15_1_preco_protegido.sql`) + `e2e-previsao/dados-sinteticos.sql` (trava de banco renomeada); PostgREST 54334,
gateway 54324 (cópia de `e2e/ambiente/gateway.mjs` com `PGRST_HOST`), Next dev 3102. Nada tocado nas portas/bancos de outros agentes. Ao final: Next, gateway e PostgREST 54334 desligados; o banco `sittech_e2e_fix` foi mantido para reproduzir (pode ser apagado); o Postgres compartilhado continua ligado.

## 7. Evidências (`C:\dev\Sittech-Correcoes\analisar-cobertura\`)

- `antes-0712-*`, `antes-2311-*`: `01` antes do clique; `02` painel de erros do Next (dev, 3 avisos — inclui o TypeError; o 1º exibido é o aviso preexistente de `<p>` dentro de `<p>`); `03` a tela depois do clique: **"This page couldn’t load"** (a Previsão inteira caiu).
- `depois-0712-*`, `depois-2311-*`: antes do clique; bloco com a mensagem de indicador indisponível e a tela inteira de pé.
- `antes-03-…` / `depois-03-semana-26-10-analise-normal.png`: semana anterior ao produto único, análise normal.
- Testes de interface: `C:\dev\Sittech-Correcoes\e2e\` (`cobertura.e2e.ts`, `rodar.sh`; `ETAPA=antes|depois`).

## 8. Pendências / observações

- Decisão de produto (não alterada aqui): o servidor declara a análise indisponível para a **semana inteira** do produto único, mesmo quando nenhum item usa rotas alternativas; a mensagem exibida é a do servidor ("…PARA PRODUTO COM ROTAS ALTERNATIVAS"). Se o desejado for analisar semanas sem o Conector, é mudança de regra (servidor), fora desta correção.
- Ao integrar com `feat/precision-ui-previsao`: o redesenho não toca `CoberturaEquipe`/`disparar.ts` → sem conflito esperado; o CSS já estiliza `cobertura-indisponivel`.
