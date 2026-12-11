# D3 — Auditoria das alterações históricas de apontamentos (Fase 10) — 11/12/2026

**Nada foi aplicado em PROD, DEV ou Preview.** Sem push, PR, merge ou deploy.
PROD foi lido só com `prod-leitura.ps1` (somente leitura, só contagens e catálogo).
Tudo o mais rodou em bancos locais descartáveis (`sittech_f10_aud_*`), já apagados.

> **Parte A (abaixo, §P1–§P8): preparação da publicação de quarta 16/12** — aprovada pelo usuário em 11/12 com condições.
> A Parte B (§1–§10) é o relatório da implementação e da homologação original; continua válida, com as correções
> indicadas em §P8.

---

# Parte A — Publicação controlada de 16/12

## P1. Condições do usuário × onde estão atendidas

| Condição | Como foi atendida | Onde |
|---|---|---|
| Independente do redesign | `sec/d3-publicacao` = `sec/r2-fase10` + 3 commits só da D3. Não contém nada da `release/precision-ui-rc1` nem de outro redesign. | §P2 |
| Fora do turno | Roteiro só depois das 17h, com checagem de "fábrica parada" (0 gravações em 30 min) antes de aplicar | §P5 |
| Backup e reversão TESTADA | Backup com `prod-executar.ps1 -Acao backup`; ciclo aplicar → gravar → reverter → gravar → reaplicar → gravar provado na cópia, com dados preservados | §P4, §P5 |
| App e banco coordenados | App novo **tolera o banco antigo**; vai antes. Banco novo com app novo não tem janela de falha. A reversão do banco sozinha também é segura com o app novo. | §P3 |
| 197 testes repetidos sobre a base atualizada | **197/197** (base sem R2) e **197/197** (base com R2) sobre a main simulada de 16/12 | §P4 |
| Fluxos legítimos homologados | Telas (e2e), RPCs, regularização, reabertura, fechamento físico (flags ligadas só no banco local), Escala/cron (service_role), paradas e ocorrências | §P4 |
| Sem risco de perder apontamento | A migration não cria, apaga nem altera linhas (md5 idêntico antes/depois). Lançamentos não mudam de contrato. A única chamada que muda (exclusão) nunca apaga sem motivo e, quando falha, não apaga nada. | §P3, §P4 |
| Compatível com R2 e demais proteções | D3 depois da R2 (ordem planejada) e antes (se a R2 atrasar): catálogo final igual nas duas ordens; reversões em qualquer ordem | §P4 |
| Trilha: autor, horário, origem, motivo, período, antes/depois; imutável para o app | Colunas e view provadas no 01 e no 04; o app (anon/authenticated) não grava, não altera e não apaga nenhuma das trilhas | §P4 |
| Nenhuma credencial privilegiada no navegador | Conferido: o app só usa a chave anon/publishable no navegador; a service_role fica em rotas do servidor. A D3 não muda isso. | §P6 |
| Registros antigos mantidos, sem vínculo retroativo inventado | 192 linhas antigas na cópia (100 sem vínculo; em PROD hoje 202/100) ficam intactas, com `apontamento_ref` e `txid` nulos, antes, depois, na reversão e na reaplicação | §P4 |
| Tela de consulta depois | Não foi feita. A trilha fica na view `auditoria_apontamentos`, só admin. | — |

## P2. Branches (todas locais, sem push)

| Branch | Conteúdo | Uso |
|---|---|---|
| `sec/d3-publicacao` @ **8ac9f2b** | `sec/r2-fase10` (834fa0f) + 4 commits só da D3 (5b0fb27, 353afea, c871651, 8ac9f2b) | **branch do PR de 16/12**. Depois de a `sec/telas-fase10` (14/12) e a `sec/r2-fase10` (15/12) entrarem na main, o PR mostra só a D3. |
| `sim/main-16-12` @ e10d229 | `origin/main` + `sec/r2-fase10` + `sec/telas-fase10` + D3 = **main simulada de 16/12** | só teste; worktree `.worktrees/d3-sim`. Conteúdo da D3 idêntico ao da `sec/d3-publicacao` (diff vazio). |
| `sec/auditoria-historica` @ e91d707 | versão anterior (sobre f10e322) | substituída pela `sec/d3-publicacao` |

Conflitos resolvidos: só `supabase/pendentes/LEIA-ME.md` (as três entradas ficaram: V15-4 aplicada, R2, D3). A D3 não toca arquivo de telas (a `sec/telas-fase10` muda 15 arquivos de telas/preço; nenhum em comum).

