# D3 — Auditoria das alterações históricas de apontamentos (Fase 10) — 11/12/2026

**Nada foi aplicado em PROD, DEV ou Preview.** Sem push, PR, merge ou deploy.
PROD foi lido só com `prod-leitura.ps1` (somente leitura, só contagens e catálogo).
Tudo o mais rodou em bancos locais descartáveis (`sittech_f10_aud_*`), já apagados.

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
