# Fase 6: modernização da tela de Apontamento (Precision UI)

Data: 03/12/2026. Tudo em DEV isolado: Postgres 16 do WSL, banco sintético `sittech_e2e_apont`, Next na porta 3103, gateway 54322, PostgREST 54332. Nada publicado: sem push, sem merge, sem deploy e nada em PROD.

| Item | Valor |
|---|---|
| Branch | `feat/precision-ui-apontamento` (local, sem upstream), worktree `.worktrees/feat-apontamento` |
| Base | `feat/precision-ui-integracao` `988cc99` |
| Commits | `e71f7a4` harness de testes · `d922985` redesign (só apresentação) · `1f22323` ajuste do harness |
| Capturas | `C:\dev\Sittech-Fase6\apontamento\`: `antes\` (55), `depois\` (55) e `lado-a-lado\` (55 pares) |
| Marca | skill `sittech-marca` carregada; verde `#30B09B` só como acento; texto sobre o verde em preto |

## 1. Inventário preservado (lido antes de mudar)

**Painel `/producao-real`:**

- **Cabeçalho:** rótulo "Período atual" ou "Outro período", com selo de período anterior; período e horário; "Outro período" e "Voltar para período atual"; contagem "N de M máquinas fechadas".
- **Ações:** "Informar máquina parada", com a permissão de ocorrências, e "REGULARIZAR APONTAMENTOS ANTERIORES", com `escala_fechamento_excecao`. As condições não mudaram.
- **Grade:** rótulo "Pendentes primeiro", contagens (pendentes, apontadas, sem produção) e cartões de máquina nos estados pendente, apontado, sem produção e "Parada agora". Rodapé do cartão: produto · quantidade · nº de lançamentos, motivo do sem produção ou motivo · tempo da parada. Por fim, "+ ADICIONAR APONTAMENTO".
- **Modais:**
  - escolha "O que aconteceu neste período?";
  - apontamento: produto, funcionário, quantidade, refugo, paradas do período e observação;
  - sem produção, com motivos;
  - resumo da apontada, com editar e excluir;
  - escolher lançamento, quando há vários;
  - informar parada e encerrar parada;
  - seletor de outro período;
  - adicionar máquina;
  - regularização histórica;
  - confirmação de exclusão;
  - reabertura de período confirmado, com motivo.

**Realizados `/producao-real/apontamentos`:** título, REGULARIZAR (mesma permissão), filtros (datas, período, máquina, busca), lista dos 100 mais recentes com Performance e estado, resumo e edição.

**Preservado e conferido por teste:**

- textos, ordem das máquinas e conteúdo de cada cartão;
- botões por perfil;
- RPCs chamadas e seus payloads;
- linhas gravadas, histórico, ocorrências, aberturas e estado do fechamento;
- prevenção de duplicados;
- ausência de preço na rede para o operador;
- Modo TV não tocado.

## 2. O que mudou (só apresentação)

| Área | Antes (988cc99) | Depois |
|---|---|---|
| Período | Texto pequeno solto no topo; REGULARIZAR acima de tudo | Console escuro com o período em 56 px e o horário em 28 px. Barra segmentada, um segmento por máquina na ordem da grade: âmbar = pendente, verde = apontada, cinza = sem produção, vermelho = parada. Embaixo, "N de M máquinas fechadas". |
| Ações | "Informar máquina parada" à direita; REGULARIZAR solto | No console, lado a lado: "Informar máquina parada" (vermelho, 64 px) e REGULARIZAR (contorno, 64 px). Mesmas condições de exibição. |
| Legenda | Pontos pequenos | Quadrados por estado, mais "N paradas agora": contagem visual das máquinas já marcadas como paradas, marcada `data-pxap-extra`. |
| Cartões | Escuros fixos (`#1D1C1B`/`#2A1E1D`), ilegíveis no tema claro. A grade transbordava a 768 px (colunas cortadas). | Cartões por estado nos dois temas:<br>• pendente: contorno âmbar, "◐ PENDENTE" e o convite "Tocar para apontar";<br>• apontado: "✓ APONTADO", com o produto numa linha e a quantidade em 24 px (mesmo texto, só quebrado em partes);<br>• sem produção: "— SEM PRODUÇÃO";<br>• parada: faixa vermelha "■ PARADA AGORA ›" de 56 px no topo; é o mesmo botão de encerrar de antes.<br>Grade `auto-fill` de no mínimo 214 px: 3 colunas a 768 px, 2 a 390 px. Sem rolagem horizontal. |
| Modais | Controles de 36–48 px | Campos de 56 px. Quantidade e refugo em 64 px / 26 px. Escolhas de 72 px, motivos de 56 px, fechar 56 × 56. Botões críticos (Salvar, Confirmar, Encerrar, Registrar) em 64 px. |
| Campo de data (DatePicker compartilhado) | Ícones de 22–24 px | Dentro do Apontamento, "Limpar data" e "Abrir calendário" passam a 56 × 56. O componente compartilhado não foi alterado: a mudança é só CSS escopado em `.pxap`. |
| Realizados | Linhas estreitas | Linhas com no mínimo 64 px; filtros de 56 px; REGULARIZAR de 64 px. |
| Foco | `auto 1px` | `solid 2px` visível no cartão |

