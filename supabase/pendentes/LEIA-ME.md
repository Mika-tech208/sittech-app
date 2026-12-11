# Migrations pendentes

Arquivos aqui NÃO estão aplicados em PROD e não devem ser aplicados sem autorização explícita.

- `20261203120100_seguranca_v15_4_revogacao_coluna_preco.sql`: revogação final da V15 (etapa 4). Só depois de V15-1 + app V15 estáveis por um turno e autorização do usuário. Ao aplicar, mover para `supabase/migrations`. Reversão: `supabase/rollbacks/` (mesmo nome).
- `20261203120200_seguranca_r2_custos_so_financeiro.sql`: R2 (custos operacionais só para admin/Financeiro/Custo por hora; o navegador deixa de chamar direto `calcular_custo_hora_operacao_vigente`). Exige a V15-4 aplicada antes; decisão de negócio pendente. Reversão: `supabase/rollbacks/` (mesmo nome), antes de reverter a V15-4.