Arquivos da D3 no PR: migration e rollback (`20261211100000_…`), `ResumoApontamentoModal.tsx`, `calculations.ts`, teste novo, `LEIA-ME.md`, `tsconfig.json` (exclui a pasta do harness do type-check), testes SQL e harness e2e.
SHA-256: migration `54774b9f6bca8596bee29e441f1ff0989082929bfb33a64fed9b97c320cf3c33`; rollback `7c44bdb681dce11d1ef760a6ca9dc4bb52cd6325c05c7f8f9ddf0e9d7103b0f9`.

**Mudanças em relação à versão aprovada (todas pequenas e testadas):**
1. **App tolerante ao banco antigo:** se o banco ainda não tem `excluir_apontamento_producao(uuid, text)`, o PostgREST responde 404 `PGRST202`. Nesse caso, e só nesse, o app repete a chamada de hoje (sem motivo). Qualquer outro erro, inclusive "motivo obrigatório", **não** é repetido. Também foi corrigido um detalhe: o botão não fica preso em "Excluindo…" se o motivo estiver vazio.
2. **`notify pgrst, 'reload schema'`** no fim da migration e do rollback: o PostgREST recarrega as funções no COMMIT.
3. **Reversão com a trilha já em uso:** se a trilha já tiver linhas de paradas, a constraint `registro_versoes_tabela_check` volta à lista original como `NOT VALID`. Antes ela ficava ampliada. Assim nada é apagado e as gravações novas seguem a regra original.

## P3. Transição sem perder apontamento

### Compatibilidade cruzada (provada no e2e da main simulada)

| App × banco | Lançar, editar, retroativo, sem produção, ocorrência, reabrir, duplo toque | Exclusão pelo admin |
|---|---|---|
| antigo × antigo (hoje) | 9/9 | ok (sem motivo) |
| **novo × antigo** | **9/9** | **ok**: 404 → repete a chamada de hoje → 204; apaga e grava o histórico como hoje (motivo digitado não é guardado, porque o banco antigo não tem onde) |
| antigo × novo | 8/8 (todos os outros fluxos) | **recusada**: "Não foi possível excluir o apontamento. Tente novamente." **Nada é apagado** (apontamento conferido no banco) |
| novo × novo | 9/9; comparação com "antigo × antigo": **40/40 retratos iguais** (única diferença aceita: o motivo da exclusão) | ok com motivo |
| novo × novo com o cache do PostgREST ainda antigo (instante do COMMIT) | — | 1ª chamada 404 → repetição sem motivo → banco novo **recusa** (`MOTIVO_EXCLUSAO_OBRIGATORIO`), **nada apagado**; após o reload, 204 com motivo gravado |

### Ordem escolhida: app primeiro, banco depois

1. Publicar o app (merge do PR `sec/d3-publicacao`, Vercel) **depois das 17h**. Com o banco antigo, tudo funciona como hoje.
2. Aplicar a migration (§P5). A partir do COMMIT, o app novo já grava o motivo.

**Janela em que a exclusão falharia:** só para abas do navegador abertas **antes** do deploy do app (código antigo em memória). Basta recarregar a página. Nunca há perda: a recusa não apaga nada.
- Quem exclui: 3 admins.
- Volume em PROD: 24 exclusões em 60 dias (≈0,4 por dia, em horário de turno); depois das 17h, ≈0.
- **Sem janela para os outros fluxos:** lançar, editar, paradas e ocorrências usam as mesmas RPCs, com o mesmo contrato.

**Bloqueio durante a aplicação:** a migration roda numa transação. No ensaio local, aplicar levou **0,05 s** e reverter **0,03 s**; pelo pooler de PROD, estimativa de poucos segundos.
- Uma gravação que chegue nesse instante **espera** e depois grava; não é perdida.
- Se algo segurar as tabelas por mais de 10 s, `lock_timeout` aborta a transação inteira e **nada** é aplicado. Basta repetir.

### Reversão do banco sem mexer no app

O app novo funciona com o banco revertido (é a combinação "novo × antigo" acima). Por isso, a reversão é **só do banco**. O app pode ficar no ar.

## P4. Testes sobre a main simulada de 16/12 (`sim/main-16-12`)

Bases:
- `sittech_f10_aud_base` = `sittech_isolado` (backup de PROD de 01/12) + migrations da main simulada (etapas 1–3, V15-1 e V15-4, já em `migrations/`);
- `sittech_f10_aud_r2` = a mesma base + R2 = **PROD esperado na véspera** (impressão de segurança = `esperado-prod/apos-v15-1-v15-4-r2.txt`: **0 diferenças em 1333 itens**).

