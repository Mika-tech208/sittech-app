# Segurança — acompanhamento, plano final da V15 e riscos remanescentes (02/12/2026)

## 1. Acompanhamento no próximo turno (sem alterar dados, sem ampliar permissões)

**Durante o turno, 3 vezes (≈09:00, 13:30, 16:30):**
1. Rodar `powershell -File C:\dev\ferramentas\acompanhar-autorizacao.ps1` (somente leitura). Ele compara hoje × média dos 5 dias úteis anteriores em:
   - lançamentos;
   - edições e exclusões;
   - ocorrências;
   - ausências;
   - eventos da escala com erro.
2. Conferir os erros de permissão no painel do Supabase de produção: *Logs → Postgres*, buscando `42501`, `AUTZ_` e `row-level security`.
3. Perguntar à supervisão se alguma tela mostrou "permissão negada" e registrar a tela, o perfil e a hora.

**Referência do dia anterior (02/12, antes das etapas 2 e 3):** 132 lançamentos (média 130,4) e 2 edições/exclusões (média 3,0).

| Sinal | Ação |
|---|---|
| Lançamentos ≥ 70% da média e nenhum `42501`/`AUTZ_` vindo de perfil legítimo | Seguir; repetir no horário seguinte |
| Erro isolado numa tela específica com perfil legítimo | Anotar e corrigir a tela ou a política em PR próprio; **não ampliar permissão às pressas** |
| Fluxo crítico parado (lançamentos caem para ~0, ou o apontamento falha para todos) | Reverter a **etapa 3** (`supabase/rollbacks/20261202185100_seguranca_etapa3_rls_por_modulo.sql`, transação única, segundos). Se persistir, reverter também a **etapa 2** (`…185000…`). Dados não são tocados. A reversão exige ação autorizada |

**Backups disponíveis:**
- `antes-etapas2-3-seguranca-20261202-1849`;
- `antes-etapa1-seguranca-20261202-1434`;
- `fase0-precision-ui-20261201-0943`.

## 2. V15 — plano final de publicação (não publicar sem autorização)

| Passo | O que | Testes já feitos | Dependência | Backup | Reversão |
|---|---|---|---|---|---|
| 1. Banco: views e funções protegidas | Blocos A–D + views de `v15-proposta.sql`: lançamento como DEFINER com checagem, views de preço filtradas por `pode_ver_preco_venda()`. **A coluna continua legível** | 17/17 no isolado; valor gravado idêntico (md5); desempenho igual ou melhor | Etapas 1–3 em PROD ✅ | `pg_dump` antes | Trechos correspondentes de `v15-reversao.sql` (catálogo idêntico) |
| 2. Interface adaptada | Deploy da branch `feat/v15-preco-protegido` (lê o preço pelas views; quem não pode ver recebe 0 com a marca "oculto"; telas que gravam não zeram o preço) | e2e 36/36 com views + coluna legível; operador sem preço em 116 respostas; admin idêntico | Passo 1 (o front também funciona sem as views) | — | Instant Rollback da Vercel |
| 3. Revogação do acesso direto | Revogar a leitura de `valor_unitario` (coluna) de quem não pode ver | Telas OK com o V15 completo | Passos 1 e 2 **no ar e estáveis 1 turno** | `pg_dump` antes | GRANT de volta da coluna (trecho de `v15-reversao.sql`) |

**Antes do passo 3:**
- ajustar o harness de testes (`select=id` e leitura do histórico de outra forma; hoje 2 testes do próprio harness leem a coluna);
- decidir se perfis sem preço que veem R$ (só capacidade ou custo/hora; 0 contas hoje) devem ter a coluna R$ oculta;
- conferir `simular-cobertura`.

**Janela:** fora do turno, como nas etapas 2 e 3.

## 3. Riscos remanescentes

| # | Risco | Classe | Exposição hoje | Proposta (futura, em PR próprio) |
|---|---|---|---|---|
| R1 | **Alteração direta de apontamento sem histórico detalhado**: quem tem o módulo de Apontamento ainda pode dar UPDATE direto na tabela, sem passar pela RPC que grava o histórico | **Médio** (integridade/rastreabilidade) | 2 contas operacionais (ambas legítimas; a tela usa a RPC) | Tornar `registrar_*`, `editar_*` e `excluir_*` SECURITY DEFINER com checagem e **revogar INSERT/UPDATE/DELETE direto** em `apontamentos_producao`. Encaixa junto do passo 1 da V15, que já transforma essas funções |
| R2 | **(03/12: migration independente pronta e testada em `sec/r2-custos-historico`, decisão de negócio pendente; ver `v15-publicacao-resultados.md` §6)** **Custos para quem tem "histórico" sem Financeiro**: `obter_indicadores_producao` devolve custo/hora e custo operacional | **Baixo-médio** (confidencialidade) | 0 contas com histórico sem Financeiro hoje | Dentro da função, zerar ou omitir os campos de custo quando `not (is_admin() or has_permissao('financeiro'))`; a tela já trata ausência |
| R3 | **Último administrador protegido só na tela**: um admin pode rebaixar todos os admins pelo banco | **Baixo** (disponibilidade administrativa; exige conta admin) | 3 admins ativos | Gatilho em `usuarios` que recusa desativar ou rebaixar o último admin ativo |

Ordem sugerida, depois da V15: R1 (junto da V15) → R2 → R3. Cada uma com teste no isolado e reversão.

## Acompanhamento de segurança — 03/12 09:18
Atividade normal: 22 lançamentos (1 período), último às 08:50, 0 erros na Escala. Logs do Postgres (última hora): 0 "permission denied", 0 "AUTZ".