**Arquivos:**

- `src/features/producao-real/apontamento.css` (novo, todo escopado em `[data-ui="precision"]`).
- `ProducaoRealPainelPage.tsx` (misto): imports, envoltório `PrecisionRoot`, reestruturação do cabeçalho em console, `data-estado` nos cartões, rodapé da apontada dividido em `span` com o mesmo `textContent` e modais dentro de uma camada `PrecisionRoot`.
- `ApontamentosRealizadosPage.tsx` (misto): imports e envoltórios `PrecisionRoot`.

Nenhum handler, condição, hook, consulta ou RPC foi alterado.

## 3. Arquivos protegidos e hashes

`git diff 988cc99 HEAD -- src/lib src/hooks supabase src/app` = **0 arquivos**. Só 2 arquivos mistos mudaram, e só na apresentação:

| Arquivo | blob antes → depois | SHA-256 antes → depois |
|---|---|---|
| `src/features/producao-real/ProducaoRealPainelPage.tsx` | `83e84155d7c8…` → `ddf47c9493e8…` | `5057d32a16230858…` → `d6d4b58be140e066…` |
| `src/features/producao-real/ApontamentosRealizadosPage.tsx` | `0b3612916d22…` → `d99ec9313e00…` | `e58e3394c4359340…` → `a719af4723da0df5…` |
| `src/features/producao-real/apontamento.css` (novo) | n/a | `0bdeef647c23a246…` |

## 4. Medidas de toque (hasTouch, todos os controles visíveis do painel, 11 modais e Realizados)

| Tela | Alvos | Abaixo do mínimo antes | Abaixo do mínimo depois | Menor altura (antes → depois) | Críticos (38): menor altura | Cartão: menor altura |
|---|---|---|---|---|---|---|
| Tablet 768×1024 | 126 | 88 | **0** | 16 → **56** | 36 → **64** | 108 → 120 |
| Tablet 1024×768 | 126 | 88 | **0** | 16 → **56** | 36 → **64** | 108 → 120 |
| Smartphone 390 | 126 | 86 | **0** | 16 → **56** | 48 → **64** | 108 → 112 |

Mínimos: 56 px nas ações operacionais e 64 px nas críticas (cartão, quantidade/refugo, Salvar, Confirmar, Encerrar, Registrar, Informar máquina parada, REGULARIZAR). O teclado continua funcionando: Tab/Shift+Tab focam o cartão, Enter abre e Espaço aciona.

## 5. Testes (números reais)

