# Fase 9, Frentes G, H e F2 visual: refinos de interface (04/12/2026)

**Base:** `release/precision-ui-rc1` (código `dfd682b`, docs `c44e6da`). **Branch local:** `feat/fase9-refinos` (worktree `.worktrees/f9-refinos`), commit `cd397ba`.
**Ambiente:** só local. Postgres do WSL (`/tmp:55432`), bancos `sittech_f9_ui_*` (cópias de `sittech_e2e_integ_modelo` + sementes sintéticas, **já apagados**), PostgREST 54332, gateway 54322, `next dev --webpack` na porta 3103 (servidores encerrados no fim).
**Nada em PROD.** Nenhum push, merge, PR, deploy, flag, migration ou alteração de banco. Nenhuma referência de teste regravada. Visual aprovado mantido: **sem redesign**.

## Resumo para o Mikael

| Item | O que mudou na tela | Resultado |
|---|---|---|
| G1, confirmação ao excluir | As 8 exclusões agora pedem confirmação, com o nome do registro e o que acontece. "Excluir" continua excluindo de verdade | Feito e testado: cancelar não grava; confirmar grava **igual a antes**; duplo clique grava **uma vez**; falha mostra mensagem clara e "Nada foi excluído" |
| G2, números em pt-BR | Percentuais e horas com vírgula ("79,4%", "2.684,7h", "1,5k") | Feito. Mesma precisão; prova de equivalência em 5.000+ valores nos 2 arquivos protegidos |
| G3, atalhos da Produtividade | Os 3 atalhos do Resumo já funcionavam (mesma permissão, mesmos filtros). Ajuste: o foco vai para a aba aberta | Feito |
| G4, toque (tablet/celular) | Áreas de toque de 44 px em Capacidade, Faturamento, BI, Visão geral e Previsão | Alvos reais < 44 px: **Capacidade 17 → 0, Faturamento 25 → 0, BI 22 → 0**, Visão geral 15/10 → 7/7, Previsão 24/23 → 7/7 (os 7 restantes da Previsão são falso alarme do medidor; ver §2.4) |
| F2, desempate nas listas | Paradas, Funcionários e Validação com ordem estável quando há empate | Feito só na **exibição**. Ordens dentro de motores (Desvios, Pareto acumulado, cobertura) **não mexidas**, só listadas |
| H1, mês parcial | Início e BI deixam claro que o mês atual é **parcial** e que a comparação é "parcial × mês completo" | Feito |
| H2, gráficos | Todos os valores mantidos (margem até −750%). Legendas padronizadas, ordem da legenda igual à das séries, custos em cor própria, nota quando a margem passa de ±100% | Feito |
| H3, zero × sem base | "—" com o motivo onde antes aparecia "R$ 0,00" sem base (semana sem previsão, ponto de equilíbrio sem custos, custo/hora sem horas) | Feito. Casos de **permissão** ficaram com `sec/v15-ajustes` (só registrados) |
| H4, "faltavam/faltam" | "faltam R$ X no mês em andamento" no mês atual | Feito, sem mudar cálculo |

**Recomendação: GO para revisão e homologação**, como branch separada (só interface), depois do rc1. Detalhes na §8.

---

## 1. Objetivo

Fazer os ajustes finos de interface pedidos na Fase 9 (G1–G4, H1–H4 e o desempate visual da F2), **sem** mexer em motor, fórmula, permissão, dado, contrato de API ou visual aprovado.

## 2. O que foi executado e corrigido

### 2.1 G1: confirmação nas 8 exclusões

Criei um único componente, `ConfirmarAcao`, que reaproveita o diálogo, os botões e o alerta do Precision UI (o mesmo padrão dos modais da Escala). Ele não decide nem grava nada: recebe **a mesma função** que o botão "Excluir" chamava antes.

- Foco inicial em **Cancelar**: um Enter sem querer não exclui.
- Cancelar, Esc ou clique fora: nada é chamado.
- Confirmar: chama a exclusão **uma vez**. O botão trava enquanto grava, e o duplo clique não dispara duas gravações.
- Se a gravação falhar, o diálogo continua aberto com a mensagem que a tela já tinha, mais "Nada foi excluído". O diálogo nunca diz que excluiu quando não excluiu.

