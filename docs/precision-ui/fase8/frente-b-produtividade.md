# Fase 8 — Frente B: Produtividade (Resumo geral) — hierarquia e uso do espaço

**Data:** 04/12/2026 · **Branch:** `feat/fase8-b-produtividade` (worktree `.worktrees/f8-b`), a partir de `release/precision-ui-rc1` `5e6656e`.
**Escopo:** só DEV isolado. Sem push, PR, merge, deploy, flag ou PROD.

## 1. O que mudou

Tela: `/producao-real/indicadores` (menu "Produtividade", título "Indicadores de Produção", mantido). Só a aba **Resumo geral** foi reorganizada; as outras 7 abas, filtros, tabelas, detalhamentos e a Economia estão idênticas.

Antes: uma coluna única — total acabado em verde, lista por produto, total processado, lista, e só no fim uma faixa de 10 leituras soltas (OEE era a 5ª).

Depois: 4 blocos, cada um respondendo a uma pergunta, nesta ordem de leitura:

| Bloco | Pergunta | Indicadores existentes (mesmo formatador, mesmo texto) |
|---|---|---|
| **Produção acabada** (marcador verde, número herói) | quanto foi produzido | total "N peças" + ressalva "somente da última etapa" + Por produto |
| **Eficiência** | qual a eficiência / qualidade | OEE (destaque), Performance, Disponibilidade (períodos apontados), Qualidade; "Base de cálculo": Períodos produtivos, "Sem produção" (registro explícito) |
| **Perdas operacionais** | quanto tempo/produção se perdeu | Minutos de parada (destaque), Quantidade de paradas, Capacidade perdida (peças), Refugo |
| **Produção processada (volume operacional)** | volume das máquinas | "N peças (bruto)" menor e cinza, placa sem fundo com filete tracejado (nunca parece produto acabado) + texto de ressalva + Por produto (2 colunas quando há espaço) |

Rodapé: a ressalva metodológica de Disponibilidade/OEE e "Sem produção" (texto idêntico, sempre visível) e o bloco **"Onde olhar a seguir"** com 3 atalhos — "Detalhar por máquina", "Detalhar por produto", "Ver motivos de parada" — que só trocam para a aba correspondente (mesmo `setVisao` das abas). É a resposta a "quais recursos precisam de atenção" **sem** criar ranking, limiar ou KPI: o resumo continua agregado e o atalho leva ao detalhamento que já existe.

Grade por largura do contêiner (a barra lateral muda o espaço útil): < 640 px 1 coluna; 640–1179 px 2 colunas (Acabada alta à esquerda, Eficiência/Perdas à direita, Processada na largura toda); ≥ 1180 px 3 colunas (Acabada | Eficiência | Perdas; Processada sob as duas). Em 1920 e 1366 a primeira dobra mostra os 3 blocos principais lado a lado.

Consistência (Frente A): cabeçalho `PageHeader` (já existia), números tabulares Archivo, `Metric`/`SectionHeader`/`Button`/`LoadingState` do Precision UI (nenhum componente novo de DS), carregamento com `role="status"` (mesmo texto "Carregando…"), erro com `role="alert"`, **"N/A" nunca vira zero** e agora vem com a explicação "Sem base no período/filtro para calcular.". Sem tom bom/ruim nos indicadores (não há limiar definido pelo negócio). Toque: botões de data (limpar/calendário) do filtro passam a ter 44 px de altura nesta tela e, no celular, as datas ocupam a linha toda (antes a data aparecia cortada).

### Arquivos

| Arquivo | Classe no manifesto | Mudança |
|---|---|---|
| `src/features/producao-real/indicadores/components/ResumoCards.tsx` | apresentação pura | novo arranjo (mesmos dados, rótulos e formatadores); prop opcional `onAbrirVisao` |
| `src/features/producao-real/indicadores/IndicadoresProducaoPage.tsx` | **MISTO forte** — só JSX | 4 linhas: import `LoadingState`; `role="alert"` no erro; `LoadingState` no lugar do `div` "Carregando…"; `onAbrirVisao={setVisao}`. Hash `21655dcc…` → `99da2641…` |
| `src/features/producao-real/analise.css` | fora do manifesto | bloco "Fase 8 / Frente B" (`.pxr-*`, escopado em `[data-ui="precision"].pxan-root`) |
| `e2e-producao/f8b/*` | harness (excluído do tsconfig pela pasta) | testes desta frente |

