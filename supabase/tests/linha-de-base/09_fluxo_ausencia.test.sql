-- 09 — Fluxo: marcar ausência de funcionário (Faltas e Ausências) — registrar_ausencia_funcionario / editar_ausencia_funcionario.
begin;
\ir _comum.sql

select pg_temp.claims_de('admin');
create temp table esc as
select f.id func, d.dia
  from (select id from funcionarios_elegibilidade where ativo order by id limit 1) f,
       lateral (select x::date dia from generate_series((now() at time zone 'America/Sao_Paulo')::date + 14, (now() at time zone 'America/Sao_Paulo')::date + 60, interval '1 day') x
                 where extract(isodow from x) between 1 and 5 and not exists (select 1 from ausencias_funcionarios a where a.funcionario_id = f.id and a.data = x::date) limit 1) d;
select pg_temp.como_teste();
grant select on esc to public;
select pg_temp.chk((select func is not null and dia is not null from esc), 'pré: funcionário ativo e dia útil futuro sem ausência');
create temp table r0 as select pg_temp.rastro() r;

create or replace function pg_temp.sql_aus(p_key text, p_tipo text default 'falta_dia_inteiro') returns text language sql as $f$
  select format('(public.registrar_ausencia_funcionario(%L,%L,%L,null,null,528,%L,%L)).id', e.func, e.dia, p_tipo, 'linha-de-base', p_key) from esc e;
$f$;

select pg_temp.chk(pg_temp.valor_como('anon', pg_temp.sql_aus('00000000-0000-4000-8000-0000000f0001')) like 'ERRO[42501]: permission denied for function%', 'anon: sem EXECUTE');
select pg_temp.chk(pg_temp.valor_como('inativo', pg_temp.sql_aus('00000000-0000-4000-8000-0000000f0002')) like '%Usuário autenticado não encontrado ou inativo%', 'inativo: recusado');
select pg_temp.chk(pg_temp.valor_como('sem_perm', pg_temp.sql_aus('00000000-0000-4000-8000-0000000f0003')) like '%Usuário não tem permissão para registrar ausências%', 'sem_perm: recusado (sem ausencias_funcionarios)');
select pg_temp.chk(pg_temp.valor_como('comum2', pg_temp.sql_aus('00000000-0000-4000-8000-0000000f0004')) like '%Usuário não tem permissão para registrar ausências%', 'comum2: recusado (sem ausencias_funcionarios)');

create temp table r1 as select pg_temp.valor_como('comum', pg_temp.sql_aus('00000000-0000-4000-8000-0000000f0010')) v;
select pg_temp.chk((select v ~ '^[0-9a-f-]{36}$' from r1), 'comum (com ausencias_funcionarios): falta registrada');
select pg_temp.chk((select tipo = 'falta_dia_inteiro' and duracao_minutos = 528 and not em_aberto and criado_por = (select usuario_id from perfis where perfil='comum')
                    and jsonb_array_length(periodos_snapshot) = 2 from ausencias_funcionarios where id::text = (select v from r1)), 'linha gravada: tipo, duração, autor e snapshot da jornada (manhã/tarde)');
create temp table r1b as select pg_temp.valor_como('comum', pg_temp.sql_aus('00000000-0000-4000-8000-0000000f0010')) v;
select pg_temp.chk((select v from r1b) = (select v from r1) and (select count(*) from ausencias_funcionarios where idempotency_key = '00000000-0000-4000-8000-0000000f0010') = 1, 'idempotência: mesma chave devolve a mesma ausência');
select pg_temp.chk(pg_temp.valor_como('comum', pg_temp.sql_aus('00000000-0000-4000-8000-0000000f0011', 'atestado')) like '%Já existe uma ausência registrada%', 'conflito no mesmo dia recusado');

-- editar (motivo + histórico)
create temp table r2 as select pg_temp.valor_como('comum', format('(public.editar_ausencia_funcionario(%L,%L,null,null,528,%L,%L)).tipo', (select v from r1), 'falta_justificada', 'linha-de-base', 'apresentou justificativa')) v;
select pg_temp.chk((select v from r2) = 'falta_justificada', 'comum: ausência editada para falta justificada');
select pg_temp.chk(exists (select 1 from ausencia_funcionario_historico h where h.ausencia_id::text = (select v from r1)), 'edição gera ausencia_funcionario_historico');
select pg_temp.chk(pg_temp.valor_como('comum2', format('(public.editar_ausencia_funcionario(%L,%L,null,null,528,%L,%L)).tipo', (select v from r1), 'atestado', 'x', 'y')) like 'ERRO%', 'comum2: editar recusado');

create temp table r9 as select pg_temp.rastro() r;
\echo '== rastro gerado pelo fluxo ausência (delta) =='
select pg_temp.delta((select r from r0), (select r from r9)) delta;
select pg_temp.chk((select (pg_temp.delta((select r from r0), (select r from r9))->>'registro_versoes')::int >= 2), 'auditoria: registro_versoes registra criação e edição da ausência');

\echo '== CASOS (perfil | chamada | retorno) =='
select 'CASO|' || perfil || '|' || left(regexp_replace(chamada, '\s+', ' ', 'g'), 110) || '|' || case when retorno like '{%' then 'json{' || (select string_agg(k, ',' order by k) from jsonb_object_keys(retorno::jsonb) k) || '}' else left(regexp_replace(retorno, '\s+', ' ', 'g'), 170) end from casos order by ordem;

rollback;
