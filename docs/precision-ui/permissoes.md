# Mapa de permissões — Sittech Gestão (linha de base)

Base: branch `chore/precision-ui-fase0` = produção, commit `a414a62` (01/12/2026).
Fonte: leitura estática do código e das 109 migrations (`supabase/migrations`). Nenhum banco foi consultado.
Teste que congela este mapa: `src/__linha_de_base__/permissoes.baseline.test.ts` (+ `__snapshots__/`).

Legenda: **VERIFICADO** = lido no código/migration; **INFERIDO** = dedução (estado real do banco não consultado: GRANTs aplicados por SQL dinâmico, triggers, dados).

---

## 1. Perfis

| Perfil | Como é definido | Regra | Status |
|---|---|---|---|
| **Administrador** | `usuarios.papel = 'admin'` e `ativo = true` | Passa em toda checagem sem linhas em `usuario_permissoes`: TS `temPermissao` (`src/lib/permissoes.ts:103-110`), SQL `is_admin()` (`20260901201137_rls_policies.sql:48`) e `has_permissao()` = `is_admin() or ...` (`20260902190000_permissoes_por_usuario.sql:78`). Únicas ações exclusivas de admin: gerenciar usuários, importar dados, desativar/reativar/unificar funcionário, parâmetros da Escala, reabrir produto encerrado na Previsão, configurar relatório automático. | VERIFICADO |
| **Usuário** | `papel = 'usuario'` + N chaves em `usuario_permissoes` | Tem exatamente as chaves marcadas, sem hierarquia (uma chave nunca implica outra). Usuário inativo = sem acesso (login recusado em `useAuthSession.ts:57`; `is_usuario_ativo()`/`has_permissao()` exigem `ativo = true`). | VERIFICADO |
| **Supervisão de produção** (atalho, não é papel) | `PRESET_SUPERVISAO_PRODUCAO` (`permissoes.ts:93-97`) | Marca `producao_real_apontamento`, `producao_real_apontamentos_realizados`, `ausencias_funcionarios`. | VERIFICADO |
| Sem sessão / público | — | Só `/relatorios/escala/verificar/[id]` (página pública de QR, só metadados) e as rotas de worker com segredo. `/dev/*` responde `notFound()` em produção. | VERIFICADO |

Não existe papel além de `admin`/`usuario` (o tipo TS e o CHECK do banco só aceitam esses dois). VERIFICADO.

## 2. Chaves de permissão (20)

| Chave | Significado (rótulo do formulário) |
|---|---|
| `previsao` | Previsão semanal (ver/editar previsão, encerrar produto) |
| `capacidade` | Capacidade semanal (tela) |
| `producao_real_apontamento` | Produção Real — Apontamento (painel de lançamento) |
| `producao_real_apontamentos_realizados` | Apontamentos realizados (lista, editar, converter "sem produção") |
| `producao_real_historico` | Histórico: Visão geral, Produtividade, Funcionários, Desvios, Paradas, Intelligence; excluir apontamento |
| `producao_real_ocorrencias` | Ocorrências de máquina (abrir/encerrar parada, push) |
| `ausencias_funcionarios` | Faltas e ausências (incl. atraso em aberto) |
| `escala_producao` | Escala de Produção (ver e operar: gerar, trocar, bloquear recurso) |
| `escala_producao_tv` | Escala — modo TV, somente leitura |
| `escala_wip_confirmar` | Confirmar/ajustar estoque intermediário (WIP) |
| `escala_relatorios` | Relatórios semanais em PDF (gerar, consultar, baixar) |
| `escala_fechamento` | Fechar período (apontamentos + contagem física + nova programação); reabrir período |
| `escala_fechamento_excecao` | Fechar SEM contagem (emergência), regularização histórica |
| `produtos` | Cadastro de produtos (+ fotos) |
| `maquinas` | Cadastro de máquinas |
| `funcionarios` | Cadastro de funcionários e seus custos |
| `financeiro` | Custos mensais, faturamento, análise de faturamento, meta semanal (R$), resumo econômico na Intelligence |
| `custo_hora` | Custo por hora (custos fixos e de funcionários) |
| `usuarios` | **Só concede SELECT em `usuarios` na RLS**; nenhuma tela usa (a aba Usuários é exclusiva de admin) |
| `auditoria` | **Só concede SELECT em `auditoria` na RLS**; a leitura na UI está dentro da aba Usuários (admin) |

