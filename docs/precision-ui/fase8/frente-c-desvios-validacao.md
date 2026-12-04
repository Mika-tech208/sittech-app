# Fase 8 — Frente C: Desvios e Validação da previsão

**Data:** 04/12/2026 · **Branch:** `feat/fase8-c-desvios` (worktree `.worktrees/f8-c`), a partir de `release/precision-ui-rc1` `5e6656e`, depois atualizada com a rc1 (merges `2853856` e `b0b8793`: correção de build `601ad04` e Frentes A e B).
**Escopo:** só DEV isolado. Sem push, PR, merge na rc1, deploy, flag ou PROD.

## 1. O que mudou (só apresentação)

### Desvios (`/producao-real/desvios`)
- **Cabeçalho:** a frase "Fila automática de situações que saíram do esperado… nunca um dashboard a mais" saiu do bloco Resumo e virou o subtítulo do `PageHeader` (texto igual).
- **Resumo:** contagem por severidade em `MetricGroup`/`Metric` com `SeverityIndicator` (▲ Crítico, ◆ Atenção, ● Informativo: glifo + texto).
- **Fila de atenção:** `SectionHeader` com a contagem ("56 situações"). Cada card segue a hierarquia pedida:
  1. **Situação:** severidade (glifo + texto), janela ("Semana atual" / "Últimos 28 dias") e "+N efeito(s) relacionado(s)" como etiquetas; o título do motor vira `h3`.
  2. **Recurso ou produto afetado:** rótulo explícito + contexto (`rotuloContexto`). Logo abaixo, "Possíveis fatores".
  3. Botão "Ver evidências"/"Ocultar" com `aria-expanded` e `aria-controls`.
- **Detalhe:** nota "Incidente principal…" no topo. Cada desvio vira uma lista de definições, na ordem **Comparação** (janela, `ref → atual (Δ%)`, magnitude/persistência, justificativa da severidade) → **Evidências relacionadas** → **Impactos** → **Possíveis fatores** → **Confiança**. As **ações** ("Ver na Produtividade"/"Ver em Paradas", "Ver em Funcionários") ficam no rodapé do detalhe.
- **Menos repetição, sem perder informação:**
  - o título do desvio principal não se repete no detalhe (já está no card);
  - a descrição da janela aparece no principal e só volta num efeito se a janela dele for **diferente**;
  - cada ressalva de incerteza ("mesmo contexto e janela — não prova causa", "só métricas já defensáveis — nunca faturamento perdido", "hipóteses para investigação, nunca causa confirmada") aparece, **com o mesmo texto**, na 1ª seção daquele tipo dentro do incidente aberto;
  - "Confiança" continua por desvio, porque é dado de cada um.
- **Linguagem de incerteza preservada:** os títulos e descrições do motor ("Possível restrição operacional…", "Estimativa, não é um gargalo confirmado", "coincidiu com", "vale investigar") são exibidos como vieram. Só muda o separador decimal dos percentuais (ver pt-BR). Nada passou a dizer "gargalo".
- **Estados:** carregando = `LoadingState` (mesmo texto "Carregando…", `role=status`); erro = `Alert` crítico (`role=alert`, mesmo texto do hook); vazio = `EmptyState` ("Nenhum desvio identificado no filtro atual" / "Tudo dentro do esperado, ou amostra insuficiente pra comparar."); sem acesso = `AcessoNegado` do shell (sem mudança).
- **Filtros:** os mesmos 4 seletores, agora com `label htmlFor`/`id` (rótulo acessível).

### Validação da previsão (`/producao-real/validacao-previsao`)
- Texto de abertura → subtítulo do `PageHeader`. Resumo: "Tempo restante desta semana" em destaque ("31,6 h") + faixa dos 6 estados (glifo + texto; rótulos de 1 ou 2 linhas com números na mesma base).
- **Produtos programados:** cada card mostra estado, produto e uma grade de 5 leituras: Previsto, Acabado, Falta, Capacidade teórica restante, Capacidade provável restante.
- **Indicador indisponível, padrão único "—" + motivo curto, nunca 0** (o mesmo da Previsão, Fase 5): componente `ValorIndisponivel`.
  - rotas alternativas → "— rotas alternativas" nas duas capacidades e na projeção; a **mensagem oficial** (texto exato do dono do produto) aparece **uma vez acima da lista** (antes, 1× por card) e na Projeção de cada detalhe; em Recursos, "— rotas alternativas" + a mensagem oficial;
  - capacidade provável sem amostra → "— amostra insuficiente"; projeção sem amostra → "— amostra insuficiente" + a frase original;
  - OEE, déficit, % de uso e horas nulos/infinitos → "—" + motivo (antes "N/A").
  - A indisponibilidade por rotas alternativas **não foi tratada** (só apresentada).
