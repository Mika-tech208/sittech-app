# Linha de base do servidor — gravação e permissões (RLS/RPC)

Data da execução: 01/12/2026, ~10:00 (horário de Brasília).
Objetivo: registrar como o banco se comporta HOJE (gravações e permissões) antes da troca visual (Precision UI). Nenhuma regra foi alterada e nenhum bug foi corrigido: o que destoa está em "Achados".

## Onde e como rodou

- Banco: **somente** o Postgres 16 isolado `sittech_isolado` (WSL Ubuntu-24.04, socket /tmp, porta 55432), cópia restaurada do backup de PROD. Nenhum outro banco, nenhum `.env`, nada de supabase.co.
- Cada teste roda dentro de `begin; … rollback;` e todas as chamadas "como usuário" usam `set role authenticated` + claims do JWT (igual ao PostgREST). O arquivo `_comum.sql` tem uma trava que aborta se o banco não for `sittech_isolado`.
- Arquivos (todos novos): `supabase/tests/linha-de-base/`
  - `_comum.sql` (perfis, troca de usuário, asserts, medição de rastro), `01…11_*.test.sql`, `90_golden_master.sql`, `contagens.sql`, `executar.ps1`.
  - `esperado/golden_master.out` e `esperado/rls_matriz.out` = referência (golden master). `saida/` = resultado da última execução (logs; sem nomes de pessoas: retornos JSON aparecem só como lista de chaves).
- Para repetir: `powershell -File supabase\tests\linha-de-base\executar.ps1` (opcional `-Filtro 04`). O script mostra APROVADO/REPROVADO por arquivo, compara golden master e matriz RLS com `esperado/` e confere que o banco terminou igual.

## Resultado geral

| Arquivo | O que cobre | Asserts | Resultado |
|---|---|---|---|
| 01_perfis | perfis, is_admin/has_permissao | 9 | Testado e aprovado |
| 02_rls_matriz | 39 tabelas × 6 perfis × ler/inserir/alterar/excluir + 3 views | 23 | Testado e aprovado |
| 03_fluxo_produto_roteiro | criar produto+roteiro, editar via RPC, desativar, excluir | 18 | Testado e aprovado |
| 04_fluxo_apontamento | apontamento retroativo e tempo real, sem produção, editar, excluir | 23 | Testado e aprovado |
| 05_fluxo_previsao | criar/regravar previsão e itens, encerrar/reabrir produto | 18 | Testado e aprovado |
| 06_fluxo_ocorrencia | abrir/encerrar ocorrência (parada) de máquina | 13 | Testado e aprovado |
| 07_fluxo_regularizacao | regularização histórica (estado, incluir, sem produção, excluir) | 18 | Testado e aprovado |
| 08_fluxo_fechamento_reabertura | reabrir período / trava de fechamento físico | 17 | Testado e aprovado |
| 09_fluxo_ausencia | marcar e editar ausência | 14 | Testado e aprovado |
| 10_fluxo_escala_recurso | bloquear/liberar recurso na Escala | 13 | Testado e aprovado |
| 11_fluxo_funcionario | desativar/reativar funcionário | 13 | Testado e aprovado |
| 90_golden_master | 5 RPCs de leitura + 3 recusas | 8 linhas | Aprovado (2ª execução idêntica à referência) |
| rls_matriz.out | 234 células da matriz | 234 linhas | Aprovado (2ª execução idêntica à referência) |

**Total: 13 verificações, 13 aprovadas, 0 reprovadas (179 asserts + 242 linhas de referência).** A bateria foi executada duas vezes; a 2ª bateu 100% com as referências (resultados determinísticos).

Banco isolado antes = depois (contagem de 12 tabelas + md5 de todos os apontamentos):
`apontamentos_producao=6587 produtos=20 previsao_itens=162 ocorrencias_maquina=11 auditoria=16 usuarios=5 funcionarios_ativos=14 escala_producao_eventos=340 escala_recurso_indisponivel=5 registro_versoes=3188 ausencias=55 previsao_encerramentos=1 md5_apontamentos=ab1c3b6a…` — **inalterado**. (Sequências `serial` podem avançar; não há linhas novas.)

## 1. Perfis usados