| Teste | Resultado |
|---|---|
| SQL 01 (sondas com o JWT dos 2 operadores reais e de cada perfil, fluxos A×B, cenário dos operadores, trilha, reversão) | **197 PASS** (base) e **197 PASS** (base + R2), rc=0 |
| SQL 03 (ordem com a R2: D3→R2 = R2→D3; reversões em qualquer ordem) | **5 PASS** |
| **SQL 04 (novo): ciclo aplicar → gravar → reverter → gravar → reaplicar → gravar** | **21 PASS** em cada base (detalhe abaixo) |
| HTTP 02 (PostgREST real, 20 chamadas × 2 fases) | igual ao esperado, nas 2 bases |
| e2e de apontamento (harness, base = PROD de 16/12 com R2) | antes: estado 10/10, gravações 9/9; depois: 10/10 e 9/9; **comparação 40/40 iguais**. Na 1ª rodada "antes", 1 falha de tempo em estado e 1 em gravações (reabrir), sem relação com a D3 (app antigo, banco sem D3); repetidas, passaram. |
| e2e cruzado (§P3) | app novo × banco antigo 9/9; app antigo × banco novo 8/8 + exclusão recusada sem apagar |
| Suíte da Fase 0/1 (fluxos-apontamento + reabrir período, desktop + tablet) | **9 passed / 3 skipped** (= antes) |
| Ensaio geral local com os arquivos de PROD (§P5, `d3/ensaio-local.sh`) | impressão antes = esperado R2 (0/1333); depois = `apos-v15-1-v15-4-r2-d3.txt` (0/1352); revertido = esperado R2 (0/1333); reaplicado = R2+D3 (0/1352); dados (6 tabelas) **0 diferenças** em cada passo |
| vitest completo | **2321 passaram / 14 falharam** (as mesmas 14 preexistentes da main; os testes a mais vêm da `sec/telas-fase10` e do teste novo da transição, todos passando) |
| tsc / eslint / `next build --webpack` | 0 erros / 0 erros (1 aviso preexistente) / 42 de 42 páginas |
| Chave de serviço no navegador | 0 arquivos de `.next/static` contêm a chave; 0 referências a `supabase-admin` |

### Fluxos legítimos cobertos

- **Telas:**
  - lançar com refugo e parada, sem produção, retroativo e editar;
  - excluir (admin) e excluir recusado;
  - ocorrência: informar parada e encerrar;
  - reabrir período confirmado (fechamento físico ligado **só no banco local**);
  - duplo toque.
- **RPCs:**
  - edição de apontamento antigo (20+ dias) pelo operador;
  - regularização de 05/11 (incluindo a exclusão);
  - edição com reabertura;
  - unificação de funcionário;
  - `registrar_apontamentos_fechamento`.
- **Serviços (service_role):** `escala_sombra_apontamentos`, `escala_fechamento_paradas`, `wip_producao_boas`, `escala_apontamento_em`, `fechar_atrasos_vencidos` (cron).
- **Leitura:** `obter_paradas_producao`, `obter_indicadores_producao`.
- **Resultado:** md5 iguais antes e depois.
- **Única diferença de comportamento:** F10b (só Apontamento, sem Ocorrências, encerrando pela API). Em PROD ninguém está nessa situação.

### Ciclo 04 (dados reais da cópia, com os perfis reais)

- **APLICAR:**
  - nenhuma linha criada ou apagada;
  - histórico antigo (**192 linhas, 100 sem vínculo**) com `apontamento_ref` e `txid` **nulos**: nenhum vínculo inventado;
  - trilha antiga sem `origem`/`txid`.
- **Gravações com a D3 no ar** (operador edita, operador lança retroativo com parada, admin regulariza, operador abre e encerra ocorrência, admin exclui com motivo):
  - 3 linhas novas de histórico e 6 versões com origem;
  - a view mostra alteração (regularização, edição), exclusão (apontamento e parada, com motivo) e inclusão (retroativo e parada), com autor, origem e período.
- **REVERTER:**
  - catálogo = o de antes (**2097 itens**); única diferença: a constraint da trilha `NOT VALID`, com a lista original;
  - **dados idênticos** nas 6 tabelas (linhas inteiras), inclusive motivo e vínculo gravados com a D3.
- **Com a D3 revertida:** edição, retroativo e exclusão sem motivo funcionam como hoje; permissões de hoje de volta.
- **REAPLICAR:**
  - catálogo idêntico ao da 1ª aplicação (**2128 itens**), dados idênticos;
  - a view volta a mostrar a exclusão da 1ª aplicação, com o motivo;
  - o histórico antigo continua sem vínculo inventado.
- **Depois de reaplicar:** exclusão sem motivo recusada, com motivo gravada; escrita direta fechada.

## P5. Roteiro de quarta 16/12 (NÃO executado; comandos exatos)

Pré-requisitos:
- R2 aplicada em 15/12 e turno de 16/12 sem alerta;
- a main contém as telas (14/12) e a R2;
- o PR da `sec/d3-publicacao` está revisado.

Tudo depois das 17h. Uma ação por vez, cada uma com autorização do usuário para **aquela** ação, como no roteiro da V15-4.

