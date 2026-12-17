# Migrations pendentes

Arquivos aqui NÃO estão aplicados em PROD e não devem ser aplicados sem autorização explícita.

## Já aplicadas em PROD e movidas para `supabase/migrations` (aplicação por SQL direto, fora do CLI; por isso não constam em `supabase_migrations.schema_migrations`)

- `20261203120100_seguranca_v15_4_revogacao_coluna_preco.sql` (V15-4): **aplicada em PROD em 04/12/2026 19:36:20** (`prod-executar.ps1 -Acao arquivo`, transação única, saída DO/DO). Evidência: `docs/precision-ui/seguranca/APLICACAO-V15-4-04-12.md` (branch chore/precision-ui-fase0, commit 634fd9b) e backup `C:\dev\backups-prod\antes-v15-4-preco-20261204-*`. Reconferida em 14/12/2026 17:45 (só leitura): nas 7 tabelas, anon e authenticated sem SELECT de tabela, 0 colunas ocultas legíveis, 0 colunas comuns bloqueadas. Arquivo movido sem alteração (md5 e26aae32… = versão aplicada, f10e322); não foi reexecutado.
- `20261204200000_seguranca_wip_modo_service_role.sql` (B3): aplicada em PROD em 14/12/2026 17:35 (PR #40).
- `20261203120200_seguranca_r2_custos_so_financeiro.sql` (R2, custos operacionais só para admin/Financeiro/Custo por hora): **aplicada em PROD em 15/12/2026 19:08:28** (`prod-executar.ps1 -Acao arquivo`, transação única; arquivo sem alteração, md5 e541922b…). Backup `C:\dev\backups-prod\r2-20261215\backup-1915`. Depois: impressão de segurança = `esperado-prod/apos-v15-1-v15-4-r2.txt` (1.333 itens, 0 diferenças); preços/custos congelados e registros idênticos antes × depois. Evidência: `docs/precision-ui/fase10/PUBLICACOES-15-12.md` (branch chore/precision-ui-fase0). Reversão: `supabase/rollbacks/` (mesmo nome), antes de reverter a V15-4.
- `20261211100000_seguranca_d3_auditoria_apontamentos.sql` (D3, trilha de auditoria imutável dos apontamentos + motivo obrigatório na exclusão): **aplicada em PROD em 16/12/2026 18:35:32** (`prod-executar.ps1 -Acao arquivo`, transação única; arquivo sem alteração, SHA-256 54774b9f…). App compatível publicado antes (PR #43, 18:34). Backup `C:\dev\backups-prod\d3-auditoria-20261216\backup-1835`. Depois: impressão de segurança = `esperado-prod/apos-v15-1-v15-4-r2-d3.txt` (1.352 itens, 0 diferenças); registros, preços e custos congelados idênticos antes × depois. Evidência: `docs/precision-ui/fase10/PUBLICACOES-16-12.md` (branch chore/precision-ui-fase0). Reversão: `supabase/rollbacks/` (mesmo nome), antes de reverter a R2.

## Pendentes (não aplicadas)

- `20261217100000_seguranca_f1_capacidade_service_role.sql` (F1, 17/12/2026): leitura **por coluna**, só para `service_role`, de
  `categorias (id, nome)`, `configuracoes_empresa (id, dias_uteis, dias_uteis_semana)` e
  `fixed_costs (id, descricao, categoria_id, valor, ativo, created_at)` e `funcionario_custos (id, funcionario_id, descricao, valor)` — o mínimo que a rota protegida da Capacidade (A3) lê no servidor.
  Sem ela, a rc4 dá 500 na Capacidade para perfis não administradores. Só faz sentido junto com a publicação da rc (a main atual não usa).
  anon/authenticated, RLS, funções e dados não mudam. Teste: `supabase/tests/seguranca_f1/` (no banco local com o estado de PROD; conferida também no Supabase hospedado de homologação).
  Reversão: `supabase/rollbacks/` (mesmo nome). **Não aplicar em PROD sem autorização específica.**