- **Detalhe:** Realizado oficial, Divergência (com "— sinal de conferência, nunca somado ao previsto."), Tempo restante e Restrição teórica em lista de definições; blocos Projeção, Limitação conhecida, Contextos do fator provável, "Restrições observadas (nunca gargalo confirmado)"; as 4 ações no rodapé.
- **Recursos e evidências:** títulos de seção viram `h2`; a tabela ganha papéis ARIA; horas e % em pt-BR; listas em `<ul>`; vazios em `EmptyState` (mesmo texto). "(gargalo)" do motor de capacidade continua igual.

### pt-BR
`src/features/producao-real/apresentacao.ts` (novo): `percentualPtBR` ("96,8%"), `variacaoPtBR` ("+12,3%"), `horasPtBR` ("31,6 h"), todos com `null` para indisponível. Textos prontos dos motores (títulos com `toFixed`) passam por `percentuaisDoTextoPtBR`, que troca **só** o ponto decimal seguido de `%` ("96.8%" → "96,8%"); milhares ("1.234 peças"), nomes ("Luva 1.1/4"") e o resto do texto ficam iguais. O formatador compartilhado `indicadores/format.ts` não foi tocado.

## 2. Arquivos

| Arquivo | Tipo |
|---|---|
| `src/features/producao-real/desvios/DesviosPage.tsx` | **protegido (manifesto), só JSX**: cabeçalho, estados, `SectionHeader`, `htmlFor` |
| `src/features/producao-real/validacao-previsao/ValidacaoPrevisaoPage.tsx` | **protegido (manifesto), só JSX**: cabeçalho, estados, `role=group` nas abas |
| `desvios/components/FilaDesvios.tsx`, `DetalheDesvio.tsx`, `ResumoDesviosCards.tsx` | componentes, só JSX |
| `validacao-previsao/components/ListaProdutosComDetalhe.tsx`, `RecursosEEvidencias.tsx`, `ResumoSemanaCards.tsx` | componentes, só JSX |
| `validacao-previsao/components/estadosVisuais.ts` (novo) | rótulo/glifo/tom dos 6 estados **já calculados** |
| `producao-real/apresentacao.ts`, `producao-real/ValorIndisponivel.tsx` (novos) | formatação e "—" + motivo |
| `producao-real/analise.css` | regras antigas de Desvios/Validação (`:has(...)`) trocadas por blocos `.pxdv-*`/`.pxvp-*` escopados em `.pxan-desvios`/`.pxan-validacao` |
| `producao-real/__tests__/apresentacaoFase8C.test.tsx` (novo) | 8 testes de apresentação |
| `e2e-f8c/` (novo), `tsconfig.json` (exclui `e2e-f8c`) | harness |

**Intocados:** `deteccao.ts`, `prioridade.ts`, `janelas.ts`, `deduplicacao.ts`, `severidade.ts`, `thresholds.ts`, `amostra.ts`, `contexto.ts`, `estado.ts`, `capacidade*.ts`, `evidencias.ts`, hooks, consultas, permissões, `indicadores/format.ts`, `IndicadorIndisponivel` e a mensagem oficial. Dos 755 arquivos do manifesto, **2 tocados** (as duas páginas, só JSX), os demais iguais à rc1.

## 3. Verificação (números reais)

Ambiente: Postgres 16 do WSL, banco `sittech_e2e_f8c` (cópia de `sittech_e2e_integ_modelo` + perfil sintético `histprev`); PostgREST 54333; gateway 54323; Next dev 3101 (`--webpack`, porque o Turbopack não aceita `node_modules` em junção); relógio do navegador fixo em 01/12/2026 10:30; 1440×900. Perfis: admin, historico (sem preço), histprev, operador (sem acesso).

| Verificação | Resultado |
|---|---|
| **ANTES × DEPOIS de conteúdo** (`semantico.e2e.ts`): 2 telas × 4 perfis, **83 estados** (inicial, 6 tipos, 3 severidades, produto, máquina, filtro combinado, 6 incidentes abertos (3 primeiros por chave estável + 3 com efeitos), navegação para Paradas/Desvios, 2 abas, 5 detalhes da Validação, acesso negado). Estrutura canônica (severidade, título, contexto, janela, nº de efeitos, fatores; comparação, magnitude, justificativa, evidências, impactos, fatores, confiança, ações; estados, leituras e detalhes da Validação; botões, seletores, URL) | **8/8 IDÊNTICO** contra as 3 rodadas do ANTES. Mesmos desvios, **mesma ordem**, mesma severidade. Nenhum estado precisou da classificação "ORDEM" |
| **Rede** (mesmo teste): método + URL + corpo + status + SHA-256 da resposta de cada chamada ao gateway | **254 requisições, idênticas** às do ANTES nos 8 casos |
| Frases de incerteza presentes (lista no harness) | iguais ao ANTES em todos os estados |
| **Console** | 0 erros no ANTES e 0 no DEPOIS |
| Interação (`interacao.e2e.ts`) | **15/15**: sem rolagem horizontal em 1920/1366/1024/768/390 (Desvios com detalhe aberto, Validação com detalhe aberto e aba Recursos); toque 768×1024 com filtros, abas e botões ≥ 44 px; **contraste ≥ 4,5:1** em claro e escuro (lista de 41 seletores, incluindo os novos; mede os que existem em cada tela); teclado: Tab até "Ver evidências", foco visível, Enter abre (`aria-expanded`), Tab chega às ações do detalhe; Enter em "Ver detalhe"; filtros com rótulo acessível |
| Testes novos de apresentação | **8/8** (indisponível "—" + motivo e nunca 0; mensagem oficial; pt-BR; ordem/severidade; "Possível restrição" mantida; ressalvas 1× por incidente; evidências e confiança completas; vazio) |
| vitest completo | **14 falhas / 2.568 passam / 1 ignorado (2.583)**: as 14 conhecidas (relatórios 4, evals 2, desvios 1, funcionários 2, validação 4, visão geral 1); nenhuma expectativa alterada |
| Golden (cópia temporária de `src/__golden__`, `CI=true`) | 6 arquivos, **74/74**; cópia removida |
| `tsc --noEmit` (após `next typegen`) | **0 erros** |
| `next build` | **ok**, 43 páginas, as 2 rotas estáticas. Rodado com `turbopack.root` temporário (a junção de `node_modules` aponta para fora do worktree) e com as 2 variáveis públicas do ambiente local; `next.config.ts` restaurado, nada disso entrou no commit |

### Referências (justificativa)
- As referências de `e2e-f8c/referencia/semantico/r1–r3` foram gravadas **uma vez**, sobre a rc1 `5e6656e` sem mudança, antes da primeira edição. Nenhuma foi regravada.
- Dois ajustes no **harness**, não nas referências: (1) `trim()` no texto do estado vazio, aplicado aos dois lados; (2) depois de "Ver em Paradas", esperar a tela de destino terminar de carregar (a captura pegava "Carregando…" de Paradas).
- O antigo `estado.e2e.ts` (comparação de texto bruto) não serve para esta frente: os rótulos mudam de propósito. Foi substituído pela comparação canônica acima, com um parser para a marcação antiga e outro para a nova.

## 4. Capturas (`C:\dev\Sittech-Fase8\C-desvios-validacao\antes\` e `\depois\`, mesmos nomes)
1. `01-desvios-fila-1920-claro.png`
2. `02-desvios-evidencias-1366-claro.png` (incidente com 3 efeitos)
3. `03-desvios-evidencias-tablet-768-claro.png`
4. `04-desvios-evidencias-1366-escuro.png`
5. `05-validacao-indisponivel-detalhe-1366-claro.png` (estado indisponível por rotas alternativas)
6. `06-validacao-recursos-1920-escuro.png`
7. `07-desvios-celular-390-claro.png`

## 5. Riscos e pendências
- **Textos dos motores:** só o decimal dos percentuais é convertido na exibição. Se um nome de produto tiver "x.y%", também viraria "x,y%" (mesmo valor, só a grafia). Hoje nenhum nome tem.
- O banco de teste só tem itens da Validação com rotas alternativas ou concluídos. Os casos "amostra insuficiente", projeção estimada, OEE e % de uso com valor ficaram cobertos só pelos testes de componente, não pelo e2e.
- A ordem de empates da fila continua dependendo da ordem das linhas das RPCs (achado da Fase 7, §6). Nesta rodada as 3 gravações do ANTES e o DEPOIS coincidiram.
- `percentualPtBR` é parecido com `formatarPercentualBR` da Visão geral (Frente A), mas devolve `null` para indisponível. Dá para unificar depois.
- A rc1 trouxe uma linha `=======` solta no `analise.css` (resto de mescla). A própria rc1 já corrigiu; nesta branch não sobrou nenhuma.

## 6. Reprodução
`wsl bash e2e-f8c/banco.sh`; `wsl bash e2e-f8c/pgrst.sh`; gateway (no fase0) `GW_PORTA=54323 PGRST_PORTA=54333 PGRST_HOST=<ip-wsl> node e2e/ambiente/gateway.mjs`; `next dev --webpack -p 3101` com `.env.development.local` apontando para 54323; `bash e2e-f8c/pw.sh login|semantico|interacao|capturas [antes|depois]` (`E2E_RODADA=rN` para gravar uma rodada do ANTES).
Encerrados ao final: Next 3101, gateway 54323, PostgREST 54333. `.env.development.local` e `.next` do worktree apagados. Banco `sittech_e2e_f8c` mantido para reprodução.

## 7. GO / NO-GO
**GO para revisão humana em DEV** (mescla na rc1 depois da aprovação visual). Conteúdo, ordem, severidade, rede e perfis iguais ao ANTES; motores, severidade e detecção intocados; acessibilidade, contraste e responsividade verificados. **Não** é GO para PROD sem essa revisão e sem o fluxo normal de publicação.