Catálogo único: `src/lib/permissoes.ts:6-80`. CHECK do banco ampliado por 7 migrations (lista congelada no teste). VERIFICADO.

---

## 3. Matriz perfil × módulo × ação

Célula = chave exigida para um **usuário comum** (admin sempre pode). "ativo" = qualquer usuário ativo, sem chave. Onde UI e servidor divergem, aparece `UI: x / BD: y`.

| Módulo | Ver | Editar / lançar | Excluir / desativar | Relatórios | Valores financeiros | Admin-only |
|---|---|---|---|---|---|---|
| Início (dashboard `/`) | sem guarda na UI; dados financeiros vazios por RLS sem `financeiro` | — | — | — | `financeiro` (RLS) | — |
| Custos mensais / Faturamento / Análise (`/?aba=custos|faturamento|bi`) | UI: só Sidebar (`financeiro`) / BD: `financeiro` | `financeiro` (+`custo_hora` em `fixed_costs`) | idem | — | `financeiro` | — |
| Custo por hora (`/custo-hora`) | `custo_hora` | `custo_hora` (BD: `fixed_costs` e `funcionario_custos`) | idem | — | `custo_hora` | — |
| Funcionários – cadastro (`/?aba=funcionarios`) | UI: Sidebar `funcionarios` / BD: `funcionarios` ou `custo_hora` | idem | desativar/reativar/unificar/remover vazio: **admin** (UI + RPC) | — | custos: `funcionarios` ou `custo_hora` | sim |
| Produtos (`/produtos`) | UI: `produtos` / BD: **ativo** | `produtos` (tabela + storage de fotos) | `produtos` | — | `valor_unitario` legível por **ativo** | — |
| Roteiro do produto (`roteiro_etapas`) | ativo | UI: `produtos` / BD: **ativo** | **ativo** | — | — | — |
| Máquinas (`/maquinas`) | UI: `maquinas` / BD: ativo | `maquinas` | `maquinas` | — | — | — |
| Categorias, operações, períodos, configurações da empresa | ativo | **ativo** | **ativo** | — | `configuracoes_empresa` (dias úteis → base do custo-hora) | — |
| Previsão (`/previsao`) | UI: `previsao` / BD: **ativo** | UI: `previsao` / BD: **ativo** (`upsert_previsao_semana` é invoker) | encerrar produto: `previsao` (RPC); reabrir: **admin** | `obter_realizado/apontado_real_previsao_por_semana`: `previsao` | `previsao_itens.valor_unitario` legível/gravável por **ativo** | reabrir |
| Capacidade (`/capacidade`) | `capacidade` (só UI) | — | — | — | — | — |
| Estoque intermediário (WIP) | `previsao`, `escala_producao` ou `escala_wip_confirmar` (API) | `escala_wip_confirmar` (API; RPCs `wip_*` só service_role — INFERIDO) | — | — | — | — |
| Escala de Produção (`/escala-producao`) | `escala_producao` | gerar/reprocessar: `escala_producao` (API); trocar/bloquear/liberar: `escala_pode_operar()` = `escala_producao` | — | `escala_relatorios` | — | parâmetros (`escala_parametros`): admin |
| Escala TV | `escala_producao_tv` ou `escala_producao` | — | — | — | — | — |
| Relatórios PDF (`/relatorios`) | `escala_relatorios` | gerar: `escala_relatorios` | — | `escala_relatorios` | — | config. automática: admin |
| Apontamento (`/producao-real`) | `producao_real_apontamento` | UI: `producao_real_apontamento` / BD: **ativo** (insert/update/delete em `apontamentos_producao`) | UI: idem / BD: **ativo** (DELETE direto) | — | snapshot de valores no apontamento (INFERIDO) | — |
| Fechar período | `escala_fechamento` (API + `registrar_apontamentos_fechamento`) | `escala_fechamento`; sem contagem: `escala_fechamento_excecao` | reabrir: `escala_fechamento` | — | — | — |
| Apontamentos realizados | `producao_real_apontamentos_realizados` | editar: UI idem / BD: **ativo** (`editar_apontamento_*` sem checagem); converter: `producao_real_apontamentos_realizados` (RPC) | `excluir_apontamento_producao`: `producao_real_historico` | — | — | regularização histórica: `escala_fechamento_excecao` |
| Histórico (visão geral, produtividade, funcionários, desvios, paradas) | `producao_real_historico` (UI + RPCs `obter_*`) | — | — | `producao_real_historico` | **custos/hora e custo operacional retornados sem exigir `financeiro`** (`obter_indicadores_producao`) | — |
| Validação da previsão | `previsao` **e** `producao_real_historico` | — | — | idem | — | — |
| Ocorrências de máquina | UI: `producao_real_ocorrencias` / BD: **ativo** | BD: **ativo** (`ocorrencias_maquina`, `apontamento_paradas`, `motivos_parada`) | **ativo** | — | — | — |
| Faltas e ausências | `ausencias_funcionarios` (UI + SELECT RLS) | RPCs: `ausencias_funcionarios`; INSERT/UPDATE direto: **ativo** | — | — | — | jornada oficial: admin |
| Intelligence (chat) | UI: `producao_real_historico`; API: ativo; cada tool exige suas chaves | — | — | — | `get_economic_summary`: `financeiro` + `producao_real_historico` | log: admin |
| Usuários / Importar dados | admin (UI) / `usuarios` (só SELECT na RLS) | criar e reset de senha: admin (API service_role); editar nome/papel/ativo: admin (RLS) | não existe exclusão (só desativar) | auditoria: admin ou `auditoria` (RLS) | — | sim |

