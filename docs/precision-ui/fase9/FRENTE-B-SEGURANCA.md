# Fase 9 — Frente B: segurança complementar (04/12/2026, noite)

**É preparação local.** Nada foi aplicado em PROD, DEV ou Preview. Sem push, PR, merge, deploy ou migration remota. Nenhuma flag foi ligada.
PROD foi só lido por `prod-leitura.ps1` (contagens, ACL e impressão de catálogo; sem nomes nem valores).

## 1. Objetivo

Fechar as lacunas de segurança que sobraram depois da V15-4 (aplicada em PROD em 04/12 19:36), cada uma numa branch própria a partir de `origin/main` (f10e322):

| Item | O que é | Branch / commit | Tipo |
|---|---|---|---|
| B1 R2 | custos operacionais (custo/hora, custo do período, custo unitário congelados) só para admin, Financeiro ou Custo por hora | `sec/r2-custos-historico` 7c83c9c | migration (banco) |
| B2 V15 ajustes + O1 | sem permissão, nunca mostrar custo R$ 0,00, margem 100 %, lucro/hora falso, ponto de equilíbrio zerado | `sec/v15-ajustes` bf65f6a | só tela |
| B3 WIP | `escala_wip_modo()` executável pelo `service_role` (a rota `/api/escala/wip` lê o modo errado) | `sec/wip-modo-service-role` 7195bbd | grant (banco) |
| B4 PV1 | telas legadas abertas por URL (`?aba=`) exigem a mesma permissão do menu | `sec/pv1-telas-legadas` 47f18ed | só tela |
| B5 | perfil só Custo por hora: Custos mensais sem valores; proposta O2 (escrita em custos fixos) | coberto por PV1 + proposta O2 (não aplicada) | decisão |
| B6 | perfil só Capacidade não alterna disponibilidade semanal de máquina | só análise | decisão |

Nenhum motor (Escala, Previsão, Capacidade), fórmula, critério de produção, flag, contrato de API ou dado real foi alterado. Nenhuma funcionalidade foi removida: o que muda é a exibição para quem não tem a permissão (e, em B1/B3, um privilégio de banco).

## 2. Ambiente de prova (tudo local, já desmontado)

- Banco `sittech_f9_sec_base` = cópia anonimizada `sittech_e2e_integ_modelo` + V15-4. **Impressão de catálogo idêntica à de PROD** (`esperado-prod/apos-v15-1-v15-4.txt`): 0 diferenças em 1.327 linhas. A impressão de PROD foi relida hoje ~19:45: 0 diferenças (só o BOM).
- `sittech_f9_sec_r2` = base + R2: impressão = `esperado-prod/apos-v15-1-v15-4-r2.txt`, 0 diferenças em 1.333 linhas; 8 linhas diferentes da base, todas da R2.
- `sittech_f9_sec_wip` = base + B3: impressão de catálogo igual à base (ela não cobre `service_role`); ACL conferida por `supabase/tests/seguranca_b3/impressao-b3.sql`.
- 24 identidades: `service_role`, `anon` e 22 perfis sintéticos `@e2e.invalid` (11 do modelo + 13 da Frente B, `frente-b/perfis-f9-sec.sql`).
- App local 127.0.0.1:3101 → gateway 54323 → PostgREST 54333. Ferramentas em `docs/precision-ui/fase9/frente-b/`: `criar-banco-f9-sec.sh`, `perfis-f9-sec.sql`, `sondas-api.mjs` (27 vias de API por perfil; gravações com `tx=rollback`), `pivo.mjs`, `telas.mjs` (tela por perfil: bloqueio, nº de "R$", "R$ 0,00", "—", frases de risco, valores monetários **na rede**, hash do texto), `comparar-telas.mjs`, `b3-rota.mjs`, `prod-leitura-frente-b.sql`, `proposta-o2-*.sql`. Saídas brutas (só contagens e hashes) em `frente-b/saida/`.
- Ao final: Next, gateway e PostgREST parados; bancos `sittech_f9_sec_*` apagados; `.env.development.local` gerados removidos. `sittech_isolado` não foi tocado.

## 3. Fatos de PROD (leitura, 04/12 ~19:45)

| Fato | PROD |
|---|---|
| Impressão de catálogo | = `apos-v15-1-v15-4.txt` (0 diferenças) |
| `wip_modo` | `ativo` |
| ACL de `escala_wip_modo()` | `postgres`, `authenticated` (sem `service_role`) |
| Linhas em `wip_controle` / confirmações / ajustes / saldo semanal | 0 / 0 / 0 / 0 |
| Contas ativas não-admin | 2 |
| Contas não-admin com financeiro, funcionarios, custo_hora, histórico, produtos, previsão ou capacidade | 0 |
| Contas só Capacidade | 0 |
| Contas com custo_hora sem financeiro | 0 |
| Apontamentos com custo congelado não nulo | 4.563 |
| `previsao_maquinas_indisponiveis` | 0 linhas |

**Consequência:** hoje nenhum usuário real de PROD perde ou ganha acesso com B1, B2, B4, B5 e B6 (só administradores têm as permissões em jogo, e administrador não muda). B3 muda o que **todos** que abrem a Previsão veem (ver B3).

## 4. Matriz de API (chamadas DIRETAS, token de cada perfil)

