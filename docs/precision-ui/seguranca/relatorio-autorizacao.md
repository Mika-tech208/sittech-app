# Auditoria de autorização — Sittech Gestão (Fase 1 / Frente C)

Data: 01/12/2026. Base: branch `chore/precision-ui-fase0` (= produção, commit `a414a62` + Fase 0).
Ambiente de prova: **somente** o Postgres 16 isolado `sittech_isolado` (WSL, socket local), cópia restaurada de PROD. Nenhum outro banco, `.env`, `supabase.co` ou ferramenta de PROD foi usado. Tudo em `BEGIN … ROLLBACK`; contagens + md5 dos apontamentos iguais antes e depois de cada execução.

Arquivos:
- Testes: `supabase/tests/seguranca/` — `executar.ps1`, `01_provas_vulnerabilidade.test.sql`, `02_proposta_fecha_brechas.test.sql`, `03_proposta_reversao.test.sql`, `_seg_comum.sql`, `_matriz.sql`, `_regressao_chk.sql`
- Proposta (NÃO aplicada): `supabase/tests/seguranca/proposta-correcao.sql` e `proposta-reversao.sql`
- Matriz completa medida (704 células): `docs/precision-ui/seguranca/matriz-seguranca.csv` (separador `;`, abre no Excel)

---

## 1. Sumário executivo

- **15 vulnerabilidades comprovadas** (teste reproduzível para cada uma): **4 P0, 8 P1, 3 P2**. Mais 3 riscos potenciais com prova (P2) e 4 pontos não verificáveis no banco.
- **A causa é uma só**: em 20 tabelas a regra de gravação do banco é "qualquer usuário ativo" (`is_usuario_ativo()`), e 4 RPCs `SECURITY DEFINER` não checam a chave do módulo. A tela esconde o botão, mas quem tem login consegue gravar direto pela API do Supabase (a mesma chave pública que vai no navegador).
- **Quem pode explorar hoje**: as 2 contas operacionais reais (as únicas não-admin; ambas com Apontamento + Apontamentos realizados + Ocorrências). Elas conseguem, sem ter a permissão: reescrever a **previsão da semana**, alterar **metas e máquinas do roteiro**, mudar **turnos e dias úteis** (base do custo/hora), **apagar apontamentos sem deixar histórico**, apagar ocorrências e forjar o autor de linhas de **auditoria/histórico**.
- **Dado financeiro**: `calcular_custo_hora_operacao_vigente` responde a qualquer login — inclusive usuário **inativo** e conta **sem cadastro** — e com ela dá para recompor o **total mensal de folha + custos fixos** (provado com diferença < R$ 1; o valor não aparece em nenhum log). Preço de venda é legível por qualquer usuário ativo.
- **Não há escalada de privilégio**: ninguém consegue se dar permissão, virar admin, ler salários/custos/faturamento por tabela, nem alterar parâmetros da Escala (testes de controle C01–C05, L01–L03 passaram).
- **APIs Node (22 rotas)**: corretas — todas validam o token no servidor e checam a chave antes de usar a service_role.
- **Proposta**: 7 blocos SQL (políticas por módulo, invólucro com checagem nas 4 RPCs, autor da auditoria carimbado pelo banco, views com `security_invoker`, sem EXECUTE para anon, sem TRUNCATE). No isolado, dentro de transação: **as 14 vulnerabilidades cobertas e os 2 riscos de privilégio fecharam**, **127 de 127 acessos legítimos da matriz continuam**, a **bateria da Fase 0 (01–11 + golden master) passou 100%** com a proposta aplicada e a **reversão devolve o catálogo idêntico**. Ficam 2 achados de leitura de preço (P2) para uma fase posterior.

## 2. Perfis e extensão real

| Conjunto real (sem nomes) | Contas |
|---|---|
| admin ativo | 3 |
| usuário ativo: ausencias_funcionarios, producao_real_apontamento, producao_real_apontamentos_realizados, producao_real_ocorrencias | 1 |
| usuário ativo: escala_fechamento, producao_real_apontamento, producao_real_apontamentos_realizados, producao_real_ocorrencias | 1 |
| usuário inativo | 0 |
| conta de Auth sem cadastro em `usuarios` | 0 |