**Modo privado ("Ocultar valores")**: só visual — `formatBRL` devolve `R$ ••••` no navegador (`src/lib/format.ts:13`); os valores continuam vindo na resposta. VERIFICADO.

---

## 4. Chave → UI → API → RPC/RLS

Formato `arquivo:linha`. Sidebar = `src/components/shell/Sidebar.tsx`. Migrations abreviadas pelo prefixo de data.

| Chave | UI (guarda de página / Sidebar / ação) | API (`src/app/api`) | RPC / RLS | Status |
|---|---|---|---|---|
| `financeiro` | Sidebar:170,190,315 (custos, faturamento, BI, meta); legado redireciona Início `SittechApp.tsx:169` | — (tool `get_economic_summary` `getEconomicSummary.ts:88`) | RLS `faturamentos`, `receitas`, `variable_entries` (`20260902190000`:168-183), `fixed_costs` (:162) | VERIFICADO |
| `custo_hora` | `CustoHoraPage.tsx:140` (AcessoNegado); Sidebar:182 | — | RLS `fixed_costs`, `funcionario_custos`, `funcionarios` (`20261021100000`:48-54) | VERIFICADO |
| `funcionarios` | Sidebar:173 (aba legado, **sem guarda na aba**) | — | RLS `funcionarios`, `funcionario_custos` | VERIFICADO |
| `produtos` | `ProdutosPage.tsx:241`; Sidebar:176 | — | RLS `produtos_admin_write` (`20260902190000`:123); storage `produtos-imagens` (`20261201110000`:20-29) | VERIFICADO |
| `maquinas` | `MaquinasPage.tsx:175`; Sidebar:179 | — | RLS `maquinas_admin_write` (`20260902190000`:131) | VERIFICADO |
| `previsao` | `PrevisaoSemanalPage.tsx:396`, encerrar :681; Sidebar:215; validação `ValidacaoPrevisaoPage.tsx:146` | `simular-cobertura/route.ts:24` (ou `escala_producao`); WIP leitura `wipServico.ts:26` | `obter_realizado_previsao_por_semana`, `obter_apontado_real_previsao_por_semana`, `previsao_produto_encerrar`, `produto_unico_unificar/separar_previsao`, `tv_metas_producao` | VERIFICADO |
| `capacidade` | `CapacidadeSemanalPage.tsx:188`; Sidebar:218 | — | nenhuma (só UI) | VERIFICADO |
| `producao_real_apontamento` | `ProducaoRealPainelPage.tsx:365`; Sidebar:259 | fechamento estado/selo (`http.ts:131,144`), postos (`httpPostos.ts:18`) | SELECT `apontamentos_producao` (`20260908180000`:55), `escala_fechamento_plano`, `registrar_apontamentos_fechamento` | VERIFICADO |
| `producao_real_apontamentos_realizados` | `ApontamentosRealizadosPage.tsx:180`, converter :381; Painel:710; Sidebar:262 | — | SELECT `apontamentos_producao`; `converter_apontamento_sem_producao_para_producao` (`20260917120000`:38) | VERIFICADO |
| `producao_real_historico` | Visão geral :152, Indicadores :250, Funcionários :165, Desvios :161, Paradas :232; `IntelligenceTrigger.tsx:21`; `/dev/intelligence` | chat: por tool (`tools/index.ts:38`) | `obter_indicadores_producao`, `obter_paradas_producao`, `obter_trechos_ocorrencia_sem_apontamento`, `excluir_apontamento_producao` | VERIFICADO |
| `producao_real_ocorrencias` | `ProducaoRealPainelPage.tsx:395` (botões de ocorrência) | `push/notify-ocorrencia/route.ts:75` | SELECT `apontamentos_producao`; **nenhuma checagem na escrita de ocorrências** | VERIFICADO |
| `ausencias_funcionarios` | `AusenciasPage.tsx:205`; Sidebar:283 | — | SELECT `ausencias_funcionarios`/histórico (`20261005100000`:184,199); RPCs registrar/editar/atraso (`20261028100000`:156,213) | VERIFICADO |
| `escala_producao` | `EscalaProducaoPage.tsx:63` (+AcessoNegado :215); TV `EscalaTvPage.tsx:16`; Sidebar:235 | `gerar/route.ts:17`, `reprocessar/route.ts:17`, `simular-cobertura:24`, WIP leitura, fechamento estado/selo | `escala_pode_operar()` (`20261020130000`:7) → trocar/bloquear/liberar; SELECT em 9 tabelas `escala_*` | VERIFICADO |
| `escala_producao_tv` | `EscalaTvPage.tsx:16`; Sidebar:238 | fechamento estado/selo | SELECT `escala_producao_dias`; `escala_tv_snapshot`, `tv_metas_producao` | VERIFICADO |
| `escala_wip_confirmar` | `EstoqueIntermediario.tsx` (somente leitura sem a chave) | `wip/route.ts` → `wipServico.ts:25-35` | nenhuma (RPCs `wip_*` só service_role, `20261023100000`:321 — INFERIDO) | VERIFICADO (API) |
| `escala_relatorios` | `RelatoriosPage.tsx:37`; `EscalaProducaoPage.tsx:64`; Sidebar:246 | `relatorios/route.ts:24,37`, `arquivo:15`, `[id]/pdf:13` | SELECT `escala_relatorios`, `_pdfs`, `_fechamentos`, `_envios`; `escala_relatorio_listar`, `escala_relatorio_arquivo` | VERIFICADO |
| `escala_fechamento` | `ProducaoRealPainelPage.tsx:166` (botão Fechar, selo, predecessor) | `fechamento/abrir|confirmar|retry|reabrir` (`http.ts:49,66,84,99`), `apontamentos` (`httpApontamentos.ts:14,30`), postos, estado, selo | `registrar_apontamentos_fechamento`; SELECT `escala_fechamento_plano` | VERIFICADO |
| `escala_fechamento_excecao` | `ProducaoRealPainelPage.tsx:168`; `ApontamentosRealizadosPage.tsx:248` | `http.ts:51,87,90` (fechar sem contagem / revisão) | `regularizacao_exigir` (`20261114110000`:7) → regularizar_*; SELECT `regularizacao_historica_datas` | VERIFICADO |
| `usuarios` | nenhuma | nenhuma | SELECT `usuarios` (`20260902190000`:193) | VERIFICADO |
| `auditoria` | nenhuma própria (aba Usuários é admin) | nenhuma | SELECT `auditoria` (`20260902190000`:202) | VERIFICADO |
| *(admin)* | Sidebar:292 (Usuários, Importar); `SittechApp.tsx:556` (`ehAdmin`), :2158 | `admin/usuarios` e `reset-senha` via `verificarAdminAutenticado` (`supabase-admin.ts:25`) | `is_admin()` em usuários, permissões, parâmetros, jornada, funcionário (desativar/reativar/unificar), relatório config | VERIFICADO |