| Verificação | Resultado |
|---|---|
| Estado da tela (grades 22/30/50, 5 perfis, retroativo 01/12 M1 e 30/11 T1, 12 modais, Realizados por perfil, rede do operador) | antes 10/10 · depois **10/10** |
| ANTES × DEPOIS idênticos (`comparar`, 40 retratos de tela e banco) | **40/40** |
| Gravações no banco (12 fluxos: lançar com refugo e parada, sem produção, retroativo em data anterior, editar, excluir permitido, excluir recusado, abrir e encerrar ocorrência, reabrir período, duplo clique, duplo toque, duplo toque no sem produção) | antes 9/9 · depois **9/9** testes; banco idêntico |
| Duplicidade | duplo clique = 1 linha; duplo toque = 1 linha; duplo toque no sem produção = 0 linhas (ver §6.3) |
| Operador recebe preço pela rede? | 28 respostas, **0** com preço (antes e depois) |
| Toque e teclado (3 telas + teclado + vazio/carregando/erro) | antes 5/5 (só medido) · depois **5/5** com exigência ≥ 56/64 |
| Suíte antiga (`fluxos-apontamento.e2e.ts`, `fluxos-reabrir-periodo.e2e.ts`, sem mudar expectativas) | antes 9 ok + 3 pulados · depois **9 ok + 3 pulados** (os pulados são do próprio teste: "uma vez basta" no tablet) |
| Capturas | 4/4 projetos, 55 imagens antes e 55 depois |
| vitest completo | **14 falhas / 2.522**: exatamente as 14 preexistentes (arquivo 4, evals 2, desvios 1, funcionarios 2, validacaoPrevisao 4, visaoGeral 1) |
| Golden de motores (cópia temporária de `src/__golden__`, `CI=true`) | 6 arquivos, **74/74**; `.snap` com SHA-256 idênticos; cópia removida |
| `tsc --noEmit` | 0 erros |
| eslint dos 2 TSX | 5 erros, **todos preexistentes** (`react-hooks/preserve-manual-memoization`, os mesmos 5 do 988cc99, linhas deslocadas em +3 pelos imports); 0 novos |
| `next build` (`.next` limpo, variáveis do ambiente local) | ok, 43 páginas; `/producao-real` e `/producao-real/apontamentos` estáticas |

**Normalizações da comparação** (documentadas no próprio `comparar.e2e.ts`; nenhuma referência regravada):

- a lista de botões do painel é comparada como conjunto, porque o console agrupou as duas ações; a ordem dos cartões continua comparada posição a posição;
- `historico_novo[].anteriores.apontamento_id` é o id gerado por `gen_random_uuid()` na semente;
- no fluxo 12, ver §6.3.

## 6. Divergências encontradas (registradas, não corrigidas)

1. **"Pendentes primeiro" × ordem real.** O rótulo promete as pendentes primeiro, mas a grade é ordenada alfabeticamente (`ordenarMaquinasPorNome`, `localeCompare`) e as pendentes não sobem. A ordem foi mantida e o texto também.
2. **Encerrar parada:** o modal se desmonta logo após o sucesso. A confirmação prevista no componente nunca aparece (comportamento existente).
3. **RPCs não retroativas usam o relógio real do servidor.** `registrar_apontamento_producao`, `registrar_sem_producao` e `abrir_ocorrencia_maquina` gravam na data/hora do servidor, não na do navegador. À noite, recusam com "Horário … não está dentro de nenhum período cadastrado". Por isso os lançamentos foram testados por "Outro período" (RPCs retroativas), e a abertura de ocorrência foi comparada pelo payload e pela resposta da RPC. No fluxo 12 (duplo toque no "Confirmar" do período atual), as duas versões enviam o mesmo payload, com a mesma chave de idempotência, e nada é gravado. Depois da recusa o botão volta a ficar ativo e a mensagem de erro o desloca: no antes, o 2º toque caiu de novo no botão (2 chamadas recusadas); no depois, caiu fora (1 chamada). A proteção (`podeConfirmar` / `etapa`) é a mesma.

## 7. Riscos e pendências

- **Contagem nova:** "N paradas agora" na legenda é uma contagem visual nova, derivada do estado já carregado. Não muda dados e fica fora da comparação (`data-pxap-extra`).
- **Faixa da parada:** a faixa "Parada agora" mostra "›" em vez de "Encerrar". O texto não cabia em cartões de 214 px, e o nome acessível do botão continua "Parada agora".
- **"Filtrar" em 64 px:** a regra de 64 px do botão primário de Realizados também vale para "Filtrar".
- **Datas fixas:** o calendário aberto (popover do DatePicker) não foi medido. Os testes usam o relógio do navegador fixo em 01/12/2026 10:30 e o banco sintético.
- **Validação humana pendente:** falta validar num tablet real, com luz de fábrica.