Perfis de teste: `anon`, `inativo` (admin desativado), `estranho` (conta de Auth sem cadastro), `sem_perm` (ativo sem chave), `comum`/`comum2` (as 2 contas reais), `admin` (real), e 9 sintéticos com **uma chave só** (`so_apont`, `so_realizados`, `so_historico`, `so_ocorr`, `so_ausencias`, `so_previsao`, `so_produtos`, `so_custo_hora`, `so_escala`) para medir o isolamento entre módulos. Sintéticos existem só dentro da transação.

## 3. Matriz de segurança (resumo)

Esperado = regra de negócio declarada (tela/`permissoes.ts`/comentários das migrations). Efetivo = medido no isolado. Detalhe célula a célula no CSV (colunas: sonda, recurso, operação, perfil, chaves do perfil, esperado, efetivo hoje, classificação, prioridade, efetivo com a proposta, evidência).

| Sonda | Recurso / operação | Quem deveria | Perfis que conseguem hoje sem dever | Com a proposta |
|---|---|---|---|---|
| D01/D02 | roteiro: alterar metas / remover máquina elegível | produtos | 11 (inclui as 2 contas reais) | 0 |
| D03–D05, X03 | previsão: alterar/apagar itens, `upsert_previsao_semana` | previsao | 11 (inclui as 2 reais) | 0 |
| D06/D07 | períodos (turnos), dias úteis | custo_hora (+capacidade p/ dias úteis/semana) | 11 (inclui as 2 reais) | 0 |
| D16/D17 | apontamento: UPDATE/DELETE direto | alterar: apontamento/realizados; excluir: histórico | DELETE: 5 (inclui as 2 reais) | 0 |
| D15 | apontamento: INSERT direto | apontamento | 9 (sem chave de apontamento) | 0 |
| X01 | `editar_apontamento_producao` | apontamento/realizados/histórico | 7 (sem nenhuma chave de Produção Real) | 0 |
| X02 | `abrir_ocorrencia_maquina` | ocorrências | 9 | 0 |
| D12–D14 | ocorrências (alterar/excluir), paradas | ocorrências / Produção Real; excluir: admin | até 12 (DELETE: inclui as 2 reais) | 0 |
| D18 | ausência: INSERT direto | ausencias_funcionarios | 10 (inclui 1 real: comum2) | 0 |
| D19/D20 | histórico com autor de outra pessoa | ninguém | 13 (inclui admin e as 2 reais) | 0 |
| X04/X05 | custo/hora e valor atribuído (salários+fixos) | custo_hora/financeiro/funcionários (+Produção Real, tolerado) | 7 (inativo, sem cadastro, sem chave, outros módulos) | 0 |
| L07–L09 | views de fechamento/WIP | escala/fechamento/apontamento | 10 (inclui inativo e sem cadastro) | 0 |
| D08–D11 | categorias/operações/motivos de parada | chave do cadastro de origem; alterar: admin | 10–12 (inclui as 2 reais) | 0 |
| D22 | TRUNCATE em auditoria | ninguém | 16 (inclui anon) | 0 |
| L04/L05 | preço de venda (produtos/previsão) | produtos/previsão/financeiro | 4 / 10 | **4 / 10 (não coberto)** |
| C01–C05, L01–L03, X06–X08 | controles (produtos, máquinas, parâmetros, auto-permissão, auto-admin, custos, salários, faturamento, excluir apontamento, ausência por RPC, bloquear recurso) | — | 0 | 0 |

Totais (704 células = 44 sondas × 16 perfis): hoje 383 OK, 286 vulnerabilidade, 16 risco potencial, 19 tolerado (técnico); com a proposta 671 OK, 14 vulnerabilidade (só L04/L05), 19 tolerado; **0 células "mais restritivo que o esperado"** nos dois cenários.

## 4. Achados classificados

### 4.1 Vulnerabilidades comprovadas

Prova = asserção `PROVA DE VULNERABILIDADE Vxx` em `01_provas_vulnerabilidade.test.sql` (passa hoje = brecha existe). "Reais" = contas reais ativas não-admin que exploram.