`A` = base (= PROD hoje); `**A → B**` = muda com a R2. `L` linhas, `V` valores não nulos, `403/42501` negado pelo banco, `400/P0001` negado pela regra da função, `201` gravaria (desfeito por `tx=rollback`), `string`/`num` = a função respondeu.

| via | service_role | anon | admin1 | semperm | usuario1 | usuario2 | operador-integ | capacidade-integ | previsao-integ | produtos-integ | financeiro-integ | f9-so-custo-hora | f9-so-financeiro | f9-so-funcionarios | f9-so-escala | f9-so-apontamento | f9-hist-sem-fin | f9-hist-fin | f9-hist-ch | f9-prod-ch | f9-prev-ch | f9-prod-fin | f9-fin-ch | f9-capac-prev |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| P1 produtos.valor_unitario (coluna) | L20:V20 | 401/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 |
| P2 view produtos_preco_venda | L20:V20 | 401/42501 | L20:V20 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L20:V20 | L20:V20 | L20:V20 | L0:V0 | L20:V20 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L20:V20 | L0:V0 | L20:V20 | L20:V20 | L20:V20 | L20:V20 | L20:V20 |
| C1 custos congelados (3 colunas) | 403/42501 | 401/42501 | **L6587:V12873 → 403/42501** | **L0:V0 → 403/42501** | **L6587:V12873 → 403/42501** | **L6587:V12873 → 403/42501** | **L6587:V12873 → 403/42501** | **L0:V0 → 403/42501** | **L0:V0 → 403/42501** | **L0:V0 → 403/42501** | **L0:V0 → 403/42501** | **L0:V0 → 403/42501** | **L0:V0 → 403/42501** | **L0:V0 → 403/42501** | **L0:V0 → 403/42501** | **L6587:V12873 → 403/42501** | **L6587:V12873 → 403/42501** | **L6587:V12873 → 403/42501** | **L6587:V12873 → 403/42501** | **L0:V0 → 403/42501** | **L0:V0 → 403/42501** | **L0:V0 → 403/42501** | **L0:V0 → 403/42501** | **L0:V0 → 403/42501** |
| C1b apontamentos select=* (limit 50) | 403/42501 | 401/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 |
| C1c colunas de trabalho do apontamento | 403/42501 | 401/42501 | L6587 | L0 | L6587 | L6587 | L6587 | L0 | L0 | L0 | L0 | L0 | L0 | L0 | L0 | L6587 | L6587 | L6587 | L6587 | L0 | L0 | L0 | L0 | L0 |
| C2 rpc calcular_custo_hora_operacao_vigente | 403/42501 | 401/42501 | **num → 403/42501** | 403/42501 | **num → 403/42501** | **num → 403/42501** | **num → 403/42501** | 403/42501 | 403/42501 | 403/42501 | **num → 403/42501** | **num → 403/42501** | **num → 403/42501** | **num → 403/42501** | 403/42501 | **num → 403/42501** | **num → 403/42501** | **num → 403/42501** | **num → 403/42501** | **num → 403/42501** | **num → 403/42501** | **num → 403/42501** | **num → 403/42501** | 403/42501 |
| C3 rpc obter_indicadores_producao (custos) | 403/42501 | 401/42501 | L6587:V12873 | 400/P0001 | 400/P0001 | 400/P0001 | **L6587:V12873 → L6587:V0** | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | **L6587:V12873 → L6587:V0** | L6587:V12873 | L6587:V12873 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 |
| C3b rpc obter_indicadores_producao (preço) | 403/42501 | 401/42501 | L6587:V4291 | 400/P0001 | 400/P0001 | 400/P0001 | L6587:V0 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | L6587:V0 | L6587:V4291 | L6587:V0 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 |
| C4 rpc obter_paradas_producao (custo/h) | 403/42501 | 401/42501 | L14:V12 | 400/P0001 | 400/P0001 | 400/P0001 | **L14:V12 → L14:V0** | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | **L14:V12 → L14:V0** | L14:V12 | L14:V12 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 |
| C4b rpc obter_paradas_producao (valor atrib.) | 403/42501 | 401/42501 | L14:V12 | 400/P0001 | 400/P0001 | 400/P0001 | L14:V0 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | L14:V0 | L14:V12 | L14:V0 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 | 400/P0001 |
| C5 rpc obter_paradas_producao__nucleo (R2) | **404/PGRST202 → 403/42501** | **404/PGRST202 → 401/42501** | **404/PGRST202 → 403/42501** | **404/PGRST202 → 403/42501** | **404/PGRST202 → 403/42501** | **404/PGRST202 → 403/42501** | **404/PGRST202 → 403/42501** | **404/PGRST202 → 403/42501** | **404/PGRST202 → 403/42501** | **404/PGRST202 → 403/42501** | **404/PGRST202 → 403/42501** | **404/PGRST202 → 403/42501** | **404/PGRST202 → 403/42501** | **404/PGRST202 → 403/42501** | **404/PGRST202 → 403/42501** | **404/PGRST202 → 403/42501** | **404/PGRST202 → 403/42501** | **404/PGRST202 → 403/42501** | **404/PGRST202 → 403/42501** | **404/PGRST202 → 403/42501** | **404/PGRST202 → 403/42501** | **404/PGRST202 → 403/42501** | **404/PGRST202 → 403/42501** | **404/PGRST202 → 403/42501** |
| C6 rpc obter_indicadores_producao__nucleo | 403/42501 | 401/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 |
| F1 fixed_costs.valor | 403/42501 | 401/42501 | L14:V14 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L14:V14 | L14:V14 | L14:V14 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L14:V14 | L14:V14 | L14:V14 | L14:V14 | L14:V14 | L14:V14 | L0:V0 |
| F1b variable_entries.valor | 403/42501 | 401/42501 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 |
| F2 funcionarios.salario_base | L17:V17 | 401/42501 | L17:V17 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L17:V17 | L17:V17 | L0:V0 | L17:V17 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L17:V17 | L17:V17 | L17:V17 | L0:V0 | L17:V17 | L0:V0 |
| F3 faturamentos (custos e totais) | 403/42501 | 401/42501 | L23:V46 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L23:V46 | L0:V0 | L23:V46 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L23:V46 | L0:V0 | L0:V0 | L0:V0 | L23:V46 | L23:V46 | L0:V0 |
| F4 receitas.valor | 403/42501 | 401/42501 | L106:V106 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L106:V106 | L0:V0 | L106:V106 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L106:V106 | L0:V0 | L0:V0 | L0:V0 | L106:V106 | L106:V106 | L0:V0 |
| F5 funcionario_custos.valor | 403/42501 | 401/42501 | L187:V187 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L187:V187 | L187:V187 | L0:V0 | L187:V187 | L0:V0 | L0:V0 | L0:V0 | L0:V0 | L187:V187 | L187:V187 | L187:V187 | L0:V0 | L187:V187 | L0:V0 |
| W1 INSERT fixed_costs (rollback) | 403/42501 | 401/42501 | 201 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 201 | 201 | 201 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 201 | 201 | 201 | 201 | 201 | 201 | 403/42501 |
| W2 INSERT variable_entries (rollback) | 403/42501 | 401/42501 | 201 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 201 | 403/42501 | 201 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 201 | 403/42501 | 403/42501 | 403/42501 | 201 | 201 | 403/42501 |
| W3 INSERT funcionarios (rollback) | 403/42501 | 401/42501 | 201 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 201 | 201 | 403/42501 | 201 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 201 | 201 | 201 | 403/42501 | 201 | 403/42501 |
| W4 INSERT funcionario_custos (rollback) | 403/42501 | 401/42501 | 201 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 201 | 201 | 403/42501 | 201 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 201 | 201 | 201 | 403/42501 | 201 | 403/42501 |
| W5 INSERT faturamentos (rollback) | 403/42501 | 401/42501 | 201 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 201 | 403/42501 | 201 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 201 | 403/42501 | 403/42501 | 403/42501 | 201 | 201 | 403/42501 |
| W6 INSERT receitas (rollback) | 403/42501 | 401/42501 | 201 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 201 | 403/42501 | 201 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 201 | 403/42501 | 403/42501 | 403/42501 | 201 | 201 | 403/42501 |
| W7 PATCH fixed_costs todos (rollback) | 403/42501 | 401/42501 | L14 | L0 | L0 | L0 | L0 | L0 | L0 | L0 | L14 | L14 | L14 | L0 | L0 | L0 | L0 | L14 | L14 | L14 | L14 | L14 | L14 | L0 |
| K1 rpc upsert_previsao_semana (só indisponíveis, rollback) | 403/42501 | 401/42501 | string | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | string | 403/42501 | string | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | 403/42501 | string | 403/42501 | 403/42501 | string |
| X1 rpc escala_wip_modo | 403/42501 | 401/42501 | string | string | string | string | string | string | string | string | string | string | string | string | string | string | string | string | string | string | string | string | string | string |

