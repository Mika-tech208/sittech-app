-- Refino da Capacidade (Fase 5b): perfil SINTÉTICO "Capacidade + Previsão" — vê preço (Previsão), mas NÃO tem Financeiro.
-- Serve para o caminho da V15 em que a ordem é por lucro/hora mas a coluna Lucro/hora fica AUSENTE (verPreco && !verMargem).
-- Aplicar SÓ no banco isolado do refino (trava de nome).
do $$ begin if current_database() <> 'sittech_e2e_capref' then raise exception 'TRAVA: só em sittech_e2e_capref'; end if; end $$;
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000e2e56', 'capprev@e2e.invalid') on conflict (id) do nothing;
insert into usuarios (id, auth_user_id, nome, email, papel, ativo) values
  ('00000000-0000-4000-8000-0000000e2f56', '00000000-0000-4000-8000-0000000e2e56', 'Capacidade e Previsão E2E', 'capprev@e2e.invalid', 'usuario', true)
on conflict (id) do nothing;
insert into usuario_permissoes (usuario_id, permissao) values
  ('00000000-0000-4000-8000-0000000e2f56', 'capacidade'),
  ('00000000-0000-4000-8000-0000000e2f56', 'previsao')
on conflict do nothing;
notify pgrst, 'reload schema';
