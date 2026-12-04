-- Perfis SINTÉTICOS extras da Frente B (Fase 9). Só para bancos locais sittech_f9_sec_*. E-mails @e2e.invalid.
do $$ begin if current_database() not like 'sittech_f9_sec_%' then raise exception 'TRAVA: só em sittech_f9_sec_*'; end if; end $$;
with p(n, perms) as (values
  ('f9-so-custo-hora',   array['custo_hora']),
  ('f9-so-financeiro',   array['financeiro']),
  ('f9-so-funcionarios', array['funcionarios']),
  ('f9-so-escala',       array['escala_producao']),
  ('f9-so-apontamento',  array['producao_real_apontamento']),
  ('f9-hist-sem-fin',    array['producao_real_historico']),
  ('f9-hist-fin',        array['producao_real_historico','financeiro']),
  ('f9-hist-ch',         array['producao_real_historico','custo_hora']),
  ('f9-prod-ch',         array['produtos','custo_hora']),
  ('f9-prev-ch',         array['previsao','custo_hora']),
  ('f9-prod-fin',        array['produtos','financeiro']),
  ('f9-fin-ch',          array['financeiro','custo_hora']),
  ('f9-capac-prev',      array['capacidade','previsao'])
), ids as (
  select n, perms, ('00000000-0000-4000-8000-' || lpad(to_hex(row_number() over (order by n) + 4096), 12, '0'))::uuid a,
                   ('00000000-0000-4000-9000-' || lpad(to_hex(row_number() over (order by n) + 4096), 12, '0'))::uuid u
    from p
), au as (
  insert into auth.users (id, email) select a, n || '@e2e.invalid' from ids returning id
), us as (
  insert into usuarios (id, auth_user_id, nome, email, papel, ativo)
  select u, a, 'Perfil ' || n, n || '@e2e.invalid', 'usuario', true from ids returning id
)
insert into usuario_permissoes (usuario_id, permissao) select u, unnest(perms) from ids;
