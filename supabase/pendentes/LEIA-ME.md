# Migrations pendentes

Arquivos aqui NÃO estão aplicados em PROD e não devem ser aplicados sem autorização explícita.

- `20261203120100_seguranca_v15_4_revogacao_coluna_preco.sql`: revogação final da V15 (etapa 4). Só depois de V15-1 + app V15 estáveis por um turno e autorização do usuário. Ao aplicar, mover para `supabase/migrations`. Reversão: `supabase/rollbacks/` (mesmo nome).
- `20261204200000_seguranca_wip_modo_service_role.sql`: B3 (Fase 9) — EXECUTE de `escala_wip_modo()` para service_role (rota `/api/escala/wip`). Independente da V15. Não muda flag nem dado; faz o bloco "Estoque intermediário" voltar a aparecer na Previsão (wip_modo = ativo em PROD). Reversão: `supabase/rollbacks/` (mesmo nome). Teste: `supabase/tests/seguranca_b3/`.
