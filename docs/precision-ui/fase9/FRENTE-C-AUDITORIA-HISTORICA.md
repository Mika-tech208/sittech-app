# Fase 9, Frente C: segurança e auditoria das alterações históricas de apontamento (04/12/2026)

**É diagnóstico e projeto.** Nada foi aplicado em PROD, DEV ou Supabase remoto. Não houve push, PR nem mudança de flag.
- PROD foi lido só com `prod-leitura.ps1`, devolvendo contagens, nomes de coluna e papéis. Não saíram nomes, quantidades nem preços.
- A proposta foi prototipada e testada só no Postgres local, na branch local `analise/fase9-auditoria-historica` (commit `817f6e5`, base `origin/main` f10e322).

## 1. Objetivo

Responder com provas quem pode criar, regularizar, editar e excluir apontamentos antigos, e quem pode reabrir período. Medir em PROD o que já aconteceu. Projetar uma auditoria que:
- não possa ser manipulada pelo operador;
- não bloqueie as regularizações;
- não mude a operação do modo manual.

## 2. Resumo em linguagem simples

- **Hoje, qualquer operador consegue alterar um apontamento antigo**, de qualquer data, pelas telas, porque no modo manual a trava de período fechado está desligada.
- **Pela API direta, o operador também consegue alterar a quantidade, mudar o dia, trocar o autor e até mudar o preço congelado.** Também consegue criar um apontamento sem as validações das telas, por exemplo com 99.999 peças e o autor de outra pessoa.
- **Essa alteração direta não fica sem rastro.** Existe desde 26/10 um registro automático e imutável de toda gravação, a tabela `registro_versoes`, que guarda quem gravou, quando, e a linha antes e depois. Esse registro não tem motivo nem origem, e só o admin consegue lê-lo, pelo banco.
  - Isso corrige a Fase 8: lá constava que a alteração direta ficava "sem histórico". O correto é que ela fica sem o histórico **com motivo**, mas aparece no registro automático.
- **Em PROD não encontramos nenhum caso de uso indevido** nos últimos 60 dias:
  - 0 alterações diretas pela API;
  - 0 autores forjados;
  - 0 históricos forjados;
  - 0 edições ou exclusões de dia passado por operador.
- **Proposta prototipada:**
  - fechar a gravação direta pela API (as telas não a usam);
  - completar o registro automático com motivo, origem, papel e chaves do autor e autorização;
  - criar uma consulta pronta para o admin.
- **Testada como os 2 operadores reais:** 117 verificações sem falha, mesmas gravações e leituras nas telas, e a regularização continua funcionando. A reversão foi provada.

## 3. Quem pode o quê (provas: catálogo do banco, código e testes locais)

Estado de PROD em 04/12, conferido por leitura (C8/C9 abaixo):
- todas as 4 flags do modo manual estão `desligado`, incluindo `escala_fechamento_fisico_modo`;
- **3 admin + 2 usuários** ativos;
- os 2 operadores têm `producao_real_apontamento` e `producao_real_apontamentos_realizados`, e 1 deles tem `escala_fechamento`;
- **0** contas não-admin têm `producao_real_historico`, `escala_fechamento_excecao` ou `auditoria`.