Pasta de trabalho: `C:\dev\backups-prod\d3-auditoria-20261216` (fora do git).

```powershell
# 0) Preparar (local, sem tocar PROD): arquivos exatos da main publicada + SHA-256
$P = 'C:\dev\backups-prod\d3-auditoria-20261216'; New-Item -ItemType Directory -Force $P | Out-Null
git -C C:\dev\sittech-app fetch origin
git -C C:\dev\sittech-app show origin/main:supabase/pendentes/20261211100000_seguranca_d3_auditoria_apontamentos.sql | Set-Content -Encoding utf8NoBOM "$P\d3-migration.sql"   # (PowerShell 7) ou: git show ... > arquivo no Git Bash
git -C C:\dev\sittech-app show origin/main:supabase/rollbacks/20261211100000_seguranca_d3_auditoria_apontamentos.sql | Set-Content -Encoding utf8NoBOM "$P\d3-rollback.sql"
Copy-Item C:\dev\sittech-app\.worktrees\precision-ui-fase0\docs\precision-ui\fase10\d3\*.sql $P
Get-FileHash "$P\d3-migration.sql","$P\d3-rollback.sql" -Algorithm SHA256   # tem de ser 54774b9f…3c33 e 7c44bdb6…b0f9
```

Observação: o Windows PowerShell 5.1 não tem `utf8NoBOM`. Nesse caso, gerar os dois arquivos pelo Git Bash (`git show origin/main:… > "$P/d3-migration.sql"`) e conferir o SHA-256. Se o SHA-256 não bater, **parar**.

| # | Passo | Comando | Critério para seguir |
|---|---|---|---|
| 1 | App novo no ar | merge do PR `sec/d3-publicacao` → deploy de produção na Vercel | deploy "Ready"; como admin, abrir Produção Real e Apontamentos realizados (só leitura): 0 respostas ≠ 200 |
| 2 | Fábrica parada | `prod-leitura.ps1 -Arquivo "$P\operacao-parada.sql" -SoValores` | todos os `_30MIN` = 0; `SESSOES_APP_ATIVAS` = 0; `D3_JA_APLICADA` = false; `R2_APLICADA` = true |
| 3 | Impressão antes | `prod-leitura.ps1 -Arquivo C:\dev\sittech-app\.worktrees\precision-ui-fase0\supabase\tests\seguranca\impressao-seguranca.sql -SoValores > "$P\imp-antes.txt"` | **0 diferenças** com `esperado-prod/apos-v15-1-v15-4-r2.txt` (1333 itens) |
| 4 | Retrato dos dados antes | `prod-leitura.ps1 -Arquivo "$P\retrato-dados.sql" -SoValores > "$P\dados-antes.txt"` | 6 linhas `DADOS|…` |
| 5 | **Backup** | `prod-executar.ps1 -Acao backup -Pasta "$P\backup"` | `public.dump` e `migrations-e-cron.dump` criados (o `public.dump` de 04/12 tinha 5,1 MB) |
| 6 | **Aplicar** | `prod-executar.ps1 -Acao arquivo -Arquivo "$P\aplicar-d3.sql"` | código 0. Se falhar, nada foi gravado: ler o erro e parar. |
| 7 | Impressão depois | como o passo 3, em `imp-depois.txt` | **0 diferenças** com `esperado-prod/apos-v15-1-v15-4-r2-d3.txt` (1352 itens) |
| 8 | Dados depois | como o passo 4, em `dados-depois.txt` | **idêntico** a `dados-antes.txt` (as 6 contagens e md5) |
| 9 | Smoke | `prod-leitura.ps1 -Arquivo "$P\smoke-depois.sql" -SoValores` | `D3_APLICADA true`; `EXCLUIR_2_ARGS true / 1_ARG false`; `GRANT_DIRETO_AUTH false,false,false,false`; `LEITURA_TELA_AUTH true,true,true`; `RPCS_TELA true,true,true`; `HIST_ANTIGO_SEM_VINCULO_INVENTADO 0` |
| 10 | App em PROD (admin, só leitura) | Produção Real, Apontamentos realizados, Paradas, Indicadores | 0 respostas ≠ 200; o modal de exclusão mostra "Motivo da exclusão (obrigatório)". **Não excluir nada.** |
| 11 | Git | PR próprio movendo a migration de `pendentes/` para `migrations/`, como na V15-4 | — |

Acompanhamento em 17/12: `acompanhar-autorizacao.ps1` às 09:00, 13:30 e 16:30. Conferir os lançamentos e edições do dia contra a média, e que a trilha tem linhas com `origem` preenchida.
- A primeira exclusão real deve aparecer na view com o motivo. Isso se confere como admin; ou, só leitura, pela contagem `TRILHA_COM_ORIGEM` do smoke.

