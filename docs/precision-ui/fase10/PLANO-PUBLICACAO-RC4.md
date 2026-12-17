# Plano de publicação da rc4 (Sittech Precision UI) — substitui `fase9/PLANO-PUBLICACAO-FASE9.md`

**Situação em 17/12/2026: NADA deste plano foi executado em produção.** A publicação geral depende da autorização final do usuário, dada no chat, e do teste físico no tablet.

Tudo o que o plano da Fase 9 listava como pré-requisito (V15-4, telas V15/PV1, R2, B3, correções da Previsão, Next 16.4.6, testes e lint, D3) **já está em produção** (`RELATORIO-ENCERRAMENTO-2026.md` §3). Sobra só o redesign com as mudanças aprovadas para a rc e a migration F1.

## 1. O que será publicado

| # | O quê | Onde | Tipo |
|---|---|---|---|
| 1 | **Migration F1**: leitura por coluna do `service_role` em `categorias`, `configuracoes_empresa`, `fixed_costs`, `funcionario_custos` | `supabase/pendentes/20261217100000_seguranca_f1_capacidade_service_role.sql` (rc4) | banco (só privilégio; nenhum dado) |
| 2 | **rc4**: redesign Precision UI + D4, D5, margem opção A, A3 (Capacidade protegida), D6, perf, modo privado, tabela de Economia, correção F1 | `release/precision-ui-rc4` = tag `precision-ui-rc4` = `536a212` (contém a main `7bbb1f9`) | app |

**Ordem obrigatória: 1 antes de 2, na mesma janela.** A main atual não usa essas permissões, então aplicar a migration primeiro não muda nada para quem está usando. Publicar a rc4 sem a migration quebra a Capacidade (o defeito F1).

## 2. Pré-condições (todas precisam estar ✅)

| Pré-condição | Situação |
|---|---|
| Bateria automática da rc4 (unitários, golden, motores, tsc, lint, build, segurança do banco, e2e, permissões, 187 itens) | ✅ 17/12 (`RC4-FINAL-17-12.md`) |
| Homologação hospedada da correção F1 (admin e Só Capacidade; resultado idêntico; 0 vazamento; 0 chamadas a PROD) | ✅ 17/12 |
| Reversão da F1 testada (banco local e Supabase hospedado) | ✅ 17/12 |
| **Teste físico no tablet** (Escala, Apontamento, Apontamentos realizados, Faltas e Ausências, Relatórios) | ⏸ usuário: rodada única de 20 passos em `ROTEIRO-TABLET-17-12.md`, na homologação (rc4) |
| **Autorização final do usuário** para a migration F1 em PROD e para a rc4 | ⏸ usuário |
| Fora do turno (fábrica sem lançamento em andamento) e sem gravações em curso | conferir no dia |

## 3. Checklist final de publicação (no dia)

**Antes**
- [ ] Autorização do usuário no chat, citando a F1 e a rc4.
- [ ] Fora do turno; `04-turno-validacao.sql` com todos os alertas = 0; nenhum lançamento nos últimos 30 min.
- [ ] Anotar o deployment de produção atual (`/api/versao`): é o ponto de reversão do app.
- [ ] Backup de PROD: `prod-executar.ps1 -Acao backup -Pasta C:\dev\backups-prod\rc4-<data>` (schema public + migrations + cron) e `backup-auth-leitura.ps1` (usuários de login, somente leitura). Conferir com `pg_restore -l`.
- [ ] Integridade "antes": `integridade.sql` (contagens + hashes de preços congelados, valores vigentes dos apontamentos, custos e flags). Referência das 11:50: `integridade-1150-referencia.txt`.
- [ ] Impressão de segurança "antes" (deve dar 1.352 itens, 0 diferenças contra a referência pós-D3).
- [ ] rc4 atualizada com a main do dia (se a main mudou, refazer a bateria automática antes de seguir).

**Passo 1: migration F1**
- [ ] `prod-executar.ps1 -Acao arquivo` com o arquivo de `supabase/pendentes/` (transação única; as verificações internas abortam se algo sair do esperado).
- [ ] Impressão de segurança "depois": **0 diferenças** (ela mede privilégio de tabela inteira; o F1 é por coluna).
- [ ] `f1-privilegios-colunas.sql`: exatamente as 15 colunas novas do `service_role`; `variable_entries` continua fechada.
- [ ] Alertas = 0; `integridade.sql` idêntico ao "antes".

**Passo 2: rc4**
- [ ] PR `release/precision-ui-rc4` → `main`; merge; aguardar o deploy da Vercel ("success").
- [ ] Smoke (`publicacoes-20261217\smoke.sh`): 15 rotas 200, alertas 0, APIs sem login recusadas.
- [ ] Capacidade com o admin: tela abre e calcula. Se houver conta não admin com Capacidade, a rota responde 200 (logs da Vercel sem `LeituraPlanejamentoError`).
- [ ] Mover a migration de `pendentes/` para `migrations/` (registro, sem reexecutar) e atualizar o LEIA-ME.

**Depois**
- [ ] Conferência no turno seguinte (alertas, lançamentos, auditoria).
- [ ] Registrar em `PUBLICACOES-<data>.md`.

## Kit pronto
Tudo em `C:\dev\backups-prod\publicacao-rc4-20261217\`: `f1-migration.sql` e `f1-rollback.sql` (SHA-256 em `SHA256.txt`), `impressao-seguranca.sql`, `integridade.sql` + referência, `f1-privilegios-colunas.sql`, `service-role-privilegios.sql`, `backup-auth-leitura.ps1`, `smoke.sh`.

## 4. Critérios de interrupção e reversão

| Situação | O que fazer |
|---|---|
| Migration F1 falha na aplicação | Nada muda (transação única). Parar; não publicar a rc4. |
| Impressão depois da F1 com diferença inesperada | Reverter a F1 (`supabase/rollbacks/`, mesmo nome); parar. |
| Deploy da rc4 falha ou smoke com erro | Vercel: "Promote" do deployment anotado. A F1 pode ficar: a main não a usa. Ou reverter a F1 também. |
| Defeito visual ou funcional depois de publicar | "Promote" do deployment anterior; depois `git revert -m 1 <merge>` na main. |
| Dados | Só em último caso: restaurar o dump do backup do dia, com autorização. |

Reversão da F1 conferida: banco local (22/22 no teste, que inclui reverter e reaplicar) e Supabase hospedado (as permissões voltaram exatamente ao estado anterior).