| Tela | Registro | O que o diálogo diz |
|---|---|---|
| Produtos | produto | Apagado de vez. Se já foi usado (previsão, apontamento ou escala), o sistema recusa e nada é apagado: use Pausar |
| Máquinas | máquina | Igual, para máquina (usada em produto ou previsão) |
| Previsão semanal | item previsto | Nome, quantidade e semana |
| Previsão semanal | item realizado | Nome e semana |
| Custos mensais | custo fixo | Nome e valor (o valor fica oculto no modo privado) |
| Custos mensais | custo pontual | Nome, valor e data |
| Faturamento | lançamento | Nome, valor e data |
| Apontamento simplificado | apontamento extra | Só tira do rascunho (nada é gravado até salvar) |

Os botões ✕ de Máquinas e do item realizado ganharam nome acessível ("Excluir <nome>").

### 2.2 G2: pt-BR

- **Arquivos protegidos** `src/features/producao-real/indicadores/format.ts` (`formatarPercentualIndicador`) e `src/lib/performance.ts` (`formatarPerformancePct`): só troquei o ponto pela vírgula **depois** do mesmo `toFixed(1)`. Prova: teste `formatoPtBRFase9.test.ts` compara a saída nova com a antiga em mais de 5.000 valores (negativos, zero, inteiros, meio-termo de arredondamento, grandes), e o resultado é sempre igual, trocando só o separador.
- Telas: Início, Faturamento, BI (tooltip, eixos "1,5k" e "−750%"), Custo/hora (horas), Previsão (itens, programação, % concluído), apontamentos (quantidades com milhar). Usei os auxiliares que já existiam (`fixoBR`, `numeroBR`), que fazem o mesmo `toFixed` e só trocam a pontuação.

### 2.3 G3: atalhos da Produtividade

Conferi os 3 atalhos do Resumo geral: só trocam de aba, dentro da mesma página, com a mesma permissão (`producao_real_historico`) e os mesmos filtros. Não buscam dado novo nem calculam nada. O único ajuste foi o foco: ele vai para a aba que abriu, para quem usa teclado ou leitor de tela não ficar "perdido".

### 2.4 G4: toque

Só em tela de toque (`pointer: coarse`), com o token `--px-touch-target` (44 px) que já existia. Em mouse/desktop, nada muda.

Medição do **alvo real** (o ponto que recebe o toque, a ±21 px do centro), admin, 768×1024 e 390×844:

| Tela | ANTES (rc1) | DEPOIS |
|---|---|---|
| Capacidade | 17 / 17 | **0 / 0** |
| Faturamento | 25 / 25 | **0 / 0** |
| BI | 22 / 22 | **0 / 0** |
| Visão geral | 15 / 10 | 7 / 7 |
| Previsão | 24 / 23 | 7 / 7 |
| Custos, Início | 1 / 1 (menu "inteligência") | **0 / 0** |

O que sobra, e por quê:
- **Previsão, 7:** as caixas de seleção dos dias (16 px) ficam dentro de um rótulo que agora tem 44 px de altura e é inteiro clicável. O medidor testa um ponto 21 px à esquerda da caixinha, que cai fora do rótulo, porque a caixinha fica na borda. O toque real funciona: **falso alarme do medidor**.
- **Visão geral, 7:** 6 selos "Estimativa indisponível" (24 px) e 1 botão de linha ("Pino"). O selo ganhou 44 px de área para cima, mas para baixo a área encosta na linha da tabela, e ali o toque abre a linha (ação segura, que não grava nada). O botão "Pino" já cobre a linha inteira. Fica como acabamento futuro: aumentar o selo exigiria mexer na altura das linhas da tabela, ou seja, em layout.

### 2.5 F2: desempate determinístico só na exibição

Onde a lista é ordenada **só para mostrar**, a ordenação agora trabalha numa cópia (antes, em um caso, mudava a lista recebida) e, em caso de empate, usa um segundo critério fixo (nome, depois id):
- **Paradas:** detalhamento, Pareto (seletor e indicadores), recorrência, "sem produção", análise por recurso.
- **Funcionários (produção):** lista e detalhe por contexto.
- **Validação da previsão:** recursos e evidências.

**Ficaram dentro de motores, só listados e não mexidos:** `desvios/prioridade.ts:29`, `desvios/deteccao.ts:80`, `desvios/deduplicacao.ts:59` (ordem de Desvios), `paradas/calculations.ts:377` (Pareto acumulado), 463, 554, 601, 807 e `funcionarios/cobertura.ts:40`. Mexer nesses pontos mudaria a ordem calculada (e, no Pareto, o acumulado), por isso precisa de decisão à parte.

