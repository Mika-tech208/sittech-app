# Migrations pendentes

Arquivos aqui NÃO estão aplicados em PROD e não devem ser aplicados sem autorização explícita.

## Já aplicadas em PROD e movidas para `supabase/migrations` (aplicação por SQL direto, fora do CLI; por isso não constam em `supabase_migrations.schema_migrations`)

- `20261203120100_seguranca_v15_4_revogacao_coluna_preco.sql` (V15-4): **aplicada em PROD em 04/12/2026 19:36:20** (`prod-executar.ps1 -Acao arquivo`, transação única, saída DO/DO). Evidência: `docs/precision-ui/seguranca/APLICACAO-V15-4-04-12.md` (branch chore/precision-ui-fase0, commit 634fd9b) e backup `C:\dev\backups-prod\antes-v15-4-preco-20261204-*`. Reconferida em 14/12/2026 17:45 (só leitura): nas 7 tabelas, anon e authenticated sem SELECT de tabela, 0 colunas ocultas legíveis, 0 colunas comuns bloqueadas. Arquivo movido sem alteração (md5 e26aae32… = versão aplicada, f10e322); não foi reexecutado.
- `20261204200000_seguranca_wip_modo_service_role.sql` (B3): aplicada em PROD em 14/12/2026 17:35 (PR #40).
- `20261203120200_seguranca_r2_custos_so_financeiro.sql` (R2, custos operacionais só para admin/Financeiro/Custo por hora): **aplicada em PROD em 15/12/2026 19:08:28** (`prod-executar.ps1 -Acao arquivo`, transação única; arquivo sem alteração, md5 e541922b…). Backup `C:\dev\backups-prod\r2-20261215\backup-1915`. Depois: impressão de segurança = `esperado-prod/apos-v15-1-v15-4-r2.txt` (1.333 itens, 0 diferenças); preços/custos congelados e registros idênticos antes × depois. Evidência: `docs/precision-ui/fase10/PUBLICACOES-15-12.md` (branch chore/precision-ui-fase0). Reversão: `supabase/rollbacks/` (mesmo nome), antes de reverter a V15-4.

## Pendentes (não aplicadas)

- `20261211100000_seguranca_d3_auditoria_apontamentos.sql`: D3 (Fase 10) — trilha de auditoria imutável das alterações de apontamentos (autor, data/hora, origem, motivo, período, antes/depois), fecha a escrita direta (apontamentos, paradas, ocorrências, histórico), motivo obrigatório na exclusão e histórico só para admin (view `auditoria_apontamentos`). Exige V15-4 e R2 (ambas aplicadas). Publicar o app desta branch ANTES (ele tolera o banco antigo) e aplicar a migration depois. Reversão: `supabase/rollbacks/` (mesmo nome), antes de reverter o R2. Testes: `supabase/tests/seguranca/d3/`.