| ID | Prior. | Achado | Prova | Reais | Consequência |
|---|---|---|---|---|---|
| V01 | **P0** | Roteiro gravável sem `produtos` (`roteiro_etapas`, `roteiro_etapa_maquinas`: `usuario_ativo_full_access`) | D01, D02 | 2 | Muda meta por período e máquinas elegíveis → apontamento, eficiência, valor atribuído e Escala usam dado adulterado; dispara evento da Escala |
| V02 | **P0** | Previsão gravável sem `previsao` (7 tabelas `previsao_*` + `upsert_previsao_semana` invoker; anon tem EXECUTE) | D03–D05, X03 | 2 | Reescreve a previsão da semana (quantidades, preço, equipe, dias) → plano/Escala recalculam sobre ela quando a escala automática está ligada |
| V03 | **P0** | Períodos e dias úteis graváveis sem `custo_hora` | D06, D07 | 2 | Altera janelas de turno (resolução de período do apontamento) e a base do custo/hora (todas as análises de custo) |
| V04 | **P0** | Apontamento: DELETE/UPDATE direto por quem não tem a chave que a RPC exige | D16, D17, V04b | 2 | O mesmo usuário que a RPC de excluir recusa apaga o registro direto; nenhuma linha em `apontamento_producao_historico` (só `registro_versoes`, visível só a admin) |
| V05 | P1 | `editar_apontamento_producao` (DEFINER) não checa chave (gap admitido em `20260917100000:38-49`) | X01 | 0 | Usuário sem nenhuma chave de Produção Real altera quantidade/refugo/operador |
| V06 | P1 | `abrir_ocorrencia_maquina` (DEFINER) não checa `producao_real_ocorrencias` | X02 | 0 | Cria parada de máquina e indisponibilidade na Escala (medido: +1 indisponibilidade) |
| V07 | P1 | Ocorrências e paradas graváveis por qualquer ativo; ocorrência pode ser **excluída** | D12–D14 | 2 (excluir) | Apaga/edita o registro de paradas (minutos de parada, valor de produção não realizada) |
| V08 | P1 | INSERT direto de apontamento sem chave | D15 | 0 | Produção fictícia sem passar pelas validações da RPC |
| V09 | P1 | Ausência gravável direto sem `ausencias_funcionarios` (a RPC recusa o mesmo usuário) | D18 | 1 | Falta/atraso fictício; alimenta a Escala (gatilho `escala_trg_ausencia`) |
| V10 | P1 | Históricos de apontamento/ausência aceitam autor de outra pessoa | D19, D20 | 2 (+admins) | Trilha de auditoria falsificável |
| V11 | P1 | `auditoria.quem` é texto livre vindo do navegador | V11 | 2 | Grava "Administrador do sistema concedeu…" em nome de outro |
| V12 | P1 | `calcular_custo_hora_operacao_vigente` / `calcular_valor_atribuido_operacao` (DEFINER) sem checagem nenhuma | X04, X05, V12b | 0 fora do tolerado | Inativo/sem cadastro/sem chave obtém custo/hora; recompõe o total de folha + custos fixos |
| V13 | P2 | 8 views de fechamento/WIP sem `security_invoker` (GRANT a authenticated em `20261110100000:558`) | L07–L09 | 0 | Inativo/sem cadastro leem estado de fechamento, contagens físicas, erros de WIP, autor (uuid) |
| V14 | P2 | Categorias/operações/motivos graváveis por qualquer ativo | D08–D11 | 2 | Poluição/renomeação de catálogos usados em custos e paradas |
| V15 | P2 | Preço de venda legível sem chave (`produtos_select` e `previsao_itens` = ativo) | L04, L05 | 2 (L05) | Exposição comercial; **não coberto pela proposta** (ver 8.3) |

Efeito na fila da Escala medido hoje: 0 eventos (operação manual **ligada** — os gatilhos existem e enfileiram quando a escala automática estiver ativa); +1 indisponibilidade de recurso pela ocorrência aberta sem chave.