### 2.6 H1–H4: financeiro

- **H1, parcial:** no Início, o lucro mostra "margem de X (parcial) · ▼ Y parcial × Nov/26 completo" e o bruto, "▼ Y parcial × Nov/26 completo". No BI: "margem média … · inclui o mês parcial" e "Dez/26 (parcial)" em melhor/pior mês.
- **H2, gráficos:** nenhum valor removido. O eixo da margem continua até −750%. Quando alguma margem passa de ±100%, o gráfico fica mais alto e aparece uma nota com os meses e os valores exatos. As legendas foram padronizadas: "prejuízo (margem abaixo de 0%)", "margem de 0% a menos de 20%", "margem de 20% ou mais". A ordem da legenda passou a ser a ordem das séries (antes o gráfico ordenava por valor). Faturamento, lucro e custos ficaram com cores distintas: custo de funcionários em ocre e custo fixo em cinza neutro.
- **H3, zero × sem base:** "—" com o motivo, nunca "R$ 0,00" sem base, em: previsto/realizado/equilíbrio da semana sem previsão; ponto de equilíbrio sem custos cadastrados ou com erro de carga; custo/hora da empresa sem horas produtivas; custo médio por funcionário sem funcionários ativos. Quando há base, o valor é exatamente o de antes.
- **H4:** no mês em andamento, "faltam R$ X no mês em andamento" (antes "faltavam"). Sem mudança de cálculo.

**Sobreposição com `sec/v15-ajustes` (permissão):** os casos "custo R$ 0,00" e "margem 100%" para perfis **sem Financeiro** são dessa branch e **não foram reimplementados aqui**. As duas branches mexem em `SittechApp.tsx` (Início e BI), então quem integrar a segunda precisa resolver o conflito à mão, mantendo as duas regras: a de permissão (v15) e a de "sem base" (esta).

## 3. Testes (números reais)

| Verificação | Resultado |
|---|---|
| `next typegen` + `tsc --noEmit` | 0 erros |
| ESLint nos 25 arquivos de código alterados ou novos | 11 problemas (5 erros, 6 avisos) **antes e depois**: 0 novos, todos preexistentes |
| Vitest completo | **2.591 testes: 2.576 ok, 14 falhas, 1 pulado.** As 14 falhas são exatamente as preexistentes (6 arquivos; mesmas da base). Antes: 2.583 testes (2.568 ok, 14 falhas, 1 pulado); +8 testes novos, todos ok. Uma 15ª falha apareceu na 1ª rodada (régua de DOM de `ItensPrevistos`) e foi tratada; ver abaixo |
| Testes novos | `confirmarAcao.test.tsx` 5/5 (nome e consequência com foco no Cancelar; cancelar/Esc; duplo clique = 1 chamada; falha por `false`; falha por erro); `formatoPtBRFase9.test.ts` 3/3 (as 2 funções protegidas × 5.000+ valores, mais exemplos) |
| Golden | **73/74.** A única diferença está no grupo "textos formatados (separados dos números)" da produção: "0.0%" → "0,0%", "97.0%" → "97,0%", "112.2%" → "112,2%", "100.0%" → "100,0%" (G2, pretendida). **Todos os números do golden passam.** A referência do golden **não foi regravada**: ela fica no worktree `precision-ui-fase0`, e regravá-la é decisão do dono (ver Pendências) |
| `next build --webpack` | OK (`exit 0`), com URL/chave **fictícias** do Supabase local só na linha de comando (o worktree não tem `.env.local`; nada gravado em arquivo) |

### 3.1 Harnesses e2e (mesmo banco sintético, ANTES = rc1, DEPOIS = esta branch)

