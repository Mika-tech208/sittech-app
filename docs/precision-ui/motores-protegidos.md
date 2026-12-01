# Manifesto técnico das áreas protegidas — Sittech Gestão

- **Base:** commit `a414a62` (branch `chore/precision-ui-fase0` = produção), gerado em 01/12/2026.
- **Escopo:** arquivos versionados em `src/**` e `supabase/**` (`git ls-files`). Arquivos não versionados (`src/__golden__/`, `src/__linha_de_base__/`, `docs/`) ficam de fora.
- **Hashes:** `docs/precision-ui/motores-protegidos.sha256.json` (`{caminho: sha256}`), calculados com `node:crypto` sobre os bytes do working tree. Com `core.autocrlf=input` e arquivos em LF, o resultado é igual ao conteúdo do blob no Git, então pode ser recalculado no CI Linux.
- **Nada foi alterado:** só leitura do repositório; sem banco, sem rede, sem `.env*`.

## Como a lista foi montada

1. **Categoria:** classificação pelo caminho do arquivo (pasta e nome), conferida manualmente nos casos ambíguos.
2. **"O que protege":** primeira linha do comentário de cabeçalho do próprio arquivo. Quase todo motor tem um cabeçalho que explica a regra. Quando não havia cabeçalho, a descrição foi escrita à mão.
3. **Protegido × apresentação pura:**
   - todo `.ts` de lógica, hook, serviço, API, SQL e teste é **protegido**, exceto os puramente visuais: `estilos.ts`, `tema.ts`, `logos.ts`, `useTema`, `useSidebarState`, `wakeLock`, `useWakeLockTv`, `manifest.ts` e `toolLabels.ts`;
   - um `.tsx` é **protegido e MISTO** quando, fora de comentários e imports, contém ao menos um destes sinais: chamada Supabase (`.rpc(` / `.from("` / `supabase.`), `fetch(`, `await`, `.reduce(` / `Math.*(`, chamada a `calcular*/avaliar*/gerar*/validar*`, `useMemo(`, limiar numérico (`>= n` / `<= n`) ou `temPermissao`;
   - **MISTO forte:** persistência, API, IO assíncrono, motor/validação ou permissão dentro do componente. É o que exige mais cuidado;
   - **MISTO leve:** arredondamento ou cálculo de exibição, `useMemo` ou limiar de UI;
   - `.tsx` sem nenhum sinal = **apresentação pura**, listado no fim e sem hash.
4. **Limitação:** a detecção de MISTO é heurística por texto. Ela pode deixar passar lógica escrita de outra forma, como um ternário de regra de negócio dentro do JSX. Por isso a lista de apresentação pura **não** dispensa os testes.

## Resumo

- **755 arquivos com hash:**
  - **373** de lógica em `src/`;
  - **147** SQL: 109 migrations, 14 ops, 23 rollbacks e 1 `config.toml`;
  - **235** testes guardiões: 186 TS e 49 SQL.
- **71 arquivos MISTOS:** 41 fortes e 30 leves.
- **79 arquivos de apresentação pura**, que podem ser trocados visualmente.

## Estratégia de proteção

### 1. Regra de CI para um PR "visual"

Um PR com o rótulo `visual` (ou com prefixo `ui:`/`style:`) **falha** quando altera qualquer caminho abaixo. A única exceção é um MISTO alterado conforme a seção 2, e isso exige revisão humana explícita.

```
# bloqueados em PR visual
supabase/**
src/app/api/**
src/lib/**                      # exceto: src/lib/tema.ts, src/lib/logos.ts
src/services/**
src/hooks/**                    # exceto: useTema.ts, useSidebarState.ts, useWakeLockTv.ts
src/types/**
src/features/**/*.ts            # todo .ts de feature (motores, adaptadores, validações, api.ts, tipos)
                                #   exceto: **/estilos.ts, features/escala/tv/wakeLock.ts, features/intelligence/toolLabels.ts
src/features/legacy/**
**/__tests__/**
**/*.test.ts
**/*.test.tsx
package.json
package-lock.json
next.config.*
vitest.config.*
tsconfig.json
scripts/**
.github/workflows/**
# MISTOS (.tsx listados abaixo com "MISTO"): alteração permitida só com label "misto-revisado" + diff de lógica vazio (ver §2)
```

Implementação sugerida, em um passo de CI:

- `git diff --name-only origin/main...HEAD` comparado com os globs acima;
- `node` recalcula o SHA-256 dos caminhos do JSON e compara. Isso detecta qualquer byte alterado, inclusive em arquivo renomeado ou movido: o caminho antigo some e o job acusa;
- além disso, `vitest run`, os testes SQL de `supabase/tests` (em Postgres local), `next build` e os goldens da Fase 0 precisam passar sem nenhuma atualização de snapshot.

### 2. Como mudar só a apresentação de um arquivo MISTO sem mudar comportamento

1. **Extrair antes de estilizar.** Em um PR separado, sem nenhuma mudança visual, mova a lógica inline do `.tsx` para uma função pura em `.ts` com nome e teste próprios. Exemplos: o `reduce` de `ParadasManuaisEditor.tsx:78`, o `supabase.rpc` de `ApontamentoModal.tsx:93`, o `Math.min(100, …)` de `ProdutosProgramados.tsx:49`.
   - A extração recebe teste de igualdade com a expressão original.
   - Esse PR *não* é visual. Ele passa pela revisão de lógica.
2. **Depois, o PR visual toca só:** `className`, `style`, tokens, a estrutura de wrappers JSX, ícones e textos estáticos.
   - Não mexe em `useState`/`useEffect`/`useMemo`, handlers (`onClick` e `onSubmit` continuam chamando a mesma função com os mesmos argumentos), condições de renderização (`cond && <X/>`), `key`, ordem de chamadas, `import` de lógica nem props passadas a hooks.
3. **Diff semântico:** compare a AST do arquivo antes e depois, com o JSX e os literais de `className`/`style` removidos (por exemplo `@babel/parser` + remoção de `JSXElement`/`JSXAttribute[name=className|style]`). Se a AST residual mudou, o PR deixa de ser visual.
4. **Condições de exibição são regra de negócio.** Selo ENCERRADO, "—" para indisponível, mensagem `INDICADOR TEMPORARIAMENTE INDISPONÍVEL…` e "N/A" para denominador zero não podem sumir nem trocar de texto em uma mudança visual. Os testes de texto e os goldens precisam cobrir esses casos.
5. **Números exibidos:** não troque `formatQtd`/`formatBRL`/`formatPct` nem o arredondamento (`Math.round`) por equivalentes "mais bonitos". Arredondar diferente muda o número que o gestor lê.

### 3. Por que o hash não prova preservação

- O hash prova **apenas** que os bytes daquele arquivo não mudaram. Ele **não** prova que o comportamento foi preservado, porque o comportamento também depende de:
  - **Quem chama:** um componente visual pode passar outro argumento, chamar em outra ordem ou deixar de chamar (`ProdutosProgramados` renderizado sem `apontadoReal` mostra "—" em vez do número). Os arquivos chamadores apresentação-pura não têm hash.
  - **Dependências fora da lista:** versões de `next`, `react` e `@supabase/supabase-js`, `tsconfig`/`next.config`, polyfills, fuso do servidor (`America/Sao_Paulo`) e locale `pt-BR` do `toLocaleString`.
  - **Banco vivo:** as funções SQL valem pelo que está **aplicado** em PROD, não pelo arquivo de migration. Uma migration com hash intacto não garante que a função do banco seja a mesma. Só uma comparação `pg_get_functiondef` somente-leitura prova isso.
  - **Dados e flags:** `escala_parametros` (`producao_real_modo`, `replanejamento_modo`, `escala_fechamento_fisico_modo`, `produto_unico_cutover`, `wip_modo`…) mudam o caminho executado sem tocar em nenhum byte.
  - **Renomear ou mover:** um arquivo movido pode manter o hash, mas mudar a resolução de imports, e o inverso também acontece.
- Por isso a garantia real vem dos **testes**: 235 guardiões listados aqui, mais os goldens e a linha de base da Fase 0. O hash é um alarme barato de "tocou onde não devia". O teste é a prova de "o resultado continua igual".

## Inventário por categoria

| Categoria | Arquivos | MISTOS |
|---|---:|---:|
| API (src/app/api) | 22 | 0 |
| App legado (monolito) | 1 | 1 |
| Atingibilidade | 3 | 1 |
| Cadastros (máquinas/produtos/usuários) | 7 | 3 |
| Capacidade | 6 | 1 |
| Custos / margens / lucro-hora | 6 | 1 |
| Desvios | 12 | 1 |
| Escala inteligente (fluxo/cadeia) | 27 | 0 |
| Fechamento de escala/período | 24 | 4 |
| Funcionários / ausências | 27 | 8 |
| Geração de escala (motor/estado/persistência) | 57 | 7 |
| Indicadores (performance/OEE/econômico) | 8 | 2 |
| Inteligência (consultas IA) | 28 | 2 |
| Notificações push | 2 | 1 |
| Paradas / ocorrências | 17 | 12 |
| Permissões/autorização | 5 | 1 |
| Persistência (hooks/serviços) | 13 | 0 |
| Previsão × produção real | 12 | 1 |
| Previsão semanal | 17 | 7 |
| Produção real / apontamentos | 26 | 10 |
| Produto único / rotas alternativas | 24 | 4 |
| Relatórios da Escala (PDF/hash/arquivo) | 10 | 3 |
| Utilitários de cálculo/datas/tipos | 7 | 0 |
| WIP / adicional por etapa | 12 | 1 |
| Configuração Supabase | 1 | 0 |
| SQL: migrations e funções | 109 | 0 |
| SQL: operações (ops) | 14 | 0 |
| SQL: rollbacks | 23 | 0 |
| Testes guardiões (SQL) | 49 | 0 |
| Testes guardiões (TS) | 186 | 0 |
| **Total** | **755** | **71** |