### 4.2 Riscos potenciais (provados no banco, não alcançáveis pela API REST hoje)

| ID | Prior. | Risco | Prova |
|---|---|---|---|
| R01 | P2 | `anon` e `authenticated` têm **TRUNCATE** (ignora RLS) em 48–50 tabelas/views (default privileges `Dxt`); o PostgREST não expõe TRUNCATE, mas qualquer função futura com SQL dinâmico invoker, ou um erro de configuração, vira apagamento total | R01 (TRUNCATE auditoria como anon, desfeito) |
| R02 | P2 | `anon` tem EXECUTE em 34 funções do `public` (inclui `upsert_previsao_semana`) | R02 |
| R03 | P2 | Um admin pode rebaixar **todos** os admins (proteção do último admin só na UI, `SittechApp.tsx:255-297`) | R03 |
| R04 | P2 | `obter_indicadores_producao` devolve custo/hora e custo operacional a quem tem só `producao_real_historico` (sem `financeiro`) — 0 contas reais hoje | leitura do código (`20260903190000:443-445`) |
| R05 | P2 | Quem tem Apontamento/Realizados (as 2 contas reais) ainda consegue UPDATE direto em `apontamentos_producao` sem gravar `apontamento_producao_historico` (só `registro_versoes`) — o módulo é deles, mas a trilha detalhada fica de fora | D16 com `comum` = permitido pela proposta (fase 2) |

### 4.3 Configuração intencional (com evidência)

| Item | Evidência |
|---|---|
| `funcionarios_elegibilidade` (id/nome/ativo, sem salário) legível por qualquer ativo; inativo vê 0 | `20260902190000:97` "view de leitura mínima" para dropdowns de operador; filtro por `auth.uid()` ativo |
| Qualquer ativo insere em `auditoria` (eventos de login/ação) | `useAuthSession.ts:163`; a proposta mantém o INSERT, só carimba o autor |
| `/api/escala/processar` aceita qualquer ativo | comentário da rota: sem parâmetros, idempotente, usa service_role |
| Leitura de cadastros (produtos, máquinas, roteiro, períodos, previsão) por qualquer ativo | telas operacionais dependem; `permissoes.md` §3 |
| Janela de reabertura do fechamento vale para qualquer usuário autorizado | regra documentada na função (Fase 0, achado 9) |
| Chaves `usuarios`/`auditoria` só dão SELECT | `20260902190000:193,202` |
| RPCs `wip_*`, `escala_fechamento_*`, `escala_aplicar_*` só service_role | **verificado** agora: sem EXECUTE para authenticated (antes "INFERIDO") |
| Tabelas `escala_*`/`wip_*` só leitura para o navegador | verificado (só SELECT) |

### 4.4 Não verificado (fora do banco)

- **Auth do Supabase em PROD**: se o cadastro público estiver aberto (`supabase/config.toml` local tem `enable_signup = true`), qualquer pessoa cria uma conta e vira `authenticated` sem linha em `usuarios` — exatamente o perfil `estranho`, que hoje lê custo/hora (V12) e as views (V13). Também: usuário **desativado** em `usuarios` continua com conta de Auth válida e consegue token (a recusa é só na tela, `useAuthSession.ts:57`); no banco ele é barrado por `is_usuario_ativo()`, exceto em V12/V13.
- **Storage** (`produtos-imagens`): o isolado não tem as políticas de `storage` (0 linhas); a regra está na migration `20261201110000:20-29` (exige `produtos`), não medida.
- **GRANTs de PROD**: o isolado é restauração do backup; conferir em PROD (só leitura) que TRUNCATE/EXECUTE de anon são iguais antes de implantar.
- **Rotas Node em execução**: revisadas por leitura (seção 5), não exercitadas.

## 5. APIs Node (`src/app/api/**`, 22 rotas)

