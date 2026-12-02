-- Perfis SINTÉTICOS extras do banco de testes de interface (sittech_e2e). Nunca aplicar em banco real.
do $$ begin if current_database() <> 'sittech_e2e' then raise exception 'TRAVA: só em sittech_e2e'; end if; end $$;
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000e2e01', 'semperm@e2e.invalid'),
  ('00000000-0000-4000-8000-0000000e2e02', 'inativo@e2e.invalid')
on conflict (id) do nothing;
insert into usuarios (id, auth_user_id, nome, email, papel, ativo) values
  ('00000000-0000-4000-8000-0000000e2f01', '00000000-0000-4000-8000-0000000e2e01', 'Sem Permissão E2E', 'semperm@e2e.invalid', 'usuario', true),
  ('00000000-0000-4000-8000-0000000e2f02', '00000000-0000-4000-8000-0000000e2e02', 'Inativo E2E', 'inativo@e2e.invalid', 'usuario', false)
on conflict (id) do nothing;