| Ação | Por onde | Quem pode hoje | Limite de data | Rastro |
|---|---|---|---|---|
| Lançar no período atual | RPC `registrar_apontamento_producao` | `producao_real_apontamento` (os 2 operadores) | período do relógio | registro automático (I) |
| **Lançar dia passado (retroativo)** | RPC `registrar_apontamento_producao_retroativo` / `registrar_sem_producao_retroativo` | `producao_real_apontamento` | **nenhum**. Só recusa data futura, período de hoje não terminado e data anterior ao cutover para produto canônico | registro automático (I), **sem motivo** |
| **Editar (qualquer data)** | RPC `editar_apontamento_producao` / `..._sem_producao` / `converter_...` | apontamento, realizados ou histórico (os 2 operadores) | **nenhum** no modo manual | histórico com **motivo obrigatório** + registro automático |
| Excluir | RPC `excluir_apontamento_producao` | admin ou `producao_real_historico` (0 operadores hoje) | nenhum | histórico (**sem campo de motivo** na RPC) + registro automático |
| Regularizar | RPCs `regularizar_*` | admin ou `escala_fechamento_excecao` | só datas liberadas em `regularizacao_historica_datas` (05/11 e 06/11) | trilha própria imutável + histórico + registro automático |
| Reabrir período | API `/api/escala/fechamento/reabrir` (service_role) | admin ou `escala_fechamento` | **indisponível no modo manual**: a função recusa com `REABERTURA_INDISPONIVEL` quando o fechamento físico está desligado | `escala_fechamento_reaberturas` (imutável) |
| **UPDATE direto pela API** | PATCH `/apontamentos_producao` | quem tem apontamento ou realizados (os 2 operadores); admin | nenhum | **só o registro automático** (autor, antes/depois), sem motivo nem origem |
| **INSERT direto pela API** | POST `/apontamentos_producao` | `producao_real_apontamento`; admin | nenhum, e **sem as validações da RPC** (meta, roteiro, autor) | só o registro automático |
| DELETE direto pela API | DELETE `/apontamentos_producao` | admin ou `producao_real_historico` (para os operadores a RLS devolve 0 linhas) | nenhum | só o registro automático |
| Inserir linha no histórico com motivo | POST `/apontamento_producao_historico` | quem tem chave de Produção Real, desde que `alterado_por` seja ele mesmo | — | linha falsa possível (motivo inventado sem alteração real) |
| Alterar ou apagar trilhas | `registro_versoes`, histórico, regularização | **ninguém** pela API: 42501 para todos os perfis, admin incluído; TRUNCATE recusado | — | — |

Detalhes que sustentam a tabela:
- **A trava do período fechado não age no modo manual.** Os gatilhos `escala_trg_apontamento_fechamento` e `..._alteracao` saem logo no início quando `escala_fechamento_fisico_modo <> 'ativo'`. Com a flag ligada (teste da Fase 8), a edição de período confirmado é recusada.
- **Não há prazo de edição.** O `editar_apontamento_producao__nucleo` só valida motivo, produto, funcionário, quantidades e roteiro.
- **O marcador da regularização** (`app.regularizacao_historica = on:<txid>`) desliga a trava de período fechado. Ele só pode ser ligado por SQL. Pela API, `POST /rpc/set_config` devolve **404**, porque o PostgREST não expõe essa função (prova HTTP, H4).
- **Quem lê as trilhas:**
  - o registro automático só pode ser lido pelo admin;
  - **o histórico com motivo pode ser lido por qualquer usuário ativo**, mesmo sem nenhuma chave (policy `usuario_ativo_full_access`; o perfil `sem_perm` leu 192 linhas no teste). É um achado à parte (D5).
- **A tabela `auditoria`** (cadastro de usuários) aceita INSERT de qualquer usuário ativo, mas o autor é carimbado por gatilho. Leitura só para admin ou `auditoria`.
- **Escrita direta em `apontamento_paradas`** (minutos de parada) também está aberta aos operadores. Ela não tem registro automático. Não foi fechada na proposta porque `encerrar_ocorrencia_maquina` grava como o próprio usuário (ver pendências).

### Período em andamento × encerrado × histórico

| | Em andamento (período atual) | Encerrado (dia passado, não confirmado) | Histórico (confirmado/antigo) |
|---|---|---|---|
| Modo manual (hoje) | lança, edita e exclui | lança retroativo e edita | **edita e lança retroativo livremente** (nenhuma trava) |
| Fechamento físico ligado | igual | igual, se o período não estiver CONFIRMADO | CONFIRMADO: só com REABRIR (60 min, motivo). Período sem fechamento: livre |
| Regularização | — | — | só datas liberadas; admin ou exceção |

## 4. O que já aconteceu em PROD (leitura de 04/12, só contagens)

Arquivos:
- consulta: `fase9/analise-c-f/prod-leitura-frente-c.sql`;
- resultado: `fase9/analise-c-f/prod-leitura-frente-c-resultado-2026-12-04.txt`.

Janela: últimos 60 dias. O registro automático começa em **26/10**; dos 7.092 apontamentos, **3.784** são anteriores a ele e não têm versões.