| Perfil | Origem | Permissões efetivas |
|---|---|---|
| admin | usuário real `096a4959…` (papel admin) | todas (is_admin ⇒ has_permissao sempre verdadeiro, sem linhas em usuario_permissoes) |
| comum | usuário real `43571461…` | ausencias_funcionarios, producao_real_apontamento, producao_real_apontamentos_realizados, producao_real_ocorrencias |
| comum2 | usuário real `ef98da42…` | escala_fechamento, producao_real_apontamento, producao_real_apontamentos_realizados, producao_real_ocorrencias |
| sem_perm | sintético (só na transação) | nenhuma (usuário ativo) |
| inativo | sintético (papel admin, ativo=false) | nenhuma — is_admin() e is_usuario_ativo() = falso |
| anon | role anon, sem JWT | não executa nem is_admin() |
| service_role | role do servidor (rotas Node) | usado só no fluxo de reabertura |

Backup: 3 admins ativos e 2 usuários comuns ativos.

## 2. Matriz RLS (resumo)

Legenda: L = lê, I/A/E = inserir/alterar/excluir; "—" = negado (sem GRANT ou barrado pela RLS). Detalhe completo, célula a célula, em `esperado/rls_matriz.out`.

| Tabela(s) | anon | inativo | sem_perm | comum / comum2 | admin |
|---|---|---|---|---|---|
| produtos, maquinas | — | — | L | L | L I A E |
| roteiro_etapas, roteiro_etapa_maquinas, operacoes, periodos, motivos_parada, configuracoes_empresa | — | — | **L I A E** | **L I A E** | L I A E |
| funcionarios | — | — | — | — | L I A (sem excluir: excluir = desativar) |
| funcionario_custos, fixed_costs, faturamentos, receitas, variable_entries | — | — | — | — | L I A E |
| previsoes, previsao_itens, previsao_equipe_semana | — | — | **L I A E** | **L I A E** | L I A E |
| previsao_encerramentos | — | — | L | L | L (gravação só via RPC) |
| apontamentos_producao | — | — | **I** (não lê) | **L I A E** | L I A E |
| apontamento_paradas | — | — | **L I A E** | L I A E | L I A E |
| apontamento_producao_historico | — | — | L I | L I | L I |
| apontamento_regularizacao_historica | — | — | — | — | L (gravação só via RPC) |
| ocorrencias_maquina | — | — | **L I A E** | L I A E | L I A E |
| ausencias_funcionarios | — | — | I | comum: L I A · comum2: I | L I A (ninguém exclui) |
| jornada_oficial_ausencias | — | — | L | L | L I (alterar falha, ver achado) |
| escala_producao_alocacoes / _dias / _eventos / recurso_indisponivel | — | — | — | — | L (gravação só via RPC) |
| escala_fechamentos | — | — | — | L | L (gravação só via RPC) |
| escala_relatorios | — | — | — | — | L |
| escala_parametros | — | — | — | — | L I A |
| usuarios | — | — | só a própria linha | só a própria linha | L I A |
| usuario_permissoes | — | — | — | só as próprias | L I A E |
| auditoria | — | — | **I** (não lê) | **I** (não lê) | L I |
| registro_versoes, funcionario_situacao_historico | — | — | — | — | L |
| push_subscriptions | — | — | só as próprias | só as próprias | só as próprias |

Em negrito: gravação aberta a qualquer usuário ativo (comportamento atual, ver Achados).

Views sem `security_invoker` (rodam com o dono e ignoram a RLS da tabela de baixo):
- `funcionarios_elegibilidade`: sem_perm/comum/comum2 veem 17 funcionários, embora não leiam a tabela `funcionarios` (0); inativo vê 0 (filtro interno por auth.uid()).
- `escala_fechamento_estado`: 9 linhas para todos, inclusive inativo e sem_perm.

## 3. Fluxos de gravação

Cada linha: perfil que grava → resultado observado; recusas com a mensagem exata devolvida pelo banco. "Rastro" = linhas novas nas tabelas de auditoria/histórico.

### 3.1 Produto e roteiro (03) — Testado e aprovado
- Entrada: insert em `produtos` → `roteiro_etapas` → `roteiro_etapa_maquinas` (mesma sequência do hook); depois `atualizar_produto_com_roteiro` renomeando, mudando metas, acrescentando e depois removendo a etapa 2.
- Observado (admin): produto ativo com prioridade/valor; etapa 1 mantém o id e recebe metas novas; etapa nova criada com máquina; etapa ausente do payload é apagada; desativar = 1 linha.
- Recusas: anon `permission denied for table produtos`; comum `new row violates row-level security policy for table "produtos"`; comum na RPC `Produto <id> não encontrado` (a RLS esconde a linha); comum desativando = 0 linhas; admin excluindo produto com apontamentos → `violates foreign key constraint "apontamentos_producao_produto_id_fkey"`.
- Rastro: **nenhum** (`{}`).