Leitura:
- **P1/P2** (V15-4, já em PROD): ninguém lê a coluna de preço; a view entrega preço só a admin, Produtos, Previsão e Financeiro.
- **C1/C2** (R2): ninguém mais lê os 3 custos congelados direto da tabela, nem chama `calcular_custo_hora_operacao_vigente` (o app não faz nenhuma das duas; só scripts como `postgres`).
- **C3/C4** (R2): pela RPC, histórico sem Financeiro/Custo por hora (`operador-integ`, `f9-hist-sem-fin`) passa de 12.873 → 0 valores de custo e 12 → 0 custos/hora de parada; admin, `f9-hist-fin` e `f9-hist-ch` iguais. Colunas de trabalho (C1c) iguais: nada operacional removido.
- **F1–F5 / W1–W7:** leitura e escrita de custos fixos, salários e faturamento já são negadas pelo banco a quem não tem a permissão. **Achado O2:** quem tem só Custo por hora pode **inserir e alterar** custos fixos (W1 201, W7 14 linhas), funcionários (W3) e custos de funcionário (W4) — regra atual do banco (ver B5).
- **K1** `upsert_previsao_semana`: Capacidade sozinha é negada (403); com Previsão, passa (ver B6).
- **X1** `escala_wip_modo`: todo usuário autenticado lê; `service_role` 403 (defeito B3).

## 5. Itens

Nas tabelas de tela: célula = `aberta`/`bloq` e contagens `R$` / `R$ 0,00` / `—` no texto da tela; `rede:N` = nº de valores monetários que chegaram ao navegador; `**antes → depois**` só quando muda.

### B1 — R2: custos operacionais só para admin / Financeiro / Custo por hora