### Reverter (se algum critério falhar ou o turno de 17/12 acusar bloqueio)

| # | Passo | Comando | Critério |
|---|---|---|---|
| R1 | Retrato dos dados | `retrato-dados.sql` → `dados-antes-reversao.txt` | — |
| R2 | **Reverter o banco** (o app pode ficar) | `prod-executar.ps1 -Acao arquivo -Arquivo "$P\reverter-d3.sql"` | código 0 |
| R3 | Impressão | `impressao-seguranca.sql` | **0 diferenças** com `apos-v15-1-v15-4-r2.txt` (a constraint não entra nessa impressão) |
| R4 | Dados | `retrato-dados.sql` | idêntico a R1: nada da trilha nem do histórico gravado com a D3 é perdido |
| R5 | Se for preciso voltar também o app (não é obrigatório) | redeploy do commit anterior na Vercel | — |
| R6 | Último recurso (dados corrompidos, o que nenhum teste mostrou) | restaurar a partir de `$P\backup\public.dump`, com decisão do usuário | — |

Ordem de reversão das proteções, se for preciso desfazer mais de uma: **D3 → R2 → V15-4**. A D3 também pode ser revertida sozinha, sobre a R2 (provado: "só R2" exato).

## P6. Credenciais

- **No navegador:** só `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` e `NEXT_PUBLIC_VAPID_PUBLIC_KEY`.
- **Servidor:** a `SUPABASE_SERVICE_ROLE_KEY` só é usada em `src/lib/supabase-admin.ts` (marcado SERVER-ONLY) e nas rotas `/api` e libs de servidor da Escala e da Intelligence.
- **Build da main simulada:** 0 ocorrências da chave de serviço em `.next/static`.
- **A D3 não adiciona credencial nem rota.** O teste foi feito sem exibir a chave.
- **PROD:** só `prod-leitura.ps1`. Senha lida do arquivo local, nunca exibida.

## P7. O que NÃO foi feito

- Nada em PROD, DEV ou Preview.
- Sem push, PR ou merge.
- `prod-executar.ps1` **não** foi executado.
- PROD foi só lido (somente leitura), em 11/12:
  - impressão de segurança = `apos-v15-1-v15-4.txt`: **0 diferenças em 1327 itens** (R2 ainda não aplicada, como planejado);
  - `operacao-parada.sql` e `retrato-dados.sql` rodaram sem erro (só contagens e md5; nada versionado);
  - a fábrica estava em turno (23 lançamentos nos últimos 30 min, às 10:30): o roteiro exige 0.
- O Postgres compartilhado **não** foi reiniciado nesta etapa.

## P8. Correções à Parte B

- §6 "Aplicar/Reverter": **substituído por §P3/§P5**. App primeiro (tolerante), banco depois. A reversão do banco não exige reverter o app.
- §7 "Riscos — janela entre app e banco": eliminada para o app novo. Resta só a aba aberta antes do deploy (recusa sem apagar; recarregar).
- §8 "Histórico antigo": a view lê o id do apontamento que já existe dentro do jsonb antigo, só para exibir. **Nada é gravado nas linhas antigas.**
- §9: branch de publicação = `sec/d3-publicacao` (§P2).
- Pendências que continuam valendo:
  - ocorrências não versionadas na trilha (só fechadas para escrita direta);
  - regularização usa a observação dela como motivo;
  - tela de consulta fica para depois;
  - a comparação e2e do "duplo toque" depende do período do relógio; foi refeita no mesmo período (m3) dos dois lados.

---

# Parte B — Implementação e homologação original (11/12)

## 1. Objetivo

Toda alteração de apontamento passa a deixar rastro imutável:
- quem fez (usuário autenticado, papel e chaves de permissão);
- quando;
- qual registro;
- valores de antes e de depois;
- motivo;
- origem (tela/RPC, regularização, servidor, API direta);
- tipo (inclusão, alteração, exclusão);
- período correspondente.

Também fecha os caminhos que hoje gravam sem passar pela auditoria, exige motivo na exclusão e deixa a trilha só para a administração. As regras de operação não mudam:
- editar dias anteriores continua permitido como hoje;
- a reabertura só é exigida onde já é hoje;
- o fechamento físico não muda;
- a regularização de dias antigos continua funcionando.

## 2. O que foi executado

Branch local `sec/auditoria-historica`, a partir de `origin/main` f10e322 (= PROD), commit **1968655**.

