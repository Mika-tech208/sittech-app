-- D6 (perfis): usuários SINTÉTICOS só nas cópias locais sittech_f10_desemp_*. E-mails @e2e.invalid. Nunca aplicar em banco real.
do $$ begin if current_database() not like 'sittech_f10_desemp_%' then raise exception 'TRAVA: só em sittech_f10_desemp_*'; end if; end $$;
with p(n, papel, perms) as (values
  ('d6-admin',              'admin',   array[]::text[]),
  ('d6-capac-financeiro',   'usuario', array['capacidade','financeiro']),
  ('d6-capac-fin-custohora','usuario', array['capacidade','financeiro','custo_hora']),
  ('d6-so-capacidade',      'usuario', array['capacidade']),
  ('d6-capac-previsao',     'usuario', array['capacidade','previsao']),
  ('d6-so-previsao',        'usuario', array['previsao']),
  ('d6-so-financeiro',      'usuario', array['financeiro']),
  ('d6-operador',           'usuario', array['producao_real_apontamento','producao_real_apontamentos_realizados','producao_real_ocorrencias','ausencias_funcionarios'])
), ids as (
  select n, papel, perms, ('00000000-0000-4000-8000-' || lpad(to_hex(row_number() over (order by n) + 8192), 12, '0'))::uuid a,
                          ('00000000-0000-4000-9000-' || lpad(to_hex(row_number() over (order by n) + 8192), 12, '0'))::uuid u
    from p
), au as (
  insert into auth.users (id, email) select a, n || '@e2e.invalid' from ids returning id
), us as (
  insert into usuarios (id, auth_user_id, nome, email, papel, ativo)
  select u, a, 'Perfil ' || n, n || '@e2e.invalid', papel, true from ids returning id
)
insert into usuario_permissoes (usuario_id, permissao) select u, unnest(perms) from ids;
select u.email, u.auth_user_id, u.papel, coalesce(string_agg(up.permissao, ',' order by up.permissao), '') from usuarios u left join usuario_permissoes up on up.usuario_id = u.id
 where u.email like 'd6-%' group by 1,2,3 order by 1;