| Harness | DEPOIS | Diferenças × ANTES e classificação |
|---|---|---|
| financeiro login | 6/6 | nenhuma |
| financeiro **gravações** | 1/3 aprovado; as 2 reprovações são só de **tela** | **As 21 comparações de banco (00 a 20) são idênticas ao ANTES**: as gravações não mudaram. Telas: vírgula decimal (G2) |
| financeiro conteúdo | 16/26 | 10 com diferença, todas pretendidas: vírgula (G2), "parcial × Nov/26 completo" e "faltam … no mês em andamento" (H1/H4), "—" no lugar de "R$ 0,00" na semana sem previsão (H3), legendas e ordem da legenda (H2), eixo "1,5k" (G2), horas "2.684,7h" (G2) |
| financeiro fase8 (Frente E) | 37/45 | As 8 reprovações são o mesmo Início em 4 larguras × 2 temas, com as **mesmas 3 linhas**: vírgula + parcial (H1) + "faltam" (H4) |
| toque (novo) | 1/1 | Ver §2.4 |
| confirmação (novo) | 5/5 | Custos (fixo e pontual), Faturamento, Produtos e Máquinas (recusa real do banco), item da Previsão. Cancelar e Esc: 0 gravações. Falha simulada (500): mensagem clara, nada gravado. Duplo clique: 1 gravação. Registro some |
| Máquinas (fase8-d) | login 4/4, estado 7/7, gravações 17/17; comparar ANTES × DEPOIS 48/50 | **Banco idêntico nos 17 fluxos.** 07 (excluir máquina em uso): mesma chamada DELETE → 409, mesma mensagem; a tela agora mostra o diálogo com a recusa (G1, pretendido). 04 (pausar/retomar): mesmas 4 chamadas, mesmo banco e mesma tela; só a ordem entre o PATCH e o `/api/escala/processar` (disparado em segundo plano) variou: diferença de tempo, não do código |
| Produção, estado (`e2e-producao`) | comparado com a referência gravada no ANTES | 7 telas idênticas; Paradas e Funcionários com **as mesmas linhas, só em outra ordem** (desempate F2) + vírgula; Produtividade só vírgula. Duas variações que **já aconteciam no ANTES** (aparecem também na rodada r1 da Fase 7): o preço exibido de um produto sem produção e a ordem de duas operações na Economia. Desvios: o mesmo erro do roteiro de teste (`evaluateAll` em nulo) no ANTES e no DEPOIS (defeito do harness, preexistente) |
| Produtividade (f8b) | login 4/4, estado comparado com o ANTES | 3 perfis: **só vírgula**; o operador e as 4 listas de rede: idênticos |
| Desvios e Validação (f8c, semântico) | 7/8 | Estados de tela **idênticos ao ANTES** nos 8 casos. Só mudou o "hash" da resposta de 2 consultas do servidor (`obter_indicadores_producao`, `obter_paradas_producao`), com a mesma requisição e o mesmo banco: varia de uma execução para outra, porque a resposta vem sem ordem fixa (o frontend não influi na resposta). A reprovação × as rodadas da Fase 8 (ordem das evidências) também aparece igual no ANTES |
| Produtos | 10/10 | O teste "excluir: sem confirmação (como hoje)" foi **ajustado** para confirmar no diálogo (G1). A mensagem de recusa e o resultado no banco continuam os mesmos |
| Previsão | previsão 8/21, tabela 9/9 | Os 8/21 são o mesmo número da homologação global (régua "main sem redesign"). As 13 reprovações, linha a linha: **só vírgula decimal** (blocos dias, status, itens e resultado; 0 linhas fora disso). "Dias" já era a diferença PV8 conhecida; status/itens/resultado são o G2 desta frente. Gravações (criar, editar, encerrar, excluir) **idênticas à base**, com a confirmação nova no roteiro |

**Régua de DOM atualizada (uma, com justificativa):** `src/features/previsao/__tests__/__snapshots__/tabelaIntegradaBase.test.tsx.snap`, componente protegido `ItensPrevistos`. A diferença é **só** a vírgula em 3 números: "49.0%" → "49,0%", "50.0h" → "50,0h", "102.0h" → "102,0h" (G2). O resto do DOM está idêntico (1 linha alterada no arquivo).

**Referências:** nenhuma outra referência existente foi regravada. As do ANTES desta frente foram gravadas em pastas novas (`f9antes`; financeiro em `C:\dev\Sittech-Fase9\refinos\ref-financeiro`).

**Ajustes de roteiro (com justificativa):**
- `e2e-financeiro/gravacoes.e2e.ts` e `e2e-fase8-d/gravacoes.e2e.ts`: `confirmarSeHouver` depois de clicar em Excluir. Sem diálogo (ANTES), não faz nada; com diálogo (DEPOIS), confirma. O mesmo roteiro roda nas duas versões.
- `e2e-produtos/produtos.e2e.ts`, `e2e-previsao/previsao.e2e.ts` e `e2e-previsao/tabela.e2e.ts`: confirmar no diálogo depois de "Excluir" (G1). As verificações de banco e de mensagem não mudaram.
- `e2e-financeiro/comum.ts`: duas opções **desligadas por padrão**. `E2E_PASTA_DEPOIS` guarda o obtido, para classificar as diferenças. `E2E_TELA_SOFT` deixa só as comparações de **tela** "suaves": o teste continua reprovado, mas vai até o fim, para que as comparações de **banco** seguintes não herdem um roteiro interrompido. O banco continua estrito.
- `e2e-producao/f8b/comum.ts` e `e2e-f8c/semantico.e2e.ts`: porta do gateway lida de `E2E_GATEWAY`, com o mesmo padrão de antes.