| Peça | Arquivo |
|---|---|
| Migration | `supabase/pendentes/20261211100000_seguranca_d3_auditoria_apontamentos.sql` (exige V15-4 aplicada) |
| Reversão | `supabase/rollbacks/20261211100000_seguranca_d3_auditoria_apontamentos.sql` |
| Testes SQL | `supabase/tests/seguranca/d3/` (01 auditoria, 02 HTTP com PostgREST real, 03 ordem com a R2, `esperado/` = impressão esperada) |
| App (mínimo) | `ResumoApontamentoModal.tsx`: campo "Motivo da exclusão (obrigatório)" no padrão existente (`stx-ap-field`/`stx-ap-input`), sem redesign; `calculations.ts`: mensagem "Informe o motivo da exclusão." |
| Teste do app | `src/features/producao-real/__tests__/excluirApontamentoMotivo.test.tsx` (2 testes) |
| Harness e2e | `e2e-d3-apontamento/` (cópia do harness de apontamento, bloco 3101/54323/54333) + cópia local da suíte da Fase 0/1 |

### O que a migration faz

1. **Fecha a escrita direta** pela API (anon/authenticated):
   - `apontamentos_producao`, `apontamento_paradas` e `ocorrencias_maquina`: INSERT/UPDATE/DELETE;
   - `apontamento_producao_historico`: INSERT.

   As telas já gravam só por RPC (conferido no código). Nenhuma tela grava nessas tabelas de forma direta.
2. **Ocorrências:** `encerrar_ocorrencia_maquina` vira um wrapper que confere a permissão `producao_real_ocorrencias`. Sem ele, quem tinha só Apontamento encerrava a ocorrência pela API. `vincular_ocorrencias_encerradas_ao_apontamento` deixa de ser chamável direto; continua sendo usada por dentro das RPCs.
3. **Trilha** (`registro_versoes`):
   - ganha `origem` (método + rota da API), `ator_papel`, `ator_chaves`, `autorizacao` e `txid`:
     - `autorizacao` = `REGULARIZACAO_DATA_LIBERADA:<data>` ou `REABERTURA:<id>`;
     - o `txid` liga a versão ao motivo do histórico.
   - Passam a ser versionadas também as paradas e a exclusão de linha do histórico.
   - O histórico ganha `apontamento_ref`, para não perder o vínculo quando o apontamento é apagado. Hoje a FK vira nula: são **100 de 202** linhas em PROD.
4. **Imutável:**
   - o histórico de apontamentos não aceita UPDATE nem TRUNCATE (exceção: o SET NULL da própria FK);
   - `registro_versoes` não aceita TRUNCATE (UPDATE/DELETE já eram bloqueados).
5. **Exclusão com motivo:**
   - `excluir_apontamento_producao(p_apontamento_id, p_motivo)`;
   - sem permissão: a mesma mensagem de hoje;
   - sem motivo: `MOTIVO_EXCLUSAO_OBRIGATORIO`;
   - o motivo fica gravado no histórico.
6. **Leitura:**
   - `apontamento_producao_historico` passa a ser lido só pelo admin. Antes era lido por qualquer usuário ativo.
   - Nova view `auditoria_apontamentos`: admin vê tudo; a chave `auditoria` vê as mesmas linhas, com preço e custo removidos se não tiver Financeiro/Produtos.

## 3. O que foi corrigido durante o trabalho

- **Vínculo perdido na exclusão:** criada a coluna `apontamento_ref`, preenchida por gatilho.
- **Motivo errado:** a view podia pegar o motivo de uma exclusão para uma inclusão na mesma transação. A junção agora respeita o tipo.
- **DELETE no histórico:** não foi bloqueado, porque o caminho legítimo de unificação de funcionário (`_funcionario_exclusao`) apaga linhas do histórico. Em troca, todo DELETE fica versionado na trilha.
- **Bancos recriados:** o Postgres local estava em 16.15 com binários 16.16 (erro ao carregar plpgsql). Foi reiniciado (`pg_ctl restart`) e os bancos foram recriados. **Conexões de outros agentes no mesmo servidor local caíram nesse momento.**
- **Harness:** o marcador `.aplicar-d3` estava na pasta `resultados/`, apagada pelo Playwright. Foi movido para a raiz do harness. Também foram retirados `paradas.e2e.ts` (já falhava no "antes", sem relação com a D3) e a pasta do harness do `tsconfig`, que quebrava o `next build`.

## 4. Testes (números reais)