- **O que fecha:** quem tem Histórico de produção sem Financeiro nem Custo por hora deixa de receber custo/hora, custo do período e custo unitário congelados (pela tabela e pelas RPCs de indicadores e paradas). Fecha também, para todos os perfis do navegador, a leitura direta dos 3 custos congelados e a RPC `calcular_custo_hora_operacao_vigente`.
- **Quem é afetado em PROD:** 0 contas (as 2 não-admin ativas não têm histórico). Admin igual.
- **Prova:**
  - `r2/01_r2_custos.test.sql` **41/41**; `r2/02_r2_operadores.test.sql` **60/60**; novo `r2/03_r2_sobre_v15_4.test.sql` (fase A = V15-1+V15-4 = PROD; fase B só a R2; reversão só a R2) **66/66**. 02 e 03 rodam com relógio fixo `app.agora_teste=2026-12-04T10:30-03:00` (sem ele só a A3 "jornada de hoje já terminou" falha, igual em A e B).
  - Matriz de API (C1–C6) acima.
  - Impressão de catálogo: base 1.327 → R2 1.333 linhas, = `apos-v15-1-v15-4-r2.txt` (0 diferenças).
  - Telas, app de `main`, banco base × banco com R2 (6 perfis × 6 telas = 36):

| perfil | /producao-real/visao-geral | /producao-real/indicadores | /producao-real/paradas | /producao-real/desvios | /producao-real/funcionarios | /producao-real/apontamentos |
|---|---|---|---|---|---|---|
| usuario2 | bloq 0/0/0 | bloq 0/0/0 | bloq 0/0/0 | bloq 0/0/0 | bloq 0/0/0 | aberta 0/0/1 |
| usuario1 | bloq 0/0/0 | bloq 0/0/0 | bloq 0/0/0 | bloq 0/0/0 | bloq 0/0/0 | aberta 0/0/1 |
| f9-hist-ch | aberta 0/0/0 rede:3637 | aberta 0/0/4 rede:539 | aberta 1/0/3 rede:1534 | aberta 0/0/135 rede:7544 | aberta 0/0/2 rede:1534 | bloq 0/0/0 rede:218 |
| admin1 | aberta 1/0/0 rede:4960 | aberta 1/0/4 rede:828 | aberta 4/0/3 rede:2156 | aberta 1/0/143 rede:10172 | aberta 1/0/2 rede:2156 | aberta 1/0/1 rede:400 |
| f9-hist-fin | aberta 1/0/0 rede:4756 | aberta 1/0/4 rede:624 | aberta 4/0/3 rede:1952 | aberta 1/0/143 rede:9968 | aberta 1/0/2 rede:1952 | bloq 1/0/0 rede:196 |
| f9-hist-sem-fin | **aberta 0/0/0 rede:3419 → aberta 0/0/0** | **aberta 0/0/4 rede:321 → aberta 0/0/4** | **aberta 1/0/3 rede:1316 → aberta 0/0/3** | **aberta 0/0/135 rede:7326 → aberta 0/0/83** | **aberta 0/0/2 rede:1316 → aberta 0/0/2** | bloq 0/0/0 |

  Admin, `f9-hist-fin`, `f9-hist-ch`, `usuario1` e `usuario2`: **hash de texto idêntico** nas 30 telas. Histórico sem Financeiro: os valores de custo **deixam de chegar à rede** (ex.: 3.419 → 0 na Visão geral, 7.326 → 0 em Desvios); Visão geral, Indicadores, Funcionários e Apontamentos com o mesmo texto; Paradas perde 1 "R$" e passa a mostrar "N/A"; Desvios muda ("—" 135 → 83).
- **Risco residual (fórmula — não alterada, precisa da sua decisão):** em Desvios, `deteccao.ts:388` usa `custoUnitarioReferenciaPeriodoVigente ?? 0`. Para histórico sem Financeiro, com a R2 os desvios de refugo ficam sem "impacto econômico" e a gravidade que depende de `impactoRefugoAtual > 0` pode cair; o desvio de custo/peça (linha 466) some. É o que a mudança do texto de Desvios acima mostra. Hoje 0 contas nesse perfil.
- **Aplicar:** `supabase/pendentes/20261203120200_seguranca_r2_custos_so_financeiro.sql` (mover para `migrations` ao aplicar). Depende da V15-4 (já em PROD).
- **Reverter:** `supabase/rollbacks/20261203120200_seguranca_r2_custos_so_financeiro.sql` (testado na reversão do 03: catálogo volta ao da base).
- **Ordem:** independente de B2–B4.
- **GO técnico; decisão de negócio pendente** (custo operacional só para Financeiro/Custo por hora, aceitando o efeito em Desvios).

### B2 — V15 ajustes (tela): ausência não é zero