Nenhum hook, `useMemo`, cálculo, motor, formatador (`format.ts`), consulta, permissão ou teste protegido mudou: `git diff 5e6656e -- src/lib src/hooks src/app supabase …/calculations.ts …/economico.ts …/format.ts` = vazio.

## 2. Preservação — resultados (números reais)

Ambiente: Postgres 16 do WSL, banco `sittech_e2e_f8b` (cópia de `sittech_e2e_integ_modelo`, anonimizado, + perfil sintético `histprev`); PostgREST 54331; gateway 54321; `next dev --webpack` 3100; relógio do navegador fixo em 01/12/2026 10:30; viewport 1440×900.
Perfis: **admin** (tudo, com Financeiro e preço), **historico** (Histórico + Apontamento, sem Financeiro e sem preço), **histprev** (Histórico + Previsão, vê preço, sem Financeiro), **operador** (sem permissão de Produtividade).

| Verificação | Resultado |
|---|---|
| Conteúdo ANTES (rc1 5e6656e, 3 rodadas) × DEPOIS, 28 estados por perfil (8 abas, linha aberta em Economia/Máquinas/Produtos/Operações/Funcionários/Pareto, modo privado no Resumo e na Economia, filtro máquina, máquina+produto, Limpar, Filtrar, filtros fechado/aberto, URL com período sem dados, URL de 30 dias + Economia + Evolução) | **admin, historico, histprev: 17 idênticos + 11 REORGANIZADO, 0 diferenças; operador: "Acesso restrito" idêntico.** REORGANIZADO = todos os textos/números do ANTES presentes com a mesma contagem, cada rótulo de indicador seguido do mesmo valor, mesmos botões/selects/R$/URL; acréscimos só os 5 títulos fixos, 3 atalhos e a frase de N/A (5× no período sem dados) |
| Rede (todas as chamadas REST/RPC do roteiro: método, caminho, parâmetros, corpo) | **idêntica nos 4 perfis**: 104 (admin), 110 (historico), 110 (histprev), 32 (operador) |
| Perfis | historico vê o Resumo sem nenhum "R$" igual ao antes; contagem de "R$" por estado igual ao antes nos 4 perfis |
| Interação (`interacao.e2e.ts`) | **7/7**: sem rolagem horizontal da página em 1920/1366/1024/768/390 (Resumo, Máquinas, Economia); toque 768×1024 e 390×844: 0 botões/campos < 44 px; contraste ≥ 4,5:1 de **todo** texto visível do Resumo em claro e escuro; teclado: ordem filtros → Filtrar → Limpar → 8 abas → 3 atalhos, foco visível (≥ 2 px) em todos, Enter troca aba e atalho; console: 0 erros (admin claro e historico escuro, 8 abas) |
| `tsc --noEmit` | 0 erros |
| eslint (2 arquivos tocados) | 1 erro **pré-existente** (`react-hooks/set-state-in-effect`, efeito `jaBuscouUmaVez`), o mesmo da Fase 7 |
| vitest completo | **14 falhas / 2.575** (2.560 ok, 1 pulado): as 14 conhecidas (arquivo 4, evals 2, desvios 1, funcionarios 2, validacaoPrevisao 4, visaoGeral 1). Sem mudança |
| Golden (cópia temporária de `src/__golden__` do fase0, `CI=true`) | 6 arquivos, **74/74**, SHA-256 dos `.snap` idênticos; cópia removida |
| `next build --webpack` | **falha na base rc1** (ver §4.1). Com a duplicação de imports de `SittechApp.tsx` removida só na cópia de trabalho (revertida em seguida, não commitada): compila, 43 páginas, `/producao-real/indicadores` estática |

### Justificativas do harness (nenhuma referência regravada)

