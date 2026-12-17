-- F1 (17/12/2026): a rota protegida da Capacidade (A3, POST /api/capacidade/alocacao) lê os cadastros no SERVIDOR com o
-- service_role, mas a migration 20260902111835_formalizar_seguranca_dev.sql deixou o service_role sem SELECT em
-- categorias, configuracoes_empresa, fixed_costs e funcionario_custos (só truncate/references/trigger) => 42501 => 500
-- (no Supabase hospedado, até para o admin quando a rota é chamada). Conferido em PROD e no DEV hospedado (17/12, só leitura). NÃO APLICADA EM PROD.
--
-- Menor privilégio (o mínimo que a rota lê — src/lib/planejamento/leituras.ts: lerCadastrosBase, lerFuncionarios e lerCustosFixos):
--  - SÓ o papel service_role (só o servidor tem a chave; nunca vai ao navegador). anon e authenticated NÃO mudam;
--  - SÓ SELECT, SÓ por COLUNA (nada de "grant select on table"): nenhuma escrita, nenhuma coluna a mais;
--      categorias            (id, nome)                                       — nome da categoria (lista e custos fixos)
--      configuracoes_empresa (id, dias_uteis, dias_uteis_semana)              — dias úteis do mês/semana (horas disponíveis)
--      fixed_costs           (id, descricao, categoria_id, valor, ativo, created_at) — custo fixo do custo/hora (lucro/hora)
--      funcionario_custos    (id, funcionario_id, descricao, valor)           — encargos/benefícios por funcionário (custo/hora)
--  - variable_entries NÃO recebe nada: a rota deixou de lê-la (a alocação só usa os custos fixos);
--  - a resposta da rota continua só operacional (montarRespostaProtegida): nenhum custo, preço ou margem sai dela;
--  - nenhuma RLS, função, flag, motor, dado, preço ou custo congelado muda.
do $$ begin
  if to_regclass('public.categorias') is null or to_regclass('public.configuracoes_empresa') is null or to_regclass('public.fixed_costs') is null or to_regclass('public.funcionario_custos') is null
    then raise exception 'F1: tabela ausente'; end if;
  if has_column_privilege('service_role', 'public.fixed_costs', 'valor', 'select') then raise exception 'F1 já aplicada'; end if;
end $$;

grant select (id, nome) on public.categorias to service_role;
grant select (id, dias_uteis, dias_uteis_semana) on public.configuracoes_empresa to service_role;
grant select (id, descricao, categoria_id, valor, ativo, created_at) on public.fixed_costs to service_role;
grant select (id, funcionario_id, descricao, valor) on public.funcionario_custos to service_role;

-- verificação dentro da mesma transação: só o esperado
do $$ begin
  if not has_column_privilege('service_role', 'public.fixed_costs', 'valor', 'select') then raise exception 'F1: grant não aplicado'; end if;
  if not has_column_privilege('service_role', 'public.funcionario_custos', 'valor', 'select') then raise exception 'F1: grant funcionario_custos não aplicado'; end if;
  if has_column_privilege('service_role', 'public.fixed_costs', 'updated_at', 'select') or has_column_privilege('service_role', 'public.funcionario_custos', 'created_at', 'select') then raise exception 'F1: coluna a mais'; end if;
  if has_table_privilege('service_role', 'public.variable_entries', 'select') then raise exception 'F1: variable_entries não deveria ser legível'; end if;
  if has_table_privilege('service_role', 'public.fixed_costs', 'insert,update,delete') or has_table_privilege('service_role', 'public.funcionario_custos', 'insert,update,delete') then raise exception 'F1: escrita indevida'; end if;
end $$;