- Todas leem o Bearer token e validam com `auth.getUser` (cliente service_role usado **só** para validar o token, `supabase-admin.ts:30`, `features/intelligence/auth.ts:31`); o perfil e as permissões são lidos **com o cliente do próprio usuário** (RLS normal) e exigem `ativo`.
- Escrita com service_role só depois da checagem de chave: `escala/gerar`, `reprocessar` (`escala_producao`), `relatorios*` (`escala_relatorios`), `wip` POST (`escala_wip_confirmar`, em `wipServico.ts`), `fechamento/*` (`escala_fechamento`/`_excecao`), `push/notify-ocorrencia` (`producao_real_ocorrencias`), `admin/usuarios` e `reset-senha` (admin ativo, `verificarAdminAutenticado`).
- Workers (`escala/drenar`, `gerar-semana`): `CRON_SECRET`/token do agendador.
- `escala/processar`: qualquer ativo, por desenho (4.3).
- Conclusão: **nenhuma lacuna encontrada nas APIs**; as brechas estão no acesso direto do navegador ao banco (PostgREST), que não passa por elas.

## 6. Proposta de correção (`proposta-correcao.sql`)

Princípio: o banco exige, na gravação, **a mesma chave que a tela já exige**. Nenhuma regra de negócio, RPC ou dado muda; admin continua passando em tudo; service_role e jobs internos (sem JWT) não são afetados.

| Bloco | O que faz | Fecha |
|---|---|---|
| 0 | `autz_contexto_interno()`, `autz_tem(variadic chaves)`, `autz_exigir(contexto, variadic chaves)` — reaproveitam `is_admin`/`has_permissao`; recusa com código 42501 e mensagem `AUTZ_SEM_PERMISSAO: …` / `AUTZ_INATIVO: …` | — |
| 1 | 18 tabelas: leitura continua "ativo"; INSERT/UPDATE/DELETE exigem a chave do módulo (roteiro→`produtos`; `previsao_*`→`previsao`; períodos→`custo_hora`; dias úteis→`custo_hora`/`capacidade`; categorias→`financeiro`/`custo_hora`; operações→`produtos`/`maquinas`/`funcionarios`/`custo_hora`; motivos→admin; ocorrências→`producao_real_ocorrencias` (excluir: admin); paradas→chaves de Produção Real; apontamentos: lançar→`producao_real_apontamento`, corrigir→apontamento/realizados, **excluir→`producao_real_historico`** (igual à RPC); ausências→`ausencias_funcionarios`) | V01–V04, V07–V09, V14 |
| 2 | Históricos de apontamento/ausência: só com a chave e `alterado_por` = usuário logado | V10 |
| 3 | Gatilho em `auditoria`: `quem` e `quando` carimbados pelo banco a partir do JWT | V11 |
| 4 | Invólucro com checagem nas 4 RPCs DEFINER (`abrir_ocorrencia_maquina`, `editar_apontamento_producao`, `calcular_custo_hora_operacao_vigente`, `calcular_valor_atribuido_operacao`); o corpo original vira `<nome>__nucleo`, intocado, sem EXECUTE para o navegador | V05, V06, V12 |
| 5 | `security_invoker` nas 8 views de fechamento/WIP | V13 |
| 6 | anon sem EXECUTE em nenhuma função do `public` | R02 |
| 7 | anon/authenticated sem TRUNCATE/REFERENCES/TRIGGER + default privileges | R01 |

## 7. Validação (executada em 01/12/2026, `executar.ps1`)

| Grupo | Arquivo | Resultado |
|---|---|---|
| A — provas de vulnerabilidade (estado atual) | `01_provas_vulnerabilidade.test.sql` | APROVADO — 23 asserts (15 vulnerabilidades + 3 riscos + pré-condições) reproduzidos |
| B — proposta fecha brechas e mantém legítimos | `02_proposta_fecha_brechas.test.sql` | APROVADO — 16 asserts; 127/127 acessos esperados continuam; 0 células "mais restritivo" |
| B — reversão | `03_proposta_reversao.test.sql` | APROVADO — proposta muda 347 itens do catálogo; proposta + reversão = catálogo idêntico (políticas, privilégios efetivos de anon/authenticated/service_role, funções, views, gatilhos, default ACL) |
| C — regressão Fase 0 + proposta | `01_perfis` … `11_fluxo_funcionario` (11 arquivos) | 11/11 APROVADO — todos os fluxos legítimos (produto+roteiro, apontamento retroativo/tempo real/sem produção/editar/excluir, previsão, ocorrência, regularização, fechamento/reabertura, ausência, escala, funcionário) passam |
| C — golden master de leitura + proposta | `90_golden_master.sql` | APROVADO — idêntico à referência da Fase 0 |