| Medida | Operadores (2) | Admin (3) |
|---|---|---|
| Inclusões | **3.273**, todas no mesmo dia | 60: 25 no mesmo dia e 35 com 1–2 dias. Destas, **56 são regularização** e 4 são RPC normal |
| Alterações | **25**, todas no mesmo dia, todas com motivo | 24: 22 no mesmo dia com motivo e **2 com 8+ dias, ambas regularização** |
| Exclusões | **23**, no mesmo dia (04 e 05/11) | 1 |
| **Edições ou exclusões de dia passado** | **0** | 2 (regularização) |
| Alterações sem motivo (só no registro automático) | **0** | **0** |
| Inclusões com autor diferente de quem gravou | **0** | **0** |
| Inclusões sem chave de idempotência (sinal de gravação direta) | **0** | **0** |
| Mudança de data ou autor fora da regularização | **0** | **0** |
| Histórico "com motivo" sem gravação correspondente | 3 | 0 |
| Alterações que recongelaram o preço (troca de produto pela RPC) | 14 | 2 |
| Reaberturas de período | — | **0** |

Notas:
- **As 3 linhas de histórico sem gravação** são edições pela tela que não mudaram nenhum valor (antes = depois). O registro automático ignora gravação sem mudança. Não são forjadas.
- **Das 24 exclusões, 23 têm motivo e 1 não.**

**Conclusão:** a brecha existe, mas não há sinal de que tenha sido usada. O uso real é pelas telas, no mesmo dia, com motivo. A única correção histórica foi feita pelo caminho oficial (regularização).

## 5. Solução proposta (prototipada, não aplicada)

Arquivo: `supabase/propostas/20261205100000_auditoria_apontamentos_proposta.sql`, com `_ROLLBACK.sql` (branch `analise/fase9-auditoria-historica`).

| # | Mudança | Efeito |
|---|---|---|
| 1 | Revogar INSERT/UPDATE/DELETE de `authenticated` em `apontamentos_producao` e INSERT em `apontamento_producao_historico` | Só as RPCs gravam. **Nenhuma tela usa a escrita direta** (grep: as únicas consultas diretas a essa tabela no código são leituras). As rotas de servidor (service_role) não são afetadas |
| 2 | Completar o registro automático com `txid`, `origem`, `ator_papel`, `ator_chaves` e `autorizacao` | **Origem** = método e rota reais do PostgREST (ex.: `POST /rpc/editar_apontamento_producao`); sem rota = servidor/SQL. **Autorização** = `REGULARIZACAO_DATA_LIBERADA:<data>` ou `REABERTURA:<id>`. O `txid` liga a versão ao motivo gravado pela RPC na mesma transação |
| 3 | Registro automático também em `apontamento_paradas` | Minutos de parada passam a ter antes/depois |
| 4 | Histórico e registro automático imunes a UPDATE, DELETE e TRUNCATE | Nem o serviço apaga. A única exceção é o vínculo apagado automaticamente quando um apontamento é excluído, que é como o banco já funciona |
| 5 | View `auditoria_apontamentos`, para admin ou chave `auditoria` | Uma linha por alteração, com: quando, usuário, papel, chaves, registro, data, período, tipo (INCLUSAO/ALTERACAO/EXCLUSAO), campos alterados, antes, depois, motivo, origem, autorização e idade em dias |

**O que não muda:** nenhuma RPC, policy, flag, tela, regra de prazo nem dado existente. As linhas antigas ficam com as colunas novas vazias ("antes da auditoria completa").

**Por que o operador não consegue manipular a auditoria:**
- a gravação vem de um gatilho do dono da tabela;
- o operador não tem permissão de escrita nas trilhas;
- desligar o gatilho exige ser dono da tabela, ou seja, uma migration;
- a origem é a rota que o PostgREST registra, e não um campo que o cliente envia.

### Alternativas

| Alternativa | O que resolve | Impacto | Risco |
|---|---|---|---|
| **A. Proposta completa (1–5)** | Fecha a brecha e deixa tudo auditável com motivo e origem | 0 mudança nas telas (provado) | Algum script externo que grave direto com o login de um usuário deixaria de funcionar. Não há nenhum no código; reversão de segundos |
| B. Só completar a auditoria (2–5), sem fechar a escrita direta | Toda alteração fica rastreável | Nenhum | O operador continua podendo alterar dados e criar apontamento sem validação; só fica registrado |
| C. Prazo de edição (ex.: só até D-1; depois disso, só admin) | Impede correção tardia sem autorização | **Muda a operação**. O REABRIR não funciona no modo manual, então seria preciso uma nova "autorização de correção" | Pode travar correções que a fábrica precisa fazer. Exige decisão |
| D. Aceitar e monitorar | Nada técnico | Nenhum | A brecha continua, e a auditoria segue sem motivo nem origem |

