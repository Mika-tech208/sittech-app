# Migrations pendentes

Arquivos aqui NÃO estão aplicados em PROD e não devem ser aplicados sem autorização explícita.

- V15-4 (`20261203120100_seguranca_v15_4_revogacao_coluna_preco.sql`): **aplicada em PROD em 04/12/2026 19:36**; movida para `supabase/migrations`. Reversão: `supabase/rollbacks/` (mesmo nome), só depois de reverter o R2.
- `20261203120200_seguranca_r2_custos_so_financeiro.sql`: R2 (custos operacionais só para admin/Financeiro/Custo por hora; o navegador deixa de chamar direto `calcular_custo_hora_operacao_vigente`). Exige a V15-4 aplicada antes (ok desde 04/12). Aprovado pelo usuário na Fase 10 (D1). Reversão: `supabase/rollbacks/` (mesmo nome), antes de reverter a V15-4.