### Rotas de API (22)

| Rota | Autenticação | Autorização |
|---|---|---|
| `admin/usuarios` POST, `admin/usuarios/[id]/reset-senha` POST | token + admin ativo | admin |
| `escala/drenar` GET/POST, `escala/gerar-semana` GET/POST | `CRON_SECRET` (comparação em tempo constante) / token do agendador | worker |
| `escala/gerar` POST, `escala/reprocessar` POST | sessão ativa | `escala_producao` |
| `escala/simular-cobertura` POST | sessão ativa | `previsao` ou `escala_producao` |
| `escala/relatorios` GET/POST, `relatorios/arquivo` GET, `relatorios/[id]/pdf` GET | sessão ativa | `escala_relatorios` |
| `escala/wip` GET / POST | sessão ativa | ver: `previsao`/`escala_producao`/`escala_wip_confirmar`; alterar: `escala_wip_confirmar` |
| `escala/fechamento/abrir|confirmar|retry|reabrir` POST, `apontamentos` GET/POST | sessão ativa | `escala_fechamento` (+ `_excecao` para sem contagem) |
| `escala/fechamento/estado|selo` GET | sessão ativa | `escala_fechamento`, `escala_producao`, `escala_producao_tv` ou `producao_real_apontamento` |
| `escala/fechamento/postos` GET | sessão ativa | `escala_fechamento` ou `producao_real_apontamento` |
| `escala/processar` POST | sessão ativa | **nenhuma chave** (por desenho: idempotente, sem parâmetros) |
| `intelligence/chat` POST | sessão ativa | por tool (`permissoesRequeridas`, todas obrigatórias) |
| `push/notify-ocorrencia` POST | sessão ativa | `producao_real_ocorrencias` |