## 8. Como reproduzir

Do worktree `.worktrees/feat-apontamento`, em Git Bash:

1. `bash e2e-apontamento/ambiente.sh banco 22`
2. `bash e2e-apontamento/ambiente.sh postgrest`
3. Iniciar o gateway (54322) e o `next dev -p 3103` com `.env.development.local` apontando para o gateway local.
4. Rodar `bash e2e-apontamento/rodar.sh <login|estado|gravacoes|toque|capturas> <antes|depois>`.
5. Rodar `bash e2e-apontamento/rodar.sh comparar`.
6. Rodar `bash e2e-apontamento/rodar-suite-antiga.sh`.

Processos encerrados ao final: Next 3103, gateway 54322 e PostgREST 54332. O `.env.development.local` foi removido e o banco `sittech_e2e_apont` ficou no Postgres do WSL, para reuso.

## 9. Melhores capturas

- `lado-a-lado\01-tablet-768x1024-claro.png`: tablet, antes × depois.
- `depois\04-tablet-1024x768-escuro.png`
- `depois\50-retroativo-0112-m1.png`
- `depois\31-modal-apontamento-preenchido.png`
- `depois\09-smartphone-390-claro.png`

## 10. Refino aprovado (04/12/2026)

**Commits:** `b45a725` (redesign) · `2de3b3a` (harness). Base: tip `1f22323`. Só DEV isolado; sem push, merge ou deploy; nenhuma flag alterada.

### O que mudou

| Pedido | Como ficou |
|---|---|
| Legenda incorreta | "Pendentes primeiro" → **"Máquinas do período"**. A ordem continua alfabética (`ordenarMaquinasPorNome`), sem mudança. Isso resolve a divergência §6.1. |
| Situação × condição | A legenda tem duas linhas. **SITUAÇÃO DO APONTAMENTO:** pendentes, apontadas, sem produção. **CONDIÇÃO:** "N paradas agora — pode coexistir com qualquer situação". |
| Cartão | O cartão parado mostra os dois eixos. Na faixa vermelha, "CONDIÇÃO / PARADA AGORA ›", com o nome acessível do botão ainda "Parada agora". Abaixo do nome, "Situação: ✓ APONTADO", "◐ PENDENTE" ou "— SEM PRODUÇÃO". Se já houve lançamento, o que foi lançado continua visível (produto · quantidade, ou o motivo do sem produção). O rodapé com motivo · tempo da parada não mudou. |
| Barra do console | O segmento da máquina parada mantém a cor da situação e ganha um traço vermelho embaixo. Antes, o vermelho apagava a situação. |
| Preservado | Tamanhos 56/64 px, formulários, modais, handlers e prevenção de duplicados. |

**Arquivos:**

- `ProducaoRealPainelPage.tsx` (misto, apresentação): SHA-256 `d6d4b58b…` → `fbbb77d0…646d`.
- `apontamento.css`: `42f06d49…e34c`.
- `condicaoParada.ts` (novo).
- `__tests__/condicaoParada.test.ts` (novo).

Todo elemento novo leva `data-pxap-extra` (fora do retrato comparado) ou `aria-hidden`.

### A contagem "N paradas agora"