- **O que fecha:** sem permissão de custo/margem (admin ou Financeiro + Custo por hora), a tela não calcula com zero: custo, margem e lucro/hora viram "—" com aviso. Novo (O1): sem custo de pessoal (admin, Funcionários ou Custo por hora — mesmo critério do banco), Visão geral, Faturamento e barra lateral mostram "—" em Funcionários ativos, Ponto de equilíbrio/mês, semana do ponto de equilíbrio, Meta semanal (exceto quando vem da Previsão), Custo total de funcionários e Custo/hora da empresa, com o aviso "Custo de funcionários oculto para o seu perfil…"; o botão "Preencher com dados atuais" fica desabilitado (antes gravaria a meta com custo de pessoal zero).
- **Quem é afetado em PROD:** 0 contas não-admin com Produtos, Previsão ou Financeiro. Admin idêntico.
- **Prova:** tsc 0 erros; vitest 2.326 testes, 2.311 ok, 15 falhas = as 14 pré-existentes + `reprodutibilidade` (depende do relógio; isolado 21/21); golden **74/74**, snapshots idênticos; `next build` ok (42/42 páginas). Testes novos: `custoMargemOculto.test.tsx`, `custoMargemMockPermissoes.test.ts`, `custoPessoalOculto.test.ts`.
- **Telas**, app de `main` (antes) × app da branch (depois), banco base (11 perfis × 5 telas = 55):

| perfil | / | /produtos | /previsao | /capacidade | /?aba=faturamento |
|---|---|---|---|---|---|
| previsao-integ | **aberta 0/0/0 → aberta 0/0/1** | bloq 0/0/0 rede:182 | **aberta 52/4/10 rede:182 → aberta 48/0/10 rede:182** | bloq 0/0/0 rede:182 | aberta 9/7/1 |
| produtos-integ | **aberta 0/0/0 → aberta 0/0/1** | **aberta 68/26/5 rede:20 → aberta 20/0/64 rede:20** | bloq 0/0/0 rede:20 | bloq 0/0/0 rede:20 | aberta 9/7/1 |
| admin1 | aberta 10/1/4 rede:552 | aberta 69/0/5 rede:400 | aberta 53/0/10 rede:400 | aberta 1/0/2 rede:400 | aberta 79/8/1 rede:552 |
| financeiro-integ | aberta 10/1/4 rede:552 | aberta 69/0/5 rede:400 | aberta 53/0/10 rede:400 | aberta 1/0/2 rede:400 | aberta 79/8/1 rede:552 |
| f9-prod-ch | aberta 0/0/0 rede:218 | **aberta 68/0/5 rede:238 → aberta 20/0/64 rede:238** | bloq 0/0/0 rede:238 | bloq 0/0/0 rede:238 | aberta 9/7/1 rede:218 |
| capacidade-integ | **aberta 0/0/0 → aberta 0/0/1** | bloq 0/0/0 | bloq 0/0/0 | aberta 0/0/2 | aberta 9/7/1 |
| f9-so-financeiro | **aberta 10/3/4 rede:348 → aberta 5/1/9 rede:348** | bloq 1/0/0 rede:196 | bloq 1/0/0 rede:196 | bloq 1/0/0 rede:196 | aberta 79/8/1 rede:348 |
| f9-fin-ch | aberta 10/1/4 rede:552 | bloq 1/0/0 rede:400 | bloq 1/0/0 rede:400 | bloq 1/0/0 rede:400 | aberta 79/8/1 rede:552 |
| f9-prev-ch | aberta 0/0/0 rede:218 | bloq 0/0/0 rede:400 | **aberta 52/0/10 rede:400 → aberta 48/0/10 rede:400** | bloq 0/0/0 rede:400 | aberta 9/7/1 rede:218 |
| f9-capac-prev | **aberta 0/0/0 → aberta 0/0/1** | bloq 0/0/0 rede:182 | **aberta 52/4/10 rede:182 → aberta 48/0/10 rede:182** | aberta 0/0/2 rede:182 | aberta 9/7/1 |
| f9-prod-fin | **aberta 10/3/4 rede:348 → aberta 5/1/9 rede:348** | **aberta 69/26/5 rede:196 → aberta 21/0/64 rede:196** | bloq 1/0/0 rede:196 | bloq 1/0/0 rede:196 | aberta 79/8/1 rede:348 |

  - Produtos sem custo (`produtos-integ`, `f9-prod-ch`, `f9-prod-fin`): "R$ 0,00" 26 → 0 e a frase "margem de 100 %" some; custos aparecem como "—" (5 → 64) com aviso.
  - Previsão sem custo (`previsao-integ`, `f9-capac-prev`): "R$ 0,00" 4 → 0; lucro/hora some também da Capacidade.
  - Visão geral com Financeiro sem custo de pessoal (`f9-so-financeiro`, `f9-prod-fin`): "R$ 0,00" 3 → 1 (o 1 restante é dado real, igual ao do admin) e o ponto de equilíbrio passa a "—" com aviso.
  - Admin, `financeiro-integ` e `f9-fin-ch`: **iguais**.
  - A aba `?aba=faturamento` aberta por URL sem Financeiro (9 "R$", 7 "R$ 0,00") é fechada pela B4 (outra branch); com B2 + B4, 0.
- **Aplicar:** merge da branch (só front). **Reverter:** revert do merge.
- **Ordem:** independente. **Conflito previsto com a rc1** (SittechApp, Sidebar, ProdutosPage, Previsão, Capacidade mudam muito lá): portar o mesmo critério na rc1.
- **GO** (só tela; nenhuma regra de banco).

### B3 — `escala_wip_modo()` para `service_role`

