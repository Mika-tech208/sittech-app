-- CÓPIA (D3, Fase 10) da cópia da Fase 9 Frente C (analise/fase9-auditoria-historica 817f6e5), que veio de chore/precision-ui-fase0 (e931c28). Mudanças: trava que aceita sittech_f9_ana_* e sittech_f10_aud_*; no _cenario_operador, a coluna txid fora da foto do histórico.
-- Segurança (Fase 1 / Frente C) — utilitários comuns. Incluído logo após `begin;`.
-- Reaproveita a linha de base (trava do banco isolado, perfis, pg_temp.como/exec_como/valor_como/chk)
-- e acrescenta perfis sintéticos "uma chave só" + o perfil "estranho" (conta de Auth sem cadastro em usuarios).
-- Tudo nasce dentro da transação do teste, que termina SEMPRE em rollback.
\ir _comum.sql

-- conta de Auth sem linha em public.usuarios (ex.: cadastro público aberto no Auth, ou cadastro apagado)
insert into auth.users (id, email) values ('00000000-0000-4000-8000-00000000a003', 'seg-estranho@exemplo.invalid');
insert into perfis values ('estranho', '00000000-0000-4000-8000-00000000a003', null, 'authenticated');

-- perfis sintéticos com UMA chave cada (isolamento entre módulos)
create temp table perfis_sinteticos (perfil text primary key, n int, chave text);
insert into perfis_sinteticos values
  ('so_apont', 11, 'producao_real_apontamento'),
  ('so_realizados', 12, 'producao_real_apontamentos_realizados'),
  ('so_historico', 13, 'producao_real_historico'),
  ('so_ocorr', 14, 'producao_real_ocorrencias'),
  ('so_ausencias', 15, 'ausencias_funcionarios'),
  ('so_previsao', 16, 'previsao'),
  ('so_produtos', 17, 'produtos'),
  ('so_custo_hora', 18, 'custo_hora'),
  ('so_escala', 19, 'escala_producao');
insert into auth.users (id, email)
  select ('00000000-0000-4000-8000-0000000a00' || n)::uuid, 'seg-' || perfil || '@exemplo.invalid' from perfis_sinteticos;
insert into usuarios (id, auth_user_id, nome, email, papel, ativo)
  select ('00000000-0000-4000-8000-0000000b00' || n)::uuid, ('00000000-0000-4000-8000-0000000a00' || n)::uuid,
         'Teste seg ' || perfil, 'seg-' || perfil || '@exemplo.invalid', 'usuario', true from perfis_sinteticos;
insert into usuario_permissoes (usuario_id, permissao)
  select ('00000000-0000-4000-8000-0000000b00' || n)::uuid, chave from perfis_sinteticos;
insert into perfis
  select perfil, ('00000000-0000-4000-8000-0000000a00' || n)::uuid, ('00000000-0000-4000-8000-0000000b00' || n)::uuid, 'authenticated' from perfis_sinteticos;

-- chaves efetivas de cada perfil (admin = todas; inativo/estranho/anon = nenhuma)
create temp table perfil_chaves as
select p.perfil,
       coalesce((select u.papel = 'admin' and u.ativo from usuarios u where u.id = p.usuario_id), false) eh_admin,
       coalesce((select u.ativo from usuarios u where u.id = p.usuario_id), false) ativo,
       coalesce((select array_agg(up.permissao order by up.permissao) from usuario_permissoes up join usuarios u on u.id = up.usuario_id
                 where up.usuario_id = p.usuario_id and u.ativo), '{}') chaves
from perfis p where p.perfil <> 'service_role';
grant select on perfil_chaves, perfis_sinteticos to public;

select pg_temp.chk((select count(*) from perfis) = 17, 'pré-seg: 17 perfis de teste montados (7 da linha de base + estranho + 9 sintéticos)');