- **Mesma fonte, por construção.** O cartão "PARADA AGORA" e a contagem usam a mesma função (`estaParadaAgora` / `contarParadasAgora`, em `condicaoParada.ts`) sobre a mesma lista da grade (`maquinasView`). Essa lista vem de `ocorrencias_maquina` com `encerrada_em is null`, a consulta que já existia no hook. Não há consulta nem regra nova.
- **Uma ocorrência aberta por máquina.** O índice único `idx_ocorrencias_maquina_aberta_unica` garante isso, então "máquinas paradas" = "ocorrências abertas" dessas máquinas.
- **Prova e2e (`e2e-apontamento/paradas.e2e.ts`, 1/1).** Com a semente, a legenda mostra 3, os cartões parados são 3 e o banco tem 3 abertas. O teste então abre, só no banco local, paradas numa máquina APONTADA (Montagem 19), numa SEM PRODUÇÃO (Montagem 20) e numa INATIVA, fora da grade (Embalagem 21). Resultado: legenda = 5 = cartões = ocorrências abertas das máquinas da grade (o banco tem 6 no total; a inativa não conta), e as situações cobertas são pendente, apontada e sem produção. Cada cartão parado mostra "Situação do apontamento: …" coerente com o seu estado. Em "Outro período" (01/12 M1) as mesmas máquinas aparecem paradas, porque a ocorrência é da máquina, não do período.
- **vitest (`condicaoParada.test.ts`): 3/3.**

### Validação (resultados reais, 04/12)

Ambiente: Next 3103, gateway 54322, PostgREST 54332, banco `sittech_e2e_apont`.

| Verificação | Resultado |
|---|---|
| Retratos do tip gravados hoje (`retratos/tip/`): estado 10/10, gravações 9/9 | ok |
| Refino: estado 10/10, gravações 9/9 | ok |
| **tip × refino** (`E2E_COMPARAR_A=tip E2E_COMPARAR_B=refino`) | **40/40 idênticos**. Normaliza-se só o rótulo da legenda ("Pendentes primeiro" → "Máquinas do período"); contagens, cartões, ordem, modais e banco são exigidos iguais. |
| Fluxo 12 (duplo toque no sem produção, período atual) | De dia o relógio real do servidor cai dentro de um período, então a RPC é aceita: houve **1 chamada aceita e 1 linha** gravada nos dois lados. O comparador passou a tratar esse caso (à noite vale a regra anterior). |
| original (03/12, noite) × refino | 34/40. As 6 diferenças são de fluxos que dependem do relógio real do servidor (ex.: a abertura de ocorrência foi aceita de dia e recusada à noite). O tip × original dá o mesmo padrão; nada vem do refino. |
| Toque e teclado (`toque.e2e.ts`) | **5/5**. 768×1024, 1024×768 e 390, com 0 alvos abaixo de 56/64 px. Teclado: Tab, Enter e Espaço, com foco visível. Estados vazio, carregando e erro. |
| Suíte antiga (`fluxos-apontamento` + `fluxos-reabrir-periodo`) | **9 ok + 3 pulados**, igual à linha de base, sem mudar expectativas |
| vitest `src/features/producao-real` + `src/components/precision` | 437/445. As 8 falhas são as preexistentes conhecidas: desvios 1, funcionarios 2, validacaoPrevisao 4, visaoGeral 1. |
| `tsc --noEmit` | 0 erros |
| eslint | Os mesmos 5 erros preexistentes (`preserve-manual-memoization`) e 0 novos |
| `next build` (`.next` limpo) | ok; 43 páginas; `/producao-real` e `/producao-real/apontamentos` estáticas |
| Hashes protegidos (769) | 768 iguais ao tip; muda só `ProducaoRealPainelPage.tsx` (misto). `git diff 1f22323 -- src/lib src/hooks src/app supabase` sai vazio. |

### Riscos

- A ocorrência aberta é da máquina, não do período. Por isso "N paradas agora" mostra a mesma contagem em qualquer período consultado (é o comportamento do cartão desde antes).
- Os cartões parados ficaram um pouco mais altos, com a linha "Situação" e o lançamento visível.
- O rótulo "CONDIÇÃO" da faixa é decorativo (`aria-hidden`). O leitor de tela continua ouvindo "Parada agora" e, no cartão, "Situação do apontamento: …".

### Evidências: `C:\dev\Sittech-Fase7\apontamento\`

- `01-tablet-1024x768-claro.png`
- `02-tablet-768x1024-escuro.png`
- `03-grade-completa-situacao-x-condicao.png`

As 3 capturas usam o banco com as paradas extras do teste: há parada em máquina apontada, em sem produção e em pendente.

Processos encerrados: Next 3103, gateway 54322 e PostgREST 54332. O `.env.development.local` foi removido. O banco `sittech_e2e_apont` ficou mantido.