- **Propósito confirmado:** `src/app/api/escala/wip/route.ts:37` chama `admin.rpc("escala_wip_modo")` com o cliente `service_role`. A função foi criada em 20261022100000 com `revoke` de public/anon e `grant` só para `authenticated`: o `service_role` **nunca** teve EXECUTE (desde 20/10, d85a322). O erro é engolido e a rota responde `modoWip=false`, mesmo com `wip_modo=ativo` em PROD.
- **Prova pela rota real** (`b3-rota.mjs`, app de `main`, token de cada perfil):

  | Perfil | Sem o grant (= PROD) | Com o grant |
  |---|---|---|
  | admin1 | 200, `modoWip=false` | 200, `modoWip=true` |
  | previsao-integ | 200, `modoWip=false` | 200, `modoWip=true` |
  | capacidade-integ | 403 | 403 |
  | semperm | 403 | 403 |
  | usuario2 | 403 | 403 |

- **Menor privilégio:** só `grant execute on function public.escala_wip_modo() to service_role`. anon continua 401/42501; nenhuma tabela, flag ou parâmetro tocado; quem era negado pela rota continua negado. Teste `supabase/tests/seguranca_b3/wip_modo_service_role.test.sql` **11/11** (antes 42501; depois lê; anon/public sem acesso; flags e tabelas `wip_*` idênticas; reversão volta ACL e definições). ACL: `{postgres=X, authenticated=X}` → `+ service_role=X`.
- **Consequência visível (decisão sua):** com o grant, a Previsão volta a mostrar o bloco **"Estoque intermediário"** (`EstoqueIntermediario.tsx:76`) para quem vê a Previsão: em PROD aparece "Nenhum par…" (0 controles) e, para admin/`escala_wip_confirmar`, os botões de criar/confirmar controle. Os limites da semana passam a ser calculados (só leitura). O motor da Escala lê `escala_parametros` direto e **não muda**. Nada é ativado: o modo já está `ativo` em PROD desde 21/10; estoque intermediário preservado (0 linhas, nada gravado).
- **Aplicar:** `supabase/pendentes/20261204200000_seguranca_wip_modo_service_role.sql` (trava: falha se a função não existir ou se o grant já existir). **Reverter:** `supabase/rollbacks/20261204200000_seguranca_wip_modo_service_role.sql` (`revoke`).
- **Ordem:** independente. Conflito trivial de `supabase/pendentes/LEIA-ME.md` com a branch R2.
- **GO condicionado** a você aceitar o bloco "Estoque intermediário" visível na Previsão.

### B4 — PV1: telas legadas abertas por URL

- **Antes:** o menu escondia as abas, mas `/?aba=custos|funcionarios|faturamento|bi|importar` abria a tela para qualquer usuário logado. O **banco já protegia** (leitura e escrita negadas — matriz F1–F5/W1–W7; na rede, 0 valores), então a tela abria vazia, com totais "R$ 0,00".
- **Correção (só tela):** `src/features/legacy/abasLegadas.ts` aplica as mesmas chaves do menu (custos/faturamento/bi → Financeiro; funcionários → Funcionários; importar/usuários → admin) e a aba mostra o "Acesso restrito" já existente. `/custo-hora` já era protegida. API e banco: sem mudança (já negavam). Camadas: tela = corrigida; rota = mesma página (`/`), protegida pela tela; API/banco = já protegidos (provado acima).
- **Quem é afetado em PROD:** as 2 contas não-admin deixam de ver telas vazias por URL; nada que usam muda. Admin idêntico.
- **Prova:** tsc 0 erros; vitest 2.323 testes, 2.308 ok, 15 falhas (as mesmas 14 + `reprodutibilidade`, isolado 21/21); golden **74/74** idêntico; `next build` ok (42/42); `abasLegadas.test.ts` 6/6.
- **Telas**, app de `main` (antes) × app da branch (depois), banco base (12 perfis × 7 rotas = 84):

