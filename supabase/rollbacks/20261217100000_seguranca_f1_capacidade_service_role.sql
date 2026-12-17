-- REVERSÃO da F1: volta ao estado anterior (service_role sem SELECT nessas colunas). Não mexe em dados, RLS, flags ou outros papéis.
-- Efeito: a Capacidade volta a dar 500 para perfis não administradores na rc4 (o admin não é afetado).
revoke select (id, nome) on public.categorias from service_role;
revoke select (id, dias_uteis, dias_uteis_semana) on public.configuracoes_empresa from service_role;
revoke select (id, descricao, categoria_id, valor, ativo, created_at) on public.fixed_costs from service_role;
revoke select (id, funcionario_id, descricao, valor) on public.funcionario_custos from service_role;