### 3.2 Capturas (poucas)

Ficam em `C:\dev\Sittech-Fase9\refinos\capturas\`, todas do banco sintético: Início, BI e Capacidade a 390 px (antes e depois), mais o diálogo de confirmação (depois).

## 4. Arquivos

- **Novo:** `src/components/shared/ConfirmarAcao.tsx`.
- **Telas (só apresentação):** `ProdutosPage.tsx`, `MaquinasPage.tsx`, `PrevisaoSemanalPage.tsx`, `ItensPrevistos.tsx`, `StatusProgramacao.tsx`, `legacy/SittechApp.tsx`, `CustoHoraPage.tsx`, `financeiro-ui/graficos.tsx`, `PassoApontamentos.tsx`, `ApontamentosRealizadosPage.tsx`, `ApontamentoModal.tsx`, `RegularizacaoHistoricaModal.tsx`, `IndicadoresProducaoPage.tsx` e os 9 componentes de lista da F2.
- **Protegidos (prova de equivalência):** `indicadores/format.ts`, `lib/performance.ts`.
- **CSS (só `pointer: coarse`):** `capacidade.css`, `financeiro.css`, `visaoGeral.css`, `previsao.css`, `navegacao.css`.
- **Testes:** 2 arquivos unitários novos; harness novo `e2e-financeiro/f9/` (ambiente, toque, confirmação, capturas); ajustes de roteiro da §3.1.

## 5. Commits e branches

- `feat/fase9-refinos` @ `cd397ba` (local, a partir de `release/precision-ui-rc1`).
- Este documento: `chore/precision-ui-fase0` (local).
- Nada enviado ao GitHub.

## 6. Riscos

- **Conflito com `sec/v15-ajustes`** em `SittechApp.tsx` (Início/BI). Ver §2.6.
- Na Capacidade, o alvo de toque maior vale só em tela de toque. Em notebook com tela sensível ao toque, a tela fica um pouco mais "alta".
- O hook não detecta exclusão "silenciosa": se o banco recusar por permissão (RLS) apagando 0 linhas **sem erro**, a tela continua tratando como sucesso. É o mesmo comportamento de antes, agora documentado.

## 7. Pendências (não feitas)

- Visão geral: 6 selos com área de toque parcial (§2.4).
- Os ▲▼ dos indicadores ainda são lidos pelo leitor de tela (sem `aria-hidden`): melhoria de acessibilidade, fora do escopo pedido.
- PDF da Previsão (`previsao/pdf.ts`) ainda usa ponto decimal (`toFixed`): fica para uma rodada própria do PDF.
- Ordens dentro de motores (§2.5): precisam de decisão do dono.
- Casos de permissão do financeiro: `sec/v15-ajustes`.
- **Golden:** decidir se a referência de "textos formatados" (produção) passa a ter vírgula. Se a decisão for sim, regravar só esse grupo, que tem 4 linhas, todas de separador.
- As referências ANTES desta frente (`f9antes` em `e2e-producao`, `e2e-producao/f8b` e `e2e-f8c`; `C:\dev\Sittech-Fase9
efinos
ef-financeiro`) ficaram **só no PC**, fora do commit, por cautela com dados.
- O medidor de toque ANTES foi apagado pelo próprio Playwright (pasta de saída limpa a cada execução). Os números ANTES da §2.4 são os impressos na execução sobre o rc1. O medidor agora grava fora dessa pasta.

## 8. GO / NO-GO

**GO** para revisão e homologação da branch `feat/fase9-refinos`. Ela só mexe em apresentação; as gravações foram comparadas uma a uma (financeiro 21/21 estados de banco iguais, Máquinas 17/17) e as diferenças de tela são todas as pretendidas. Ponto de atenção antes de integrar: o golden fica 73/74 até decidirem regravar o grupo de textos com vírgula (§3). **NO-GO para PROD** sem a sua autorização e sem a integração com `sec/v15-ajustes`.