Os asserts `ACHADO-BASE` da Fase 0 (que documentavam brechas): **10 fechados**, 3 continuam (fora do escopo de autorização: bug do gatilho de `jornada_oficial_ausencias`; `funcionarios_elegibilidade` intencional; falta de auditoria em produto/roteiro). 2 recusas (sem_perm no apontamento, inativo na ocorrência) **continuam recusadas**, só que com a mensagem nova `AUTZ_*`. Na matriz RLS da Fase 0 só mudaram células de **gravação** de não-admin (lista em `supabase/tests/seguranca/saida/regressao/rls_matriz_diferencas.txt`); nenhuma leitura e nenhuma célula de admin mudou.

Banco isolado antes = depois: `apontamentos_producao=6587 produtos=20 previsao_itens=162 ocorrencias_maquina=11 auditoria=16 usuarios=5 funcionarios_ativos=14 escala_producao_eventos=340 escala_recurso_indisponivel=5 registro_versoes=3188 ausencias=55 previsao_encerramentos=1 md5_apontamentos=ab1c3b6a…` — **inalterado**.

## 8. Impacto na operação e riscos de implantação

### 8.1 Quem perde o quê
- **Admins (3)**: nada.
- **As 2 contas operacionais reais**: perdem só o que a tela delas já não oferece (gravar previsão, roteiro, turnos, dias úteis, catálogos; excluir apontamento/ocorrência direto; `comum2` gravar ausência direto). Os fluxos que elas usam (Painel, Apontamentos realizados, ocorrências, ausências de `comum`, fechamento de `comum2`) passaram na regressão.
- **Futuras contas de um módulo só** (ex.: só Previsão): passam a ver só o próprio módulo gravável — o objetivo.

### 8.2 Telas que gravam direto e passam a depender da chave (conferir no Preview)
| Arquivo | Grava | Chave exigida pela proposta |
|---|---|---|
| `src/hooks/useCadastrosBase.ts:79` (`categorias.insert`) — custos no `SittechApp.tsx:420/454` | categorias | financeiro ou custo_hora |
| `src/hooks/useCadastrosBase.ts:93` (`operacoes.insert`) — `ProdutosPage.tsx:162`, `MaquinasPage.tsx:105`, `SittechApp.tsx:545/948` | operações | produtos, maquinas, funcionarios ou custo_hora |
| `src/hooks/useCadastrosBase.ts:104` (`periodos.update`) — `CustoHoraPage.tsx:223/230` | períodos | custo_hora |
| `src/hooks/useCadastrosBase.ts:122` (`configuracoes_empresa.update`) — `CustoHoraPage.tsx:243`, `CapacidadeSemanalPage.tsx:447` | dias úteis | custo_hora ou capacidade |
| `src/hooks/useProdutos.ts:84/97` + RPC `atualizar_produto_com_roteiro` (`useProdutos.ts:216`) | roteiro | produtos |
| `src/hooks/usePrevisoes.ts:166` (`upsert_previsao_semana`) | previsão | previsao |
| `src/features/producao-real/ResumoApontamentoModal.tsx:158` (`editar_apontamento_producao`) | apontamento | apontamento, realizados ou histórico |
| `src/features/producao-real/AbrirOcorrenciaModal.tsx:101`, `EncerrarOcorrenciaModal.tsx:44` | ocorrência/paradas | producao_real_ocorrencias |
| `src/features/producao-real/ApontamentoModal.tsx:93/105`, `SemProducaoModal.tsx:61/69` (invoker; chamam custo/hora internamente) | apontamento | producao_real_apontamento |
| `src/hooks/useAuthSession.ts:163` (`auditoria.insert`) | auditoria | qualquer ativo (o texto de "quem" passa a ser o nome do cadastro, não o que o navegador mandar) |