### 3.2 Apontamento de produção (04) — Testado e aprovado
- Entrada: `registrar_apontamento_producao_retroativo` (m1 de um dia passado, 1500 pç / 15 refugo), `registrar_sem_producao_retroativo` (m2), `editar_apontamento_producao`, `excluir_apontamento_producao`, e `registrar_apontamento_producao` (tempo real; às 10:00 resolveu o período **m2**).
- Observado (comum): linha `produzindo` com etapa resolvida pelo roteiro, meta/valor/custo congelados, janela 07:12–08:48, criado_por = usuário logado; mesma chave de idempotência devolve o mesmo registro sem alterar; sem produção com 0 peças e sem produto; edição grava antes/depois no histórico.
- Recusas: anon `permission denied for function …`; inativo `Período m1 não encontrado` (ver achado); sem_perm `new row violates row-level security policy for table "apontamentos_producao"`; refugo>produzido `Quantidade de refugo (11) não pode ser maior…`; data futura `Não é possível lançar um apontamento para uma data futura`; duplicata `Já existe um lançamento da máquina … com o mesmo produto e operador`; "outro" sem descrição `Descrição é obrigatória quando o motivo é "outro"`; produção em período marcado sem produção `APONTAMENTO_MAQUINA_SEM_PRODUCAO…`; editar sem motivo `Motivo da alteração é obrigatório`; comum excluindo pela RPC `Usuário não tem permissão para excluir apontamentos`.
- Excluir (admin): apaga e deixa histórico `{"excluido": true}` com snapshot e autor; o `apontamento_id` do histórico vira NULL (FK `ON DELETE SET NULL`).
- Rastro: `registro_versoes +4`, `apontamento_producao_historico +2`; eventos da Escala: 0 (operação manual ligada).

### 3.3 Previsão (05) — Testado e aprovado
- Entrada: `upsert_previsao_semana` numa semana futura livre (04/01/2027) com 1 item, dias seg–sex; regravação com outra quantidade; `previsao_produto_encerrar` e `previsao_produto_reabrir`.
- Observado (admin): previsão criada, 1 item, 7 dias (5 ativos), equipe padrão = 14 funcionários ativos; regravar substitui o item sem duplicar; encerrar zera o item e grava encerramento (autor, motivo, qtd original); reabrir restaura 1200 e carimba a reabertura.
- Recusas: anon passa pelo EXECUTE e cai em `permission denied for table usuarios`; inativo `new row violates row-level security policy for table "previsoes"`; comum encerrando `PREVISAO_ENCERRAR_SEM_PERMISSAO…`; encerrar duas vezes `PREVISAO_PRODUTO_JA_ENCERRADO`; comum reabrindo `PREVISAO_REABRIR_SOMENTE_ADMIN`.
- Rastro: `registro_versoes +35`.

### 3.4 Ocorrência de máquina (06) — Testado e aprovado
- Entrada: `abrir_ocorrencia_maquina` (máquina livre, produto com 1 etapa elegível, motivo vinculável) e `encerrar_ocorrencia_maquina`.
- Observado (comum): tipo vem da categoria do motivo, etapa do roteiro, período do relógio, criado_por = logado; encerramento com autor e solução. Gera 1 indisponibilidade na Escala (origem = ocorrência).
- Recusas: anon sem EXECUTE; inativo `Usuário autenticado não encontrado ou inativo`; descrição vazia `Descrição é obrigatória para abrir uma ocorrência`; motivo não vinculável `Motivo … não é vinculável…`; segunda aberta `Já existe uma ocorrência aberta para a máquina…`; solução vazia `Descrição da solução é obrigatória…`; encerrar de novo `… já foi encerrada em …`.
- Rastro: nenhuma tabela de auditoria (`{}`); +1 em escala_recurso_indisponivel.
- Se rodar fora do horário de trabalho, o teste cria um período-fixture só na transação (hoje não precisou).

