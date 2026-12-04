-- PROPOSTA O2 (Fase 9, Frente B / B5) — NÃO É MIGRATION, NÃO APLICAR. Só para avaliação e decisão do usuário.
-- Hoje: política única fixed_costs_admin_ou_permissao (ALL) = admin OU financeiro OU custo_hora.
--   => o perfil "só Custo por hora" LÊ os custos fixos (necessário: a tela Custo por hora soma os custos fixos ativos)
--      e também GRAVA/APAGA custos fixos pela API direta (nenhuma tela dele grava: Custos mensais é do Financeiro).
-- Proposta (menor privilégio): leitura igual a hoje; gravação só admin/Financeiro. Não muda a tela de ninguém.
drop policy fixed_costs_admin_ou_permissao on public.fixed_costs;
create policy fixed_costs_select on public.fixed_costs for select to authenticated
  using (is_admin() or has_permissao('financeiro') or has_permissao('custo_hora'));
create policy fixed_costs_escrita on public.fixed_costs for all to authenticated
  using (is_admin() or has_permissao('financeiro')) with check (is_admin() or has_permissao('financeiro'));
-- Reversão:
-- drop policy fixed_costs_select on public.fixed_costs; drop policy fixed_costs_escrita on public.fixed_costs;
-- create policy fixed_costs_admin_ou_permissao on public.fixed_costs for all to authenticated
--   using (is_admin() or has_permissao('financeiro') or has_permissao('custo_hora'))
--   with check (is_admin() or has_permissao('financeiro') or has_permissao('custo_hora'));