### 8.3 Riscos e o que a proposta NÃO resolve
1. **Mensagens de erro novas** (`AUTZ_SEM_PERMISSAO…`, "new row violates row-level security") podem aparecer cruas num toast se alguma tela não esconde o botão; um usuário sem Apontamento que forçar o lançamento verá "…consultar custo por hora" (o primeiro ponto que barra). Recomendado: invólucro também nas RPCs de lançamento para a mensagem ficar clara (ajuste pequeno, fase 2).
2. **Preço de venda (V15/L04–L05)**: continua legível por qualquer ativo — o snapshot do apontamento lê `produtos.valor_unitario` como o usuário. Correção exige refatorar o lançamento (RPC DEFINER) e trocar a leitura da previsão por view/RPC. Fase 3.
3. **Custo/hora para Produção Real (tolerado)**: as 2 contas reais continuam obtendo custo/hora (necessário ao snapshot). Hoje há 1 operação com funcionários ativos, então não se isola salário individual, mas o total é derivável. Fase 2: calcular o snapshot dentro de função DEFINER e revogar EXECUTE das `calcular_*`.
4. **R05**: UPDATE direto por quem tem o módulo segue sem `apontamento_producao_historico`. Fase 2: tornar `registrar_*`/`editar_apontamento_sem_producao`/`excluir_*` DEFINER com checagem e revogar INSERT/UPDATE/DELETE direto de `apontamentos_producao`.
5. **Auth**: desabilitar cadastro público e banir no Auth quem for desativado (fora do SQL). Proteção do último admin no banco (R03) e `financeiro` em `obter_indicadores_producao` (R04) ficam para a fase 2.
6. A proposta foi validada contra a cópia restaurada; **DEV pode estar defasado/pausado** — validar a migration no DEV antes do Preview.

## 9. Plano de implantação (cada etapa reversível em segundos, sem mexer em dados)

| Etapa | Conteúdo | Risco | Validação | Reversão |
|---|---|---|---|---|
| 0 | Conferência em PROD **só leitura**: GRANTs (TRUNCATE/EXECUTE de anon), políticas e Auth (cadastro público, contas desativadas) iguais ao isolado | nenhum | comparar com a seção 4 | — |
| 1 | Blocos 5, 6, 7 (views `security_invoker`, anon sem EXECUTE, sem TRUNCATE) | muito baixo — navegador não usa | `executar.ps1` + smoke test no Preview (Painel, Escala TV, página pública de verificação de relatório) | trechos 5–7 de `proposta-reversao.sql` |
| 2 | Blocos 0, 3, 4 (auxiliares, auditoria carimbada, invólucros das 4 RPCs) | baixo | lançar, editar, abrir/encerrar ocorrência com conta tipo `comum`; login (linha de auditoria com o nome certo) | trechos 0, 3, 4 |
| 3 | Blocos 1 e 2 (RLS de escrita por módulo, autor nos históricos) | médio — muda gravação de 20 tabelas | roteiro completo da seção 8.2 com admin e com conta operacional no Preview; em PROD fora do turno, acompanhar 48 h os erros 42501/`AUTZ_` nos logs do Postgres | trechos 1 e 2 (recria as políticas originais literalmente) |
| 4 (fase 2) | Itens 8.3-1, 3, 4, 5 | — | nova rodada destes testes | — |

Em toda etapa: migration nova em `supabase/migrations/` copiada da proposta (sem a trava do topo), PR revisado, DEV → Preview → PROD com autorização explícita. A reversão já está escrita e testada (`03_proposta_reversao.test.sql`).

## 10. Como reproduzir

```powershell
# a partir do worktree; só conecta no banco isolado (WSL, socket /tmp, porta 55432)
.\supabase\tests\seguranca\executar.ps1
```
Saída: tabela APROVADO/REPROVADO por grupo (A provas, B proposta/reversão, C regressão), contagens antes/depois e o CSV da matriz regenerado. Logs em `supabase/tests/seguranca/saida/` (gerados; sem nomes, UUIDs encurtados, valores monetários ocultos). Quando a correção estiver em produção, o grupo A passa a REPROVAR — é o sinal de que as brechas fecharam.