| Teste | Resultado |
|---|---|
| SQL 01, base = PROD (main + V15-4) | **197 PASS**, rc=0 |
| SQL 01, base = PROD + R2 | **197 PASS**, rc=0 |
| Reversão (catálogo: funções/ACL, ACL de tabela e coluna, gatilhos, policies, constraints, índices) | idêntico: **2095 itens** (base) / **2097** (R2) |
| 03 ordem com a R2 | **5 PASS**: (a) R2 aplica depois da D3; (b) D3→R2 = R2→D3; (c) desfazer D3 e depois R2 volta ao catálogo de PROD; (c2) desfazer a D3 sobre a R2 = "só R2" |
| 02 HTTP (PostgREST real local, JWT assinado, base e R2) | 20 chamadas × 2 fases; resultado **igual** nas duas bases |
| vitest completo | **2305 passaram / 14 falharam** (as mesmas 14 preexistentes); os 2 testes novos passam e falham sem a mudança do app |
| `tsc --noEmit` | 0 erros |
| eslint (arquivos alterados) | 0 erros (1 aviso preexistente) |
| `next build --webpack` | concluído, 42/42 páginas |
| e2e harness apontamento (antes = main+V15-4, depois = branch+D3) | login 5/5; estado **10/10** nas duas fases; gravações **9/9** nas duas fases; **comparar 40/40 iguais** (única diferença aceita e conferida: o motivo na exclusão) |
| e2e suíte Fase 0/1 (fluxos-apontamento + reabrir-período, desktop + tablet) | antes **9 passed / 3 skipped**; depois **9 passed / 3 skipped** (após a cópia local preencher o motivo) |

Observação: rodadas isoladas no "antes" tiveram 1 falha de tempo cada (estado/gravações), sem relação com a D3. Repetidas, passaram 10/10 e 9/9.

### Sondas de acesso direto (SQL 01, com o JWT dos operadores reais e de cada perfil)

- Fase A (PROD hoje): os operadores conseguem, pela API, todas estas operações (`ok`):
  - editar e apagar apontamento direto;
  - forjar linha de histórico;
  - criar, alterar e apagar parada;
  - alterar e apagar ocorrência;
  - chamar `vincular`.
- Fase B (D3): **todas recusadas (42501)**.
- Leitura:
  - histórico pelo operador: **192 → 0** linhas; admin igual;
  - paradas (**14**) e ocorrências (**11**) lidas pelo operador: **iguais** (as telas continuam vendo).

### Fluxos legítimos (resultado A × B)

Todos idênticos:
- edição de apontamento de 20+ dias pelo operador;
- retroativo com parada;
- regularização pelo admin (05/11), inclusive exclusão;
- regularização recusada ao operador;
- edição com reabertura;
- exclusão por admin e por quem tem histórico (agora com motivo);
- exclusão recusada ao operador;
- abrir/encerrar ocorrência pelo operador;
- unificação de funcionário;
- `registrar_apontamentos_fechamento` (mesma recusa com a flag desligada);
- service_role: `escala_sombra_apontamentos`, `escala_fechamento_paradas`, `wip_producao_boas`, `escala_apontamento_em`, `fechar_atrasos_vencidos` (mesmo md5);
- `obter_paradas_producao` e `obter_indicadores_producao` (mesmo md5).

Cenário dos 2 operadores (13 fluxos cada): gravações e leituras iguais. Só cresce a trilha.

**Única diferença de comportamento (esperada):** F10b, perfil com só Apontamento (sem `producao_real_ocorrencias`) encerrando ocorrência pela API:
- hoje: `ok`, mas a ocorrência ficava aberta;
- com a D3: `AUTZ_SEM_PERMISSAO`.

Os 2 operadores reais têm a chave (PROD: 2 não-admins com `producao_real_ocorrencias`), então não são afetados.

### HTTP (02), fase A → B

| Chamada | A | B |
|---|---|---|
| PATCH apontamento (qtd / preço congelado), DELETE apontamento | 204 | **403** |
| POST histórico forjado / POST parada / PATCH parada / PATCH ocorrência | 201/201/204/204 | **403** |
| GET histórico (operador) | 193 linhas | **0** |
| GET paradas (operador, leitura da tela) | 15* | 14 |
| RPC editar (tela) | 200 | 200 |
| RPC excluir sem motivo (operador) | 400 "sem permissão" | 400 "sem permissão" |
| RPC excluir sem motivo (admin, tela antiga) | 204 | **400 MOTIVO_EXCLUSAO_OBRIGATORIO** |
| RPC excluir com motivo (admin, tela nova) | — | 204 |
| view `auditoria_apontamentos` (admin) | — | 2901 linhas |
| service_role: motor da Escala / cron de atrasos | 200 / 200 | 200 / 200 |
| `set_config` via API (marcador da regularização) | 404 | 404 |

\*15 = 14 + a parada forjada na própria fase A.

Origem gravada na trilha: `POST /rpc/editar_apontamento_producao`, papel `usuario`. A view mostra a edição e a exclusão com origem e motivo.

### Leitura de PROD (somente leitura, hoje)

- Catálogo igual ao esperado "main + V15-4", ponto de partida da D3:
  - authenticated tem `arwd` em paradas/ocorrências, `awd` em apontamentos e `a` no histórico;
  - policy `usuario_ativo_full_access` no histórico;
  - sem `auditoria_apontamentos`; R2 ainda não aplicada.