## 6. Testes (números reais)

Banco base `sittech_f9_ana_base`:
- cópia de `sittech_isolado` (backup de PROD de 01/12);
- com as migrations de `origin/main` f10e322 e a V15-4;
- é o catálogo de PROD de 04/12, conferido pela leitura C9: mesmas permissões, 8 gatilhos e 4 policies.

**`01_auditoria_proposta.test.sql`** (transação desfeita no fim; executado por `executar.sh`): **117 PASS, 0 falhas.**
- Perfis: os 2 operadores (com as chaves exatas de PROD), admin e um perfil sem permissão, cada um com seu JWT no papel `authenticated`.
- **Hoje:**
  - PATCH direto de quantidade, de preço congelado e de dia/autor = aceito para os 2 operadores (`ok:1`);
  - INSERT direto de apontamento com 99.999 peças e autor forjado = aceito;
  - histórico forjado = aceito;
  - o PATCH direto deixa 1 versão no registro automático e 0 no histórico com motivo.
- **Com a proposta:** as mesmas 7 vias dão 42501 para os 4 perfis.
- Nas duas fases, ninguém altera, apaga ou trunca as trilhas, e os operadores leem 0 linhas do registro automático e da view.
- **Trabalho dos operadores preservado:**
  - foram executados os 13 fluxos das telas de cada um (lançar, retroativo com refugo e parada, sem produção, editar, converter, ocorrência abrir/encerrar, ausências) e as 8 leituras das telas;
  - **as gravações (todas as colunas, preço e custo congelados) e as leituras são idênticas** antes e com a proposta;
  - só muda a contagem do registro automático, porque agora as paradas também são versionadas;
  - os atrasos "de hoje" deram a mesma recusa nas duas fases, porque o teste rodou depois do fim da jornada.
- **Fluxos legítimos F1–F6, com resultado idêntico antes e com a proposta:**
  - operador edita apontamento de 20+ dias pela tela;
  - operador lança retroativo;
  - operador tenta regularizar e é recusado;
  - **admin regulariza 05/11 (`ALTERADO`)**;
  - admin corrige com reabertura válida;
  - admin exclui.
- **Conteúdo da auditoria nos fluxos:**

| Tipo | Origem | Autor | Motivo | Autorização |
|---|---|---|---|---|
| ALTERACAO | `RPC:editar_apontamento_producao` | operador | sim | — |
| ALTERACAO | `REGULARIZACAO_HISTORICA` | admin | texto padrão | data liberada |
| ALTERACAO | `RPC:editar_apontamento_producao` | admin | sim | `REABERTURA` |
| INCLUSAO | `RPC:registrar_apontamento_producao_retroativo` | operador | — | — |
| EXCLUSAO | `RPC:excluir_apontamento_producao` | admin | — (a RPC não recebe motivo) | — |

- Trilhas: TRUNCATE e UPDATE recusados até para o dono das tabelas.
- **Reversão:** o catálogo volta idêntico ao de hoje (funções e ACL, privilégios, gatilhos, policies, constraints): **0 diferenças**.

**`02_http_postgrest.sh`**: HTTP real, PostgREST 16.6 local na porta 54336, JWT do operador A, segredo gerado na hora.

| Chamada | Hoje | Proposta |
|---|---|---|
| PATCH quantidade / preço congelado | 204 / 204 | 403 (42501) / 403 |
| POST histórico forjado | **201** | 403 |
| POST `/rpc/set_config` | 404 | 404 |
| GET `/registro_versoes` | `[]` | `[]` |
| POST `/rpc/editar_apontamento_producao` (tela) | 200 | **200** |
| DELETE direto | 204 (0 linhas, RLS) | 403 |

- Com a proposta, a origem gravada foi `POST /rpc/editar_apontamento_producao`, com papel `usuario`, e a view devolveu `RPC:editar_apontamento_producao motivo=f9 http`.
- Isso prova que o PostgREST real preenche a rota usada como origem.

**Não executado:**
- telas pelo navegador (a prova é por banco e HTTP; o código não tem escrita direta);
- teste com o fechamento físico ligado (feito na Fase 8, item 7);
- carga ou desempenho do gatilho (é 1 INSERT a mais por gravação, que já existia).