### 3.5 Regularização histórica (07) — Testado e aprovado
- Entrada: data liberada 05/11; `regularizacao_historica_estado`, `regularizar_apontamento_historico` (m1, 777 pç), `regularizar_sem_producao_historico` (m2), `regularizar_excluir_apontamento_historico`.
- Observado (admin): INCLUIDO com observação automática e autor; auditoria própria com anterior=nulo/novo; sem produção INCLUIDO; exclusão ok.
- Recusas: comum e comum2 `REGULARIZACAO_SEM_PERMISSAO…`; anon sem EXECUTE; data não liberada `REGULARIZACAO_DATA_NAO_LIBERADA`; data futura `REGULARIZACAO_DATA_INVALIDA`; repetir sem substituir `REGULARIZACAO_JA_EXISTE`; "outro" sem descrição `MOTIVO_INVALIDO`.
- Rastro: `apontamento_regularizacao_historica +3`, `registro_versoes +3`.

### 3.6 Fechamento físico / reabrir período (08) — Testado e aprovado (parcial, ver seção 4)
- A (estado de PROD, modo físico DESLIGADO): usuário logado e anon não executam a RPC (`permission denied for function escala_fechamento_reabrir`); service_role recebe `REABERTURA_INDISPONIVEL: fechamento físico não está ativo`; lançar em período CONFIRMADO é aceito.
- B (modo LIGADO simulado só na transação): lançar em período CONFIRMADO → `FECHAMENTO_PERIODO_EM_FECHAMENTO…`; motivo curto `REABERTURA_MOTIVO`; período não confirmado `REABERTURA_PERIODO_NAO_CONFIRMADO`; reabertura cria janela de 60 min e registro (quem, motivo); dentro da janela **qualquer** usuário lança (regra da função: "de qualquer usuário autorizado"); reabrir de novo = renovação; abrir fechamento de período confirmado `FECHAMENTO_JA_CONFIRMADO`.
- Rastro: `escala_fechamento_reaberturas +2`.

### 3.7 Ausência (09) — Testado e aprovado
- Entrada: `registrar_ausencia_funcionario` (falta dia inteiro num dia útil futuro) e `editar_ausencia_funcionario`.
- Observado (comum): gravada com autor e snapshot da jornada (manhã/tarde); idempotente; edição para falta justificada gera histórico.
- Recusas: anon sem EXECUTE; inativo `Usuário autenticado não encontrado ou inativo`; sem_perm e comum2 `Usuário não tem permissão para registrar ausências`; conflito `Já existe uma ausência registrada…`; comum2 editando `Usuário não tem permissão para editar ausências`.
- Rastro: `registro_versoes +2`, `ausencia_funcionario_historico +1`.

### 3.8 Bloquear/liberar recurso na Escala (10) — Testado e aprovado
- Observado (admin): indisponibilidade manual com autor; liberar carimba autor.
- Recusas: anon sem EXECUTE; comum e inativo `Usuário não tem permissão para operar a Escala de Produção`; repetir `Este recurso já está indisponível`; liberar de novo `Indisponibilidade não encontrada ou já liberada`.
- Rastro: nenhum; eventos da Escala: 0 (nenhuma semana com escala futura).

### 3.9 Desativar/reativar funcionário (11) — Testado e aprovado
- Observado (admin): inativo com data, autor e motivo (linha preservada), sai de `funcionarios_elegibilidade`, histórico de situação; repetir é idempotente (`ja_inativo`); reativar restaura e registra.
- Recusas: anon sem EXECUTE; comum `FUNC_SOMENTE_ADMIN…`; data no futuro `FUNC_DESLIGAMENTO_FUTURO`; UPDATE direto (até admin) `FUNC_USE_RPC…`.
- Rastro: `funcionario_situacao_historico +2`.

## 4. Não executável aqui (e por quê)

| Fluxo | Motivo |
|---|---|
| Confirmar fechamento de período (`escala_fechamento_registrar` + `escala_fechamento_resultado`) | Depende da rota Node e do motor (contagem de buffers, plano, recálculo e drenagem via HTTP/pg_net). O banco isolado não tem pg_net/pg_cron reais. Testados só abertura/reabertura e a trava. |
| Checagem de permissão das rotas `/api/escala/fechamento/*` (ex.: reabrir exige `escala_fechamento`) | A regra está no Node (`src/lib/escala/fechamento/http.ts`), não no banco. No banco a RPC só roda como service_role. |
| Gerar/recalcular escala, drenar outbox, relatórios PDF, notificações push, criação de usuário/reset de senha | Precisam do servidor Node, Supabase Auth, pg_net ou pg_cron. |
| Jobs agendados (`fechar_atrasos_vencidos`, fechamento automático do relatório) | pg_cron não existe no banco isolado. |
| Lançamento em tempo real fora do horário | Depende do relógio; o teste aceita a recusa "fora de período" e hoje rodou dentro de m2. |
| WIP (confirmar/ajustar), troca de alocações, atraso em aberto | Fora do escopo pedido; RPCs existem e podem ser acrescentadas no mesmo padrão. |