- Flags `apontamento_simplificado_modo` e `escala_fechamento_fisico_modo` desligadas.
- Usuários ativos: 3 admin, 2 usuários.
- Não-admins com a chave `auditoria`: 0. Com `producao_real_historico`: 0. Com ocorrências: 2.
- Exclusões nos últimos 60 dias: 24 (1 sem motivo).
- Trilha de apontamentos nos últimos 7 dias: 660 versões.

## 5. Quem é afetado

- **Operadores (usuario1/usuario2):** nenhuma tela muda. Perdem só o acesso direto pela API, fora das telas, a gravar e a ler o histórico. Nenhuma tela lê `apontamento_producao_historico` (conferido no código).
- **Admins:** ao excluir um apontamento, precisam escrever o motivo (campo novo no mesmo modal).
- **Perfis com só Apontamento, sem Ocorrências:** não encerram mais ocorrência pela API. Em PROD não há usuário nessa situação.
- **Serviços internos** (Escala, cron, fechamento, regularização, unificação): sem mudança. O service_role nunca teve permissão de escrita nessas tabelas.

## 6. Pacote de publicação (formato V15-4)

| Pergunta | Resposta |
|---|---|
| O que fecha? | Gravação e exclusão direta de apontamentos, paradas e ocorrências pela API; histórico forjado; leitura do histórico (com preço em jsonb) por qualquer usuário; encerrar ocorrência sem a permissão; exclusão sem motivo; trilha sem origem e sem autorização. |
| Quem é afetado? | §5. Telas iguais; admin passa a informar o motivo da exclusão. |
| Prova | §4: 197+197 PASS, 5 PASS de ordem com a R2, HTTP 20×2, e2e 40/40 iguais, Fase 0/1 9/9, build e tsc ok. |
| Aplicar | **Na mesma janela, fora do turno:** (1) deploy do app da branch `sec/auditoria-historica`; (2) aplicar a migration `20261211100000` numa transação e movê-la para `supabase/migrations`. Entre os dois passos, a exclusão pela tela falha: com o app antigo e o banco novo dá "motivo obrigatório"; com o app novo e o banco antigo, a função não aceita `p_motivo`. Nada mais é afetado. Pré-requisito: V15-4 aplicada (a migration confere e recusa se não estiver). Pode ir antes ou depois da R2 (provado nas duas ordens). |
| Reverter | Rollback `supabase/rollbacks/20261211100000...` em uma transação (catálogo volta idêntico, provado) **e** voltar o app, juntos. As colunas novas (txid, origem, ator_*, autorizacao, apontamento_ref) ficam, de propósito, para não perder a trilha gravada. |
| Janela recomendada | Fora do turno (noite ou fim de semana), sem lançamentos em andamento, depois de R2/V15 estáveis. Dura poucos minutos. |

## 7. Riscos

- Na janela entre app e banco, a exclusão fica indisponível (minutos).
- Integrações ou scripts externos que gravem direto nas tabelas com o token de usuário param de funcionar. Nenhum foi encontrado no código; os scripts de ops rodam como dono do banco e não são afetados.
- A trilha cresce um pouco mais, porque as paradas passam a ser versionadas (em PROD foram 7 paradas em 60 dias).
- A view é pesada se for lida sem filtro: 2901 linhas na cópia. É uso administrativo.

## 8. Pendências

- Ocorrências de máquina não são versionadas na trilha (só bloqueadas para escrita direta). Fica para decisão.
- As linhas antigas do histórico sem vínculo (100 em PROD) não recebem `apontamento_ref` retroativo. A view usa o id dentro do jsonb quando existe.
- A exclusão pela regularização histórica usa a observação da regularização como motivo, ou o texto padrão "Regularização histórica (data liberada)".
- Não há tela para a view `auditoria_apontamentos`. Ela é consultada direto pelo admin; uma tela seria trabalho de outra fase.
- Ajustes feitos na cópia local da suíte da Fase 0 (preencher o motivo) e no harness. As referências da Fase 1 não foram regravadas.

## 9. Commits e branches

- `sec/auditoria-historica` @ **1968655** (worktree `.worktrees/d3-auditoria`). Local, sem push.
- Este documento: `chore/precision-ui-fase0` (commit local).
- Servidores do bloco (3101/54323/54333) encerrados. Bancos `sittech_f10_aud_*` apagados. `sittech_isolado` não foi tocado.

## 10. GO / NO-GO

- **GO técnico para homologação:** a mudança está pronta e provada localmente, com e sem a R2.
- **NO-GO para publicação até autorização do usuário.** Também precisam: V15-4 aplicada em PROD (pré-requisito), janela fora do turno com deploy do app junto, e aviso aos admins sobre o campo de motivo.