## 7. Decisões para o Mikael

**D1. Fechar a gravação direta e completar a auditoria (alternativa A)?**
- **Problema:** um operador consegue, por fora das telas, mudar quantidade, dia, autor ou preço de qualquer apontamento, ou criar um sem validação.
- **Impacto:** números de produção, OEE, custos e relatórios podem ser alterados sem motivo visível. Hoje ninguém fez isso (0 casos).
- **Alternativas:** A, B, C ou D (seção 5).
- **Recomendação:** A, numa janela própria (independe da R2), fora do turno.
- **Risco:** baixo. As telas não mudam (provado) e a reversão leva segundos.
- **Se não decidir:** a brecha continua aberta, e uma alteração indevida só seria percebida pelo registro automático, sem motivo, e lendo o banco.

**D2. Limite de prazo para editar dia passado?**
- **Problema:** no modo manual, editar ou lançar qualquer data é livre.
- **Impacto:** correção tardia muda números já usados em relatórios.
- **Alternativas:** manter livre e auditar (A); só até D-1 e depois só admin; exigir autorização com motivo.
- **Recomendação:** **não bloquear agora**. Primeiro a auditoria (D1), depois olhar 2–4 semanas de dados e decidir.
- **Risco do bloqueio:** travar correções que a fábrica precisa fazer, porque o REABRIR não funciona no modo manual.
- **Se não decidir:** continua livre, mas auditado se D1 for aprovada.

**D3. Quem vê a auditoria?**
- **Recomendação:** admin. A chave `auditoria` só deve ir para quem já vê preço, porque a view mostra o preço congelado em antes/depois.
- **Se não decidir:** só admin.

**D4. Motivo obrigatório na exclusão?**
- **Problema:** a RPC de excluir não recebe motivo.
- **Alternativa:** parâmetro opcional novo, que não quebra a chamada atual, e a tela passa a pedir o motivo.
- **Risco:** é mudança de contrato de RPC e de tela, por isso fica numa tarefa separada.
- **Se não decidir:** exclusões continuam sem motivo; quem e quando ficam registrados.

**D5. Histórico com motivo legível por qualquer usuário ativo?**
- **Problema:** um usuário sem nenhuma chave lê todas as correções, com dados anteriores.
- **Recomendação:** restringir às chaves de Produção Real e ao admin, num pacote de segurança próprio, testado como a V15.
- **Se não decidir:** continua aberto (afeta 0 contas hoje: todas as não-admin têm Produção Real).

## 8. Arquivos, commits e branches

- **Branch local `analise/fase9-auditoria-historica`, commit `817f6e5`**, worktree `C:\dev\sittech-app\.worktrees\f9-analise`:
  - `supabase/propostas/20261205100000_auditoria_apontamentos_proposta.sql` e `..._ROLLBACK.sql`;
  - `supabase/tests/seguranca/f9c/`:
    - `01_auditoria_proposta.test.sql`, `02_http_postgrest.sh`, `executar.sh`, `criar-sittech-f9-ana.sh`;
    - `base/`: cópia dos utilitários da Fase 8, com caminhos e trava do banco ajustados e a coluna `txid` fora da foto do histórico.
- **Branch `chore/precision-ui-fase0`:**
  - este documento;
  - `fase9/analise-c-f/prod-leitura-frente-c.sql`;
  - `fase9/analise-c-f/prod-leitura-frente-c-resultado-2026-12-04.txt`.

## 9. Riscos e pendências

- **`apontamento_paradas`** continua com escrita direta aberta, agora versionada. Fechar exige transformar `encerrar_ocorrencia_maquina` e `vincular_ocorrencias_encerradas_ao_apontamento` em funções do dono, com checagem de chave. É um passo 2, a testar com os fluxos S8/S9.
- As colunas novas ficam na tabela mesmo depois da reversão. É de propósito: as linhas de auditoria já gravadas não se perdem.
- A ligação do motivo pelo `txid` vale para gravações novas. Para o passado (desde 26/10), a leitura usa a janela de ±10 s (consulta C2).
- **GO/NO-GO:**
  - **GO** para levar a proposta A à autorização;
  - **NO-GO** para aplicar sem o "sim" do Mikael;
  - **NO-GO** para qualquer prazo de edição (D2) antes de 2–4 semanas de auditoria.
