-- 10 — Fluxo: bloquear / liberar recurso (máquina) na Escala — escala_bloquear_recurso / escala_liberar_recurso.
begin;
\ir _comum.sql

create temp table esc as
select (select m.id from maquinas m where m.ativo and not exists (select 1 from escala_recurso_indisponivel i where i.maquina_id = m.id and i.liberada_em is null) order by m.id limit 1) maq,
       (select id from maquinas where not ativo order by id limit 1) maq_inativa;
grant select on esc to public;
select pg_temp.chk((select maq is not null from esc), 'pré: máquina ativa sem indisponibilidade aberta');
create temp table r0 as select pg_temp.rastro() r;

create or replace function pg_temp.sql_bloq(p_maq uuid) returns text language sql as $f$
  select format('public.escala_bloquear_recurso(%L,%L,%L)', p_maq, 'manutencao', 'linha-de-base');
$f$;
select pg_temp.chk(pg_temp.valor_como('anon', pg_temp.sql_bloq((select maq from esc))) like 'ERRO[42501]: permission denied for function%', 'anon: sem EXECUTE');
select pg_temp.chk(pg_temp.valor_como('comum', pg_temp.sql_bloq((select maq from esc))) like '%Usuário não tem permissão para operar a Escala de Produção%', 'comum (sem escala_producao): bloquear recusado');
select pg_temp.chk(pg_temp.valor_como('inativo', pg_temp.sql_bloq((select maq from esc))) like '%Usuário não tem permissão para operar a Escala de Produção%', 'inativo: recusado');
select pg_temp.chk((select maq_inativa from esc) is null or pg_temp.valor_como('admin', pg_temp.sql_bloq((select maq_inativa from esc))) like '%Máquina não encontrada ou inativa%', 'máquina inativa recusada');

create temp table r1 as select pg_temp.valor_como('admin', pg_temp.sql_bloq((select maq from esc))) v;
select pg_temp.chk((select v ~ '^[0-9a-f-]{36}$' from r1), 'admin: recurso bloqueado');
select pg_temp.chk((select origem_tipo = 'manual' and motivo = 'manutencao' and liberada_em is null and criado_por = (select usuario_id from perfis where perfil='admin')
                    from escala_recurso_indisponivel where id::text = (select v from r1)), 'indisponibilidade manual gravada com autor');
select pg_temp.chk(pg_temp.valor_como('admin', pg_temp.sql_bloq((select maq from esc))) like '%Este recurso já está indisponível%', 'bloquear de novo recusado');
create temp table r_ag as select pg_temp.valor_como('admin', '(select count(*) from public.escala_maquinas_indisponiveis_agora())') v;
\echo '== escala_maquinas_indisponiveis_agora() com o bloqueio =='
select v from r_ag;

select pg_temp.chk(pg_temp.valor_como('comum', format('public.escala_liberar_recurso(%L)', (select v from r1))) like '%Usuário não tem permissão para operar a Escala de Produção%', 'comum: liberar recusado');
create temp table r2 as select pg_temp.valor_como('admin', format('public.escala_liberar_recurso(%L)', (select v from r1))) v;
select pg_temp.chk((select v from r2) = '' and (select liberada_em is not null and liberado_por = (select usuario_id from perfis where perfil='admin') from escala_recurso_indisponivel where id::text = (select v from r1)), 'admin: recurso liberado com autor');
select pg_temp.chk(pg_temp.valor_como('admin', format('public.escala_liberar_recurso(%L)', (select v from r1))) like '%não encontrada ou já liberada%', 'liberar de novo recusado');
-- indisponibilidade vinda de Parada de máquina não se libera por aqui
create temp table oc as select id from escala_recurso_indisponivel where origem_tipo <> 'manual' and liberada_em is null limit 1;
select pg_temp.chk(not exists (select 1 from oc) or pg_temp.valor_como('admin', format('public.escala_liberar_recurso(%L)', (select id from oc))) like '%ESCALA_LIBERACAO_PELA_PARADA%', 'indisponibilidade de Parada só se encerra pela Parada (se houver alguma aberta)');

create temp table r9 as select pg_temp.rastro() r;
\echo '== rastro gerado (delta) =='
select pg_temp.delta((select r from r0), (select r from r9)) delta;

\echo '== CASOS (perfil | chamada | retorno) =='
select 'CASO|' || perfil || '|' || left(regexp_replace(chamada, '\s+', ' ', 'g'), 110) || '|' || case when retorno like '{%' then 'json{' || (select string_agg(k, ',' order by k) from jsonb_object_keys(retorno::jsonb) k) || '}' else left(regexp_replace(retorno, '\s+', ' ', 'g'), 170) end from casos order by ordem;

rollback;