| perfil | /?aba=custos | /?aba=funcionarios | /?aba=faturamento | /?aba=bi | /?aba=importar | /?aba=usuarios | /custo-hora |
|---|---|---|---|---|---|---|---|
| semperm | **aberta 3/3/0 → bloq 0/0/0** | **aberta 1/1/0 → bloq 0/0/0** | **aberta 9/7/1 → bloq 0/0/0** | **aberta 4/4/2 → bloq 0/0/0** | **aberta 0/0/2 → bloq 0/0/0** | bloq 0/0/0 | bloq 0/0/0 |
| usuario1 | **aberta 3/3/0 → bloq 0/0/0** | **aberta 1/1/0 → bloq 0/0/0** | **aberta 9/7/1 → bloq 0/0/0** | **aberta 4/4/2 → bloq 0/0/0** | **aberta 0/0/2 → bloq 0/0/0** | bloq 0/0/0 | bloq 0/0/0 |
| usuario2 | **aberta 3/3/0 → bloq 0/0/0** | **aberta 1/1/0 → bloq 0/0/0** | **aberta 9/7/1 → bloq 0/0/0** | **aberta 4/4/2 → bloq 0/0/0** | **aberta 0/0/2 → bloq 0/0/0** | bloq 0/0/0 | bloq 0/0/0 |
| admin1 | aberta 30/1/0 rede:552 | aberta 198/0/0 rede:552 | aberta 79/8/1 rede:552 | aberta 7/0/0 rede:552 | aberta 1/0/2 rede:552 | **aberta 1/0/16 rede:1104 → aberta 1/0/16 rede:552** | aberta 24/0/0 rede:380 |
| f9-so-custo-hora | **aberta 29/1/0 rede:218 → bloq 0/0/0 rede:218** | **aberta 197/0/0 rede:218 → bloq 0/0/0 rede:218** | **aberta 9/7/1 rede:218 → bloq 0/0/0 rede:218** | **aberta 4/4/2 rede:218 → bloq 0/0/0 rede:218** | **aberta 0/0/2 rede:218 → bloq 0/0/0 rede:218** | bloq 0/0/0 rede:218 | aberta 23/0/0 rede:218 |
| f9-so-financeiro | aberta 30/1/0 rede:348 | **aberta 2/1/0 rede:348 → bloq 1/0/0 rede:348** | aberta 79/8/1 rede:348 | aberta 7/0/0 rede:348 | **aberta 1/0/2 rede:348 → bloq 1/0/0 rede:348** | bloq 1/0/0 rede:348 | bloq 1/0/0 rede:176 |
| f9-so-funcionarios | **aberta 3/3/0 rede:204 → bloq 0/0/0 rede:204** | aberta 197/0/0 rede:204 | **aberta 9/7/1 rede:204 → bloq 0/0/0 rede:204** | **aberta 4/4/2 rede:204 → bloq 0/0/0 rede:204** | **aberta 0/0/2 rede:204 → bloq 0/0/0 rede:204** | bloq 0/0/0 rede:204 | bloq 0/0/0 rede:204 |
| produtos-integ | **aberta 3/3/0 → bloq 0/0/0** | **aberta 1/1/0 → bloq 0/0/0** | **aberta 9/7/1 → bloq 0/0/0** | **aberta 4/4/2 → bloq 0/0/0** | **aberta 0/0/2 → bloq 0/0/0** | bloq 0/0/0 | bloq 0/0/0 |
| previsao-integ | **aberta 3/3/0 → bloq 0/0/0** | **aberta 1/1/0 → bloq 0/0/0** | **aberta 9/7/1 → bloq 0/0/0** | **aberta 4/4/2 → bloq 0/0/0** | **aberta 0/0/2 → bloq 0/0/0** | bloq 0/0/0 | bloq 0/0/0 rede:162 |
| capacidade-integ | **aberta 3/3/0 → bloq 0/0/0** | **aberta 1/1/0 → bloq 0/0/0** | **aberta 9/7/1 → bloq 0/0/0** | **aberta 4/4/2 → bloq 0/0/0** | **aberta 0/0/2 → bloq 0/0/0** | bloq 0/0/0 | bloq 0/0/0 |
| f9-hist-sem-fin | **aberta 3/3/0 → bloq 0/0/0** | **aberta 1/1/0 → bloq 0/0/0** | **aberta 9/7/1 → bloq 0/0/0** | **aberta 4/4/2 → bloq 0/0/0** | **aberta 0/0/2 → bloq 0/0/0** | bloq 0/0/0 | bloq 0/0/0 |
| f9-so-escala | **aberta 3/3/0 → bloq 0/0/0** | **aberta 1/1/0 → bloq 0/0/0** | **aberta 9/7/1 → bloq 0/0/0** | **aberta 4/4/2 → bloq 0/0/0** | **aberta 0/0/2 → bloq 0/0/0** | bloq 0/0/0 | bloq 0/0/0 |

  Antes, 9 perfis sem permissão abriam as 5 abas por URL e viam até 7 "R$ 0,00". Depois: todas bloqueadas, 0 "R$". Admin e acessos legítimos (Financeiro em custos/faturamento/BI, Funcionários em funcionários, Custo por hora em /custo-hora) idênticos. O 1 "R$" que resta nas abas bloqueadas de `f9-so-financeiro` é o card de meta da barra lateral (tratado em B2/O1). A diferença de rede do admin em Usuários (1.104 → 552) é carga duplicada do servidor de desenvolvimento, não da mudança.
- **Aplicar:** merge da branch. **Reverter:** revert do merge. **Ordem:** independente; portar na rc1.
- **GO.**

### B5 — Perfil só Custo por hora

- **Tela:** com a B4, Custos mensais, Faturamento, BI, Funcionários, Importar e Usuários mostram "Acesso restrito" com **0 "R$"**; `/custo-hora` continua aberta (23 "R$", acesso legítimo) — ver linha `f9-so-custo-hora` da tabela B4.
- **Rede (O2):** a tela Custo por hora recebe `fixed_costs` e `funcionarios` com valores (218 na rede em todas as telas). É necessário — o custo/hora é calculado a partir deles —, então **a leitura deve continuar**; negar pelo banco quebraria a tela. O problema real é a **escrita**: pelo banco, quem tem só Custo por hora pode inserir/alterar/apagar custos fixos, funcionários e custos de funcionário (W1, W3, W4, W7).
- **Proposta O2 (não aplicada, fora do escopo de B):** `frente-b/proposta-o2-fixed-costs.sql` separa a política de `fixed_costs` em leitura (admin/Financeiro/Custo por hora) e escrita (admin/Financeiro). Teste com rollback (`proposta-o2-teste.sql`): só Custo por hora lê 14 → 14, insere 1 → 42501, altera 14 → 0; Financeiro e admin iguais; histórico sem Financeiro igual. Para funcionários e custos de funcionário, a mesma ideia depende de decidir se Custo por hora deve cadastrar pessoas (hoje pode).
- **Quem é afetado em PROD:** 0 contas com Custo por hora sem Financeiro.
- **GO para a parte de tela (via B4). O2: decisão sua** (quem pode editar custos fixos e funcionários).