Toda rota de API tem autenticação no servidor (teste congela). VERIFICADO.

---

## 5. Lacunas de autorização (RISCO — não corrigidas)

Ordenadas por gravidade. "Ativo" = qualquer login ativo, mesmo sem nenhuma chave, usando o client Supabase do navegador (anon key + JWT) diretamente.

1. **RISCO ALTO — Apontamentos graváveis por qualquer usuário ativo.** RLS de `apontamentos_producao` INSERT/UPDATE/DELETE = `is_usuario_ativo()` (`20260903140000`:80-89); GRANT de escrita para `authenticated` (`20260902123000`:418). `editar_apontamento_producao`/`editar_apontamento_sem_producao` são SECURITY DEFINER sem checagem de chave (gap documentado na própria migration `20260917100000`:38-49). A UI exige `producao_real_apontamento`/`_apontamentos_realizados`. Triggers de fechamento/produto único podem bloquear parte disso (INFERIDO). VERIFICADO.
2. **RISCO ALTO — Previsão gravável por qualquer usuário ativo.** `previsoes`, `previsao_itens` (inclui `valor_unitario`), `previsao_item_maquinas`, `previsao_maquinas_indisponiveis`, `previsao_item_adicional_etapa`, `previsao_equipe_semana`, `previsao_dias_produtivos`: `usuario_ativo_full_access`; `upsert_previsao_semana` é invoker com GRANT a `authenticated`. A UI exige `previsao`. Alterar a previsão dispara recálculo da Escala. VERIFICADO.
3. **RISCO ALTO — Valores financeiros sem a chave `financeiro`.** (a) `produtos.valor_unitario` legível por qualquer ativo (`produtos_select`); (b) `obter_indicadores_producao` (exige só `producao_real_historico`) retorna `custo_hora_operacao_vigente` e `custo_operacional_periodo_vigente` (`20260903190000`:443-445); (c) `calcular_valor_atribuido_operacao` é SECURITY DEFINER, GRANT a `authenticated`, sem checagem (`20260909150000`:54,140); (d) modo privado é só máscara visual. VERIFICADO.
4. **RISCO MÉDIO — Cadastros-base e roteiro graváveis por qualquer ativo.** `categorias`, `operacoes`, `periodos`, `configuracoes_empresa` (dias úteis, base do custo-hora), `roteiro_etapas`, `roteiro_etapa_maquinas`: `usuario_ativo_full_access` + GRANT CRUD (`20260901204719`:29-39). A UI só edita roteiro com `produtos`. VERIFICADO.
5. **RISCO MÉDIO — Ocorrências/paradas sem chave no banco.** `ocorrencias_maquina`, `apontamento_paradas`, `motivos_parada`: full access por qualquer ativo; UI exige `producao_real_ocorrencias`. VERIFICADO.
6. **RISCO MÉDIO — Ausências: escrita direta contorna a checagem das RPCs.** RPCs exigem `ausencias_funcionarios`, mas a RLS de INSERT/UPDATE em `ausencias_funcionarios` e INSERT no histórico é `is_usuario_ativo()` (`20261005100000`:188-203) com GRANT de insert/update. VERIFICADO.
7. **RISCO MÉDIO — Abas do monólito sem guarda própria.** `/?aba=custos|faturamento|bi|funcionarios|importar|prDadosImportados|pr*` renderizam só por `abaAtiva` (`SittechApp.tsx:1267-2141`); a proteção é o Sidebar + RLS. Os dados financeiros vêm vazios pela RLS, mas a aba "Importar dados" (backup) aparece para não-admin via URL. Só "Usuários" tem guarda (`:2152/2158`). VERIFICADO (impacto: INFERIDO).
8. **RISCO BAIXO — Proteção do "último administrador" só na UI** (`SittechApp.tsx:255-297`); a RLS `usuarios_update_admin_only` permite a um admin rebaixar/desativar o último admin. VERIFICADO.
9. **RISCO BAIXO — Chaves `usuarios` e `auditoria` incoerentes**: concedem leitura no banco, mas nenhuma tela as usa; `capacidade` e `escala_wip_confirmar` não existem no SQL (só UI/API). VERIFICADO.
10. **RISCO BAIXO — RPCs SECURITY DEFINER sem checagem interna liberadas a `authenticated`**: `fechar_atrasos_vencidos` (`20261028100000`:134), `escala_operacao_manual`, leitores de flags (`escala_wip_modo`, `produto_unico_*`, `escala_producao_real_modo*`). Majoritariamente leitura/manutenção idempotente. Outras (`wip_*`, `escala_fechamento_*`) são revogadas por SQL dinâmico (`format('revoke ...')`) — INFERIDO, conferir em PROD só leitura.
11. **INFO — `/api/escala/processar`** aceita qualquer usuário ativo (por desenho: sem parâmetros, idempotente, usa service_role).

Sem lacuna encontrada (VERIFICADO): todas as 22 rotas de API autenticam no servidor; criação de usuário/reset de senha exigem admin no servidor; fechamento, WIP, relatórios e Escala checam a chave no servidor; tabelas `escala_*` só têm SELECT para o navegador.

## 6. Limitações

- Estado real de PROD (GRANTs efetivos, policies criadas fora das migrations) não foi consultado.
- Parser de migrations do teste é estático (regex): GRANT/REVOKE dinâmicos e `alter policy` não são interpretados.
- Ações dentro do monólito legado (`SittechApp.tsx`, ~2.300 linhas) foram mapeadas por aba, não botão a botão.
