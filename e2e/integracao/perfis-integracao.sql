-- Perfis SINTÉTICOS da integração Precision UI × main (03/12). Só no banco isolado sittech_e2e_integ*.
do $$ begin if current_database() not like 'sittech_e2e_integ%' then raise exception 'TRAVA: só em sittech_e2e_integ*'; end if; end $$;
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000e2e71', 'financeiro-integ@e2e.invalid'),
  ('00000000-0000-4000-8000-0000000e2e72', 'produtos-integ@e2e.invalid'),
  ('00000000-0000-4000-8000-0000000e2e73', 'capacidade-integ@e2e.invalid'),
  ('00000000-0000-4000-8000-0000000e2e74', 'previsao-integ@e2e.invalid'),
  ('00000000-0000-4000-8000-0000000e2e75', 'operador-integ@e2e.invalid')
on conflict (id) do nothing;
insert into usuarios (id, auth_user_id, nome, email, papel, ativo) values
  ('00000000-0000-4000-8000-0000000e2f71', '00000000-0000-4000-8000-0000000e2e71', 'Financeiro Integ', 'financeiro-integ@e2e.invalid', 'usuario', true),
  ('00000000-0000-4000-8000-0000000e2f72', '00000000-0000-4000-8000-0000000e2e72', 'Só Produtos Integ', 'produtos-integ@e2e.invalid', 'usuario', true),
  ('00000000-0000-4000-8000-0000000e2f73', '00000000-0000-4000-8000-0000000e2e73', 'Só Capacidade Integ', 'capacidade-integ@e2e.invalid', 'usuario', true),
  ('00000000-0000-4000-8000-0000000e2f74', '00000000-0000-4000-8000-0000000e2e74', 'Só Previsão Integ', 'previsao-integ@e2e.invalid', 'usuario', true),
  ('00000000-0000-4000-8000-0000000e2f75', '00000000-0000-4000-8000-0000000e2e75', 'Operador Integ', 'operador-integ@e2e.invalid', 'usuario', true)
on conflict (id) do nothing;
-- Financeiro: as chaves de gestão (financeiro + produtos/previsão/capacidade/custos) | demais: uma chave só | operador: apontamento + histórico
insert into usuario_permissoes (usuario_id, permissao) values
  ('00000000-0000-4000-8000-0000000e2f71', 'financeiro'),
  ('00000000-0000-4000-8000-0000000e2f71', 'produtos'),
  ('00000000-0000-4000-8000-0000000e2f71', 'previsao'),
  ('00000000-0000-4000-8000-0000000e2f71', 'capacidade'),
  ('00000000-0000-4000-8000-0000000e2f71', 'custo_hora'),
  ('00000000-0000-4000-8000-0000000e2f72', 'produtos'),
  ('00000000-0000-4000-8000-0000000e2f73', 'capacidade'),
  ('00000000-0000-4000-8000-0000000e2f74', 'previsao'),
  ('00000000-0000-4000-8000-0000000e2f75', 'producao_real_apontamento'),
  ('00000000-0000-4000-8000-0000000e2f75', 'producao_real_historico')
on conflict do nothing;