- A referência ANTES foi gravada uma vez (3 rodadas) sobre o código de rc1, antes de qualquer mudança; não foi regravada.
- O harness novo (`e2e-producao/f8b/`) é uma cópia adaptada do da Fase 7 com: (a) regra REORGANIZADO só para estados com o Resumo geral (a ordem dos blocos mudou por design); (b) captura de rede. Duas correções feitas no próprio harness **antes** de aceitar resultados: o texto dos 3 atalhos entra no multiconjunto esperado (os botões também são texto do conteúdo); o teste de teclado ignora o indicador do `next dev` (`NEXTJS-PORTAL`, só existe em DEV).
- Uma execução teve 112 × 110 chamadas no perfil histprev (2 leituras extras de `usuarios` do próprio login, sessão perto de renovar); após novo login a rede ficou idêntica nos 4 perfis. Não envolve esta tela.
- Instabilidades pré-existentes já registradas na Fase 7 continuam (detalhe aberto da Economia e "Receita/peça" variando entre rodadas do ANTES); cobertas pelas 3 rodadas, nenhuma diferença no DEPOIS.

## 3. Capturas (`C:\dev\Sittech-Fase8\B-produtividade\antes\` e `…\depois\`, mesmos dados e relógio)

1. `01-resumo-1920-claro-admin.png` 2. `02-resumo-1366-claro-admin.png` 3. `03-resumo-tablet-768-claro-admin.png` 4. `04-resumo-celular-390-claro-admin.png` 5. `05-resumo-1920-escuro-admin.png` 6. `06-resumo-1366-claro-perfil-sem-financeiro.png` 7. `07-acesso-restrito-1366-claro-operador.png` 8. `08-maquinas-1920-escuro-admin.png` (aba não reorganizada, para comparação).

## 4. Riscos e pendências

1. **Build da rc1 quebrado (pré-existente, fora desta frente):** `src/features/legacy/SittechApp.tsx` tem `import { PrecisionRoot }` e `import { archivo }` duplicados (linhas 66–67 × 79–80), vindos da mescla das Frentes C e D em `5e6656e`. O `tsc` aceita, o webpack não. Correção de 2 linhas na rc1 (dono da integração), não feita aqui para não tocar em arquivo MISTO de outra frente.
2. **Percentuais com ponto** ("106.1%"): vêm de `format.ts` (protegido, usado também nas tabelas e na Evolução). Passar a "106,1%" é decisão de apresentação a tomar para a tela toda; não alterado.
3. **"N/A" mantido** (convenção do DS, `NOT_AVAILABLE`, e de todas as tabelas da tela) em vez de "—"; agora com explicação. Se o padrão da Fase 8 for "—", trocar exige mexer no formatador protegido.
4. **Atalhos "Onde olhar a seguir"** são ação nova de navegação (não KPI). Se o negócio preferir sem atalhos, basta não passar `onAbrirVisao` (o bloco some).
5. O Resumo não aponta *quais* máquinas pioram (exigiria ordenação/limiar novos — proibidos nesta fase). Decisão de negócio: definir critério antes de qualquer "ranking de atenção".
6. Tablet real na fábrica não testado (só emulação 768×1024 com toque).

## 5. Reprodução

`wsl bash e2e-producao/f8b/banco.sh`; `wsl bash e2e-producao/f8b/pgrst.sh`; gateway `GW_PORTA=54321 PGRST_PORTA=54331 PGRST_HOST=<ip-wsl> node e2e/ambiente/gateway.mjs` (no fase0); `.env.development.local` copiado do fase0 (aponta para 54321); `npx next dev --webpack -p 3100 -H 127.0.0.1` (o Turbopack não aceita `node_modules` como junção); `bash e2e-producao/f8b/pw.sh login|estado|interacao|capturas [antes|depois]`.
Encerrados ao final: Next 3100, gateway 54321, PostgREST 54331 (config com segredo removida). `.next` apagado. Banco `sittech_e2e_f8b` mantido para reprodução.

## 6. GO / NO-GO (DEV)

**GO para revisão visual humana** da reorganização do Resumo geral em DEV: conteúdo, valores, rede e permissões idênticos ao ANTES nos 4 perfis; nenhuma lógica protegida alterada. Integração na rc1 depende de corrigir antes o build (§4.1). **Não** é GO para PROD sem revisão e fluxo normal de publicação.