## 5. Golden master de leitura (`esperado/golden_master.out`)

Executado como admin; só contagens, somas e md5 (sem nomes):

| RPC | Semana | Linhas | Totais |
|---|---|---|---|
| obter_paradas_producao | 26/10–01/11 | 4 | 197 min; valor atribuído 0,2833 |
| obter_indicadores_producao | 16–22/11 | 525 | 268.105 pç; refugo 0; custo operacional 14.192,038 |
| obter_realizado_previsao_por_semana | 16/11 | 12 | 268.105 pç boas |
| obter_apontado_real_previsao_por_semana | 16/11 | 23 | 268.105 pç; 299 apontamentos |
| obter_trechos_ocorrencia_sem_apontamento | 26/10–01/11 | 8 | 570 min |

Também registrado: comum é recusado em `obter_indicadores_producao` ("Usuário não tem permissão para consultar indicadores de produção") e em `obter_paradas_producao` ("… paradas de produção"), mesmo tendo `producao_real_ocorrencias`; anon não tem EXECUTE.

## 6. Achados (nada foi corrigido)

1. **Gravação aberta a qualquer usuário ativo** (política `is_usuario_ativo()`), sem exigir a permissão do módulo: roteiro de produto (metas e máquinas elegíveis), operações, períodos, motivos de parada, configuração da empresa, previsões/itens/equipe, ocorrências e paradas de apontamento. Ex.: usuário sem "produtos" altera meta do roteiro e remove máquina elegível; usuário sem "previsao" cria/sobrescreve a previsão da semana via `upsert_previsao_semana`. A proteção hoje é só a tela.
2. **apontamentos_producao**: quem só tem Apontamento (sem `producao_real_historico`) é recusado pela RPC de excluir, mas apaga/altera o mesmo registro com DELETE/UPDATE direto na tabela, sem histórico. Usuário sem nenhuma permissão consegue INSERT direto (só não lê).
3. **auditoria**: qualquer usuário ativo pode INSERIR linhas (não lê). Criar/editar/desativar produto e roteiro não gera nenhuma auditoria.
4. **Ocorrência sem checagem de permissão**: `abrir_ocorrencia_maquina` (SECURITY DEFINER) aceita qualquer usuário ativo, mesmo sem `producao_real_ocorrencias`.
5. **Views sem security_invoker**: `funcionarios_elegibilidade` lista os funcionários (sem salário) para quem não lê `funcionarios`; `escala_fechamento_estado` é legível até por usuário inativo/sem permissão.
6. **anon tem EXECUTE em `upsert_previsao_semana`** (e em funções auxiliares imutáveis). Hoje é barrado só porque anon não tem GRANT em `usuarios`.
7. **jornada_oficial_ausencias**: qualquer UPDATE falha, inclusive para admin (`record "new" has no field "atualizado_em"` — o gatilho usa `atualizado_em`, a tabela tem `updated_at`). A UI atual só lê essa tabela.
8. **Mensagem enganosa**: usuário inativo no lançamento retroativo recebe "Período m1 não encontrado" (a RLS de `periodos` esconde a tabela antes da checagem de usuário).
9. Em modo físico ligado, a janela de reabertura vale para qualquer usuário, não só para quem reabriu (regra documentada na função; registrado para decisão de produto).

## 7. Limitações

- `service_role` no banco isolado tem BYPASSRLS, como no Supabase; as rotas Node não foram exercitadas.
- Os testes escolhem dados reais de forma determinística (por id/data). Se o backup mudar, as referências `esperado/*.out` precisam ser recriadas: apague a referência e rode `.\executar.ps1 -GerarReferencia` (sem o parâmetro, referência ausente = REPROVADO; revisão Fase 1/Frente D).
- `saida/` é gerada a cada execução; não precisa ir para o git.
