-- Fase 7 (Frentes A e C): dados SINTÉTICOS extras sobre a cópia de sittech_e2e_integ_modelo. Nunca aplicar em banco real.
do $$ begin if current_database() <> 'sittech_e2e_fase7fin' then raise exception 'TRAVA: só em sittech_e2e_fase7fin'; end if; end $$;

-- Dezembro/2026 (mês do relógio fixo dos testes, 01/12/2026): snapshot de custos + 2 receitas, para o Início e o Faturamento terem o mês atual.
insert into faturamentos (mes, num_funcionarios, custo_funcionarios_total, custo_fixo_total) values ('2026-12-01', 14, 48210.55, 29855) on conflict (mes) do nothing;
insert into receitas (faturamento_id, data, descricao, valor)
select f.id, d.data, d.descricao, d.valor from faturamentos f,
  (values ('2026-12-01'::date, 'NF 9001 - Cliente Sintético A', 18450.30), ('2026-12-01'::date, '', 9200.00)) as d(data, descricao, valor)
where f.mes = '2026-12-01';

-- Custos pontuais (variable_entries): 3 em dez/2026 e 1 em nov/2026.
insert into variable_entries (mes, descricao, categoria_id, valor)
select v.mes, v.descricao, c.id, v.valor from (values
  ('2026-12-01'::date, 'Conserto sintético da fresadora', 'Manutenção de equipamentos', 1850.00),
  ('2026-12-01'::date, 'Frete sintético extra', 'Frete e logística', 420.50),
  ('2026-12-01'::date, 'Óleo sintético de corte', 'Materiais e insumos', 2310.00),
  ('2026-11-01'::date, 'Reparo sintético do compressor', 'Manutenção de equipamentos', 990.00)
) as v(mes, descricao, cat, valor) join categorias c on c.nome = v.cat;

-- Um custo fixo pausado (badge "pausado"; não entra nos totais).
insert into fixed_costs (descricao, categoria_id, valor, ativo)
select 'Seguro sintético (pausado)', c.id, 640, false from categorias c where c.nome = 'Outros';

-- Perfil SINTÉTICO: só a permissão "custo_hora" (sem Financeiro) — Custo por hora fora do admin.
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000e2e77', 'custohora@e2e.invalid') on conflict (id) do nothing;
insert into usuarios (id, auth_user_id, nome, email, papel, ativo) values
  ('00000000-0000-4000-8000-0000000e2f77', '00000000-0000-4000-8000-0000000e2e77', 'Só Custo/hora E2E', 'custohora@e2e.invalid', 'usuario', true)
on conflict (id) do nothing;
insert into usuario_permissoes (usuario_id, permissao) values ('00000000-0000-4000-8000-0000000e2f77', 'custo_hora') on conflict do nothing;