### API (src/app/api) (22)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `src/app/api/admin/usuarios/[id]/reset-senha/route.ts` | Route Handler — redefine a senha de OUTRO usuário via Supabase Auth Admin API. Requer service_role (não é auto-atendimento: é o admin redefinindo a senha de alguém), por isso não pode ser… | não |
| `src/app/api/admin/usuarios/route.ts` | Route Handler — cria usuário (Supabase Auth + perfil public.usuarios). Requer privilégio de service_role (criação de usuário via Admin API), por isso não pode ser feito no navegador. Só e… | não |
| `src/app/api/escala/drenar/route.ts` | Worker de drenagem da outbox da Escala de Produção — NÃO depende de nenhuma tela aberta. Processa eventos pendentes, com erro (até 3 tentativas) e "processando" travado (> 5 min), reaprov… | não |
| `src/app/api/escala/fechamento/abrir/route.ts` | Fechamento físico atômico — POST /api/escala/fechamento/abrir. Exige a permissão `escala_fechamento`. Toda a regra está em src/lib/escala/fechamento. | não |
| `src/app/api/escala/fechamento/apontamentos/route.ts` | Apontamento simplificado no fechamento do período — GET (estado: postos programados + catálogos + o que já foi lançado) e POST (grava as linhas numa transação). Exige a permissão `escala_… | não |
| `src/app/api/escala/fechamento/confirmar/route.ts` | Fechamento físico atômico — POST /api/escala/fechamento/confirmar. Exige a permissão `escala_fechamento`. Toda a regra está em src/lib/escala/fechamento. | não |
| `src/app/api/escala/fechamento/estado/route.ts` | Estado do fechamento de um período (polling da tela do tablet). GET /api/escala/fechamento/estado?data=YYYY-MM-DD&periodo_id=m2 | não |
| `src/app/api/escala/fechamento/postos/route.ts` | Postos programados do período (grade do tablet e pré-preenchimento dos apontamentos). GET /api/escala/fechamento/postos?data=YYYY-MM-DD&periodo_id=m2 — somente leitura. | não |
| `src/app/api/escala/fechamento/reabrir/route.ts` | POST /api/escala/fechamento/reabrir — REABRIR PERÍODO (janela de correção de lançamentos). Exige `escala_fechamento`. Regra em src/lib/escala/fechamento/http.ts. | não |
| `src/app/api/escala/fechamento/retry/route.ts` | Fechamento físico atômico — POST /api/escala/fechamento/retry. Exige a permissão `escala_fechamento`. Toda a regra está em src/lib/escala/fechamento. | não |
| `src/app/api/escala/fechamento/selo/route.ts` | Selo da programação (ESCALA CONFIRMADA / AGUARDANDO FECHAMENTO) para as telas. GET /api/escala/fechamento/selo | não |
| `src/app/api/escala/gerar-semana/route.ts` | Geração automática da Escala da semana (toda segunda 06:30, America/Sao_Paulo). Chamado pelo GitHub Actions (.github/workflows/escala-gerar-semana.yml) com `Authorization: Bearer $CRON_SE… | não |
| `src/app/api/escala/gerar/route.ts` | Geração manual / regeração da Escala de uma semana. Exige a permissão `escala_producao`. Regenera a partir do primeiro período ainda não iniciado (o em andamento e os concluídos ficam con… | não |
| `src/app/api/escala/processar/route.ts` | Processador server-side da Escala de Produção. O navegador chama este endpoint DEPOIS que uma ação relevante já foi concluída no banco (ausência criada/editada/removida, recurso bloqueado… | não |
| `src/app/api/escala/relatorios/[id]/pdf/route.ts` | Download do PDF GERADO (arquivo armazenado — nunca reconstruído a partir de dados atuais). Exige `escala_relatorios`. | não |
| `src/app/api/escala/relatorios/arquivo/route.ts` | Arquivo histórico dos relatórios (aba Relatórios) — SOMENTE LEITURA. Exige `escala_relatorios` (admin sempre). Lê escala_relatorios pela RPC (uma linha por família, versão mais recente); | não |
| `src/app/api/escala/relatorios/route.ts` | Relatórios semanais da Escala (PDF). Exige a permissão própria `escala_relatorios` (administrador sempre pode). GET ?semana=YYYY-MM-DD → lista as versões da semana (com a marca "alteraçõe… | não |
| `src/app/api/escala/reprocessar/route.ts` | "Tentar novamente" da tela Escala de Produção: devolve à fila os eventos que esgotaram as 3 tentativas e drena a outbox na hora. Exige a permissão `escala_producao`. Não aceita parâmetros… | não |
| `src/app/api/escala/simular-cobertura/route.ts` | Cobertura da equipe na Previsão Semanal — SOMENTE LEITURA (nada é gravado). Exige a permissão `previsao`. Usa o MESMO motor que gera a Escala (simularCobertura → montarEntradaEscala + ger… | não |
| `src/app/api/escala/wip/route.ts` | Estoque intermediário (WIP) — consulta e ações (confirmar, ajustar, criar/ativar controle). GET ?semana=AAAA-MM-DD -> resumo por produto/etapa (estimado, confirmado, status, inconsistênci… | não |
| `src/app/api/intelligence/chat/route.ts` | Sittech Intelligence V1 — endpoint server-side (§28 da instrução). Único ponto de entrada — o browser NUNCA chama o provider diretamente. Sessão real do usuário (Bearer token do próprio u… | não |
| `src/app/api/push/notify-ocorrencia/route.ts` | Route Handler — chamado pelo navegador logo depois que abrir_ocorrencia_maquina OU encerrar_ocorrencia_maquina retorna sucesso (ver AbrirOcorrenciaModal.tsx e EncerrarOcorrenciaModal.tsx,… | não |

### App legado (monolito) (1)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `src/features/legacy/SittechApp.tsx` | @ts-nocheck --------------------------------------------------------------------------- ARQUIVO TRANSPLANTADO DA FASE 1 (ver docs/legacy/briefing-claude-code-fase0-1.md). Este arquivo e o… | **MISTO (leve)** — cálculo inline em `src/features/legacy/SittechApp.tsx:380` (`const totalVariavel = useMemo(() => filteredVariable.reduce((s, e) => `); apresentação a partir de :80 |

### Atingibilidade (3)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `src/features/escala/atingibilidade.ts` | ATINGIBILIDADE DO PREVISTO — diagnóstico PURO sobre a saída do motor (nada aqui decide quem trabalha onde). Pergunta que responde: "com a capacidade e os gargalos atuais, conseguimos CONC… | não |
| `src/features/previsao/atingibilidadeTexto.ts` | Textos da ATINGIBILIDADE DO PREVISTO e da recomendação de máquina — funções PURAS (a tela só mostra). Cobertura da equipe ("estamos ocupando as pessoas?") e Atingibilidade do previsto ("c… | não |
| `src/features/previsao/components/AtingibilidadePrevisto.tsx` | Cobertura da equipe × Atingibilidade do previsto — duas perguntas diferentes, lado a lado. Só apresentação: os números vêm do mesmo motor (rota /api/escala/simular-cobertura) e os textos … | **MISTO (leve)** — cálculo inline em `src/features/previsao/components/AtingibilidadePrevisto.tsx:119` (`<p className="stx-cob-ok">Todos os produtos previstos fecham com folga`); apresentação a partir de :60 |

### Cadastros (máquinas/produtos/usuários) (7)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `src/features/maquinas/MaquinasPage.tsx` | Cadastro de máquinas: custo fixo ativo e persistência de máquinas. | **MISTO (forte)** — chamada de motor/validação em `src/features/maquinas/MaquinasPage.tsx:69` (`const totalFixo = useMemo(() => calcularTotalFixoAtivo(fixedCosts), [f`); apresentação a partir de :136 |
| `src/features/maquinas/calculations.ts` | Descobre quais produtos usam essa máquina, e em quais etapas — sempre via produto.roteiro[].maquinasIds (por ID), nunca por nome ou operação. Mesma lógica que já existia no monólito (prod… | não |
| `src/features/maquinas/types.ts` | Produto que usa essa máquina em pelo menos uma etapa do roteiro, com as etapas exatas — descoberto por produto.roteiro[].maquinasIds (por ID), nunca por nome ou por operação (ver `encontr… | não |
| `src/features/produtos/ProdutosPage.tsx` | Cadastro de produtos/roteiro/metas; calcula períodos com duração e margens exibidas. | **MISTO (forte)** — chamada de motor/validação em `src/features/produtos/ProdutosPage.tsx:95` (`const periodosComDuracao = useMemo(() => calcularPeriodosComDuracao(pe`); apresentação a partir de :202 |
| `src/features/produtos/components/CampoImagemProduto.tsx` | Campo "Foto do produto" do formulário: escolher, trocar ou tirar a foto. Nada é enviado aqui — a foto escolhida fica guardada até "Salvar"/"Adicionar produto". | **MISTO (forte)** — chamada de motor/validação em `src/features/produtos/components/CampoImagemProduto.tsx:27` (`const invalida = validarArquivoImagem(arquivo);`); apresentação a partir de :32 |
| `src/features/produtos/imagem.ts` | Foto do produto (migration 20261201110000): regras puras + redução no navegador antes do envio. O arquivo vai para o bucket PRIVADO `produtos-imagens` em `<produtoId>/<instante>.<ext>`; a… | não |
| `src/features/produtos/types.ts` | Estado de formulário local — os campos numéricos ficam como string enquanto o usuário digita (mesmo padrão de Funcionários/Custo por Hora). A conversão pra número acontece só na hora de p… | não |

### Capacidade (6)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `src/features/capacidade/CapacidadeSemanalPage.tsx` | Tela da Capacidade semanal: aplica calcularAnaliseCapacidadeSemanal/indisponibilidade efetiva e exibe uso por máquina. | **MISTO (leve)** — cálculo inline em `src/features/capacidade/CapacidadeSemanalPage.tsx:138` (`() => (ehIndisponivel(alocacaoSemanal) ? 0 : alocacaoSemanal.usoPorOpe`); apresentação a partir de :149 |
| `src/features/capacidade/calculations.ts` | Regras de negócio de Previsão Semanal + Análise de Capacidade, extraídas de docs/legacy/sittech-custos.jsx. Fase 1 — Etapa 2/3/5: refatoração, NÃO revisão matemática. As fórmulas abaixo d… | não |
| `src/features/capacidade/diasEEquipe.ts` | Dias produtivos e equipe produtiva POR SEMANA da Previsão. Funções puras. A capacidade semanal continua vindo de calcularHorasPorMaquinaSemana (lib/calculations/periodos.ts: horasPorDia ×… | não |
| `src/features/capacidade/indisponibilidadeEfetiva.ts` | Indisponibilidade EFETIVA de máquinas para a Capacidade/Previsão — a MESMA verdade que a Escala usa. A Escala trata uma máquina como indisponível quando existe QUALQUER causa ativa em esc… | não |
| `src/features/capacidade/selectors.ts` | Derivações simples a partir dos dados brutos — sem algoritmo de negócio, só "achar/agregar o que já existe". Separado de calculations.ts porque não há regra a testar aqui além de "acha a … | não |
| `src/features/capacidade/types.ts` | Tipos derivados do código real (ver docs/legacy/sittech-custos.jsx, funções calcularHorasPorMaquina, calcularAnaliseCapacidadeSemanal, calcularCapacidadeMaximaSemana, calcularUsoPorMaquina, | não |

### Custos / margens / lucro-hora (6)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `src/features/custo-hora/CustoHoraPage.tsx` | Tela de custo/hora: calcula períodos com duração e custo por hora a partir de custos fixos/variáveis. | **MISTO (forte)** — chamada de motor/validação em `src/features/custo-hora/CustoHoraPage.tsx:60` (`const periodosComDuracao = useMemo(() => calcularPeriodosComDuracao(ca`); apresentação a partir de :101 |
| `src/features/custo-hora/calculations.ts` | Regras de negócio do domínio "Custo por hora" — extraídas de SittechApp.tsx (Fase 1, Etapa de extração de Custo por Hora). Refatoração, não revisão matemática: cada função abaixo reproduz… | não |
| `src/features/custo-hora/types.ts` | Tipos derivados do código real (ver docs/legacy/sittech-custos.jsx e src/features/legacy/SittechApp.tsx, aba "Custo por hora"). Nenhum campo especulativo — só o que o sistema já calcula e… | não |
| `src/features/produtos/calculations.ts` | ---- roteiro: formulário ↔ persistência ---- A ordem das etapas é dada pela posição no array — não existe campo `ordem` separado. COMPORTAMENTO ATUAL — REVISAR PARA BANCO: preservado | não |
| `src/hooks/useCustos.ts` | Camada mínima de acesso ao Supabase para custos fixos e pontuais (fixed_costs, variable_entries) — únicos dados autorizados nesta parte da etapa Financeiro, além de tudo que já foi migrad… | não |
| `src/hooks/useFaturamentos.ts` | Camada mínima de acesso ao Supabase para faturamento mensal (faturamentos, receitas) — últimos dados autorizados na etapa Financeiro, além de tudo que já foi migrado antes. O frontend con… | não |

### Desvios (12)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `src/features/producao-real/desvios/DesviosPage.tsx` | Desvios V1 — "o que está acontecendo na fábrica que merece atenção". Fila automática e priorizável, NUNCA um dashboard a mais. Reutiliza somente obter_indicadores_producao/obter_paradas_p… | **MISTO (forte)** — chamada de motor/validação em `src/features/producao-real/desvios/DesviosPage.tsx:88` (`const totalFixo = useMemo(() => calcularTotalFixoAtivo(fixedCosts), [f`); apresentação a partir de :133 |
| `src/features/producao-real/desvios/amostra.ts` | Desvios V1 — amostra mínima (§5, aprovado). Antes de qualquer desvio comparativo por contexto: >=3 períodos válidos em cada janela e >=60 min produtivos agregados em cada janela; Qualidad… | não |
| `src/features/producao-real/desvios/contexto.ts` | Desvios V1 — agrupamento por contexto de comparação (§6, aprovado). Produto+operação (a etapa) sempre iguais dentro de um grupo; máquina é obrigatoriamente igual para "desvio de máquina" … | não |
| `src/features/producao-real/desvios/deduplicacao.ts` | Desvios V1 — deduplicação (§13, aprovado). "Incidente principal" + "efeitos observados": agrupa quando há mesmo contexto + mesma janela + mesmo fenômeno operacional dominante CONFIÁVEL (a… | não |
| `src/features/producao-real/desvios/deteccao.ts` | Desvios V1 — motor de detecção. Cada função abaixo é COMPARAÇÃO + REGRA DE DECISÃO por cima de fórmulas já existentes (Indicadores V1, Motor Econômico V1, Paradas V1) — nenhuma fórmula of… | não |
| `src/features/producao-real/desvios/index.ts` | Desvios V1 — orquestrador. Único ponto que junta janelas + detecção + deduplicação + prioridade. Recebe os dados JÁ buscados (uma única chamada de obter_indicadores_producao/obter_paradas… | não |
| `src/features/producao-real/desvios/janelas.ts` | Desvios V1 — cálculo de janelas de comparação. Puro, sem I/O. OPERACIONAL (§3, aprovado): semana atual ATÉ AGORA vs. o MESMO TRECHO da semana anterior — nunca semana parcial contra semana… | não |
| `src/features/producao-real/desvios/prioridade.ts` | Desvios V1 — prioridade (§14, aprovado). Ordenação LEXICOGRÁFICA por critérios (severidade -> recência -> impacto -> persistência) — nunca soma ponderada. Cada critério é explicável isola… | não |
| `src/features/producao-real/desvios/severidade.ts` | Desvios V1 — magnitude, persistência e severidade (§9/§10, aprovado). Três fatores avaliados SEPARADAMENTE (magnitude / persistência / impacto), combinados por uma regra legível — nunca u… | não |
| `src/features/producao-real/desvios/thresholds.ts` | Desvios V1 — único local com números "mágicos" do domínio (§9 da análise aprovada: "centralizar esses thresholds em um único local do domínio Desvios. Não espalhar números mágicos pelos c… | não |
| `src/features/producao-real/desvios/types.ts` | Desvios V1 — tipos centrais. Nenhuma fórmula oficial mora aqui; só o vocabulário estruturado usado pelo motor de detecção (janelas/amostra/severidade/deduplicação) e, no futuro, consumíve… | não |
| `src/hooks/useDesviosProducao.ts` | Desvios V1 — busca UMA única faixa de datas (a mais ampla das duas janelas de comparação, a estrutural: referência + atual = ~56 dias) via obter_indicadores_producao/obter_paradas_produca… | não |

### Escala inteligente (fluxo/cadeia) (27)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `src/features/escala/fluxo/avaliar.ts` | AVALIAÇÃO DE PLANO (régua única) — simula o fluxo do plano a partir do estado projetado em aPartirDe. Usada IGUALMENTE para o plano oficial (base) e para o inteligente: mesmas suposições,… | não |
| `src/features/escala/fluxo/cadeia.ts` | PLANEJAMENTO DE CADEIA — DIAGNÓSTICO (producao_real_cadeia_diagnostico). PURO. SÓ OBSERVA: nunca altera plano, WIP, apontamento, Allowed, score nem pessoas. Regra do chão: toda ligação é … | não |
| `src/features/escala/fluxo/contagem.ts` | CONTAGEM FÍSICA CONFIRMADA — validação e acúmulo pós-contagem (puro, sem IO). Ver docs/escala-fluxo-contagem-fisica.md. Uma contagem diz: "no instante T havia `saldo` peças entre a etapa … | não |
| `src/features/escala/fluxo/estado.ts` | ESTADO DA PRODUÇÃO (spec §1–§2) — puro. Transforma apontamentos + plano vigente no estado de fluxo (boas lo/hi, WIP por par) e na demanda por pool que entra no motor (remPorPool). | não |
| `src/features/escala/fluxo/explicar.ts` | EXPLICAÇÃO DA MUDANÇA (critério J) — descreve o plano proposto CONTRA o plano de referência (o VIGENTE, que é o que o supervisor vê) com ganhos ADITIVOS. Cada decisão é um grupo (período,… | não |
| `src/features/escala/fluxo/fatores.ts` | FATOR DE DESEMPENHO (f) PARA O FLUXO — o mesmo f que a sombra usa (desempenho.ts: obs = Σ boas / Σ meta das linhas "produzindo" visíveis no corte, limitada a [0,30; 1,30], suavizada por n… | não |
| `src/features/escala/fluxo/forecastBuffer.ts` | FORECAST DE BUFFER — fluxo PUXADO (Embalar puxa Etiquetar, que puxa Parafusar, que puxa Rosquear). PURO, DESLIGADO, OFFLINE: nada no motor chama isto. Em vez de "tenho material agora?", p… | não |
| `src/features/escala/fluxo/grafo.ts` | GRAFO DE FLUXO — modelo lógico dos pools (nós) e das transferências de peças entre eles (arestas). PURO. Caso comum: cada produto é uma cadeia (etapa 1 → 2 → … → final). Casos especiais, … | não |
| `src/features/escala/fluxo/index.ts` | Escala Inteligente (fluxo) — API pública do núcleo puro. | não |
| `src/features/escala/fluxo/otimizar.ts` | OTIMIZAÇÃO EM NÍVEL DE CONTAGENS (valor marginal por re-simulação) — puro. O motor decide POSTOS e PESSOAS; o fluxo só precisa saber QUANTOS postos de cada pool valem a pena em cada slot.… | não |
| `src/features/escala/fluxo/planejadorFuturo.ts` | PLANEJADOR DO FUTURO (API PURA, sombra/offline, DESLIGADO: nada no motor chama isto ainda). Sem I/O, sem relógio, sem banco. Ids opacos. Entrada: estado CONGELADO (linhas e produção efeti… | não |
| `src/features/escala/fluxo/planejamentoCadeia.ts` | PLANEJAMENTO DE CADEIA — retropropagação da necessidade com LEAD TIME por ligação, validação do plano período a período e reparo mínimo. PURO, GENÉRICO (ids opacos; qualquer roteiro A→B→C… | não |
| `src/features/escala/fluxo/planejar.ts` | PLANEJAR COM FLUXO (spec §3–§4) — orquestra estado, hooks do motor e iteração por valor marginal. PURO. 1. plano BASE = gerarEscala(entrada) (o que a Escala oficial faria hoje) | não |
| `src/features/escala/fluxo/planoCorte.ts` | PLANEJADOR DE CORTE — ADAPTADOR entre o recálculo oficial (EntradaEscala + Produção Real + contagens) e o planejador puro do futuro (planejadorFuturo.ts). PURO (sem IO/relógio). | não |
| `src/features/escala/fluxo/planoReverso.ts` | PLANO REVERSO (backward planning) — SOMBRA, OFFLINE, DESLIGADO: nada no motor chama isto. PURO e GENÉRICO: ids opacos; qualquer rota A→B→C→D (lista de etapas montante→jusante), vários pro… | não |
| `src/features/escala/fluxo/postosDespacho.ts` | BUSCA LOCAL DE POSTOS COM DESPACHO FORWARD (sombra, offline, DESLIGADA: nada no motor chama isto). PURO e GENÉRICO (ids opacos). Por que existe: o plano reverso (planoReverso.ts) + otimiz… | não |
| `src/features/escala/fluxo/produtoUnico.ts` | PRODUTO ÚNICO COM ROTAS — ADAPTADOR EM MEMÓRIA (puro; sem IO, sem relógio, sem schema novo; DESLIGADO por padrão: só entra com `cfg.produtoUnico` em planoCorte.ts). Modelo físico (pedido … | não |
| `src/features/escala/fluxo/propostaCorte.ts` | PROPOSTA COM CORTE (sombra, offline, DESLIGADO: nada no motor chama isto). PURO e GENÉRICO (ids opacos). Quando a demanda inteira NÃO cabe fisicamente com N pessoas, escolhe QUANTO produz… | não |
| `src/features/escala/fluxo/restricoes.ts` | VERIFICADOR INDEPENDENTE de restrições duras. NÃO usa gerarEscala, disponibilidade.ts nem a seleção de postos do motor: reimplementa as regras a partir dos dados brutos da entrada, para q… | não |
| `src/features/escala/fluxo/simulador.ts` | SIMULADOR DE FLUXO — núcleo determinístico e puro. Uma única implementação para o plano oficial e o inteligente. Modelo (por GRUPO do grafo; grupos são independentes entre si no fluxo — s… | não |
| `src/features/escala/fluxo/tipos.ts` | ESCALA INTELIGENTE (fluxo) — CONTRATO do núcleo puro. Sem IO, sem relógio, sem Supabase: tudo entra por parâmetro. Todos os tipos de saída (EstadoFluxo, AvaliacaoPlano, DiagnosticoFluxo, … | não |
| `src/lib/escala/fluxo/fechamento.ts` | ESCALA INTELIGENTE (fluxo) — o que acontece quando um PERÍODO FECHA (fim + ~10 min; detecção em fechamento.ts / processarSombra). PURO (IO injetado). • modo ATIVO → dispara o recálculo of… | não |
| `src/lib/escala/fluxo/integracao.ts` | ESCALA INTELIGENTE (fluxo) — INTEGRAÇÃO com o recálculo oficial. PURO: nenhum IO, nenhum relógio (agoraMs por parâmetro); o núcleo entra por injeção (`NucleoFluxo`), então tudo é testável… | não |
| `src/lib/escala/fluxo/integracaoCorte.ts` | PLANEJADOR DE CORTE — INTEGRAÇÃO com o recálculo oficial (PURO: sem IO, sem relógio; o planejador entra por injeção). Quando a semana está em `producao_real_planejador_semanas` (com o mod… | não |
| `src/lib/escala/fluxo/parametrosFluxo.ts` | Parâmetros da Escala Inteligente (fluxo) — leitura TIPADA e DEFENSIVA de escala_parametros (PURO, sem IO). O portão canônico é o do banco (constraints + escala_producao_real_modo_semana);… | não |
| `src/lib/escala/fluxo/produtoUnicoVirtual.ts` | PRODUTO ÚNICO — ponte PURA entre o estado do recálculo/fechamento (ids CANÔNICOS) e a representação INTERNA do planejador de corte (duas cadeias de planejamento, adaptadorMotor.ts). | não |
| `src/lib/escala/fluxo/supabaseFluxo.ts` | SERVER-ONLY. Adaptador Supabase (service_role) da Escala Inteligente (fluxo): só I/O. - leitura dos apontamentos da semana (reaproveita a RPC escala_sombra_apontamentos: TODAS as linhas, … | não |

### Fechamento de escala/período (24)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `src/app/dev/fechamento/page.tsx` | Fechamento físico — harness de DEV da tela do tablet (sem banco, sem login): intercepta fetch('/api/escala/fechamento/*') com cenários scriptados para revisar a UX e tirar screenshots. NÃ… | **MISTO (forte)** — efeito assíncrono (IO) em `src/app/dev/fechamento/page.tsx:38` (`await new Promise((r) => setTimeout(r, 350));`); apresentação a partir de :58 |
| `src/features/escala/fechamento.ts` | FECHAMENTO DE PERÍODO (Fase 4d) — regra PURA e determinística (sem relógio, sem banco). Um período é ESTÁVEL quando, no instante t: 1. t ≥ fim + 10 min; 2. ≥ 90% dos POSTOS ESPERADOS (máq… | não |
| `src/features/escala/fechamento/SeloFechamento.tsx` | Selo simples da programação: ESCALA CONFIRMADA (gerada do fechamento físico) · AGUARDANDO FECHAMENTO · RECALCULANDO · ERRO. Só aparece com a flag em `ativo`. | **MISTO (forte)** — persistência Supabase em `src/features/escala/fechamento/SeloFechamento.tsx:14` (`supabase.auth.getSession().then(({ data }) => data.session?.access_tok`); apresentação a partir de :19 |
| `src/features/escala/fechamento/catalogo.ts` | Catálogo de buffers físicos → pares do motor (puro). O tablet pergunta por BUFFERS; o motor continua recebendo PARES. Conector 3/4 enquanto Convencional e Automático existirem separados: … | não |
| `src/features/escala/fechamento/estados.ts` | Estado de um período na troca (puro). O fechamento do período ANTERIOR é o que confirma o plano do período seguinte. | não |
| `src/features/escala/fechamento/selo.ts` | SELO da programação (puro): o chão precisa saber se está olhando uma programação gerada a partir do FECHAMENTO FÍSICO. Regra: pega o ÚLTIMO período que já terminou (U) e olha o fechamento… | não |
| `src/features/escala/fechamento/tipos.ts` | FECHAMENTO FÍSICO ATÔMICO — tipos puros (sem IO). Ver docs/escala-fechamento-fisico-especificacao-v2.md e docs/escala-fechamento-fisico-implantacao.md. | não |
| `src/features/escala/fechamento/useLiberacaoDia.ts` | Liberação por período do dia (fonte única: RPC escala_liberacao_dia). Usada na tela interna de Escala para marcar o que é PLANO INTERNO/ESTIMADO. | não |
| `src/features/escala/fechamento/validacao.ts` | Validações do fechamento (puras): (1) antes de gravar, (2) PORTÃO HARD antes de publicar o plano. Mesmos limites dos CHECKs do banco. | não |
| `src/features/escala/fechamento/visaoTv.ts` | Decisão (pura) do que a TV pode mostrar ao chão. A FONTE DE VERDADE é o banco (escala_periodo_liberacao → snapshot.liberacao da RPC da TV): fechamento do período ANTERIOR CONFIRMADO + pla… | não |
| `src/features/producao-real/fechamento/FechamentoPeriodoModal.tsx` | "FECHAR PERÍODO E GERAR PRÓXIMA PROGRAMAÇÃO" — tela única do tablet. Apontamentos + estoque intermediário físico + confirmação + recálculo + publicação. Campo físico SEMPRE nasce vazio (n… | **MISTO (leve)** — cálculo inline em `src/features/producao-real/fechamento/FechamentoPeriodoModal.tsx:14` (`const fmt = (n: number) => Math.round(n).toLocaleString("pt-BR");`); apresentação a partir de :50 |
| `src/features/producao-real/fechamento/ReabrirPeriodo.tsx` | REABRIR PERÍODO — aparece quando uma edição/exclusão é recusada porque o período já está CONFIRMADO. Abre uma janela de correção de 60 min (auditada, com motivo). Depois o usuário repete … | **MISTO (forte)** — efeito assíncrono (IO) em `src/features/producao-real/fechamento/ReabrirPeriodo.tsx:23` (`const r = await reabrirPeriodoApi(data, periodoId, motivo.trim());`); apresentação a partir de :9 |
| `src/features/producao-real/fechamento/api.ts` | Cliente do fechamento físico (navegador → /api/escala/fechamento/*). Sem regra de negócio: o servidor valida tudo de novo. | não |
| `src/features/producao-real/fechamento/textos.ts` | Texto do aviso "apontamentos completos" do painel. Com o fechamento físico ATIVO, apontamentos completos NUNCA significam período fechado: só o fechamento físico confirmado (estoques + re… | não |
| `src/lib/escala-relatorio/fechamentoAutomatico.ts` | FECHAMENTO AUTOMÁTICO do relatório semanal (SERVIDOR): no último dia produtivo às 18:00 (sexta; sábado/domingo se produtivos) gera o Revezamento EXECUTADO final e o ARQUIVA | não |
| `src/lib/escala/fechamento/apontamentoSimplificado.ts` | SERVER-ONLY. IO do apontamento simplificado (Frente 2). Toda regra de domínio vive em src/features/producao-real/apontamento-simplificado; aqui só leitura/gravação. - leitura: service_rol… | não |
| `src/lib/escala/fechamento/http.ts` | Camada HTTP fina e testável do fechamento físico (as rotas só autenticam e delegam). Sem Next aqui. | não |
| `src/lib/escala/fechamento/httpApontamentos.ts` | Camada HTTP fina e testável do apontamento simplificado (as rotas só autenticam e delegam). Sem Next aqui. | não |
| `src/lib/escala/fechamento/httpPostos.ts` | Camada HTTP fina dos postos programados (somente leitura). Sem Next aqui. FONTE DA GRADE DO TABLET: alocações reais da escala vigente/LIBERADA para (data, período). Falha ⇒ erro (a tela n… | não |
| `src/lib/escala/fechamento/leitura.ts` | Leitura do fechamento físico para o carregamento de estado do motor. Sem a flag em `ativo` NADA daqui é lido (caminho anterior byte-idêntico). | não |
| `src/lib/escala/fechamento/orquestrador.ts` | ORQUESTRADOR do fechamento físico atômico (sem Supabase: IO injetado, testável). Uma única ação: validar → gravar inventário+snapshot (transação, idempotente) → RECALCULANDO → corte-v1 (c… | não |
| `src/lib/escala/fechamento/postosProgramados.ts` | SERVER-ONLY. Postos PROGRAMADOS do período (plano oficial) para pré-preencher os apontamentos do fechamento. SOMENTE LEITURA, só tabelas já existentes em PROD (escala_producao_alocacoes, … | não |
| `src/lib/escala/fechamento/resgate.ts` | REDE DE SEGURANÇA do fechamento físico: o evento `fechamento_fisico` (outbox) é enfileirado junto com o snapshot. Se o servidor caiu depois de gravar o inventário e antes de | não |
| `src/lib/escala/fechamento/supabaseFechamento.ts` | SERVER-ONLY. Implementação Supabase (service_role) do FechamentoIO. Toda regra vive em orquestrador.ts / src/features/escala/fechamento; aqui só IO e medição de tempo. | não |

### Funcionários / ausências (27)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `src/features/ausencias/AusenciaDetalheModal.tsx` | Resumo + edição de uma ausência já registrada — mesmo padrão de ResumoApontamentoModal.tsx: "Motivo da alteração" obrigatório em toda edição, antes/depois gravado em ausencia_funcionario_… | **MISTO (forte)** — chamada de motor/validação em `src/features/ausencias/AusenciaDetalheModal.tsx:46` (`const resultado = calcularAusencia({`); apresentação a partir de :104 |
| `src/features/ausencias/AusenciasPage.tsx` | "Faltas e Ausências" V1 — ferramenta operacional da supervisão de produção, não folha-ponto. Mesmo esqueleto de tela de ApontamentosRealizadosPage.tsx (auth gate, filtros recolhíveis, lista | **MISTO (forte)** — chamada de motor/validação em `src/features/ausencias/AusenciasPage.tsx:80` (`const totalFixo = useMemo(() => calcularTotalFixoAtivo(fixedCosts), [f`); apresentação a partir de :164 |
| `src/features/ausencias/RegistrarAusenciaModal.tsx` | "Registrar ausência" — Faltas e Ausências V1. Mesmo padrão de ApontamentoModal.tsx: trava de "salvando" com early-return, botão disabled + "Salvando…", idempotency_key gerada uma vez por … | **MISTO (forte)** — chamada de motor/validação em `src/features/ausencias/RegistrarAusenciaModal.tsx:62` (`const intervalo = variosDias ? gerarDiasDoIntervalo(data, dataFim) : {`); apresentação a partir de :153 |
| `src/features/ausencias/atrasoAberto.ts` | Atraso em aberto — regras de apresentação/validação no cliente. O banco é a autoridade (RPCs abrir/encerrar/corrigir); aqui só se evita o erro óbvio e se calcula o que a tela mostra ("Des… | não |
| `src/features/ausencias/calculations.ts` | Cálculo de duração de ausência — Faltas e Ausências V1. Jornada padrão global (decisão explícita, sem jornada individual por funcionário nesta V1): soma da duração de cada período cadastrado | não |
| `src/features/ausencias/lote.ts` | Lançamento de ausência em vários dias — lógica pura (a gravação é a RPC registrar_ausencias_funcionario_lote, um registro por dia). Nenhum calendário de feriados/dias úteis é assumido: to… | não |
| `src/features/ausencias/resumoHistorico.ts` | Resumo de Faltas e Ausências por funcionário: quem entra na tabela e no denominador de horas previstas. Funcionário INATIVO hoje continua aparecendo no histórico — se teve registros no pe… | não |
| `src/features/funcionarios/ExcluirFuncionarioModal.tsx` | Unificar cadastro duplicado / remover cadastro VAZIO — fluxo controlado (somente administrador). • UNIFICAR: dois cadastros representam a mesma pessoa; escolhe-se qual manter, simula, vê … | **MISTO (forte)** — efeito assíncrono (IO) em `src/features/funcionarios/ExcluirFuncionarioModal.tsx:63` (`const r = await carregarResumo(funcionarioId);`); apresentação a partir de :72 |
| `src/features/funcionarios/FuncionarioSituacaoModal.tsx` | Desativar / reativar funcionário (somente administrador, validado no backend). Desativar NÃO apaga nada: o funcionário sai das operações futuras e todo o histórico (produção, ausências, e… | **MISTO (forte)** — efeito assíncrono (IO) em `src/features/funcionarios/FuncionarioSituacaoModal.tsx:30` (`const [r, h] = await Promise.all([carregarResumo(funcionarioId), lista`); apresentação a partir de :36 |
| `src/features/funcionarios/exclusao.ts` | Exclusão / unificação CONTROLADA de funcionário (somente administrador) — lado do navegador. Tudo que decide está no backend (funções funcionario_resumo / funcionario_exclusao_simular / | não |
| `src/features/funcionarios/exclusaoApi.ts` | Chamadas ao backend (RPC) da exclusão/unificação controlada. Nunca há DELETE direto do navegador. | não |
| `src/features/funcionarios/situacao.ts` | Ativar/desativar funcionário — regras de apresentação (o banco é a autoridade). Um único conceito: ATIVO / INATIVO. Datas efetivas são digitadas no relógio de America/Sao_Paulo (UTC-3 fix… | não |
| `src/features/producao-real/funcionarios/FuncionariosPage.tsx` | Funcionários V1 — "como as pessoas estão performando dentro de contextos realmente comparáveis" (nunca ranking geral). Reaproveita obter_indicadores_producao/obter_paradas_producao e o mo… | **MISTO (forte)** — chamada de motor/validação em `src/features/producao-real/funcionarios/FuncionariosPage.tsx:82` (`const totalFixo = useMemo(() => calcularTotalFixoAtivo(fixedCosts), [f`); apresentação a partir de :137 |
| `src/features/producao-real/funcionarios/amostra.ts` | Funcionários V1 — amostra mínima (§5/§6, aprovado). Mesma disciplina de Desvios V1 ("se não cumprir, NÃO gerar sinal"), com thresholds próprios e mais rígidos, e avaliada em DOIS grupos s… | não |
| `src/features/producao-real/funcionarios/analise.ts` | Funcionários V1 — motor de análise. COMPARAÇÃO + REGRA DE DECISÃO por cima de fórmulas já existentes (Indicadores V1, Motor Econômico V1, Paradas V1) — nenhuma fórmula oficial recalculada… | não |
| `src/features/producao-real/funcionarios/cobertura.ts` | Funcionários V1 — cobertura operacional (§14, aprovado). SÓ fatos (contagens) — nunca nota/competência/ranking. "Trabalhou em mais máquinas" não significa "é melhor funcionário": aqui não… | não |
| `src/features/producao-real/funcionarios/components/CardsSinais.tsx` | Merecem atenção (§17-B) e Destaques positivos (§17-C) — mesmo componente, só troca polaridade/rótulo. Cada card é funcionário+ CONTEXTO, nunca uma avaliação global da pessoa (§16: o mesmo | **MISTO (leve)** — cálculo inline em `src/features/producao-real/funcionarios/components/CardsSinais.tsx:37` (`const periodosComSinal = s.persistencia.percentual !== null ? Math.rou`); apresentação a partir de :31 |
| `src/features/producao-real/funcionarios/contexto.ts` | Funcionários V1 — agrupamento por contexto (§3, aprovado: produto + operação + máquina, nunca agregado). Reaproveita literalmente `agruparPorContextoMaquina` de Desvios V1 (mesma regra de… | não |
| `src/features/producao-real/funcionarios/index.ts` | Funcionários V1 — orquestrador. Reaproveita literalmente a janela operacional já aprovada em Desvios V1 (semana atual até agora vs. mesmo trecho da semana anterior) — nenhuma lógica de da… | não |
| `src/features/producao-real/funcionarios/thresholds.ts` | Funcionários V1 — thresholds próprios (§5/§6, valores exatos aprovados na instrução). Magnitude (20%/50%) e persistência (40%) são REAPROVEITADAS de Desvios V1 (src/features/producao-real… | não |
| `src/features/producao-real/funcionarios/types.ts` | Funcionários V1 — tipos centrais. Reaproveita literalmente o vocabulário/tipos já aprovados em Desvios V1 (Janela, Evidencia, NivelMagnitude) — nunca redefinidos com outro sentido. Nenhum… | não |
| `src/features/producao-real/visao-geral/components/SituacaoSemanaCard.tsx` | Faixa 2 — Situação da semana (§6/§7, aprovado). Uma linha por produto (previsto, realizado observado vs. previsto, estado) — cada linha é seu próprio número, NUNCA somado entre produtos (… | **MISTO (leve)** — cálculo inline em `src/features/producao-real/visao-geral/components/SituacaoSemanaCard.tsx:60` (`<span className="stx-vg-bar-fill" style={{ width: '${Math.min(100, pct`); apresentação a partir de :31 |
| `src/hooks/useAnaliseFuncionariosProducao.ts` | Funcionários V1 — busca a faixa de datas que cobre a janela operacional completa (atual + anterior, reaproveitando calcularJanelaOperacional de Desvios V1) via obter_indicadores_producao/… | não |
| `src/hooks/useAusenciasFuncionarios.ts` | Consulta + escrita de ausencias_funcionarios — "Faltas e Ausências" V1. Mesmo padrão de useApontamentosRealizados.ts: funcionarioNome fica null aqui de propósito (não embeda funcionarios(… | não |
| `src/hooks/useFuncionarios.ts` | Camada mínima de acesso ao Supabase para funcionários + seus custos extras (funcionario_custos) — únicos dados autorizados nesta etapa, além dos 4 cadastros-base já migrados em useCadastr… | não |
| `src/hooks/useFuncionariosElegibilidade.ts` | Leitura mínima de funcionários (id/nome/ativo) via a view `funcionarios_elegibilidade` — nunca inclui salario_base. Existe só porque, com a RLS de `funcionarios` restrita por permissão (m… | não |
| `src/hooks/useJornadaOficialAusencias.ts` | Jornada oficial de Faltas e Ausências — 07:12–12:00 + 13:00–17:00 = 8h48, independente dos períodos M1-T3 (que têm uma folga operacional de 5min pra bater cartão antes do almoço — ver mig… | não |

### Geração de escala (motor/estado/persistência) (57)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `src/features/escala/EscalaProducaoPage.tsx` | Escala de Produção — tela da supervisão. Mostra a escala gerada no servidor (funcionário × período), alertas gerenciais, troca manual de funcionários em períodos futuros e indisponibilida… | **MISTO (leve)** — cálculo inline em `src/features/escala/EscalaProducaoPage.tsx:233` (`const ultimaAtualizacao = estado.dias.reduce((m, d) => (d.atualizadoEm`); apresentação a partir de :87 |
| `src/features/escala/alertasAgregados.ts` | AGREGAÇÃO DE ALERTAS (Fase 4d, refinamento) — PURA. O snapshot técnico guarda os alertas de CADA corte (nada se apaga); esta camada separa EVENTO NOVO de ESTADO QUE CONTINUA, para a futur… | não |
| `src/features/escala/cobertura.ts` | Cobertura da equipe — diagnóstico PURO sobre a saída do motor da Escala. NÃO é um segundo algoritmo: nada aqui decide quem trabalha onde. O motor (gerarEscala) gera a escala; este módulo … | não |
| `src/features/escala/components/AlertasEscala.tsx` | Lista de alertas da Escala (monta textos a partir de alertas do motor). | **MISTO (leve)** — cálculo inline em `src/features/escala/components/AlertasEscala.tsx:50` (`<div className="stx-esc-muted">{naoAtendida.map((a) => '${nomes.produt`); apresentação a partir de :28 |
| `src/features/escala/components/GradeEscala.tsx` | liberação por período (banco). Período NÃO liberado = PLANO INTERNO/ESTIMADO: nunca é a escala liberada para o chão. | **MISTO (leve)** — cálculo inline em `src/features/escala/components/GradeEscala.tsx:76` (`? a.distribuicao.map((d) => '${nomes.produtos.get(d.produtoId) // "Pro`); apresentação a partir de :34 |
| `src/features/escala/components/ModaisEscala.tsx` | Modais da Escala (troca manual/indisponibilidade) com validação mínima de motivo. | **MISTO (leve)** — limiar/regra inline em `src/features/escala/components/ModaisEscala.tsx:17` (`const motivoValido = motivo.trim().length >= 3;`); apresentação a partir de :18 |
| `src/features/escala/components/RelatoriosEscalaModal.tsx` | "GERAR PDF" da Escala: gera uma NOVA VERSÃO imutável (Escala planejada ou Revezamento executado) e lista as versões da semana. O sistema decide parcial/final; o usuário só escolhe o tipo.… | **MISTO (forte)** — chamada de API em `src/features/escala/components/RelatoriosEscalaModal.tsx:31` (`const r = await fetch('/api/escala/relatorios/${id}/pdf', { headers: {`); apresentação a partir de :25 |
| `src/features/escala/compromisso.ts` | REPARO MÍNIMO DE COMPROMISSO (Fase 4b ext. + 4c) — núcleo PURO, só para o modo sombra. HIERARQUIA: REVEZAMENTO ERGONÔMICO DURO > PERÍODO COMPROMETIDO. O comprometido é protegido contra RE… | não |
| `src/features/escala/desempenho.ts` | PERFORMANCE conhecida por etapa (Fase 4c) — correção MODERADA da capacidade futura. Núcleo puro. n < 3 ⇒ f = 1 n ≥ 3 ⇒ obs = Σ boas / Σ meta, limitada a [0,30 ; 1,30]; peso = n / (n + 6);… | não |
| `src/features/escala/disponibilidade.ts` | Disponibilidade de uma máquina num período (slot) — regra ÚNICA, usada pelo motor e pelo diagnóstico de cobertura: máquina inativa, indisponível na Previsão (semana inteira) ou com ao men… | não |
| `src/features/escala/distribuicao.ts` | DISTRIBUICAO_DA_QUANTIDADE_POR_PRODUTO (item 7, 02/11) — helpers PUROS. Modelo: ALOCACAO FISICA (pessoa + máquina única + operação, `AlocacaoEscala`) × DISTRIBUICAO (quantos peças de cada… | não |
| `src/features/escala/equidade.ts` | Equidade automática (anti-favorecimento) — regra INTERNA do motor. Ideia: para cada operação (e, secundariamente, cada máquina), a exposição REAL de cada funcionário é comparada com a exp… | não |
| `src/features/escala/estabilidade.ts` | ESTABILIDADE COMO DESEMPATE (replanejamento restrito) — núcleo PURO. O replanejamento decide QUAIS postos funcionam em cada período; QUEM ocupa cada posto é, no mais das vezes, indiferent… | não |
| `src/features/escala/execucao.ts` | ATINGIBILIDADE DE EXECUÇÃO e RECUPERAÇÃO (Fase 4c) — núcleo PURO, modo sombra. Situações (partição, avaliada em cada corte c): OK — o plano oficial futuro ainda fecha o restante real (fal… | não |
| `src/features/escala/exposicaoBloco.ts` | REVEZAMENTO POR BLOCO — núcleo PURO (sem IO, sem relógio). Fonte única da regra nova, usada por TODAS as camadas (motor, estabilização de pessoas, verificador independente, validação de t… | não |
| `src/features/escala/folga.ts` | Folga dinâmica de um pool (produto, etapa), em PEÇAS. folga = capacidade restante possível − demanda restante - demanda restante = Rem_P (peças ainda não creditadas); - capacidade restant… | não |
| `src/features/escala/gargaloDinamico.ts` | GARGALO DINÂMICO e CAPACIDADE FUTURA AJUSTADA (replanejamento restrito) — núcleo PURO, só diagnóstico. Pergunta por corte: "qual recurso mais ameaça o RESTO da semana, dada a produção rea… | não |
| `src/features/escala/gerarEscala.ts` | Motor da Escala de Produção — PURO, determinístico, sem I/O. Para cada slot (dia, período) a partir de `aPartirDe`, em ordem: 1. funcionários disponíveis (equipe produtiva sem ausência so… | não |
| `src/features/escala/hashCanonico.ts` | HASH ESTÁVEL (Fase 4d): SHA-256 em TypeScript puro e SÍNCRONO (sem node:crypto/WebCrypto, para o motor ser isomórfico e testável) sobre JSON CANÔNICO (chaves ordenadas, undefined omitido,… | não |
| `src/features/escala/horizonte.ts` | HORIZONTE OPERACIONAL COMPROMETIDO (Fase 4b) — núcleo PURO, usado SÓ pelo modo sombra. O motor oficial não muda. Regra real da fábrica (derivada do relógio e da sequência de períodos, sem… | não |
| `src/features/escala/index.ts` | Barril de exportação do motor da Escala (API pública do módulo). | não |
| `src/features/escala/matching.ts` | Problema de atribuição (min-cost assignment) — algoritmo húngaro O(n³) com potenciais. Matriz quadrada n×n de custos finitos; devolve, para cada linha, a coluna atribuída. Determinístico:… | não |
| `src/features/escala/parametros.ts` | Parâmetros da Escala (tabela escala_parametros) — ENTRADAS CANÔNICAS do motor. Separação conceitual (decisão do dono do produto): - OPERACIONAIS: liga/desliga de recursos, limite padrão d… | não |
| `src/features/escala/preChecagem.ts` | Revalidação da disponibilidade das máquinas poucos minutos ANTES de cada período — funções puras (fuso America/Sao_Paulo). A checagem em si é idempotente e só gera trabalho se algo mudou … | não |
| `src/features/escala/producaoReal.ts` | PRODUÇÃO REAL como sinal do modo sombra (Fase 4c) — núcleo PURO. Nada lê banco: recebe linhas de apontamento já carregadas. Regras: 1. SÓ INFORMAÇÃO DO CORTE: entram apenas linhas de perí… | não |
| `src/features/escala/recomendacaoMaquina.ts` | RECOMENDAÇÃO DE MÁQUINA POR CENÁRIO COMPLETO. Regra do produto: nenhuma máquina é avaliada isoladamente. Há recursos compartilhados entre produtos, então toda recomendação executa DE NOVO… | não |
| `src/features/escala/replanejamentoRestrito.ts` | REPLANEJAMENTO DINÂMICO RESTRITO — núcleo PURO. Transforma a decisão de um corte (DecisaoCorte) numa PROPOSTA de gravação para a Escala oficial, valida-a e explica o que muda e quem conti… | não |
| `src/features/escala/rotacao.ts` | REVEZAMENTO DURO — validação PURA de qualquer alteração manual (troca, arrastar, etc.). Regra definitiva (Fase 4a): a mesma pessoa NUNCA executa a mesma operacao_id em períodos consecutiv… | não |
| `src/features/escala/simulacaoRestrita.ts` | SIMULAÇÃO PERÍODO A PERÍODO do replanejamento restrito — núcleo PURO (sem banco, sem relógio). Serve aos testes e à simulação da semana real: a cada período fechado, gera a produção real … | não |
| `src/features/escala/snapshotSombra.ts` | SNAPSHOT DA DECISÃO SOMBRA (Fase 4d) — PURO. Constrói o registro APPEND-ONLY que o servidor grava em escala_sombra_decisoes. Snapshot = o que se SABIA naquele momento. Resultado posterior… | não |
| `src/features/escala/sombraCorte.ts` | ORQUESTRAÇÃO DE UM CORTE TEMPORAL (Fase 4c) — função PURA: (visão do mundo, corte) -> decisão sombra. Nada de banco, relógio ou escrita: a 4d só liga isto ao fechamento de período / worke… | não |
| `src/features/escala/tempo.ts` | Utilitários de tempo do motor — funções puras. O fuso operacional é America/Sao_Paulo (a fábrica); o motor em si só vê minutos do dia e milissegundos absolutos já calculados por estas fun… | não |
| `src/features/escala/tv-metas/PainelMetasTv.tsx` | PAINEL DE METAS DA FÁBRICA (TV) — apresentação PURA: recebe o modelo já calculado (metasTv.ts). Sem banco, sem relógio de escala, sem nenhum dado financeiro. Leitura a distância: poucos t… | **MISTO (leve)** — cálculo inline em `src/features/escala/tv-metas/PainelMetasTv.tsx:91` (`const excesso = Math.max(largura - marca, 0);`); apresentação a partir de :95 |
| `src/features/escala/tv-metas/metasTv.ts` | TV DE METAS DE PRODUÇÃO — lógica PURA (sem banco, sem relógio, sem nenhum dado financeiro). Entrada: o payload da RPC `tv_metas_producao` (produtos com meta + produção boa agrupada por et… | não |
| `src/features/escala/tv.ts` | Lógica PURA do modo TV: qual é o período AGORA e qual é o PRÓXIMO, e quantos minutos faltam para a troca. A TV só mostra — nunca recalcula escala. O relógio vem do servidor (offset) para … | não |
| `src/features/escala/tv/EscalaTvPage.tsx` | TV da fábrica — PAINEL DE ACOMPANHAMENTO DAS METAS DE PRODUÇÃO (14/11/2026). PASSIVO: só lê (RPC tv_metas_producao, sem dado financeiro). Não gera escala, não troca operador, não libera p… | **MISTO (forte)** — permissão na UI em `src/features/escala/tv/EscalaTvPage.tsx:16` (`const permitido = temPermissao(auth.usuarioLogado, "escala_producao_tv`); apresentação a partir de :21 |
| `src/features/escala/types.ts` | Escala de Produção — contratos do motor PURO (sem I/O, sem relógio, sem banco). Todo o contexto temporal entra como dado (slots já com início/fim absolutos), então o motor é determinístic… | não |
| `src/hooks/useEscalaProducao.ts` | Leitura da Escala de Produção de UMA semana (RLS normal do usuário) e as ações da tela: trocar funcionários, bloquear/liberar recurso e gerar. A geração e o recálculo acontecem no SERVIDO… | não |
| `src/hooks/useEscalaTv.ts` | Modo TV da Escala: SOMENTE leitura. Busca o snapshot do dia (RPC escala_tv_snapshot) e o mantém atualizado por Realtime (escala_producao_dias) + polling de reserva + refetch ao voltar o f… | não |
| `src/hooks/useMetasTv.ts` | TV de metas: SOMENTE leitura. Busca a RPC `tv_metas_producao` (sem nenhum dado financeiro) e a mantém atualizada por polling (15 s) + refetch ao voltar o foco da janela. Nunca escreve, nu… | não |
| `src/hooks/usePreChecagemEscala.ts` | Navegador: 5 minutos antes de cada período, pede ao servidor a revalidação da disponibilidade das máquinas (mesmo endpoint idempotente de sempre: reconcilia Paradas, confere a invariante … | não |
| `src/lib/escala/ausenciaAberta.ts` | Atraso em aberto (e correções/encerramentos) na Escala: janela de indisponibilidade e reconstrução "como era no corte" (sombra). Funções puras — sem IO. | não |
| `src/lib/escala/disparar.ts` | Navegador: pede ao servidor que processe os eventos pendentes da Escala. Fire-and-forget (a ação real já aconteceu; nada aqui pode falhar a ação). | não |
| `src/lib/escala/estado.ts` | Contratos entre o banco (adaptador Supabase) e o orquestrador do servidor. Tudo aqui é dado puro — o motor (src/features/escala) nunca vê Supabase. | não |
| `src/lib/escala/geracaoSemanal.ts` | Geração automática da Escala toda segunda-feira (06:30 America/Sao_Paulo). Lógica PURA/orquestração com dependências injetadas — testável sem banco e sem relógio. O horário UTC do GitHub … | não |
| `src/lib/escala/historicoConsolidado.ts` | Histórico de equidade = SÓ o que de fato já aconteceu (período iniciado até `agoraMs`). As linhas de escala_producao_alocacoes de períodos que ainda não começaram são SAÍDA derivada de | não |
| `src/lib/escala/modoManual.ts` | MODO MANUAL DE OPERAÇÃO — a escala automática NÃO comanda o chão e o apontamento é manual (decisão de 06/11/2026). DEFINIÇÃO ÚNICA (espelha a função SQL `escala_operacao_manual()`): "oper… | não |
| `src/lib/escala/montarEntrada.ts` | Converte o estado bruto do banco na entrada do motor — PURO. Regras daqui (sem inventar nada além do que foi decidido): - pool = (produto, etapa); quantidade = soma dos itens previstos do | não |
| `src/lib/escala/planoIgual.ts` | NO-OP do recálculo oficial: o plano resultante é SEMANTICAMENTE igual ao que já está gravado na região afetada? "Igual" = para cada (data, período, funcionário) da região (períodos com in… | não |
| `src/lib/escala/planoVersionado.ts` | VERSÕES DO PLANO OFICIAL (Fase 4d, integridade temporal) — PURO. O banco grava uma versão append-only a cada mudança relevante da Escala ou da Previsão (escala_plano_versoes). O modo somb… | não |
| `src/lib/escala/processar.ts` | Orquestração do recálculo de UMA semana — independente de Supabase (IO injetado), então o retry por conflito de versão, os casos "ignorado"/ "sem alteração" e a montagem do payload são te… | não |
| `src/lib/escala/revalidarDisponibilidade.ts` | SERVER-ONLY. Revalidação da disponibilidade da Escala: MÁQUINAS (Parada de máquina + bloqueio manual) e FUNCIONÁRIOS (falta, atraso, saída, inatividade, equipe). Chamada pelo worker /api/… | não |
| `src/lib/escala/simularCobertura.ts` | Simulação de cobertura da equipe para a Previsão Semanal — SOMENTE LEITURA. Usa EXATAMENTE as mesmas funções que geram a Escala (montarEntradaEscala + gerarEscala); não existe fórmula par… | não |
| `src/lib/escala/situacaoFuncionario.ts` | Linha do tempo de situação do funcionário (ativo/inativo), BITEMPORAL — espelho exato de public.funcionario_ativo_em (SQL). Funções puras, sem IO. • efetivoEm = quando a mudança passou a … | não |
| `src/lib/escala/sombraServico.ts` | Serviço do MODO SOMBRA (Fase 4d) — independente de Supabase (IO injetado), como processar.ts: fechamento do período, evento lógico único, decisão sombra, snapshot append-only. NUNCA grava… | não |
| `src/lib/escala/sombraSupabase.ts` | SERVER-ONLY. Adaptador Supabase (service_role) do modo sombra: só I/O. Toda a regra está em sombraServico.ts / features/escala. Escreve APENAS em escala_sombra_decisoes (via RPC idempoten… | não |
| `src/lib/escala/supabaseIO.ts` | SERVER-ONLY. Adaptador Supabase (service_role) para o processador da Escala: lê o estado de uma semana, aplica o recálculo via RPC e opera o outbox de eventos. Nada de regra de negócio aq… | não |

### Indicadores (performance/OEE/econômico) (8)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `src/features/producao-real/indicadores/IndicadoresProducaoPage.tsx` | "Indicadores de Produção" V1 — segundo nível da arquitetura de 3 camadas (Dashboard Principal "como está" / Indicadores "por que está assim" / Gestão futura "onde agir"). Só esta camada e… | **MISTO (forte)** — chamada de motor/validação em `src/features/producao-real/indicadores/IndicadoresProducaoPage.tsx:105` (`const totalFixo = useMemo(() => calcularTotalFixoAtivo(fixedCosts), [f`); apresentação a partir de :211 |
| `src/features/producao-real/indicadores/calculations.ts` | "Indicadores de Produção" V1 — motor de cálculo central. Funções puras, sem I/O — consomem as linhas já resolvidas pelas RPCs obter_indicadores_producao/obter_paradas_producao (useIndicad… | não |
| `src/features/producao-real/indicadores/components/EvolucaoDiariaChart.tsx` | Evolução por dia — Performance/Disponibilidade/OEE em linha (sempre a versão agregada de calculations.ts, um ponto por dia) + tabela com o resto das métricas do dia. Nenhuma fórmula aqui,… | **MISTO (leve)** — cálculo inline em `src/features/producao-real/indicadores/components/EvolucaoDiariaChart.tsx:19` (`performance: d.resumo.performancePct === null ? null : Math.round(d.re`); apresentação a partir de :15 |
| `src/features/producao-real/indicadores/economico.ts` | Motor Econômico de Produção V1 — funções puras, sem I/O. Consome os mesmos ApontamentoIndicador[] já buscados por useIndicadoresProducao (nenhuma chamada nova ao banco), reaproveitando o … | não |
| `src/features/producao-real/indicadores/format.ts` | Formatação puramente de apresentação pros Indicadores de Produção (e pro Motor Econômico, que reaproveita este mesmo arquivo) — nenhuma fórmula aqui (isso é só em calculations.ts/economic… | não |
| `src/hooks/useIndicadoresJanelaHistorica.ts` | Validação da Previsão V1 — busca os últimos N dias corridos até agora via obter_indicadores_producao/obter_paradas_producao (mesmas duas RPCs já usadas em Indicadores V1/Paradas V1/Desvio… | não |
| `src/hooks/useIndicadoresProducao.ts` | Indicadores de Produção V1 — busca as duas RPCs somente-leitura (obter_indicadores_producao / obter_paradas_producao, migration 25) e devolve as linhas já no shape de src/features/produca… | não |
| `src/lib/performance.ts` | Classificação oficial de Performance industrial — única fonte de verdade dos limiares (90% / 100%). NÃO recalcula a fórmula (isso continua em src/features/producao-real/calculations.ts, | não |

### Inteligência (consultas IA) (28)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `src/app/dev/intelligence/page.tsx` | Sittech Intelligence V1 — harness mínimo de DEV (§29 da instrução). NÃO é o painel lateral final — só uma superfície pra testar o core (endpoint + tools + evidências + confiança + usage) … | **MISTO (forte)** — persistência Supabase em `src/app/dev/intelligence/page.tsx:51` (`const { data: sessionData } = await supabase.auth.getSession();`); apresentação a partir de :40 |
| `src/features/intelligence/audit.ts` | Sittech Intelligence V1 — auditoria (§24 da instrução). Insert direto em intelligence_audit_log via supabaseAsUser (RLS exige usuario_id = o próprio usuário — nunca grava em nome de outro… | não |
| `src/features/intelligence/causality.ts` | Sittech Intelligence V1 — filtro leve de causalidade (§10/§15 da análise aprovada). Regra: correlação/coincidência NÃO é causa. Isto NÃO é um parser linguístico — é um filtro simples e te… | não |
| `src/features/intelligence/components/IntelligenceTrigger.tsx` | Sittech Intelligence V1 — gatilho global, redesign "Estúdio" (ver design_handoff_sittech_estudio §4B: pill com anel+ponto pulsante, rótulo "Intelligence" e chip "⌘K"). O atalho de teclado… | **MISTO (forte)** — permissão na UI em `src/features/intelligence/components/IntelligenceTrigger.tsx:21` (`const permitido = temPermissao(usuarioLogado, "producao_real_historico`); apresentação a partir de :32 |
| `src/features/intelligence/confidence.ts` | Sittech Intelligence V1 — níveis de confiança (§8/§9 da análise aprovada). Mapeamento verificado contra o código real de cada motor (não é uma convenção nova, é o vocabulário que já existe): | não |
| `src/features/intelligence/conversationContext.ts` | Sittech Intelligence V1 — contexto de conversa (§11/§18 da análise aprovada). Sem memória vetorial, sem persistência entre sessões. Só `ultimoContexto` (entidade + janela da última tool b… | não |
| `src/features/intelligence/dataFetchers.ts` | Sittech Intelligence V1 — busca de dados server-side. Réplica FIEL do mapeamento de linha já usado em src/hooks/useIndicadoresJanelaHistorica.ts, usePrevisoes.ts, useProdutos.ts, useMaqui… | não |
| `src/features/intelligence/dates.ts` | Sittech Intelligence V1 — normalização determinística de janelas temporais (§9/§14 da análise aprovada). O LLM NUNCA calcula datas — só escolhe um `JanelaChave` semântico; esta função con… | não |
| `src/features/intelligence/entities.ts` | Sittech Intelligence V1 — resolução determinística de entidades (§10 da análise aprovada). O LLM NUNCA inventa um ID — só manda um nome/alias em texto livre ("Embalagem 17", "Luva 3/4"); … | não |
| `src/features/intelligence/evals/casos.ts` | Sittech Intelligence V1 — conjunto oficial de evals (§30-40 da instrução). Dados puros — não chama API real. Dividido em: tipo "A" — determinístico/tool-routing: o que é verificável AGORA, | não |
| `src/features/intelligence/format.ts` | Sittech Intelligence V1 — UI/UX (etapa de painel lateral). Camada de APRESENTAÇÃO apenas — nunca recalcula nada. Recebe o `value` exatamente como veio na evidência (já calculado pelo moto… | não |
| `src/features/intelligence/orchestrator.ts` | Sittech Intelligence V1 — orquestrador (§1/§6/§7/§15/§19/§20 da instrução). Único lugar que fala com o provider e decide quando parar. Fluxo: pergunta -> LLM escolhe tools (schema fechado… | não |
| `src/features/intelligence/providers/index.ts` | Sittech Intelligence V1 — fábrica de provider (§2/§3 da instrução). Único ponto que decide QUAL provider/modelo usar — o resto do sistema só conhece a interface IntelligenceProvider e cha… | não |
| `src/features/intelligence/providers/openai.ts` | Sittech Intelligence V1 — adapter OpenAI (§2/§42 da instrução). Único arquivo que importa o SDK `openai` — nada mais no sistema depende dele diretamente. Usa a Responses API (client.respo… | não |
| `src/features/intelligence/providers/types.ts` | Sittech Intelligence V1 — abstração de provider (§2 da instrução). O resto do sistema (orquestrador, tools, endpoint) nunca importa o SDK de um fornecedor específico — só este contrato. T… | não |
| `src/features/intelligence/rateLimit.ts` | Sittech Intelligence V1 — rate limit (§25 da instrução): 30 perguntas por usuário por hora. Proteção contra abuso/loop/custo, não um sistema de créditos. Implementação em memória do PROCE… | não |
| `src/features/intelligence/systemPrompt.ts` | Sittech Intelligence V1 — instrução central do provider. Único lugar onde essas regras são escritas em prosa — nunca duplicadas em outro arquivo (as tools/orquestrador aplicam a parte det… | não |
| `src/features/intelligence/tools/getDeviations.ts` | Tool 5/7 — wrapper direto de gerarFilaDesvios (Desvios V1). Já deduplicado e priorizado (severidade -> recência -> impacto -> persistência) — a tool NUNCA reordena nem cria um score novo.… | não |
| `src/features/intelligence/tools/getDowntimeAnalysis.ts` | Tool 4/7 — wrapper direto de calcularResumoParadas + calcularParetoParadasPorMetrica + calcularRecorrenciaParadas + agruparParadasPorMaquina (Paradas V1). Nunca soma minutos/R$/peças no | não |
| `src/features/intelligence/tools/getEconomicSummary.ts` | Tool 7/7 — wrapper direto de calcularResumoEconomico + calcularCustoIndustrialAproximado + calcularMargemProcessamento (Motor Econômico). Exige `financeiro` EXPLICITAMENTE além de | não |
| `src/features/intelligence/tools/getEmployeeAnalysis.ts` | Tool 6/7 — wrapper direto de gerarAnaliseFuncionarios (Funcionários V1). Regra dura (§11/§16 da análise aprovada, reforçada pela implementação): SEM funcionarioNome, devolve só a CONTAGEM… | não |
| `src/features/intelligence/tools/getFactoryOverview.ts` | Tool 1/7 — wrapper direto de gerarVisaoGeralProducaoReal (Visão Geral V1, já publicada). Zero cálculo novo. Janela fixa (semana atual + 14/28 dias internos, exatamente como a tela já faz)… | não |
| `src/features/intelligence/tools/getForecastStatus.ts` | Tool 2/7 — wrapper direto de gerarValidacaoPrevisao (Validação da Previsão V1). Zero cálculo novo, zero teto em Performance/recursos, máquinas paralelas somam / etapas sequenciais MIN já … | não |
| `src/features/intelligence/tools/getProductionSummary.ts` | Tool 3/7 — wrapper direto de calcularResumoIndicadores + agrupamentos oficiais (Indicadores V1). Cobre "minha produtividade melhorou", "qual operação está abaixo da meta", e (encadeada co… | não |
| `src/features/intelligence/tools/index.ts` | Sittech Intelligence V1 — registro das 7 tools (§4 da instrução: exatamente estas, get_machine_analysis/get_product_analysis ficam fora desta V1). | não |
| `src/features/intelligence/tools/types.ts` | Sittech Intelligence V1 — contrato comum de tool (§5/§6/§12 da análise aprovada). Cada tool: (1) valida permissão server-side, (2) resolve janela/entidades deterministicamente, (3) chama … | não |
| `src/features/intelligence/types.ts` | Sittech Intelligence V1 — tipos centrais. Nenhuma fórmula mora aqui — só o vocabulário estruturado que amarra tools/evidências/confiança/ permissões em cima dos motores determinísticos já… | não |
| `src/features/intelligence/useIntelligencePanel.ts` | Sittech Intelligence V1 — UI/UX (painel lateral). Controlador único do painel: abrir/fechar, conversa da sessão atual, envio, erro, timing. NENHUMA regra de negócio mora aqui — só chama o… | não |

### Notificações push (2)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `src/components/shell/AccountModal.tsx` | Formato do `UsuarioLogado` (useAuthSession.ts) — mesmo componente usado pelo app legado e pelas rotas migradas, ambos já 100% Supabase Auth. `id` é usado só pela seção de notificações aba… | **MISTO (forte)** — efeito assíncrono (IO) em `src/components/shell/AccountModal.tsx:50` (`await desativarNotificacoes();`); apresentação a partir de :64 |
| `src/lib/push/browserPush.ts` | Fluxo de "Ativar/Desativar notificações" — Web Push padrão (sem Firebase, sem serviço externo). Nada aqui roda automaticamente: só é chamado a partir de um clique explícito do usuário (ve… | não |

### Paradas / ocorrências (17)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `src/features/producao-real/AbrirOcorrenciaModal.tsx` | Fluxo "Informar máquina parada" (abrir ocorrência) — independente do apontamento de período. Máquina é um campo aqui (não vem definida por clique de card): a lista já vem filtrada pelo ch… | **MISTO (forte)** — persistência Supabase em `src/features/producao-real/AbrirOcorrenciaModal.tsx:74` (`.from("motivos_parada")`); apresentação a partir de :83 |
| `src/features/producao-real/EncerrarOcorrenciaModal.tsx` | Fluxo "Encerrar ocorrência" — aberto a partir do pill "PARADA AGORA" do card (ação independente da ação de período do mesmo card). Mostra o contexto congelado na abertura (produto/funcion… | **MISTO (forte)** — persistência Supabase em `src/features/producao-real/EncerrarOcorrenciaModal.tsx:44` (`const { data, error } = await supabase.rpc("encerrar_ocorrencia_maquin`); apresentação a partir de :61 |
| `src/features/producao-real/ParadasManuaisEditor.tsx` | Seção "Paradas do período" reaproveitada tanto no apontamento novo (ApontamentoModal) quanto na edição (ResumoApontamentoModal) — mesma UX nos dois lugares, de propósito. Paradas automáti… | **MISTO (leve)** — cálculo inline em `src/features/producao-real/ParadasManuaisEditor.tsx:78` (`(paradasAutomaticas // []).reduce((soma, p) => soma + p.minutos, 0) +`); apresentação a partir de :81 |
| `src/features/producao-real/indicadores/components/ParetoParadas.tsx` | Pareto dos motivos de parada — barras (minutos por motivo) + linha de % acumulado, clássico 80/20. Clicar num motivo abre o drill-down: quais máquina/operação/produto tiveram aquele motiv… | **MISTO (leve)** — cálculo inline em `src/features/producao-real/indicadores/components/ParetoParadas.tsx:26` (`const dadosGrafico = pareto.map((p) => ({ nome: p.motivoNome, minutos:`); apresentação a partir de :24 |
| `src/features/producao-real/paradas/ParadasPage.tsx` | Paradas V1 — "onde e por que perdemos tempo/capacidade" (distinto de Produtividade/Economia, que respondem "quanto produzimos"). Reaproveita integralmente obter_indicadores_producao/obter… | **MISTO (forte)** — chamada de motor/validação em `src/features/producao-real/paradas/ParadasPage.tsx:101` (`const totalFixo = useMemo(() => calcularTotalFixoAtivo(fixedCosts), [f`); apresentação a partir de :193 |
| `src/features/producao-real/paradas/calculations.ts` | Paradas V1 — motor de cálculo central. Funções puras, sem I/O. Reaproveita o motor de Indicadores V1 (agrupamento, GrupoIndicadores, ApontamentoIndicador) e o Motor Econômico V1 (mesma di… | não |
| `src/features/producao-real/paradas/components/DrillDownParadasLista.tsx` | Lista detalhada — paradas manuais continuam uma linha por registro, exatamente como antes. Paradas de ORIGEM OCORRÊNCIA são agrupadas por ocorrencia_id (migration 34, "uma ocorrencia_maqu… | **MISTO (forte)** — chamada de motor/validação em `src/features/producao-real/paradas/components/DrillDownParadasLista.tsx:114` (`<span>{formatarBRLIndicador(calcularCustoTempoOciosoParada(p))}</span>`); apresentação a partir de :72 |
| `src/features/producao-real/paradas/components/EvolucaoTendenciaParadas.tsx` | Evolução diária de paradas + tendência (default: últimos 7 dias vs 7 dias anteriores a esses, dentro do que já foi carregado pelo filtro — nenhuma chamada nova ao banco). calcularComparat… | **MISTO (forte)** — chamada de motor/validação em `src/features/producao-real/paradas/components/EvolucaoTendenciaParadas.tsx:61` (`const comparativo = calcularComparativoTendenciaParadas(paradasJanelaA`); apresentação a partir de :69 |
| `src/features/producao-real/paradas/components/ParetoParadasSeletor.tsx` | Pareto de paradas com seletor de métrica (minutos/quantidade/custo/ capacidade) — nunca um "ranking econômico inteligente", só ordena pela métrica escolhida. Drill-down por máquina reagru… | **MISTO (leve)** — cálculo inline em `src/features/producao-real/paradas/components/ParetoParadasSeletor.tsx:56` (`valor: p.baseConfiavel ? Math.round(p.valor) : 0,`); apresentação a partir de :52 |
| `src/features/producao-real/paradas/components/RecorrenciaParadas.tsx` | Recorrência — unidade oficial (data, periodo_id). Distingue visualmente evento isolado longo (poucos períodos afetados, duração média alta) de problema recorrente (muitos períodos afetado… | **MISTO (forte)** — chamada de motor/validação em `src/features/producao-real/paradas/components/RecorrenciaParadas.tsx:15` (`const itens = calcularRecorrenciaParadas(paradas, apontamentos);`); apresentação a partir de :17 |
| `src/features/producao-real/paradas/components/ResumoParadasCards.tsx` | Cards principais de Paradas — sempre consome ResumoParadas já pronto de calculations.ts, nunca recalcula nada aqui. | **MISTO (leve)** — cálculo inline em `src/features/producao-real/paradas/components/ResumoParadasCards.tsx:11` (`const arredondado = Math.round(min);`); apresentação a partir de :18 |
| `src/features/producao-real/paradas/components/SemProducaoResumoView.tsx` | "Sem produção" — SEMPRE separado do Pareto/análise de paradas. Só contagens (fato), nunca minutos/custo/capacidade inventados aqui. | **MISTO (forte)** — chamada de motor/validação em `src/features/producao-real/paradas/components/SemProducaoResumoView.tsx:28` (`const resumo = calcularSemProducaoResumo(apontamentos);`); apresentação a partir de :10 |
| `src/features/producao-real/visao-geral/components/ParadasResumoCard.tsx` | Faixa 5 — Paradas (§10, aprovado). Números executivos, cada um de sua unidade — minutos, R$ (custo do tempo ocioso), peças (capacidade local perdida) — nunca somados/misturados entre si. … | **MISTO (leve)** — cálculo inline em `src/features/producao-real/visao-geral/components/ParadasResumoCard.tsx:81` (`<span key={f.motivoNome} style={{ flex: Math.max(f.percentualDoTotal, `); apresentação a partir de :34 |
| `src/hooks/useMaquinasIndisponiveisAgora.ts` | Máquinas com causa de indisponibilidade ABERTA agora (Parada de máquina ou bloqueio manual da Escala) — a mesma verdade da Escala. Atualiza ao voltar para a aba e a cada 60 s. Se a leitur… | não |
| `src/hooks/useMotivosParada.ts` | Motivos de parada pra uso MANUAL dentro do apontamento (Setup/Troca, Falta de material etc — os operacionais do cadastro, mas sem excluir Quebra/Manutenção/Outros: "demais motivos existen… | não |
| `src/hooks/useOcorrenciasAbertas.ts` | Ocorrências de máquina em aberto (encerrada_em IS NULL) — select pequeno e direto, mesmo padrão já usado por useProducaoRealPainel.ts (mesma tabela, mesma policy RLS `usuario_ativo_full_a… | não |
| `src/hooks/useParadasProducao.ts` | Paradas V1 — busca obter_indicadores_producao (contexto/denominadores), obter_paradas_producao (migration 34, segmentos reais já com ocorrencia_id/janela real) e obter_trechos_ocorrencia_… | não |

### Permissões/autorização (5)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `src/components/shell/Sidebar.tsx` | Logo oficial (src/lib/logos.ts, mesmos assets já usados no LoginScreen) — troca com o tema, igual lá; nunca recriado/estilizado. | **MISTO (forte)** — permissão na UI em `src/components/shell/Sidebar.tsx:159` (`{(temPermissao(usuarioLogado, "financeiro") // temPermissao(usuarioLog`); apresentação a partir de :56 |
| `src/features/intelligence/auth.ts` | Sittech Intelligence V1 — autenticação e permissões (§12/§13/§15 da análise aprovada). Princípio central: Intelligence roda SEMPRE com a sessão real do usuário (RLS normal) — nunca servic… | não |
| `src/lib/escala/autorizacaoWorker.ts` | Autorização do worker /api/escala/drenar. Aceita DUAS credenciais, ambas como `Authorization: Bearer …`: 1) CRON_SECRET (Vercel Cron, GitHub Actions) — comparação em tempo constante; | não |
| `src/lib/permissoes.ts` | Catálogo único das permissões de módulo — mesma lista do CHECK de usuario_permissoes (migration 20260902190000). Fonte única pro formulário de usuário, pro Sidebar e pro gate de cada pági… | não |
| `src/lib/supabase-admin.ts` | SERVER-ONLY. Cliente Supabase com a service_role key — nunca importar este arquivo de um Client Component, de um hook que roda no navegador, ou de qualquer código que possa ser incluído n… | não |

### Persistência (hooks/serviços) (13)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `src/hooks/useAuditoria.ts` | Leitura de public.auditoria. Só leitura — o registro de novas entradas continua centralizado em registrarAuditoria (useAuthSession.ts), único ponto de escrita hoje. RLS (auditoria_select_… | não |
| `src/hooks/useAuthSession.ts` | Sessão de autenticação — Supabase Auth (login, sessão, logout, troca da própria senha) usado por toda rota autenticada do app, incluindo o monólito legado (SittechApp.tsx, rota "/"). Sem … | não |
| `src/hooks/useCadastrosBase.ts` | Camada mínima de acesso ao Supabase pros 4 cadastros-base já aprovados pra migração: categorias, operacoes, periodos, configuracoes_empresa. O banco já é a fonte de verdade pras 20 tabela… | não |
| `src/hooks/useImagensProdutos.ts` | Fotos dos produtos (bucket privado `produtos-imagens`): carrega o caminho de cada produto e gera URLs assinadas (1 h) para exibir. Tolerante: sem a migration (coluna/bucket ausentes) ou e… | não |
| `src/hooks/useMaquinas.ts` | Camada mínima de acesso ao Supabase para máquinas — único dado autorizado nesta etapa, além dos cadastros-base e funcionários já migrados. O frontend continua recebendo Maquina no formato… | não |
| `src/hooks/useMetaSemanalShell.ts` | Valores que o Sidebar precisa para o card "Meta semanal" (só aparece para quem tem a permissão Financeiro) — MESMA fórmula já usada em todas as rotas (ver AusenciasPage/PrevisaoSemanalPag… | não |
| `src/hooks/useOperacoesComId.ts` | Leitura mínima de operações (id/nome) — useCadastrosBase já busca `operacoes`, mas só expõe nomes (string[], formato herdado da tela de Custo por Hora). Indicadores de Produção precisa fi… | não |
| `src/hooks/useProdutos.ts` | Camada mínima de acesso ao Supabase para produtos + roteiro de fabricação (roteiro_etapas, roteiro_etapa_maquinas) — únicos dados autorizados nesta etapa, além de cadastros-base, funcioná… | não |
| `src/hooks/useProdutosElegiveisPorMaquina.ts` | Produtos elegíveis pra uma máquina, via roteiro_etapas + roteiro_etapa_maquinas — mesma elegibilidade que registrar_apontamento_producao/editar_apontamento_producao validam no servidor, s… | não |
| `src/hooks/useUsuarios.ts` | Camada de acesso a public.usuarios (perfis de usuário reais, distintos do array legado do blob). Criação de conta e redefinição de senha de OUTRO usuário exigem privilégio de service_role… | não |
| `src/hooks/useWipModo.ts` | Modo do adicional por etapa (parâmetro `wip_modo` em escala_parametros, via RPC `escala_wip_modo`). Qualquer falha = "desligado": a tela cai no formulário anterior, nunca no novo. | não |
| `src/services/backup-service.ts` | Gera o texto de "Backup completo" (aba "Importar dados") a partir dos dados reais do Supabase (cada campo já lido pela tela via seu hook — useCustos, useCadastrosBase, useFuncionarios, us… | não |
| `src/services/supabase-client.ts` | Client Supabase único, reutilizado por toda autenticação do app. Só usa variáveis públicas (URL + anon key) — protegidas pelas policies de RLS já aplicadas no banco. NUNCA importar a serv… | não |

### Previsão × produção real (12)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `src/features/producao-real/validacao-previsao/ValidacaoPrevisaoPage.tsx` | Validação da Previsão V1 — "com o que já produzimos e a capacidade que ainda resta, vamos cumprir a previsão desta semana?". Reaproveita usePrevisoes (Previsão Semanal, fonte oficial do R… | **MISTO (forte)** — chamada de motor/validação em `src/features/producao-real/validacao-previsao/ValidacaoPrevisaoPage.tsx:80` (`const periodosComDuracao = useMemo(() => calcularPeriodosComDuracao(pe`); apresentação a partir de :118 |
| `src/features/producao-real/validacao-previsao/capacidadeProvavel.ts` | Validação da Previsão V1 — capacidade provável (§8/§9, aprovado; CORRIGIDO DUAS VEZES após bloqueios matemáticos: ver histórico abaixo). DECOMPOSIÇÃO OEE DO CONTEXTO — UMA perda entra UMA… | não |
| `src/features/producao-real/validacao-previsao/capacidadeTeorica.ts` | Validação da Previsão V1 — capacidade teórica restante (§6, aprovado). NÃO duplica a lógica de roteiro/compartilhamento/fator global/máquina limitante — reaproveita `calcularCapacidadeMax… | não |
| `src/features/producao-real/validacao-previsao/estado.ts` | Validação da Previsão V1 — classificação de estado (§13, aprovado). SOMENTE estes 5 estados, sem score, regras literais à instrução. | não |
| `src/features/producao-real/validacao-previsao/evidencias.ts` | Validação da Previsão V1 — evidências (§15/§16/§17, aprovado). Nunca entram no número de capacidade — só contexto. Reaproveita detectarPossivelRestricaoOperacional (Motor Econômico V1) e | não |
| `src/features/producao-real/validacao-previsao/index.ts` | Validação da Previsão V1 — orquestrador. Junta tempo restante + capacidade teórica/provável (reaproveitando o motor de Capacidade já existente) + evidências + classificação de estado. Nen… | não |
| `src/features/producao-real/validacao-previsao/producaoAcabada.ts` | Validação da Previsão V1 — produção acabada observada (§2/§4, aprovado). Reaproveita EXATAMENTE a regra já oficial de Indicadores V1/Motor Econômico V1/Desvios V1/Funcionários V1: good SO… | não |
| `src/features/producao-real/validacao-previsao/tempoRestante.ts` | Validação da Previsão V1 — tempo restante (§5, aprovado). TypeScript puro. Convenção V1 centralizada aqui (nunca espalhada): dias_uteis_semana = N significa os primeiros N dias corridos a… | não |
| `src/features/producao-real/validacao-previsao/thresholds.ts` | Validação da Previsão V1 — thresholds próprios (§10/§11, valores exatos aprovados na instrução). Único local do domínio com esses números — nunca espalhados pelos componentes. | não |
| `src/features/producao-real/validacao-previsao/types.ts` | Validação da Previsão V1 — tipos centrais. Reaproveita literalmente o vocabulário já aprovado em Desvios V1 (Evidencia) — nunca redefinido com outro sentido. Nenhuma fórmula oficial mora … | não |
| `src/hooks/useApontadoRealSemana.ts` | Apontado real da(s) semana(s) (Produção Real) para a Previsão semanal — SÓ LEITURA. Uma chamada ao banco por semana (agregada no servidor): nada de N consultas por produto. A regra de "úl… | não |
| `src/hooks/useRealizadoPrevisao.ts` | Realizado da Previsão Semanal, vindo de Produção Real — só a leitura (RPC obter_realizado_previsao_por_semana, migration 20). Devolve, por produto_id, a produção BOA (quantidade_produzida… | não |

### Previsão semanal (17)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `src/features/previsao/PrevisaoSemanalPage.tsx` | Tela da Previsão semanal: lê/grava previsões no Supabase, escolhe metodologia (legado × apontado real), monta andamento, possível e histórico. | **MISTO (forte)** — persistência Supabase em `src/features/previsao/PrevisaoSemanalPage.tsx:310` (`const { data: prev, error: e1 } = await supabase.from("previsoes").sel`); apresentação a partir de :357 |
| `src/features/previsao/apontadoReal.ts` | "APONTADO REAL" da Previsão semanal — DIAGNÓSTICO: quantas peças BOAS do produto foram concluídas segundo a Produção Real, contando SOMENTE a ÚLTIMA etapa do roteiro (uma peça passa por v… | não |
| `src/features/previsao/components/CoberturaEquipe.tsx` | Cobertura da equipe na Previsão Semanal. Pergunta que responde ANTES de gerar a Escala: "a carga programada é suficiente para manter 100% da equipe produtiva ocupada?". A resposta vem do … | **MISTO (leve)** — cálculo inline em `src/features/previsao/components/CoberturaEquipe.tsx:91` (`const total = Math.round(min);`); apresentação a partir de :203 |
| `src/features/previsao/components/EstoqueIntermediario.tsx` | Estoque intermediário (WIP) na Previsão — bloco recolhível e simples (não é um módulo de estoque). ESTIMADO é só consulta; só o CONFIRMADO entra no planejamento (reduz o que a etapa orige… | **MISTO (leve)** — cálculo inline em `src/features/previsao/components/EstoqueIntermediario.tsx:94` (`setQtd(modo === "confirmar" ? String(Math.max(0, Math.round(c.estimado`); apresentação a partir de :67 |
| `src/features/previsao/components/ItensPrevistos.tsx` | Itens previstos: seleção de máquinas por etapa (por rota no produto único) e horas-pessoa demandadas. | **MISTO (leve)** — cálculo inline em `src/features/previsao/components/ItensPrevistos.tsx:84` (`const horasPessoaDemandadas = ehIndisponivel(analise) ? 0 : analise.ma`); apresentação a partir de :87 |
| `src/features/previsao/components/ProdutosProgramados.tsx` | "Itens previstos" (tabela de comparação) — visão consolidada por produto: Previsto, Possível (capacidade — calcularCapacidadeMaximaSemana, inalterado), Apontado real, Falta e % concluído. | **MISTO (leve)** — cálculo inline em `src/features/previsao/components/ProdutosProgramados.tsx:49` (`const pctBarra = p.concluidoPct === null ? 0 : Math.min(100, Math.max(`); apresentação a partir de :32 |
| `src/features/previsao/components/ProdutosProgramadosLegado.tsx` | METODOLOGIA HISTÓRICA (Realizado manual) — componente anterior à feature do Apontado real, usado só para semanas anteriores a APONTADO_REAL_PROGRESSO_DESDE (vigencia.ts). "Itens previstos… | **MISTO (leve)** — cálculo inline em `src/features/previsao/components/ProdutosProgramadosLegado.tsx:59` (`const pctBarra = p.concluidoPct === null ? 0 : Math.min(100, Math.max(`); apresentação a partir de :41 |
| `src/features/previsao/components/StatusProgramacao.tsx` | "Status da programação" — o bloco de atingibilidade (Planejamento × Capacidade), recolhível. Mesmo conteúdo que já existia em dois painéis separados na página (capacidade em R$ + análise … | **MISTO (leve)** — cálculo inline em `src/features/previsao/components/StatusProgramacao.tsx:147` (`<div className={'stx-analise-barra-fill stx-status-${m.status}'} style`); apresentação a partir de :37 |
| `src/features/previsao/confirmacaoSugestao.ts` | Resumo da confirmação de "Aplicar sugestão" de carga adicional — função PURA (a modal só mostra). Confirmar apenas PREENCHE a coluna Adicional para revisão; nada é salvo. | não |
| `src/features/previsao/encerramento.ts` | PRODUTO ENCERRADO NA SEMANA (08/11/2026). Funções puras. A Previsão guarda, por produto, a META ORIGINAL que havia sido prevista e o carimbo do encerramento (tabela previsao_encerramentos… | não |
| `src/features/previsao/estoqueIntermediarioTexto.ts` | Textos do bloco "Estoque intermediário" — funções PURAS (a tela só mostra). | não |
| `src/features/previsao/formatPct.ts` | Percentual em pt-BR com 1 casa ("20,2%"); null = N/A. Sem teto: 105% aparece como 105,0%. | não |
| `src/features/previsao/pdf.ts` | Gerador do relatório HTML "Programação de Produção" (baixa um .html que o usuário abre e imprime como PDF via Cmd+P). Extraído de SittechApp.tsx — mesma função, mesmo documento gerado, só… | não |
| `src/features/previsao/progressoLegado.ts` | METODOLOGIA HISTÓRICA (Realizado manual) — cópia fiel do cálculo anterior à feature do Apontado real, usada SOMENTE para semanas anteriores a APONTADO_REAL_PROGRESSO_DESDE (ver vigencia.t… | não |
| `src/features/previsao/progressoSemana.ts` | Progresso da semana na Previsão — Previsto / Possível / APONTADO REAL / Falta / % concluído / valores em R$. Funções puras. VIGÊNCIA: estas funções valem SÓ para semanas >= APONTADO_REAL_… | não |
| `src/features/previsao/vigencia.ts` | VIGÊNCIA da metodologia de acompanhamento da Previsão (decisão de negócio de 27/10/2026). - Semanas ANTERIORES a APONTADO_REAL_PROGRESSO_DESDE: metodologia HISTÓRICA, exatamente a que exi… | não |
| `src/hooks/usePrevisoes.ts` | Camada mínima de acesso ao Supabase para Previsão Semanal (previsoes, previsao_itens, previsao_item_maquinas, previsao_maquinas_indisponiveis) — únicos dados autorizados nesta etapa, além… | não |

### Produção real / apontamentos (26)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `src/app/dev/apontamento-simplificado/page.tsx` | Apontamento simplificado — harness de DEV (sem banco, sem login): intercepta fetch('/api/escala/fechamento/*') com dados scriptados para revisar a UX e tirar screenshots. NÃO é tela de pr… | **MISTO (forte)** — efeito assíncrono (IO) em `src/app/dev/apontamento-simplificado/page.tsx:41` (`await new Promise((r) => setTimeout(r, 250));`); apresentação a partir de :73 |
| `src/features/producao-real/ApontamentoModal.tsx` | Formulário de "Registrar produção" da Produção Real V1 — máquina e período já vêm definidos (não são campos), etapa/operação e meta nunca aparecem aqui. Produto é filtrado pelos elegíveis… | **MISTO (forte)** — persistência Supabase em `src/features/producao-real/ApontamentoModal.tsx:93` (`? await supabase.rpc("registrar_apontamento_producao_retroativo", {`); apresentação a partir de :154 |
| `src/features/producao-real/ApontamentosRealizadosPage.tsx` | "Apontamentos realizados" — consulta simples da Produção Real V1, não é dashboard. Filtros compactos e recolhíveis, lista compacta, toque numa linha abre o resumo (e, de lá, a edição). Nu… | **MISTO (forte)** — chamada de motor/validação em `src/features/producao-real/ApontamentosRealizadosPage.tsx:80` (`const totalFixo = useMemo(() => calcularTotalFixoAtivo(fixedCosts), [f`); apresentação a partir de :137 |
| `src/features/producao-real/PeriodoSeletorModal.tsx` | "Outro período" — seletor de data+período pra lançamento retroativo. Só mostra períodos válidos: dias anteriores (todos os 6 períodos) ou períodos de hoje que já terminaram — nunca períod… | **MISTO (leve)** — derivação em useMemo em `src/features/producao-real/PeriodoSeletorModal.tsx:24` (`const hoje = useMemo(() => dataLocalSP(), []);`); apresentação a partir de :39 |
| `src/features/producao-real/ProducaoRealPainelPage.tsx` | Tela principal de chão de fábrica da Produção Real V1 — grade de máquinas do período (atual ou "outro período") + ocorrências de máquina. Ocorrência (PARADA AGORA) e estadoPeriodo (PENDEN… | **MISTO (forte)** — chamada de motor/validação em `src/features/producao-real/ProducaoRealPainelPage.tsx:149` (`const totalFixo = useMemo(() => calcularTotalFixoAtivo(fixedCosts), [f`); apresentação a partir de :182 |
| `src/features/producao-real/RegularizacaoHistoricaModal.tsx` | REGULARIZAR APONTAMENTOS ANTERIORES — modo administrativo (admin / perfil superior) para registrar o que REALMENTE aconteceu num dia passado liberado. Campos livres (período, máquina, ope… | **MISTO (forte)** — persistência Supabase em `src/features/producao-real/RegularizacaoHistoricaModal.tsx:77` (`const { data: r, error } = await supabase.rpc("regularizacao_historica`); apresentação a partir de :142 |
| `src/features/producao-real/ResumoApontamentoModal.tsx` | Resumo completo de um apontamento realizado + edição — máquina, data e período NUNCA são editáveis nesta V1 (mostrados só como texto). Conversão sem_producao -> produzindo: só quando `pod… | **MISTO (forte)** — persistência Supabase em `src/features/producao-real/ResumoApontamentoModal.tsx:104` (`.from("apontamento_paradas")`); apresentação a partir de :116 |
| `src/features/producao-real/SemProducaoModal.tsx` | Fluxo "Sem produção neste período" — máquina e período já definidos, só motivo (+ descrição obrigatória quando o motivo é "Outro"). Nunca mostra produto, funcionário, meta, Performance, O… | **MISTO (forte)** — persistência Supabase em `src/features/producao-real/SemProducaoModal.tsx:61` (`? await supabase.rpc("registrar_sem_producao_retroativo", {`); apresentação a partir de :88 |
| `src/features/producao-real/apontamento-simplificado/PassoApontamentos.tsx` | PASSOS 1 e 2 do fechamento: postos PROGRAMADOS pré-preenchidos pela escala (normalmente só produzido e refugo) + NÃO PRODUZIU + `+ ADICIONAR APONTAMENTO`. TUDO editável (máquina, operador… | **MISTO (leve)** — cálculo inline em `src/features/producao-real/apontamento-simplificado/PassoApontamentos.tsx:15` (`const fmt = (n: number) => Math.round(n).toLocaleString("pt-BR");`); apresentação a partir de :62 |
| `src/features/producao-real/apontamento-simplificado/api.ts` | Cliente do apontamento simplificado (navegador → /api/escala/fechamento/apontamentos). Sem regra de negócio: o servidor valida tudo de novo. | não |
| `src/features/producao-real/apontamento-simplificado/diff.ts` | PLANEJADO × REAL — divergências (espelho da RPC). O resultado é derivado; o planejado em si nunca é alterado. | não |
| `src/features/producao-real/apontamento-simplificado/linhas.ts` | PASSOS 1 e 2 — edição das linhas. TUDO é editável (máquina, operador, produto), sem bloqueio: o que vale é a realidade do chão. O planejado NUNCA é tocado: nenhuma função aqui cria um nov… | não |
| `src/features/producao-real/apontamento-simplificado/modo.ts` | FLAG do apontamento simplificado (escala_parametros). Padrão DESLIGADO: sem ela nada muda no fechamento nem no painel. | não |
| `src/features/producao-real/apontamento-simplificado/motivos.ts` | NÃO PRODUZIU — motivos da tela × `sem_producao` existente. O banco (CHECK de apontamentos_producao) aceita 5 motivos grossos; o motivo FINO fica em apontamento_planejado_real.motivo_nao_p… | não |
| `src/features/producao-real/apontamento-simplificado/passos.ts` | Os 6 PASSOS do fechamento (estado puro, para a barra de progresso e para testar o fluxo): 1 Apontamentos dos postos programados · 2 Apontamentos extras · 3 Inventário intermediário físico… | não |
| `src/features/producao-real/apontamento-simplificado/payload.ts` | Leitura ESTRITA do corpo do salvamento (servidor): nunca confia no cliente. Devolve linhas da RPC ou o erro. | não |
| `src/features/producao-real/apontamento-simplificado/prefill.ts` | PASSO 1 — pré-preenchimento pela escala: só os postos PROGRAMADOS no período (plano oficial), agrupados por máquina. Funções puras. | não |
| `src/features/producao-real/apontamento-simplificado/tipos.ts` | APONTAMENTO SIMPLIFICADO no fechamento do período — tipos puros (sem IO). Ver docs/apontamento-simplificado.md. Regra de ouro: o PLANEJADO (plano oficial do período) é somente leitura; o … | não |
| `src/features/producao-real/apontamento-simplificado/validacao.ts` | Validação das linhas (domínio puro). Regra de completude do fechamento: todo posto PROGRAMADO tem produzido (+refugo) OU NÃO PRODUZIU com motivo; extras são opcionais, mas uma extra inici… | não |
| `src/features/producao-real/calculations.ts` | Cálculo de Performance mostrado na confirmação do apontamento — única fórmula usada nesta etapa (nenhum OEE/disponibilidade/qualidade/custo aqui, de propósito). Usa só os snapshots já gra… | não |
| `src/features/producao-real/lancamentosMaquina.ts` | VÁRIOS LANÇAMENTOS POR MÁQUINA/PERÍODO (06/11/2026): a máquina pode ter DOIS PRODUTOS no mesmo período ou TROCAR DE OPERADOR dentro dele; cada linha é um lançamento (única por máquina+pro… | não |
| `src/features/producao-real/visao-geral/VisaoGeralPage.tsx` | Visão Geral da Produção Real V1 — camada executiva sobre os motores já existentes (Indicadores, Paradas, Desvios, Validação da Previsão, ocorrências de máquina). Responde em poucos segund… | **MISTO (forte)** — chamada de motor/validação em `src/features/producao-real/visao-geral/VisaoGeralPage.tsx:96` (`const periodosComDuracao = useMemo(() => calcularPeriodosComDuracao(pe`); apresentação a partir de :124 |
| `src/features/producao-real/visao-geral/index.ts` | Visão Geral da Produção Real V1 — orquestrador. Só composição: cada número vem de uma função oficial já existente (Indicadores, Paradas, Desvios, Validação da Previsão), nunca recalculada… | não |
| `src/features/producao-real/visao-geral/types.ts` | Visão Geral da Produção Real V1 — tipos centrais. Estrutura pensada pra futuro consumo pelo Sittech Intelligence (§16, aprovado) — mas nenhum campo aqui é calculado de novo: tudo vem, sem… | não |
| `src/hooks/useApontamentosRealizados.ts` | Consulta de apontamentos_producao pra tela "Apontamentos realizados" — só leitura + filtros. Backend já suporta tudo isso direto (índices de funcionario_id/status adicionados na migration… | não |
| `src/hooks/useProducaoRealPainel.ts` | Camada mínima de acesso ao Supabase para a tela principal de chão de fábrica da Produção Real V1. Modo automático (padrão): resolve o período atual via a RPC `resolver_periodo_por_horario… | não |

### Produto único / rotas alternativas (24)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `src/features/produto-canonico/adaptadorMotor.ts` | ADAPTADOR MOTOR <-> PRODUTO CANÔNICO (PURO, sem IO). Semanas >= cutover chegam ao motor com UM item (produto canônico, 5 etapas, grafo com convergência). O planejador de corte da Frente E… | não |
| `src/features/produto-canonico/capacidadeRotas.ts` | CAPACIDADE do produto único considerando as ROTAS (PURO). A função de hoje (calcularCapacidadeMaximaProduto) é o mínimo de TODAS as etapas em série: para o produto canônico | não |
| `src/features/produto-canonico/components/DivisaoEntreRotas.tsx` | Divisão do plano entre as rotas do produto único (só leitura; vem das linhas do plano, nada estimado). Não renderiza nada sem dados. | **MISTO (leve)** — cálculo inline em `src/features/produto-canonico/components/DivisaoEntreRotas.tsx:5` (`const fmt = (v: number) => Math.round(v).toLocaleString("pt-BR");`); apresentação a partir de :13 |
| `src/features/produto-canonico/components/RotasDoProduto.tsx` | Fluxo do produto único por ROTA (Tela de Produtos): "ROTA 1 — Convencional: A → B → C → D" e "ROTA 2 — Automática: …", com custo e margem de cada rota. Apresentação pura: recebe as margen… | **MISTO (leve)** — limiar/regra inline em `src/features/produto-canonico/components/RotasDoProduto.tsx:24` (`const listaComuns = comuns.length <= 1 ? comuns.join("") : '${comuns.s`); apresentação a partir de :25 |
| `src/features/produto-canonico/components/UnificarConectorBanner.tsx` | Aviso + botão EXPLÍCITO "Unificar em <produto único>" na Previsão (semana de PLANEJAMENTO ou OPERACIONAL com itens dos legados). Apresentação pura: o chamador faz a RPC. Um aviso por prod… | **MISTO (forte)** — efeito assíncrono (IO) em `src/features/produto-canonico/components/UnificarConectorBanner.tsx:26` (`const r = await onUnificar();`); apresentação a partir de :31 |
| `src/features/produto-canonico/components/ValoresPorRota.tsx` | Coluna da tabela de Produtos (Custo de produção / Margem / Lucro/hora) para produto único com rotas: UMA linha por rota ("Rota 1 R$ 0,08", "Rota 2 R$ 0,06"), para bater o olho na aba Prod… | **MISTO (leve)** — cálculo inline em `src/features/produto-canonico/components/ValoresPorRota.tsx:23` (`return rotas.length ? Math.max(...rotas.map((r) => r.margem.lucroHora)`); apresentação a partir de :27 |
| `src/features/produto-canonico/cutover.ts` | Cutover do produto único (parâmetro `produto_unico_cutover` de escala_parametros). PURO. null/ausente/inválido = SEM cutover => todo o resto deste diretório é identidade (comportamento an… | não |
| `src/features/produto-canonico/desdobrarPrevisao.ts` | ANÁLISE de capacidade/horas da Previsão para o produto único (PURO). calcularAnaliseCapacidadeSemanal/calcularHorasPorMaquina aplicam `quantidade` do item a TODAS as etapas do roteiro: | não |
| `src/features/produto-canonico/divisaoRotas.ts` | DIVISÃO entre as rotas do produto único lida DIRETO do plano (PURO, só leitura): peças planejadas na SAÍDA de cada rota (a última etapa exclusiva da rota, a que alimenta o trecho | não |
| `src/features/produto-canonico/etapasPorRota.ts` | Agrupamento das etapas do produto único por ROTA para a seleção de máquinas da Previsão (PURO). A ordem do roteiro (M8 = ordem 0) mistura as rotas; aqui as etapas aparecem sob | não |
| `src/features/produto-canonico/guard.ts` | GUARD de listagem/seleção (PURO). Sem vigência (nem cutover nem planejamento) => os canônicos NÃO aparecem em nenhuma lista e a saída é a MESMA referência da entrada (byte-idêntico ao com… | não |
| `src/features/produto-canonico/guardaDb.ts` | Leitura do que o guard de listagem/seleção precisa (IO mínimo e tolerante). Sem canônico cadastrado (migration/backfill não aplicados) ou em qualquer erro => guarda vazia (nada é filtrado). | não |
| `src/features/produto-canonico/indicadores.ts` | INDICADORES CONSULTIVOS × PRODUTO COM ROTAS ALTERNATIVAS (PURO, sem IO). ÚNICA função de decisão do app. Vários cálculos/telas CONSULTIVOS (cobertura, capacidade, "possível", sugestões de… | não |
| `src/features/produto-canonico/mapeamento.ts` | Resolução legado -> canônico (PURO, IDEMPOTENTE, SEM MUTAÇÃO DAS ENTRADAS). Espelha as funções SQL produto_canonico_de/etapa_canonica_de e as views vw_*_canonicos. Regras: (1) nada é rees… | não |
| `src/features/produto-canonico/margemRotas.ts` | Custo/margem POR ROTA do produto canônico (PURO). Reusa a fórmula única de custo (calcularMargemProduto): cada rota é um "roteiro" linear = etapas exclusivas da rota (na ordem do grafo) | não |
| `src/features/produto-canonico/modeloDb.ts` | Montagem do ModeloCanonico a partir das linhas das tabelas novas (PURO) + leitura (IO mínimo, tolerante: tabela ausente/erro => nenhum modelo, nunca lança). Usado por quem precisa do mode… | não |
| `src/features/produto-canonico/planoFuturo.ts` | Textos EXATOS do selo de plano futuro (semana em modo PLANEJAMENTO do produto único). PURO. | não |
| `src/features/produto-canonico/rotasAlternativasDb.ts` | Leitura (IO mínimo e tolerante) dos modelos canônicos VIGENTES para a decisão de indicadores consultivos. Nunca lança. - sem modelo canônico (migration/backfill não aplicados, erro de lei… | não |
| `src/features/produto-canonico/tipos.ts` | PRODUTO CANÔNICO + ROTAS + MAPA DE LEGADO — tipos (PURO, sem IO). Espelha as tabelas da migration 20261107100000_produto_canonico_estrutura. Nada neste diretório é lido pelo motor/telas e… | não |
| `src/features/produto-canonico/unificarPrevisao.ts` | "Unificar no produto único" (PURO): quando a semana já é do produto único (PLANEJAMENTO ou OPERACIONAL, `modoProdutoUnicoDaSemana`) mas a Previsão ainda tem itens dos legados | não |
| `src/hooks/useGuardaProdutos.ts` | Guarda de produtos (canônicos x legados x cutover) para pickers por data. Sem canônico cadastrado (hoje) devolve a guarda vazia => nenhuma lista muda. | não |
| `src/hooks/useModelosCanonicos.ts` | Modelos canônicos (produto único com rotas) para as telas. Sem a migration/backfill (ou em erro) => [] e as telas ficam exatamente como antes. | não |
| `src/hooks/useModelosRotasAlternativas.ts` | Modelos canônicos VIGENTES (cutover definido) para esconder indicadores consultivos de produto com rotas alternativas. [] antes do cutover / sem modelo / erro de leitura do modelo => as t… | não |
| `src/hooks/useModoProdutoUnico.ts` | Modo do produto único POR SEMANA (LEGADO / PLANEJAMENTO / OPERACIONAL) para as telas. Lê `produto_unico_cutover` e `produto_unico_planejamento_desde` (RPCs, ver guardaDb) e decide SÓ por … | não |

### Relatórios da Escala (PDF/hash/arquivo) (10)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `src/app/relatorios/escala/verificar/[id]/VerificarArquivo.tsx` | Conferência OPCIONAL de um PDF recebido: o navegador calcula o SHA-256 do arquivo (nada é enviado) e compara com o hash registrado. | **MISTO (forte)** — efeito assíncrono (IO) em `src/app/relatorios/escala/verificar/[id]/VerificarArquivo.tsx:10` (`const buf = await file.arrayBuffer();`); apresentação a partir de :15 |
| `src/app/relatorios/escala/verificar/[id]/page.tsx` | Página PÚBLICA e SOMENTE LEITURA de verificação (destino do QR do PDF). Mostra só metadados: nunca nomes, CPF, escala detalhada, apontamentos ou ausências. | **MISTO (forte)** — efeito assíncrono (IO) em `src/app/relatorios/escala/verificar/[id]/page.tsx:18` (`const { id } = await params;`); apresentação a partir de :23 |
| `src/features/escala-relatorio/conteudo.ts` | RELATÓRIOS SEMANAIS DA ESCALA — montagem do CONTEÚDO canônico (função pura e determinística): mesmos insumos + mesma meta ⇒ mesmo conteúdo ⇒ mesmo hash. FONTE CANÔNICA DO EXECUTADO (ordem… | não |
| `src/features/escala-relatorio/pdf.ts` | RENDERIZAÇÃO DO PDF a partir do SNAPSHOT (nunca de dados atuais). A4 paisagem, preto e branco, só Helvetica (padrão do PDF), páginas numeradas, rodapé fixo. Determinístico: mesmo snapshot… | não |
| `src/features/escala-relatorio/tipos.ts` | RELATÓRIOS SEMANAIS DA ESCALA — tipos. Funções puras (sem IO): o servidor lê os insumos (RPC escala_relatorio_fontes), monta o CONTEÚDO, congela o snapshot e só então renderiza o PDF. O c… | não |
| `src/features/escala/relatoriosApi.ts` | Cliente (navegador) dos relatórios semanais da Escala: lista e download. O conteúdo e os hashes são sempre os do servidor — nada digitável aqui. | não |
| `src/features/relatorios/RelatoriosPage.tsx` | Aba RELATÓRIOS: arquivo histórico dos relatórios semanais. Só lê `escala_relatorios` (nunca gera PDF para listar); o download entrega o PDF ARMAZENADO (a rota confere o SHA-256). | **MISTO (leve)** — cálculo inline em `src/features/relatorios/RelatoriosPage.tsx:155` (`const ultimaPagina = Math.max(1, Math.ceil(total / TAMANHO_PAGINA));`); apresentação a partir de :51 |
| `src/features/relatorios/arquivo.ts` | Aba RELATÓRIOS (arquivo histórico): modelos e rótulos PUROS. Nada aqui lê o banco nem gera PDF — a lista vem de `escala_relatorios` (RPC escala_relatorio_arquivo) e o download entrega o P… | não |
| `src/lib/escala-relatorio/publico.ts` | Metadados PÚBLICOS da verificação (página do QR). Função pura: recebe o registro completo (que contém nomes no conteúdo canônico) e devolve SÓ o que a página pública pode mostrar — nunca … | não |
| `src/lib/escala-relatorio/servico.ts` | Serviço (SERVIDOR): lê os insumos (uma chamada), monta o conteúdo, congela o snapshot, calcula os hashes, renderiza o PDF e registra TUDO de forma imutável. O navegador só pede "semana + … | não |

### Utilitários de cálculo/datas/tipos (7)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `src/lib/calculations/periodos.ts` | Cadeia de derivação de tempo disponível, compartilhada entre o domínio de Custo por hora e o de Previsão/Capacidade — extraída uma única vez pra evitar que as duas telas divirjam se algué… | não |
| `src/lib/constants.ts` | Constantes de domínio (períodos, valores padrão). | não |
| `src/lib/date.ts` | Datas no fuso America/Sao_Paulo, semanas ISO. | não |
| `src/lib/format.ts` | Estado de módulo (fora de qualquer componente) para que formatBRL leia o modo privado sem esperar o próximo re-render — mesmo comportamento do sistema original. | não |
| `src/lib/id.ts` | Geração de identificadores. | não |
| `src/lib/tempoDecorrido.ts` | Formatação de tempo decorrido desde um timestamp ISO — extraído de EncerrarOcorrenciaModal.tsx (fórmula idêntica, nunca duplicada) pra reuso pela Visão Geral da Produção Real (bloco "Agor… | não |
| `src/types/domain.ts` | Formato dos dados conforme documentado no briefing de migração (Parte 2 — Formato exato dos dados atuais). Não inventar propriedades além das já existentes no sistema em produção. | não |

### WIP / adicional por etapa (12)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `src/features/escala/adicionalWip.ts` | Camada de ADICIONAL por etapa (acabado + estoque intermediário), PURA — escolhe os postos da 2ª camada em UM período, para as pessoas que ficaram sem posto no previsto. Prioridade (ordem … | não |
| `src/features/escala/sugestaoAdicional.ts` | Sugestão de CARGA ADICIONAL de produto acabado — usa o MESMO motor. Regra (decisão de negócio): só se sugere adicional que FECHE PRODUTO ACABADO. Para um produto com várias etapas, a suge… | não |
| `src/features/escala/sugestaoWip.ts` | Sugestão de adicional POR ETAPA (acabado + estoque intermediário) — usa o MESMO motor. Objetivo (nesta ordem): menos pessoas sem posto → mais produto acabado → menos estoque desnecessário. | não |
| `src/features/escala/tetosWip.ts` | TETOS DINÂMICOS DE WIP (replanejamento restrito) — núcleo PURO. O "limite de 2 dias" da semana é um TETO de estoque, não uma meta: o motor pode programar 0, 8.000 ou 25.000 peças de WIP, … | não |
| `src/features/escala/wip.ts` | Adicional por ETAPA e estoque intermediário (WIP) planejado — regras puras. A_k = adicional (peças) processado na etapa k. Produto ACABADO adicional = A da última etapa. Estoque intermedi… | não |
| `src/features/escala/wipSaldo.ts` | CONTROLE MÍNIMO DE ESTOQUE INTERMEDIÁRIO (WIP) — núcleo PURO (sem banco). Fase 3. Conceitos (por produto e par de etapas CONSECUTIVAS origem → seguinte): • ESTIMADO ... saldo inicial + bo… | não |
| `src/features/previsao/adicionalEtapas.ts` | Carga adicional POR ETAPA (acabado + estoque intermediário) na Previsão — funções PURAS (a tela só mostra). Regras espelhadas do servidor (upsert_previsao_semana): valores ≥ 0 e a etapa s… | não |
| `src/features/previsao/components/CargaAdicionalEtapas.tsx` | Carga adicional POR ETAPA (modo WIP): produto acabado + estoque intermediário. Só apresentação — os números vêm do mesmo motor da Escala (rota /api/escala/simular-cobertura) e as regras d… | **MISTO (leve)** — cálculo inline em `src/features/previsao/components/CargaAdicionalEtapas.tsx:62` (`<span>{estoque.length > 0 ? '${formatQtd(estoque.reduce((s, e) => s + `); apresentação a partir de :47 |
| `src/lib/escala/wipCliente.ts` | Navegador: consulta e ações do estoque intermediário (WIP). Toda escrita passa pela rota do servidor (que checa a permissão). | não |
| `src/lib/escala/wipIO.ts` | SERVER-ONLY. Leitura dos dados brutos do controle de estoque intermediário (WIP) e gravação da foto de abertura da semana. Só I/O: o cálculo vive em src/features/escala/wipSaldo.ts (puro). | não |
| `src/lib/escala/wipLimites.ts` | SERVER-ONLY. Limite de estoque e WIP adicional planejado por par de etapas, para a tela do estoque intermediário. Usa a MESMA montagem de entrada do motor (montarEntradaEscala), então o l… | não |
| `src/lib/escala/wipServico.ts` | Serviço do controle de estoque intermediário (WIP) — regras de permissão e de negócio das AÇÕES (confirmar, ajustar, criar controle), independentes de banco (o acesso é injetado) para ser… | não |

### Configuração Supabase (1)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `supabase/config.toml` | Configuração do projeto Supabase local. | não |

### SQL: migrations e funções (109)

| Arquivo | O que protege | Mistura apresentação? |
|---|---|---|
| `supabase/migrations/20260901192023_initial_schema.sql` | Sittech — schema PostgreSQL v1 Gerado a partir do mapa de entidades derivado de src/types/domain.ts e da camada de storage atual (blob único em localStorage). Este arquivo é só | não |
| `supabase/migrations/20260901195446_configuracoes_empresa.sql` | Sittech — schema PostgreSQL, migration 2 Corrige uma lacuna identificada na análise de migração de dados: o blob atual (`SittechState`) tem dois campos globais — `diasUteis` e | não |
| `supabase/migrations/20260901201137_rls_policies.sql` | Sittech — schema PostgreSQL, migration 3 Policies de RLS. Frontend ainda NÃO foi conectado ao Supabase — esta migration só prepara o banco. Nenhum dado existente é alterado (só | não |
| `supabase/migrations/20260901204719_grants_for_rls.sql` | Sittech — schema PostgreSQL, migration 4 Corrige os privilégios de tabela (GRANT) que faltavam pra RLS (migration 3) funcionar de verdade via PostgREST. RLS restringe LINHAS, mas exige | não |
| `supabase/migrations/20260901231500_produto_roteiro_atomico.sql` | Sittech — schema PostgreSQL, migration 5 Corrige a persistência de edição de Produto/Roteiro: atualizarProduto() fazia UPDATE em produtos e depois apagava/recriava TODO o roteiro | não |
| `supabase/migrations/20260902010757_grants_service_role_usuarios_auditoria.sql` | Sittech — schema PostgreSQL, migration 6 GRANT de tabela pra `service_role` em usuarios/auditoria — faltava desde a migration 4 (que só cobriu `authenticated`). Descoberto ao implementar | não |
| `supabase/migrations/20260902013000_debug_tmp_list_policies.sql` | TEMPORÁRIO — só pra diagnosticar por que um usuário comum ativo está recebendo RLS violation ao inserir em auditoria mesmo com is_usuario_ativo() = true. Será revertida por uma migration … | não |
| `supabase/migrations/20260902013500_drop_debug_tmp_list_policies.sql` | Reverte a migration de diagnóstico anterior (20260902013000) — função temporária só usada pra investigar um falso alarme de RLS durante os testes da etapa "Usuários + Auditoria" (ver comm… | não |
| `supabase/migrations/20260902105129_previsao_semana_atomica.sql` | Sittech — schema PostgreSQL, migration 7 Corrige a persistência de uma semana de Previsão: usePrevisoes.upsertSemana fazia garantir-previsão (select-ou-insert), depois DELETE+INSERT dos | não |
| `supabase/migrations/20260902111835_formalizar_seguranca_dev.sql` | Sittech — schema PostgreSQL, migration 8 Formaliza, em migration versionada, a postura de segurança que hoje só existe no projeto sittech-dev "por fora" das migrations (configurada | não |
| `supabase/migrations/20260902123000_producao_real_v1_schema.sql` | Sittech — schema PostgreSQL, migration 9 Produção Real V1 — só a camada de banco (schema + RLS + grants + seed de motivos), aprovada em 3 rodadas de revisão de modelo antes desta | não |
| `supabase/migrations/20260902130000_registrar_apontamento_producao_rpc.sql` | Sittech — schema PostgreSQL, migration 10 Produção Real V1 — camada de gravação de apontamentos_producao. Só a RPC `registrar_apontamento_producao`; nenhuma tela, nenhum hook, nenhuma | não |
| `supabase/migrations/20260902140000_apontamento_status_sem_producao.sql` | Sittech — schema PostgreSQL, migration 11 Produção Real V1 — fecha uma lacuna da V1: hoje não existe forma de registrar "esta máquina não produziu neste período" — toda linha de | não |
| `supabase/migrations/20260902150000_ocorrencias_maquina_rpcs.sql` | Sittech — schema PostgreSQL, migration 12 Produção Real V1 — fluxo de Ocorrências de Máquina (abrir/encerrar). Só as 2 RPCs — nenhum frontend, hook, ou tela. Não altera Previsão, | não |
| `supabase/migrations/20260902160000_fix_precisao_duracao_periodo.sql` | Sittech — schema PostgreSQL, migration 13 Corrige um bug real encontrado ao testar as RPCs de Ocorrência de Máquina: uma parada cujos minutos batem EXATAMENTE com a duração total | não |
| `supabase/migrations/20260902170000_vincular_ocorrencias_retroativo.sql` | Sittech — schema PostgreSQL, migration 14 Produção Real V1 — vínculo retroativo: quando um apontamento_producao é criado (produzindo ou sem_producao) DEPOIS de uma ocorrencias_maquina já | não |
| `supabase/migrations/20260902180000_lancamento_retroativo_e_edicao.sql` | Sittech — schema PostgreSQL, migration 15 Produção Real V1 — três coisas, todas só backend (nenhuma tela ainda): 1) Lançamento retroativo: registrar_apontamento_producao_retroativo e | não |
| `supabase/migrations/20260902190000_permissoes_por_usuario.sql` | Sittech — schema PostgreSQL, migration 16 Sistema de permissões por usuário/módulo — antes de cadastrar a supervisora de produção real, o admin precisa poder escolher exatamente | não |
| `supabase/migrations/20260902191500_fix_grant_service_role_usuario_permissoes.sql` | Sittech — schema PostgreSQL, migration 17 Corrige um bug real encontrado ao testar a criação de usuário com permissões: o Route Handler de criação (/api/admin/usuarios) usa o | não |
| `supabase/migrations/20260903100000_paradas_manuais_apontamento.sql` | Sittech — schema PostgreSQL, migration 17 Produção Real V1 — paradas manuais registradas junto com o apontamento do período (Setup/Troca, Falta de material, Regulagem etc — motivos | não |
| `supabase/migrations/20260903110000_fix_intersecao_parada_ocorrencia_arredondamento.sql` | Sittech — schema PostgreSQL, migration 18 Corrige bug real em calcular_intersecao_parada_ocorrencia (migration 9): a function arredondava a interseção pra minutos ANTES de checar se ela | não |
| `supabase/migrations/20260903120000_fix_intersecao_parada_minimo_1_minuto.sql` | Sittech — schema PostgreSQL, migration 19 Segue diretamente a migration 18 (calcular_intersecao_parada_ocorrencia): lá corrigimos a ORDEM (existência decidida pelos segundos brutos, antes | não |
| `supabase/migrations/20260903130000_realizado_previsao_por_semana.sql` | Sittech — schema PostgreSQL, migration 20 Previsão Semanal V2 (reorganização visual) — liga "Realizado" ao que de fato saiu em Produção Real, por produto_id + semana. Nenhuma fórmula de | não |
| `supabase/migrations/20260903140000_restringir_select_apontamentos_producao.sql` | Sittech — schema PostgreSQL, migration 21 Corrige o achado de segurança reportado na etapa anterior (Previsão Semanal V2): `apontamentos_producao` tinha uma única policy (`usuario_ativo_f… | não |
| `supabase/migrations/20260903150000_fix_funcionario_elegibilidade_apontamento.sql` | Sittech — schema PostgreSQL, migration 22 Corrige o bug pré-existente reportado na etapa anterior: um usuário só com a permissão producao_real_apontamento tinha o fluxo de "registrar | não |
| `supabase/migrations/20260903160000_excluir_apontamento_producao.sql` | Sittech — schema PostgreSQL, migration 23 Exclusão de apontamento realizado (Produção Real → Apontamentos realizados), com histórico preservado antes do DELETE. Mapeamento de FKs feito an… | não |
| `supabase/migrations/20260903170000_indicadores_producao_rpcs.sql` | Sittech — schema PostgreSQL, migration 25 "Indicadores de Produção" V1 — leitura agregável dos apontamentos já existentes. Puramente aditivo: nenhuma tabela, coluna, trigger, RLS ou | não |
| `supabase/migrations/20260903180000_indicadores_producao_campos_economicos.sql` | Sittech — schema PostgreSQL, migration 26 Motor Econômico de Produção V1 — estende obter_indicadores_producao (migration 25) só com os campos financeiros que já existem como | não |
| `supabase/migrations/20260903190000_snapshot_valor_unitario_apontamento.sql` | Sittech — schema PostgreSQL, migration 27 Motor Econômico V1 — corrige integridade histórica: produto_valor_unitario (usado pra margem de processamento em Indicadores/Economia) vinha de um | não |
| `supabase/migrations/20260903200000_paradas_producao_campos_economicos.sql` | Sittech — schema PostgreSQL, migration 28 Paradas V1 — estende obter_paradas_producao (migration 25) com os snapshots do apontamento pai necessários pro rateio exato de custo do | não |
| `supabase/migrations/20260904120000_intelligence_audit_log.sql` | Sittech Intelligence V1 — auditoria mínima (§24 da instrução). Por que uma tabela NOVA em vez de reaproveitar `public.auditoria` (migration inicial, linha 377): inspecionada antes desta d… | não |
| `supabase/migrations/20260908180000_producao_real_apontamentos_realizados_permissao.sql` | Sittech — schema PostgreSQL, migration 31 Separa o acesso à tela "Apontamentos realizados" de `producao_real_historico`, que hoje também libera Visão geral, Produtividade, Funcionários, D… | não |
| `supabase/migrations/20260908190000_paradas_producao_descricao_e_solucao.sql` | Sittech — schema PostgreSQL, migration 32 Corrige achado reportado pelo admin: a tela Produção Real > Paradas não mostra "qual foi o problema" nem "o que foi feito pra resolver", mesmo | não |
| `supabase/migrations/20260909130000_paradas_ocorrencia_agrupada.sql` | Sittech — schema PostgreSQL, migration 34 Agrupamento de ocorrência-que-atravessa-período como UMA parada na tela (decisão de produto aprovada, caso real Rosqueadeira 3 09/09). Uma | não |
| `supabase/migrations/20260909140000_paradas_remove_faturamento_potencial.sql` | Sittech — schema PostgreSQL, migration 35 Corrige erro conceitual introduzido na migration 34: "Faturamento potencial não realizado" multiplicava capacidade local perdida numa | não |
| `supabase/migrations/20260909150000_paradas_valor_producao_nao_realizada.sql` | Sittech — schema PostgreSQL, migration 36 "Valor de produção não realizada" — métrica gerencial de estimativa, Paradas V1. Aprovada após estudo dedicado (dados reais de PROD, 3 | não |
| `supabase/migrations/20260909200000_push_subscriptions.sql` | Sittech — Notificações Push V1: tabelas de subscription e de idempotência de envio. NÃO inclui o trigger que dispara o push (fica em migration separada, condicionada à confirmação de que … | não |
| `supabase/migrations/20260909201000_fix_push_grants_least_privilege.sql` | Sittech — Notificações Push V1: correção de least privilege nos grants de push_subscriptions/push_notificacoes_ocorrencia (migration 20260909200000_push_subscriptions.sql). | não |
| `supabase/migrations/20260910100000_push_service_role_grants_leitura_ocorrencia.sql` | Sittech — Notificações Push V1: grants de leitura para o endpoint de envio (src/app/api/push/notify-ocorrencia/route.ts) montar o título/corpo da notificação. O endpoint usa o cliente ser… | não |
| `supabase/migrations/20260910130000_push_notificacao_evento_encerramento.sql` | Sittech — Notificações Push V1: suporte ao evento "ocorrência encerrada" (além de "ocorrência aberta", já existente). Mesma tabela, mesma função de reivindicação, mesmo endpoint — só pass… | não |
| `supabase/migrations/20260917100000_editar_apontamento_motivo_conversao_status.sql` | Sittech — schema PostgreSQL, migration 33 Produção Real — correção retroativa de um apontamento já finalizado. CASO REAL que motivou isto: durante um período a balança da embalagem | não |
| `supabase/migrations/20260917120000_converter_apontamento_permissao_apontamentos_realizados.sql` | Sittech — schema PostgreSQL, migration 34 Ajusta QUAL permissão converter_apontamento_sem_producao_para_producao exige — de producao_real_historico para producao_real_apontamentos_realiza… | não |
| `supabase/migrations/20260919100000_receitas_idempotency_key.sql` | Sittech — schema PostgreSQL, migration 35 Faturamento Mensal — proteção de backend contra lançamento duplicado de receita. Causa raiz encontrada (revisão de integridade de gravação, | não |
| `supabase/migrations/20261005100000_ausencias_funcionarios.sql` | Sittech — schema PostgreSQL, migration 37 "Faltas e Ausências" V1 — ferramenta operacional da supervisão de produção pra registrar falta/atraso/saída antecipada/saída durante | não |
| `supabase/migrations/20261005110000_jornada_oficial_ausencias.sql` | Sittech — schema PostgreSQL, migration 38 Faltas e Ausências — jornada OFICIAL própria, independente dos períodos M1/M2/M3/T1/T2/T3 (migration 37 usava calcularHorasPorDia/periodos como | não |
| `supabase/migrations/20261019100000_previsao_dias_equipe_registro.sql` | Sittech — Previsão Semanal: dias produtivos, equipe produtiva da semana e rastreabilidade (data/hora/usuário) dos itens realizados. 1) previsao_dias_produtivos: quais dias DAQUELA semana … | não |
| `supabase/migrations/20261019110000_ausencias_lote.sql` | Sittech — Faltas e Ausências: lançamento em lote (vários dias numa ação). Continua UM REGISTRO POR DIA em ausencias_funcionarios (produtividade, disponibilidade, filtros, auditoria e cruz… | não |
| `supabase/migrations/20261020100000_escala_producao_base.sql` | Sittech — Escala de Produção, V1: schema base. A Escala distribui os funcionários produtivos da semana entre os postos (máquinas) selecionados na Previsão, período a período (M1..T3). Este | não |
| `supabase/migrations/20261020110000_escala_producao_permissoes.sql` | Sittech — Escala de Produção: permissões de módulo. escala_producao — ver, gerar, editar, bloquear/liberar recursos escala_producao_tv — SOMENTE leitura do snapshot da TV (usuário de quio… | não |
| `supabase/migrations/20261020120000_escala_producao_rpcs.sql` | Sittech — Escala de Produção: RPCs de persistência e de outbox (Fase 1). Todas são chamadas SOMENTE pelo processador server-side (service_role). Nenhuma é concedida a `authenticated`; as … | não |
| `supabase/migrations/20261020130000_escala_producao_rpcs_operacao.sql` | Sittech — Escala de Produção: RPCs operadas pela tela (Fase 2). Todas validam a permissão `escala_producao` (ou admin) DENTRO da função (security definer) e só mexem em períodos AINDA NÃO… | não |
| `supabase/migrations/20261020140000_escala_producao_service_role_leitura.sql` | Sittech — Escala de Produção: leitura mínima para o processador server-side. Este projeto NÃO concede privilégios amplos ao service_role (menor privilégio, ver migrations de grants/push).… | não |
| `supabase/migrations/20261020150000_escala_producao_eventos_triggers.sql` | Sittech — Escala de Produção: registro AUTOMÁTICO de eventos (Fase 3). Triggers só REGISTRAM um pedido de recálculo no outbox (escala_producao_eventos) — sem pg_net, Vault ou pg_cron. Que… | não |
| `supabase/migrations/20261020160000_escala_producao_tv.sql` | Sittech — Escala de Produção: modo TV (Fase 4). A TV é SOMENTE LEITURA: nunca escreve, nunca calcula, nunca dispara regra. Lê um snapshot compacto da escala do dia (todos os períodos rest… | não |
| `supabase/migrations/20261020170000_escala_producao_reativar_esgotados.sql` | Escala de Produção — "Tentar novamente" para eventos da outbox que esgotaram as 3 tentativas. Só o servidor (service_role) chama: a rota /api/escala/reprocessar confere a permissão `escal… | não |
| `supabase/migrations/20261020180000_escala_producao_troca_motivo.sql` | Escala de Produção — troca manual passa a EXIGIR motivo e registra no histórico (escala_producao_eventos, tipo edicao_manual) o motivo e o posto de cada pessoa ANTES da troca. A troca con… | não |
| `supabase/migrations/20261020190000_escala_producao_geracao_semanal.sql` | Escala de Produção — geração automática semanal (segunda 06:30 America/Sao_Paulo). Novo tipo de evento: 'geracao_semanal'. Registra o resultado operacional da geração automática; quando n… | não |
| `supabase/migrations/20261020200000_escala_adicional.sql` | Escala de Produção — CARGA ADICIONAL (produção acima do previsto, só para ocupar capacidade ociosa). O PREVISTO (`previsao_itens.quantidade`) nunca é alterado por nada disto: a carga adic… | não |
| `supabase/migrations/20261021100000_funcionarios_unificacao.sql` | Exclusão / unificação CONTROLADA de funcionários (somente administrador). Antes: o navegador fazia DELETE direto em `funcionarios` e o banco recusava por FK (RESTRICT em apontamentos, aus… | não |
| `supabase/migrations/20261021110000_funcionarios_exclusao_sem_unificacao.sql` | Exclusão SEM unificação com histórico (decisão do administrador). Antes: funcionário com apontamentos só podia ser excluído unificando. Agora o administrador pode escolher "Excluir sem un… | não |
| `supabase/migrations/20261022100000_escala_adicional_por_etapa.sql` | Escala de Produção — FASE 1: ADICIONAL POR ETAPA + ESTOQUE INTERMEDIÁRIO (WIP) PLANEJADO. Até aqui o adicional era um número por item (produto ACABADO: todas as etapas absorviam o mesmo v… | não |
| `supabase/migrations/20261023100000_wip_controle.sql` | Sittech — Escala de Produção, FASE 3: controle mínimo de ESTOQUE INTERMEDIÁRIO (WIP). Não é um ERP de estoque: só o necessário para saber, por produto e par de etapas consecutivas (origem… | não |
| `supabase/migrations/20261024100000_revezamento_duro.sql` | Sittech — Escala de Produção, FASE 4a: REVEZAMENTO DURO. 1) parâmetro `revezamento_modo` ('duro' padrão / 'mole' = só rollback do MOTOR; a troca manual é bloqueada sempre); | não |
| `supabase/migrations/20261025100000_escala_sombra.sql` | Sittech — Escala de Produção, FASE 4d: infraestrutura do MODO SOMBRA (replanejamento). NÃO altera a Escala oficial. Só: 1) parâmetro `replanejamento_modo` ('desligado' padrão / 'sombra' /… | não |
| `supabase/migrations/20261025110000_escala_plano_versoes.sql` | Sittech — Escala de Produção, FASE 4d (correção de integridade temporal): VERSÕES DO PLANO OFICIAL. Problema: a decisão sombra de um período é calculada DEPOIS do corte; se a Escala ofici… | não |
| `supabase/migrations/20261026100000_wip_limite_semana_versao_parametros.sql` | Sittech — Escala de Produção, WIP controlado por SEMANA + versão temporal dos parâmetros de WIP. 1) `wip_dias_limite_semanas`: limite de WIP em dias específico de UMA semana (ex.: {"2026-… | não |
| `supabase/migrations/20261027100000_replanejamento_restrito.sql` | Sittech — Escala de Produção, REPLANEJAMENTO DINÂMICO RESTRITO (modo `ativo_restrito`). Primeira versão ATIVA e RESTRITA: depois de cada período fechado, a sombra calcula a decisão (snaps… | não |
| `supabase/migrations/20261028100000_atraso_em_aberto.sql` | Sittech — Faltas e Ausências: ATRASO EM ABERTO. A Clarice precisa registrar o atraso assim que percebe que o funcionário não chegou, SEM saber a hora de chegada. O atraso fica "em aberto" | não |
| `supabase/migrations/20261029100000_funcionarios_desativacao_logica.sql` | Sittech — "Excluir funcionário" = DESATIVAR (histórico preservado integralmente). Um único conceito: ATIVO / INATIVO (o antigo "pausado" e o "desligado" são a mesma coisa). Funcionário in… | não |
| `supabase/migrations/20261030100000_apontado_real_previsao.sql` | Sittech — Previsão semanal: coluna "Apontado real" (DIAGNÓSTICO; não participa de Falta, %, financeiro nem atingibilidade). Devolve, para a semana pedida, a produção BOA (quantidade_produ… | não |
| `supabase/migrations/20261031100000_escala_relatorios.sql` | Sittech — Escala de Produção: RELATÓRIOS SEMANAIS EM PDF (Escala planejada / Revezamento executado), com SNAPSHOT IMUTÁVEL e hash. • `escala_relatorios`: append-only. Cada linha é UMA VER… | não |
| `supabase/migrations/20261101100000_escala_relatorio_fechamento_automatico.sql` | Sittech — Relatório semanal: FECHAMENTO AUTOMÁTICO (sexta 18:00 America/Sao_Paulo; sábado 18:00 se o sábado for produtivo) + ENVIO POR E-MAIL do PDF final. • `escala_relatorio_config` (1 … | não |
| `supabase/migrations/20261102100000_registro_versoes_e_reenvio.sql` | Sittech — Relatório semanal: INTEGRIDADE TEMPORAL do fechamento (estado "como de 18:00" mesmo com exclusões/edições entre 18:00 e a execução do worker) + REENVIO de e-mail já entregue. | não |
| `supabase/migrations/20261103100000_relatorio_teste_email.sql` | Sittech — Relatório semanal: registro dos TESTES de envio de e-mail (botão administrativo "TESTAR ENVIO DE RELATÓRIO"). Separado dos envios documentais (`escala_relatorio_envios`) e dos r… | não |
| `supabase/migrations/20261104100000_relatorio_geracao_sem_email.sql` | Sittech — Relatório semanal: SIMPLIFICAÇÃO — o fechamento automático só GERA e ARQUIVA o PDF (sem envio por e-mail). Remove tudo que existia só para o e-mail: histórico de envios, testes … | não |
| `supabase/migrations/20261105100000_relatorio_arquivo.sql` | Sittech — Relatórios: ARQUIVO HISTÓRICO (aba /relatorios). Só LEITURA de `escala_relatorios` (nunca regenera PDF, nunca grava). Uma linha por FAMÍLIA (semana + tipo) com a versão mais rec… | não |
| `supabase/migrations/20261105110000_escala_parada_maquina_indisponibilidade.sql` | Sittech — HOTFIX: uma Parada de máquina (ocorrencias_maquina) passa a tornar a máquina INDISPONÍVEL para a Escala e a Capacidade. Causa raiz (27/10/2026): a Parada de Produção Real não ch… | não |
| `supabase/migrations/20261105120000_escala_agendador_pg_cron.sql` | Sittech — Agendador SERVER-SIDE da revalidação da Escala (pg_cron + pg_net), independente do GitHub/Vercel Hobby. Cinco minutos (e novamente três) antes de cada período, o PRÓPRIO banco c… | não |
| `supabase/migrations/20261105130000_escala_guarda_historico.sql` | Sittech — BLOQUEADOR 1: GUARDA CONTRA APAGAR A ESCALA HISTÓRICA. Problema (auditoria 27/10/2026): desmarcar um dia produtivo de uma semana já ocorrida (sem nenhum período futuro) fazia o … | não |
| `supabase/migrations/20261105140000_escala_reconciliacao_funcionarios.sql` | Sittech — BLOQUEADOR 2: RECONCILIAÇÃO DE FUNCIONÁRIOS (proteção equivalente à das máquinas). Fontes da verdade (NENHUMA tabela nova, nenhum espelho): ausencias_funcionarios (falta, atraso… | não |
| `supabase/migrations/20261105150000_escala_maquina_cadastro_eventos.sql` | Sittech — FRENTE A: máquina desativada/reativada e mudança de roteiro (roteiro_etapa_maquinas) agora REAGEM na Escala. Problema (auditoria 27/10/2026): maquinas.ativo e roteiro_etapa_maqu… | não |
| `supabase/migrations/20261105170000_escala_agendador_pos_periodo.sql` | Sittech — Agendador SERVER-SIDE PÓS-FECHAMENTO da Escala (pg_cron + pg_net). Problema: os 12 jobs `escala-pre-periodo-*` rodam 5 e 2 min ANTES do início de cada período; nenhum roda DEPOI… | não |
| `supabase/migrations/20261105180000_escala_replanejamento_registrar_idempotente.sql` | Sittech — Escala de Produção: o registro de avaliações NÃO aplicadas do replanejamento restrito passa a ser IDEMPOTENTE e SERIALIZADO. Incidente de 27/10 (PROD): escala_replanejamentos se… | não |
| `supabase/migrations/20261105190000_escala_producao_real_fluxo.sql` | Sittech — Escala de Produção, ESCALA INTELIGENTE (fluxo): flag `producao_real_modo` + diagnósticos append-only. Camada de INTEGRAÇÃO (banco). O núcleo de planejamento por fluxo vive no có… | não |
| `supabase/migrations/20261105200000_escala_revezamento_bloco.sql` | Sittech — Escala de Produção, HOTFIX 28/10: REVEZAMENTO POR BLOCO (manhã/tarde). REGRA (restrição DURA): uma pessoa NÃO executa a MESMA operação (operacao_id) mais de uma vez dentro da ME… | não |
| `supabase/migrations/20261105210000_escala_revezamento_ponte_m3_t1.sql` | Sittech — Escala de Produção: PONTE M3 → T1 do revezamento por bloco (30/10/2026). REGRA (restrição DURA, sob flag, só com `revezamento_escopo = 'bloco'`): ALÉM das regras de bloco (no má… | não |
| `supabase/migrations/20261105220000_escala_cadeia_diagnostico.sql` | Sittech — Escala Inteligente: CADEIA, DIAGNÓSTICO (30/10/2026). Cria APENAS a chave `producao_real_cadeia_diagnostico` ("desligado" / "ativo"; padrão "desligado"). Ligada, o fluxo só ACRE… | não |
| `supabase/migrations/20261106100000_escala_distribuicao_quantidade.sql` | Sittech — LINHAS COMPARTILHADAS (item 7, 02/11/2026): ALOCACAO_FISICA × DISTRIBUICAO_DA_QUANTIDADE_POR_PRODUTO. Problema: Etiquetadora 15 / Embalagem 17 recebem Conector 3/4 Convencional … | não |
| `supabase/migrations/20261110100000_escala_fechamento_fisico.sql` | Sittech — Escala Inteligente: FECHAMENTO FÍSICO ATÔMICO NA TROCA DE PERÍODO. Um único processo: apontamentos + refugo + sem_producao + paradas + inventário físico dos buffers intermediári… | não |
| `supabase/migrations/20261111100000_apontamento_simplificado.sql` | Sittech — APONTAMENTO SIMPLIFICADO no fechamento do período (Frente 2). Migration INDEPENDENTE da 20261110100000 (não a altera), numerada depois. Aditiva, idempotente, atômica. Com `apont… | não |
| `supabase/migrations/20261111120000_escala_liberacao_programacao.sql` | Sittech — LIBERAÇÃO DA PROGRAMAÇÃO PARA O CHÃO (fonte única de verdade, no BANCO). Regra HARD (fechamento físico ATIVO): a programação de um período só é entregue ao chão quando existir, … | não |
| `supabase/migrations/20261112100000_escala_liberacao_vinculo_explicito.sql` | Sittech — RELEASE ESTRUTURAL ÚNICA do Fechamento Físico / Liberação de escala. (1) VÍNCULO EXPLÍCITO fechamento → plano (imutável, gravado na MESMA transação do CONFIRMADO). O hash fica s… | não |
| `supabase/migrations/20261113100000_apontamento_sem_dono_da_janela.sql` | 20261113100000_apontamento_sem_dono_da_janela REGRA (04/11): quem pode lançar/corrigir apontamento NÃO depende de quem abriu o fechamento. Só a Elizabeth usa o tablet. período ABERTO ou E… | não |
| `supabase/migrations/20261113110000_escala_fechamento_reabrir.sql` | 20261113110000_escala_fechamento_reabrir REABRIR PERÍODO (correção de lançamento em período CONFIRMADO). Quem pode: admin ou perfil com `escala_fechamento` (checado na rota; esta RPC é só… | não |
| `supabase/migrations/20261114100000_regularizacao_historica.sql` | 20261114100000_regularizacao_historica REGULARIZAÇÃO HISTÓRICA ADMINISTRATIVA de apontamentos: lançar/corrigir o que REALMENTE aconteceu num dia passado liberado explicitamente | não |
| `supabase/migrations/20261114110000_regularizacao_historica_data_de_hoje.sql` | 20261114110000_regularizacao_historica_data_de_hoje A regularização histórica passa a aceitar HOJE, mas SOMENTE se a data estiver liberada explicitamente em regularizacao_historica_datas … | não |
| `supabase/migrations/20261114120000_regularizacao_sem_producao.sql` | 20261114120000_regularizacao_sem_producao A regularização histórica passa a poder registrar "SEM PRODUÇÃO" (máquina programada que não produziu por realocação etc.): sem isso, postos prog… | não |
| `supabase/migrations/20261115100000_produto_canonico_estrutura.sql` | Sittech — PRODUTO CANÔNICO + ROTAS + MAPA DE LEGADO (Conector 3/4 Convencional + Automática => UM produto final com rotas alternativas). FASE F0 (ESTRUTURAL, INERTE). Só objetos NOVOS; ne… | não |
| `supabase/migrations/20261115110000_produto_canonico_conversao.sql` | Sittech — F2 (PREPARAÇÃO DO CUTOVER) do produto canônico: ação EXPLÍCITA de unificar/separar a Previsão, guardas e visões de produção por rota/final. (renumerada de 20261107110000 para fi… | não |
| `supabase/migrations/20261115120000_produto_unico_ativacao.sql` | Sittech — PRODUTO ÚNICO "Conector 3/4" (CONECTOR_3_4_UNICO): ATIVAÇÃO / DESATIVAÇÃO do cutover numa função única + buffers físicos + diagnóstico. Depende de 20261115100000 (estrutura) e 2… | não |
| `supabase/migrations/20261116100000_produto_unico_planejamento_liberacao.sql` | Sittech — PRODUTO ÚNICO: PLANEJAMENTO × CUTOVER OPERACIONAL no banco (liberação e guardas operacionais). Depende de 20261115100000 (produto_unico_modo/planejando/ativo). INERTE enquanto p… | não |
| `supabase/migrations/20261117100000_execucao_real_periodo.sql` | 20261117100000_execucao_real_periodo REGULARIZAÇÃO OPERACIONAL DO PERÍODO ATUAL: registra a EXECUÇÃO REAL de um período (postos que realmente trabalharam) QUANDO ela diverge do plano ofic… | não |
| `supabase/migrations/20261119100000_modo_operacao_manual.sql` | MODO MANUAL DE OPERAÇÃO (06/11/2026): a escala automática deixa de comandar o chão; o apontamento volta a ser manual. ADITIVA e REVERSÍVEL: nenhuma tabela, plano, fechamento, histórico ou… | não |
| `supabase/migrations/20261119110000_apontamento_multiplas_linhas_por_periodo.sql` | VÁRIOS LANÇAMENTOS POR MÁQUINA/PERÍODO (06/11/2026). A realidade da fábrica inclui máquina com DOIS PRODUTOS no mesmo período e TROCA DE OPERADOR dentro do período. A unicidade antiga (ma… | não |
| `supabase/migrations/20261120100000_previsao_encerramento_produto.sql` | PRODUTO ENCERRADO NA SEMANA (08/11/2026): separar O QUE HAVIA SIDO PREVISTO de O QUE AINDA SE QUER PRODUZIR. Problema: encerrar a Caixa Amarela 4x2 zerando `previsao_itens.quantidade` (pa… | não |
| `supabase/migrations/20261121100000_apontamento_produto_unico_modo_manual.sql` | APONTAMENTO MANUAL NO PRODUTO ÚNICO ANTES DO CUTOVER (09/11/2026). Problema: com produto_unico_cutover = null, o guard de apontamento recusa qualquer lançamento no produto canônico (APONT… | não |
| `supabase/migrations/20261121110000_tv_metas_producao.sql` | Sittech — TV da fábrica como PAINEL DE METAS DE PRODUÇÃO (14/11/2026). A TV é PASSIVA e SEM DADOS FINANCEIROS. Esta RPC devolve, para a semana, só o que o painel precisa: produtos : produ… | não |
| `supabase/migrations/20261201100000_produto_unico_multiplos.sql` | Sittech — PRODUTO ÚNICO COM MAIS DE UM PRODUTO (ex.: Conector 3/4" e Conector 1"), 01/12/2026. Antes: as funções de conversão da Previsão pegavam "o primeiro" produto canônico (limit 1) e… | não |
| `supabase/migrations/20261201110000_produtos_imagem.sql` | Sittech — FOTO DO PRODUTO (01/12/2026). Uma imagem por produto, para reconhecer o item na aba Produtos. • produtos.imagem_path: caminho do arquivo no bucket (null = sem foto). Não entra e… | não |

### SQL: operações (ops) (14)

Protegidos em bloco (hash individual no JSON). Lista:

- `supabase/ops/escala_agendador_ativar.sql`
- `supabase/ops/modo-manual/10_aplicar_flags.sql`
- `supabase/ops/modo-manual/20_smoke.sql`
- `supabase/ops/modo-manual/90_reverter_flags.sql`
- `supabase/ops/previsao-encerramento/10_recuperar_caixa_4x2.sql`
- `supabase/ops/previsao-encerramento/90_reverter_caixa_4x2.sql`
- `supabase/ops/produto-unico/00-preflight.sql`
- `supabase/ops/produto-unico/10-backfill-conector-unico.sql`
- `supabase/ops/produto-unico/11-backfill-conector-1-unico.sql`
- `supabase/ops/produto-unico/15-habilitar-planejamento.sql`
- `supabase/ops/produto-unico/20-ativar-cutover.sql`
- `supabase/ops/produto-unico/30-inicializar-contagens-fisicas.sql`
- `supabase/ops/produto-unico/90-rollback-cutover.sql`
- `supabase/ops/produto-unico/91-rollback-backfill-conector-1.sql`

### SQL: rollbacks (23)

Protegidos em bloco (hash individual no JSON). Lista:

- `supabase/rollbacks/20261106100000_rollback_distribuicao.sql`
- `supabase/rollbacks/20261110100000_escala_fechamento_fisico_ROLLBACK.sql`
- `supabase/rollbacks/20261111100000_apontamento_simplificado_ROLLBACK.sql`
- `supabase/rollbacks/20261111120000_escala_liberacao_programacao_ROLLBACK.sql`
- `supabase/rollbacks/20261112100000_escala_liberacao_vinculo_explicito_ROLLBACK.sql`
- `supabase/rollbacks/20261113100000_apontamento_sem_dono_da_janela_ROLLBACK.sql`
- `supabase/rollbacks/20261113110000_escala_fechamento_reabrir_ROLLBACK.sql`
- `supabase/rollbacks/20261114100000_regularizacao_historica_ROLLBACK.sql`
- `supabase/rollbacks/20261114110000_regularizacao_historica_data_de_hoje_ROLLBACK.sql`
- `supabase/rollbacks/20261114120000_regularizacao_sem_producao_ROLLBACK.sql`
- `supabase/rollbacks/20261115100000_rollback_produto_canonico_1_backfill.sql`
- `supabase/rollbacks/20261115100000_rollback_produto_canonico_2_estrutura.sql`
- `supabase/rollbacks/20261115110000_rollback_produto_canonico_conversao.sql`
- `supabase/rollbacks/20261115120000_rollback_produto_unico_ativacao.sql`
- `supabase/rollbacks/20261116100000_rollback_produto_unico_planejamento_liberacao.sql`
- `supabase/rollbacks/20261117100000_execucao_real_periodo_ROLLBACK.sql`
- `supabase/rollbacks/20261119100000_modo_operacao_manual_ROLLBACK.sql`
- `supabase/rollbacks/20261119110000_apontamento_multiplas_linhas_por_periodo_ROLLBACK.sql`
- `supabase/rollbacks/20261120100000_previsao_encerramento_produto_ROLLBACK.sql`
- `supabase/rollbacks/20261121100000_apontamento_produto_unico_modo_manual_ROLLBACK.sql`
- `supabase/rollbacks/20261121110000_tv_metas_producao_ROLLBACK.sql`
- `supabase/rollbacks/20261201100000_rollback_produto_unico_multiplos.sql`
- `supabase/rollbacks/20261201110000_rollback_produtos_imagem.sql`

### Testes guardiões (SQL) (49)

Protegidos em bloco (hash individual no JSON). Lista:

- `supabase/tests/apontamento_simplificado.test.sql`
- `supabase/tests/escala_adicional_etapa/t10_revezamento_duro.sql`
- `supabase/tests/escala_adicional_etapa/t11_sombra.sql`
- `supabase/tests/escala_adicional_etapa/t12_plano_versoes.sql`
- `supabase/tests/escala_adicional_etapa/t12_revezamento_bloco.sql`
- `supabase/tests/escala_adicional_etapa/t13_wip_semana.sql`
- `supabase/tests/escala_adicional_etapa/t14_replanejamento_restrito.sql`
- `supabase/tests/escala_adicional_etapa/t15_atraso_em_aberto.sql`
- `supabase/tests/escala_adicional_etapa/t8_adicional_etapa.sql`
- `supabase/tests/escala_adicional_etapa/t9_wip_controle.sql`
- `supabase/tests/escala_agendador.test.sql`
- `supabase/tests/escala_agendador_pos_periodo.test.sql`
- `supabase/tests/escala_fechamento_fisico.seed.test.sql`
- `supabase/tests/escala_fechamento_fisico.stubs.sql`
- `supabase/tests/escala_fechamento_fisico.test.sql`
- `supabase/tests/escala_guarda_historico.test.sql`
- `supabase/tests/escala_maquina_cadastro.test.sql`
- `supabase/tests/escala_parada_maquina.test.sql`
- `supabase/tests/escala_producao_real_fluxo.test.sql`
- `supabase/tests/escala_reconciliacao_funcionarios.test.sql`
- `supabase/tests/escala_relatorios/t1_relatorios.sql`
- `supabase/tests/escala_relatorios/t2_fechamento_automatico.sql`
- `supabase/tests/escala_relatorios/t3_integridade_temporal.sql`
- `supabase/tests/escala_relatorios/t4_arquivo.sql`
- `supabase/tests/escala_replanejamento_registrar_idempotente.test.sql`
- `supabase/tests/funcionarios_unificacao/t1_unificacao.sql`
- `supabase/tests/funcionarios_unificacao/t2_exclusao.sql`
- `supabase/tests/funcionarios_unificacao/t3_bloqueios.sql`
- `supabase/tests/funcionarios_unificacao/t4_atomicidade.sql`
- `supabase/tests/funcionarios_unificacao/t5_resumo.sql`
- `supabase/tests/funcionarios_unificacao/t6_ensaio_luanas.sql`
- `supabase/tests/funcionarios_unificacao/t7_exclusao_sem_unificacao.sql`
- `supabase/tests/funcionarios_unificacao/t8_desativacao_logica.sql`
- `supabase/tests/modo_operacao_manual.test.sql`
- `supabase/tests/previsao_apontado_real/t1_apontado_real.sql`
- `supabase/tests/previsao_encerramento.test.sql`
- `supabase/tests/produto-canonico/f2-seed-0911.sql`
- `supabase/tests/produto-canonico/fingerprint.sql`
- `supabase/tests/produto-canonico/testes-sql.sql`
- `supabase/tests/produto-unico/01-estrutura-backfill.sql`
- `supabase/tests/produto-unico/02-cutover-buffers.sql`
- `supabase/tests/produto-unico/03-apontamentos.sql`
- `supabase/tests/produto-unico/05-planejamento.sql`
- `supabase/tests/produto-unico/_ok.sql`
- `supabase/tests/produto-unico/fingerprint.sql`
- `supabase/tests/produto_unico_multiplos.test.sql`
- `supabase/tests/regularizacao_historica.test.sql`
- `supabase/tests/regularizacao_historica_hoje.test.sql`
- `supabase/tests/regularizacao_sem_producao.test.sql`

### Testes guardiões (TS) (186)

Protegidos em bloco (hash individual no JSON). Lista:

- `src/features/ausencias/__tests__/atrasoAberto.test.ts`
- `src/features/ausencias/__tests__/calculations.test.ts`
- `src/features/ausencias/__tests__/lote.test.ts`
- `src/features/ausencias/__tests__/resumoHistorico.test.ts`
- `src/features/capacidade/__tests__/calculations.test.ts`
- `src/features/capacidade/__tests__/diasEEquipe.test.ts`
- `src/features/capacidade/__tests__/indisponibilidadeEfetiva.test.ts`
- `src/features/capacidade/__tests__/paginaRotasAlternativas.test.tsx`
- `src/features/capacidade/__tests__/selectors.test.ts`
- `src/features/custo-hora/__tests__/calculations.test.ts`
- `src/features/escala-relatorio/__tests__/conteudo.test.ts`
- `src/features/escala-relatorio/__tests__/fixtures.ts`
- `src/features/escala-relatorio/__tests__/pdf.test.ts`
- `src/features/escala/__tests__/adicional.test.ts`
- `src/features/escala/__tests__/adicionalHelpers.ts`
- `src/features/escala/__tests__/adicionalWip.test.ts`
- `src/features/escala/__tests__/adicionalWipHelpers.ts`
- `src/features/escala/__tests__/alertasAgregados.test.ts`
- `src/features/escala/__tests__/atingibilidade.test.ts`
- `src/features/escala/__tests__/capacidadeLinhaCompartilhada.test.ts`
- `src/features/escala/__tests__/cenariosGolden.ts`
- `src/features/escala/__tests__/cobertura.test.ts`
- `src/features/escala/__tests__/compromisso.test.ts`
- `src/features/escala/__tests__/compromissoFisico.test.ts`
- `src/features/escala/__tests__/distribuicaoConsumidores.test.ts`
- `src/features/escala/__tests__/equidade.test.ts`
- `src/features/escala/__tests__/fatorEmbutido.test.ts`
- `src/features/escala/__tests__/gerarEscala.test.ts`
- `src/features/escala/__tests__/hashFechamento.test.ts`
- `src/features/escala/__tests__/helpers.ts`
- `src/features/escala/__tests__/horizonte.test.ts`
- `src/features/escala/__tests__/matching.test.ts`
- `src/features/escala/__tests__/paradaMaquina.test.ts`
- `src/features/escala/__tests__/preChecagem.test.ts`
- `src/features/escala/__tests__/producaoReal.test.ts`
- `src/features/escala/__tests__/recomendacaoMaquina.test.ts`
- `src/features/escala/__tests__/replanejamentoRestrito.test.ts`
- `src/features/escala/__tests__/revezamentoBloco.test.ts`
- `src/features/escala/__tests__/revezamentoDuro.test.ts`
- `src/features/escala/__tests__/revezamentoPonteM3T1.test.ts`
- `src/features/escala/__tests__/semAdicional.test.ts`
- `src/features/escala/__tests__/semanasReais.test.ts`
- `src/features/escala/__tests__/semanasReaisWip.test.ts`
- `src/features/escala/__tests__/sombraCorte.test.ts`
- `src/features/escala/__tests__/sugestaoAdicional.test.ts`
- `src/features/escala/__tests__/tempo.test.ts`
- `src/features/escala/__tests__/tv.test.ts`
- `src/features/escala/__tests__/wakeLock.test.ts`
- `src/features/escala/__tests__/wipSaldo.test.ts`
- `src/features/escala/fechamento/__tests__/dominio.test.ts`
- `src/features/escala/fechamento/__tests__/gradeLiberacao.ui.test.tsx`
- `src/features/escala/fechamento/__tests__/selo.test.ts`
- `src/features/escala/fechamento/__tests__/visaoTv.test.ts`
- `src/features/escala/fluxo/__tests__/bordas.test.ts`
- `src/features/escala/fluxo/__tests__/cadeiaDiagnostico.test.ts`
- `src/features/escala/fluxo/__tests__/cadeiaDiagnosticoFalha.test.ts`
- `src/features/escala/fluxo/__tests__/cadeiaHelpers.ts`
- `src/features/escala/fluxo/__tests__/cenarios.test.ts`
- `src/features/escala/fluxo/__tests__/coberturaT1Conservadora.test.ts`
- `src/features/escala/fluxo/__tests__/conector.test.ts`
- `src/features/escala/fluxo/__tests__/contagemFisica.test.ts`
- `src/features/escala/fluxo/__tests__/fatores.test.ts`
- `src/features/escala/fluxo/__tests__/fixturesReais.ts`
- `src/features/escala/fluxo/__tests__/gerarEscalaAntes.ts`
- `src/features/escala/fluxo/__tests__/golden.test.ts`
- `src/features/escala/fluxo/__tests__/helpersFluxo.ts`
- `src/features/escala/fluxo/__tests__/hooks.test.ts`
- `src/features/escala/fluxo/__tests__/planejadorFuturo.test.ts`
- `src/features/escala/fluxo/__tests__/planoReverso.test.ts`
- `src/features/escala/fluxo/__tests__/prioridade.test.ts`
- `src/features/escala/fluxo/__tests__/produtoUnico.test.ts`
- `src/features/escala/fluxo/__tests__/produtoUnicoGates.test.ts`
- `src/features/escala/fluxo/__tests__/propostaCorte.test.ts`
- `src/features/escala/fluxo/__tests__/reais.test.ts`
- `src/features/escala/fluxo/__tests__/restricoes.test.ts`
- `src/features/escala/fluxo/__tests__/simulador.test.ts`
- `src/features/escala/fluxo/__tests__/vigente.test.ts`
- `src/features/escala/fluxo/__tests__/wip.test.ts`
- `src/features/escala/tv-metas/__tests__/PainelMetasTv.test.tsx`
- `src/features/escala/tv-metas/__tests__/metasTv.test.ts`
- `src/features/funcionarios/__tests__/exclusao.test.ts`
- `src/features/funcionarios/__tests__/situacao.test.ts`
- `src/features/intelligence/__tests__/IntelligenceComposer.test.tsx`
- `src/features/intelligence/__tests__/IntelligenceEvidenceList.test.tsx`
- `src/features/intelligence/__tests__/causality.test.ts`
- `src/features/intelligence/__tests__/dates.test.ts`
- `src/features/intelligence/__tests__/entities.test.ts`
- `src/features/intelligence/__tests__/format.test.ts`
- `src/features/intelligence/__tests__/orchestrator.test.ts`
- `src/features/intelligence/__tests__/rateLimit.test.ts`
- `src/features/intelligence/__tests__/toolLabels.test.ts`
- `src/features/intelligence/__tests__/useIntelligencePanel.test.ts`
- `src/features/intelligence/evals/__tests__/evals.test.ts`
- `src/features/intelligence/tools/__tests__/tools.test.ts`
- `src/features/maquinas/__tests__/calculations.test.ts`
- `src/features/previsao/__tests__/adicionalEtapas.test.ts`
- `src/features/previsao/__tests__/apontadoReal.test.ts`
- `src/features/previsao/__tests__/atingibilidadeTexto.test.ts`
- `src/features/previsao/__tests__/confirmacaoSugestao.test.ts`
- `src/features/previsao/__tests__/encerramentoProduto.test.ts`
- `src/features/previsao/__tests__/estoqueIntermediarioRotas.test.tsx`
- `src/features/previsao/__tests__/estoqueIntermediarioTexto.test.ts`
- `src/features/previsao/__tests__/fotoItensPrevistos.test.tsx`
- `src/features/previsao/__tests__/progressoSemana.test.ts`
- `src/features/producao-real/__tests__/editarApontamentoProdutoUnico.test.tsx`
- `src/features/producao-real/__tests__/lancamentosMaquina.test.ts`
- `src/features/producao-real/__tests__/painelPlanoFuturo.test.tsx`
- `src/features/producao-real/__tests__/planoFuturoOperacional.test.tsx`
- `src/features/producao-real/__tests__/regularizacaoHistorica.ui.test.tsx`
- `src/features/producao-real/apontamento-simplificado/__tests__/dominio.test.ts`
- `src/features/producao-real/apontamento-simplificado/__tests__/passoNaoLiberado.ui.test.tsx`
- `src/features/producao-real/apontamento-simplificado/__tests__/ui.test.tsx`
- `src/features/producao-real/desvios/__tests__/desvios.test.ts`
- `src/features/producao-real/fechamento/__tests__/textos.test.ts`
- `src/features/producao-real/funcionarios/__tests__/funcionarios.test.ts`
- `src/features/producao-real/indicadores/__tests__/calculations.test.ts`
- `src/features/producao-real/indicadores/__tests__/economico.test.ts`
- `src/features/producao-real/paradas/__tests__/calculations.test.ts`
- `src/features/producao-real/validacao-previsao/__tests__/validacaoPrevisao.test.ts`
- `src/features/producao-real/visao-geral/__tests__/visaoGeral.test.ts`
- `src/features/produto-canonico/__tests__/RotasDoProduto.test.tsx`
- `src/features/produto-canonico/__tests__/ValoresPorRota.test.tsx`
- `src/features/produto-canonico/__tests__/capacidadeRotas.test.ts`
- `src/features/produto-canonico/__tests__/desdobrarPrevisao.test.ts`
- `src/features/produto-canonico/__tests__/fixture.ts`
- `src/features/produto-canonico/__tests__/guardaDb.test.ts`
- `src/features/produto-canonico/__tests__/indicadoresRotas.test.tsx`
- `src/features/produto-canonico/__tests__/integracaoMotor.test.ts`
- `src/features/produto-canonico/__tests__/margemRotas.test.ts`
- `src/features/produto-canonico/__tests__/modeloDb.test.ts`
- `src/features/produto-canonico/__tests__/modoPlanejamento.test.ts`
- `src/features/produto-canonico/__tests__/planejamentoUi.test.tsx`
- `src/features/produto-canonico/__tests__/produtoCanonico.test.ts`
- `src/features/produto-canonico/__tests__/unificarPrevisao.test.tsx`
- `src/features/produtos/__tests__/calculations.test.ts`
- `src/features/produtos/__tests__/imagem.test.tsx`
- `src/features/relatorios/__tests__/arquivo.test.ts`
- `src/hooks/__tests__/tema.test.ts`
- `src/lib/__tests__/date.test.ts`
- `src/lib/__tests__/format.test.ts`
- `src/lib/calculations/__tests__/periodos.test.ts`
- `src/lib/escala-relatorio/__tests__/arquivo.test.ts`
- `src/lib/escala-relatorio/__tests__/fechamentoAutomatico.test.ts`
- `src/lib/escala/__tests__/atrasoEmAberto.test.ts`
- `src/lib/escala/__tests__/autorizacaoWorker.test.ts`
- `src/lib/escala/__tests__/bancoMemoria.ts`
- `src/lib/escala/__tests__/desativacaoFuncionario.test.ts`
- `src/lib/escala/__tests__/fechamentoFisicoMotor.test.ts`
- `src/lib/escala/__tests__/fechamentoProdutoUnico.test.ts`
- `src/lib/escala/__tests__/fluxoIntegracao.test.ts`
- `src/lib/escala/__tests__/geracaoSemanal.test.ts`
- `src/lib/escala/__tests__/guardaHistorico.test.ts`
- `src/lib/escala/__tests__/historicoConsolidado.test.ts`
- `src/lib/escala/__tests__/m8Desmarcada.test.ts`
- `src/lib/escala/__tests__/m8Fixture.ts`
- `src/lib/escala/__tests__/modoManual.test.ts`
- `src/lib/escala/__tests__/noopRecalculo.test.ts`
- `src/lib/escala/__tests__/planejadorCorte.test.ts`
- `src/lib/escala/__tests__/processar.test.ts`
- `src/lib/escala/__tests__/produtoEncerrado.test.ts`
- `src/lib/escala/__tests__/produtoUnicoFixture.ts`
- `src/lib/escala/__tests__/produtoUnicoProducao.test.ts`
- `src/lib/escala/__tests__/produtosDaSemana.test.ts`
- `src/lib/escala/__tests__/replanejamentoRestritoServico.test.ts`
- `src/lib/escala/__tests__/reprodutibilidade.test.ts`
- `src/lib/escala/__tests__/reprodutibilidadeWip.test.ts`
- `src/lib/escala/__tests__/revalidarCadastroMaquinas.test.ts`
- `src/lib/escala/__tests__/revalidarDisponibilidade.test.ts`
- `src/lib/escala/__tests__/revalidarFuncionarios.test.ts`
- `src/lib/escala/__tests__/revezamentoPonteSemLancador.test.ts`
- `src/lib/escala/__tests__/revezamentoSemEvidenciaLancador.test.ts`
- `src/lib/escala/__tests__/selecaoInvalida.test.ts`
- `src/lib/escala/__tests__/simularCobertura.test.ts`
- `src/lib/escala/__tests__/sombraServico.test.ts`
- `src/lib/escala/__tests__/sombraWip.test.ts`
- `src/lib/escala/__tests__/supabaseIoDistribuicao.test.ts`
- `src/lib/escala/__tests__/wipEntrada.test.ts`
- `src/lib/escala/__tests__/wipEscala.test.ts`
- `src/lib/escala/__tests__/wipServico.test.ts`
- `src/lib/escala/fechamento/__tests__/apontamentoSimplificado.test.ts`
- `src/lib/escala/fechamento/__tests__/execucaoReal.test.ts`
- `src/lib/escala/fechamento/__tests__/http.test.ts`
- `src/lib/escala/fechamento/__tests__/orquestrador.test.ts`
- `src/lib/escala/fechamento/__tests__/planejamentoProdutoUnico.test.ts`
- `src/lib/escala/fechamento/__tests__/postosProdutoUnico.test.ts`
- `src/lib/escala/fechamento/__tests__/postosProgramados.test.ts`

### Arquivos NÃO protegidos (apresentação pura, 79)

Sem sinal de lógica de negócio detectado (sem Supabase/fetch/await/cálculo/motor/permissão inline). Continuam sujeitos aos testes de regressão visual e de comportamento.

- `src/app/capacidade/page.tsx`
- `src/app/custo-hora/page.tsx`
- `src/app/dev/tv-metas/page.tsx`
- `src/app/escala-producao/page.tsx`
- `src/app/escala-producao/tv/page.tsx`
- `src/app/layout.tsx`
- `src/app/manifest.ts`
- `src/app/maquinas/page.tsx`
- `src/app/page.tsx`
- `src/app/previsao/page.tsx`
- `src/app/producao-real/apontamentos/page.tsx`
- `src/app/producao-real/ausencias/page.tsx`
- `src/app/producao-real/desvios/page.tsx`
- `src/app/producao-real/funcionarios/page.tsx`
- `src/app/producao-real/indicadores/page.tsx`
- `src/app/producao-real/page.tsx`
- `src/app/producao-real/paradas/page.tsx`
- `src/app/producao-real/validacao-previsao/page.tsx`
- `src/app/producao-real/visao-geral/page.tsx`
- `src/app/produtos/page.tsx`
- `src/app/relatorios/page.tsx`
- `src/components/shared/DatePicker.tsx`
- `src/components/shared/MonthPicker.tsx`
- `src/components/shell/AcessoNegado.tsx`
- `src/components/shell/GlobalStyles.tsx`
- `src/components/shell/LoginScreen.tsx`
- `src/components/shell/RecoveryPasswordScreen.tsx`
- `src/components/shell/TopBarActions.tsx`
- `src/features/escala/components/estilos.ts`
- `src/features/escala/tv/wakeLock.ts`
- `src/features/intelligence/components/IntelligenceComposer.tsx`
- `src/features/intelligence/components/IntelligenceDebugBar.tsx`
- `src/features/intelligence/components/IntelligenceEmptyState.tsx`
- `src/features/intelligence/components/IntelligenceError.tsx`
- `src/features/intelligence/components/IntelligenceEvidenceList.tsx`
- `src/features/intelligence/components/IntelligenceFollowUps.tsx`
- `src/features/intelligence/components/IntelligenceInteraction.tsx`
- `src/features/intelligence/components/IntelligenceLoading.tsx`
- `src/features/intelligence/components/IntelligencePanel.tsx`
- `src/features/intelligence/components/IntelligenceResponse.tsx`
- `src/features/intelligence/components/IntelligenceToolTrace.tsx`
- `src/features/intelligence/toolLabels.ts`
- `src/features/maquinas/components/MaquinaForm.tsx`
- `src/features/previsao/components/AjustarCapacidadeModal.tsx`
- `src/features/previsao/components/DiasEEquipeSemana.tsx`
- `src/features/previsao/components/Recolhivel.tsx`
- `src/features/producao-real/EscolhaFluxoModal.tsx`
- `src/features/producao-real/apontamento-simplificado/PassosFechamento.tsx`
- `src/features/producao-real/components/PerformanceIndicador.tsx`
- `src/features/producao-real/desvios/components/DetalheDesvio.tsx`
- `src/features/producao-real/desvios/components/FilaDesvios.tsx`
- `src/features/producao-real/desvios/components/ResumoDesviosCards.tsx`
- `src/features/producao-real/funcionarios/components/DetalheFuncionario.tsx`
- `src/features/producao-real/funcionarios/components/ListaFuncionarios.tsx`
- `src/features/producao-real/funcionarios/components/ResumoEquipeCards.tsx`
- `src/features/producao-real/indicadores/components/EconomiaCards.tsx`
- `src/features/producao-real/indicadores/components/EconomiaPorProduto.tsx`
- `src/features/producao-real/indicadores/components/ResumoCards.tsx`
- `src/features/producao-real/indicadores/components/TabelaGrupos.tsx`
- `src/features/producao-real/paradas/components/AnaliseParadasPorRecurso.tsx`
- `src/features/producao-real/validacao-previsao/components/ListaProdutosComDetalhe.tsx`
- `src/features/producao-real/validacao-previsao/components/RecursosEEvidencias.tsx`
- `src/features/producao-real/validacao-previsao/components/ResumoSemanaCards.tsx`
- `src/features/producao-real/visao-geral/components/OcorrenciasAbertasCard.tsx`
- `src/features/producao-real/visao-geral/components/PrincipaisAtencoes.tsx`
- `src/features/producao-real/visao-geral/components/RecursoPressionadoCard.tsx`
- `src/features/producao-real/visao-geral/components/SaudeFabricaCards.tsx`
- `src/features/produto-canonico/components/BloqueioPlanoFuturo.tsx`
- `src/features/produto-canonico/components/IndicadorIndisponivel.tsx`
- `src/features/produto-canonico/components/PlanoFuturoSelo.tsx`
- `src/features/produtos/components/ImagemProduto.tsx`
- `src/features/produtos/components/ProdutoForm.tsx`
- `src/features/relatorios/ListaArquivo.tsx`
- `src/features/relatorios/estilos.ts`
- `src/hooks/useSidebarState.ts`
- `src/hooks/useTema.ts`
- `src/hooks/useWakeLockTv.ts`
- `src/lib/logos.ts`
- `src/lib/tema.ts`