### B6 — Perfil só Capacidade e disponibilidade semanal de máquina (só análise)

- **Regra atual:** o botão de máquina indisponível na semana (`CapacidadeSemanalPage.tsx:148`, `toggleMaquinaIndisponivelSemana` → `upsertSemana` → RPC `upsert_previsao_semana`, com os direitos do usuário) grava em `previsoes` e `previsao_maquinas_indisponiveis`. As políticas `*_modulo` dessas tabelas exigem **Previsão** (etapa 3, PROD 02/12 18:52). Antes, `usuario_ativo_full_access` (20260901201137) deixava qualquer usuário ativo gravar. O botão existe desde 01/09 (f92f1a9 / 673a738).
- **Prova:** K1 — `capacidade-integ` 403/42501; `previsao-integ`, `f9-capac-prev` e admin gravam (com rollback).
- **Liberar para Capacidade exigiria** INSERT em `previsoes` + INSERT/DELETE em `previsao_maquinas_indisponiveis` para `capacidade`; a gravação dispara `trg_escala_evento_previsao_maquinas_indisp` e `trg_escala_plano_versao` → **mexe na Previsão e na Escala** (nova versão de plano). Não é só "ver".
- **Contas em PROD:** 0 só Capacidade; `previsao_maquinas_indisponiveis` 0 linhas.
- **Recomendação:** não liberar no banco. Na tela, desabilitar o botão para quem não tem Previsão, com a dica "Só quem tem Previsão altera a disponibilidade da semana" (pequena, só se você aprovar; não feita). **NO-GO para liberar.**

## 6. GO / NO-GO

| Item | Decisão | Depende de |
|---|---|---|
| B1 R2 | GO técnico | sua decisão de negócio + aceitar o efeito em Desvios para histórico sem Financeiro |
| B2 V15 ajustes + O1 | GO | — (portar na rc1) |
| B3 grant WIP | GO condicionado | aceitar o bloco "Estoque intermediário" visível na Previsão |
| B4 PV1 | GO | — (portar na rc1) |
| B5 | GO (via B4); O2 = decisão | quem edita custos fixos/funcionários |
| B6 | NO-GO para liberar; dica de tela = decisão | sua decisão |

Ordem sugerida: B4 e B2 (só tela) → B3 (após o aceite) → B1 (após a decisão). Cada um se reverte sozinho.

## 7. Testes (números reais)

| Verificação | Resultado |
|---|---|
| `tsc --noEmit` (pv1, v15-ajustes) | 0 erros |
| vitest pv1 | 2.323: 2.308 ok, 15 falhas (14 pré-existentes + `reprodutibilidade` por relógio; isolado 21/21) |
| vitest v15-ajustes | 2.326: 2.311 ok, 15 falhas (idem; isolado 21/21) |
| golden (`src/__golden__`, 6 arquivos) | 74/74 nas duas branches; `.snap` idênticos (sha256) |
| `next build --webpack` | ok em `main`, pv1 e v15-ajustes (42/42 páginas) |
| R2 01 / 02 / 03 | 41/41, 60/60, 66/66 |
| B3 | 11/11 + rota real (tabela B3) |
| O2 (proposta, rollback) | conforme B5 |
| Sondas de API | 24 identidades × 27 vias × 2 fases = 1.296 chamadas |
| Telas | PV1 84 + 84; B2 55 + 55; R2 36 + 36 = 350 telas; 0 respostas 5xx, 84 respostas 4xx (negações do banco esperadas) |
| Impressões de catálogo | PROD = base (1.327, 0 dif.); R2 = esperado (1.333, 0 dif.) |

14 falhas pré-existentes: relatórios/arquivo 4, evals 2, desvios 1, funcionários 2, visão geral 1, validação da previsão 4.

## 8. Arquivos e commits (todos locais, sem push)

- `sec/r2-custos-historico` 7c83c9c — sem mudança nesta fase; revalidado sobre V15-1+V15-4.
- `sec/v15-ajustes` bf65f6a (sobre 8ef7510, 2bd0796) — `src/lib/precoVenda.ts`, `src/components/shell/Sidebar.tsx`, `src/features/legacy/SittechApp.tsx`, `src/lib/__tests__/custoPessoalOculto.test.ts`.
- `sec/wip-modo-service-role` 7195bbd — migration pendente, rollback, teste, impressão, LEIA-ME.
- `sec/pv1-telas-legadas` 47f18ed — `abasLegadas.ts`, teste, `SittechApp.tsx`.
- `chore/precision-ui-fase0`: este documento, `docs/precision-ui/fase9/frente-b/*`, `supabase/tests/seguranca/r2/03_r2_sobre_v15_4.test.sql` e `executar-03.sh`.

## 9. Riscos, pendências e o que não foi feito

- B1: efeito em Desvios (gravidade do refugo) para histórico sem Financeiro — decisão.
- B3: bloco "Estoque intermediário" reaparece — decisão.
- B2 e B4 conflitam com a rc1: portar o critério, não mesclar às cegas.
- O2 e B6: decisões de regra; nada aplicado.
- Não feito: nada em DEV/Preview/PROD; sem teste com usuários reais; sem conferência visual humana (só varredura automática por contagens, sem capturas); a dica de tela da B6 não foi implementada.
