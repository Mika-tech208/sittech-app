# Fase 10: consolidação da rc3 (`release/precision-ui-rc3`)

Data: 11/12/2026. Tudo local. **Nada foi publicado:** sem push, sem PR, sem deploy, sem migration, sem mudança no DEV, em PROD ou na Vercel.

## 1. Composição

- **Branch:** `release/precision-ui-rc3`, worktree `.worktrees/rc3`.
- **Commit final:** **`4c435b9`**.
- **Base:** `release/precision-ui-rc2` `7126828`.

| Ordem | O que entrou | SHA da branch | Commit de merge na rc3 | Conflito |
|---|---|---|---|---|
| 1 | `origin/main` (PROD de 11/12, PR #37 da Previsão) | `d840cab` | `93f426c` | nenhum |
| 2 | `perf/rc2-seguro` | `0933deb` | `034ee8a` | nenhum |
| 3 | `fix/modo-privado-eixos` | `2453616` | `c204aa6` | nenhum |
| 4 | `fix/capacidade-limite-100-rc` (D5, só a variante rc) | `8708942` | `f5d2fe1` | nenhum |
| 5 | `feat/receita-por-peca-ponderada-rc` (D4) | `52416a1` | `a93713f` | nenhum |
| 6 | `fix/margem-por-produto-rc` (opção A) | `6aeaaeb` | `e87f47a` | nenhum |
| 7 | `feat/capacidade-a3-rc` (A3) | `12a019a` | `4c435b9` | 1, só imports (§2) |

**Sobre a main:**
- A rc2 já tinha, com o mesmo conteúdo, as três correções do PR #37: `CoberturaEquipe.tsx`, `ItensPrevistos.tsx` (o `<p>` dentro de `<p>`) e `disparar.ts`.
- Por isso o merge da main só registrou o histórico. A árvore ficou idêntica à da rc2 (`git diff` vazio).
- As proteções da main (V15, Início, PV1, correções da Previsão) continuam todas presentes.

## 2. Conflitos e como foram resolvidos

**Um conflito**, no merge da A3, em `src/features/capacidade/CapacidadeSemanalPage.tsx`, e **só nas linhas de import**:
- A D5 trazia `limiteResiduoArredondamento` junto com os imports antigos do cálculo local (`calcularCapacidadeInicialPorMaquina`, `calcularAlocacaoSemanal`, `prioridadeNeutra`).
- A A3 tirou esses imports antigos, porque a conta passou para `calcularAlocacaoDaSemana`, e acrescentou os dela.
- **Resolução:** ficaram os imports da A3 mais o `limiteResiduoArredondamento` da D5. Nenhuma linha de lógica foi tocada. Os imports antigos não são mais usados na página.
- **Conferência:** para quem não é admin, a D5 calcula o limite sobre a alocação que vem do servidor. Essa alocação é remontada com os produtos do próprio perfil, que têm o roteiro, então o critério dos 100% vale igual para todos os perfis.

**Nenhum merge ficou bloqueado.** Nenhuma resolução exigiu decisão de negócio.

## 3. Os motores não mudaram fora do aprovado

Comparação da rc3 com a rc2, arquivo por arquivo (41 arquivos):
- **40 arquivos** são idênticos byte a byte ao da única branch aprovada que os altera.
- **1 arquivo** (`CapacidadeSemanalPage.tsx`) recebeu mudanças de 3 branches (modo privado, D5 e A3). Foi revisado à mão: são só as mudanças delas mais a união dos imports.
- **Escala** (`src/lib/escala/**`, `src/features/escala/**`): 0 mudanças.
- **Motor da Previsão** (`src/features/previsao/**`): 0 mudanças.
- **Alocação da capacidade:** `calculations.ts` só tem a mudança da A3 aprovada.
  - Um comentário.
  - O desempate por menor `produto_id`, que só vale em empate exato de lucro/hora (D6 §12).
  - A função `calcularAlocacaoDaSemana` (`planoAlocacao.ts`) é a da A3, sem mudança.
- **Sem mudança:** permissões, banco e migrations.
- **Diferença não explicada:** nenhuma.

## 4. Testes

| Verificação | rc3 (`4c435b9`) |
|---|---|
| `next typegen` + `tsc --noEmit` | **0 erros** |
| eslint | **35 erros e 40 avisos em 45 arquivos.** A rc2 tem 35 erros e 41 avisos em 46 arquivos. A única diferença é 1 aviso a menos (`exhaustive-deps` na `CapacidadeSemanalPage`, que sumiu com a A3). Nenhum problema novo. |
| vitest completo | **207 arquivos, 2.664 testes: 2.663 passam, 0 falham, 1 pulado** (o "grava o HTML para captura", pulado de propósito) |
| Golden | `golden.test.ts` 31/31. Todos os testes da Escala (103 arquivos, 1.479 testes) passam, incluindo `vigente` 22/22, `semAdicional` 25/25, `m8Desmarcada`, `modoManual`, `produtoUnicoProducao` e `revezamentoSemEvidenciaLancador`. |
| `next build --webpack` | **exit 0, 43/43 páginas.** O `.env.local` (DEV) foi copiado só para o build e apagado logo depois. |

**Sobre as 14 falhas da main:**
- Nenhuma aparece na rc3. A rc2 já trazia a `chore/testes-14-falhas`, que está na história da rc3.
- O teste aleatório `reprodutibilidade` não falhou nesta rodada.
- **Desvios:** o teste da opção A (caso 11) exige que "margem deteriorou" **não** exista e passa. Não há falha esperada sobre isso: a D4-D5-CALCULOS.md §R3.6 diz que o teste foi reescrito no lugar.

## 5. Verificações específicas

Ambiente das verificações abaixo:
- local e anonimizado;
- cópias próprias, depois apagadas: `sittech_rc3_vis` (de `sittech_e2e_integ_modelo`) e `sittech_f10_desemp_rc3` (de `sittech_isolado`, com os scripts do D6);
- PostgREST 54332, gateway local 54322, `next dev` 3104 (rc3) e 3103 (rc2);
- os bancos modelo não foram alterados;
- 0 requisições externas.

### D4: receita por peça ponderada
- **Mesmo resultado da branch D4:**
  - Economia por produto e resumo econômico calculados como na tela, nas janelas de 30, 60 e 90 dias até 01/12, cada uma em duas ordens de linhas;
  - hash da rc3 = hash da `feat/receita-por-peca-ponderada-rc` nos **6 de 6** casos.
- **Mudanças em relação à rc2:**
  - receita/margem mudam nos **mesmos 3 produtos** da §D4.5;
  - o resumo econômico é idêntico ao da rc2;
  - receita, custo e margem **não mudam com a ordem das linhas**.
- **Telas:** o texto de Economia por produto é igual ao da rc2, exceto:
  - a coluna "Receita estimada/peça";
  - a frase "…não é faturamento";
  - 2 notas "último preço congelado (sem peça acabada)".
- **Capturas (1 por tamanho):**
  - `C:\dev\Sittech-Fase10\rc3\d4-economia-tablet-1024x768.png`;
  - `…\d4-economia-tablet-768x1024.png`;
  - `…\d4-economia-celular-390x844.png`.
- **Resultado das capturas:**
  - a página não rola na horizontal; a tabela rola dentro do próprio quadro;
  - 0 erros de console.
- **Achado preexistente (não é da rc3):** no tablet, os títulos da tabela ficam desalinhados das colunas.
  - Por exemplo, "RECEITA ESTIMADA/PEÇA" aparece sobre a coluna da margem/peça.
  - A rc2 tem o mesmo desalinhamento com "RECEITA/PEÇA" (comparação em `comparacao-rc2-economia-1024x768.png` × `comparacao-rc3-economia-1024x768.png`).
  - Fica registrado para o redesign/tablet.

### Margem: opção A
**Funcionários › detalhe** (relógio em 28/11 17:00, os 14 funcionários abertos na rc2 e na rc3):
- só mudou a linha "Margem de processamento: x%" (6 ocorrências), que virou a nota "acompanhada só por produto…";
- as outras **620 linhas** de texto são idênticas.
- Indicadores conferidos presentes: Cobertura operacional observada, Performance, Qualidade, Evolução (ou "Evolução indisponível"), Paradas observadas, Custo do tempo ocioso, Capacidade local perdida, Custo/peça, Diferença teórico×observado e "Amostra insuficiente".

**Desvios (tela):**
- 68 → 66 situações;
- saíram só os 2 "Margem de processamento de … deteriorou";
- a nota aparece no topo;
- todo o resto do texto da tela é idêntico.

**Desvios (fila completa):** `gerarFilaDesvios`, como a tela, em cada dia de 01/10 a 01/12 (62 dias), mesmo método da §R3.4. O teste foi rodado em main `f10e322`, `fix/margem-por-produto`, rc2 e rc3.
- main × opção A e rc2 × rc3 dão o **mesmo resultado**:
  - incidentes 2.893 → 2.849;
  - 249 "margem deteriorou" retirados;
  - **5.203 outros desvios idênticos** (tipo, severidade, valores, título, evidências e impactos);
  - 0 sumiram e 0 novos;
  - 0 mudanças de severidade e 0 de desvio principal.
- `fix/margem-por-produto` = rc3 e main = rc2, idênticos.
- **Diferença em relação ao documento:**
  - A §R3.4 diz "5.023" outros desvios e incidentes 2.869 → 2.812. Aqui deu **5.203** e 2.893 → 2.849.
  - Os 249 retirados batem.
  - A diferença vem da contagem ou da hora do dia usada naquela rodada, cujos scripts não foram guardados. Nas mesmas condições, a main e a rc3 dão o mesmo resultado.
  - **Não confirmei o número 5.023**; o número reproduzível é 5.203.
- **Efeito da opção A não citado antes:**
  - em 20 incidentes, o "fator dominante" (sempre "Mudança de operador") vinha só do desvio de margem;
  - sem ele, o incidente continua com o mesmo desvio de custo, a mesma severidade e o mesmo principal, mas perde esse rótulo (e o id interno muda);
  - outros 44 incidentes tinham só a margem e saíram da fila.
- **Observação (preexistente, não é da rc3):**
  - na primeira rodada, logo depois de criar a cópia do banco, 409 valores de desvios diferiram entre duas execuções;
  - nas 5 rodadas seguintes (main, opção A, rc2, rc3 duas vezes) tudo bateu;
  - a causa provável é a ordem física das linhas da consulta, que muda somas em ponto flutuante;
  - **fica para investigar** (backlog).

### D5: 100% exato
- `situacaoCapacidade`, `reguaSobrecarga` e `apresentacaoPtBR` passam, 44 testes (1 pulado).
- Teste extra temporário, fora do repositório, com as funções reais:
  - 100% exato, ou resíduo de 2⁻⁴⁹ h: **"no limite"**, sem sobrecarga;
  - **100,01%: "sobrecarga"** em 34,9 h, 44 h e 158,4 h.

### A3: `POST /api/capacidade/alocacao`
Testado com HTTP de verdade contra a rc3 local:

| Caso | Status | Cache-Control |
|---|---|---|
| Sem sessão | **403** "Não autorizado." | `private, no-store, max-age=0` |
| Token inválido | 403 | idem |
| Só Previsão / Operador / sem permissão | 403 | idem |
| Semana inválida | 400 | idem |
| Admin, Só Capacidade, Financeiro+Capacidade | 200 | idem |

- **Atenção:** o pedido era **401** sem sessão. A rota da A3 aprovada responde **403** tanto sem sessão quanto com perfil errado, como registra a D6 §12.1. **Não alterei.** Se quiserem 401, é uma mudança pequena, que precisa de decisão.
- **Campos da resposta:**
  - só os 26 da lista branca;
  - nenhuma chave de preço, custo, margem, lucro, receita, ordem ou prioridade;
  - 0 "R$".
- **Mesmo plano para todos:**
  - a resposta é **idêntica byte a byte** para admin, Só Capacidade e Financeiro+Capacidade nas semanas 02/11, 26/10 e 30/11 (rotas alternativas: indisponível para os três);
  - harness da A3 (D6): 15 semanas × cargas 1, 2, 3 e 5 = 60 casos por perfil. Os 4 perfis com Capacidade deram **0 casos diferentes do admin**, 0 chaves proibidas e 0 casos em que a ordem exibida é a da prioridade. O resultado é idêntico ao da `feat/capacidade-a3-rc` nos 60 casos, inclusive o hash do que trafega na rede.
- **Tela (Só Capacidade, semana 02/11):**
  - normal: 7 linhas, "por código do produto", 0 "R$", 0 "lucro";
  - **rota com 500** e **falha de rede** (simuladas no navegador): a mensagem é "Não foi possível calcular a alocação agora. Tente novamente em instantes.", e nenhum plano alternativo aparece;
  - a mensagem aparece duas vezes, no topo e no quadro da alocação, que é o comportamento da A3 aprovada.
- Capturas: `a3-capacidade-so-capacidade-{normal,500,rede}.png`.

## 6. Ensaio das branches de segurança (descartável)

Branch local `tmp/rc3-ensaio-seguranca` (`e119a70`), criada a partir da rc3. O worktree foi removido e a branch pode ser apagada. **Nada disso entrou na rc3.**

| Branch | SHA | Resultado |
|---|---|---|
| `sec/telas-fase10` | `2ebbac0` | Conflito em `SittechApp.tsx` (2 trechos): imports e a linha `verPainelFinanceiro`. A rc2 já tinha essas mudanças (PV1 e B2/O1), portadas à mão. **Resolução:** manter a versão da rc3. `temPermissao(…, "financeiro")` é exatamente `podeVerPainelFinanceiro`. Com isso, o merge não muda nenhum arquivo: tudo já está na rc3. |
| `sec/d3-publicacao` | `8ac9f2b` (inclui R2) | Conflito só no `exclude` do `tsconfig.json`. **Resolução:** união das listas, acrescentando `e2e-d3-apontamento`. O resto entra limpo: 39 arquivos, entre eles migration D3, R2 e V15-4 movida para `migrations/`, testes SQL e `ResumoApontamentoModal.tsx` (motivo obrigatório na exclusão). |
| `sec/next-atualizacao` | `8e9e01a` | Merge limpo e sem diferença: a rc2 já tem o Next 16.4.6. |
| `chore/testes-14-falhas` | `700e6d2` | Já está contida na rc3. |
| `chore/lint-seguro` | `ecdab58` | Já está contida na rc3. |

**Verificações no ensaio:**
- `tsc`: 0 erros;
- vitest: 208 arquivos, **2.667 testes: 2.666 passam, 0 falham, 1 pulado**.

**Na hora de levar para a rc:** os dois conflitos são mecânicos. A D3/R2 continua dependendo da sua autorização de banco.

## 7. O que NÃO foi testado

- Nada contra DEV, Preview ou PROD; tudo em cópias locais.
- Tablet ou celular **reais**: só a emulação do navegador nos 3 tamanhos da D4.
- As telas da A3, da opção A e da D5 em tablet ou celular.
- A captura visual da D5 na rc3 (coberta por testes de renderização e unitários).
- Os golden de banco (`supabase/tests/linha-de-base`) e as suítes SQL de segurança no ensaio.
- O Playwright e2e completo das telas.
- O build no ensaio de segurança.

## 8. Evidências (fora do repositório)

Pasta `C:\dev\Sittech-Fase10\rc3\`:
- **Testes e build:** `vitest-rc3.json`, `vitest-ensaio.json`, `eslint-rc2.json`, `eslint-rc3.json`, `build-rc3.log`.
- **D4:** `d4-economia-rc3-x-d4rc.txt` e as 3 capturas.
- **Desvios:** `desvios-comparacoes.txt`.
- **A3:** `a3-perfis-rc3.txt`, `a3-rota-http.json`, `a3-rota-http-hashes.txt` e as capturas `a3-*`.
- **rc2 × rc3:** capturas `comparacao-rc2-*` e `comparacao-rc3-*`, textos `tela2-rc2.json` e `tela2-rc3.json`.
- **Resumo das telas:** `telas-rc3.json`.
- **Scripts:** pasta `scripts\`, sem segredos.

Limpeza feita:
- servidores encerrados;
- `.env.local` e `.env.development.local` temporários apagados;
- `AGENTS.md` restaurado (o `next dev` reescreve esse arquivo);
- bancos `sittech_rc3_vis` e `sittech_f10_desemp_rc3` apagados.

---

## Atualização 14/12

Tudo local. **Nada foi publicado:** sem push, sem PR, sem deploy, sem mudança no DEV, em PROD ou na Vercel. Bancos modelo não alterados; cópias próprias apagadas no fim.

### 1. Os 20 incidentes que perderam "Mudança de operador": **A (manter a retirada)**

**Como o código funciona:**
- `deteccao.ts`, `evidenciasEFatoresDoContexto`: a "Mudança de operador" é detectada uma vez **por contexto** (produto + operação + máquina), comparando os operadores da janela atual com os da referência. É uma informação operacional válida.
- Esse mesmo fator é copiado para **todos** os desvios do contexto: custo por peça, diferença de custo, produtividade, qualidade, paradas e, antes, a margem.
- `deduplicacao.ts`: um incidente só recebe o "fator dominante" (o rótulo de agrupamento) quando **2 ou mais desvios** do mesmo contexto e janela trazem o mesmo fator.

**O que aconteceu nos 20:** cada um tinha só 2 desvios, "custo por peça aumentou" + "margem deteriorou", com a mesma lista de fatores (a do contexto). A margem era o "segundo voto". Era o mesmo fato contado duas vezes, não uma confirmação independente. Sem a margem, sobra 1 desvio e o rótulo de agrupamento some.

**O que NÃO se perdeu (conferido nos 20, um a um):**
- o desvio de custo continua igual (valores, evidências e severidade);
- o fator "Mudança de operador" e a evidência ("houve mudança de operador em relação à janela de referência") continuam no desvio e no incidente;
- a fila mostra o fator na coluna de fatores, e o detalhe o mostra em "Possíveis fatores";
- severidade e desvio principal: iguais.

Só sai a frase "agrupado por fator dominante confiável" do detalhe. **Nada foi implementado.** A tabela dos 20 (dia, contexto, antes e depois) está em `C:\dev\Sittech-Fase10\rc3\atualizacao-14-12\t1-20-incidentes.json`.

### 2. 5.023 × 5.203: **o número certo é 5.203**

- **Causa:** a rodada da D4 rodou a fila **sem as paradas** e **sem a lista de rotas alternativas**. A tela passa as duas.
  - As paradas somam 182 desvios e 25 incidentes.
  - As rotas tiram 1 desvio e 1 incidente.
- Além disso, a D4 contou ocorrências e a rc3 contou desvios distintos. Isso dá diferença de só 1, por um id repetido em 20/10 (preexistente).
- **Base:** as duas bases modelo usadas têm exatamente os mesmos dados (01/12/2026 08:49). Os dois métodos refeitos hoje, na mesma base, reproduzem os dois números.
- **Conferido de novo:**
  - os 249 retirados são exatamente as margens;
  - os outros 5.203 são idênticos em id e conteúdo entre a main e a opção A;
  - incidentes 2.893 → 2.849.
- A explicação completa e os hashes estão em `D4-D5-CALCULOS.md`, §Correção 14/12.
- **Backlog (preexistente):** sem ordem fixa das linhas, o mesmo código pode variar a última casa decimal de valores de custo entre execuções.

### 3. Tabela de Economia desalinhada no tablet: **corrigida na rc3**

- **Causa:**
  - cada linha da tabela é uma grade separada, com colunas "1fr" e texto sem quebra;
  - quando um título ("RECEITA ESTIMADA/PEÇA") ou um valor não cabia, a coluna crescia **só naquela linha**;
  - o desvio chegava a 155 px no tablet e no celular e a 59 px no desktop.
- **Correção** (só layout, sem mudar cálculo, conteúdo, colunas ou permissões):
  - colunas `minmax(0, fr)`, iguais em todas as linhas, também no detalhe "possível restrição";
  - título da coluna e nome do produto quebram linha (`<wbr />` depois da barra; o texto é o mesmo);
  - com as 8 colunas, a tabela tem largura mínima de 960 px e rola dentro do quadro;
  - a página não rola na horizontal.
- **Branch:** `fix/economia-tabela-tablet` (worktree `.worktrees/economia-tablet`), commit **`dffb4d8`**.
- **Na rc3:** merge `--no-ff`, nova ponta da rc3 **`7e04792`**.
- **Medição** (deslocamento máximo título × coluna, 0 erros de console, 0 requisições externas):

| Tamanho | Antes | Depois |
|---|---|---|
| Desktop 1440×900 | 59 px | 0 |
| Tablet 1024×768 (escuro) | 155 px | 0 |
| Tablet 768×1024 (escuro e claro) | 155 px | 0 |
| Celular 390×844 (escuro e claro) | 155 px | 0 |

- **Testes:**
  - branch: `tsc` 0 erros; testes de Indicadores e rotas 76/76; vitest completo 2.664 testes, com 1 falha do teste aleatório `reprodutibilidade` (Escala, sem relação; passou 21/21 ao rodar de novo);
  - rc3 `7e04792`: `tsc` 0 erros; vitest **207 arquivos, 2.664 testes: 2.663 passam, 0 falham, 1 pulado**.
- **Capturas:** `C:\dev\Sittech-Fase10\rc3\economia-fix\` (`antes-*` e `depois-*`, 6 tamanhos/temas) e as medidas em `medidas-*.json`.
- **A main (produção) tem o mesmo defeito:**
  - 103 px no tablet 1024 e 14 px no desktop (`main-producao-*.png`);
  - o componente é o mesmo, mas a main usa outra folha de estilo (a do visual antigo), então a correção não é idêntica;
  - **não alterei a main.** Ela recebe a correção quando a rc3 for publicada, ou num ajuste separado, se você quiser.

**Não feito:** build da rc3 nova (só `tsc` e vitest), tablet e celular reais (só emulação no navegador Edge local).

## Atualização 14/12 (manhã) — rc3 `99f1c88`

| Entrou | Commit do merge | Observação |
|---|---|---|
| Correção da tabela Economia (tablet) | `7e04792` | ver seção acima |
| Aviso de nova versão (`feat/aviso-nova-versao`) | `a01e0fe` | conflito só no `layout.tsx`: ficaram a faixa "ambiente de teste" e o aviso, um abaixo do outro |
| Mensagem "Acesso indisponível…" (`fix/mensagem-acesso-indisponivel` feaae1c) | `99f1c88` | sem conflito |

Testes na ponta `99f1c88`:
- `tsc`: 0 erros. `next build --webpack`: 44/44 páginas.
- vitest: 2.676 testes — 2.674 ok, 1 pulado, 1 falha.
  - **Falha:** `reprodutibilidade` (Escala, "20 sequências aleatórias…") estourou o limite de 5 s (5,25 s) com a suíte inteira rodando em paralelo. A sequência é fixa (semente 20261020), o resultado não varia; rodado sozinho, passou 5 de 5. É lentidão sob carga, não erro de lógica. Já aparecia na main (D4-D5-CALCULOS.md). Não alterei o teste.
  - **Pulado (de propósito):** `reguaSobrecarga` "grava o HTML do componente para captura" — só roda com `E2E_FIXTURE_HTML` definido; serve para gerar o HTML usado nas capturas de zoom 200%. Não é verificação; fica desligado na suíte normal.

## Investigação do timeout do teste de reprodutibilidade (14/12/2026, 10h30–10h45)

Teste: `src/lib/escala/__tests__/reprodutibilidade.test.ts` — "20 sequências aleatórias de eventos, desfeitas em ordem diferente, sempre voltam ao plano base" (semente fixa 20261020, limite padrão do vitest: 5 s). Nenhum timeout, teste ou expectativa foi alterado.

| Condição | Base | Duração do teste | Resultado |
|---|---|---|---|
| Arquivo isolado, 3 rodadas | rc3 99f1c88 | 1.481 / 1.525 / 1.451 ms | passou |
| Arquivo isolado, 3 rodadas | main (d840cab + mensagem de acesso) | 1.456 / 1.443 / 1.428 ms | passou |
| Suíte completa paralela, 3 rodadas seguidas, PC sem outra carga | rc3 | 4.498 / 4.549 / 4.620 ms | passou (2.676 testes: 2.675 ok, 1 pulado, 0 falhas) |
| Suíte completa paralela, 1 rodada | main | **5.215 ms** | **falhou por timeout** (mesma falha já vista) |
| Suíte completa em série (`--maxWorkers=1`), 1 rodada | rc3 | 1.466 ms | passou (2.676 testes, 0 falhas) |

Conclusão: **não é regressão do software.** O motor da Escala e o banco em memória do teste não mudaram entre main e rc3 (a rc3 só altera telas da Escala); isolado e em série o teste leva ~1,45 s nas duas bases. Na suíte paralela ele divide a CPU com os demais arquivos e fica ~3× mais lento (4,5–5,2 s), encostando no limite de 5 s — por isso falha às vezes, **inclusive na main em produção**. Risco residual: intermitência de infraestrutura de teste (não de cálculo). Tratamento proposto para 2027 (backlog, sem aplicar agora): rodar os testes pesados da Escala num projeto/pool próprio do vitest, sem mudar expectativas. Para a homologação definitiva de 18/12, a suíte será rodada em paralelo e, se houver timeout, repetida em série, registrando as duas.

Teste pulado: `reguaSobrecarga` "grava o HTML do componente para captura" — só roda com `E2E_FIXTURE_HTML`; gera HTML para capturas de zoom 200 %, não verifica comportamento. Aceito pelo usuário em 14/12 com finalidade registrada.
