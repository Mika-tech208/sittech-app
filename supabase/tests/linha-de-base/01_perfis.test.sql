-- 01 — Perfis: quem é admin/comum e o que is_admin()/has_permissao() devolvem para cada um.
-- DEPENDÊNCIA DE DADOS (revisão Fase 1/Frente D): os asserts abaixo estão presos ao conteúdo do backup de PROD
-- `fase0-precision-ui-20261201-0943` (C:\dev\backups-prod\fase0-precision-ui-20261201-0943\public.dump, SHA-256 em
-- docs/precision-ui/ambiente-e-recuperacao.md) restaurado em sittech_isolado: contagem de usuários ativos por papel
-- (3 admin, 2 usuario reais), conjuntos exatos de permissões dos perfis escolhidos e ausência de linhas de
-- usuario_permissoes para o admin. Restaurar OUTRO backup pode reprovar este arquivo sem que o software tenha mudado:
-- nesse caso, confira a mudança de dados antes de ajustar qualquer assert (com revisão).
begin;
\ir _comum.sql

create temp table perfil_res as
select p.perfil,
  left(coalesce(p.usuario_id::text, '-'), 8) usuario,
  pg_temp.valor_como(p.perfil, 'public.is_admin()') is_admin,
  pg_temp.valor_como(p.perfil, 'public.is_usuario_ativo()') ativo,
  (select string_agg(x.k, ',' order by x.k) from unnest(array['financeiro','produtos','maquinas','funcionarios','custo_hora','previsao','capacidade',
     'producao_real_apontamento','producao_real_historico','producao_real_ocorrencias','producao_real_apontamentos_realizados','ausencias_funcionarios',
     'escala_producao','escala_producao_tv','escala_wip_confirmar','escala_relatorios','escala_fechamento','escala_fechamento_excecao','usuarios','auditoria']) x(k)
     where pg_temp.valor_como(p.perfil, format('public.has_permissao(%L)', x.k)) = 'true') perms_efetivas
from perfis p order by p.perfil;
\echo '== perfis (ids truncados) =='
select * from perfil_res order by perfil;

select pg_temp.chk((select is_admin = 'true' and ativo = 'true' from perfil_res where perfil = 'admin'), 'admin: is_admin() e is_usuario_ativo() verdadeiros');
select pg_temp.chk((select perms_efetivas from perfil_res where perfil = 'admin') like '%usuarios%' and (select count(*) from usuario_permissoes up join perfis p on p.usuario_id = up.usuario_id where p.perfil = 'admin') = 0,
                   'admin: has_permissao() vale para tudo sem linha em usuario_permissoes');
select pg_temp.chk((select is_admin = 'false' and ativo = 'true' and perms_efetivas = 'ausencias_funcionarios,producao_real_apontamento,producao_real_apontamentos_realizados,producao_real_ocorrencias' from perfil_res where perfil = 'comum'),
                   'comum: só as 4 permissões cadastradas (ausências + apontamento + realizados + ocorrências)');
select pg_temp.chk((select is_admin = 'false' and perms_efetivas = 'escala_fechamento,producao_real_apontamento,producao_real_apontamentos_realizados,producao_real_ocorrencias' from perfil_res where perfil = 'comum2'),
                   'comum2: fechamento + apontamento + realizados + ocorrências');
select pg_temp.chk((select is_admin = 'false' and ativo = 'true' and perms_efetivas is null from perfil_res where perfil = 'sem_perm'), 'sem_perm: ativo, nenhuma permissão');
select pg_temp.chk((select is_admin = 'false' and ativo = 'false' and perms_efetivas is null from perfil_res where perfil = 'inativo'), 'inativo (papel admin, ativo=false): nada vale');
select pg_temp.chk((select is_admin like 'ERRO[42501]%' from perfil_res where perfil = 'anon'), 'anon: não pode nem executar is_admin() (sem EXECUTE)');
select pg_temp.chk((select count(*) from usuarios where ativo and papel = 'admin') = 3 and (select count(*) from usuarios where ativo and papel = 'usuario' and id::text not like '00000000-0000-4000-8000-%') = 2,
                   'backup: 3 admins ativos e 2 usuários comuns ativos');

rollback;
