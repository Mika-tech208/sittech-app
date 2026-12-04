-- Fase 8 / Frente B (cópia do perfil da Fase 7): perfil SINTÉTICO "Histórico + Previsão" (vê preço pela Previsão, NÃO tem Financeiro).
-- Serve para a Validação da previsão (gate previsao + producao_real_historico) e para o caminho V15 "vê preço sem Financeiro".
-- Aplicar SÓ no banco isolado da Frente B (trava de nome).
do $$ begin if current_database() <> 'sittech_e2e_f8b' then raise exception 'TRAVA: só em sittech_e2e_f8b'; end if; end $$;
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000e2e91', 'histprev@e2e.invalid') on conflict (id) do nothing;
insert into usuarios (id, auth_user_id, nome, email, papel, ativo) values
  ('00000000-0000-4000-8000-0000000e2f91', '00000000-0000-4000-8000-0000000e2e91', 'Histórico e Previsão E2E', 'histprev@e2e.invalid', 'usuario', true)
on conflict (id) do nothing;
insert into usuario_permissoes (usuario_id, permissao) values
  ('00000000-0000-4000-8000-0000000e2f91', 'producao_real_historico'),
  ('00000000-0000-4000-8000-0000000e2f91', 'previsao')
on conflict do nothing;
notify pgrst, 'reload schema';
